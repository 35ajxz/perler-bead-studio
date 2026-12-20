// 透明拼豆板（29×29 钉子 InstancedMesh + 下方打印图纸平面 + 坐标映射 + 高亮圆环/半透明预览豆）
import * as THREE from 'three';
import {
  BEAD_BASE_Y,
  BEAD_HEIGHT,
  BOARD_BASE_Y,
  BOARD_INNER,
  BOARD_SIZE,
  BOARD_THICKNESS,
  BOARD_TOTAL,
  PEG_HEIGHT,
  PEG_RADIUS,
  PITCH,
} from '../config.js';
import { getBeadGeometry } from './beadGeometry.js';

export class Pegboard {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.set(0, BOARD_BASE_Y, 0);
    scene.add(this.group);

    this.boardLiftY = 0;

    // 1. 图纸平面（放在豆板下方，固定在切割垫上）
    this.blueprintGeo = new THREE.PlaneGeometry(BOARD_TOTAL, BOARD_TOTAL);
    this.blueprintMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.blueprintMesh = new THREE.Mesh(this.blueprintGeo, this.blueprintMat);
    this.blueprintMesh.rotation.x = -Math.PI / 2;
    this.blueprintMesh.position.set(0, BOARD_BASE_Y + 0.015, 0);
    this.blueprintMesh.receiveShadow = true;
    this.blueprintMesh.visible = false;
    this.blueprintMesh.renderOrder = 1;
    scene.add(this.blueprintMesh);

