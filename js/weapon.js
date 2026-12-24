import * as THREE from '../vendor/three.module.js';

const MAG_SIZE = 12;
const FIRE_INTERVAL = 0.16; // 초
const RELOAD_TIME = 1.3;
const TARGET_RESPAWN = 2.6;

// 화면 가운데에서 광선을 쏴 표적을 맞힌다.
export function createWeapon({ camera, targets, blockers, onAmmo, onReload, onHit }) {
  const raycaster = new THREE.Raycaster();
  const center = new THREE.Vector2(0, 0);
  const boards = targets.map((t) => t.board);
  const raycastList = boards.concat(blockers);

  // --- 총 모델 (카메라에 붙인다) ---
  const gun = new THREE.Group();
  const darkMat = new THREE.MeshLambertMaterial({ color: '#252a32' });
  const midMat = new THREE.MeshLambertMaterial({ color: '#3a424e' });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.46), midMat);
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.26), darkMat);
  barrel.position.set(0, 0.03, -0.34);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.16, 0.09), darkMat);
  grip.position.set(0, -0.12, 0.12);
  grip.rotation.x = 0.25;
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, 0.12), darkMat);
  sight.position.set(0, 0.085, 0.02);
  const flash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.07, 0),
    new THREE.MeshBasicMaterial({ color: '#ffd27a' }),
  );
  flash.position.set(0, 0.03, -0.52);
  flash.visible = false;

  gun.add(body, barrel, grip, sight, flash);
  const GUN_X = 0.29;
  const GUN_Y = -0.27;
  const GUN_Z = -0.6;
  gun.position.set(GUN_X, GUN_Y, GUN_Z);
  gun.scale.setScalar(0.72);
  gun.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  camera.add(gun);

  // --- 상태 ---
  let ammo = MAG_SIZE;
  let cooldown = 0;
  let reloading = false;
  let reloadTimer = 0;
  let recoil = 0;
  let flashTime = 0;

  onAmmo(ammo, MAG_SIZE);
  onReload(false);

  function startReload() {
    if (reloading || ammo === MAG_SIZE) return;
    reloading = true;
    reloadTimer = RELOAD_TIME;
    onReload(true);
  }

  function shoot() {
    ammo -= 1;
    cooldown = FIRE_INTERVAL;
    recoil = 1;
    flashTime = 0.06;
    flash.visible = true;
    flash.rotation.z = Math.random() * Math.PI;
    onAmmo(ammo, MAG_SIZE);

    raycaster.setFromCamera(center, camera);
    raycaster.far = 120;
    const hits = raycaster.intersectObjects(raycastList, false);
    for (const h of hits) {
      const target = h.object.userData.target;
      if (target) {
        if (!target.active) continue; // 숨긴 표적은 통과한다
        target.active = false;
        target.timer = TARGET_RESPAWN;
        target.group.visible = false;
        onHit(target);
      }
      break; // 벽이나 맞은 표적에서 멈춘다
    }

    if (ammo === 0) startReload();
  }

  function update(dt, firing) {
    if (cooldown > 0) cooldown -= dt;
    if (flashTime > 0) {
      flashTime -= dt;
      if (flashTime <= 0) flash.visible = false;
    }

    if (reloading) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        reloading = false;
        ammo = MAG_SIZE;
        onReload(false);
        onAmmo(ammo, MAG_SIZE);
      }
    } else if (firing && cooldown <= 0) {
      if (ammo > 0) shoot();
      else startReload();
    }

    recoil += (0 - recoil) * (1 - Math.exp(-16 * dt));
    gun.position.set(GUN_X, GUN_Y + recoil * 0.015, GUN_Z + recoil * 0.07);
    gun.rotation.x = recoil * 0.06;
  }

  return {
    update,
    reload: startReload,
  };
}
