// 环境光、太阳方向光、RoomEnvironment 反射、窗户、阳光光柱、浮尘粒子与时间段切换
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LAYOUT, QUALITY_PRESETS } from '../config.js';
import { createDustMotes } from '../objects/particles.js';

function createWindowGradientTexture(top, mid, bottom) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  // 柔和云朵
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(150, 120, 95, 28, 0, 0, Math.PI * 2);
  ctx.ellipse(360, 175, 110, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class EnvironmentSystem {
  constructor(scene, renderer, quality = 'high') {
    this.scene = scene;
    this.renderer = renderer;
    this.timeOfDay = 'afternoon';
    this.group = new THREE.Group();
    scene.add(this.group);

    // PMREM 室内柔光反射
    const pmrem = new THREE.PMREMGenerator(renderer);
    this._envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = this._envTarget.texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();

    // 背景与轻柔雾化
    scene.background = new THREE.Color('#f4e8d9');
    scene.fog = new THREE.Fog('#f4e8d9', 88, 190);

    // 半球光（天空暖白 + 地面暖木反光）
    this.hemiLight = new THREE.HemisphereLight(0xfff5e4, 0xc9a88a, 0.72);
    this.group.add(this.hemiLight);

    // 主方向光（阳光）
    const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.high;
    this.sunLight = new THREE.DirectionalLight(0xffebd0, 1.95);
    this.sunLight.position.set(22, 42, -26);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
    this.sunLight.shadow.camera.left = -46;
    this.sunLight.shadow.camera.right = 46;
    this.sunLight.shadow.camera.top = 42;
    this.sunLight.shadow.camera.bottom = -42;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.035;
    this.group.add(this.sunLight);

    // 柔和补光（从相机侧提亮暗部，保留立体感）
    this.fillLight = new THREE.DirectionalLight(0xdfe8f7, 0.52);
    this.fillLight.position.set(-28, 22, 34);
    this.group.add(this.fillLight);

    // 背景墙与窗户
    this._buildRoomBackdrop();

    // 光柱锥体（加法混合模拟斜射阳光）
    this._buildLightShaft();

    // 漂浮光尘
    this.dust = createDustMotes(150);
    this.group.add(this.dust.points);

    // 夜晚台灯点光源（默认暗）
    this.lampLight = new THREE.PointLight(0xffc985, 0, 58, 1.6);
    this.lampLight.position.set(LAYOUT.lamp.x + 12, 16, LAYOUT.lamp.z + 6);
    this.group.add(this.lampLight);

    this.setTimeOfDay('afternoon');
  }

  _buildRoomBackdrop() {
    // 柔和背景墙
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xefe3d4,
      roughness: 0.94,
      metalness: 0,
    });
    this.wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 120), wallMat);
    this.wallMesh.position.set(0, 26, LAYOUT.windowZ - 1);
    this.wallMesh.receiveShadow = true;
    this.group.add(this.wallMesh);

    // 窗户发光面板
    this._winTexMorning = createWindowGradientTexture('#9fd3f5', '#dceef7', '#fff2d8');
    this._winTexAfternoon = createWindowGradientTexture('#f7b58c', '#ffe2b8', '#fff5dc');
    this._winTexNight = createWindowGradientTexture('#16213e', '#263859', '#3b4e70');

    this.windowGlassMat = new THREE.MeshBasicMaterial({
      map: this._winTexAfternoon,
      color: 0xfff8ec,
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(58, 36), this.windowGlassMat);
    glass.position.set(6, 25, LAYOUT.windowZ);
    this.group.add(glass);

    // 简单窗框（原木色）
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.7 });
    const addBar = (w, h, d, x, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      m.position.set(x, y, LAYOUT.windowZ + 0.6);
      this.group.add(m);
    };
    addBar(62, 2.2, 1.8, 6, 43);
    addBar(62, 2.6, 2.4, 6, 7);
    addBar(2.2, 38, 1.8, -23.5, 25);
    addBar(2.2, 38, 1.8, 35.5, 25);
    addBar(1.3, 36, 1.2, 6, 25);
    addBar(58, 1.3, 1.2, 6, 25);
  }

  _buildLightShaft() {
    const shaftGeo = new THREE.CylinderGeometry(10, 26, 56, 20, 1, true);
    this.shaftMat = new THREE.MeshBasicMaterial({
      color: 0xffe9c2,
      transparent: true,
      opacity: 0.045,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shaftMesh = new THREE.Mesh(shaftGeo, this.shaftMat);
    this.shaftMesh.position.set(4, 18, -16);
    this.shaftMesh.rotation.z = -0.35;
    this.shaftMesh.rotation.x = 0.45;
    this.group.add(this.shaftMesh);
  }

  setTimeOfDay(mode) {
    this.timeOfDay = mode;
    if (mode === 'morning') {
      this.scene.background.set('#e2ecf2');
      this.scene.fog.color.set('#e2ecf2');
      this.wallMesh.material.color.set('#dfe7ec');
      this.sunLight.color.set(0xfff2d8);
      this.sunLight.intensity = 1.45;
      this.sunLight.position.set(-22, 38, -26);
      this.hemiLight.color.set(0xdff0ff);
      this.hemiLight.groundColor.set(0xb8a38d);
      this.hemiLight.intensity = 0.65;
      this.fillLight.color.set(0xeef6ff);
      this.fillLight.intensity = 0.42;
      this.scene.environmentIntensity = 0.45;
      this.windowGlassMat.map = this._winTexMorning;
      this.windowGlassMat.color.set(0xffffff);
      this.shaftMat.color.set(0xfff8e6);
      this.shaftMat.opacity = 0.036;
      this.dust.material.opacity = 0.44;
      this.lampLight.intensity = 0;
    } else if (mode === 'night') {
      this.scene.background.set('#1c2235');
      this.scene.fog.color.set('#1c2235');
      this.wallMesh.material.color.set('#272f46');
      this.sunLight.color.set(0x88a2d6);
      this.sunLight.intensity = 0.48;
      this.sunLight.position.set(16, 36, -24);
      this.hemiLight.color.set(0x526491);
      this.hemiLight.groundColor.set(0x4b3b2c);
      this.hemiLight.intensity = 0.48;
      this.fillLight.color.set(0xffcf99);
      this.fillLight.intensity = 0.38;
      this.scene.environmentIntensity = 0.28;
      this.windowGlassMat.map = this._winTexNight;
      this.windowGlassMat.color.set(0xc8d8f8);
      this.shaftMat.opacity = 0.0;
      this.dust.material.opacity = 0.3;
      this.lampLight.intensity = 56;
    } else {
      // 午后（温润电影感暖金光，避免过曝）
      this.scene.background.set('#efe0cc');
      this.scene.fog.color.set('#efe0cc');
      this.wallMesh.material.color.set('#e8d8c4');
      this.sunLight.color.set(0xffe1b5);
      this.sunLight.intensity = 1.48;
      this.sunLight.position.set(22, 42, -26);
      this.hemiLight.color.set(0xfff1dc);
      this.hemiLight.groundColor.set(0xb58f6f);
      this.hemiLight.intensity = 0.56;
      this.fillLight.color.set(0xdde6f5);
      this.fillLight.intensity = 0.38;
      this.scene.environmentIntensity = 0.42;
      this.windowGlassMat.map = this._winTexAfternoon;
      this.windowGlassMat.color.set(0xfff2db);
      this.shaftMat.color.set(0xffdfa8);
      this.shaftMat.opacity = 0.04;
      this.dust.material.opacity = 0.48;
      this.lampLight.intensity = 0;
    }
    this.windowGlassMat.needsUpdate = true;
  }

  /** 完成展示时柔化主光，衬托作品质感 */
  setShowcaseMode(enabled) {
    if (this.timeOfDay === 'night') return;
    if (enabled) {
      this.sunLight.intensity = 1.65;
      this.fillLight.intensity = 0.78;
      this.hemiLight.intensity = 0.88;
    } else {
      this.setTimeOfDay(this.timeOfDay);
    }
  }

  update(dt, elapsed) {
    this.dust.update(dt, elapsed);
    // 光柱轻柔呼吸
    if (this.timeOfDay !== 'night') {
      this.shaftMat.opacity =
        (this.timeOfDay === 'afternoon' ? 0.046 : 0.038) + Math.sin(elapsed * 0.4) * 0.008;
    }
  }

  dispose() {
    this._envTarget?.dispose();
  }
}
