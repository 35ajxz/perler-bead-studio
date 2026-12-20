// P6-P7 脱模（lift）、翻面（flip）、完成展示与配件/评分/存档（finish）、景深拍照（photo）
import { BEAD_BASE_Y, BOARD_SIZE } from '../config.js';
import { computeFusionComponents, evaluateWork } from '../sim/fusion.js';
import { loadGallery, saveGallery } from '../core/state.js';
import { Ease, tweens } from '../core/tween.js';
import { icon } from '../ui/icons.js';

export const liftStage = {
  enter(ctx) {
    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('lift', 0.9);
    ctx.pegboard.setBlueprintVisible(false);
    ctx.beadField.setWarp(ctx.state.warpValue);

    let lifted = false;
    let dragging = false;
    let startY = 0;

    const doLift = async () => {
      if (lifted) return;
      lifted = true;
      ctx.audio.snap();

      // 连通性检测：不在最大熔合块中的豆子掉落
      const { dropList } = computeFusionComponents(ctx.state);
      const shouldDrop = ctx.state.settings.realism && dropList.length > 0;
      const dropTotal = shouldDrop ? dropList.length : 0;

      await tweens.add({
        duration: 0.72,
        ease: Ease.easeOutCubic,
        onUpdate: (p) => {
          ctx.fusedPiece.group.position.y = BEAD_BASE_Y + p * 5.2;
          ctx.beadField.setBend(1, 0, -2 + p * 8, Math.sin(p * Math.PI) * 0.08);
        },
        onComplete: () => {
          ctx.beadField.setBend(1, 0, 999, 0);
        },
      }).promise;

      if (shouldDrop) {
        ctx.state.droppedCount += dropTotal;
        for (const idx of dropList) {
          const colorIdx = ctx.state.grid[idx];
          if (colorIdx < 0) continue;
          const gx = idx % BOARD_SIZE;
          const gz = Math.floor(idx / BOARD_SIZE);
          const wp = ctx.pegboard.gridToWorld(gx, gz, 4.2);
          ctx.looseBeads.spawn(
            wp.x,
            wp.y,
            wp.z,
            (Math.random() - 0.5) * 18,
            6 + Math.random() * 10,
            (Math.random() - 0.5) * 18,
            colorIdx
          );
          ctx.beadField.removeBead(idx);
          ctx.state.grid[idx] = -1;
        }
        ctx.audio.roll();
        ctx.hud.toast(`有 ${dropTotal} 颗豆没烫牢掉下来了！`, 3200);
      } else {
        ctx.hud.toast('脱模成功！所有豆子都牢牢连在一起！', 2200);
        ctx.audio.ding(true);
      }

      ctx.stages.go('flip');
    };

    const layer = ctx.hud.setStageHTML(`
      <div class="stage-banner glass-card">
        <span>向上拖动作品把它从透明豆板上轻轻剥离</span>
        <button class="btn btn-primary" id="btn-do-lift" style="padding:5px 14px;font-size:12.5px">
          向上脱模 ${icon('check', 14)}
        </button>
      </div>
    `);
    layer.querySelector('#btn-do-lift').addEventListener('click', () => {
      ctx.audio.unlock();
      doLift();
    });

    this._unsub = ctx.input.subscribe({
      onDown: (info) => {
        if (info.button === 0 && !lifted) {
          dragging = true;
          startY = info.y;
        }
      },
      onDrag: (info) => {
        if (!dragging || lifted) return;
        const dy = Math.max(0, startY - info.y);
        const p = Math.min(1, dy / 140);
        ctx.fusedPiece.group.position.y = BEAD_BASE_Y + p * 3.8;
        ctx.beadField.setBend(1, 0, -2 + p * 6, p * 0.08);
        if (p >= 0.85) {
          dragging = false;
          doLift();
        }
      },
      onUp: () => {
        dragging = false;
      },
    });
  },
  exit() {
    this._unsub?.();
  },
};

