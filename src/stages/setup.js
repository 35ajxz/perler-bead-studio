// P3 铺图纸阶段（setup）：透明豆板抬起 → 打印图纸滑入下方 → 豆板落下回弹咔嗒
import { BOARD_BASE_Y, GAME_CONFIG } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { createBlueprintTexture } from '../scene/textures.js';
import { Ease, tweens } from '../core/tween.js';
import { icon } from '../ui/icons.js';

export const setupStage = {
  enter(ctx) {
    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('board', 0.95);
    ctx.pegboard.resetPosition();
    ctx.pegboard.setHover(null, null);
    ctx.beadField.clearAll();
    ctx.paper.resetToRest();
    ctx.book.resetToRest();
    ctx.iron.setOnRestPad();
    ctx.desk.turntableGroup.visible = false;

    const { state } = ctx;
    const pat = state.pattern;

    // 准备豆盘槽位（最多 12 色）
    state.traySlots = pat.colorCounts.slice(0, GAME_CONFIG.maxTraySlots).map((c) => ({
      colorIdx: c.colorIdx,
      count: 0,
      needed: c.count,
      poured: false,
      pUp: GAME_CONFIG.pUpInitial,
    }));
    ctx.sortingTray.syncSlots(state.traySlots, -1);

    // 生成打印图纸纹理
    const tex = createBlueprintTexture(state.targetGrid, PALETTE, state.settings.showSymbols);
    ctx.pegboard.setBlueprintTexture(tex);
    ctx.pegboard.setBlueprintVisible(true);

    // 豆板抬起 → 图纸从左桌边滑入 → 豆板落下回弹
    ctx.pegboard.blueprintMesh.position.set(-22, BOARD_BASE_Y + 0.015, 0);
    let cancelled = false;
    this._cancel = () => {
      cancelled = true;
    };

    const runAnim = async () => {
      await tweens.add({
        duration: 0.45,
        ease: Ease.easeOutCubic,
        onUpdate: (p) => {
          ctx.pegboard.group.position.y = BOARD_BASE_Y + p * 3.8;
        },
      }).promise;
      if (cancelled) return;
      ctx.audio.paper(0.55);
      await tweens.add({
        duration: 0.65,
        ease: Ease.easeOutCubic,
        onUpdate: (p) => {
          ctx.pegboard.blueprintMesh.position.x = -22 * (1 - p);
        },
      }).promise;
      if (cancelled) return;
      await tweens.add({
        duration: 0.48,
        ease: Ease.dampedSpring,
        onUpdate: (p) => {
          ctx.pegboard.group.position.y = BOARD_BASE_Y + 3.8 * (1 - p);
        },
        onComplete: () => {
          ctx.pegboard.group.position.y = BOARD_BASE_Y;
          ctx.audio.snap();
        },
      }).promise;
    };
    runAnim();

    // 左侧色卡清单 + 下一步按钮
    const rowsHtml = state.traySlots
      .map((slot) => {
        const col = PALETTE[slot.colorIdx];
        return `
        <div class="color-row">
          <span class="swatch" style="background:${col.hex}"></span>
          <div class="color-meta">
            <span class="color-name">${col.name}</span>
            <span class="color-code">${col.id} · 符号 ${col.symbol}</span>
          </div>
          <span class="color-count">×${slot.needed}</span>
        </div>`;
      })
      .join('');

    const layer = ctx.hud.setStageHTML(`
      <div class="stage-banner glass-card">
        <span>已铺好「${pat.name}」图纸（${pat.w}×${pat.h} · ${pat.totalBeads} 颗）</span>
      </div>
      <div class="side-panel-left glass-card">
        <div class="panel-title"><span>所需色卡</span><span>${state.traySlots.length} 色</span></div>
        <div class="color-list">${rowsHtml}</div>
        <button class="btn btn-primary" id="btn-to-pour" style="margin-top:6px">
          去倒豆 ${icon('check', 15)}
        </button>
      </div>
    `);

    layer.querySelector('#btn-to-pour').addEventListener('click', () => {
      ctx.audio.unlock();
      ctx.audio.snap();
      ctx.stages.go('pour');
    });
  },
  exit() {
    this._cancel?.();
  },
};
