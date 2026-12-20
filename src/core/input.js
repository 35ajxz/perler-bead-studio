// 指针输入抽象：区分点击与拖拽（5px 阈值）、Raycaster 工具与平面求交
import * as THREE from 'three';

const CLICK_THRESHOLD = 5;

export class InputManager {
  constructor(domElement, camera) {
    this.dom = domElement;
    this.camera = camera;
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2(0, 0);
    this.client = { x: 0, y: 0 };
    this.velocity = { x: 0, y: 0 };
    this.isDown = false;
    this.downButton = -1;
    this.downPos = { x: 0, y: 0 };
    this.dragging = false;
    this.lastMoveTime = performance.now();
    this.pointerInside = false;

    this._listeners = new Set();
    this._tmpPlane = new THREE.Plane();
    this._tmpHit = new THREE.Vector3();

    this._onDown = this._handleDown.bind(this);
    this._onMove = this._handleMove.bind(this);
    this._onUp = this._handleUp.bind(this);
    this._onLeave = () => {
      this.pointerInside = false;
    };
    this._onContext = (e) => e.preventDefault();

    this.dom.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointermove', this._onMove);
    window.addEventListener('pointerup', this._onUp);
    this.dom.addEventListener('pointerleave', this._onLeave);
    this.dom.addEventListener('contextmenu', this._onContext);
  }

  /** 注册处理器：{ onDown?, onMove?, onDrag?, onUp?, onClick?, onWheel? } */
  subscribe(handler) {
    this._listeners.add(handler);
    return () => this._listeners.delete(handler);
  }

  _updateCoords(e) {
    const rect = this.dom.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    const now = performance.now();
    const dt = Math.max(1, now - this.lastMoveTime) / 1000;
    this.velocity.x = (e.clientX - this.client.x) / dt;
    this.velocity.y = (e.clientY - this.client.y) / dt;
    this.lastMoveTime = now;
    this.client.x = e.clientX;
    this.client.y = e.clientY;
    this.ndc.set(nx, ny);
    this.pointerInside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
  }

  _makeInfo(e) {
    return {
      event: e,
      button: e.button,
      ndc: this.ndc.clone(),
      x: this.client.x,
      y: this.client.y,
      dx: this.client.x - this.downPos.x,
      dy: this.client.y - this.downPos.y,
      vx: this.velocity.x,
      vy: this.velocity.y,
      isPrimary: e.isPrimary !== false,
      pointerType: e.pointerType || 'mouse',
      isDown: this.isDown,
      dragging: this.dragging,
    };
  }

  _handleDown(e) {
    this._updateCoords(e);
    this.isDown = true;
    this.downButton = e.button;
    this.downPos.x = this.client.x;
    this.downPos.y = this.client.y;
    this.dragging = false;
    const info = this._makeInfo(e);
    for (const h of this._listeners) h.onDown?.(info);
  }

  _handleMove(e) {
    this._updateCoords(e);
    if (this.isDown && !this.dragging) {
      const dist = Math.hypot(this.client.x - this.downPos.x, this.client.y - this.downPos.y);
      if (dist >= CLICK_THRESHOLD) this.dragging = true;
    }
    const info = this._makeInfo(e);
    for (const h of this._listeners) {
      h.onMove?.(info);
      if (this.isDown && this.dragging) h.onDrag?.(info);
    }
  }

  _handleUp(e) {
    this._updateCoords(e);
    const wasDown = this.isDown;
    const wasDrag = this.dragging;
    const downBtn = this.downButton;
    this.isDown = false;
    this.dragging = false;
    this.downButton = -1;
    const info = { ...this._makeInfo(e), button: downBtn, wasDrag };
    for (const h of this._listeners) {
      if (wasDown) h.onUp?.(info);
      if (wasDown && !wasDrag) h.onClick?.(info);
    }
  }

  /** 与水平面 y = planeY 求交 */
  raycastPlaneY(planeY, out = new THREE.Vector3(), ndc = this.ndc) {
    this.raycaster.setFromCamera(ndc, this.camera);
    this._tmpPlane.set(new THREE.Vector3(0, 1, 0), -planeY);
    const hit = this.raycaster.ray.intersectPlane(this._tmpPlane, out);
    return hit ? out : null;
  }

  /** 与指定对象集合求交 */
  raycastObjects(objects, recursive = true, ndc = this.ndc) {
    if (!objects || objects.length === 0) return [];
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.intersectObjects(objects, recursive);
  }

  /** 与垂直平面求交（用于向上拖动脱模等） */
  raycastFacingPlane(point, out = this._tmpHit, ndc = this.ndc) {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
    dir.normalize();
    this._tmpPlane.setFromNormalAndCoplanarPoint(dir.negate(), point);
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.ray.intersectPlane(this._tmpPlane, out) ? out : null;
  }

  dispose() {
    this.dom.removeEventListener('pointerdown', this._onDown);
    window.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    this.dom.removeEventListener('pointerleave', this._onLeave);
    this.dom.removeEventListener('contextmenu', this._onContext);
  }
}
