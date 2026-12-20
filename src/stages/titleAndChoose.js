// 标题与选图纸阶段
import { createPatternBookModal } from '../ui/patternBook.js';
import { createGalleryModal } from '../ui/galleryView.js';
import { resetWorkState } from '../core/state.js';
import { icon } from '../ui/icons.js';

export const titleStage = {
  enter(ctx) {
    ctx.camera.setOrbitAuto(true);
    ctx.camera.setLeftOrbit(true);
    ctx.camera.tweenTo('title', 0.9);
    ctx.desk.turntableGroup.visible = false;
    ctx.desk.setPhotoBackdrop('desk');
    ctx.iron.setOnRestPad();
    ctx.paper.resetToRest();
    ctx.book.resetToRest();
    ctx.tweezers.setVisible(false);
    ctx.beadPen.setVisible(false);
    ctx.heldBeads.clear();
    ctx.pegboard.resetPosition();
    ctx.pegboard.setHover(null, null);
    ctx.pegboard.clearHints();
    ctx.env.setShowcaseMode(false);
    ctx.audio.setSizzle(0);

    // 标题桌面展示一颗已经铺好的漂亮爱心示例
    if (ctx.demoReady !== true) {
      ctx.loadTitleShowcase();
      ctx.demoReady = true;
    }

    const layer = ctx.hud.setStageHTML(`
      <div class="title-overlay">
        <div class="title-badge">
          <h1 class="title-logo">拼豆时光</h1>
          <p class="title-sub">一颗一颗，慢慢来</p>
          <div class="title-actions">
            <button class="btn btn-primary" id="btn-start">${icon('play', 16)} 开始创作</button>
            <button class="btn btn-teal" id="btn-free">${icon('sparkle', 16)} 自由创作</button>
            <button class="btn" id="btn-gallery">${icon('gallery', 16)} 我的作品集</button>
            <button class="btn" id="btn-open-set">${icon('settings', 16)} 设置</button>
          </div>
        </div>
      </div>
    `);

    layer.querySelector('#btn-start').addEventListener('click', () => {
      ctx.audio.unlock();
      ctx.audio.snap();
      ctx.stages.go('choose');
    });
    layer.querySelector('#btn-free').addEventListener('click', () => {
      ctx.audio.unlock();
      ctx.audio.snap();
      resetWorkState(ctx.state, 'free');
      ctx.resetSceneForNewWork();
      ctx.stages.go('pour');
    });
    layer.querySelector('#btn-gallery').addEventListener('click', () => {
      ctx.audio.unlock();
      const modal = createGalleryModal({
        onViewItem: (item) => {
          ctx.hud.closeModal();
          ctx.loadGalleryItemShowcase(item);
          ctx.stages.go('finish', { fromGallery: true });
        },
        onClose: () => ctx.hud.closeModal(),
      });
      ctx.hud.showModal(modal);
    });
    layer.querySelector('#btn-open-set').addEventListener('click', () => {
      ctx.audio.unlock();
      ctx.openSettings();
    });
  },
  exit(ctx) {
    ctx.camera.setOrbitAuto(false);
    ctx.camera.setLeftOrbit(false);
  },
};

export const chooseStage = {
  enter(ctx) {
    ctx.camera.setOrbitAuto(false);
    ctx.camera.tweenTo('board', 0.8);
    const modal = createPatternBookModal({
      onSelectPattern: (pattern) => {
        ctx.audio.unlock();
        ctx.audio.snap();
        ctx.hud.closeModal();
        resetWorkState(ctx.state, 'pattern', pattern);
        ctx.resetSceneForNewWork();
        ctx.stages.go('setup');
      },
      onClose: () => {
        ctx.hud.closeModal();
        ctx.stages.go('title');
      },
    });
    ctx.hud.showModal(modal);
  },
  exit(ctx) {
    ctx.hud.closeModal();
  },
};
