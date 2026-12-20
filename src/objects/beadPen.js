// 透明拼豆笔模型（管身可见堆叠豆子，尖端位于 local (0,0,0)）
import * as THREE from 'three';

export class BeadPen {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.tilt = new THREE.Group();
    this.tilt.rotation.set(0.18, 0, -0.22);
    this.group.add(this.tilt);

    // 透明管身
    const tubeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.12,
      clearcoat: 0.8,
      depthWrite: false,
    });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 12.5, 20), tubeMat);
    tube.position.y = 6.7;
    tube.renderOrder = 16;
    this.tilt.add(tube);

    // 金属出豆嘴
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.2, 0.9, 18),
      new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.25, metalness: 0.85 })
    );
    tip.position.y = 0.45;
    tip.castShadow = true;
    this.tilt.add(tip);

    // 蒂芙尼蓝笔帽与按压按钮
    const capMat = new THREE.MeshStandardMaterial({ color: 0x4fc1b5, roughness: 0.38 });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 1.4, 20), capMat);
    collar.position.y = 12.6;
    collar.castShadow = true;
    this.tilt.add(collar);

    const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.8, 16), capMat);
    plunger.position.y = 14.0;
    this.tilt.add(plunger);

    this.targetPos = new THREE.Vector3(0, 4, 0);
    this.followPointer = true;
  }

  setVisible(v) {
    this.group.visible = v;
  }

  update(dt, elapsed) {
    if (!this.group.visible) return;
    if (this.followPointer) {
      this.group.position.lerp(this.targetPos, Math.min(1, dt * 20));
      this.group.position.y += Math.sin(elapsed * 3.0) * 0.008;
    }
  }
}
