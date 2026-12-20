// 作品整体容器（挂载 BeadField，便于脱模剥离、翻面 180°、转台展示与挂载配件）
import * as THREE from 'three';
import { BEAD_BASE_Y, BOARD_SIZE, PITCH } from '../config.js';
import { Ease, tweens } from '../core/tween.js';

export class FusedPiece {
  constructor(scene, beadField) {
    this.scene = scene;
    this.beadField = beadField;
    this.group = new THREE.Group();
    this.group.position.set(0, BEAD_BASE_Y, 0);
    scene.add(this.group);

    this.group.add(beadField.mesh);

    this.accessoryGroup = new THREE.Group();
    this.group.add(this.accessoryGroup);

    this.isFlipped = false;
    this.turntableSpin = false;
  }

  resetTransform() {
    this.group.position.set(0, BEAD_BASE_Y, 0);
    this.group.rotation.set(0, 0, 0);
    this.isFlipped = false;
    this.turntableSpin = false;
    this.beadField.setBend(1, 0, 999, 0);
    this.clearAccessory();
  }

  /** 翻面 180°（绕 X 轴弧线翻转） */
  animateFlip(toFlipped = true) {
    const startRot = this.group.rotation.x;
    const endRot = toFlipped ? Math.PI : 0;
    const startY = this.group.position.y;
    const endY = toFlipped ? 0.65 : BEAD_BASE_Y;
    this.isFlipped = toFlipped;

    return tweens.add({
      duration: 0.95,
      ease: Ease.easeInOutCubic,
      onUpdate: (p) => {
        this.group.rotation.x = startRot + (endRot - startRot) * p;
        this.group.position.y = startY + (endY - startY) * p + Math.sin(p * Math.PI) * 9.5;
      },
      onComplete: () => {
        this.group.rotation.x = endRot;
        this.group.position.y = endY;
      },
    }).promise;
  }

  clearAccessory() {
    while (this.accessoryGroup.children.length > 0) {
      const ch = this.accessoryGroup.children[0];
      this.accessoryGroup.remove(ch);
    }
  }

  /** 在作品上装配金属配件（keychain / magnet / brooch / none） */
  setAccessory(type, cellIdx = -1) {
    this.clearAccessory();
    if (type === 'none') return;

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xe6e9ee,
      roughness: 0.22,
      metalness: 0.92,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe5c168,
      roughness: 0.24,
      metalness: 0.88,
    });

    if (type === 'keychain') {
      const gx = cellIdx >= 0 ? cellIdx % BOARD_SIZE : Math.floor(BOARD_SIZE / 2);
      const gz = cellIdx >= 0 ? Math.floor(cellIdx / BOARD_SIZE) : 8;
      const x = (gx - (BOARD_SIZE - 1) / 2) * PITCH;
      const z = (gz - (BOARD_SIZE - 1) / 2) * PITCH;

      const chain = new THREE.Group();
      chain.position.set(x, 0.25, z - 0.1);
      // 开口圈
      const jump = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 10, 20), goldMat);
      jump.rotation.y = Math.PI / 2;
      jump.position.set(0, 0.2, -0.35);
      chain.add(jump);
      // 短链 3 环
      for (let i = 0; i < 3; i++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.07, 8, 18), goldMat);
        link.position.set(0, 0.25, -0.9 - i * 0.55);
        if (i % 2 === 1) link.rotation.y = Math.PI / 2;
        else link.rotation.x = Math.PI / 2;
        chain.add(link);
      }
      // 钥匙大环
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.12, 12, 32), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.25, -3.5);
      ring.castShadow = true;
      chain.add(ring);
      this.accessoryGroup.add(chain);
    } else if (type === 'magnet') {
      const mag = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 1.6, 0.28, 28),
        new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.55, metalness: 0.35 })
      );
      mag.position.set(0, -0.14, 0);
      this.accessoryGroup.add(mag);
    } else if (type === 'brooch') {
      const pinBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.55), metalMat);
      pinBase.position.set(0, -0.1, 0);
      const pinNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 3.1, 8), metalMat);
      pinNeedle.rotation.z = Math.PI / 2;
      pinNeedle.position.set(0, -0.25, 0);
      this.accessoryGroup.add(pinBase, pinNeedle);
    }
  }

  /** 将作品置于小转台上优雅微倾展示 */
  placeOnTurntable() {
    this.group.position.set(0, 1.62, 0);
    this.group.rotation.set(-0.18, 0, 0);
    this.turntableSpin = true;
  }

  update(dt) {
    if (this.turntableSpin) {
      this.group.rotation.y += dt * 0.35;
    }
  }
}
