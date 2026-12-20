// 热与熔化模拟（每格温度 T、正反面熔度 meltT/meltB、焦痕 scorch）
import { BOARD_SIZE, HEAT_CONFIG, PITCH } from '../config.js';

const TOTAL = BOARD_SIZE * BOARD_SIZE;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 计算某格在熨斗当前位置/朝向下的底板加热权重 w ∈ [0, 1]
 */
function footprintWeight(gx, gz, ironX, ironZ, ironRotY) {
  const bx = (gx - (BOARD_SIZE - 1) / 2) * PITCH;
  const bz = (gz - (BOARD_SIZE - 1) / 2) * PITCH;
  const dx = bx - ironX;
  const dz = bz - ironZ;
  const cos = Math.cos(-ironRotY);
  const sin = Math.sin(-ironRotY);
  // 局部坐标（熨斗前端沿 -Z 方向）
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;

  // 水滴形：前端窄、后端宽
  const lenAxis = lz / HEAT_CONFIG.ironHalfLen;
  const tipTaper = 1.0 - 0.35 * Math.max(0, -lenAxis);
  const widAxis = lx / (HEAT_CONFIG.ironHalfWid * Math.max(0.45, tipTaper));
  const d = Math.hypot(widAxis, lenAxis);
  if (d >= 1.0) return 0;

  return (1 - smoothstep(0.55, 1.0, d)) * (0.86 + 0.14 * (1 - d));
}

/**
 * 推进一帧熨烫热模拟
 * @returns {object} { avgTemp, inRangeRatio, overheatCount, fusedRatio, scorchMax, maxTemp }
 */
export function stepIronHeat(state, dt, { ironX, ironZ, ironRotY, pressing, side }) {
  const cDt = Math.min(0.05, Math.max(0, dt));
  const tIron = HEAT_CONFIG.ironTemps[state.ironLevel] || 0;
  const press = pressing ? 1.0 : HEAT_CONFIG.hoverPress;
  const meltArr = side === 'back' ? state.meltB : state.meltT;
  const styleCfg = HEAT_CONFIG.styles[state.ironStyle] || HEAT_CONFIG.styles.light;
  const sideScale = side === 'back' ? 1.25 : 1.0; // 背面熨烫节奏更快

  let beadCount = 0;
  let tempSum = 0;
  let inRange = 0;
  let overheat = 0;
  let fused = 0;
  let scorchMax = 0;
  let maxTemp = HEAT_CONFIG.ambientTemp;

  for (let i = 0; i < TOTAL; i++) {
    const gx = i % BOARD_SIZE;
    const gz = Math.floor(i / BOARD_SIZE);
    const hasBead = state.grid[i] >= 0;

    let T = state.temp[i];
    const w = tIron > HEAT_CONFIG.ambientTemp ? footprintWeight(gx, gz, ironX, ironZ, ironRotY) : 0;

    const dT =
      HEAT_CONFIG.K_IN * w * press * (tIron - T) -
      HEAT_CONFIG.K_OUT * (T - HEAT_CONFIG.ambientTemp);
    T = Math.max(HEAT_CONFIG.ambientTemp, T + dT * cDt);
    state.temp[i] = T;
    if (T > maxTemp) maxTemp = T;

    // 焦痕累积
    if (T > HEAT_CONFIG.scorchTemp && (pressing || w > 0.2)) {
      state.scorch[i] = Math.min(1.0, state.scorch[i] + HEAT_CONFIG.scorchRate * w * cDt);
    }
    if (state.scorch[i] > scorchMax) scorchMax = state.scorch[i];

    if (!hasBead) continue;
    beadCount++;
    tempSum += T;

    // 熔度增长
    if (T > HEAT_CONFIG.meltStartTemp) {
      const dm = ((T - HEAT_CONFIG.meltStartTemp) / 60) * HEAT_CONFIG.meltRate * sideScale * cDt;
      meltArr[i] = Math.min(HEAT_CONFIG.maxMelt, meltArr[i] + dm);
    }

    const m = meltArr[i];
    if (m >= HEAT_CONFIG.fuseThreshold) fused++;
    if (m >= styleCfg.min && m <= styleCfg.max) inRange++;
    if (m > HEAT_CONFIG.overheatMelt) overheat++;
  }

  return {
    beadCount,
    avgTemp: beadCount > 0 ? tempSum / beadCount : HEAT_CONFIG.ambientTemp,
    inRangeRatio: beadCount > 0 ? inRange / beadCount : 0,
    fusedRatio: beadCount > 0 ? fused / beadCount : 0,
    overheatCount: overheat,
    scorchMax,
    maxTemp,
  };
}

/** 冷却阶段模拟（无热源，压书散热更快） */
export function stepCooling(state, dt, bookPressed = false) {
  const cDt = Math.min(0.05, Math.max(0, dt));
  const kOut = bookPressed ? HEAT_CONFIG.K_OUT_BOOK : HEAT_CONFIG.K_OUT;
  // 压缩到约 8 秒降至 40℃以下
  const coolFactor = kOut * 2.8;

  let beadCount = 0;
  let tempSum = 0;
  let maxTemp = HEAT_CONFIG.ambientTemp;

  for (let i = 0; i < TOTAL; i++) {
    let T = state.temp[i];
    T += -coolFactor * (T - HEAT_CONFIG.ambientTemp) * cDt;
    if (T < HEAT_CONFIG.ambientTemp) T = HEAT_CONFIG.ambientTemp;
    state.temp[i] = T;
    if (T > maxTemp) maxTemp = T;
    if (state.grid[i] >= 0) {
      beadCount++;
      tempSum += T;
    }
  }

  return {
    avgTemp: beadCount > 0 ? tempSum / beadCount : HEAT_CONFIG.ambientTemp,
    maxTemp,
  };
}

/** 统计当前熔合状态摘要（用于 UI 显示） */
export function summarizeMelt(state, side = 'front') {
  const meltArr = side === 'back' ? state.meltB : state.meltT;
  const styleCfg = HEAT_CONFIG.styles[state.ironStyle] || HEAT_CONFIG.styles.light;
  let count = 0;
  let sum = 0;
  let inRange = 0;
  let under = 0;
  let over = 0;
  let tempSum = 0;

  for (let i = 0; i < TOTAL; i++) {
    if (state.grid[i] < 0) continue;
    count++;
    const m = meltArr[i];
    sum += m;
    tempSum += state.temp[i];
    if (m < styleCfg.min) under++;
    else if (m > styleCfg.max) over++;
    else inRange++;
  }

  return {
    count,
    avgMelt: count > 0 ? sum / count : 0,
    avgTemp: count > 0 ? tempSum / count : HEAT_CONFIG.ambientTemp,
    inRangeRatio: count > 0 ? inRange / count : 0,
    underCount: under,
    overCount: over,
  };
}
