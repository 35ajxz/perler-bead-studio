// 设置面板弹窗（音量 / 画质 / 时间段 / 真实模式 / 辅助开关）
import { QUALITY_PRESETS, TIME_PRESETS } from '../config.js';
import { icon } from './icons.js';

export function createSettingsModal({ settings, onChange, onClose }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const box = document.createElement('div');
  box.className = 'modal-box glass-card';
  box.style.width = 'min(480px, 94vw)';
  backdrop.appendChild(box);

  const renderSeg = (key, options, current) =>
    `<div class="seg-group">${Object.entries(options)
      .map(
        ([k, v]) =>
          `<button class="seg-btn ${current === k ? 'active' : ''}" data-seg="${key}" data-val="${k}">${v.label}</button>`
      )
      .join('')}</div>`;

  const render = () => {
    box.innerHTML = `
      <div class="modal-header">
        <h2>设置</h2>
        <button class="icon-btn" id="btn-close-set">${icon('close', 18)}</button>
      </div>
      <div style="overflow-y:auto;padding-right:4px">
        <div class="setting-row">
          <span>时间段氛围</span>
          ${renderSeg('timeOfDay', TIME_PRESETS, settings.timeOfDay)}
        </div>
        <div class="setting-row">
          <span>画面画质</span>
          ${renderSeg('quality', QUALITY_PRESETS, settings.quality)}
        </div>
        <div class="setting-row">
          <span>音效音量</span>
          <input type="range" min="0" max="1" step="0.05" value="${settings.sfxVolume}" data-range="sfxVolume" />
        </div>
        <div class="setting-row">
          <span>八音盒音乐</span>
          <input type="range" min="0" max="1" step="0.05" value="${settings.musicVolume}" data-range="musicVolume" />
        </div>
        <div class="setting-row">
          <span>环境氛围声</span>
          <input type="range" min="0" max="1" step="0.05" value="${settings.ambienceVolume}" data-range="ambienceVolume" />
        </div>
        <div class="setting-row">
          <span>真实模式（溅出、弹开、翘曲、掉落）</span>
          <input type="checkbox" ${settings.realism ? 'checked' : ''} data-chk="realism" style="width:18px;height:18px;accent-color:var(--pink)" />
        </div>
        <div class="setting-row">
          <span>图纸色号符号</span>
          <input type="checkbox" ${settings.showSymbols ? 'checked' : ''} data-chk="showSymbols" style="width:18px;height:18px;accent-color:var(--pink)" />
        </div>
        <div class="setting-row">
          <span>摆错颜色提示</span>
          <input type="checkbox" ${settings.showErrors ? 'checked' : ''} data-chk="showErrors" style="width:18px;height:18px;accent-color:var(--pink)" />
        </div>
        <div class="setting-row">
          <span>熨烫热感视图</span>
          <input type="checkbox" ${settings.heatView ? 'checked' : ''} data-chk="heatView" style="width:18px;height:18px;accent-color:var(--pink)" />
        </div>
      </div>
    `;

    box.querySelector('#btn-close-set').addEventListener('click', onClose);
    box.querySelectorAll('[data-seg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.seg;
        const val = btn.dataset.val;
        settings[key] = val;
        onChange(key, val);
        render();
      });
    });
    box.querySelectorAll('[data-range]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.range;
        const val = Number(inp.value);
        settings[key] = val;
        onChange(key, val);
      });
    });
    box.querySelectorAll('[data-chk]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const key = chk.dataset.chk;
        settings[key] = chk.checked;
        onChange(key, chk.checked);
      });
    });
  };

  render();
  return backdrop;
}