export const flipStage = {
  enter(ctx) {
    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('flip', 0.9);

    let flipped = false;
    const renderUI = () => {
      const layer = ctx.hud.setStageHTML(`
        <div class="stage-banner glass-card">
          <span>${flipped ? '已翻到背面！是否熨烫背面让作品更结实？' : '点击「翻面」将作品 180° 翻转落到切割垫上'}</span>
          ${
            !flipped
              ? `<button class="btn btn-primary" id="btn-do-flip" style="padding:5px 14px;font-size:12.5px">
                  ${icon('flip', 15)} 翻面
                </button>`
              : `<button class="btn btn-teal" id="btn-iron-back" style="padding:5px 14px;font-size:12.5px">熨烫背面</button>
                 <button class="btn" id="btn-skip-back" style="padding:5px 14px;font-size:12.5px">跳过（单面完成）</button>`
          }
        </div>
      `);

      layer.querySelector('#btn-do-flip')?.addEventListener('click', async () => {
        if (flipped) return;
        ctx.audio.unlock();
        flipped = true;
        ctx.audio.paper(0.5);
        // 豆板滑到左侧一旁
        tweens.add({
          duration: 0.65,
          ease: Ease.easeInOutCubic,
          onUpdate: (p) => {
            ctx.pegboard.group.position.x = -p * 26;
          },
          onComplete: () => {
            ctx.pegboard.group.visible = false;
          },
        });
        await ctx.fusedPiece.animateFlip(true);
        ctx.audio.snap();
        renderUI();
      });

      layer.querySelector('#btn-iron-back')?.addEventListener('click', () => {
        ctx.audio.unlock();
        ctx.stages.go('cover', { side: 'back' });
      });

      layer.querySelector('#btn-skip-back')?.addEventListener('click', () => {
        ctx.audio.unlock();
        ctx.state.skippedBack = true;
        ctx.stages.go('finish');
      });
    };
    renderUI();
  },
};

