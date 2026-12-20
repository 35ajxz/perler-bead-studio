// 全局尺寸、布局、画质与模拟调参常量（单位：1 = 1 cm，桌面顶面 y = 0）

export const BOARD_SIZE = 29;          // 豆板行列数
export const PITCH = 0.5;              // 钉距（cm）
export const BOARD_INNER = BOARD_SIZE * PITCH; // 14.5 cm
export const BOARD_MARGIN = 0.6;       // 边距
export const BOARD_TOTAL = BOARD_INNER + BOARD_MARGIN * 2; // 15.7 cm
export const BOARD_THICKNESS = 0.3;    // 透明底板厚度
export const PEG_RADIUS = 0.11;        // 钉子半径
export const PEG_HEIGHT = 0.45;        // 钉子高度

// 豆子尺寸
export const BEAD_OUTER_R = 0.235;
export const BEAD_INNER_R = 0.13;
export const BEAD_HEIGHT = 0.5;
export const BEAD_CORNER_R = 0.04;

// 切割垫厚度
export const MAT_THICKNESS = 0.15;
export const BOARD_BASE_Y = MAT_THICKNESS; // 豆板底面落在切割垫上
export const BEAD_BASE_Y = BOARD_BASE_Y + BOARD_THICKNESS; // 豆子底部坐在透明底板上

// 场景物体布局（cm）
export const LAYOUT = {
  desk: { w: 120, d: 70, thickness: 3.2 },
  mat: { w: 45, d: 30, y: 0 },
  board: { x: 0, y: MAT_THICKNESS, z: 0 },
  storageBox: { x: -30, y: 0, z: -2, w: 24, h: 3.8, d: 18 },
  sortingTray: { x: 20, y: MAT_THICKNESS, z: 4, w: 10.4, h: 1.5, d: 22.8 },
  ironPad: { x: 30, y: 0, z: -16 },
  iron: { x: 30, y: 0.4, z: -16 },
  book: { x: -14, y: 0, z: -20 },
  mug: { x: 16, y: 0, z: -22 },
  plant: { x: -40, y: 0, z: -26 },
  paperRest: { x: -14, y: MAT_THICKNESS + 0.22, z: 12 },
  turntable: { x: 0, y: MAT_THICKNESS, z: 0 },
  lamp: { x: -42, y: 0, z: -8 },
  windowZ: -58,
};

// 相机预设
export const CAMERA_PRESETS = {
  title: { pos: [38, 34, 42], target: [-2, 1, -2], fov: 35 },
  board: { pos: [0, 30, 17], target: [0, 0.4, 0.8], fov: 35 },
  boardClose: { pos: [0, 21, 11], target: [0, 0.4, 0.5], fov: 35 },
  box: { pos: [-22, 24, 17], target: [-28, 1.5, -2], fov: 35 },
  pour: { pos: [-4, 34, 31], target: [-4, 0.8, 0.5], fov: 38 },
  tray: { pos: [21, 22, 17], target: [20, 0.8, 3.5], fov: 35 },
  place: { pos: [4, 28, 22], target: [4, 0.4, 1.0], fov: 36 },
  ironHeat: { pos: [26, 15, -3], target: [30, 2.2, -16], fov: 34 },
  iron: { pos: [0, 29, 15], target: [0, 0.8, 0.5], fov: 35 },
  cover: { pos: [-3, 30, 21], target: [-3, 0.8, 2], fov: 35 },
  cool: { pos: [-2, 26, 19], target: [-2, 1.0, -4], fov: 35 },
  peel: { pos: [8, 20, 18], target: [0, 1.0, 0], fov: 35 },
  lift: { pos: [10, 15, 22], target: [0, 2.5, 0], fov: 35 },
  flip: { pos: [14, 18, 22], target: [0, 2.0, 0], fov: 35 },
  finish: { pos: [12, 13, 21], target: [0, 1.5, 0], fov: 34 },
  photo: { pos: [10, 11, 19], target: [0, 1.4, 0], fov: 32 },
};

