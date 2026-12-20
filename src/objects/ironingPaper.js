// 烫纸（硫酸纸，64×64 分段平面）：飘落波动、卷曲着色器、透明度随熔度变化、焦痕、热感视图
import * as THREE from 'three';
import { BOARD_SIZE, BOARD_TOTAL, HEAT_CONFIG, LAYOUT } from '../config.js';
import { createPaperFiberTexture } from '../scene/textures.js';
import { Ease, tweens } from '../core/tween.js';

const PAPER_W = 19.2;
const PAPER_H = 19.2;

export class IroningPaper {
  constructor(scene) {
    this.scene = scene;
    this.geo = new THREE.PlaneGeometry(PAPER_W, PAPER_H, 64, 64);
    this.geo.rotateX(-Math.PI / 2);

    // 29×29 动态数据纹理：contact(melt)、heat(归一化温度)、scorch(焦痕)
    const size = BOARD_SIZE;
    this.contactData = new Uint8Array(size * size * 4);
    this.heatData = new Uint8Array(size * size * 4);
    this.scorchData = new Uint8Array(size * size * 4);

    const makeDataTex = (arr) => {
      const tex = new THREE.DataTexture(arr, size, size, THREE.RGBAFormat);
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      return tex;
    };
    this.contactTex = makeDataTex(this.contactData);
    this.heatTex = makeDataTex(this.heatData);
    this.scorchTex = makeDataTex(this.scorchData);

    this.uniforms = {
      uCurlDir: { value: new THREE.Vector2(1, 1).normalize() },
      uCurlStart: { value: 999.0 },
      uCurlK: { value: 0.0 },
      uDrop: { value: 0.0 },
      uTime: { value: 0.0 },
      uHeatView: { value: 0.0 },
      uBoardSpan: { value: BOARD_TOTAL / PAPER_W },
      uContactMap: { value: this.contactTex },
      uHeatMap: { value: this.heatTex },
      uScorchMap: { value: this.scorchTex },
    };

    const fiberTex = createPaperFiberTexture();
    this.mat = new THREE.MeshStandardMaterial({
      color: 0xf2ebdf,
      map: fiberTex,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.15,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.mat.customProgramCacheKey = () => 'perler-ironing-paper-v1';
    this.mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);

      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform vec2 uCurlDir;
        uniform float uCurlStart;
        uniform float uCurlK;
        uniform float uDrop;
        uniform float uTime;
        varying vec2 vPaperUv;
        `
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vPaperUv = uv;
        // 飘落波动
        if (uDrop > 0.001) {
          float wave = sin(transformed.x * 0.48 + uTime * 7.0) * cos(transformed.z * 0.42 - uTime * 5.2);
          transformed.y += wave * uDrop * 0.65;
        }
        // 对角卷曲（撕纸 / 掀角查看）
        if (abs(uCurlK) > 0.0005) {
          vec2 dir = normalize(uCurlDir);
          float u = dot(transformed.xz, dir) - uCurlStart;
          if (u > 0.0) {
            float theta = min(u * uCurlK, 5.2);
            float along = uCurlStart + sin(theta) / uCurlK;
            float perp = dot(transformed.xz, dir);
            transformed.xz += dir * (along - perp);
            transformed.y += (1.0 - cos(theta)) / uCurlK;
          }
        }
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform sampler2D uContactMap;
        uniform sampler2D uHeatMap;
        uniform sampler2D uScorchMap;
        uniform float uHeatView;
        uniform float uBoardSpan;
        varying vec2 vPaperUv;

        vec3 heatRamp(float t) {
          vec3 cold = vec3(0.25, 0.52, 0.92);
          vec3 warm = vec3(0.98, 0.85, 0.30);
          vec3 hot = vec3(0.94, 0.32, 0.24);
          return t < 0.5 ? mix(cold, warm, t * 2.0) : mix(warm, hot, (t - 0.5) * 2.0);
        }
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        vec2 bUv = (vPaperUv - 0.5) / uBoardSpan + 0.5;
        float inside = step(0.0, bUv.x) * step(bUv.x, 1.0) * step(0.0, bUv.y) * step(bUv.y, 1.0);
        float contact = texture2D(uContactMap, clamp(bUv, 0.0, 1.0)).r * inside;
        float heat = texture2D(uHeatMap, clamp(bUv, 0.0, 1.0)).r * inside;
        float scorch = texture2D(uScorchMap, clamp(bUv, 0.0, 1.0)).r * inside;

        // 焦黄烫痕
        vec3 scorchColor = vec3(0.68, 0.44, 0.20);
        diffuseColor.rgb = mix(diffuseColor.rgb, scorchColor, scorch * 0.72);

        // 热感视图
        if (uHeatView > 0.01 && inside > 0.5) {
          diffuseColor.rgb = mix(diffuseColor.rgb, heatRamp(heat), uHeatView * 0.58);
        }

        // 透过烫纸看到下方熔化贴合（熔化越大纸越透明贴合）
        diffuseColor.a = mix(0.56, 0.24, smoothstep(0.14, 0.92, contact));
        diffuseColor.a = max(diffuseColor.a, scorch * 0.78);
        if (uHeatView > 0.01 && inside > 0.5) {
          diffuseColor.a = max(diffuseColor.a, 0.62);
        }
        `
      );
    };
    this.mat.needsUpdate = true;

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.position.set(LAYOUT.paperRest.x, LAYOUT.paperRest.y, LAYOUT.paperRest.z);
    this.mesh.renderOrder = 18;
    scene.add(this.mesh);