export const finishStage = {
  enter(ctx, params = {}) {
    const fromGallery = !!params.fromGallery;
    ctx.camera.setLeftOrbit(true);
    ctx.camera.tweenTo('finish', 1.0);
    ctx.env.setShowcaseMode(true);
    ctx.desk.turntableGroup.visible = true;
    ctx.desk.setPhotoBackdrop('desk');
    ctx.pegboard.group.visible = false;
    ctx.pegboard.setBlueprintVisible(false);
    ctx.paper.mesh.visible = false;
    ctx.book.resetToRest();
    ctx.fusedPiece.placeOnTurntable();
    ctx.fusedPiece.setAccessory(ctx.state.accessory, ctx.state.accessoryCell);
    ctx.beadField.setWarp(ctx.state.warpValue);

    if (!fromGallery) {
      ctx.state.scoreReport = evaluateWork(ctx.state);
      ctx.sparkles.burst(0, 3.0, 0, 32);
      ctx.audio.ding(true);
    }

    let pickingKeychain = false;

    const renderUI = () => {
      const rep = ctx.state.scoreReport || evaluateWork(ctx.state);
      const ironStillOn = ctx.state.ironLevel > 0;

      const layer = ctx.hud.setStageHTML(`
        <div class="stage-banner glass-card">
          <span>${
            pickingKeychain
              ? '请点击作品上任意一颗边缘豆挂上钥匙扣'
              : ironStillOn
              ? '作品完成啦！记得关熨斗哦'
              : '作品完成啦！可以旋转欣赏或拍照留念'
          }</span>
          ${
            ironStillOn
              ? `<button class="btn" id="btn-turn-off-iron" style="padding:4px 12px;font-size:12px">关掉熨斗</button>`
              : ''
          }
        </div>
        <div class="side-panel-right glass-card">
          <div class="score-card">
            <div class="score-stars">${'★'.repeat(rep.stars)}${'☆'.repeat(5 - rep.stars)}</div>
            <div class="score-title">${rep.title}</div>
            <div class="score-row"><span>综合得分</span><strong>${rep.score} 分</strong></div>
            <div class="score-row"><span>摆放准确</span><strong>${rep.accuracyPct}%</strong></div>
            <div class="score-row"><span>熔合质量</span><strong>${rep.meltPct}%</strong></div>
            <div class="score-row"><span>平整程度</span><strong>${rep.flatnessPct}%</strong></div>
            <div class="score-row"><span>双面熨烫</span><strong>${rep.doubleSided ? '双面' : '单面'}</strong></div>
            ${
              rep.droppedCount > 0
                ? `<div class="score-row"><span>脱落豆数</span><strong style="color:#d9534f">${rep.droppedCount} 颗</strong></div>`
                : ''
            }
          </div>
          <div class="panel-title" style="margin-top:4px"><span>配件装饰</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
            <button class="btn ${ctx.state.accessory === 'none' ? 'btn-teal' : ''}" data-acc="none" style="padding:6px;font-size:12px">无</button>
            <button class="btn ${ctx.state.accessory === 'keychain' ? 'btn-teal' : ''}" data-acc="keychain" style="padding:6px;font-size:12px">${icon('key', 13)} 钥匙扣</button>
            <button class="btn ${ctx.state.accessory === 'magnet' ? 'btn-teal' : ''}" data-acc="magnet" style="padding:6px;font-size:12px">冰箱贴</button>
            <button class="btn ${ctx.state.accessory === 'brooch' ? 'btn-teal' : ''}" data-acc="brooch" style="padding:6px;font-size:12px">胸针</button>
          </div>
          <button class="btn btn-teal" id="btn-photo">${icon('camera', 15)} 拍照模式</button>
          ${
            !fromGallery
              ? `<button class="btn btn-primary" id="btn-save-gal">${icon('gallery', 15)} 保存到作品集</button>`
              : ''
          }
          <button class="btn" id="btn-make-another">${icon('play', 14)} 再做一个</button>
        </div>
      `);

      layer.querySelector('#btn-turn-off-iron')?.addEventListener('click', () => {
        ctx.audio.unlock();
        ctx.state.ironLevel = 0;
        ctx.iron.setDialLevel(0);
        ctx.iron.setHeatingLed(false);
        ctx.audio.safeChime();
        ctx.hud.toast('真棒！养成安全关熨斗的好习惯');
        renderUI();
      });

      layer.querySelectorAll('[data-acc]').forEach((b) => {
        b.addEventListener('click', () => {
          ctx.audio.unlock();
          const acc = b.dataset.acc;
          if (acc === 'keychain') {
            pickingKeychain = true;
            // 默认自动选一颗孔未闭合的边缘豆方便预览
            const best = findOpenEdgeCell(ctx.state);
            if (best >= 0) {
              ctx.state.accessory = 'keychain';
              ctx.state.accessoryCell = best;
              ctx.fusedPiece.setAccessory('keychain', best);
            }
            ctx.hud.toast('已先挂上推荐位置，也可以点击作品上的豆子更换位置');
          } else {
            pickingKeychain = false;
            ctx.state.accessory = acc;
            ctx.state.accessoryCell = -1;
            ctx.fusedPiece.setAccessory(acc, -1);
          }
          ctx.audio.snap();
          renderUI();
        });
      });

      layer.querySelector('#btn-photo').addEventListener('click', () => {
        ctx.audio.unlock();
        ctx.stages.go('photo');
      });

      layer.querySelector('#btn-save-gal')?.addEventListener('click', () => {
        ctx.audio.unlock();
        const thumb = ctx.renderer.captureDataURL('image/jpeg', 0.8, 256);
        const list = loadGallery();
        list.unshift({
          id: 'work_' + Date.now(),
          name: ctx.state.pattern?.name || '拼豆作品',
          date: Date.now(),
          cells: Array.from(ctx.state.grid),
          meltT: Array.from(ctx.state.meltT).map((v) => Math.round((v / 1.5) * 255)),
          meltB: Array.from(ctx.state.meltB).map((v) => Math.round((v / 1.5) * 255)),
          warp: ctx.state.warpValue,
          accessory: ctx.state.accessory,
          accessoryCell: ctx.state.accessoryCell,
          score: ctx.state.scoreReport,
          thumb,
        });
        const ok = saveGallery(list);
        ctx.audio.ding(false);
        ctx.hud.toast(ok ? '已保存到「我的作品集」' : '存储空间已满，请先删除旧作品');
      });

      layer.querySelector('#btn-make-another').addEventListener('click', () => {
        ctx.audio.unlock();
        ctx.stages.go('choose');
      });
    };

    renderUI();

    this._unsub = ctx.input.subscribe({
      onClick: (info) => {
        if (!pickingKeychain || info.button !== 0) return;
        const hits = ctx.input.raycastObjects([ctx.beadField.mesh], false, info.ndc);
        if (hits.length > 0 && hits[0].instanceId !== undefined) {
          const idx = hits[0].instanceId;
          const m = Math.max(ctx.state.meltT[idx], ctx.state.meltB[idx]);
          if (m > 1.0) {
            ctx.hud.toast('这颗豆的孔已经烫合了，换一颗吧');
            return;
          }
          ctx.state.accessory = 'keychain';
          ctx.state.accessoryCell = idx;
          ctx.fusedPiece.setAccessory('keychain', idx);
          pickingKeychain = false;
          ctx.audio.snap();
          renderUI();
        }
      },
    });
  },
  exit(ctx) {
    this._unsub?.();
    ctx.env.setShowcaseMode(false);
  },
};

