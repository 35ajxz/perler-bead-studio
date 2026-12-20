// 熔合连通性检测（4 邻域 BFS）、脱模掉落判定与作品评分
import { BOARD_SIZE, HEAT_CONFIG } from '../config.js';
import { computePlaceProgress } from '../core/state.js';

const TOTAL = BOARD_SIZE * BOARD_SIZE;

/**
 * 计算熔合连通块，返回 { keepSet, dropList, mainSize, totalBeads }
 */
export function computeFusionComponents(state) {
  const visited = new Uint8Array(TOTAL);
  const components = [];
  let totalBeads = 0;

  const isFused = (idx) =>
    state.grid[idx] >= 0 &&
    Math.max(state.meltT[idx], state.meltB[idx]) >= HEAT_CONFIG.fuseThreshold;

  for (let i = 0; i < TOTAL; i++) {
    if (state.grid[i] < 0) continue;
    totalBeads++;
    if (visited[i] || !isFused(i)) continue;

    // BFS 收集连通块
    const comp = [];
    const queue = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const cur = queue.pop();
      comp.push(cur);
      const x = cur % BOARD_SIZE;
      const z = Math.floor(cur / BOARD_SIZE);
      const neighbors = [];
      if (x > 0) neighbors.push(cur - 1);
      if (x < BOARD_SIZE - 1) neighbors.push(cur + 1);
      if (z > 0) neighbors.push(cur - BOARD_SIZE);
      if (z < BOARD_SIZE - 1) neighbors.push(cur + BOARD_SIZE);
      for (const n of neighbors) {
        if (!visited[n] && isFused(n)) {
          visited[n] = 1;
          queue.push(n);
        }
      }
    }
    components.push(comp);
  }

  components.sort((a, b) => b.length - a.length);
  const mainComp = components[0] || [];
  const keepSet = new Set(mainComp);

  // 如果完全没烫任何豆，就保留全部但不让玩家卡死（但在真实模式下掉落散落豆）
  const dropList = [];
  for (let i = 0; i < TOTAL; i++) {
    if (state.grid[i] >= 0 && !keepSet.has(i)) {
      dropList.push(i);
    }
  }

  return {
    keepSet,
    dropList,
    mainSize: mainComp.length,
    totalBeads,
  };
}

/** 根据完成情况生成星级与称号 */
export function evaluateWork(state) {
  const prog = computePlaceProgress(state);
  const styleCfg = HEAT_CONFIG.styles[state.ironStyle] || HEAT_CONFIG.styles.light;

  let total = 0;
  let inTarget = 0;
  let overheat = 0;
  for (let i = 0; i < TOTAL; i++) {
    if (state.grid[i] < 0) continue;
    total++;
    const m = state.backDone
      ? (state.meltT[i] + state.meltB[i]) * 0.5
      : Math.max(state.meltT[i], state.meltB[i]);
    if (m >= styleCfg.min * 0.9 && m <= styleCfg.max * 1.1) inTarget++;
    if (Math.max(state.meltT[i], state.meltB[i]) > HEAT_CONFIG.overheatMelt) overheat++;
  }

  const accuracy = state.mode === 'free' ? 1 : prog.total > 0 ? prog.correct / prog.total : 1;
  const meltQuality = total > 0 ? inTarget / total : 0;
  const dropPenalty = total > 0 ? Math.min(0.45, state.droppedCount / Math.max(4, total)) : 0;
  const warpPenalty = state.warpValue * 0.25;
  const overPenalty = total > 0 ? Math.min(0.25, overheat / Math.max(4, total)) : 0;
  const doubleBonus = state.backDone && !state.skippedBack ? 0.08 : 0;

  let rawScore =
    accuracy * 0.36 +
    meltQuality * 0.42 +
    (1 - warpPenalty) * 0.14 +
    doubleBonus -
    dropPenalty -
    overPenalty;
  rawScore = Math.max(0.15, Math.min(1, rawScore));

  const stars =
    rawScore >= 0.88 ? 5 : rawScore >= 0.72 ? 4 : rawScore >= 0.55 ? 3 : rawScore >= 0.38 ? 2 : 1;

  let title = '用心之作';
  if (stars === 5) title = state.backDone ? '大师级完美作品' : '单面完美小可爱';
  else if (overheat > total * 0.25) title = '热情过度的烤豆';
  else if (state.warpValue > 0.25) title = '可爱但有点翘';
  else if (state.droppedCount > 4) title = '差点散架的惊喜';
  else if (stars === 4) title = '精致暖心手作';
  else if (stars === 3) title = '很有手作味道';

  return {
    stars,
    score: Math.round(rawScore * 100),
    title,
    accuracyPct: Math.round(accuracy * 100),
    meltPct: Math.round(meltQuality * 100),
    overheatCount: overheat,
    droppedCount: state.droppedCount,
    flatnessPct: Math.round((1 - Math.min(1, state.warpValue)) * 100),
    doubleSided: state.backDone && !state.skippedBack,
    totalBeads: total,
  };
}
