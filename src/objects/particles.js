// 粒子系统：浮尘、蒸汽、热气、闪光
import * as THREE from 'three';
import { createSoftCircleTexture } from '../scene/textures.js';

let cachedSprite = null;
function getSprite() {
  if (!cachedSprite) cachedSprite = createSoftCircleTexture();
  return cachedSprite;
}

/** 通用轻粒子池（蒸汽 / 热气 / 茶雾） */
export class SoftParticlePool {
  constructor(maxCount = 80, { color = 0xffffff, size = 1.4, opacity = 0.45, additive = false } = {}) {
    this.maxCount = maxCount;
    this.positions = new Float32Array(maxCount * 3);
    this.velocities = new Float32Array(maxCount * 3);
    this.ages = new Float32Array(maxCount);
    this.lifes = new Float32Array(maxCount);
    this.alive = new Uint8Array(maxCount);

    for (let i = 0; i < maxCount; i++) {
      this.positions[i * 3 + 1] = -999;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));

    this.material = new THREE.PointsMaterial({
      color,
      size,
      map: getSprite(),
      transparent: true,
      opacity,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 25;
    this._cursor = 0;
  }

  spawn(x, y, z, vx, vy, vz, life = 1.4) {
    const i = this._cursor;
    this._cursor = (this._cursor + 1) % this.maxCount;
    this.alive[i] = 1;
    this.ages[i] = 0;
    this.lifes[i] = life;
    this.positions[i * 3] = x;
    this.positions[i * 3 + 1] = y;
    this.positions[i * 3 + 2] = z;
    this.velocities[i * 3] = vx;
    this.velocities[i * 3 + 1] = vy;
    this.velocities[i * 3 + 2] = vz;
  }

  update(dt, driftY = 0.6) {
    let any = false;
    for (let i = 0; i < this.maxCount; i++) {
      if (!this.alive[i]) continue;
      any = true;
      this.ages[i] += dt;
      if (this.ages[i] >= this.lifes[i]) {
        this.alive[i] = 0;
        this.positions[i * 3 + 1] = -999;
        continue;
      }
      const idx = i * 3;
      this.positions[idx] += this.velocities[idx] * dt;
      this.positions[idx + 1] += this.velocities[idx + 1] * dt;
      this.positions[idx + 2] += this.velocities[idx + 2] * dt;
      this.velocities[idx] += Math.sin(this.ages[i] * 4 + i) * 0.15 * dt;
      this.velocities[idx + 1] += driftY * dt;
    }
    if (any) this.geometry.attributes.position.needsUpdate = true;
  }
}

/** 漂浮光尘（阳光光柱里的尘埃颗粒） */
export function createDustMotes(count = 160) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 65;
    positions[i * 3 + 1] = 2 + Math.random() * 28;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 48 - 6;
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xfff5da,
    size: 0.42,
    map: getSprite(),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  return {
    points,
    material: mat,
    update(dt, elapsed) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        arr[idx] += Math.sin(elapsed * 0.25 + phases[i]) * dt * 0.25;
        arr[idx + 1] += Math.cos(elapsed * 0.2 + phases[i] * 1.7) * dt * 0.16;
        arr[idx + 2] += Math.sin(elapsed * 0.18 + phases[i] * 0.8) * dt * 0.18;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** 完成展示时的柔光星尘闪光 */
export class SparkleBurst extends SoftParticlePool {
  constructor() {
    super(60, { color: 0xffe8a8, size: 1.0, opacity: 0.85, additive: true });
  }
  burst(cx = 0, cy = 2.5, cz = 0, count = 28) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.5;
      this.spawn(
        cx + (Math.random() - 0.5) * 4,
        cy + (Math.random() - 0.5) * 1.5,
        cz + (Math.random() - 0.5) * 4,
        Math.cos(ang) * spd,
        2.5 + Math.random() * 4.5,
        Math.sin(ang) * spd,
        0.9 + Math.random() * 0.8
      );
    }
  }
}
