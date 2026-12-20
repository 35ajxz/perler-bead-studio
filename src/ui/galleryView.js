// 我的作品集弹窗（从 localStorage 读取缩略图，可 3D 查看或删除）
import { loadGallery, saveGallery } from '../core/state.js';
import { icon } from './icons.js';

export function createGalleryModal({ onViewItem, onClose }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const box = document.createElement('div');
  box.className = 'modal-box glass-card';
  backdrop.appendChild(box);

  const render = () => {
    const list = loadGallery();
    box.innerHTML = `
      <div class="modal-header">
        <h2>我的作品集（${list.length}）</h2>
        <button class="icon-btn" id="btn-close-gal">${icon('close', 18)}</button>
      </div>
      ${
        list.length === 0
          ? '<div style="text-align:center;padding:48px 16px;color:var(--ink-soft);font-size:14px">还没有保存的作品，快去创作一颗吧！</div>'
          : '<div class="pattern-grid" id="gal-grid"></div>'
      }
    `;
    box.querySelector('#btn-close-gal').addEventListener('click', onClose);
    const grid = box.querySelector('#gal-grid');
    if (!grid) return;

    list.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'pattern-card';
      card.style.cursor = 'pointer';
      const dateStr = new Date(item.date).toLocaleDateString('zh-CN');
      card.innerHTML = `
        <img src="${item.thumb}" alt="${item.name}" style="object-fit:cover" />
        <div class="pattern-name">${item.name}</div>
        <div class="pattern-meta">${dateStr} · ${item.score?.score ?? 0} 分</div>
        <div class="stars">${'★'.repeat(item.score?.stars ?? 3)}</div>
        <button class="btn" data-del="${idx}" style="padding:4px 10px;font-size:11.5px;margin-top:2px">
          ${icon('trash', 13)} 删除
        </button>
      `;
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-del]')) {
          e.stopPropagation();
          const next = loadGallery();
          next.splice(idx, 1);
          saveGallery(next);
          render();
          return;
        }
        onViewItem(item);
      });
      grid.appendChild(card);
    });
  };

  render();
  return backdrop;
}
