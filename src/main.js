// 拼豆时光 · Bead Atelier 主入口
import '@fontsource/zcool-kuaile/400.css';
import './ui/ui.css';

import * as THREE from 'three';
import Stats from 'three/addons/libs/stats.module.js';

import { GAME_CONFIG, HEAT_CONFIG } from './config.js';
import { createInitialState, resetWorkState, saveSettings } from './core/state.js';
import { RendererSystem } from './core/renderer.js';
import { CameraSystem } from './core/camera.js';
import { InputManager } from './core/input.js';
import { tweens } from './core/tween.js';
import { EnvironmentSystem } from './scene/environment.js';
import { DeskScene } from './scene/desk.js';
import { createBlueprintTexture } from './scene/textures.js';
import { Pegboard } from './objects/pegboard.js';
import { BeadField } from './objects/beadField.js';
import { FusedPiece } from './objects/fusedPiece.js';
import { StorageBox } from './objects/storageBox.js';
import { SortingTray } from './objects/sortingTray.js';
import { HeldBeads } from './objects/heldBeads.js';
import { Tweezers } from './objects/tweezers.js';
import { BeadPen } from './objects/beadPen.js';
import { Iron } from './objects/iron.js';
import { IroningPaper } from './objects/ironingPaper.js';
import { HeavyBook } from './objects/heavyBook.js';
import { SparkleBurst } from './objects/particles.js';
import { LooseBeadsSystem } from './sim/physicsLite.js';
import { AudioManager } from './audio/audio.js';
import { HudManager } from './ui/hud.js';
import { createSettingsModal } from './ui/settings.js';
import { getColorByIndex, PALETTE } from './data/palette.js';
import { getPatternById, patternToBoardGrid } from './data/patterns.js';
import { StageManager } from './stages/StageManager.js';
import { chooseStage, titleStage } from './stages/titleAndChoose.js';
import { setupStage } from './stages/setup.js';
import { pourStage } from './stages/pour.js';
import { placeStage } from './stages/place.js';
import { coverStage, heatStage } from './stages/coverAndHeat.js';
import { coolStage, ironStage, peelStage } from './stages/ironAndCool.js';
import { finishStage, flipStage, liftStage, photoStage } from './stages/liftFlipFinish.js';

const params = new URLSearchParams(window.location.search);
const isDebug = params.has('debug');
const initStage = params.get('stage');
const initPatternId = params.get('pattern') || 'strawberry';

const canvas = document.getElementById('scene-canvas');
const uiRoot = document.getElementById('ui-root');

const state = createInitialState();
const scene = new THREE.Scene();

const camera = new CameraSystem(canvas);
const renderer = new RendererSystem(canvas, scene, camera.camera, state.settings.quality);
const input = new InputManager(canvas, camera.camera);
const audio = new AudioManager();
audio.applySettings(state.settings);

const env = new EnvironmentSystem(scene, renderer.renderer, state.settings.quality);
env.setTimeOfDay(state.settings.timeOfDay);

const desk = new DeskScene(scene);
desk.setNightMode(state.settings.timeOfDay === 'night');

const pegboard = new Pegboard(scene);
const beadField = new BeadField();
const fusedPiece = new FusedPiece(scene, beadField);
const storageBox = new StorageBox(scene);
const sortingTray = new SortingTray(scene);
const heldBeads = new HeldBeads(scene);
const tweezers = new Tweezers(scene);
const beadPen = new BeadPen(scene);
const iron = new Iron(scene);
const paper = new IroningPaper(scene);
const book = new HeavyBook(scene);
const looseBeads = new LooseBeadsSystem(scene);
const sparkles = new SparkleBurst();
scene.add(sparkles.points);

// 调试 FPS 面板
let stats = null;
if (isDebug) {
  stats = new Stats();
  stats.dom.style.left = '12px';
  stats.dom.style.top = '12px';
  document.body.appendChild(stats.dom);
}

