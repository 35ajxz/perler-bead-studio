// P5 铺烫纸（cover）与预热熨斗（heat）阶段
import * as THREE from 'three';
import { BEAD_BASE_Y, BEAD_HEIGHT, HEAT_CONFIG } from '../config.js';
import { icon } from '../ui/icons.js';

export const coverStage = {
  enter(ctx, params = {}) {
    const side = params.side || 'front';
    ctx.state.ironSide = side;
    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('cover', 0.9);
    ctx.paper.resetToRest();
    ctx.paper.syncMaps(ctx.state, side);
    ctx.book.resetToRest();
    ctx.pegboard.setHover(null, null);
    ctx.pegboard.clearHints();

    const targetY = side === 'back' ? 1.18 : BEAD_BASE_Y + BEAD_HEIGHT + 0.08;
    let holding = false;
    let placed = false;

    const renderUI = () => {
      const layer = ctx.hud.setStageHTML(`
        <div class="stage-banner glass-card">
          <span>${
            placed
              ? '烫纸已平滑贴合！光滑面朝下'
              : `拖动桌上的半透明烫纸盖到作品上（${side === 'back' ? '背面' : '正面'}）`
          }</span>
          ${
            !placed
              ? `<button class="btn btn-teal" id="btn-auto-cover" style="padding:5px 12px;font-size:12px">一键铺纸</button>`
              : `<button class="btn btn-primary" id="btn-after-cover" style="padding:5px 14px;font-size:12.5px">
                  ${side === 'back' ? '开始熨烫背面' : ctx.state.ironReady ? '开始熨烫' : '去预热熨斗'} ${icon('check', 14)}
                </button>`
          }
        </div>
      `);

      layer.querySelector('#btn-auto-cover')?.addEventListener('click', async () => {
        ctx.audio.unlock();
        if (placed) return;
        placed = true;
        ctx.audio.paper(0.7);
        await ctx.paper.animateDropOntoBoard(targetY);
        renderUI();
      });

      layer.querySelector('#btn-after-cover')?.addEventListener('click', () => {
        ctx.audio.unlock();
        ctx.audio.snap();
        if (side === 'back' || ctx.state.ironReady) {
          ctx.stages.go('iron', { side });
        } else {
          ctx.stages.go('heat', { side });
        }
      });
    };

    renderUI();

    this._unsub = ctx.input.subscribe({
      onDown: (info) => {
        if (info.button !== 0 || placed) return;
        const hits = ctx.input.raycastObjects([ctx.paper.mesh], false, info.ndc);
        if (hits.length > 0) {
          holding = true;
          ctx.audio.unlock();
          ctx.audio.paper(0.45);
          ctx.paper.mesh.position.y = targetY + 3.2;
        }
      },
      onMove: (info) => {
        if (!holding || placed) return;
        const hit = ctx.input.raycastPlaneY(targetY + 3.2, new THREE.Vector3(), info.ndc);
        if (hit) {
          ctx.paper.mesh.position.x = hit.x;
          ctx.paper.mesh.position.z = hit.z;
          ctx.paper.uniforms.uDrop.value = 0.25;
        }
      },
      onUp: async () => {
        if (!holding || placed) return;
        holding = false;
        const d = Math.hypot(ctx.paper.mesh.position.x, ctx.paper.mesh.position.z);
        if (d < 12) {
          placed = true;
          ctx.audio.paper(0.8);
          await ctx.paper.animateDropOntoBoard(targetY);
          renderUI();
        } else {
          ctx.paper.uniforms.uDrop.value = 0;
        }
      },
    });
  },
  exit() {
    this._unsub?.();
  },
};

