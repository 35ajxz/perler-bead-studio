// 豆板上最多 29×29 颗豆子的 InstancedMesh 管理（熔化属性、放置弹跳动画、错色提示）
import * as THREE from 'three';
import { BOARD_SIZE, PITCH } from '../config.js';
import { createBeadMaterials, getBeadGeometry } from './beadGeometry.js';

const TOTAL = BOARD_SIZE * BOARD_SIZE;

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

export class BeadField {
  constructor() {
    const { material, depthMaterial, uniforms } = createBeadMaterials();
    this.uniforms = uniforms;
    this.material = material;
    this.depthMaterial = depthMaterial;

    this.geometry = getBeadGeometry();
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, TOTAL);
    this.mesh.customDepthMaterial = this.depthMaterial;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    // 自定义实例属性
    this.meltTData = new Float32Array(TOTAL);
    this.meltBData = new Float32Array(TOTAL);
    this.pearlData = new Float32Array(TOTAL);
    this.errorData = new Float32Array(TOTAL);

    this.meltTAttr = new THREE.InstancedBufferAttribute(this.meltTData, 1);
    this.meltBAttr = new THREE.InstancedBufferAttribute(this.meltBData, 1);
    this.pearlAttr = new THREE.InstancedBufferAttribute(this.pearlData, 1);
    this.errorAttr = new THREE.InstancedBufferAttribute(this.errorData, 1);
    this.meltTAttr.setUsage(THREE.DynamicDrawUsage);
    this.meltBAttr.setUsage(THREE.DynamicDrawUsage);
    this.pearlAttr.setUsage(THREE.DynamicDrawUsage);
    this.errorAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('aMeltT', this.meltTAttr);
    this.geometry.setAttribute('aMeltB', this.meltBAttr);
    this.geometry.setAttribute('aPearl', this.pearlAttr);
    this.geometry.setAttribute('aError', this.errorAttr);

    // 逻辑状态缓存
    this.occupied = new Uint8Array(TOTAL);
    this.jitterX = new Float32Array(TOTAL);
    this.jitterZ = new Float32Array(TOTAL);
    this.rotY = new Float32Array(TOTAL);
    this.brightVar = new Float32Array(TOTAL);

    // 放置落座阻尼动画队列
    this._dropAnims = new Map();
    this._dummy = new THREE.Object3D();
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this._tmpColor = new THREE.Color();