const ctx = {
  state,
  scene,
  renderer,
  camera,
  input,
  audio,
  env,
  desk,
  pegboard,
  beadField,
  fusedPiece,
  storageBox,
  sortingTray,
  heldBeads,
  tweezers,
  beadPen,
  iron,
  paper,
  book,
  looseBeads,
  sparkles,
  hud: null,
  stages: null,
  demoReady: false,

  goHome() {
    this.stages.go('title');
  },

  toggleMute() {
    state.settings.muted = !state.settings.muted;
    saveSettings(state.settings);
    audio.applySettings(state.settings);
    ctx.hud.updateMuteIcon(state.settings.muted);
    ctx.hud.toast(state.settings.muted ? '已静音' : '已开启声音', 1200);
  },

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  },

  openSettings() {
    const modal = createSettingsModal({
      settings: state.settings,
      onChange: (key, val) => {
        saveSettings(state.settings);
        audio.applySettings(state.settings);
        if (key === 'timeOfDay') {
          env.setTimeOfDay(val);
          desk.setNightMode(val === 'night');
          audio.setAmbience(val);
        } else if (key === 'quality') {
          renderer.setQuality(val, env.sunLight);
        } else if (key === 'showSymbols' && state.targetGrid) {
          const tex = createBlueprintTexture(state.targetGrid, PALETTE, val);
          pegboard.setBlueprintTexture(tex);
        } else if (key === 'heatView') {
          paper.setHeatView(val);
        }
      },
      onClose: () => ctx.hud.closeModal(),
    });
    ctx.hud.showModal(modal);
  },

  resetSceneForNewWork() {
    pegboard.resetPosition();
    pegboard.setBlueprintVisible(state.mode === 'pattern');
    beadField.clearAll();
    fusedPiece.resetTransform();
    looseBeads.clearAll();
    storageBox.closeAllLids();
    sortingTray.syncSlots([], -1);
    paper.resetToRest();
    book.resetToRest();
    iron.setOnRestPad();
    desk.turntableGroup.visible = false;
    desk.setPhotoBackdrop('desk');
  },

  /** 标题界面展示一颗精致的已摆好爱心拼豆 */
  loadTitleShowcase() {
    const heart = getPatternById('heart');
    const grid = patternToBoardGrid(heart);
    pegboard.resetPosition();
    beadField.clearAll();
    fusedPiece.resetTransform();
    const bpTex = createBlueprintTexture(grid, PALETTE, true);
    pegboard.setBlueprintTexture(bpTex);
    pegboard.setBlueprintVisible(true);
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] >= 0) {
        beadField.setBead(i, getColorByIndex(grid[i]), { animate: false });
      }
    }
    // 预填充一点彩色豆盘增加桌面生气
    const demoSlots = heart.colorCounts.slice(0, 6).map((c) => ({
      colorIdx: c.colorIdx,
      count: 45,
      needed: c.count,
      poured: true,
      pUp: 0.6,
    }));
    sortingTray.syncSlots(demoSlots, -1);
  },

  /** 从作品集重建 3D 展示 */
  loadGalleryItemShowcase(item) {
    resetWorkState(state, 'pattern', {
      id: item.id,
      name: item.name,
      difficulty: 2,
      w: 29,
      h: 29,
      cells: new Int16Array(item.cells),
      colorCounts: [],
      colorCount: 0,
      totalBeads: 0,
    });
    beadField.clearAll();
    fusedPiece.resetTransform();
    state.grid.set(item.cells);
    for (let i = 0; i < item.meltT.length; i++) {
      state.meltT[i] = (item.meltT[i] / 255) * 1.5;
      state.meltB[i] = (item.meltB[i] / 255) * 1.5;
      if (state.grid[i] >= 0) {
        beadField.setBead(i, getColorByIndex(state.grid[i]), {
          animate: false,
          meltT: state.meltT[i],
          meltB: state.meltB[i],
        });
      }
    }
    state.warpValue = item.warp || 0;
    state.accessory = item.accessory || 'none';
    state.accessoryCell = item.accessoryCell ?? -1;
    state.scoreReport = item.score || null;
  },
};

ctx.hud = new HudManager(uiRoot, ctx);
ctx.hud.updateMuteIcon(state.settings.muted);

ctx.stages = new StageManager(ctx);
ctx.stages.register('title', titleStage);
ctx.stages.register('choose', chooseStage);
ctx.stages.register('setup', setupStage);
ctx.stages.register('pour', pourStage);
ctx.stages.register('place', placeStage);
ctx.stages.register('cover', coverStage);
ctx.stages.register('heat', heatStage);
ctx.stages.register('iron', ironStage);
ctx.stages.register('cool', coolStage);
ctx.stages.register('peel', peelStage);
ctx.stages.register('lift', liftStage);
ctx.stages.register('flip', flipStage);
ctx.stages.register('finish', finishStage);
ctx.stages.register('photo', photoStage);

