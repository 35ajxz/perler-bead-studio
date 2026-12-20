// 精装书模型「图案集」（用于冷却阶段压平防翘曲）
import * as THREE from 'three';
import { LAYOUT } from '../config.js';
import { createBookCoverTexture } from '../scene/textures.js';
import { Ease, tweens } from '../core/tween.js';

export class HeavyBook {
  constructor(scene) {
    this.group = new THREE.Group();
    this.restPos = new THREE.Vector3(LAYOUT.book.x, 1.45, LAYOUT.book.z);
    this.group.position.copy(this.restPos);
    this.group.rotation.y = Math.PI - 0.16;
    scene.add(this.group);

    this.onBoard = false;
    this._build();
  }

  _build() {
    const w = 15.8;
    const h = 2.9;
    const d = 19.8;

    const coverTex = createBookCoverTexture();
    const coverMat = new THREE.MeshStandardMaterial({
      map: coverTex,
      roughness: 0.72,
      metalness: 0.08,
    });
    const spineMat = new THREE.MeshStandardMaterial({ color: 0x623f44, roughness: 0.76 });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.92 });

    // 封面、封底、书脊、书页
    const bookGeo = new THREE.BoxGeometry(w, h, d);
    const mats = [pageMat, spineMat, coverMat, spineMat, pageMat, pageMat];
    this.mesh = new THREE.Mesh(bookGeo, mats);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.group.add(this.mesh);

    // 烫金书脊条
    const ridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, h * 0.85, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xe7c98a, roughness: 0.38, metalness: 0.6 })
    );
    ridge.position.set(-w / 2 - 0.04, 0, -5);
    this.group.add(ridge);
    const ridge2 = ridge.clone();
    ridge2.position.z = 5;
    this.group.add(ridge2);
  }

  animateOntoBoard(targetY = 2.52, onThud = null) {
    this.onBoard = true;
    const sp = this.group.position.clone();
    const sr = this.group.rotation.y;
    return tweens.add({
      duration: 0.65,
      ease: Ease.easeOutCubic,
      onUpdate: (p) => {
        this.group.position.x = sp.x + (0 - sp.x) * p;
        this.group.position.z = sp.z + (0 - sp.z) * p;
        const arc = Math.sin(p * Math.PI) * 5.2;
        this.group.position.y = sp.y + (targetY - sp.y) * Math.pow(p, 1.4) + arc;
        this.group.rotation.y = sr * (1 - p);
      },
      onComplete: () => {
        this.group.position.set(0, targetY, 0);
        this.group.rotation.y = 0;
        if (onThud) onThud();
      },
    }).promise;
  }

  animateBackToRest() {
    this.onBoard = false;
    const sp = this.group.position.clone();
    return tweens.add({
      duration: 0.6,
      ease: Ease.easeInOutCubic,
      onUpdate: (p) => {
        this.group.position.x = sp.x + (this.restPos.x - sp.x) * p;
        this.group.position.z = sp.z + (this.restPos.z - sp.z) * p;
        this.group.position.y = sp.y + (this.restPos.y - sp.y) * p + Math.sin(p * Math.PI) * 4.5;
        this.group.rotation.y = (Math.PI - 0.16) * p;
      },
      onComplete: () => {
        this.group.position.copy(this.restPos);
        this.group.rotation.y = Math.PI - 0.16;
      },
    }).promise;
  }

  resetToRest() {
    this.onBoard = false;
    this.group.position.copy(this.restPos);
    this.group.rotation.y = Math.PI - 0.16;
  }
}
