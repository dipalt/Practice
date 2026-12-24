import * as THREE from '../vendor/three.module.js';
import { buildMap } from './map.js';
import { Player } from './player.js';
import { createWeapon } from './weapon.js';
import { createInput } from './controls.js';
import { createHud } from './hud.js';

const canvas = document.getElementById('game');
const touchMode = document.body.classList.contains('touch');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = makeSkyTexture();
scene.fog = new THREE.Fog('#c3d4e4', 36, 105);

const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 220);
camera.rotation.order = 'YXZ';
scene.add(camera);

// --- 조명 ---
const hemi = new THREE.HemisphereLight('#e6f1ff', '#4a4438', 1.1);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#fff0d2', 2.4);
sun.position.set(24, 34, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 110;
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.06;
scene.add(sun);
scene.add(sun.target);

// --- 맵, 플레이어, 무기, HUD ---
const map = buildMap(scene, renderer.capabilities.getMaxAnisotropy());

const player = new Player(camera, map.colliders, map.spawn);
player.lookSensitivity = touchMode ? 0.0034 : 0.0022;

const hud = createHud();

const weapon = createWeapon({
  camera,
  targets: map.targets,
  blockers: map.solids,
  onAmmo: (ammo, mag) => hud.setAmmo(ammo, mag),
  onReload: (on) => hud.setReloading(on),
  onHit: () => hud.addHit(),
});

// --- 게임 상태 ---
let state = 'menu'; // 'menu' | 'playing' | 'paused'
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');

const input = createInput({
  canvas,
  onLockChange: (locked) => {
    if (!locked && state === 'playing') pauseGame();
  },
});

function startGame() {
  if (state === 'playing') return;
  state = 'playing';
  overlay.classList.add('hidden');
  startBtn.blur();
  input.clear();
  lastTime = performance.now();
  if (!touchMode) input.lockPointer();
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  input.clear();
  startBtn.textContent = '계속';
  overlay.classList.remove('hidden');
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

startBtn.addEventListener('click', () => {
  if (state === 'menu' || state === 'paused') startGame();
});

pauseBtn.addEventListener('click', () => pauseGame());

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame();
});

// --- 화면 크기 ---
let dirty = true;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  dirty = true;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();

// 장면이 정적이라 그림자 지도를 한 번만 만든다.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => {
  renderer.shadowMap.needsUpdate = true;
  dirty = true;
});

// --- 메인 루프 ---
let lastTime = performance.now();
const move = { x: 0, y: 0 };
const look = { x: 0, y: 0 };

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (state === 'playing') {
    input.getMove(move);
    input.consumeLook(look);
    const jump = input.consumeJump();
    const reload = input.consumeReload();

    player.update(dt, move.x, move.y, look.x, look.y, jump);
    if (reload) weapon.reload();
    weapon.update(dt, input.state.firing);
    map.update(dt);
  } else {
    input.consumeLook(look);
    input.consumeJump();
    input.consumeReload();
  }

  // 멈춰 있거나 메뉴일 때는 다시 그리지 않는다.
  if (state === 'playing' || dirty) {
    renderer.render(scene, camera);
    dirty = false;
  }
}
requestAnimationFrame(frame);

function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3d78b8');
  grad.addColorStop(0.52, '#8fb8de');
  grad.addColorStop(1, '#dbe7f1');
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
