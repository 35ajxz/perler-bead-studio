// 12 格分格豆盘（2×6，格底脊纹、视觉豆堆实例、倒豆抛物线动画、摇豆提升 pUp）
import * as THREE from 'three';
import { GAME_CONFIG, LAYOUT } from '../config.js';
import { getColorByIndex } from '../data/palette.js';
import { createTrayRidgeTexture } from '../scene/textures.js';
import { getBeadGeometry } from './beadGeometry.js';
import { Ease, tweens } from '../core/tween.js';

const COLS = 2;
const ROWS = 6;
const MAX_SLOTS = GAME_CONFIG.maxTraySlots;
const VIS_CAP = GAME_CONFIG.pourVisualCap;

export class SortingTray {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.basePos = new THREE.Vector3(LAYOUT.sortingTray.x, LAYOUT.sortingTray.y, LAYOUT.sortingTray.z);
    this.group.position.copy(this.basePos);
    scene.add(this.group);

    this.w = LAYOUT.sortingTray.w;
    this.h = LAYOUT.sortingTray.h;
    this.d = LAYOUT.sortingTray.d;
    this.cellW = (this.w - 0.6) / COLS;
    this.cellD = (this.d - 0.6) / ROWS;

    this.hitTargets = [];
    this.slotBeadMeta = []; // 每格随机种子偏移
    this.selectedRing = null;
    this._flyingStreams = [];
    this._dummy = new THREE.Object3D();
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this._tmpColor = new THREE.Color();