    // 撕纸时右下角的小折角提示把手
    this.cornerHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.2, 20),
      new THREE.MeshBasicMaterial({
        color: 0xee8fae,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    this.cornerHandle.position.set(PAPER_W / 2 - 1.2, 0.15, PAPER_H / 2 - 1.2);
    this.cornerHandle.visible = false;
    this.cornerHandle.renderOrder = 22;
    this.mesh.add(this.cornerHandle);

    this.restPos = new THREE.Vector3(LAYOUT.paperRest.x, LAYOUT.paperRest.y, LAYOUT.paperRest.z);
    this.coverY = 1.02;
    this.onBoard = false;
    this.curlAmount = 0;
  }

  /** 将热模拟数据同步到三张 DataTexture */
  syncMaps(state, side = 'front') {
    const meltArr = side === 'back' ? state.meltB : state.meltT;
    const size = BOARD_SIZE;
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        // PlaneGeometry UV 的 v 方向与 Z 相反
        const srcIdx = z * size + x;
        const dstIdx = ((size - 1 - z) * size + x) * 4;
        const c = Math.max(0, Math.min(255, Math.round(meltArr[srcIdx] * 255)));
        const h = Math.max(
          0,
          Math.min(255, Math.round(((state.temp[srcIdx] - HEAT_CONFIG.ambientTemp) / 185) * 255))
        );
        const s = Math.max(0, Math.min(255, Math.round(state.scorch[srcIdx] * 255)));

        this.contactData[dstIdx] = c;
        this.contactData[dstIdx + 3] = 255;
        this.heatData[dstIdx] = h;
        this.heatData[dstIdx + 3] = 255;
        this.scorchData[dstIdx] = s;
        this.scorchData[dstIdx + 3] = 255;
      }
    }
    this.contactTex.needsUpdate = true;
    this.heatTex.needsUpdate = true;
    this.scorchTex.needsUpdate = true;
  }

  setHeatView(enabled) {
    this.uniforms.uHeatView.value = enabled ? 1.0 : 0.0;
  }

  /** 设置卷曲进度 p ∈ [0, 1]（0=平铺，1=完全卷起掀开） */
  setCurl(p, corner = 'br') {
    this.curlAmount = Math.max(0, Math.min(1, p));
    if (corner === 'br') this.uniforms.uCurlDir.value.set(1, 1).normalize();
    else if (corner === 'tr') this.uniforms.uCurlDir.value.set(1, -1).normalize();
    if (this.curlAmount <= 0.002) {
      this.uniforms.uCurlStart.value = 999.0;
      this.uniforms.uCurlK.value = 0.0;
      return;
    }
    const maxR = PAPER_W * 0.72;
    this.uniforms.uCurlStart.value = maxR - this.curlAmount * (maxR * 2.05);
    this.uniforms.uCurlK.value = 0.28 + this.curlAmount * 0.14;
  }

  /** 飘落贴合动画 */
  animateDropOntoBoard(targetY = 1.02) {
    this.coverY = targetY;
    this.onBoard = true;
    this.setCurl(0);
    this.mesh.visible = true;
    const startY = this.mesh.position.y;
    const startX = this.mesh.position.x;
    const startZ = this.mesh.position.z;
    return tweens.add({
      duration: 0.9,
      ease: Ease.easeOutCubic,
      onUpdate: (p) => {
        this.mesh.position.x = startX + (0 - startX) * p;
        this.mesh.position.z = startZ + (0 - startZ) * p;
        this.mesh.position.y = startY + (targetY - startY) * p;
        this.uniforms.uDrop.value = (1 - p) * 1.1;
      },
      onComplete: () => {
        this.mesh.position.set(0, targetY, 0);
        this.uniforms.uDrop.value = 0;
      },
    }).promise;
  }

  /** 飘落回桌边待用位置 */
  animateFlyAway() {
    this.onBoard = false;
    this.cornerHandle.visible = false;
    const startPos = this.mesh.position.clone();
    return tweens.add({
      duration: 0.75,
      ease: Ease.easeInOutCubic,
      onUpdate: (p) => {
        this.mesh.position.x = startPos.x + (-18 - startPos.x) * p;
        this.mesh.position.z = startPos.z + (12 - startPos.z) * p;
        this.mesh.position.y = startPos.y + Math.sin(p * Math.PI) * 6 + (this.restPos.y - startPos.y) * p;
        this.uniforms.uDrop.value = Math.sin(p * Math.PI) * 0.9;
      },
      onComplete: () => {
        this.mesh.position.copy(this.restPos);
        this.uniforms.uDrop.value = 0;
        this.setCurl(0);
      },
    }).promise;
  }

  resetToRest() {
    this.onBoard = false;
    this.cornerHandle.visible = false;
    this.mesh.visible = true;
    this.mesh.position.copy(this.restPos);
    this.mesh.rotation.set(0, 0.14, 0);
    this.setCurl(0);
    this.uniforms.uDrop.value = 0;
    this.uniforms.uHeatView.value = 0;
    this.scorchData.fill(0);
    this.scorchTex.needsUpdate = true;
  }

  update(dt, elapsed) {
    this.uniforms.uTime.value = elapsed;
    if (this.cornerHandle.visible) {
      const s = 1 + Math.sin(elapsed * 5.0) * 0.12;
      this.cornerHandle.scale.set(s, 1, s);
    }
  }
}
