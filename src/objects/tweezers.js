// 不锈钢手工镊子模型（带夹尖张合动画与待机微晃）
import * as THREE from 'three';

export class Tweezers {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    // 倾斜成真实握持角度，尖端位于 local (0,0,0)
    this.tilt = new THREE.Group();
    this.tilt.rotation.set(0.32, -0.42, -0.42);
    this.group.add(this.tilt);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xdce2e8,
      roughness: 0.22,
      metalness: 0.88,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0xee8fae,
      roughness: 0.48,
      metalness: 0.05,
    });

    // 左右两片镊臂
    const armGeo = new THREE.BoxGeometry(0.11, 11.5, 0.46);
    armGeo.translate(0, 5.75, 0);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.22, 0, 0);
    const lMesh = new THREE.Mesh(armGeo, steelMat);
    lMesh.castShadow = true;
    this.leftArm.add(lMesh);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.22, 0, 0);
    const rMesh = new THREE.Mesh(armGeo, steelMat);
    rMesh.castShadow = true;
    this.rightArm.add(rMesh);

    // 粉色防滑胶套装饰
    const gripGeo = new THREE.BoxGeometry(0.18, 4.2, 0.56);
    const lg = new THREE.Mesh(gripGeo, gripMat);
    lg.position.set(-0.04, 6.2, 0);
    const rg = new THREE.Mesh(gripGeo, gripMat);
    rg.position.set(0.04, 6.2, 0);
    this.leftArm.add(lg);
    this.rightArm.add(rg);

    // 尾部连接桥
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.48, 12), steelMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(0, 11.4, 0);
    this.tilt.add(this.leftArm, this.rightArm, cap);

    this.openAmount = 1; // 1=张开, 0=闭合
    this._targetOpen = 1;
    this.targetPos = new THREE.Vector3(0, 4, 0);
    this.followPointer = true;
    this.visible = false;
  }

  setVisible(v) {
    this.visible = v;
    this.group.visible = v;
  }

  setOpen(amount) {
    this._targetOpen = Math.max(0, Math.min(1, amount));
  }

  getTipWorldPos(out = new THREE.Vector3()) {
    return out.copy(this.group.position);
  }

  update(dt, elapsed) {
    if (!this.group.visible) return;
    if (this.followPointer) {
      this.group.position.lerp(this.targetPos, Math.min(1, dt * 18));
      this.group.position.y += Math.sin(elapsed * 3.2) * 0.008;
    }
    this.openAmount += (this._targetOpen - this.openAmount) * Math.min(1, dt * 18);
    const angle = 0.015 + this.openAmount * 0.042;
    this.leftArm.rotation.z = -angle;
    this.rightArm.rotation.z = angle;
    this.leftArm.position.x = -0.17 - this.openAmount * 0.11;
    this.rightArm.position.x = 0.17 + this.openAmount * 0.11;
  }
}
