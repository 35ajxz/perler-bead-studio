// P5-P6 熨烫（iron）、压书冷却（cool）、对角撕烫纸（peel）阶段
import * as THREE from 'three';
import { BEAD_BASE_Y, BEAD_HEIGHT, HEAT_CONFIG } from '../config.js';
import { stepCooling, stepIronHeat, summarizeMelt } from '../sim/heat.js';
import { icon } from '../ui/icons.js';

export const ironStage = {
  enter(ctx, params = {}) {
    const side = params.side || ctx.state.ironSide || 'front';
    ctx.state.ironSide = side;
    if (ctx.state.ironLevel === 0) {
      ctx.state.ironLevel = 2;
      ctx.state.ironTemp = HEAT_CONFIG.ironTemps[2];
      ctx.iron.setDialLevel(2);
    }

    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('iron', 0.85);
    ctx.iron.setCordVisible(false);
    ctx.paper.mesh.position.set(0, side === 'back' ? 1.18 : BEAD_BASE_Y + BEAD_HEIGHT + 0.08, 0);
    ctx.paper.onBoard = true;
    ctx.paper.setCurl(0);
    ctx.paper.setHeatView(ctx.state.settings.heatView);

    this._pressing = false;
    this._peeking = false;
    this._autoIron = false;
    this._autoAngle = 0;
    this._targetX = 0;
    this._targetZ = 0;
    this._lastX = 0;
    this._lastZ = 0;
    this._rotY = 0;
    this._wispTimer = 0;
    this._uiTimer = 0;

    ctx.iron.group.position.set(0, ctx.paper.coverY + 0.9, 0);

    this._renderUI(ctx, side);

    this._unsub = ctx.input.subscribe({
      onMove: (info) => {
        if (this._autoIron) return;
        const hit = ctx.input.raycastPlaneY(ctx.paper.coverY, new THREE.Vector3(), info.ndc);
        if (hit) {
          this._targetX = Math.max(-9.5, Math.min(9.5, hit.x));
          this._targetZ = Math.max(-9.5, Math.min(9.5, hit.z));
        }
      },
      onDown: (info) => {
        if (info.button === 0 && !this._peeking) {
          ctx.audio.unlock();
          this._pressing = true;
          this._autoIron = false;
        }
      },
      onUp: () => {
        this._pressing = false;
      },
    });

    this._onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        this._peeking = true;
        this._pressing = false;
      } else if (k === 'q') this._rotY += 0.35;
      else if (k === 'e') this._rotY -= 0.35;
      else if (k === 's') {
        ctx.iron.emitSteamBurst(16);
        ctx.audio.steam(0.5);
        ctx.hud.toast('拼豆熨烫不要开蒸汽哦！');
      }
    };
    this._onKeyUp = (e) => {
      if (e.key === ' ') this._peeking = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  },

  _renderUI(ctx, side) {
    const { state } = ctx;
    const sum = summarizeMelt(state, side);
    const pct = Math.round(sum.inRangeRatio * 100);
    const layer = ctx.hud.setStageHTML(`
      <div class="stage-banner glass-card">
        <span>按住左键下压熨斗画圈移动（${side === 'back' ? '背面熨烫' : '正面熨烫'}）</span>
        <button class="btn btn-teal" id="btn-auto-iron" style="padding:5px 12px;font-size:12px">
          ${icon('sparkle', 14)} 自动熨烫（演示）
        </button>
      </div>
      <div class="side-panel-right glass-card">
        <div class="panel-title"><span>目标风格</span><span>${HEAT_CONFIG.ironLabels[state.ironLevel]}档</span></div>
        <div class="seg-group" style="width:100%">
          <button class="seg-btn ${state.ironStyle === 'light' ? 'active' : ''}" data-style="light" style="flex:1">轻熔 · 留孔</button>
          <button class="seg-btn ${state.ironStyle === 'full' ? 'active' : ''}" data-style="full" style="flex:1">全熔 · 结实</button>
        </div>
        <div class="seg-group" style="width:100%;justify-content:space-between">
          ${[1, 2, 3]
            .map(
              (lv) =>
                `<button class="seg-btn ${state.ironLevel === lv ? 'active' : ''}" data-ironlv="${lv}" style="flex:1">${HEAT_CONFIG.ironLabels[lv]}</button>`
            )
            .join('')}
        </div>
        <div class="score-row"><span>达标比例</span><strong id="iron-pct">${pct}%</strong></div>
        <div class="meter"><div id="iron-meter" style="width:${pct}%"></div></div>
        <div class="score-row"><span>平均熔度</span><strong id="iron-melt">${sum.avgMelt.toFixed(2)}</strong></div>
        <div class="score-row"><span>豆面均温</span><strong id="iron-avg-temp">${Math.round(sum.avgTemp)}℃</strong></div>
        <div class="score-row"><span>过热颗数</span><strong id="iron-over" style="color:${sum.overCount > 0 ? '#d9534f' : 'inherit'}">${sum.overCount}</strong></div>
        <button class="btn" id="btn-peek">${icon('eye', 14)} 掀角查看（空格）</button>
        <button class="btn" id="btn-heatview">${state.settings.heatView ? '关闭' : '开启'}热感视图</button>
        <button class="btn btn-primary" id="btn-finish-iron">${icon('check', 15)} 完成熨烫</button>
      </div>
    `);

    layer.querySelectorAll('[data-style]').forEach((b) => {
      b.addEventListener('click', () => {
        state.ironStyle = b.dataset.style;
        this._renderUI(ctx, side);
      });
    });
    layer.querySelectorAll('[data-ironlv]').forEach((b) => {
      b.addEventListener('click', () => {
        const lv = Number(b.dataset.ironlv);
        state.ironLevel = lv;
        state.ironTemp = HEAT_CONFIG.ironTemps[lv];
        ctx.iron.setDialLevel(lv);
        ctx.audio.dial();
        this._renderUI(ctx, side);
      });
    });
    const peekBtn = layer.querySelector('#btn-peek');
    peekBtn.addEventListener('pointerdown', () => (this._peeking = true));
    peekBtn.addEventListener('pointerup', () => (this._peeking = false));
    peekBtn.addEventListener('pointerleave', () => (this._peeking = false));
    layer.querySelector('#btn-heatview').addEventListener('click', () => {
      state.settings.heatView = !state.settings.heatView;
      ctx.paper.setHeatView(state.settings.heatView);
      this._renderUI(ctx, side);
    });
    layer.querySelector('#btn-auto-iron').addEventListener('click', () => {
      ctx.audio.unlock();
      this.startAutoIron(ctx);
    });
    layer.querySelector('#btn-finish-iron').addEventListener('click', () => {
      ctx.audio.unlock();
      ctx.audio.snap();
      this._autoIron = false;
      ctx.audio.setSizzle(0);
      ctx.iron.setOnRestPad();
      ctx.stages.go('cool', { side });
    });
  },

  startAutoIron(ctx) {
    this._autoIron = true;
    this._pressing = true;
    this._autoAngle = 0;
    ctx.hud.toast('自动画圈熨烫中，达标后会自动停止');
  },

  update(ctx, dt) {
    const { state } = ctx;
    const side = state.ironSide || 'front';

    // 自动螺旋轨迹
    if (this._autoIron) {
      this._autoAngle += dt * 3.4;
      const r = 1.6 + (Math.sin(this._autoAngle * 0.35) * 0.5 + 0.5) * 5.2;
      this._targetX = Math.cos(this._autoAngle) * r;
      this._targetZ = Math.sin(this._autoAngle) * r;
      this._pressing = true;
      const sum = summarizeMelt(state, side);
      if (sum.inRangeRatio >= 0.88 && sum.avgMelt >= (state.ironStyle === 'full' ? 0.92 : 0.58)) {
        this._autoIron = false;
        this._pressing = false;
        ctx.audio.ding(true);
        ctx.hud.toast('完美达标！可以点击「完成熨烫」去压书冷却啦');
      }
    }

    // 掀角查看卷起烫纸一角
    const targetCurl = this._peeking ? 0.42 : 0;
    const nextCurl = ctx.paper.curlAmount + (targetCurl - ctx.paper.curlAmount) * Math.min(1, dt * 10);
    ctx.paper.setCurl(nextCurl, 'br');

    // 平滑移动熨斗与朝向
    const curX = ctx.iron.group.position.x;
    const curZ = ctx.iron.group.position.z;
    const nx = curX + (this._targetX - curX) * Math.min(1, dt * 14);
    const nz = curZ + (this._targetZ - curZ) * Math.min(1, dt * 14);
    const targetY = this._pressing && !this._peeking ? ctx.paper.coverY + 0.04 : ctx.paper.coverY + 1.05;
    const ny = ctx.iron.group.position.y + (targetY - ctx.iron.group.position.y) * Math.min(1, dt * 16);
    ctx.iron.group.position.set(nx, ny, nz);

    const vx = nx - this._lastX;
    const vz = nz - this._lastZ;
    this._lastX = nx;
    this._lastZ = nz;
    if (Math.hypot(vx, vz) > 0.025) {
      const targetRot = Math.atan2(-vx, -vz);
      const diff = Math.atan2(Math.sin(targetRot - this._rotY), Math.cos(targetRot - this._rotY));
      this._rotY += diff * Math.min(1, dt * 8);
    }
    ctx.iron.group.rotation.set(0, this._rotY, 0);

    // 推进热模拟
    const res = stepIronHeat(state, dt, {
      ironX: nx,
      ironZ: nz,
      ironRotY: this._rotY,
      pressing: this._pressing && !this._peeking,
      side,
    });

    // 同步豆子熔化着色器与烫纸贴图
    ctx.beadField.syncMeltArrays(state.meltT, state.meltB);
    ctx.paper.syncMaps(state, side);

    // 滋滋声与细微蒸汽丝
    const sizzleLevel =
      this._pressing && !this._peeking && state.ironLevel > 0
        ? Math.min(1, (state.ironTemp / 190) * (0.55 + Math.random() * 0.25))
        : 0;
    ctx.audio.setSizzle(sizzleLevel);

    if (this._pressing && !this._peeking && res.maxTemp > 110) {
      this._wispTimer += dt;
      if (this._wispTimer > 0.22) {
        this._wispTimer = 0;
        ctx.iron.emitSteamWisp();
      }
    }

    // 节流刷新 HUD
    this._uiTimer += dt;
    if (this._uiTimer > 0.14) {
      this._uiTimer = 0;
      const sum = summarizeMelt(state, side);
      const pct = Math.round(sum.inRangeRatio * 100);
      const elPct = document.getElementById('iron-pct');
      const elBar = document.getElementById('iron-meter');
      const elMelt = document.getElementById('iron-melt');
      const elTemp = document.getElementById('iron-avg-temp');
      const elOver = document.getElementById('iron-over');
      if (elPct) elPct.textContent = `${pct}%`;
      if (elBar) elBar.style.width = `${pct}%`;
      if (elMelt) elMelt.textContent = sum.avgMelt.toFixed(2);
      if (elTemp) elTemp.textContent = `${Math.round(sum.avgTemp)}℃`;
      if (elOver) {
        elOver.textContent = String(sum.overCount);
        elOver.style.color = sum.overCount > 0 ? '#d9534f' : 'inherit';
      }
    }
  },

  exit(ctx) {
    this._unsub?.();
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    ctx.audio.setSizzle(0);
    ctx.paper.setCurl(0);
    ctx.iron.setCordVisible(true);
    ctx.iron.setOnRestPad();
  },
};

