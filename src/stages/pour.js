// P3 倒豆与摇豆阶段（pour）：从 36 格收纳盒翻盖倒豆进分格豆盘、散落豆捡回、摇一摇提高竖立比例 pUp
import { GAME_CONFIG, LAYOUT } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { icon } from '../ui/icons.js';

export const pourStage = {
  enter(ctx) {
    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('pour', 0.95);
    ctx.storageBox.closeAllLids();
    ctx.looseBeads.clearAll();
    ctx.tweezers.setVisible(false);
    ctx.beadPen.setVisible(false);
    this._busy = false;
    this._dragAccum = 0;

    // 自由模式下允许点击收纳盒格子添加颜色（最多 12 色）
    this._renderUI(ctx);

    this._unsub = ctx.input.subscribe({
      onClick: (info) => this._handleClick(ctx, info),
      onDrag: (info) => {
        if (info.button !== 0) return;
        const speed = Math.hypot(info.vx, info.vy);
        if (speed > 420 && Math.abs(info.vx) > Math.abs(info.vy) * 1.4) {
          this._dragAccum += Math.abs(info.dx);
          if (this._dragAccum > 140) {
            this._dragAccum = 0;
            this.shakeAll(ctx);
          }
        }
      },
      onUp: () => {
        this._dragAccum = 0;
      },
    });
  },

  _renderUI(ctx) {
    const { state } = ctx;
    const isFree = state.mode === 'free';
    const allPoured = isFree
      ? state.traySlots.length > 0
      : state.traySlots.every((s) => s.poured);
    const avgPUp =
      state.traySlots.length > 0
        ? state.traySlots.reduce((a, s) => a + (s.pUp || GAME_CONFIG.pUpInitial), 0) /
          state.traySlots.length
        : GAME_CONFIG.pUpInitial;

    const listHtml =
      state.traySlots.length === 0
        ? '<div style="font-size:12px;color:var(--ink-soft);padding:8px 2px">自由创作：点击左侧收纳盒任意格子倒入颜色（最多 12 色）。</div>'
        : state.traySlots
            .map((slot, i) => {
              const col = PALETTE[slot.colorIdx];
              const status = slot.poured
                ? `${icon('check', 13)} ${slot.count}`
                : `待倒 ${slot.needed}`;
              return `
              <button class="color-row ${slot.poured ? 'done' : ''}" data-pour-slot="${i}">
                <span class="swatch" style="background:${col.hex}"></span>
                <div class="color-meta">
                  <span class="color-name">${col.name}</span>
                  <span class="color-code">${col.id} · 竖立 ${Math.round(slot.pUp * 100)}%</span>
                </div>
                <span class="color-count">${status}</span>
              </button>`;
            })
            .join('');

    const layer = ctx.hud.setStageHTML(`
      <div class="stage-banner glass-card">
        <span>${isFree ? '点击收纳盒任意格倒豆（最多12色）' : '点击色卡或收纳盒对应格，把豆子倒进豆盘'}</span>
        ${
          !allPoured && !isFree
            ? `<button class="btn btn-teal" id="btn-pour-all" style="padding:5px 12px;font-size:12px">一键全倒</button>`
            : ''
        }
      </div>
      <div class="side-panel-left glass-card">
        <div class="panel-title">
          <span>备豆清单</span>
          <span>${state.traySlots.filter((s) => s.poured).length}/${isFree ? 12 : state.traySlots.length}</span>
        </div>
        <div class="color-list">${listHtml}</div>
        <div style="font-size:11.5px;color:var(--ink-soft);margin-top:4px">
          豆子竖立率：<strong>${Math.round(avgPUp * 100)}%</strong>（摇一摇提高拼豆笔装填量）
        </div>
        <button class="btn btn-teal" id="btn-shake">
          ${icon('shake', 15)} 摇一摇豆盘
        </button>
        <button class="btn btn-primary" id="btn-to-place" ${allPoured ? '' : 'disabled'}>
          开始摆豆 ${icon('check', 15)}
        </button>
      </div>
    `);

    layer.querySelectorAll('[data-pour-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.audio.unlock();
        this.pourSlot(ctx, Number(btn.dataset.pourSlot));
      });
    });

    layer.querySelector('#btn-pour-all')?.addEventListener('click', async () => {
      ctx.audio.unlock();
      await this.pourAll(ctx);
    });

    layer.querySelector('#btn-shake').addEventListener('click', () => {
      ctx.audio.unlock();
      this.shakeAll(ctx);
    });

    layer.querySelector('#btn-to-place').addEventListener('click', () => {
      ctx.audio.unlock();
      ctx.audio.snap();
      ctx.stages.go('place');
    });
  },

  async pourSlot(ctx, slotIdx) {
    const { state } = ctx;
    const slot = state.traySlots[slotIdx];
    if (!slot || slot.poured || this._busy) return;
    this._busy = true;

    const colIdx = slot.colorIdx;
    const fromPos = ctx.storageBox.getCellWorldPos(colIdx);
    ctx.audio.snap();
    await ctx.storageBox.openLid(colIdx);
    ctx.audio.pour(0.75);
    ctx.sortingTray.emitPourStream(fromPos, slotIdx, colIdx, 20);

    // 真实模式：偶尔弹出 1–3 颗散落豆到切割垫上
    if (state.settings.realism) {
      const spill = 1 + Math.floor(Math.random() * 2);
      const dst = ctx.sortingTray.getSlotWorldPos(slotIdx);
      for (let k = 0; k < spill; k++) {
        ctx.looseBeads.spawn(
          dst.x + (Math.random() - 0.5) * 1.5,
          dst.y + 2.8,
          dst.z + (Math.random() - 0.5) * 1.5,
          -14 - Math.random() * 16,
          14 + Math.random() * 12,
          (Math.random() - 0.5) * 18,
          colIdx
        );
      }
    }

    await new Promise((r) => setTimeout(r, 480));
    slot.poured = true;
    slot.count =
      state.mode === 'free'
        ? 45
        : Math.max(slot.needed, Math.ceil(slot.needed * GAME_CONFIG.pourOverflowFactor));
    slot.pUp = GAME_CONFIG.pUpInitial;
    ctx.sortingTray.syncSlots(state.traySlots, slotIdx);
    await ctx.storageBox.closeLid(colIdx);
    this._busy = false;
    this._renderUI(ctx);
  },

  async pourAll(ctx) {
    const { state } = ctx;
    if (this._busy) return;
    this._busy = true;
    for (let i = 0; i < state.traySlots.length; i++) {
      const slot = state.traySlots[i];
      if (slot.poured) continue;
      const fromPos = ctx.storageBox.getCellWorldPos(slot.colorIdx);
      ctx.sortingTray.emitPourStream(fromPos, i, slot.colorIdx, 14);
      slot.poured = true;
      slot.count =
        state.mode === 'free'
          ? 45
          : Math.max(slot.needed, Math.ceil(slot.needed * GAME_CONFIG.pourOverflowFactor));
      slot.pUp = GAME_CONFIG.pUpInitial;
    }
    ctx.audio.pour(0.95);
    ctx.sortingTray.syncSlots(state.traySlots, 0);
    await new Promise((r) => setTimeout(r, 420));
    this._busy = false;
    this._renderUI(ctx);
  },

  shakeAll(ctx) {
    const { state } = ctx;
    if (!state.traySlots.some((s) => s.poured)) {
      ctx.hud.toast('先倒入豆子再摇一摇哦');
      return;
    }
    ctx.audio.shake(0.95);
    for (const s of state.traySlots) {
      if (s.poured) {
        s.pUp = Math.min(GAME_CONFIG.pUpMax, (s.pUp || GAME_CONFIG.pUpInitial) + GAME_CONFIG.pUpShakeStep);
      }
    }
    ctx.sortingTray.playShakeAnimation(state.traySlots);
    this._renderUI(ctx);
    ctx.hud.toast('豆子竖立更多啦！拼豆笔装填量提升');
  },

  _handleClick(ctx, info) {
    if (info.button !== 0 || this._busy) return;
    ctx.audio.unlock();

    // 1. 优先检查散落豆点击捡回
    const looseHits = ctx.input.raycastObjects([ctx.looseBeads.mesh], false, info.ndc);
    if (looseHits.length > 0 && looseHits[0].instanceId !== undefined) {
      const iid = looseHits[0].instanceId;
      const item = ctx.looseBeads.items[iid];
      if (item && item.active && !item.flying) {
        const sIdx = ctx.state.traySlots.findIndex((s) => s.colorIdx === item.colorIdx && s.poured);
        const target =
          sIdx >= 0
            ? ctx.sortingTray.getSlotWorldPos(sIdx)
            : ctx.sortingTray.getSlotWorldPos(0);
        ctx.audio.tweezers();
        ctx.looseBeads.flyBackAndRemove(iid, target, () => {
          if (sIdx >= 0) ctx.state.traySlots[sIdx].count += 1;
          ctx.audio.beadClick(1.1);
          this._renderUI(ctx);
        });
        ctx.hud.toast('捡回一颗散落豆！', 1400);
        return;
      }
    }

    // 2. 检查收纳盒格子点击
    const boxHits = ctx.input.raycastObjects(ctx.storageBox.hitTargets, false, info.ndc);
    if (boxHits.length > 0) {
      const colorIdx = boxHits[0].object.userData.colorIdx;
      const { state } = ctx;
      let slotIdx = state.traySlots.findIndex((s) => s.colorIdx === colorIdx);
      if (slotIdx < 0) {
        if (state.mode === 'free') {
          if (state.traySlots.length >= GAME_CONFIG.maxTraySlots) {
            ctx.hud.toast('豆盘最多放 12 种颜色哦');
            return;
          }
          slotIdx = state.traySlots.length;
          state.traySlots.push({
            colorIdx,
            count: 0,
            needed: 30,
            poured: false,
            pUp: GAME_CONFIG.pUpInitial,
          });
        } else {
          ctx.hud.toast('这份图纸暂时用不到这个颜色哦');
          return;
        }
      }
      this.pourSlot(ctx, slotIdx);
      return;
    }

    // 3. 点击豆盘也能轻摇
    const trayHits = ctx.input.raycastObjects(ctx.sortingTray.hitTargets, false, info.ndc);
    if (trayHits.length > 0 && Math.abs(LAYOUT.sortingTray.x - info.x) >= 0) {
      this.shakeAll(ctx);
    }
  },

  exit() {
    this._unsub?.();
  },
};