    this._buildTray();
    this._buildBeadInstances();
    this._buildFlyingStreamPool();
  }

  _buildTray() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xfbf8f2,
      roughness: 0.34,
      metalness: 0.02,
    });
    const ridgeTex = createTrayRidgeTexture();
    const bottomMat = new THREE.MeshStandardMaterial({
      color: 0xf6f1e8,
      bumpMap: ridgeTex,
      bumpScale: 0.14,
      roughness: 0.42,
    });

    // 底板
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(this.w, 0.25, this.d), bottomMat);
    bottom.position.y = 0.125;
    bottom.receiveShadow = true;
    bottom.castShadow = true;
    this.group.add(bottom);

    // 外墙
    const wallT = 0.26;
    const addWall = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    };
    addWall(this.w, this.h, wallT, 0, this.h / 2, -this.d / 2 + wallT / 2);
    addWall(this.w, this.h, wallT, 0, this.h / 2, this.d / 2 - wallT / 2);
    addWall(wallT, this.h, this.d - wallT * 2, -this.w / 2 + wallT / 2, this.h / 2, 0);
    addWall(wallT, this.h, this.d - wallT * 2, this.w / 2 - wallT / 2, this.h / 2, 0);

    // 隔板
    for (let c = 1; c < COLS; c++) {
      const x = -this.w / 2 + 0.3 + c * this.cellW;
      addWall(0.18, this.h - 0.18, this.d - 0.4, x, (this.h - 0.1) / 2, 0);
    }
    for (let r = 1; r < ROWS; r++) {
      const z = -this.d / 2 + 0.3 + r * this.cellD;
      addWall(this.w - 0.4, this.h - 0.18, 0.18, 0, (this.h - 0.1) / 2, z);
    }

    // 格子点击区域
    for (let s = 0; s < MAX_SLOTS; s++) {
      const { x, z } = this._slotLocalCenter(s);
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(this.cellW - 0.15, 1.4, this.cellD - 0.15),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(x, 0.85, z);
      hit.userData = { slotIdx: s };
      this.group.add(hit);
      this.hitTargets.push(hit);

      // 为该格预先生成 60 颗视觉位置随机参数
      const metas = [];
      for (let b = 0; b < VIS_CAP; b++) {
        metas.push({
          ox: (Math.random() - 0.5) * (this.cellW - 0.85),
          oz: (Math.random() - 0.5) * (this.cellD - 0.85),
          oy: Math.floor(b / 15) * 0.44 + Math.random() * 0.15,
          yaw: Math.random() * Math.PI * 2,
          rollSeed: Math.random(),
          sideAngle: Math.random() * Math.PI * 2,
        });
      }
      this.slotBeadMeta.push(metas);
    }

    // 当前选中格边框高亮
    const selGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(this.cellW - 0.18, 0.4, this.cellD - 0.18));
    this.selectedRing = new THREE.LineSegments(
      selGeo,
      new THREE.LineBasicMaterial({ color: 0xee8fae, linewidth: 2 })
    );
    this.selectedRing.visible = false;
    this.group.add(this.selectedRing);
  }

  _buildBeadInstances() {
    const total = MAX_SLOTS * VIS_CAP;
    this.beadMesh = new THREE.InstancedMesh(
      getBeadGeometry(),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.38,
        clearcoat: 0.34,
        clearcoatRoughness: 0.3,
      }),
      total
    );
    this.beadMesh.castShadow = true;
    this.beadMesh.receiveShadow = true;
    this.beadMesh.frustumCulled = false;

    for (let i = 0; i < total; i++) {
      this.beadMesh.setMatrixAt(i, this._zero);
      this.beadMesh.setColorAt(i, this._tmpColor.setHex(0xffffff));
    }
    this.beadMesh.instanceMatrix.needsUpdate = true;
    this.beadMesh.instanceColor.needsUpdate = true;
    this.group.add(this.beadMesh);
  }

  /** 倒豆时使用的抛物线飞行豆池 */
  _buildFlyingStreamPool() {
    this.streamCount = 80;
    this.streamMesh = new THREE.InstancedMesh(
      getBeadGeometry(),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.38, clearcoat: 0.35 }),
      this.streamCount
    );
    this.streamMesh.frustumCulled = false;
    this.streamItems = [];
    for (let i = 0; i < this.streamCount; i++) {
      this.streamItems.push({
        active: false,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        t: 0,
        dur: 0.5,
        arc: 9,
        rotSpeed: 10,
      });
      this.streamMesh.setMatrixAt(i, this._zero);
      this.streamMesh.setColorAt(i, this._tmpColor.setHex(0xffffff));
    }
    this.streamMesh.instanceMatrix.needsUpdate = true;
    this.streamMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.streamMesh);
  }

  _slotLocalCenter(slotIdx) {
    const col = slotIdx % COLS;
    const row = Math.floor(slotIdx / COLS);
    return {
      x: -this.w / 2 + 0.3 + (col + 0.5) * this.cellW,
      z: -this.d / 2 + 0.3 + (row + 0.5) * this.cellD,
    };
  }

  getSlotWorldPos(slotIdx) {
    const { x, z } = this._slotLocalCenter(slotIdx);
    return new THREE.Vector3(
      this.group.position.x + x,
      this.group.position.y + 0.72,
      this.group.position.z + z
    );
  }

  /** 根据 state.traySlots 同步所有豆盘豆堆 */
  syncSlots(traySlots, selectedSlot = -1) {
    for (let s = 0; s < MAX_SLOTS; s++) {
      const slot = traySlots[s];
      const baseIdx = s * VIS_CAP;
      const { x: cx, z: cz } = this._slotLocalCenter(s);

      if (!slot || !slot.poured || slot.count <= 0) {
        for (let b = 0; b < VIS_CAP; b++) this.beadMesh.setMatrixAt(baseIdx + b, this._zero);
        continue;
      }

      const colorHex = getColorByIndex(slot.colorIdx).hex;
      this._tmpColor.set(colorHex);
      const visCount = Math.min(VIS_CAP, Math.max(1, Math.round(Math.min(slot.count, 60))));
      const pUp = slot.pUp ?? GAME_CONFIG.pUpInitial;
      const metas = this.slotBeadMeta[s];

      for (let b = 0; b < VIS_CAP; b++) {
        if (b >= visCount) {
          this.beadMesh.setMatrixAt(baseIdx + b, this._zero);
          continue;
        }
        const m = metas[b];
        const upright = m.rollSeed < pUp;
        this._dummy.position.set(cx + m.ox, (upright ? 0.32 : 0.48) + m.oy, cz + m.oz);
        if (upright) {
          this._dummy.rotation.set(0, m.yaw, 0);
        } else {
          this._dummy.rotation.set(Math.PI / 2, m.sideAngle, m.yaw);
        }
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        this.beadMesh.setMatrixAt(baseIdx + b, this._dummy.matrix);
        this.beadMesh.setColorAt(baseIdx + b, this._tmpColor);
      }
    }
    this.beadMesh.instanceMatrix.needsUpdate = true;
    this.beadMesh.instanceColor.needsUpdate = true;

    if (selectedSlot >= 0 && selectedSlot < traySlots.length && traySlots[selectedSlot]?.poured) {
      const { x, z } = this._slotLocalCenter(selectedSlot);
      this.selectedRing.position.set(x, this.h + 0.08, z);
      this.selectedRing.visible = true;
    } else {
      this.selectedRing.visible = false;
    }
  }

  /** 播放从收纳盒某格到豆盘某格的倒豆抛物线粒子流 */
  emitPourStream(fromWorld, slotIdx, colorIdx, count = 22) {
    const endWorld = this.getSlotWorldPos(slotIdx);
    const colHex = getColorByIndex(colorIdx).hex;
    this._tmpColor.set(colHex);
    let spawned = 0;
    for (let i = 0; i < this.streamCount && spawned < count; i++) {
      const it = this.streamItems[i];
      if (it.active) continue;
      it.active = true;
      it.start.copy(fromWorld).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.3, (Math.random() - 0.5) * 1.2));
      it.end.copy(endWorld).add(new THREE.Vector3((Math.random() - 0.5) * 2.2, 0.4, (Math.random() - 0.5) * 1.8));
      it.t = -spawned * 0.025;
      it.dur = 0.52 + Math.random() * 0.18;
      it.arc = 9 + Math.random() * 4.5;
      it.rotSpeed = 6 + Math.random() * 8;
      this.streamMesh.setColorAt(i, this._tmpColor);
      spawned++;
    }
    this.streamMesh.instanceColor.needsUpdate = true;
  }

  /** 摇一摇动画：左右晃动豆盘并重新随机朝向 */
  playShakeAnimation(traySlots) {
    for (let s = 0; s < this.slotBeadMeta.length; s++) {
      for (const m of this.slotBeadMeta[s]) {
        m.rollSeed = Math.random();
        m.yaw = Math.random() * Math.PI * 2;
        m.sideAngle = Math.random() * Math.PI * 2;
        m.ox = (Math.random() - 0.5) * (this.cellW - 0.9);
        m.oz = (Math.random() - 0.5) * (this.cellD - 0.9);
      }
    }
    return tweens.add({
      duration: 0.42,
      ease: Ease.linear,
      tag: 'trayShake',
      onUpdate: (p) => {
        const amp = Math.sin(p * Math.PI * 6) * (1 - p) * 1.15;
        this.group.position.x = this.basePos.x + amp;
        this.group.rotation.z = -amp * 0.035;
      },
      onComplete: () => {
        this.group.position.x = this.basePos.x;
        this.group.rotation.z = 0;
        this.syncSlots(traySlots);
      },
    }).promise;
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.streamCount; i++) {
      const it = this.streamItems[i];
      if (!it.active) continue;
      it.t += dt;
      if (it.t < 0) continue;
      const p = Math.min(1, it.t / it.dur);
      this._dummy.position.lerpVectors(it.start, it.end, p);
      this._dummy.position.y += Math.sin(p * Math.PI) * it.arc;
      this._dummy.rotation.set(p * it.rotSpeed, p * it.rotSpeed * 0.7, 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      this.streamMesh.setMatrixAt(i, this._dummy.matrix);
      dirty = true;
      if (p >= 1) {
        it.active = false;
        this.streamMesh.setMatrixAt(i, this._zero);
      }
    }
    if (dirty) this.streamMesh.instanceMatrix.needsUpdate = true;
  }
}
