import * as THREE from '../vendor/three.module.js';

const GRAVITY = 20;
const JUMP_SPEED = 7.0;
const MOVE_SPEED = 5.0;
const STEP_HEIGHT = 0.36; // 밟고 올라갈 수 있는 최대 높이
const RADIUS = 0.35;
const HEIGHT = 1.7;
const EYE = 1.6;
const PITCH_LIMIT = 1.45;

export class Player {
  constructor(camera, colliders, spawn) {
    this.camera = camera;
    this.colliders = colliders;
    this.pos = new THREE.Vector3(spawn.x, spawn.y, spawn.z);
    this.vel = new THREE.Vector3();
    this.yaw = spawn.yaw || 0;
    this.pitch = 0;
    this.onGround = true;
    this.lookSensitivity = 0.0022; // 라디안 / 픽셀
    this.eyeY = spawn.y + EYE;
    this.camera.rotation.order = 'YXZ';
    this._syncCamera(1);
  }

  // 이동 입력(moveX: 오른쪽, moveY: 앞), 시점 입력(픽셀 단위)
  update(dt, moveX, moveY, lookX, lookY, jump) {
    this.yaw -= lookX * this.lookSensitivity;
    this.pitch -= lookY * this.lookSensitivity;
    if (this.pitch > PITCH_LIMIT) this.pitch = PITCH_LIMIT;
    if (this.pitch < -PITCH_LIMIT) this.pitch = -PITCH_LIMIT;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // 앞 = (-sin, -cos), 오른쪽 = (cos, -sin)
    let wishX = cos * moveX - sin * moveY;
    let wishZ = -sin * moveX - cos * moveY;
    const wl = Math.hypot(wishX, wishZ);
    if (wl > 1) {
      wishX /= wl;
      wishZ /= wl;
    }

    const accel = this.onGround ? 14 : 6;
    const k = 1 - Math.exp(-accel * dt);
    this.vel.x += (wishX * MOVE_SPEED - this.vel.x) * k;
    this.vel.z += (wishZ * MOVE_SPEED - this.vel.z) * k;

    if (jump && this.onGround) {
      this.vel.y = JUMP_SPEED;
      this.onGround = false;
    }

    // 수평 이동: 축을 나눠서 충돌을 풀고, 낮은 단은 올라간다
    this._moveAxis('x', this.vel.x * dt);
    this._moveAxis('z', this.vel.z * dt);

    // 수직 이동
    const y0 = this.pos.y;
    let y1 = y0 + this.vel.y * dt;
    if (this.vel.y <= 0) {
      let ground = 0;
      for (const c of this.colliders) {
        if (
          this.pos.x + RADIUS > c.minX && this.pos.x - RADIUS < c.maxX &&
          this.pos.z + RADIUS > c.minZ && this.pos.z - RADIUS < c.maxZ &&
          c.maxY <= y0 + 0.001 && c.maxY > ground
        ) {
          ground = c.maxY;
        }
      }
      if (y1 <= ground) {
        y1 = ground;
        this.vel.y = 0;
        this.onGround = true;
      } else {
        this.onGround = false;
      }
    } else {
      if (this._blocked(this.pos.x, y1, this.pos.z)) {
        y1 = y0;
        this.vel.y = 0;
      }
      this.onGround = false;
    }
    this.pos.y = y1;

    if (!this.onGround) this.vel.y -= GRAVITY * dt;

    if (this.pos.y < 0) {
      this.pos.y = 0;
      this.vel.y = 0;
      this.onGround = true;
    }

    this._syncCamera(dt);
  }

  _overlaps(x, y, z, c) {
    return (
      x + RADIUS > c.minX && x - RADIUS < c.maxX &&
      z + RADIUS > c.minZ && z - RADIUS < c.maxZ &&
      y + HEIGHT > c.minY && y < c.maxY
    );
  }

  _blocked(x, y, z) {
    for (const c of this.colliders) {
      if (this._overlaps(x, y, z, c)) return true;
    }
    return false;
  }

  _moveAxis(axis, delta) {
    if (delta === 0) return;
    const nx = axis === 'x' ? this.pos.x + delta : this.pos.x;
    const nz = axis === 'z' ? this.pos.z + delta : this.pos.z;
    const y = this.pos.y;

    let blocked = false;
    let stepTop = -Infinity;
    for (const c of this.colliders) {
      if (!this._overlaps(nx, y, nz, c)) continue;
      blocked = true;
      if (c.maxY > y && c.maxY <= y + STEP_HEIGHT + 0.002 && c.maxY > stepTop) {
        stepTop = c.maxY;
      }
    }

    if (!blocked) {
      this.pos.x = nx;
      this.pos.z = nz;
      return;
    }

    // 낮은 턱이면 그 위로 올라간다
    if (stepTop > -Infinity && !this._blocked(nx, stepTop, nz)) {
      this.pos.x = nx;
      this.pos.z = nz;
      this.pos.y = stepTop;
      return;
    }

    if (axis === 'x') this.vel.x = 0;
    else this.vel.z = 0;
  }

  _syncCamera(dt) {
    const targetEye = this.pos.y + EYE;
    const k = dt >= 1 ? 1 : 1 - Math.exp(-26 * dt);
    this.eyeY += (targetEye - this.eyeY) * k;
    this.camera.position.set(this.pos.x, this.eyeY, this.pos.z);
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }
}
