// 12 个精选可爱像素风内置图纸（支持镜像对称，自动居中放到 29×29 豆板）
import { BOARD_SIZE } from '../config.js';
import { getColorByIndex, getColorIndex, PALETTE } from './palette.js';

const RAW_PATTERNS = [
  // 1. 粉嫩爱心
  {
    id: 'heart',
    name: '草莓爱心',
    difficulty: 1,
    legend: { o: 'K03', r: 'P02', p: 'P01', w: 'W01', d: 'P03' },
    rows: [
      '..ooo...ooo..',
      '.orwro.orrro.',
      'orwprrorrrrro',
      'orprrrrrrrrdo',
      'orrrrrrrrrrdo',
      '.orrrrrrrrdo.',
      '..orrrrrrdo..',
      '...orrrrdo...',
      '....orrdo....',
      '.....odo.....',
      '......o......',
    ],
  },
  // 2. 甜草莓
  {
    id: 'strawberry',
    name: '甜美草莓',
    difficulty: 2,
    legend: { o: 'N03', g: 'G02', l: 'G01', r: 'R01', s: 'S01', y: 'Y01', w: 'W01' },
    mirror: true,
    rows: [
      '......l',
      '....ggg',
      '...gllg',
      '..ooooo',
      '.orwrrr',
      'orwryrr',
      'orryrrr',
      'orrrryr',
      'osrrrsr',
      '.osysrr',
      '..osrrr',
      '...oooo',
    ],
  },
  // 3. 小蘑菇
  {
    id: 'mushroom',
    name: '森林小蘑菇',
    difficulty: 1,
    legend: { o: 'N03', r: 'R01', s: 'S01', w: 'W01', c: 'W02', k: 'K04', p: 'P01' },
    mirror: true,
    rows: [
      '....ooo',
      '..oorrr',
      '.orwwrr',
      'orwwrrr',
      'orrrrww',
      'orssrrw',
      'osrrrro',
      '.oooooo',
      '..occcc',
      '..ockcp',
      '..occcc',
      '...oooo',
    ],
  },
  // 4. 小猫脸
  {
    id: 'cat',
    name: '奶油小猫',
    difficulty: 2,
    legend: { o: 'N03', w: 'W02', c: 'W01', p: 'P01', k: 'K04', n: 'N01', r: 'P02' },
    mirror: true,
    rows: [
      '.oo....',
      'oppo...',
      'opwoooo',
      'owwwnww',
      'owwwwww',
      'owwkwww',
      'owpwwrw',
      'ocwwwww',
      '.occcww',
      '..ooooo',
    ],
  },
  // 5. 小鸡
  {
    id: 'chick',
    name: '元气小鸡',
    difficulty: 1,
    legend: { o: 'N03', y: 'Y01', d: 'Y02', b: 'O01', k: 'K04', p: 'P01', w: 'W01' },
    mirror: true,
    rows: [
      '.....yo',
      '....oyo',
      '...oyyy',
      '..oywyy',
      '.oyyyyy',
      '.oykybb',
      '.oypobb',
      '.odyyyo',
      '..odddo',
      '...oo..',
    ],
  },
  // 6. 西瓜片
  {
    id: 'watermelon',
    name: '冰甜西瓜',
    difficulty: 1,
    legend: { o: 'K03', g: 'G03', l: 'G01', w: 'W01', r: 'R01', s: 'S01', k: 'K04' },
    mirror: true,
    rows: [
      '......o',
      '.....or',
      '....orr',
      '...orkr',
      '..osrrr',
      '.orrkrr',
      'orrrsrr',
      'owwwwww',
      'ollllll',
      '.oggggg',
      '..ooooo',
    ],
  },
  // 7. 樱花
  {
    id: 'sakura',
    name: '春日樱花',
    difficulty: 2,
    legend: { o: 'S04', p: 'P01', m: 'P02', w: 'W01', y: 'Y01', d: 'O01' },
    mirror: true,
    rows: [
      '....oo.',
      '...oppo',
      '...opwo',
      '.oooppo',
      'oppwpmd',
      'oppmmyy',
      '.ommdyy',
      '..omppo',
      '.opm.op',
      '.ooo..o',
    ],
  },
  // 8. 闪亮星星
  {
    id: 'star',
    name: '摘一颗星',
    difficulty: 1,
    legend: { o: 'N02', y: 'Y01', g: 'M01', w: 'W01', k: 'K04', p: 'P01' },
    mirror: true,
    rows: [
      '......o',
      '.....oy',
      '.....yw',
      '....oyo',
      'oooooyo',
      'oyyyyyw',
      '.ogykyy',
      '..oypyy',
      '..ogyyg',
      '.ogyygy',
      '.og..og',
      '.o....o',
    ],
  },
  // 9. 彩虹云朵
  {
    id: 'rainbow',
    name: '彩虹云朵',
    difficulty: 3,
    legend: {
      o: 'S03',
      r: 'R01',
      a: 'O01',
      y: 'Y01',
      g: 'G01',
      b: 'B01',
      v: 'V01',
      w: 'W01',
      c: 'W02',
    },
    mirror: true,
    rows: [
      '.....rrrr',
      '...rraaaa',
      '..rayyyyy',
      '.rayggggg',
      '.aygbbbbb',
      'aygbvvvvv',
      'ooybvoooo',
      'owwwowwww',
      'owcwwwwww',
      'owwwwwwww',
      '.oooooooo',
    ],
  },
  // 10. 冰淇淋
  {
    id: 'icecream',
    name: '甜筒冰淇淋',
    difficulty: 2,
    legend: {
      o: 'N03',
      p: 'P02',
      w: 'W01',
      m: 'C01',
      r: 'R01',
      n: 'N01',
      d: 'N02',
    },
    mirror: true,
    rows: [
      '.....or',
      '....orr',
      '...opwo',
      '..oppwp',
      '.oppppp',
      '.omwmmm',
      '.ommmmm',
      '..onndn',
      '..ondnd',
      '...onnd',
      '...ondn',
      '....ond',
      '....oo.',
    ],
  },
  // 11. 小青蛙
  {
    id: 'frog',
    name: '池塘小青蛙',
    difficulty: 2,
    legend: { o: 'G03', g: 'G02', l: 'G01', w: 'W01', k: 'K04', p: 'P02', y: 'W02' },
    mirror: true,
    rows: [
      '..ooo..',
      '.owwwo.',
      '.owkwo.',
      'oogggoo',
      'ogggglo',
      'ogpgggg',
      'ogggkgg',
      'oglyyyy',
      '.olyyyy',
      '..ooooo',
    ],
  },
  // 12. 暖心咖啡杯
  {
    id: 'coffee',
    name: '午后咖啡杯',
    difficulty: 3,
    legend: {
      o: 'N03',
      w: 'W02',
      c: 'W01',
      n: 'N01',
      b: 'N02',
      p: 'P02',
      s: 'K01',
    },
    rows: [
      '....s...s....',
      '...s...s.....',
      '....s...s....',
      '..ooooooooo..',
      '..obbbbbbbo..',
      '.ooowwwwwwooo',
      'owowwppppwoow',
      'owowwpwwpwoow',
      'o.owwppppwo.o',
      '..owwwwwwwo..',
      '..occccccwo..',
      '...occccoo...',
      '.ooooooooooo.',
    ],
  },
];

