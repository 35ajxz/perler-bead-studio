// 书桌场景与生活感道具：切割垫、多肉盆栽、陶瓷杯、和纸胶带、铅笔、隔热垫、台灯、串灯、装饰小作品、亚麻小转台
import * as THREE from 'three';
import { LAYOUT, MAT_THICKNESS } from '../config.js';
import {
  createWoodTextures,
  createCuttingMatTexture,
  createLinenTexture,
  createGinghamTexture,
} from './textures.js';
import { SoftParticlePool } from '../objects/particles.js';

export class DeskScene {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.fairyBulbs = [];
    this.lampShadeMat = null;
    this.teaSteam = new SoftParticlePool(24, { color: 0xffffff, size: 1.5, opacity: 0.24 });
    this._steamTimer = 0;

    this._buildDeskAndMat();
    this._buildSiliconePad();
    this._buildMug();
    this._buildSucculent();
    this._buildWashiTapes();
    this._buildPencil();
    this._buildLamp();
    this._buildFairyLights();
    this._buildMiniDecorPiece();
    this._buildTurntable();
    this._buildPhotoBackdrops();

    this.group.add(this.teaSteam.points);
  }

  _buildDeskAndMat() {
    const wood = createWoodTextures();
    this.deskMat = new THREE.MeshStandardMaterial({
      map: wood.map,
      roughnessMap: wood.roughnessMap,
      roughness: 0.72,
      metalness: 0.02,
    });
    const deskGeo = new THREE.BoxGeometry(LAYOUT.desk.w, LAYOUT.desk.thickness, LAYOUT.desk.d);
    this.deskMesh = new THREE.Mesh(deskGeo, this.deskMat);
    this.deskMesh.position.set(0, -LAYOUT.desk.thickness / 2, -4);
    this.deskMesh.receiveShadow = true;
    this.deskMesh.castShadow = false;
    this.group.add(this.deskMesh);

    // 切割垫
    this.matTex = createCuttingMatTexture();
    const matMaterial = new THREE.MeshStandardMaterial({
      map: this.matTex,
      roughness: 0.85,
      metalness: 0.0,
    });
    const matGeo = new THREE.BoxGeometry(LAYOUT.mat.w, MAT_THICKNESS, LAYOUT.mat.d);
    this.matMesh = new THREE.Mesh(matGeo, matMaterial);
    this.matMesh.position.set(0, MAT_THICKNESS / 2, 0);
    this.matMesh.receiveShadow = true;
    this.group.add(this.matMesh);
  }

  /** 硅胶隔热垫（放熨斗） */
  _buildSiliconePad() {
    const padGeo = new THREE.CylinderGeometry(7.2, 7.6, 0.38, 32);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xe6a6b0,
      roughness: 0.82,
      metalness: 0.0,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(LAYOUT.ironPad.x, 0.19, LAYOUT.ironPad.z);
    pad.receiveShadow = true;
    pad.castShadow = true;
    this.group.add(pad);

    // 垫面内圈压纹
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(5.8, 0.12, 8, 36),
      new THREE.MeshStandardMaterial({ color: 0xd9929e, roughness: 0.85 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(LAYOUT.ironPad.x, 0.38, LAYOUT.ironPad.z);
    this.group.add(ring);
  }

  /** 陶瓷茶杯 + 茶面 */
  _buildMug() {
    const g = new THREE.Group();
    g.position.set(LAYOUT.mug.x, 0, LAYOUT.mug.z);
    const ceramicMat = new THREE.MeshStandardMaterial({
      color: 0xf7f1e6,
      roughness: 0.25,
      metalness: 0.02,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.0, 7.2, 28), ceramicMat);
    body.position.y = 3.6;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // 杯口圈
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.22, 12, 28), ceramicMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 7.15;
    g.add(rim);

    // 茶汤
    const tea = new THREE.Mesh(
      new THREE.CircleGeometry(3.15, 28),
      new THREE.MeshStandardMaterial({ color: 0xb06b34, roughness: 0.12, metalness: 0.05 })
    );
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 6.3;
    g.add(tea);

    // 手柄
    const handle = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.38, 10, 22, Math.PI * 1.15), ceramicMat);
    handle.position.set(3.2, 3.7, 0);
    handle.rotation.z = -Math.PI * 0.58;
    handle.castShadow = true;
    g.add(handle);

    // 木杯垫
    const coaster = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.4, 0.32, 28),
      new THREE.MeshStandardMaterial({ color: 0xb88c63, roughness: 0.8 })
    );
    coaster.position.y = 0.16;
    coaster.receiveShadow = true;
    g.add(coaster);

    // 淡粉波点装饰
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(3.31, 3.23, 0.9, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xee8fae, roughness: 0.35 })
    );
    band.position.y = 5.4;
    g.add(band);

    this.group.add(g);
  }

  /** 多肉盆栽 */
  _buildSucculent() {
    const g = new THREE.Group();
    g.position.set(LAYOUT.plant.x, 0, LAYOUT.plant.z);

    const potMat = new THREE.MeshStandardMaterial({ color: 0xd99b7b, roughness: 0.82 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.3, 6.2, 24), potMat);
    pot.position.y = 3.1;
    pot.castShadow = true;
    pot.receiveShadow = true;
    g.add(pot);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(4.75, 4.6, 1.1, 24), potMat);
    rim.position.y = 5.95;
    rim.castShadow = true;
    g.add(rim);

    const soil = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x5c4230, roughness: 0.95 })
    );
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 6.25;
    g.add(soil);

    // 两层多肉叶片（莲座状）
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x78a882, roughness: 0.62 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x94c298, roughness: 0.58 });
    const makeLeafGeo = (len, w) => {
      const geo = new THREE.SphereGeometry(1, 10, 8);
      geo.scale(w, 0.38, len);
      return geo;
    };
    const outerGeo = makeLeafGeo(2.2, 0.92);
    const innerGeo = makeLeafGeo(1.5, 0.72);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const leaf = new THREE.Mesh(outerGeo, leafMat1);
      leaf.position.set(Math.cos(a) * 1.9, 6.9, Math.sin(a) * 1.9);
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = -0.35;
      leaf.castShadow = true;
      g.add(leaf);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const leaf = new THREE.Mesh(innerGeo, leafMat2);
      leaf.position.set(Math.cos(a) * 1.0, 7.6, Math.sin(a) * 1.0);
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = -0.78;
      leaf.castShadow = true;
      g.add(leaf);
    }
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), leafMat2);
    bud.position.y = 8.05;
    g.add(bud);

    this.group.add(g);
  }

  /** 和纸胶带卷（装饰小道具） */
  _buildWashiTapes() {
    const addRoll = (x, y, z, color, rOut = 2.2, h = 1.35) => {
      const g = new THREE.Group();
      g.position.set(x, y + h / 2, z);
      const outer = new THREE.Mesh(
        new THREE.CylinderGeometry(rOut, rOut, h, 24, 1, true),
        new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide })
      );
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(rOut * 0.62, rOut * 0.62, h, 24, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.9, side: THREE.DoubleSide })
      );
      const ringGeo = new THREE.RingGeometry(rOut * 0.62, rOut, 24);
      const top = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
      top.rotation.x = -Math.PI / 2;
      top.position.y = h / 2;
      outer.castShadow = true;
      g.add(outer, core, top);
      this.group.add(g);
    };
    addRoll(-34, 0, 15, 0xf6b8c8, 2.3, 1.4);
    addRoll(-30.2, 0, 18.2, 0xa7e3cf, 1.9, 1.15);
    addRoll(-34, 1.4, 15, 0xf7dc4a, 2.0, 1.2);
  }

  /** 木质铅笔 */
  _buildPencil() {
    const g = new THREE.Group();
    g.position.set(-1, 0.36, -18.5);
    g.rotation.y = 0.24;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 16, 6),
      new THREE.MeshStandardMaterial({ color: 0xf4c95d, roughness: 0.5 })
    );
    shaft.rotation.z = Math.PI / 2;
    shaft.castShadow = true;
    g.add(shaft);

    const wood = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 1.4, 6),
      new THREE.MeshStandardMaterial({ color: 0xe8c49b, roughness: 0.8 })
    );
    wood.rotation.z = -Math.PI / 2;
    wood.position.x = 8.7;
    g.add(wood);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.45, 6),
      new THREE.MeshStandardMaterial({ color: 0x3a3532, roughness: 0.6 })
    );
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 9.35;
    g.add(tip);

    const ferrule = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.37, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0xd9b36b, roughness: 0.35, metalness: 0.7 })
    );
    ferrule.rotation.z = Math.PI / 2;
    ferrule.position.x = -8.2;
    g.add(ferrule);

    const eraser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf2a7b8, roughness: 0.85 })
    );
    eraser.rotation.z = Math.PI / 2;
    eraser.position.x = -8.95;
    g.add(eraser);

    this.group.add(g);
  }

  /** 暖色复古台灯 */
  _buildLamp() {
    const g = new THREE.Group();
    g.position.set(LAYOUT.lamp.x, 0, LAYOUT.lamp.z);
    g.rotation.y = 0.55;

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xe8e0d2,
      roughness: 0.35,
      metalness: 0.4,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd6b06b,
      roughness: 0.32,
      metalness: 0.75,
    });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 1.1, 28), metalMat);
    base.position.y = 0.55;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 16, 12), brassMat);
    arm1.position.set(-1, 8.2, 0);
    arm1.rotation.z = 0.18;
    arm1.castShadow = true;
    g.add(arm1);

    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 13, 12), brassMat);
    arm2.position.set(4.5, 18.2, 0);
    arm2.rotation.z = -1.1;
    arm2.castShadow = true;
    g.add(arm2);

    this.lampShadeMat = new THREE.MeshStandardMaterial({
      color: 0xf4e3cf,
      emissive: new THREE.Color(0xffc97a),
      emissiveIntensity: 0.08,
      roughness: 0.48,
      side: THREE.DoubleSide,
    });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(4.8, 5.2, 28, 1, true), this.lampShadeMat);
    shade.position.set(10.5, 19.6, 0);
    shade.rotation.z = -0.45;
    shade.castShadow = true;
    g.add(shade);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff0cc })
    );
    bulb.position.set(10.2, 18.0, 0);
    this.lampBulb = bulb;
    g.add(bulb);

    this.group.add(g);
  }

  /** 背景串灯（夜晚闪烁配合 Bloom） */
  _buildFairyLights() {
    const wirePts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const x = -50 + t * 100;
      const y = 32 - Math.sin(t * Math.PI) * 5.2;
      const z = -46;
      wirePts.push(new THREE.Vector3(x, y, z));
    }
    const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePts);
    const wire = new THREE.Line(
      wireGeo,
      new THREE.LineBasicMaterial({ color: 0x4b423c, transparent: true, opacity: 0.65 })
    );
    this.group.add(wire);

    const bulbGeo = new THREE.SphereGeometry(0.68, 10, 8);
    for (let i = 1; i < 19; i += 2) {
      const p = wirePts[i];
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfff4d6,
        emissive: new THREE.Color(0xffcc77),
        emissiveIntensity: 0.25,
        roughness: 0.2,
      });
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(p.x, p.y - 0.85, p.z);
      this.group.add(bulb);
      this.fairyBulbs.push({ mat, phase: Math.random() * Math.PI * 2 });
    }
  }

  /** 桌面角落的装饰小拼豆成品（小爱心） */
  _buildMiniDecorPiece() {
    const g = new THREE.Group();
    g.position.set(35, 0.22, 12);
    g.rotation.y = -0.35;
    const heart = [
      '.rr.rr.',
      'rrrrrrr',
      'rrrrrrr',
      '.rrrrr.',
      '..rrr..',
      '...r...',
    ];
    const geo = new THREE.CylinderGeometry(0.24, 0.24, 0.42, 10);
    const pink = new THREE.MeshStandardMaterial({ color: 0xee8fae, roughness: 0.35 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf7f7f2, roughness: 0.35 });
    for (let r = 0; r < heart.length; r++) {
      for (let c = 0; c < heart[r].length; c++) {
        if (heart[r][c] === '.') continue;
        const m = new THREE.Mesh(geo, r === 1 && c === 2 ? white : pink);
        m.position.set((c - 3) * 0.52, 0, (r - 2.5) * 0.52);
        m.castShadow = true;
        g.add(m);
      }
    }
    this.group.add(g);
  }

  /** 完成展示的亚麻布小转台（默认隐藏） */
  _buildTurntable() {
    this.turntableGroup = new THREE.Group();
    this.turntableGroup.position.set(LAYOUT.turntable.x, 0, LAYOUT.turntable.z);
    this.turntableGroup.visible = false;

    const linenTex = createLinenTexture();
    const baseWood = new THREE.Mesh(
      new THREE.CylinderGeometry(11.6, 12.2, 1.1, 48),
      new THREE.MeshStandardMaterial({ color: 0xcfa982, roughness: 0.62 })
    );
    baseWood.position.y = 0.55;
    baseWood.castShadow = true;
    baseWood.receiveShadow = true;
    this.turntableGroup.add(baseWood);

    const clothTop = new THREE.Mesh(
      new THREE.CylinderGeometry(10.8, 11.1, 0.28, 48),
      new THREE.MeshStandardMaterial({ map: linenTex, roughness: 0.92 })
    );
    clothTop.position.y = 1.24;
    clothTop.receiveShadow = true;
    this.turntableGroup.add(clothTop);

    this.group.add(this.turntableGroup);
  }

  /** 拍照模式可选背景平面（纯色奶油 / 野餐格子布） */
  _buildPhotoBackdrops() {
    this.creamBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 120),
      new THREE.MeshStandardMaterial({ color: 0xfaf2e4, roughness: 0.92 })
    );
    this.creamBackdrop.rotation.x = -Math.PI / 2;
    this.creamBackdrop.position.y = 0.16;
    this.creamBackdrop.receiveShadow = true;
    this.creamBackdrop.visible = false;
    this.group.add(this.creamBackdrop);

    this.ginghamBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 120),
      new THREE.MeshStandardMaterial({ map: createGinghamTexture(), roughness: 0.94 })
    );
    this.ginghamBackdrop.rotation.x = -Math.PI / 2;
    this.ginghamBackdrop.position.y = 0.16;
    this.ginghamBackdrop.receiveShadow = true;
    this.ginghamBackdrop.visible = false;
    this.group.add(this.ginghamBackdrop);
  }

  setPhotoBackdrop(mode) {
    this.creamBackdrop.visible = mode === 'cream';
    this.ginghamBackdrop.visible = mode === 'gingham';
    this.matMesh.visible = mode === 'desk';
  }

  setNightMode(isNight) {
    if (this.lampShadeMat) {
      this.lampShadeMat.emissiveIntensity = isNight ? 1.5 : 0.08;
    }
    this.lampBulb.visible = isNight;
  }

  update(dt, elapsed, isNight = false) {
    // 茶杯轻轻冒热气
    this._steamTimer += dt;
    if (this._steamTimer > 0.28) {
      this._steamTimer = 0;
      this.teaSteam.spawn(
        LAYOUT.mug.x + (Math.random() - 0.5) * 2.2,
        6.8,
        LAYOUT.mug.z + (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.5) * 0.4,
        1.1 + Math.random() * 0.5,
        (Math.random() - 0.5) * 0.3,
        2.1
      );
    }
    this.teaSteam.update(dt, 0.25);

    // 夜晚串灯微闪
    for (const b of this.fairyBulbs) {
      const base = isNight ? 1.85 : 0.18;
      const flicker = isNight ? Math.sin(elapsed * 2.4 + b.phase) * 0.45 : 0;
      b.mat.emissiveIntensity = Math.max(0.05, base + flicker);
    }
  }
}
