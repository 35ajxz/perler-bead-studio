// 迷你复古拼豆电熨斗模型：水滴底板、旋钮、指示灯、手柄、电源线、蒸汽粒子
import * as THREE from 'three';
import { HEAT_CONFIG, LAYOUT } from '../config.js';
import { SoftParticlePool } from './particles.js';

export class Iron {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.restPos = new THREE.Vector3(LAYOUT.iron.x, LAYOUT.iron.y + 0.05, LAYOUT.iron.z);
    this.group.position.copy(this.restPos);
    scene.add(this.group);

    this.pressing = false;
    this.rotationY = 0;
    this.steamPool = new SoftParticlePool(45, { color: 0xffffff, size: 1.9, opacity: 0.48 });
    scene.add(this.steamPool.points);

    this._buildModel();
    this._buildCord();
  }

  _buildModel() {
    // 水滴形底板轮廓
    const shape = new THREE.Shape();
    shape.moveTo(0, -5.0);
    shape.bezierCurveTo(2.4, -3.5, 3.2, -0.5, 3.0, 2.8);
    shape.quadraticCurveTo(2.9, 4.9, 0, 5.0);
    shape.quadraticCurveTo(-2.9, 4.9, -3.0, 2.8);
    shape.bezierCurveTo(-3.2, -0.5, -2.4, -3.5, 0, -5.0);

    const soleGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.52,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.14,
      bevelSegments: 2,
    });
    soleGeo.rotateX(Math.PI / 2);
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xd0d4da,
      roughness: 0.22,
      metalness: 0.88,
    });
    this.soleMesh = new THREE.Mesh(soleGeo, soleMat);
    this.soleMesh.position.y = 0.66;
    this.soleMesh.castShadow = true;
    this.soleMesh.receiveShadow = true;
    this.group.add(this.soleMesh);

    // 奶油粉壳体（略缩小）
    const bodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.45,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.25,
      bevelSegments: 3,
    });
    bodyGeo.rotateX(Math.PI / 2);
    bodyGeo.scale(0.88, 1, 0.9);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbf2eb,
      roughness: 0.26,
      metalness: 0.02,
      clearcoat: 0.6,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 2.15;
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    // 樱花粉腰线
    const trimGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.36, bevelEnabled: false });
    trimGeo.rotateX(Math.PI / 2);
    trimGeo.scale(0.92, 1, 0.92);
    const trim = new THREE.Mesh(
      trimGeo,
      new THREE.MeshStandardMaterial({ color: 0xee8fae, roughness: 0.34 })
    );
    trim.position.y = 1.04;
    this.group.add(trim);

    // 拱形手柄
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.2, -2.5),
      new THREE.Vector3(0, 5.2, -1.6),
      new THREE.Vector3(0, 5.6, 1.4),
      new THREE.Vector3(0, 2.2, 2.9),
    ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 28, 0.68, 14, false);
    const handleMat = new THREE.MeshPhysicalMaterial({
      color: 0xee8fae,
      roughness: 0.3,
      clearcoat: 0.45,
    });
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.castShadow = true;
    this.group.add(handle);

    // 温度旋钮（可拖动旋转）
    this.dialGroup = new THREE.Group();
    this.dialGroup.position.set(0, 2.55, 0.35);
    const dialMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28 });
    const dialBase = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.28, 0.6, 28), dialMat);
    dialBase.castShadow = true;
    this.dialGroup.add(dialBase);

    // 旋钮指示条
    const pointer = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, 0.82),
      new THREE.MeshStandardMaterial({ color: 0xd94a8c, roughness: 0.35 })
    );
    pointer.position.set(0, 0.36, -0.35);
    this.dialGroup.add(pointer);

    // 更大的透明点击球用于旋钮拖拽
    this.dialHit = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 1.8, 18),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.dialHit.position.y = 0.5;
    this.dialGroup.add(this.dialHit);
    this.group.add(this.dialGroup);

    // 温控指示灯（橙色加热发光，到温熄灭）
    this.ledMat = new THREE.MeshStandardMaterial({
      color: 0x44332a,
      emissive: new THREE.Color(0xff7b29),
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), this.ledMat);
    led.position.set(0, 2.48, 2.35);
    this.group.add(led);

    // 蒸汽按键（装饰与提醒）
    const steamBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.4, 14),
      new THREE.MeshStandardMaterial({ color: 0x4fc1b5, roughness: 0.3 })
    );
    steamBtn.position.set(0, 6.25, -0.4);
    this.group.add(steamBtn);
  }

  _buildCord() {
    // 简洁电源线弧线（放隔热垫时显示）
    const pts = [
      new THREE.Vector3(0, 1.4, 4.4),
      new THREE.Vector3(1.5, 0.8, 6.8),
      new THREE.Vector3(6.5, 0.35, 7.2),
      new THREE.Vector3(10.5, 0.3, 4.0),
    ];
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.19, 8, false);
    this.cordMesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color: 0x4e4845, roughness: 0.72 })
    );
    this.cordMesh.castShadow = true;
    this.group.add(this.cordMesh);
  }

  setDialLevel(level) {
    // 档位映射角度：0=关(0), 1=低(-0.9), 2=中(-1.8), 3=高(-2.7)
    const angles = [0, -0.85, -1.75, -2.65];
    this.dialGroup.rotation.y = angles[Math.max(0, Math.min(3, level))];
  }

  setHeatingLed(on) {
    this.ledMat.emissiveIntensity = on ? 2.6 : 0;
    this.ledMat.color.set(on ? 0xffa04a : 0x554842);
  }

  setOnRestPad() {
    this.group.position.copy(this.restPos);
    this.group.rotation.set(0, -0.45, 0);
    this.rotationY = -0.45;
    this.cordMesh.visible = true;
  }

  setCordVisible(v) {
    this.cordMesh.visible = v;
  }

  /** 喷出一股蒸汽粒子 */
  emitSteamBurst(count = 16) {
    const p = this.group.position;
    for (let i = 0; i < count; i++) {
      this.steamPool.spawn(
        p.x + (Math.random() - 0.5) * 2.5,
        p.y + 0.5,
        p.z + (Math.random() - 0.5) * 3.5,
        (Math.random() - 0.5) * 3.5,
        2.5 + Math.random() * 2.8,
        (Math.random() - 0.5) * 3.5,
        0.95 + Math.random() * 0.45
      );
    }
  }

  emitSteamWisp() {
    const p = this.group.position;
    this.steamPool.spawn(
      p.x + (Math.random() - 0.5) * 3.2,
      p.y + 0.35,
      p.z + (Math.random() - 0.5) * 3.8,
      (Math.random() - 0.5) * 1.2,
      1.6 + Math.random() * 1.0,
      (Math.random() - 0.5) * 1.2,
      1.1
    );
  }

  getFootprintParams() {
    return {
      halfLen: HEAT_CONFIG.ironHalfLen,
      halfWid: HEAT_CONFIG.ironHalfWid,
    };
  }

  update(dt) {
    this.steamPool.update(dt, 0.9);
  }
}