    const rand = mulberry32(2026);
    for (let i = 0; i < TOTAL; i++) {
      this.jitterX[i] = (rand() - 0.5) * 0.02;
      this.jitterZ[i] = (rand() - 0.5) * 0.02;
      this.rotY[i] = rand() * Math.PI * 2;
      this.brightVar[i] = 0.97 + rand() * 0.06; // ±3% 亮度差
      this.mesh.setMatrixAt(i, this._zero);
      this.mesh.setColorAt(i, this._tmpColor.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }

  _gridToLocal(idx) {
    const gx = idx % BOARD_SIZE;
    const gz = Math.floor(idx / BOARD_SIZE);
    return {
      x: (gx - (BOARD_SIZE - 1) / 2) * PITCH + this.jitterX[idx],
      z: (gz - (BOARD_SIZE - 1) / 2) * PITCH + this.jitterZ[idx],
    };
  }

  _applyMatrix(idx, yOffset = 0, tiltX = 0, tiltZ = 0, scale = 1) {
    if (!this.occupied[idx] && scale > 0) {
      this.mesh.setMatrixAt(idx, this._zero);
      return;
    }
    const { x, z } = this._gridToLocal(idx);
    this._dummy.position.set(x, yOffset, z);
    this._dummy.rotation.set(tiltX, this.rotY[idx], tiltZ);
    this._dummy.scale.set(scale, scale, scale);
    this._dummy.updateMatrix();
    this.mesh.setMatrixAt(idx, this._dummy.matrix);
  }

  /**
   * 放置一颗豆子
   * @param {number} idx 格子索引 0..840
   * @param {object} colorInfo 调色板色对象 {hex, type}
   * @param {object} opts { animate?, isError?, meltT?, meltB? }
   */
  setBead(idx, colorInfo, { animate = true, isError = false, meltT = 0, meltB = 0 } = {}) {
    this.occupied[idx] = 1;
    this._tmpColor.set(colorInfo.hex);
    this._tmpColor.multiplyScalar(this.brightVar[idx]);
    this.mesh.setColorAt(idx, this._tmpColor);
    this.mesh.instanceColor.needsUpdate = true;

    this.meltTData[idx] = meltT;
    this.meltBData[idx] = meltB;
    this.pearlData[idx] = colorInfo.type === 'pearl' ? 1.0 : 0.0;
    this.errorData[idx] = isError ? 1.0 : 0.0;
    this.meltTAttr.needsUpdate = true;
    this.meltBAttr.needsUpdate = true;
    this.pearlAttr.needsUpdate = true;
    this.errorAttr.needsUpdate = true;

    if (animate) {
      this._dropAnims.set(idx, {
        t: 0,
        dur: 0.24,
        tiltSign: Math.random() > 0.5 ? 1 : -1,
      });
      this._applyMatrix(idx, 0.22, 0.06, -0.04, 1);
    } else {
      this._dropAnims.delete(idx);
      this._applyMatrix(idx, 0, 0, 0, 1);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  removeBead(idx) {
    this.occupied[idx] = 0;
    this.meltTData[idx] = 0;
    this.meltBData[idx] = 0;
    this.errorData[idx] = 0;
    this.pearlData[idx] = 0;
    this._dropAnims.delete(idx);
    this.mesh.setMatrixAt(idx, this._zero);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.meltTAttr.needsUpdate = true;
    this.meltBAttr.needsUpdate = true;
    this.errorAttr.needsUpdate = true;
    this.pearlAttr.needsUpdate = true;
  }

  setErrorFlag(idx, isError) {
    this.errorData[idx] = isError ? 1.0 : 0.0;
    this.errorAttr.needsUpdate = true;
  }

  clearAllErrors() {
    this.errorData.fill(0);
    this.errorAttr.needsUpdate = true;
  }

  syncMeltArrays(meltT, meltB) {
    this.meltTData.set(meltT);
    this.meltBData.set(meltB);
    this.meltTAttr.needsUpdate = true;
    this.meltBAttr.needsUpdate = true;
  }

  clearAll() {
    this.occupied.fill(0);
    this.meltTData.fill(0);
    this.meltBData.fill(0);
    this.pearlData.fill(0);
    this.errorData.fill(0);
    this._dropAnims.clear();
    for (let i = 0; i < TOTAL; i++) {
      this.mesh.setMatrixAt(i, this._zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.meltTAttr.needsUpdate = true;
    this.meltBAttr.needsUpdate = true;
    this.pearlAttr.needsUpdate = true;
    this.errorAttr.needsUpdate = true;
    this.uniforms.uBendK.value = 0;
    this.uniforms.uBendStart.value = 999;
    this.uniforms.uWarp.value = 0;
  }

  setBend(dirX, dirZ, start, k) {
    this.uniforms.uBendDir.value.set(dirX, dirZ);
    this.uniforms.uBendStart.value = start;
    this.uniforms.uBendK.value = k;
  }

  setWarp(warp) {
    this.uniforms.uWarp.value = warp;
  }

  /** 逐帧更新放置后的阻尼回弹与轻微摇晃 */
  update(dt) {
    if (this._dropAnims.size === 0) return;
    let dirty = false;
    for (const [idx, anim] of [...this._dropAnims.entries()]) {
      anim.t += dt;
      const p = Math.min(1, anim.t / anim.dur);
      // 阻尼下落（最后 2mm 回弹）
      const dropY = 0.22 * Math.exp(-8.5 * p) * Math.cos(14 * p);
      const wobble = 0.075 * anim.tiltSign * Math.exp(-9 * p) * Math.sin(18 * p);
      this._applyMatrix(idx, Math.max(0, dropY), wobble, -wobble * 0.6, 1);
      dirty = true;
      if (p >= 1) {
        this._applyMatrix(idx, 0, 0, 0, 1);
        this._dropAnims.delete(idx);
      }
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
