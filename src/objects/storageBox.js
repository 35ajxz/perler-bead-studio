// 36 格透明拼豆收纳盒（每格对应一种调色板颜色、可翻开铰链小盖、装饰豆实例）
import * as THREE from 'three';
import { LAYOUT } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { getBeadGeometry } from './beadGeometry.js';
import { Ease, tweens } from '../core/tween.js';

const COLS = 6;
const ROWS = 6;

export class StorageBox {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.set(LAYOUT.storageBox.x, LAYOUT.storageBox.y, LAYOUT.storageBox.z);
    scene.add(this.group);

    this.w = LAYOUT.storageBox.w;
    this.h = LAYOUT.storageBox.h;
    this.d = LAYOUT.storageBox.d;
    this.cellW = (this.w - 0.8) / COLS;
    this.cellD = (this.d - 0.8) / ROWS;

    this.lids = []; // 每格铰链 Group
    this.hitTargets = []; // 射线点击检测

    this._buildBoxFrame();
    this._buildCellsAndLids();
    this._buildDecorBeads();
  }

  _buildBoxFrame() {
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f7f4,
      transparent: true,
      opacity: 0.72,
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.5,
    });
    const wallT = 0.3;

    // 底部
    const bottom = new THREE.Mesh(
      new THREE.BoxGeometry(this.w, 0.35, this.d),
      new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.35 })
    );
    bottom.position.y = 0.175;
    bottom.receiveShadow = true;
    bottom.castShadow = true;
    this.group.add(bottom);

    // 四周外壁
    const addWall = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shellMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    };
    addWall(this.w, this.h, wallT, 0, this.h / 2, -this.d / 2 + wallT / 2);
    addWall(this.w, this.h, wallT, 0, this.h / 2, this.d / 2 - wallT / 2);
    addWall(wallT, this.h, this.d - wallT * 2, -this.w / 2 + wallT / 2, this.h / 2, 0);
    addWall(wallT, this.h, this.d - wallT * 2, this.w / 2 - wallT / 2, this.h / 2, 0);

    // 内格隔板
    const divMat = new THREE.MeshStandardMaterial({
      color: 0xeae6de,
      roughness: 0.32,
      transparent: true,
      opacity: 0.85,
    });
    for (let c = 1; c < COLS; c++) {
      const x = -this.w / 2 + 0.4 + c * this.cellW;
      const div = new THREE.Mesh(new THREE.BoxGeometry(0.16, this.h - 0.5, this.d - 0.6), divMat);
      div.position.set(x, (this.h - 0.3) / 2 + 0.15, 0);
      this.group.add(div);
    }
    for (let r = 1; r < ROWS; r++) {
      const z = -this.d / 2 + 0.4 + r * this.cellD;
      const div = new THREE.Mesh(new THREE.BoxGeometry(this.w - 0.6, this.h - 0.5, 0.16), divMat);
      div.position.set(0, (this.h - 0.3) / 2 + 0.15, z);
      this.group.add(div);
    }
  }

  _buildCellsAndLids() {
    const lidMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.12,
      clearcoat: 0.7,
      depthWrite: false,
    });

    for (let i = 0; i < PALETTE.length; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const cx = -this.w / 2 + 0.4 + (col + 0.5) * this.cellW;
      const cz = -this.d / 2 + 0.4 + (row + 0.5) * this.cellD;

      // 铰链在格子后边（-Z）
      const hinge = new THREE.Group();
      hinge.position.set(cx, this.h, cz - this.cellD / 2 + 0.08);

      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(this.cellW - 0.22, 0.16, this.cellD - 0.2),
        lidMat
      );
      lid.position.set(0, 0.08, this.cellD / 2 - 0.08);
      lid.renderOrder = 6;
      hinge.add(lid);

      // 小标签色条
      const labelBar = new THREE.Mesh(
        new THREE.BoxGeometry(this.cellW * 0.52, 0.06, 0.32),
        new THREE.MeshBasicMaterial({ color: PALETTE[i].hex })
      );
      labelBar.position.set(0, 0.17, this.cellD * 0.78);
      hinge.add(labelBar);

      // 用于点击检测的透明盒子
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(this.cellW - 0.1, 1.8, this.cellD - 0.1),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(cx, this.h - 0.6, cz);
      hit.userData = { colorIdx: i };
      this.hitTargets.push(hit);

      this.group.add(hinge, hit);
      this.lids.push(hinge);
    }
  }

  _buildDecorBeads() {
    const beadsPerCell = 22;
    const total = PALETTE.length * beadsPerCell;
    const mesh = new THREE.InstancedMesh(
      getBeadGeometry(),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.38,
        clearcoat: 0.32,
      }),
      total
    );
    mesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();
    let idx = 0;

    for (let i = 0; i < PALETTE.length; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const cx = -this.w / 2 + 0.4 + (col + 0.5) * this.cellW;
      const cz = -this.d / 2 + 0.4 + (row + 0.5) * this.cellD;
      tmpCol.set(PALETTE[i].hex);

      for (let b = 0; b < beadsPerCell; b++) {
        const layer = Math.floor(b / 8);
        dummy.position.set(
          cx + (Math.random() - 0.5) * (this.cellW - 0.9),
          0.55 + layer * 0.58 + Math.random() * 0.25,
          cz + (Math.random() - 0.5) * (this.cellD - 0.9)
        );
        dummy.rotation.set(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI
        );
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        mesh.setColorAt(idx, tmpCol);
        idx++;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    this.group.add(mesh);
  }

  getCellWorldPos(colorIdx) {
    const col = colorIdx % COLS;
    const row = Math.floor(colorIdx / COLS);
    const cx = -this.w / 2 + 0.4 + (col + 0.5) * this.cellW;
    const cz = -this.d / 2 + 0.4 + (row + 0.5) * this.cellD;
    return new THREE.Vector3(
      this.group.position.x + cx,
      this.group.position.y + this.h - 0.2,
      this.group.position.z + cz
    );
  }

  openLid(colorIdx) {
    const hinge = this.lids[colorIdx];
    if (!hinge) return Promise.resolve();
    return tweens.add({
      duration: 0.28,
      ease: Ease.easeOutBack,
      onUpdate: (p) => {
        hinge.rotation.x = -p * 1.95;
      },
    }).promise;
  }

  closeLid(colorIdx) {
    const hinge = this.lids[colorIdx];
    if (!hinge) return Promise.resolve();
    return tweens.add({
      duration: 0.26,
      ease: Ease.easeInOutCubic,
      onUpdate: (p) => {
        hinge.rotation.x = -(1 - p) * 1.95;
      },
    }).promise;
  }

  closeAllLids() {
    this.lids.forEach((h) => (h.rotation.x = 0));
  }
}