    // 2. 透明底板（降低雾感与反射，确保下方图纸清晰鲜明）
    const baseGeo = new THREE.BoxGeometry(BOARD_TOTAL, BOARD_THICKNESS, BOARD_TOTAL);
    const baseMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6fafc,
      transparent: true,
      opacity: 0.14,
      roughness: 0.22,
      metalness: 0.0,
      clearcoat: 0.2,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.25,
      depthWrite: false,
    });
    this.baseMesh = new THREE.Mesh(baseGeo, baseMat);
    this.baseMesh.position.y = BOARD_THICKNESS / 2;
    this.baseMesh.receiveShadow = true;
    this.baseMesh.renderOrder = 3;
    this.group.add(this.baseMesh);

    // 豆板四边柔和塑料边框（提高辨识度）
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xe6eff2,
      transparent: true,
      opacity: 0.68,
      roughness: 0.28,
    });
    const edgeW = 0.18;
    const edgeH = BOARD_THICKNESS + 0.06;
    const addEdge = (w, d, x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, edgeH, d), edgeMat);
      m.position.set(x, BOARD_THICKNESS / 2, z);
      m.renderOrder = 4;
      this.group.add(m);
    };
    addEdge(BOARD_TOTAL, edgeW, 0, -BOARD_TOTAL / 2 + edgeW / 2);
    addEdge(BOARD_TOTAL, edgeW, 0, BOARD_TOTAL / 2 - edgeW / 2);
    addEdge(edgeW, BOARD_TOTAL - edgeW * 2, -BOARD_TOTAL / 2 + edgeW / 2, 0);
    addEdge(edgeW, BOARD_TOTAL - edgeW * 2, BOARD_TOTAL / 2 - edgeW / 2, 0);

    // 3. 29×29 钉子 InstancedMesh（不透明浅乳白微透色，避免透明排序问题）
    const pegGeo = new THREE.CylinderGeometry(PEG_RADIUS * 0.88, PEG_RADIUS, PEG_HEIGHT, 10);
    const pegMat = new THREE.MeshStandardMaterial({
      color: 0xeef1f3,
      roughness: 0.28,
      metalness: 0.0,
    });
    const total = BOARD_SIZE * BOARD_SIZE;
    this.pegsMesh = new THREE.InstancedMesh(pegGeo, pegMat, total);
    this.pegsMesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let i = 0;
    for (let z = 0; z < BOARD_SIZE; z++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const wx = this.gridToLocalX(x);
        const wz = this.gridToLocalZ(z);
        dummy.position.set(wx, BOARD_THICKNESS + PEG_HEIGHT / 2, wz);
        dummy.updateMatrix();
        this.pegsMesh.setMatrixAt(i++, dummy.matrix);
      }
    }
    this.pegsMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.pegsMesh);

    // 4. 目标钉位高亮细圆环 + 半透明预览豆
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.275, 24),
      new THREE.MeshBasicMaterial({
        color: 0xee8fae,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.position.y = BOARD_THICKNESS + 0.02;
    this.hoverRing.visible = false;
    this.hoverRing.renderOrder = 12;
    this.group.add(this.hoverRing);

    this.ghostBead = new THREE.Mesh(
      getBeadGeometry(),
      new THREE.MeshStandardMaterial({
        color: 0xee8fae,
        transparent: true,
        opacity: 0.45,
        roughness: 0.4,
        depthWrite: false,
      })
    );
    this.ghostBead.position.y = BOARD_THICKNESS;
    this.ghostBead.visible = false;
    this.ghostBead.renderOrder = 11;
    this.group.add(this.ghostBead);

    // 5. 提示模式高亮矩阵（当前颜色待放的所有位置）
    const hintGeo = new THREE.RingGeometry(0.14, 0.245, 18);
    hintGeo.rotateX(-Math.PI / 2);
    const hintMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.hintRings = new THREE.InstancedMesh(hintGeo, hintMat, total);
    this.hintRings.visible = false;
    this.hintRings.frustumCulled = false;
    this.hintRings.renderOrder = 10;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let k = 0; k < total; k++) this.hintRings.setMatrixAt(k, zero);
    this.hintRings.instanceMatrix.needsUpdate = true;
    this.group.add(this.hintRings);

    // 用于射线检测的不可见平面（贴合豆板顶面）
    this.hitPlaneY = BEAD_BASE_Y + BEAD_HEIGHT * 0.25;
  }

  gridToLocalX(gx) {
    return (gx - (BOARD_SIZE - 1) / 2) * PITCH;
  }

  gridToLocalZ(gz) {
    return (gz - (BOARD_SIZE - 1) / 2) * PITCH;
  }

  gridToWorld(gx, gz, yOffset = 0) {
    return new THREE.Vector3(
      this.group.position.x + this.gridToLocalX(gx),
      this.group.position.y + BOARD_THICKNESS + yOffset,
      this.group.position.z + this.gridToLocalZ(gz)
    );
  }

  worldToGrid(wx, wz) {
    const lx = wx - this.group.position.x;
    const lz = wz - this.group.position.z;
    const gx = Math.round(lx / PITCH + (BOARD_SIZE - 1) / 2);
    const gz = Math.round(lz / PITCH + (BOARD_SIZE - 1) / 2);
    if (gx < 0 || gx >= BOARD_SIZE || gz < 0 || gz >= BOARD_SIZE) return null;
    return { x: gx, z: gz, idx: gz * BOARD_SIZE + gx };
  }

  /** 设置图纸纹理 */
  setBlueprintTexture(tex) {
    if (this.blueprintMat.map && this.blueprintMat.map !== tex) {
      this.blueprintMat.map.dispose();
    }
    this.blueprintMat.map = tex;
    this.blueprintMat.needsUpdate = true;
  }

  setBlueprintVisible(visible) {
    this.blueprintMesh.visible = visible;
  }

  /** 更新鼠标悬停预览 */
  setHover(gx, gz, colorHex = null, showGhost = false) {
    if (gx === null || gz === null) {
      this.hoverRing.visible = false;
      this.ghostBead.visible = false;
      return;
    }
    const lx = this.gridToLocalX(gx);
    const lz = this.gridToLocalZ(gz);
    this.hoverRing.position.set(lx, BOARD_THICKNESS + 0.03, lz);
    this.hoverRing.visible = true;
    if (colorHex) this.hoverRing.material.color.set(colorHex);

    this.ghostBead.visible = showGhost;
    if (showGhost) {
      this.ghostBead.position.set(lx, BOARD_THICKNESS + 0.02, lz);
      if (colorHex) this.ghostBead.material.color.set(colorHex);
    }
  }

  /** 更新提示高亮：高亮指定颜色所有待放空格 */
  updateHints(targetGrid, currentGrid, colorIdx, colorHex = '#ffd166') {
    if (!targetGrid || colorIdx < 0) {
      this.hintRings.visible = false;
      return;
    }
    const dummy = new THREE.Object3D();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    let any = false;
    for (let z = 0; z < BOARD_SIZE; z++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const idx = z * BOARD_SIZE + x;
        if (targetGrid[idx] === colorIdx && currentGrid[idx] !== colorIdx) {
          dummy.position.set(this.gridToLocalX(x), BOARD_THICKNESS + 0.04, this.gridToLocalZ(z));
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          this.hintRings.setMatrixAt(idx, dummy.matrix);
          any = true;
        } else {
          this.hintRings.setMatrixAt(idx, zero);
        }
      }
    }
    this.hintRings.material.color.set(colorHex);
    this.hintRings.instanceMatrix.needsUpdate = true;
    this.hintRings.visible = any;
  }

  clearHints() {
    this.hintRings.visible = false;
  }

  /** 轻微脉冲提示环动画 */
  update(elapsed) {
    if (this.hintRings.visible) {
      this.hintRings.material.opacity = 0.55 + Math.sin(elapsed * 4.2) * 0.3;
    }
    if (this.hoverRing.visible) {
      const s = 1 + Math.sin(elapsed * 5.0) * 0.05;
      this.hoverRing.scale.set(s, s, 1);
    }
  }

  /** 重置豆板到原点 */
  resetPosition() {
    this.group.position.set(0, BOARD_BASE_Y, 0);
    this.blueprintMesh.position.set(0, BOARD_BASE_Y + 0.015, 0);
    this.group.visible = true;
  }

  getBoardBounds() {
    return { half: BOARD_INNER / 2 + 0.25 };
  }
}
