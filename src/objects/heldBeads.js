// 镊子与拼豆笔上携带的豆子（InstancedMesh，容量 40）
import * as THREE from 'three';
import { BEAD_HEIGHT, GAME_CONFIG } from '../config.js';
import { getBeadGeometry } from './beadGeometry.js';
import { getColorByIndex } from '../data/palette.js';

const CAP = GAME_CONFIG.maxHeldBeads;

export class HeldBeads {
  constructor(scene) {
    this.scene = scene;
    this.mesh = new THREE.InstancedMesh(
      getBeadGeometry(),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.36,
        clearcoat: 0.38,
      }),
      CAP
    );
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 14;
    scene.add(this.mesh);

    this._dummy = new THREE.Object3D();
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this._tmpColor = new THREE.Color();
    this.clear();
  }

  clear() {
    for (let i = 0; i < CAP; i++) {
      this.mesh.setMatrixAt(i, this._zero);
      this.mesh.setColorAt(i, this._tmpColor.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }

  /** 在镊子尖显示一颗豆 */
  showTweezersBead(worldPos, colorIdx) {
    this.clear();
    if (colorIdx < 0) return;
    this._dummy.position.set(worldPos.x, worldPos.y, worldPos.z);
    this._dummy.rotation.set(0, 0, 0);
    this._dummy.scale.set(1, 1, 1);
    this._dummy.updateMatrix();
    this.mesh.setMatrixAt(0, this._dummy.matrix);
    this._tmpColor.set(getColorByIndex(colorIdx).hex);
    this.mesh.setColorAt(0, this._tmpColor);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }

  /** 在透明拼豆笔管内显示堆叠豆子 */
  showPenStack(penWorldGroup, colorIdx, count) {
    this.clear();
    if (colorIdx < 0 || count <= 0) return;
    const vis = Math.min(CAP, count);
    this._tmpColor.set(getColorByIndex(colorIdx).hex);
    const localPos = new THREE.Vector3();
    const q = new THREE.Quaternion();
    penWorldGroup.getWorldQuaternion(q);

    for (let i = 0; i < vis; i++) {
      localPos.set(0, 0.45 + i * (BEAD_HEIGHT * 0.62), 0);
      localPos.applyQuaternion(q).add(penWorldGroup.position);
      this._dummy.position.copy(localPos);
      this._dummy.quaternion.copy(q);
      this._dummy.scale.set(0.92, 0.92, 0.92);
      this._dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this._dummy.matrix);
      this.mesh.setColorAt(i, this._tmpColor);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}
