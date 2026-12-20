// 程序化 Canvas 纹理工厂：木纹、切割垫、纸纤维、书封、豆盘脊纹、亚麻布、野餐布、图纸与粒子光点
import * as THREE from 'three';
import { BOARD_SIZE } from '../config.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, wrap = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 简易可复现随机数
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 暖橡木书桌纹理 + 粗糙度贴图 */
export function createWoodTextures() {
  const w = 1024;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rc = makeCanvas(w, h);
  const rctx = rc.getContext('2d');
  const rand = mulberry32(42);

  // 基础暖木色渐变
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#c89e74');
  grad.addColorStop(0.5, '#d5ad84');
  grad.addColorStop(1, '#c1956b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  rctx.fillStyle = '#a8a8a8';
  rctx.fillRect(0, 0, w, h);

  // 拼接木板缝
  const planks = 4;
  const ph = h / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    const tone = (rand() - 0.5) * 18;
    ctx.fillStyle = `rgba(${tone > 0 ? 255 : 70}, ${tone > 0 ? 225 : 40}, ${tone > 0 ? 180 : 18}, ${Math.abs(tone) / 140})`;
    ctx.fillRect(0, y0, w, ph);

    // 木纹条带
    for (let i = 0; i < 65; i++) {
      const yy = y0 + rand() * ph;
      const alpha = 0.03 + rand() * 0.08;
      const dark = rand() > 0.32;
      ctx.strokeStyle = dark
        ? `rgba(112, 68, 36, ${alpha})`
        : `rgba(245, 220, 185, ${alpha * 0.65})`;
      ctx.lineWidth = 0.8 + rand() * 2.6;
      ctx.beginPath();
      const waveA = 1.5 + rand() * 4;
      const waveF = 0.004 + rand() * 0.008;
      const phase = rand() * Math.PI * 2;
      for (let x = 0; x <= w; x += 16) {
        const y = yy + Math.sin(x * waveF + phase) * waveA;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      rctx.strokeStyle = dark ? `rgba(180,180,180,${alpha * 1.4})` : `rgba(120,120,120,${alpha})`;
      rctx.lineWidth = 1.5;
      rctx.beginPath();
      for (let x = 0; x <= w; x += 32) {
        const y = yy + Math.sin(x * waveF + phase) * waveA;
        if (x === 0) rctx.moveTo(x, y);
        else rctx.lineTo(x, y);
      }
      rctx.stroke();
    }

    // 偶尔的木节
    if (rand() > 0.35) {
      const kx = 80 + rand() * (w - 160);
      const ky = y0 + 22 + rand() * (ph - 44);
      const kr = 8 + rand() * 14;
      for (let r = kr; r > 1; r -= 2.2) {
        ctx.strokeStyle = `rgba(98,58,28,${0.08 + (1 - r / kr) * 0.14})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(kx, ky, r * 2.4, r * 0.55, (rand() - 0.5) * 0.08, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 木板拼缝阴影
    if (p > 0) {
      ctx.strokeStyle = 'rgba(72, 42, 20, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(w, y0);
      ctx.stroke();
    }
  }

  return {
    map: configureTexture(c, { srgb: true, wrap: true }),
    roughnessMap: configureTexture(rc, { srgb: false, wrap: true }),
  };
}

/** 鼠尾草绿 A3 切割垫纹理（含网格线与刻度数字） */
export function createCuttingMatTexture() {
  const w = 1536;
  const h = 1024;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // 温润雾绿底色（比工业深绿更唯美柔和）
  const bg = ctx.createRadialGradient(w * 0.48, h * 0.45, 60, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, '#4f8c7a');
  bg.addColorStop(1, '#3d7163');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 极细磨砂颗粒
  const rand = mulberry32(99);
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 4500; i++) {
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  // 外边距与 45×30 cm 网格
  const padX = 56;
  const padY = 56;
  const gridW = w - padX * 2;
  const gridH = h - padY * 2;
  const cols = 43;
  const rows = 28;
  const dx = gridW / cols;
  const dy = gridH / rows;

  // 外框线
  ctx.strokeStyle = 'rgba(235, 248, 242, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(padX, padY, gridW, gridH);

  // 细网格线
  for (let i = 1; i < cols; i++) {
    const x = padX + i * dx;
    const major = i % 5 === 0;
    ctx.strokeStyle = major ? 'rgba(235, 248, 242, 0.56)' : 'rgba(225, 245, 238, 0.22)';
    ctx.lineWidth = major ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(x, padY);
    ctx.lineTo(x, padY + gridH);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const y = padY + j * dy;
    const major = j % 5 === 0;
    ctx.strokeStyle = major ? 'rgba(235, 248, 242, 0.56)' : 'rgba(225, 245, 238, 0.22)';
    ctx.lineWidth = major ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(padX + gridW, y);
    ctx.stroke();
  }

  // 对角辅助虚线
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(235, 248, 242, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(padX, padY + gridH);
  ctx.lineTo(padX + gridW * 0.45, padY);
  ctx.moveTo(padX + gridW, padY + gridH);
  ctx.lineTo(padX + gridW * 0.55, padY);
  ctx.stroke();
  ctx.restore();

  // 刻度数字
  ctx.fillStyle = 'rgba(240, 250, 246, 0.78)';
  ctx.font = 'bold 17px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= cols; i += 5) {
    const x = padX + i * dx;
    ctx.fillText(String(i), x, padY - 22);
    ctx.fillText(String(i), x, padY + gridH + 22);
  }
  for (let j = 0; j <= rows; j += 5) {
    const y = padY + j * dy;
    ctx.fillText(String(j), padX - 24, y);
    ctx.fillText(String(j), padX + gridW + 24, y);
  }

  // 角落文字标识
  ctx.font = '600 18px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(240,250,246,0.52)';
  ctx.fillText('CUTTING MAT · 45×30 cm', padX + 14, padY + gridH - 22);
  ctx.textAlign = 'right';
  ctx.fillText('拼豆时光 · ATELIER', padX + gridW - 14, padY + gridH - 22);

  return configureTexture(c, { srgb: true, wrap: false });
}

/** 烫纸/硫酸纸纤维纹理 */
export function createPaperFiberTexture() {
  const s = 512;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const rand = mulberry32(77);

  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 900; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const len = 8 + rand() * 26;
    const ang = rand() * Math.PI * 2;
    ctx.strokeStyle =
      rand() > 0.5 ? `rgba(215, 206, 190, ${0.08 + rand() * 0.12})` : `rgba(255,255,255,0.22)`;
    ctx.lineWidth = 0.7 + rand() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  return configureTexture(c, { srgb: true, wrap: true });
}

/** 精装书封面「图案集」纹理 */
export function createBookCoverTexture() {
  const w = 512;
  const h = 680;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // 亚麻奶油粉灰布面
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#7c5358');
  grad.addColorStop(1, '#5d3b41');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 织纹
  ctx.fillStyle = 'rgba(255,245,235,0.03)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);

  // 烫金内框
  ctx.strokeStyle = '#e7c98a';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 46, w - 84, h - 92);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(54, 58, w - 108, h - 116);

  // 标题
  ctx.fillStyle = '#f2daa0';
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px "ZCOOL KuaiLe", "Microsoft YaHei", sans-serif';
  ctx.fillText('图案集', w / 2, h * 0.42);

  ctx.font = '500 22px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(242, 218, 160, 0.85)';
  ctx.fillText('BEAD PATTERN BOOK', w / 2, h * 0.5);

  // 装饰小像素爱心
  const heart = [
    '0110110',
    '1111111',
    '1111111',
    '0111110',
    '0011100',
    '0001000',
  ];
  const cell = 14;
  const hx = w / 2 - (7 * cell) / 2;
  const hy = h * 0.62;
  ctx.fillStyle = '#e7c98a';
  for (let r = 0; r < heart.length; r++) {
    for (let k = 0; k < heart[r].length; k++) {
      if (heart[r][k] === '1') {
        ctx.beginPath();
        ctx.arc(hx + k * cell + cell / 2, hy + r * cell + cell / 2, cell * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return configureTexture(c, { srgb: true, wrap: false });
}

/** 豆盘底部脊纹凹凸贴图 */
export function createTrayRidgeTexture() {
  const s = 256;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 12) {
    const g = ctx.createLinearGradient(x, 0, x + 12, 0);
    g.addColorStop(0, '#555');
    g.addColorStop(0.5, '#efefef');
    g.addColorStop(1, '#555');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 12, s);
  }
  return configureTexture(c, { srgb: false, wrap: true, repeatX: 2, repeatY: 2 });
}

/** 亚麻布纹理（完成展示转台） */
export function createLinenTexture() {
  const s = 512;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const rand = mulberry32(314);
  ctx.fillStyle = '#efe6d8';
  ctx.fillRect(0, 0, s, s);

  for (let y = 0; y < s; y += 3) {
    ctx.fillStyle = `rgba(178, 158, 132, ${0.06 + rand() * 0.08})`;
    ctx.fillRect(0, y, s, 1.5);
  }
  for (let x = 0; x < s; x += 3) {
    ctx.fillStyle = `rgba(162, 142, 118, ${0.05 + rand() * 0.08})`;
    ctx.fillRect(x, 0, 1.5, s);
  }
  return configureTexture(c, { srgb: true, wrap: true, repeatX: 2, repeatY: 2 });
}

/** 野餐格子布纹理（拍照模式背景） */
export function createGinghamTexture() {
  const s = 512;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff9f2';
  ctx.fillRect(0, 0, s, s);
  const step = 64;
  ctx.fillStyle = 'rgba(238, 143, 174, 0.34)';
  for (let x = 0; x < s; x += step * 2) ctx.fillRect(x, 0, step, s);
  for (let y = 0; y < s; y += step * 2) ctx.fillRect(0, y, s, step);
  return configureTexture(c, { srgb: true, wrap: true, repeatX: 5, repeatY: 4 });
}

/** 柔和圆形粒子 sprite 纹理 */
export function createSoftCircleTexture() {
  const s = 128;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return configureTexture(c, { srgb: true, wrap: false });
}

/** 稍稍去饱和模拟印刷色 */
function desaturateHex(hex, amount = 0.14) {
  const col = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  col.setHSL(hsl.h, hsl.s * (1 - amount), Math.min(0.95, hsl.l + 0.04));
  return '#' + col.getHexString();
}

/**
 * 为指定图案生成打印纸质感的 2D 图纸纹理（垫在透明豆板下方）
 * @param {object} params { grid, paletteMap, showSymbols, offsetX, offsetY }
 */
export function createBlueprintTexture(grid, paletteMap, showSymbols = true) {
  const size = 1024;
  const pad = 42;
  const inner = size - pad * 2;
  const cell = inner / BOARD_SIZE;

  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');

  // 打印纸暖白底
  ctx.fillStyle = '#faf6ef';
  ctx.fillRect(0, 0, size, size);

  // 纸纤维细点
  const rand = mulberry32(12);
  ctx.fillStyle = 'rgba(180,165,140,0.08)';
  for (let i = 0; i < 1200; i++) ctx.fillRect(rand() * size, rand() * size, 2, 1);

  // 彩色格子
  if (grid) {
    for (let z = 0; z < BOARD_SIZE; z++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const idx = z * BOARD_SIZE + x;
        const colorIdx = grid[idx];
        if (colorIdx < 0) continue;
        const info = paletteMap[colorIdx];
        if (!info) continue;
        const px = pad + x * cell;
        const py = pad + z * cell;

        ctx.fillStyle = desaturateHex(info.hex, 0.04);
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);

        // 圆点轮廓提示拼豆孔位
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px + cell / 2, py + cell / 2, cell * 0.25, 0, Math.PI * 2);
        ctx.stroke();

        // 符号/色号缩写
        if (showSymbols && info.symbol) {
          const lum = new THREE.Color(info.hex).getHSL({ h: 0, s: 0, l: 0 }).l;
          ctx.fillStyle = lum > 0.56 ? 'rgba(55,48,44,0.85)' : 'rgba(255,255,255,0.92)';
          ctx.font = `bold ${Math.round(cell * 0.44)}px "Microsoft YaHei", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(info.symbol, px + cell / 2, py + cell / 2 + 0.5);
        }
      }
    }
  }

  // 网格线与每 5 格粗线
  for (let i = 0; i <= BOARD_SIZE; i++) {
    const p = pad + i * cell;
    const major = i % 5 === 0 || i === BOARD_SIZE;
    ctx.strokeStyle = major ? 'rgba(92, 76, 66, 0.55)' : 'rgba(130, 118, 108, 0.22)';
    ctx.lineWidth = major ? 2 : 1;

    ctx.beginPath();
    ctx.moveTo(p, pad);
    ctx.lineTo(p, pad + inner);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(pad, p);
    ctx.lineTo(pad + inner, p);
    ctx.stroke();
  }

  // 边缘坐标数字
  ctx.fillStyle = 'rgba(110, 92, 82, 0.72)';
  ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (i === 0 || (i + 1) % 5 === 0 || i === BOARD_SIZE - 1) {
      const p = pad + i * cell + cell / 2;
      ctx.fillText(String(i + 1), p, pad - 18);
      ctx.fillText(String(i + 1), p, pad + inner + 18);
      ctx.fillText(String(i + 1), pad - 20, p);
      ctx.fillText(String(i + 1), pad + inner + 20, p);
    }
  }

  return configureTexture(c, { srgb: true, wrap: false });
}
