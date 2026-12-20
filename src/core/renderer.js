// WebGLRenderer 与后处理管线（EffectComposer）
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { QUALITY_PRESETS } from '../config.js';

// 轻柔暗角 + 极细微胶片颗粒 Shader
const VignetteGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.28 },
    uGrain: { value: 0.018 },
    uWarmth: { value: 0.02 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uWarmth;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      vec2 centered = vUv - 0.5;
      float dist = length(centered * vec2(1.0, 1.08));
      float vig = smoothstep(0.42, 0.96, dist) * uVignette;
      col.rgb *= (1.0 - vig);

      // 柔和暖色倾向
      col.r += uWarmth * 0.6;
      col.g += uWarmth * 0.25;
      col.b -= uWarmth * 0.35;

      // 胶片颗粒
      float n = hash12(vUv * 900.0 + fract(uTime * 13.7) * 100.0) - 0.5;
      col.rgb += n * uGrain;

      gl_FragColor = col;
    }
  `,
};

export class RendererSystem {
  constructor(canvas, scene, camera, quality = 'high') {
    this.canvas = canvas;
    this.scene = scene;
    this.camera = camera;
    this.quality = quality;

    const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.high;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 后处理管线
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
    this.composer.setSize(window.innerWidth, window.innerHeight);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    // 景深通道（默认关闭，拍照模式开启）
    this.bokehPass = new BokehPass(scene, camera, {
      focus: 24.0,
      aperture: 0.00018,
      maxblur: 0.006,
    });
    this.bokehPass.enabled = false;
    this.composer.addPass(this.bokehPass);

    // 轻柔泛光（提高阈值避免浅色桌面泛白）
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.16,
      0.5,
      0.92
    );
    this.bloomPass.enabled = preset.bloom;
    this.composer.addPass(this.bloomPass);

    // 暗角 + 胶片颗粒
    this.vignettePass = new ShaderPass(VignetteGrainShader);
    this.composer.addPass(this.vignettePass);

    // 输出色彩空间转换
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const preset = QUALITY_PRESETS[this.quality] || QUALITY_PRESETS.high;
    const pr = Math.min(window.devicePixelRatio || 1, preset.pixelRatio);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  setQuality(quality, sunLight = null) {
    this.quality = quality;
    const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.high;
    this.bloomPass.enabled = preset.bloom;
    this.resize();
    if (sunLight && sunLight.shadow) {
      sunLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
      sunLight.shadow.needsUpdate = true;
    }
  }

  setBokeh(enabled, focus = 24, aperture = 0.00022, maxblur = 0.0065) {
    this.bokehPass.enabled = enabled;
    if (this.bokehPass.uniforms) {
      this.bokehPass.uniforms.focus.value = focus;
      this.bokehPass.uniforms.aperture.value = aperture;
      this.bokehPass.uniforms.maxblur.value = maxblur;
    }
  }

  setBloomStrength(strength) {
    this.bloomPass.strength = strength;
  }

  render(elapsed = 0) {
    this.vignettePass.uniforms.uTime.value = elapsed;
    this.composer.render();
  }

  /** 在当前帧立即渲染并截取 PNG Blob（无需 preserveDrawingBuffer） */
  captureBlob(type = 'image/png', quality = 0.92) {
    this.composer.render();
    return new Promise((resolve) => {
      this.canvas.toBlob((blob) => resolve(blob), type, quality);
    });
  }

  captureDataURL(type = 'image/jpeg', quality = 0.82, maxSize = 0) {
    this.composer.render();
    if (!maxSize) return this.canvas.toDataURL(type, quality);
    const srcW = this.canvas.width;
    const srcH = this.canvas.height;
    const scale = maxSize / Math.max(srcW, srcH);
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    ctx.drawImage(this.canvas, 0, 0, w, h);
    return off.toDataURL(type, quality);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.composer.dispose();
    this.renderer.dispose();
  }
}