// 画质预设
export const QUALITY_PRESETS = {
  low: { label: '流畅', pixelRatio: 1.0, shadowSize: 1024, bloom: false },
  medium: { label: '均衡', pixelRatio: 1.5, shadowSize: 2048, bloom: true },
  high: { label: '极致', pixelRatio: 2.0, shadowSize: 2048, bloom: true },
};

// 热模拟参数（集中调参）
export const HEAT_CONFIG = {
  ambientTemp: 25,           // 室温（℃）
  ironTemps: [0, 130, 165, 205], // 档位：关 / 低 / 中 / 高
  ironLabels: ['关', '低', '中', '高'],
  K_IN: 1.05,                // 导热系数（压下时）
  K_OUT: 0.08,               // 散热系数
  K_OUT_BOOK: 0.14,          // 压书冷却散热系数
  hoverPress: 0.03,          // 悬空热辐射比例
  meltStartTemp: 115,        // 起熔温度（℃）
  meltRate: 0.15,            // dm/dt = max(0, T-115)/60 * meltRate
  maxMelt: 1.5,              // 最大熔度
  scorchTemp: 196,           // 开始焦黄的温度（℃）
  scorchRate: 0.12,          // 焦痕累积速率
  fuseThreshold: 0.35,       // 判定熔合连接的阈值
  holeClosedMelt: 1.0,       // 钥匙扣孔闭合阈值
  overheatMelt: 1.2,         // 过热判定阈值
  heatTimeScale: 1.0,        // 熨斗预热压缩时间约 5 秒
  preheatSeconds: 5.0,
  coolSeconds: 8.0,
  // 熨斗底板椭圆半轴（cm），约 10×6 水滴形
  ironHalfLen: 5.0,
  ironHalfWid: 3.1,
  // 目标风格熔度区间
  styles: {
    light: { id: 'light', label: '轻熔（保留圆孔）', min: 0.45, max: 0.85, desc: '经典像素颗粒感，圆孔隐约可见' },
    full: { id: 'full', label: '全熔（结实平整）', min: 0.85, max: 1.15, desc: '孔洞几乎闭合，手感更结实' },
  },
};

// 物理与玩法参数
export const GAME_CONFIG = {
  maxTraySlots: 12,
  maxGallery: 30,
  pourOverflowFactor: 1.2,   // 倒入量 = 需求 × 1.2
  pourVisualCap: 60,         // 豆盘视觉每格最多豆子数
  pUpInitial: 0.3,
  pUpShakeStep: 0.15,
  pUpMax: 0.9,
  penCapacity: 30,           // 拼豆笔最大装填量
  bounceChance: 0.015,       // 真实模式放豆弹开概率
  maxLooseBeads: 300,
  maxHeldBeads: 40,
};

// 时间段预设
export const TIME_PRESETS = {
  morning: { label: '清晨', icon: 'sun' },
  afternoon: { label: '午后', icon: 'sunset' },
  night: { label: '夜晚', icon: 'moon' },
};

// 顶部可见 8 步骤映射
export const VISIBLE_STEPS = [
  { id: 'choose', label: '选图纸', icon: 'grid' },
  { id: 'pour', label: '备豆', icon: 'tray' },
  { id: 'place', label: '摆豆', icon: 'tweezers' },
  { id: 'cover', label: '铺纸', icon: 'paper' },
  { id: 'iron', label: '熨烫', icon: 'iron' },
  { id: 'cool', label: '冷却', icon: 'book' },
  { id: 'lift', label: '脱模翻面', icon: 'flip' },
  { id: 'finish', label: '完成', icon: 'star' },
];

export const STAGE_TO_STEP = {
  title: -1,
  gallery: -1,
  choose: 0,
  setup: 0,
  pour: 1,
  place: 2,
  cover: 3,
  heat: 4,
  iron: 4,
  cool: 5,
  peel: 5,
  lift: 6,
  flip: 6,
  finish: 7,
  photo: 7,
};
