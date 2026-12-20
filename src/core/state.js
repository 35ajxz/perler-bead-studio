// 全局游戏状态与持久化设置/作品集
import { BOARD_SIZE, GAME_CONFIG } from '../config.js';
import { getPatternById, patternToBoardGrid } from '../data/patterns.js';
import { events } from './events.js';

const SETTINGS_KEY = 'perler.settings.v1';
const GALLERY_KEY = 'perler.gallery.v1';
const TOTAL = BOARD_SIZE * BOARD_SIZE;

const DEFAULT_SETTINGS = {
  sfxVolume: 0.75,
  musicVolume: 0.35,
  ambienceVolume: 0.35,
  quality: 'high',
  timeOfDay: 'afternoon',
  realism: true,      // 真实模式：弹开、溅出、翘曲、掉落
  showHints: true,    // 高亮提示
  showSymbols: true,  // 图纸符号
  showErrors: true,   // 错色提示
  heatView: false,    // 热感视图
  muted: false,
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // 忽略配额错误
  }
}

export function loadGallery() {
  try {
    const raw = localStorage.getItem(GALLERY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveGallery(list) {
  try {
    localStorage.setItem(GALLERY_KEY, JSON.stringify(list.slice(0, GAME_CONFIG.maxGallery)));
    return true;
  } catch {
    return false;
  }
}

export function createInitialState() {
  const settings = loadSettings();
  return {
    stage: 'title',
    mode: 'pattern', // 'pattern' | 'free'
    pattern: null,
    targetGrid: null, // Int16Array(841) 图纸目标色索引或 -1
    grid: new Int16Array(TOTAL).fill(-1), // 当前豆板已放豆子色索引
    meltT: new Float32Array(TOTAL),
    meltB: new Float32Array(TOTAL),
    temp: new Float32Array(TOTAL).fill(25),
    scorch: new Float32Array(TOTAL),

    // 豆盘 12 格：{ colorIdx, count, needed, poured, pUp }
    traySlots: [],
    selectedSlot: 0,
    tool: 'tweezers', // 'tweezers' | 'pen' | 'remove'
    heldColor: -1,    // 镊子正夹着的颜色索引
    penColor: -1,
    penCount: 0,
    blueprintVisible: true,
    hintActive: false,

    // 撤销/重做栈
    undoStack: [],
    redoStack: [],

    // 熨烫/冷却/翻面状态
    ironLevel: 0,       // 0=关, 1=低, 2=中, 3=高
    ironTemp: 25,
    ironReady: false,
    ironStyle: 'light', // 'light' | 'full'
    ironSide: 'front',  // 'front' | 'back'
    frontDone: false,
    backDone: false,
    skippedBack: false,
    bookPressed: false,
    warpValue: 0,
    droppedCount: 0,
    accessory: 'none', // 'none' | 'keychain' | 'magnet' | 'brooch'
    accessoryCell: -1,
    photoBackdrop: 'desk',
    scoreReport: null,
    galleryViewItem: null,

    settings,
  };
}

export function resetWorkState(state, mode = 'pattern', pattern = null) {
  state.mode = mode;
  if (mode === 'pattern') {
    state.pattern = pattern || getPatternById('heart');
    state.targetGrid = patternToBoardGrid(state.pattern);
  } else {
    state.pattern = {
      id: 'free_' + Date.now(),
      name: '自由创作',
      difficulty: 1,
      w: BOARD_SIZE,
      h: BOARD_SIZE,
      cells: new Int16Array(TOTAL).fill(-1),
      colorCounts: [],
      colorCount: 0,
      totalBeads: 0,
    };
    state.targetGrid = null;
  }

  state.grid.fill(-1);
  state.meltT.fill(0);
  state.meltB.fill(0);
  state.temp.fill(25);
  state.scorch.fill(0);
  state.traySlots = [];
  state.selectedSlot = 0;
  state.tool = 'tweezers';
  state.heldColor = -1;
  state.penColor = -1;
  state.penCount = 0;
  state.blueprintVisible = mode === 'pattern';
  state.hintActive = false;
  state.undoStack = [];
  state.redoStack = [];
  state.ironSide = 'front';
  state.frontDone = false;
  state.backDone = false;
  state.skippedBack = false;
  state.bookPressed = false;
  state.warpValue = 0;
  state.droppedCount = 0;
  state.accessory = 'none';
  state.accessoryCell = -1;
  state.scoreReport = null;

  events.emit('stateReset', state);
}

/** 计算当前放置进度 */
export function computePlaceProgress(state) {
  if (state.mode === 'free' || !state.targetGrid) {
    let placed = 0;
    for (let i = 0; i < TOTAL; i++) if (state.grid[i] >= 0) placed++;
    return { total: placed, correct: placed, placed, wrong: 0, ratio: placed > 0 ? 1 : 0 };
  }
  let total = 0;
  let correct = 0;
  let placed = 0;
  let wrong = 0;
  for (let i = 0; i < TOTAL; i++) {
    const t = state.targetGrid[i];
    const g = state.grid[i];
    if (g >= 0) placed++;
    if (t >= 0) {
      total++;
      if (g === t) correct++;
      else if (g >= 0) wrong++;
    } else if (g >= 0) {
      wrong++;
    }
  }
  return { total, correct, placed, wrong, ratio: total > 0 ? correct / total : 1 };
}

/** 按当前已放置豆子计算每个豆盘颜色的剩余需求 */
export function getColorRemaining(state, colorIdx) {
  if (state.mode === 'free' || !state.targetGrid) return 0;
  let rem = 0;
  for (let i = 0; i < TOTAL; i++) {
    if (state.targetGrid[i] === colorIdx && state.grid[i] !== colorIdx) rem++;
  }
  return rem;
}