/** 为 URL ?stage= 直达或调试跳转自动补齐前置状态 */
function prepareStateForStage(stageId, patId = 'strawberry') {
  const pat = getPatternById(patId);
  if (!state.pattern || state.stage === 'title') {
    resetWorkState(state, 'pattern', pat);
    ctx.resetSceneForNewWork();
    const tex = createBlueprintTexture(state.targetGrid, PALETTE, state.settings.showSymbols);
    pegboard.setBlueprintTexture(tex);
    pegboard.setBlueprintVisible(true);
    state.traySlots = pat.colorCounts.slice(0, GAME_CONFIG.maxTraySlots).map((c) => ({
      colorIdx: c.colorIdx,
      count: Math.max(c.count, Math.ceil(c.count * GAME_CONFIG.pourOverflowFactor)),
      needed: c.count,
      poured: true,
      pUp: 0.6,
    }));
    sortingTray.syncSlots(state.traySlots, 0);
  }

  const needsBeads = ['cover', 'heat', 'iron', 'cool', 'peel', 'lift', 'flip', 'finish', 'photo'];
  if (needsBeads.includes(stageId) && state.targetGrid) {
    let placed = 0;
    for (let i = 0; i < state.grid.length; i++) if (state.grid[i] >= 0) placed++;
    if (placed === 0) {
      for (let i = 0; i < state.targetGrid.length; i++) {
        const c = state.targetGrid[i];
        if (c >= 0) {
          state.grid[i] = c;
          beadField.setBead(i, getColorByIndex(c), { animate: false });
        }
      }
    }
  }

  const needsIroned = ['cool', 'peel', 'lift', 'flip', 'finish', 'photo'];
  if (needsIroned.includes(stageId)) {
    state.ironLevel = 2;
    state.ironTemp = HEAT_CONFIG.ironTemps[2];
    state.ironReady = true;
    for (let i = 0; i < state.grid.length; i++) {
      if (state.grid[i] >= 0 && state.meltT[i] < 0.6) {
        state.meltT[i] = 0.68;
        state.temp[i] = stageId === 'cool' ? 145 : 32;
      }
    }
    beadField.syncMeltArrays(state.meltT, state.meltB);
    paper.syncMaps(state, 'front');
    paper.mesh.position.set(0, paper.coverY, 0);
    paper.onBoard = true;
  }
}

// 调试钩子 window.__game
window.__game = {
  state,
  ctx,
  goto(stageId, stageParams = {}) {
    if (stageId !== 'title' && stageId !== 'choose') {
      prepareStateForStage(stageId, initPatternId);
    }
    ctx.stages.go(stageId, stageParams);
  },
  autoPour() {
    if (state.stage !== 'pour') return;
    return pourStage.pourAll(ctx);
  },
  autoPlace(speed = 60) {
    if (state.stage !== 'place') return;
    placeStage.autoPlace(ctx, speed);
  },
  autoIron(side = 'front') {
    if (state.stage !== 'iron') {
      prepareStateForStage('iron', initPatternId);
      ctx.stages.go('iron', { side });
    }
    ironStage.startAutoIron(ctx);
  },
  finishAll() {
    prepareStateForStage('finish', initPatternId);
    state.backDone = true;
    for (let i = 0; i < state.grid.length; i++) {
      if (state.grid[i] >= 0) state.meltB[i] = 0.62;
    }
    beadField.syncMeltArrays(state.meltT, state.meltB);
    ctx.stages.go('finish');
  },
  screenshot() {
    return renderer.captureDataURL('image/png', 0.92);
  },
};

// 根据 URL 参数直达或从标题开始
if (initStage && ctx.stages.stages.has(initStage)) {
  if (initStage !== 'title' && initStage !== 'choose') {
    prepareStateForStage(initStage, initPatternId);
  }
  ctx.stages.go(initStage);
} else {
  ctx.stages.go('title');
}

// 主渲染循环
let lastTime = performance.now();
const clockStart = lastTime;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = (now - clockStart) / 1000;

  stats?.begin();
  tweens.update(dt);
  ctx.stages.update(dt, elapsed);
  camera.update(dt, elapsed);
  env.update(dt, elapsed);
  desk.update(dt, elapsed, state.settings.timeOfDay === 'night');
  pegboard.update(elapsed);
  beadField.update(dt);
  fusedPiece.update(dt);
  sortingTray.update(dt);
  tweezers.update(dt, elapsed);
  beadPen.update(dt, elapsed);
  iron.update(dt);
  paper.update(dt, elapsed);
  looseBeads.update(dt);
  sparkles.update(dt, -2.5);

  renderer.render(elapsed);
  stats?.end();
}

requestAnimationFrame(animate);