/** 解析行数组为居中放置到 29×29 板的图纸对象 */
export function parsePattern(raw) {
  const expanded = raw.rows.map((row) => {
    if (!raw.mirror) return row;
    const rev = row.slice(0, -1).split('').reverse().join('');
    return row + rev;
  });

  const h = expanded.length;
  const w = Math.max(...expanded.map((r) => r.length));
  const cells = new Int16Array(w * h).fill(-1);
  const countsMap = new Map();

  for (let y = 0; y < h; y++) {
    const row = expanded[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x] || '.';
      if (ch === '.' || ch === ' ') continue;
      const colorId = raw.legend[ch];
      const idx = getColorIndex(colorId);
      if (idx < 0) continue;
      cells[y * w + x] = idx;
      countsMap.set(idx, (countsMap.get(idx) || 0) + 1);
    }
  }

  const colorCounts = [...countsMap.entries()]
    .map(([colorIdx, count]) => ({ colorIdx, count, color: getColorByIndex(colorIdx) }))
    .sort((a, b) => b.count - a.count);

  const totalBeads = colorCounts.reduce((s, item) => s + item.count, 0);

  return {
    id: raw.id,
    name: raw.name,
    difficulty: raw.difficulty || 1,
    w,
    h,
    cells,
    colorCounts,
    colorCount: colorCounts.length,
    totalBeads,
  };
}

/** 将任意图案居中映射到 29×29 的 Int16Array */
export function patternToBoardGrid(pattern) {
  const grid = new Int16Array(BOARD_SIZE * BOARD_SIZE).fill(-1);
  const ox = Math.floor((BOARD_SIZE - pattern.w) / 2);
  const oz = Math.floor((BOARD_SIZE - pattern.h) / 2);
  for (let y = 0; y < pattern.h; y++) {
    for (let x = 0; x < pattern.w; x++) {
      const c = pattern.cells[y * pattern.w + x];
      if (c < 0) continue;
      const bx = ox + x;
      const bz = oz + y;
      if (bx >= 0 && bx < BOARD_SIZE && bz >= 0 && bz < BOARD_SIZE) {
        grid[bz * BOARD_SIZE + bx] = c;
      }
    }
  }
  return grid;
}

/** 绘制图案 2D 缩略图 DataURL */
export function renderPatternThumbnail(pattern, size = 180) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fbf6ee';
  ctx.fillRect(0, 0, size, size);

  const pad = 16;
  const cell = Math.min((size - pad * 2) / pattern.w, (size - pad * 2) / pattern.h);
  const ox = (size - pattern.w * cell) / 2;
  const oy = (size - pattern.h * cell) / 2;

  for (let y = 0; y < pattern.h; y++) {
    for (let x = 0; x < pattern.w; x++) {
      const ci = pattern.cells[y * pattern.w + x];
      if (ci < 0) continue;
      const col = PALETTE[ci];
      const cx = ox + (x + 0.5) * cell;
      const cy = oy + (y + 0.5) * cell;
      ctx.fillStyle = col.hex;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbf6ee';
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.19, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c.toDataURL('image/png');
}

export const PATTERNS = RAW_PATTERNS.map(parsePattern);

export function getPatternById(id) {
  return PATTERNS.find((p) => p.id === id) || PATTERNS[0];
}
