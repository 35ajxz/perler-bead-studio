// 散落豆简化物理（重力/桌面碰撞/摩擦/滚落停下 + 点击捡回飞回豆盘）
import * as THREE from 'three';
import { BEAD_OUTER_R, GAME_CONFIG, MAT_THICKNESS } from '../config.js';
import { getBeadGeometry } from '../objects/beadGeometry.js';
import { getColorByIndex } from '../data/palette.js';

const GRAVITY = -980; // cm/s²
const MAX_LOOSE = GAME_CONFIG.maxLooseBeads;

export class LooseBeadsSystem {
  constructor(scene) {
    this.scene = scene;
    this.geo = getBeadGeometry();
    this.mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, MAX_LOOSE);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.items = [];
    this._dummy = new THREE.Object3D();
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this._tmpColor = new THREE.Color();

    for (let i = 0; i < MAX_LOOSE; i++) {
      this.items.push({
        active: false,
        colorIdx: 0,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        angVel: new THREE.Vector3(),
        resting: false,
        flying: false,
        flyStart: new THREE.Vector3(),
        flyEnd: new THREE.Vector3(),
        flyT: 0,
        floorY: MAT_THICKNESS,
      });
      this.mesh.setMatrixAt(i, this._zero);
      this.mesh.setColorAt(i, this._tmpColor.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }

  /** 生成一颗受物理影响的散落豆 */
  spawn(x, y, z, vx, vy, vz, colorIdx, floorY = MAT_THICKNESS) {
    let slot = this.items.find((it) => !it.active);
    if (!slot) slot = this.items[Math.floor(Math.random() * MAX_LOOSE)];

    slot.active = true;
    slot.colorIdx = colorIdx;
    slot.pos.set(x, y, z);
    slot.vel.set(vx, vy, vz);
    slot.angVel.set(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14
    );
    slot.quat.setFromEuler(
      new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
    );
    slot.resting = false;
    slot.flying = false;
    slot.floorY = floorY;

    const idx = this.items.indexOf(slot);
    this._tmpColor.set(getColorByIndex(colorIdx).hex);
    this.mesh.setColorAt(idx, this._tmpColor);
    this.mesh.instanceColor.needsUpdate = true;
    return idx;
  }

  /** 让指定散落豆沿弧线飞回目标点（捡回豆盘） */
  flyBackAndRemove(instanceId, targetPos, onArrive) {
    const it = this.items[instanceId];
    if (!it || !it.active || it.flying) return false;
    it.flying = true;
    it.resting = false;
    it.flyStart.copy(it.pos);
    it.flyEnd.copy(targetPos);
    it.flyT = 0;
    it.onArrive = onArrive;
    return true;
  }

  /** 清空所有散落豆 */
  clearAll() {
    for (let i = 0; i < MAX_LOOSE; i++) {
      this.items[i].active = false;
      this.items[i].flying = false;
      this.mesh.setMatrixAt(i, this._zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  getActiveCount() {
    let n = 0;
    for (const it of this.items) if (it.active && !it.flying) n++;
    return n;
  }

  update(dt) {
    const cDt = Math.min(0.035, dt);
    let dirty = false;
    const dq = new THREE.Quaternion();
    const axis = new THREE.Vector3();

    for (let i = 0; i < MAX_LOOSE; i++) {
      const it = this.items[i];
      if (!it.active) continue;

      if (it.flying) {
        it.flyT += cDt / 0.38;
        const p = Math.min(1, it.flyT);
        it.pos.lerpVectors(it.flyStart, it.flyEnd, p);
        it.pos.y += Math.sin(p * Math.PI) * 5.2;
        it.quat.premultiply(dq.setFromAxisAngle(axis.set(1, 0.5, 0).normalize(), cDt * 10));
        this._dummy.position.copy(it.pos);
        this._dummy.quaternion.copy(it.quat);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this._dummy.matrix);
        dirty = true;
        if (p >= 1) {
          it.active = false;
          it.flying = false;
          this.mesh.setMatrixAt(i, this._zero);
          if (it.onArrive) {
            it.onArrive(it.colorIdx);
            it.onArrive = null;
          }
        }
        continue;
      }

      if (it.resting) continue;

      // 简化物理积分
      it.vel.y += GRAVITY * cDt;
      it.pos.addScaledVector(it.vel, cDt);

      // 旋转积分
      const angSpeed = it.angVel.length();
      if (angSpeed > 0.05) {
        axis.copy(it.angVel).divideScalar(angSpeed);
        dq.setFromAxisAngle(axis, angSpeed * cDt);
        it.quat.premultiply(dq).normalize();
      }

      // 碰撞：桌面或切割垫
      const inMat = Math.abs(it.pos.x) < 22.5 && Math.abs(it.pos.z) < 15;
      const floorY = inMat ? MAT_THICKNESS + BEAD_OUTER_R : BEAD_OUTER_R;
      if (it.pos.y < floorY) {
        it.pos.y = floorY;
        if (Math.abs(it.vel.y) > 8) {
          it.vel.y = -it.vel.y * 0.3;
          it.angVel.multiplyScalar(0.75);
        } else {
          it.vel.y = 0;
        }
        it.vel.x *= Math.pow(0.08, cDt);
        it.vel.z *= Math.pow(0.08, cDt);
        it.angVel.multiplyScalar(Math.pow(0.04, cDt));

        // 限制在书桌范围内
        it.pos.x = Math.max(-52, Math.min(52, it.pos.x));
        it.pos.z = Math.max(-34, Math.min(28, it.pos.z));

        if (it.vel.lengthSq() < 1.2 && it.angVel.lengthSq() < 0.8) {
          it.resting = true;
          // 停下来时侧面平贴桌面
          const yaw = Math.random() * Math.PI * 2;
          it.quat.setFromEuler(new THREE.Euler(Math.PI / 2, yaw, 0));
          it.pos.y = floorY;
        }
      }

      this._dummy.position.copy(it.pos);
      this._dummy.quaternion.copy(it.quat);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this._dummy.matrix);
      dirty = true;
    }

    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
