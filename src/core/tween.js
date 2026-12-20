// 轻量 Tween 补间动画与缓动函数库

export const Ease = {
  linear: (t) => t,
  easeOutQuad: (t) => 1 - (1 - t) * (1 - t),
  easeInQuad: (t) => t * t,
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
  easeInCubic: (t) => t * t * t,
  easeOutBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  easeOutElastic: (t) => {
    if (t === 0 || t === 1) return t;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
  easeOutBounce: (t) => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
  // 阻尼弹簧曲线
  dampedSpring: (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return 1 - Math.exp(-7 * t) * Math.cos(11 * t);
  },
};

class TweenManager {
  constructor() {
    this._list = [];
  }

  /**
   * 创建一个补间动画
   * @param {object} opts { duration, delay?, ease?, onUpdate(p), onComplete?(), tag? }
   */
  add({ duration = 0.5, delay = 0, ease = Ease.easeInOutCubic, onUpdate, onComplete, tag = null }) {
    let resolveFn = null;
    const promise = new Promise((resolve) => {
      resolveFn = resolve;
    });
    const item = {
      duration: Math.max(0.0001, duration),
      delay,
      elapsed: 0,
      ease,
      onUpdate,
      onComplete,
      tag,
      done: false,
      cancelled: false,
      resolve: resolveFn,
      cancel() {
        this.cancelled = true;
        this.done = true;
        if (this.resolve) this.resolve(false);
      },
      promise,
    };
    this._list.push(item);
    return item;
  }

  /** 按标签取消 */
  cancelTag(tag) {
    if (!tag) return;
    for (const item of this._list) {
      if (item.tag === tag && !item.done) item.cancel();
    }
  }

  clear() {
    for (const item of this._list) {
      if (!item.done) item.cancel();
    }
    this._list = [];
  }

  /** 等待秒数 */
  wait(seconds, tag = null) {
    return this.add({ duration: Math.max(0.001, seconds), tag }).promise;
  }

  update(dt) {
    if (this._list.length === 0) return;
    const alive = [];
    for (const item of this._list) {
      if (item.done) continue;
      item.elapsed += dt;
      if (item.elapsed < item.delay) {
        alive.push(item);
        continue;
      }
      const raw = Math.min(1, (item.elapsed - item.delay) / item.duration);
      const eased = item.ease(raw);
      if (item.onUpdate) item.onUpdate(eased, raw);
      if (raw >= 1) {
        item.done = true;
        if (item.onComplete) item.onComplete();
        if (item.resolve) item.resolve(true);
      } else {
        alive.push(item);
      }
    }
    this._list = alive;
  }
}

export const tweens = new TweenManager();