export const heatStage = {
  enter(ctx, params = {}) {
    const side = params.side || 'front';
    ctx.camera.setLeftOrbit(false);
    ctx.camera.tweenTo('ironHeat', 0.95);
    ctx.iron.setOnRestPad();

    let draggingDial = false;
    let dingPlayed = false;

    const setLevel = (lv) => {
      const clamped = Math.max(0, Math.min(3, lv));
      if (clamped !== ctx.state.ironLevel) {
        ctx.state.ironLevel = clamped;
        ctx.iron.setDialLevel(clamped);
        ctx.audio.dial();
        dingPlayed = false;
        renderUI();
      }
    };

    const renderUI = () => {
      const { state } = ctx;
      const targetTemp = HEAT_CONFIG.ironTemps[state.ironLevel];
      const pct = Math.min(100, Math.round((state.ironTemp / 205) * 100));
      const ready = state.ironLevel > 0 && Math.abs(state.ironTemp - targetTemp) < 6;
      state.ironReady = ready;

      const layer = ctx.hud.setStageHTML(`
        <div class="stage-banner glass-card">
          <span>拖动熨斗旋钮或点击档位预热（推荐「中档」165℃）</span>
        </div>
        <div class="side-panel-right glass-card">
          <div class="panel-title">
            <span>温控旋钮</span>
            <span>${HEAT_CONFIG.ironLabels[state.ironLevel]}档</span>
          </div>
          <div class="seg-group" style="width:100%;justify-content:space-between">
            ${HEAT_CONFIG.ironLabels
              .map(
                (lbl, i) =>
                  `<button class="seg-btn ${state.ironLevel === i ? 'active' : ''}" data-lv="${i}" style="flex:1">${lbl}</button>`
              )
              .join('')}
          </div>
          <div style="font-size:12.5px;display:flex;justify-content:space-between;margin-top:4px">
            <span>当前底板温度</span>
            <strong id="iron-temp-txt">${Math.round(state.ironTemp)}℃</strong>
          </div>
          <div class="meter"><div id="iron-temp-bar" style="width:${pct}%"></div></div>
          <div id="iron-status-txt" style="font-size:12px;color:var(--ink-soft)">
            ${
              state.ironLevel === 0
                ? '指示灯熄灭 · 尚未通电'
                : ready
                ? '已达到设定温度 · 指示灯熄灭'
                : `加热中… 目标 ${targetTemp}℃`
            }
          </div>
          <button class="btn btn-teal" id="btn-steam-test">${icon('flame', 14)} 测试蒸汽键 (S)</button>
          <button class="btn btn-primary" id="btn-pickup-iron" ${state.ironTemp > 95 ? '' : 'disabled'}>
            拿起熨斗去熨烫 ${icon('check', 15)}
          </button>
        </div>
      `);

      layer.querySelectorAll('[data-lv]').forEach((btn) => {
        btn.addEventListener('click', () => {
          ctx.audio.unlock();
          setLevel(Number(btn.dataset.lv));
        });
      });
      layer.querySelector('#btn-steam-test').addEventListener('click', () => {
        ctx.audio.unlock();
        ctx.iron.emitSteamBurst(18);
        ctx.audio.steam(0.55);
        ctx.hud.toast('拼豆熨烫不要开蒸汽哦！保持干烫更平整');
      });
      layer.querySelector('#btn-pickup-iron').addEventListener('click', () => {
        ctx.audio.unlock();
        ctx.audio.snap();
        ctx.stages.go('iron', { side });
      });
    };

    renderUI();

    this._unsub = ctx.input.subscribe({
      onDown: (info) => {
        if (info.button !== 0) return;
        const hits = ctx.input.raycastObjects([ctx.iron.dialHit], false, info.ndc);
        if (hits.length > 0) {
          draggingDial = true;
          ctx.audio.unlock();
        }
      },
      onDrag: (info) => {
        if (!draggingDial) return;
        const lv = Math.max(0, Math.min(3, Math.round(ctx.state.ironLevel + info.dx / 55)));
        setLevel(lv);
      },
      onUp: () => {
        draggingDial = false;
      },
    });

    this._onKey = (e) => {
      if (e.key.toLowerCase() === 's') {
        ctx.audio.unlock();
        ctx.iron.emitSteamBurst(18);
        ctx.audio.steam(0.55);
        ctx.hud.toast('拼豆熨烫不要开蒸汽哦！');
      }
    };
    window.addEventListener('keydown', this._onKey);

    this._tick = (dt) => {
      const { state } = ctx;
      const target = HEAT_CONFIG.ironTemps[state.ironLevel];
      const goal = state.ironLevel === 0 ? HEAT_CONFIG.ambientTemp : target;
      // 压缩为约 5 秒升温到目标
      const rate = (205 - 25) / HEAT_CONFIG.preheatSeconds;
      if (Math.abs(state.ironTemp - goal) > 0.4) {
        const dir = goal > state.ironTemp ? 1 : -0.45;
        state.ironTemp += dir * rate * dt;
        if ((dir > 0 && state.ironTemp > goal) || (dir < 0 && state.ironTemp < goal)) {
          state.ironTemp = goal;
        }
      }
      const heating = state.ironLevel > 0 && state.ironTemp < target - 2;
      ctx.iron.setHeatingLed(heating);

      const wasReady = state.ironReady;
      state.ironReady = state.ironLevel > 0 && state.ironTemp >= target - 5;
      if (state.ironReady && !wasReady && !dingPlayed) {
        dingPlayed = true;
        ctx.audio.ding(false);
        ctx.hud.toast('嘀！熨斗已达目标温度，可以拿起熨烫啦');
        renderUI();
      }

      const txt = document.getElementById('iron-temp-txt');
      const bar = document.getElementById('iron-temp-bar');
      const btn = document.getElementById('btn-pickup-iron');
      if (txt) txt.textContent = `${Math.round(state.ironTemp)}℃`;
      if (bar) bar.style.width = `${Math.min(100, Math.round((state.ironTemp / 205) * 100))}%`;
      if (btn) btn.disabled = state.ironTemp <= 95;
    };
  },

  update(ctx, dt) {
    this._tick?.(dt);
  },

  exit() {
    this._unsub?.();
    window.removeEventListener('keydown', this._onKey);
  },
};
