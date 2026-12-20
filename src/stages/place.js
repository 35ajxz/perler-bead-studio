// P4 摆豆主玩法阶段（place）：镊子 / 拼豆笔 / 取豆 / 撤销重做 / 提示高亮 / 自动完成 / 迷你图纸
import * as THREE from 'three';
import { BEAD_BASE_Y, BOARD_SIZE, GAME_CONFIG } from '../config.js';
import { getColorByIndex, PALETTE } from '../data/palette.js';
import { computePlaceProgress, getColorRemaining } from '../core/state.js';
import { Ease, tweens } from '../core/tween.js';
import { icon } from '../ui/icons.js';

export const placeStage = {
  enter(ctx) {
    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('place', 0.9);
    ctx.pegboard.resetPosition();
    ctx.pegboard.setBlueprintVisible(ctx.state.blueprintVisible);
    ctx.paper.resetToRest();
    ctx.book.resetToRest();
    ctx.iron.setOnRestPad();
    ctx.desk.turntableGroup.visible = false;

    const { state } = ctx;
    if (state.traySlots.length > 0 && !state.traySlots[state.selectedSlot]?.poured) {
      const first = state.traySlots.findIndex((s) => s.poured);
      state.selectedSlot = first >= 0 ? first : 0;
    }

    ctx.sortingTray.syncSlots(state.traySlots, state.selectedSlot);
    this._syncToolVisibility(ctx);
    this._hoverCell = null;
    this._autoTimer = null;
    this._penDragging = false;
    this._lastPenIdx = -1;
    this._busyFetch = false;

    this._renderUI(ctx);
    this._updateHints(ctx);

    this._unsub = ctx.input.subscribe({
      onMove: (info) => this._handleMove(ctx, info),
      onDown: (info) => this._handleDown(ctx, info),
      onDrag: (info) => this._handleDrag(ctx, info),
      onUp: () => {
        this._penDragging = false;
        this._lastPenIdx = -1;
      },
      onClick: (info) => this._handleClick(ctx, info),
    });

    this._onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (k === '1') this._setTool(ctx, 'tweezers');
      else if (k === '2') this._setTool(ctx, 'pen');
      else if (k === '3') this._setTool(ctx, 'remove');
      else if (k === 'z' && (e.ctrlKey || e.metaKey || !e.shiftKey)) this.undo(ctx);
      else if (k === 'y') this.redo(ctx);
      else if (k === 'h') this._toggleHint(ctx);
    };
    window.addEventListener('keydown', this._onKey);
  },

  _syncToolVisibility(ctx) {
    const tool = ctx.state.tool;
    ctx.tweezers.setVisible(tool === 'tweezers' || tool === 'remove');
    ctx.beadPen.setVisible(tool === 'pen');
    if (tool !== 'tweezers') ctx.state.heldColor = -1;
    this._refreshHeldVisual(ctx);
  },

  _refreshHeldVisual(ctx) {
    const { state } = ctx;
    if (state.tool === 'tweezers' && state.heldColor >= 0) {
      ctx.tweezers.setOpen(0.08);
      ctx.heldBeads.showTweezersBead(ctx.tweezers.group.position, state.heldColor);
    } else if (state.tool === 'pen' && state.penColor >= 0 && state.penCount > 0) {
      ctx.heldBeads.showPenStack(ctx.beadPen.group, state.penColor, state.penCount);
    } else {
      ctx.tweezers.setOpen(0.95);
      ctx.heldBeads.clear();
    }
  },

  _setTool(ctx, tool) {
    ctx.state.tool = tool;
    this._syncToolVisibility(ctx);
    this._renderUI(ctx);
  },

  _toggleHint(ctx) {
    ctx.state.hintActive = !ctx.state.hintActive;
    this._updateHints(ctx);
    this._renderUI(ctx);
  },

  _updateHints(ctx) {
    const { state } = ctx;
    if (!state.hintActive || state.mode === 'free' || !state.targetGrid) {
      ctx.pegboard.clearHints();
      return;
    }
    const slot = state.traySlots[state.selectedSlot];
    if (!slot) {
      ctx.pegboard.clearHints();
      return;
    }
    ctx.pegboard.updateHints(state.targetGrid, state.grid, slot.colorIdx, PALETTE[slot.colorIdx].hex);
  },

  _renderUI(ctx) {
    const { state } = ctx;
    const prog = computePlaceProgress(state);
    const pct = Math.round(prog.ratio * 100);
    const canFinish = state.mode === 'free' ? prog.placed > 0 : prog.correct >= prog.total && prog.total > 0;

    const colorRows = state.traySlots
      .map((slot, i) => {
        if (!slot.poured) return '';
        const col = PALETTE[slot.colorIdx];
        const rem = state.mode === 'free' ? slot.count : getColorRemaining(state, slot.colorIdx);
        const sel = i === state.selectedSlot ? 'selected' : '';
        return `
          <button class="color-row ${sel} ${rem === 0 && state.mode === 'pattern' ? 'done' : ''}" data-sel-slot="${i}">
            <span class="swatch" style="background:${col.hex}"></span>
            <div class="color-meta">
              <span class="color-name">${col.name}</span>
              <span class="color-code">${col.id} · 符号 ${col.symbol}</span>
            </div>
            <span class="color-count">${state.mode === 'free' ? `余 ${slot.count}` : rem === 0 ? '完成' : `余 ${rem}`}</span>
          </button>`;
      })
      .join('');

    const layer = ctx.hud.setStageHTML(`
      <div class="side-panel-left glass-card">
        <div class="panel-title">
          <span>豆盘色卡</span>
          <span>${state.tool === 'pen' ? `笔管 ${state.penCount}` : state.heldColor >= 0 ? '已夹豆' : '点击选色'}</span>
        </div>
        <div class="color-list">${colorRows}</div>
      </div>

      <div class="side-panel-right glass-card">
        <div class="panel-title">
          <span>拼豆进度</span>
          <span>${pct}%</span>
        </div>
        <div class="meter"><div style="width:${pct}%"></div></div>
        <div style="font-size:12px;color:var(--ink-soft)">
          ${
            state.mode === 'free'
              ? `已放置 <strong>${prog.placed}</strong> 颗`
              : `正确 <strong>${prog.correct}</strong> / ${prog.total} 颗${
                  prog.wrong > 0 ? ` · <span style="color:#d9534f">误放 ${prog.wrong}</span>` : ''
                }`
          }
        </div>
        <canvas class="mini-map" id="mini-map-canvas" width="160" height="160"></canvas>
        <button class="btn btn-teal" id="btn-auto-place">${icon('sparkle', 14)} 自动完成（演示）</button>
        <button class="btn btn-primary" id="btn-next-cover" ${canFinish ? '' : 'disabled'}>
          去铺烫纸 ${icon('check', 15)}
        </button>
      </div>

      <div class="bottom-bar glass-card">
        <button class="tool-btn ${state.tool === 'tweezers' ? 'active' : ''}" data-tool="tweezers">
          ${icon('tweezers', 15)} 镊子 <small style="opacity:.7">1</small>
        </button>
        <button class="tool-btn ${state.tool === 'pen' ? 'active' : ''}" data-tool="pen">
          ${icon('pen', 15)} 拼豆笔 <small style="opacity:.7">2</small>
        </button>
        <button class="tool-btn ${state.tool === 'remove' ? 'active' : ''}" data-tool="remove">
          ${icon('eraser', 15)} 取豆 <small style="opacity:.7">3</small>
        </button>
        <div class="tool-divider"></div>
        <button class="tool-btn" id="btn-undo" ${state.undoStack.length ? '' : 'disabled'}>${icon('undo', 15)} 撤销</button>
        <button class="tool-btn" id="btn-redo" ${state.redoStack.length ? '' : 'disabled'}>${icon('redo', 15)} 重做</button>
        <div class="tool-divider"></div>
        <button class="tool-btn ${state.hintActive ? 'active' : ''}" id="btn-hint">${icon('bulb', 15)} 提示</button>
        <button class="tool-btn ${state.blueprintVisible ? 'active' : ''}" id="btn-bp">${icon('eye', 15)} 图纸</button>
      </div>
    `);

    this._drawMiniMap(ctx, layer.querySelector('#mini-map-canvas'));

    layer.querySelectorAll('[data-sel-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.audio.unlock();
        const sIdx = Number(btn.dataset.selSlot);
        state.selectedSlot = sIdx;
        const slot = state.traySlots[sIdx];
        if (state.tool === 'pen' && slot) {
          this._loadPenFromSlot(ctx, sIdx);
        }
        ctx.sortingTray.syncSlots(state.traySlots, sIdx);
        this._updateHints(ctx);
        this._renderUI(ctx);
      });
    });

    layer.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.audio.unlock();
        this._setTool(ctx, btn.dataset.tool);
      });
    });
    layer.querySelector('#btn-undo').addEventListener('click', () => {
      ctx.audio.unlock();
      this.undo(ctx);
    });
    layer.querySelector('#btn-redo').addEventListener('click', () => {
      ctx.audio.unlock();
      this.redo(ctx);
    });
    layer.querySelector('#btn-hint').addEventListener('click', () => {
      ctx.audio.unlock();
      this._toggleHint(ctx);
    });
    layer.querySelector('#btn-bp').addEventListener('click', () => {
      ctx.audio.unlock();
      state.blueprintVisible = !state.blueprintVisible;
      ctx.pegboard.setBlueprintVisible(state.blueprintVisible);
      this._renderUI(ctx);
    });
    layer.querySelector('#btn-auto-place').addEventListener('click', () => {
      ctx.audio.unlock();
      this.autoPlace(ctx, 26);
    });
    layer.querySelector('#btn-next-cover').addEventListener('click', () => {
      ctx.audio.unlock();
      ctx.audio.snap();
      this._stopAuto();
      ctx.stages.go('cover', { side: 'front' });
    });
  },

  _drawMiniMap(ctx, canvas) {
    if (!canvas) return;
    const g = canvas.getContext('2d');
    const s = canvas.width;
    g.fillStyle = '#faf6ef';
    g.fillRect(0, 0, s, s);
    const cell = s / BOARD_SIZE;
    for (let z = 0; z < BOARD_SIZE; z++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const idx = z * BOARD_SIZE + x;
        const target = ctx.state.targetGrid ? ctx.state.targetGrid[idx] : -1;
        const cur = ctx.state.grid[idx];
        if (cur >= 0) {
          g.fillStyle = PALETTE[cur].hex;
          g.fillRect(x * cell, z * cell, cell, cell);
        } else if (target >= 0) {
          g.fillStyle = 'rgba(180,165,150,0.28)';
          g.fillRect(x * cell + 0.5, z * cell + 0.5, cell - 1, cell - 1);
        }
      }
    }
  },

  _loadPenFromSlot(ctx, slotIdx) {
    const { state } = ctx;
    const slot = state.traySlots[slotIdx];
    if (!slot || !slot.poured || slot.count <= 0) {
      ctx.hud.toast('这格豆子已经用完啦');
      return;
    }
    const maxFill = Math.max(1, Math.round(GAME_CONFIG.penCapacity * (slot.pUp || GAME_CONFIG.pUpInitial)));
    state.penColor = slot.colorIdx;
    state.penCount = Math.min(maxFill, slot.count);
    ctx.audio.shake(0.45);
    ctx.hud.toast(`拼豆笔已装填 ${state.penCount} 颗「${PALETTE[slot.colorIdx].name}」`);
    this._refreshHeldVisual(ctx);
  },

  _placeBeadAt(ctx, idx, colorIdx, { recordUndo = true, allowBounce = true } = {}) {
    const { state } = ctx;
    if (colorIdx < 0) return false;
    const prev = state.grid[idx];
    if (prev === colorIdx) return false;

    // 真实模式：偶尔弹开滚落
    if (allowBounce && state.settings.realism && Math.random() < GAME_CONFIG.bounceChance) {
      const gx = idx % BOARD_SIZE;
      const gz = Math.floor(idx / BOARD_SIZE);
      const wp = ctx.pegboard.gridToWorld(gx, gz, 0.55);
      ctx.looseBeads.spawn(
        wp.x,
        wp.y,
        wp.z,
        (Math.random() - 0.5) * 28,
        18 + Math.random() * 14,
        (Math.random() - 0.5) * 28,
        colorIdx
      );
      ctx.audio.roll();
      ctx.hud.toast('哎呀，这颗豆子弹开滚走啦！再放一颗吧', 1600);
      return false;
    }

    if (recordUndo) {
      state.undoStack.push({ idx, prev, next: colorIdx });
      if (state.undoStack.length > 200) state.undoStack.shift();
      state.redoStack = [];
    }

    state.grid[idx] = colorIdx;
    const isError =
      state.settings.showErrors &&
      state.mode === 'pattern' &&
      state.targetGrid &&
      state.targetGrid[idx] !== colorIdx;
    ctx.beadField.setBead(idx, getColorByIndex(colorIdx), { animate: true, isError });
    ctx.audio.beadClick();

    // 豆盘计数减少
    const s = state.traySlots.find((sl) => sl.colorIdx === colorIdx);
    if (s && s.count > 0) s.count--;
    ctx.sortingTray.syncSlots(state.traySlots, state.selectedSlot);

    this._updateHints(ctx);
    this._renderUI(ctx);
    return true;
  },

  _removeBeadAt(ctx, idx, recordUndo = true) {
    const { state } = ctx;
    const prev = state.grid[idx];
    if (prev < 0) return false;
    if (recordUndo) {
      state.undoStack.push({ idx, prev, next: -1 });
      state.redoStack = [];
    }
    state.grid[idx] = -1;
    ctx.beadField.removeBead(idx);
    ctx.audio.tweezers();
    const s = state.traySlots.find((sl) => sl.colorIdx === prev);
    if (s) s.count++;
    ctx.sortingTray.syncSlots(state.traySlots, state.selectedSlot);
    this._updateHints(ctx);
    this._renderUI(ctx);
    return true;
  },

  undo(ctx) {
    const { state } = ctx;
    const op = state.undoStack.pop();
    if (!op) return;
    state.redoStack.push(op);
    state.grid[op.idx] = op.prev;
    if (op.prev < 0) ctx.beadField.removeBead(op.idx);
    else {
      const isErr =
        state.settings.showErrors && state.targetGrid && state.targetGrid[op.idx] !== op.prev;
      ctx.beadField.setBead(op.idx, getColorByIndex(op.prev), { animate: false, isError: isErr });
    }
    ctx.audio.snap();
    this._updateHints(ctx);
    this._renderUI(ctx);
  },

  redo(ctx) {
    const { state } = ctx;
    const op = state.redoStack.pop();
    if (!op) return;
    state.undoStack.push(op);
    state.grid[op.idx] = op.next;
    if (op.next < 0) ctx.beadField.removeBead(op.idx);
    else {
      const isErr =
        state.settings.showErrors && state.targetGrid && state.targetGrid[op.idx] !== op.next;
      ctx.beadField.setBead(op.idx, getColorByIndex(op.next), { animate: true, isError: isErr });
    }
    ctx.audio.snap();
    this._updateHints(ctx);
    this._renderUI(ctx);
  },

  _handleMove(ctx, info) {
    const hit = ctx.input.raycastPlaneY(BEAD_BASE_Y + 0.35, new THREE.Vector3(), info.ndc);
    if (!hit) return;

    const { state } = ctx;
    const slot = state.traySlots[state.selectedSlot];
    const activeColor =
      state.tool === 'pen' && state.penColor >= 0
        ? state.penColor
        : state.heldColor >= 0
        ? state.heldColor
        : slot?.colorIdx ?? -1;

    if (state.tool === 'tweezers' || state.tool === 'remove') {
      ctx.tweezers.targetPos.set(hit.x, BEAD_BASE_Y + 0.9, hit.z);
    } else if (state.tool === 'pen') {
      ctx.beadPen.targetPos.set(hit.x, BEAD_BASE_Y + 0.8, hit.z);
    }

    const cell = ctx.pegboard.worldToGrid(hit.x, hit.z);
    this._hoverCell = cell;
    if (cell) {
      const hex = activeColor >= 0 ? PALETTE[activeColor].hex : '#ee8fae';
      ctx.pegboard.setHover(cell.x, cell.z, hex, state.tool !== 'remove' && activeColor >= 0);
    } else {
      ctx.pegboard.setHover(null, null);
    }
  },

  _handleDown(ctx, info) {
    if (info.button !== 0) return;
    if (ctx.state.tool === 'pen' && ctx.state.penCount > 0) {
      const hit = ctx.input.raycastPlaneY(BEAD_BASE_Y + 0.35, new THREE.Vector3(), info.ndc);
      const cell = hit ? ctx.pegboard.worldToGrid(hit.x, hit.z) : null;
      if (cell) {
        this._penDragging = true;
        this._lastPenIdx = cell.idx;
        if (this._placeBeadAt(ctx, cell.idx, ctx.state.penColor)) {
          ctx.state.penCount = Math.max(0, ctx.state.penCount - 1);
          this._refreshHeldVisual(ctx);
          this._renderUI(ctx);
        }
      }
    }
  },

  _handleDrag(ctx, info) {
    if (!this._penDragging || ctx.state.tool !== 'pen' || ctx.state.penCount <= 0) return;
    const hit = ctx.input.raycastPlaneY(BEAD_BASE_Y + 0.35, new THREE.Vector3(), info.ndc);
    if (!hit) return;
    const cell = ctx.pegboard.worldToGrid(hit.x, hit.z);
    if (cell && cell.idx !== this._lastPenIdx) {
      this._lastPenIdx = cell.idx;
      if (this._placeBeadAt(ctx, cell.idx, ctx.state.penColor)) {
        ctx.state.penCount = Math.max(0, ctx.state.penCount - 1);
        this._refreshHeldVisual(ctx);
        this._renderUI(ctx);
      }
    }
  },

  async _handleClick(ctx, info) {
    if (info.button !== 0 || this._busyFetch) return;
    ctx.audio.unlock();
    const { state } = ctx;

    // 1. 点击散落豆收回
    const looseHits = ctx.input.raycastObjects([ctx.looseBeads.mesh], false, info.ndc);
    if (looseHits.length > 0 && looseHits[0].instanceId !== undefined) {
      const iid = looseHits[0].instanceId;
      const item = ctx.looseBeads.items[iid];
      if (item && item.active && !item.flying) {
        const sIdx = state.traySlots.findIndex((s) => s.colorIdx === item.colorIdx);
        const dst = ctx.sortingTray.getSlotWorldPos(Math.max(0, sIdx));
        ctx.audio.tweezers();
        ctx.looseBeads.flyBackAndRemove(iid, dst, () => {
          if (sIdx >= 0) state.traySlots[sIdx].count++;
          ctx.sortingTray.syncSlots(state.traySlots, state.selectedSlot);
        });
        return;
      }
    }

    // 2. 点击豆盘格子（选色 / 镊子夹豆 / 拼豆笔装填）
    const trayHits = ctx.input.raycastObjects(ctx.sortingTray.hitTargets, false, info.ndc);
    if (trayHits.length > 0) {
      const sIdx = trayHits[0].object.userData.slotIdx;
      const slot = state.traySlots[sIdx];
      if (!slot || !slot.poured) return;
      state.selectedSlot = sIdx;
      ctx.sortingTray.syncSlots(state.traySlots, sIdx);
      if (state.tool === 'tweezers') {
        state.heldColor = slot.colorIdx;
        ctx.audio.tweezers();
        this._refreshHeldVisual(ctx);
      } else if (state.tool === 'pen') {
        this._loadPenFromSlot(ctx, sIdx);
      }
      this._updateHints(ctx);
      this._renderUI(ctx);
      return;
    }

    // 3. 点击豆板钉位
    const hit = ctx.input.raycastPlaneY(BEAD_BASE_Y + 0.35, new THREE.Vector3(), info.ndc);
    const cell = hit ? ctx.pegboard.worldToGrid(hit.x, hit.z) : null;
    if (!cell) return;

    if (state.tool === 'remove') {
      this._removeBeadAt(ctx, cell.idx);
      return;
    }

    if (state.tool === 'pen') {
      if (state.penCount <= 0) {
        const slot = state.traySlots[state.selectedSlot];
        if (slot?.poured) this._loadPenFromSlot(ctx, state.selectedSlot);
      }
      if (state.penCount > 0 && this._placeBeadAt(ctx, cell.idx, state.penColor)) {
        state.penCount = Math.max(0, state.penCount - 1);
        this._refreshHeldVisual(ctx);
        this._renderUI(ctx);
      }
      return;
    }

    // 镊子放置（空手时自动快速往返豆盘取当前选中色）
    const slot = state.traySlots[state.selectedSlot];
    let colorToPlace = state.heldColor;
    if (colorToPlace < 0 && slot?.poured) {
      colorToPlace = slot.colorIdx;
      this._busyFetch = true;
      ctx.tweezers.followPointer = false;
      const trayPos = ctx.sortingTray.getSlotWorldPos(state.selectedSlot);
      const dstPos = ctx.pegboard.gridToWorld(cell.x, cell.z, 0.7);
      const startPos = ctx.tweezers.group.position.clone();
      ctx.audio.tweezers();
      await tweens.add({
        duration: 0.14,
        ease: Ease.easeOutCubic,
        onUpdate: (p) => {
          ctx.tweezers.group.position.lerpVectors(startPos, trayPos, p);
        },
      }).promise;
      ctx.heldBeads.showTweezersBead(trayPos, colorToPlace);
      await tweens.add({
        duration: 0.16,
        ease: Ease.easeOutCubic,
        onUpdate: (p) => {
          ctx.tweezers.group.position.lerpVectors(trayPos, dstPos, p);
          ctx.tweezers.group.position.y += Math.sin(p * Math.PI) * 2.2;
          ctx.heldBeads.showTweezersBead(ctx.tweezers.group.position, colorToPlace);
        },
      }).promise;
      ctx.tweezers.followPointer = true;
      this._busyFetch = false;
    }

    if (colorToPlace >= 0) {
      this._placeBeadAt(ctx, cell.idx, colorToPlace);
      state.heldColor = -1;
      this._refreshHeldVisual(ctx);
    }
  },

  _updateProgressOnly(ctx) {
    const prog = computePlaceProgress(ctx.state);
    const pct = Math.round(prog.ratio * 100);
    const canFinish =
      ctx.state.mode === 'free' ? prog.placed > 0 : prog.correct >= prog.total && prog.total > 0;
    const pctEl = ctx.hud.stageLayer.querySelector('.side-panel-right .panel-title span:last-child');
    if (pctEl) pctEl.textContent = `${pct}%`;
    const barEl = ctx.hud.stageLayer.querySelector('.side-panel-right .meter > div');
    if (barEl) barEl.style.width = `${pct}%`;
    const nextBtn = ctx.hud.stageLayer.querySelector('#btn-next-cover');
    if (nextBtn) nextBtn.disabled = !canFinish;
    this._drawMiniMap(ctx, ctx.hud.stageLayer.querySelector('#mini-map-canvas'));
  },

  /** 演示自动完成（批量放置+增量刷新 UI，流畅不卡顿） */
  autoPlace(ctx, speed = 42) {
    this._stopAuto();
    const { state } = ctx;
    if (!state.targetGrid) return;

    const todo = [];
    for (let i = 0; i < state.targetGrid.length; i++) {
      const t = state.targetGrid[i];
      if (t >= 0 && state.grid[i] !== t) todo.push({ idx: i, colorIdx: t });
    }
    if (todo.length === 0) {
      ctx.hud.toast('已经全部摆好啦！可以去铺烫纸了');
      return;
    }

    const perTick = Math.max(4, Math.round(speed / 10));
    this._autoTimer = setInterval(() => {
      if (state.stage !== 'place') {
        this._stopAuto();
        return;
      }
      for (let k = 0; k < perTick; k++) {
        const item = todo.shift();
        if (!item) {
          this._stopAuto();
          this._updateHints(ctx);
          this._renderUI(ctx);
          ctx.hud.toast('摆豆完成！点击「去铺烫纸」继续吧');
          ctx.audio.ding(true);
          return;
        }
        state.grid[item.idx] = item.colorIdx;
        ctx.beadField.setBead(item.idx, getColorByIndex(item.colorIdx), {
          animate: false,
          isError: false,
        });
      }
      ctx.audio.beadClick(1.0 + Math.random() * 0.2);
      this._updateProgressOnly(ctx);
    }, 45);
  },

  _stopAuto() {
    if (this._autoTimer) {
      clearInterval(this._autoTimer);
      this._autoTimer = null;
    }
  },

  update(ctx) {
    this._refreshHeldVisual(ctx);
  },

  exit(ctx) {
    this._stopAuto();
    this._unsub?.();
    window.removeEventListener('keydown', this._onKey);
    ctx.tweezers.setVisible(false);
    ctx.beadPen.setVisible(false);
    ctx.heldBeads.clear();
    ctx.pegboard.setHover(null, null);
    ctx.pegboard.clearHints();
  },
};