export const coolStage = {
  enter(ctx, params = {}) {
    const side = params.side || ctx.state.ironSide || 'front';
    ctx.state.bookPressed = false;
    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('cool', 0.9);
    ctx.book.resetToRest();
    ctx.paper.setHeatView(false);

    let cooledEnough = false;
    let skippedBook = false;
    let bookLifted = false;
    let steamTimer = 0;

    const renderUI = () => {
      const avgT = Math.round(
        ctx.state.temp.reduce((a, b) => a + b, 0) / Math.max(1, ctx.state.temp.length)
      );
      const layer = ctx.hud.setStageHTML(`
        <div class="stage-banner glass-card">
          <span>${
            cooledEnough
              ? '已经冷却定型啦！移开重书准备撕烫纸'
              : ctx.state.bookPressed
              ? '重书压平冷却中…'
              : '趁热把桌上的精装书「图案集」压在烫纸上防止翘曲'
          }</span>
        </div>
        <div class="side-panel-right glass-card">
          <div class="panel-title"><span>余温冷却</span><strong id="cool-temp">${avgT}℃</strong></div>
          <div class="meter"><div id="cool-bar" style="width:${Math.min(100, (avgT / 165) * 100)}%"></div></div>
          ${
            !ctx.state.bookPressed && !skippedBook
              ? `<button class="btn btn-teal" id="btn-put-book">${icon('book', 15)} 放上重书压平</button>
                 <button class="btn" id="btn-skip-book">不压直接冷却（会翘曲）</button>`
              : ''
          }
          <button class="btn btn-primary" id="btn-to-peel" ${cooledEnough ? '' : 'disabled'}>
            ${ctx.state.bookPressed && !bookLifted ? '移开重书并撕纸' : '去撕烫纸'} ${icon('check', 15)}
          </button>
        </div>
      `);

      layer.querySelector('#btn-put-book')?.addEventListener('click', async () => {
        ctx.audio.unlock();
        ctx.state.bookPressed = true;
        renderUI();
        await ctx.book.animateOntoBoard(ctx.paper.coverY + 1.5, () => {
          ctx.audio.bookThud();
          ctx.camera.shake(0.5);
        });
      });

      layer.querySelector('#btn-skip-book')?.addEventListener('click', () => {
        ctx.audio.unlock();
        skippedBook = true;
        ctx.state.warpValue = Math.max(ctx.state.warpValue, 0.36);
        ctx.hud.toast('未压书冷却，作品可能会有轻微翘曲哦');
        renderUI();
      });

      layer.querySelector('#btn-to-peel')?.addEventListener('click', async () => {
        ctx.audio.unlock();
        if (ctx.state.bookPressed && !bookLifted) {
          bookLifted = true;
          ctx.audio.paper(0.4);
          await ctx.book.animateBackToRest();
        }
        ctx.stages.go('peel', { side });
      });
    };

    renderUI();

    // 也支持直接点击书本放上
    this._unsub = ctx.input.subscribe({
      onClick: async (info) => {
        if (ctx.state.bookPressed || skippedBook) return;
        const hits = ctx.input.raycastObjects([ctx.book.group], true, info.ndc);
        if (hits.length > 0) {
          ctx.audio.unlock();
          ctx.state.bookPressed = true;
          renderUI();
          await ctx.book.animateOntoBoard(ctx.paper.coverY + 1.5, () => {
            ctx.audio.bookThud();
            ctx.camera.shake(0.5);
          });
        }
      },
    });

    this._tick = (dt) => {
      const res = stepCooling(ctx.state, dt, ctx.state.bookPressed);
      ctx.paper.syncMaps(ctx.state, side);

      // 冷却热气粒子
      if (res.avgTemp > 42 && !ctx.state.bookPressed) {
        steamTimer += dt;
        if (steamTimer > 0.25) {
          steamTimer = 0;
          ctx.iron.steamPool.spawn(
            (Math.random() - 0.5) * 9,
            1.2,
            (Math.random() - 0.5) * 9,
            (Math.random() - 0.5) * 0.6,
            1.4,
            (Math.random() - 0.5) * 0.6,
            1.3
          );
        }
      }

      if (res.maxTemp <= 46 && !cooledEnough) {
        cooledEnough = true;
        if (ctx.state.bookPressed) ctx.state.warpValue = 0;
        else if (ctx.state.settings.realism) {
          ctx.state.warpValue = Math.max(0.18, Math.min(0.6, (res.avgTemp - 20) / 50));
        }
        ctx.audio.ding(false);
        renderUI();
      }

      const tEl = document.getElementById('cool-temp');
      const bEl = document.getElementById('cool-bar');
      if (tEl) tEl.textContent = `${Math.round(res.avgTemp)}℃`;
      if (bEl) bEl.style.width = `${Math.min(100, (res.avgTemp / 165) * 100)}%`;
    };
  },

  update(ctx, dt) {
    this._tick?.(dt);
  },

  exit() {
    this._unsub?.();
  },
};

