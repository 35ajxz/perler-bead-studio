// 相机控制器：OrbitControls + 平滑预设过渡 + 呼吸微晃 + 轻震动
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA_PRESETS } from '../config.js';
import { Ease, tweens } from './tween.js';

export class CameraSystem {
  constructor(domElement) {
    this.camera = new THREE.PerspectiveCamera(
      35,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.5,
      260
    );
    this.camera.position.set(...CAMERA_PRESETS.title.pos);

    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(...CAMERA_PRESETS.title.target);
    this.controls.minDistance = 8;
    this.controls.maxDistance = 82;
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    // 左键留给游戏操作，右键旋转，中键平移
    this.controls.mouseButtons = {
      LEFT: null,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.controls.touches = {
      ONE: null,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    this.controls.update();

    this.breatheEnabled = true;
    this.orbitMode = false;
    this.orbitAngle = 0;
    this._baseOffset = new THREE.Vector3();
    this._shakePower = 0;
    this._shakeOffset = new THREE.Vector3();
    this._breatheOffset = new THREE.Vector3();
    this._lastBreathe = new THREE.Vector3();
    this._lastShake = new THREE.Vector3();
  }

  /** 设置左键是否用于旋转镜头（标题/完成/拍照阶段可开启） */
  setLeftOrbit(enabled) {
    this.controls.mouseButtons.LEFT = enabled ? THREE.MOUSE.ROTATE : null;
    this.controls.touches.ONE = enabled ? THREE.TOUCH.ROTATE : null;
  }

  setOrbitAuto(enabled) {
    this.orbitMode = enabled;
  }

  setEnabled(enabled) {
    this.controls.enabled = enabled;
  }

  shake(power = 0.45) {
    this._shakePower = Math.max(this._shakePower, power);
  }

  /** 平滑移动到预设名或 {pos, target, fov} */
  tweenTo(presetOrObj, duration = 1.0, ease = Ease.easeInOutCubic) {
    const preset =
      typeof presetOrObj === 'string'
        ? CAMERA_PRESETS[presetOrObj] || CAMERA_PRESETS.board
        : presetOrObj;

    tweens.cancelTag('cameraMove');

    // 先移除上一帧的微偏移，避免目标漂移
    this.camera.position.sub(this._lastBreathe).sub(this._lastShake);
    this._lastBreathe.set(0, 0, 0);
    this._lastShake.set(0, 0, 0);

    const startPos = this.camera.position.clone();
    const startTarget = this.controls.target.clone();
    const startFov = this.camera.fov;
    const endPos = new THREE.Vector3(...preset.pos);
    const endTarget = new THREE.Vector3(...preset.target);
    const endFov = preset.fov ?? startFov;

    if (duration <= 0.01) {
      this.camera.position.copy(endPos);
      this.controls.target.copy(endTarget);
      this.camera.fov = endFov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      return Promise.resolve(true);
    }

    return tweens.add({
      duration,
      ease,
      tag: 'cameraMove',
      onUpdate: (p) => {
        this.camera.position.lerpVectors(startPos, endPos, p);
        this.controls.target.lerpVectors(startTarget, endTarget, p);
        this.camera.fov = startFov + (endFov - startFov) * p;
        this.camera.updateProjectionMatrix();
      },
    }).promise;
  }

  update(dt, elapsed) {
    // 撤销上一帧微偏移，保持 OrbitControls 状态干净
    this.camera.position.sub(this._lastBreathe).sub(this._lastShake);
    this._lastBreathe.set(0, 0, 0);
    this._lastShake.set(0, 0, 0);

    if (this.orbitMode) {
      this.orbitAngle += dt * 0.09;
      const r = 52;
      const h = 33 + Math.sin(elapsed * 0.35) * 2.5;
      this.camera.position.set(
        Math.sin(this.orbitAngle + 0.72) * r,
        h,
        Math.cos(this.orbitAngle + 0.72) * r
      );
      this.controls.target.set(-2, 1.2, -3);
    }

    this.controls.update();

    // 柔和呼吸感微晃
    if (this.breatheEnabled && !this.orbitMode) {
      this._breatheOffset.set(
        Math.sin(elapsed * 0.55) * 0.055,
        Math.sin(elapsed * 0.8 + 1.1) * 0.04,
        Math.cos(elapsed * 0.43) * 0.035
      );
      this.camera.position.add(this._breatheOffset);
      this._lastBreathe.copy(this._breatheOffset);
    }

    // 震动衰减（如重书压下）
    if (this._shakePower > 0.004) {
      this._shakeOffset.set(
        (Math.random() - 0.5) * this._shakePower,
        (Math.random() - 0.5) * this._shakePower * 0.8,
        (Math.random() - 0.5) * this._shakePower * 0.5
      );
      this.camera.position.add(this._shakeOffset);
      this._lastShake.copy(this._shakeOffset);
      this._shakePower *= Math.pow(0.015, dt);
    } else {
      this._shakePower = 0;
    }
  }

  getFocusDistance() {
    return this.camera.position.distanceTo(this.controls.target);
  }
}
