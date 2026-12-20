// 图案册弹窗（12 个内置图纸网格 + 上传图片生成图纸）
import { PATTERNS, renderPatternThumbnail } from '../data/patterns.js';
import { convertImageToPattern, loadImageFile } from '../data/imageToPattern.js';
import { icon } from './icons.js';

export function createPatternBookModal({ onSelectPattern, onClose }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const box = document.createElement('div');
  box.className = 'modal-box glass-card';
  backdrop.appendChild(box);

  let mode = 'list'; // 'list' | 'upload'
  let uploadedImg = null;
  let customPattern = null;
  let optSize = 21;
  let optColors = 8;
  let optRemoveBg = true;

  const renderList = () => {
    box.innerHTML = `
      <div class="modal-header">
        <h2>选择图纸</h2>
        <div style="display:flex;gap:8px;align-items:center">
          <button class="btn btn-teal" id="btn-to-upload">${icon('upload', 15)} 上传图片生成图纸</button>
          <button class="icon-btn" id="btn-close-book">${icon('close', 18)}</button>
        </div>
      </div>
      <div class="pattern-grid" id="pattern-grid"></div>
    `;
    const grid = box.querySelector('#pattern-grid');
    for (const p of PATTERNS) {
      const card = document.createElement('button');
      card.className = 'pattern-card';
      const thumb = renderPatternThumbnail(p, 148);
      card.innerHTML = `
        <img src="${thumb}" alt="${p.name}" />
        <div class="pattern-name">${p.name}</div>
        <div class="pattern-meta">${p.w}×${p.h} · ${p.colorCount} 色 · ${p.totalBeads} 颗</div>
        <div class="stars">${'★'.repeat(p.difficulty)}${'☆'.repeat(3 - p.difficulty)}</div>
      `;
      card.addEventListener('click', () => onSelectPattern(p));
      grid.appendChild(card);
    }

    box.querySelector('#btn-to-upload').addEventListener('click', () => {
      mode = 'upload';
      renderUpload();
    });
    box.querySelector('#btn-close-book').addEventListener('click', onClose);
  };

  const regenerate = () => {
    if (!uploadedImg) return;
    customPattern = convertImageToPattern(uploadedImg, {
      size: optSize,
      maxColors: optColors,
      removeBg: optRemoveBg,
      name: '照片图纸',
    });
    const prev = box.querySelector('#upload-preview-img');
    const info = box.querySelector('#upload-info');
    if (prev) prev.src = renderPatternThumbnail(customPattern, 220);
    if (info) {
      info.textContent = `${customPattern.w}×${customPattern.h} · ${customPattern.colorCount} 色 · 共 ${customPattern.totalBeads} 颗`;
    }
    const useBtn = box.querySelector('#btn-use-custom');
    if (useBtn) useBtn.disabled = customPattern.totalBeads === 0;
  };

  const renderUpload = () => {
    box.innerHTML = `
      <div class="modal-header">
        <h2>上传图片生成图纸</h2>
        <div style="display:flex;gap:8px;align-items:center">
          <button class="btn" id="btn-back-list">返回图纸册</button>
          <button class="icon-btn" id="btn-close-book">${icon('close', 18)}</button>
        </div>
      </div>
      <div class="img-convert-layout">
        <div class="img-preview-box">
          ${
            uploadedImg
              ? '<img id="upload-preview-img" alt="预览" />'
              : '<div style="color:var(--ink-soft);font-size:13px;text-align:center">选择一张 PNG/JPG 图片<br/>会自动匹配到 36 色调色板</div>'
          }
        </div>
        <div style="display:flex;flex-direction:column;gap:12px">
          <input type="file" id="file-input" accept="image/*" style="display:none" />
          <button class="btn btn-teal" id="btn-pick-file">${icon('upload', 15)} 选择图片文件</button>
          <div class="setting-row">
            <span>图纸尺寸：<strong id="lbl-size">${optSize}</strong></span>
            <input type="range" id="rng-size" min="15" max="29" value="${optSize}" />
          </div>
          <div class="setting-row">
            <span>最多颜色：<strong id="lbl-colors">${optColors}</strong></span>
            <input type="range" id="rng-colors" min="4" max="12" value="${optColors}" />
          </div>
          <div class="setting-row">
            <span>自动去除背景</span>
            <input type="checkbox" id="chk-bg" ${optRemoveBg ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--pink)" />
          </div>
          <div id="upload-info" style="font-size:12.5px;color:var(--ink-soft)">尚未生成</div>
          <button class="btn btn-primary" id="btn-use-custom" ${customPattern?.totalBeads ? '' : 'disabled'}>
            ${icon('check', 16)} 使用这份图纸开始创作
          </button>
        </div>
      </div>
    `;

    box.querySelector('#btn-back-list').addEventListener('click', () => {
      mode = 'list';
      renderList();
    });
    box.querySelector('#btn-close-book').addEventListener('click', onClose);
    const fileInput = box.querySelector('#file-input');
    box.querySelector('#btn-pick-file').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        uploadedImg = await loadImageFile(file);
        renderUpload();
        regenerate();
      } catch {
        // 忽略读取失败
      }
    });
    box.querySelector('#rng-size').addEventListener('input', (e) => {
      optSize = Number(e.target.value);
      box.querySelector('#lbl-size').textContent = optSize;
      regenerate();
    });
    box.querySelector('#rng-colors').addEventListener('input', (e) => {
      optColors = Number(e.target.value);
      box.querySelector('#lbl-colors').textContent = optColors;
      regenerate();
    });
    box.querySelector('#chk-bg').addEventListener('change', (e) => {
      optRemoveBg = e.target.checked;
      regenerate();
    });
    box.querySelector('#btn-use-custom').addEventListener('click', () => {
      if (customPattern && customPattern.totalBeads > 0) onSelectPattern(customPattern);
    });
    if (uploadedImg) regenerate();
  };

  if (mode === 'list') renderList();
  return backdrop;
}