export const peelStage = {
  enter(ctx, params = {}) {
    const side = params.side || ctx.state.ironSide || 'front';
    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('peel', 0.85);
    ctx.paper.cornerHandle.visible = true;
    ctx.paper.setCurl(0.08, 'br');

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let peeled = false;
    let soundTimer = 0;

    const completePeel = async () => {
      if (peeled) return;
      peeled = true;
      ctx.audio.paper(0.9);
      await ctx.paper.animateFlyAway();
      if (side === 'back') {
        ctx.state.backDone = true;
        ctx.stages.go('finish');
      } else {
        ctx.state.frontDone = true;
        ctx.stages.go('lift');
      }
    };

    const layer = ctx.hud.setStageHTML(`
      <div class="stage-banner glass-card">
        <span>拖动烫纸右下角折角慢慢撕开（${side === 'back' ? '背面' : '正面'}）</span>
        <button class="btn btn-primary" id="btn-auto-peel" style="padding:5px 12px;font-size:12px">
          ${icon('paper', 14)} 一键撕纸
        </button>
      </div>
    `);
    layer.querySelector('#btn-auto-peel').addEventListener('click', () => {
      ctx.audio.unlock();
      completePeel();
    });

    this._unsub = ctx.input.subscribe({
      onDown: (info) => {
        if (info.button !== 0 || peeled) return;
        const hits = ctx.input.raycastObjects([ctx.paper.cornerHandle, ctx.paper.mesh], false, info.ndc);
        if (hits.length > 0) {
          dragging = true;
          startX = info.x;
          startY = info.y;
          ctx.audio.unlock();
        }
      },
      onDrag: (info) => {
        if (!dragging || peeled) return;
        const dist = (startX - info.x) * 0.7 + (startY - info.y) * 0.7;
        const p = Math.max(0.08, Math.min(1, 0.08 + dist / 260));
        ctx.paper.setCurl(p, 'br');
        soundTimer += 0.016;
        if (soundTimer > 0.09) {
          soundTimer = 0;
          ctx.audio.peel(Math.min(1, Math.hypot(info.vx, info.vy) / 500));
        }
        if (p > 0.92) completePeel();
      },
      onUp: () => {
        if (!dragging || peeled) return;
        dragging = false;
        if (ctx.paper.curlAmount >= 0.48) completePeel();
      },
    });
  },
  exit(ctx) {
    this._unsub?.();
    ctx.paper.cornerHandle.visible = false;
  },
};
