// 阶段管理器：负责 enter / exit / update 与步骤条同步

export class StageManager {
  constructor(ctx) {
    this.ctx = ctx;
    this.stages = new Map();
    this.current = null;
    this.currentId = null;
    this.params = {};
  }

  register(id, stageObj) {
    this.stages.set(id, stageObj);
  }

  go(id, params = {}) {
    const next = this.stages.get(id);
    if (!next) {
      console.warn(`[StageManager] 未知阶段: ${id}`);
      return;
    }
    if (this.current && this.current.exit) {
      try {
        this.current.exit(this.ctx, this.params);
      } catch (err) {
        console.error(`[Stage:${this.currentId}.exit]`, err);
      }
    }
    this.ctx.hud.clearStageUI();
    this.ctx.hud.closeModal();
    this.ctx.state.stage = id;
    this.currentId = id;
    this.params = params;
    this.current = next;
    this.ctx.hud.setStage(id);

    if (next.enter) {
      next.enter(this.ctx, params);
    }
  }

  update(dt, elapsed) {
    if (this.current && this.current.update) {
      this.current.update(this.ctx, dt, elapsed, this.params);
    }
  }
}
