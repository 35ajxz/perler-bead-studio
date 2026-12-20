// HUD 管理器：步骤条、右上控制钮、小贴士卡片、Toast 提示与各阶段面板挂载槽
import { STAGE_TO_STEP, VISIBLE_STEPS } from '../config.js';
import { icon } from './icons.js';

const STAGE_TIPS = {
  title: '欢迎来到拼豆时光，戴上耳机体验清脆的落豆声吧。',
  choose: '新手推荐从「草莓爱心」或「冰甜西瓜」开始，也可以上传喜欢的照片生成图纸。',
  setup: '把图纸压在透明豆板下面，就能透过豆板看清每一个颜色的位置啦。',
  pour: '倒豆后记得「摇一摇」豆盘，竖立（孔朝上）的豆子越多，拼豆笔一次装得越多！',
  place: '左键放置，右键拖拽旋转视角，滚轮缩放。快捷键：1 镊子 / 2 拼豆笔 / 3 取豆 / H 提示 / Z 撤销。',
  cover: '烫纸一定要「光滑面朝下」贴住豆子，否则冷却后可能撕不下来哦。',
  heat: '拼豆推荐「中档」温度，到温后指示灯会熄灭并轻响一声。记得别开蒸汽！',
  iron: '保持画圈轻柔移动，不要在同一位置停留太久，否则烫纸会变焦黄哦。',
  cool: '趁热用厚重的书压平冷却，这样作品冷却后平整不翘边。',
  peel: '顺着对角线慢慢撕开烫纸，听到细碎的沙沙声特别治愈。',
  lift: '如果有些豆子没烫牢，脱模时会留在板上或掉下来，要小心哦。',
  flip: '翻面后再轻轻熨烫另一面，作品会更结实耐玩，也可以选择跳过保持单面质感。',
  finish: '想做钥匙扣的话，要选一颗孔洞还没完全烫合的边缘豆！最后别忘了关熨斗哦。',
  photo: '自由拖动旋转寻找最佳角度，切换不同背景布拍下专属手作大片吧。',
};

export class HudManager {
  constructor(root, ctx) {
    this.root = root;
    this.ctx = ctx;

    this.root.innerHTML = '';

    // 顶部步骤条
    this.stepBar = document.createElement('div');
    this.stepBar.className = 'top-bar glass-card hidden';
    this.root.appendChild(this.stepBar);

    // 右上工具图标
    this.topRight = document.createElement('div');
    this.topRight.className = 'top-right';
    this.btnHome = this._makeIconBtn('home', '返回主页', () => ctx.goHome());
    this.btnMute = this._makeIconBtn('volume', '静音/恢复', () => ctx.toggleMute());
    this.btnFs = this._makeIconBtn('fullscreen', '全屏', () => ctx.toggleFullscreen());
    this.btnSettings = this._makeIconBtn('settings', '设置', () => ctx.openSettings());
    this.topRight.append(this.btnHome, this.btnMute, this.btnFs, this.btnSettings);
    this.root.appendChild(this.topRight);

    // 阶段动态内容容器
    this.stageLayer = document.createElement('div');
    this.stageLayer.className = 'stage-layer';
    this.root.appendChild(this.stageLayer);

    // 弹窗容器
    this.modalLayer = document.createElement('div');
    this.root.appendChild(this.modalLayer);

    // 左下小贴士卡片
    this.tipCard = document.createElement('div');
    this.tipCard.className = 'tip-card glass-card hidden';
    this.root.appendChild(this.tipCard);

    // Toast 容器
    this.toastBox = document.createElement('div');
    this.toastBox.className = 'toast-container';
    this.root.appendChild(this.toastBox);
  }

  _makeIconBtn(ic, title, onClick) {
    const b = document.createElement('button');
    b.className = 'icon-btn';
    b.title = title;
    b.innerHTML = icon(ic, 18);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      this.ctx.audio.unlock();
      onClick();
    });
    return b;
  }

  updateMuteIcon(muted) {
    this.btnMute.innerHTML = icon(muted ? 'mute' : 'volume', 18);
  }

  setStage(stageId) {
    const stepIdx = STAGE_TO_STEP[stageId] ?? -1;
    const isPhoto = stageId === 'photo';
    this.topRight.classList.toggle('hidden', isPhoto);
    this.btnHome.classList.toggle('hidden', stageId === 'title');

    if (stepIdx < 0 || isPhoto) {
      this.stepBar.classList.add('hidden');
    } else {
      this.stepBar.classList.remove('hidden');
      this.stepBar.innerHTML = VISIBLE_STEPS.map((st, i) => {
        const cls = i === stepIdx ? 'active' : i < stepIdx ? 'done' : '';
        return `<div class="step-item ${cls}">${icon(st.icon, 14)}<span>${st.label}</span></div>`;
      }).join('');
    }

    const tip = STAGE_TIPS[stageId];
    if (tip && stageId !== 'title' && stageId !== 'gallery' && !isPhoto) {
      this.tipCard.classList.remove('hidden');
      this.tipCard.innerHTML = `<span class="tip-icon">${icon('bulb', 16)}</span><div>${tip}</div>`;
    } else {
      this.tipCard.classList.add('hidden');
    }
  }

  clearStageUI() {
    this.stageLayer.innerHTML = '';
  }

  setStageHTML(html) {
    this.stageLayer.innerHTML = html;
    return this.stageLayer;
  }

  showModal(node) {
    this.modalLayer.innerHTML = '';
    if (node) this.modalLayer.appendChild(node);
  }

  closeModal() {
    this.modalLayer.innerHTML = '';
  }

  toast(message, duration = 2600) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    this.toastBox.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.28s ease';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
    }, duration);
  }
}
