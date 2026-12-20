// 上传图片 → 拼豆图纸转换器（sRGB→Lab ΔE76 匹配 + 限色 + 泛洪去背景）
import { getColorByIndex, PALETTE } from './palette.js';

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function rgbToLab(r, g, b) {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);
  let x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047;
  let y = rl * 0.2126 + gl * 0.7152 + bl * 0.0722;
  let z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x);
  y = f(y);
  z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

const PALETTE_LAB = PALETTE.map((c) => {
  const [r, g, b] = hexToRgb(c.hex);
  return rgbToLab(r, g, b);
});

function deltaE76(a, b) {
  const dl = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return dl * dl + da * da + db * db;
}

function nearestPaletteIndex(lab, allowedIndices = null) {
  let best = 0;
  let bestD = Infinity;
  if (allowedIndices) {
    for (const idx of allowedIndices) {
      const d = deltaE76(lab, PALETTE_LAB[idx]);
      if (d < bestD) {
        bestD = d;
        best = idx;
      }
    }
    return best;
  }
  for (let i = 0; i < PALETTE_LAB.length; i++) {
    const d = deltaE76(lab, PALETTE_LAB[i]);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** 读取 File 为 HTMLImageElement */
export function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * 将图片转换为拼豆图纸结构
 * @param {HTMLImageElement} img
 * @param {object} opts { size: 15..29, maxColors: 4..12, removeBg: bool, name?: string }
 */
export function convertImageToPattern(
  img,
  { size = 21, maxColors = 8, removeBg = true, name = '自定义图纸' } = {}
) {
  const ratio = Math.min(size / Math.max(1, img.width), size / Math.max(1, img.height));
  const w = Math.max(1, Math.round(img.width * ratio));
  const h = Math.max(1, Math.round(img.height * ratio));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h).data;
  const cells = new Int16Array(w * h).fill(-1);
  const pixelLabs = new Array(w * h);
  const freq = new Map();

  for (let i = 0; i < w * h; i++) {
    const a = imgData[i * 4 + 3];
    if (a < 128) continue;
    const lab = rgbToLab(imgData[i * 4], imgData[i * 4 + 1], imgData[i * 4 + 2]);
    pixelLabs[i] = lab;
    const idx = nearestPaletteIndex(lab);
    cells[i] = idx;
    freq.set(idx, (freq.get(idx) || 0) + 1);
  }

  // 限制最多颜色数
  const sortedColors = [...freq.entries()].sort((a, b) => b[1] - a[1]);
  const keepSet = new Set(sortedColors.slice(0, maxColors).map((e) => e[0]));
  const keepArr = [...keepSet];
  if (keepArr.length > 0 && sortedColors.length > maxColors) {
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] >= 0 && !keepSet.has(cells[i])) {
        cells[i] = nearestPaletteIndex(pixelLabs[i], keepArr);
      }
    }
  }

  // 四边泛洪去除角落主背景色
  if (removeBg && w > 2 && h > 2) {
    const corners = [
      cells[0],
      cells[w - 1],
      cells[(h - 1) * w],
      cells[(h - 1) * w + w - 1],
    ].filter((v) => v >= 0);
    if (corners.length > 0) {
      const counts = new Map();
      for (const v of corners) counts.set(v, (counts.get(v) || 0) + 1);
      const bgColor = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];

      const visited = new Uint8Array(w * h);
      const queue = [];
      const push = (x, y) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const idx = y * w + x;
        if (visited[idx] || cells[idx] !== bgColor) return;
        visited[idx] = 1;
        queue.push(idx);
      };
      for (let x = 0; x < w; x++) {
        push(x, 0);
        push(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        push(0, y);
        push(w - 1, y);
      }
      while (queue.length > 0) {
        const cur = queue.pop();
        cells[cur] = -1;
        const cx = cur % w;
        const cy = Math.floor(cur / w);
        push(cx - 1, cy);
        push(cx + 1, cy);
        push(cx, cy - 1);
        push(cx, cy + 1);
      }
    }
  }

  // 统计最终色卡
  const finalCounts = new Map();
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] >= 0) finalCounts.set(cells[i], (finalCounts.get(cells[i]) || 0) + 1);
  }
  const colorCounts = [...finalCounts.entries()]
    .map(([colorIdx, count]) => ({ colorIdx, count, color: getColorByIndex(colorIdx) }))
    .sort((a, b) => b.count - a.count);

  const totalBeads = colorCounts.reduce((s, item) => s + item.count, 0);

  return {
    id: 'custom_' + Date.now(),
    name,
    difficulty: Math.min(3, Math.max(1, Math.ceil(colorCounts.length / 4))),
    w,
    h,
    cells,
    colorCounts,
    colorCount: colorCounts.length,
    totalBeads,
  };
}