function findOpenEdgeCell(state) {
  for (let z = 0; z < BOARD_SIZE; z++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const idx = z * BOARD_SIZE + x;
      if (state.grid[idx] < 0) continue;
      const m = Math.max(state.meltT[idx], state.meltB[idx]);
      if (m <= 1.0) return idx;
    }
  }
  return -1;
}

export const photoStage = {
  enter(ctx) {
    ctx.camera.setLeftOrbit(true);
    ctx.camera.tweenTo('photo', 0.85);
    ctx.fusedPiece.turntableSpin = false;
    ctx.renderer.setBokeh(true, ctx.camera.getFocusDistance(), 0.00018, 0.006);

    const renderUI = () => {
      const bg = ctx.state.photoBackdrop;
      const layer = ctx.hud.setStageHTML(`
        <div class="bottom-bar glass-card">
          <button class="tool-btn ${bg === 'desk' ? 'active' : ''}" data-bg="desk">暖木桌面</button>
          <button class="tool-btn ${bg === 'cream' ? 'active' : ''}" data-bg="cream">奶油纯色</button>
          <button class="tool-btn ${bg === 'gingham' ? 'active' : ''}" data-bg="gingham">野餐格子布</button>
          <div class="tool-divider"></div>
          <button class="btn btn-primary" id="btn-dl-png">${icon('download', 15)} 下载 PNG</button>
          <button class="btn" id="btn-exit-photo">返回</button>
        </div>
      `);

      layer.querySelectorAll('[data-bg]').forEach((b) => {
        b.addEventListener('click', () => {
          ctx.state.photoBackdrop = b.dataset.bg;
          ctx.desk.setPhotoBackdrop(b.dataset.bg);
          renderUI();
        });
      });

      layer.querySelector('#btn-dl-png').addEventListener('click', async () => {
        ctx.audio.unlock();
        ctx.audio.snap();
        const blob = await ctx.renderer.captureBlob('image/png', 0.96);
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `拼豆时光-${ctx.state.pattern?.name || '作品'}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        ctx.hud.toast('已下载高清 PNG 照片！');
      });

      layer.querySelector('#btn-exit-photo').addEventListener('click', () => {
        ctx.stages.go('finish');
      });
    };
    renderUI();
  },

  update(ctx) {
    ctx.renderer.setBokeh(true, ctx.camera.getFocusDistance(), 0.00018, 0.0055);
  },

  exit(ctx) {
    ctx.renderer.setBokeh(false);
    ctx.desk.setPhotoBackdrop('desk');
    ctx.fusedPiece.turntableSpin = true;
  },
};
