import * as THREE from '../vendor/three.module.js';

const ARENA = 57; // 바닥 한 변의 길이 (m)
const WALL_HEIGHT = 6;

export function buildMap(scene, maxAnisotropy = 4) {
  const root = new THREE.Group();
  scene.add(root);

  const colliders = []; // 축에 맞춘 충돌 상자
  const solids = []; // 총알이 막히는 물체
  const targets = [];

  // 같은 재질과 지오메트리를 공유한다.
  const materials = new Map();
  function mat(color) {
    let m = materials.get(color);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color });
      materials.set(color, m);
    }
    return m;
  }
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  // 바닥 (충돌은 y = 0 평면으로 처리한다)
  const floorTex = makeFloorTexture();
  floorTex.anisotropy = Math.min(4, maxAnisotropy);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA, ARENA),
    new THREE.MeshLambertMaterial({ map: floorTex }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.matrixAutoUpdate = false;
  floor.updateMatrix();
  root.add(floor);

  // 상자를 하나 추가한다. cx, cz는 중심, y0는 밑면 높이.
  function box(cx, y0, cz, w, h, d, color) {
    const mesh = new THREE.Mesh(boxGeo, mat(color));
    mesh.position.set(cx, y0 + h / 2, cz);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    root.add(mesh);
    solids.push(mesh);
    colliders.push({
      minX: cx - w / 2, maxX: cx + w / 2,
      minY: y0, maxY: y0 + h,
      minZ: cz - d / 2, maxZ: cz + d / 2,
    });
    return mesh;
  }

  // --- 외벽 ---
  box(0, 0, -28, ARENA, WALL_HEIGHT, 1, '#3b4757'); // 북
  box(0, 0, 28, ARENA, WALL_HEIGHT, 1, '#3b4757'); // 남
  box(-28, 0, 0, 1, WALL_HEIGHT, 55, '#44515f'); // 서
  box(28, 0, 0, 1, WALL_HEIGHT, 55, '#44515f'); // 동

  // --- 가운데 단상과 양쪽 계단 ---
  box(0, 0, 0, 10, 1.2, 10, '#687280');
  for (let i = 1; i <= 4; i++) {
    const h = 0.3 * i;
    const offset = (4 - i) * 0.4 + 0.2;
    box(-(5 + offset), 0, 0, 0.4, h, 3, '#7d8794');
    box(5 + offset, 0, 0, 0.4, h, 3, '#7d8794');
  }

  // --- 컨테이너 (엄폐물) ---
  box(-18, 0, -14, 8, 2.6, 2.6, '#d17738');
  box(16, 0, -16, 2.6, 2.6, 8, '#33857f');
  box(-16, 0, 15, 2.6, 2.6, 8, '#b34f47');
  box(17, 0, 14, 8, 2.6, 2.6, '#47699c');

  // --- 기둥 ---
  box(-11, 0, -9, 1.5, WALL_HEIGHT, 1.5, '#586270');
  box(11, 0, -9, 1.5, WALL_HEIGHT, 1.5, '#586270');
  box(-11, 0, 9, 1.5, WALL_HEIGHT, 1.5, '#586270');
  box(11, 0, 9, 1.5, WALL_HEIGHT, 1.5, '#586270');

  // --- 낮은 바리케이드 ---
  box(0, 0, 12, 7, 1.05, 0.6, '#c9953d');
  box(-9, 0, 17, 5, 1.05, 0.6, '#c9953d');
  box(9, 0, -17, 5, 1.05, 0.6, '#c9953d');
  box(-17, 0, -5, 0.6, 1.05, 5, '#c9953d');
  box(17, 0, 6, 0.6, 1.05, 5, '#c9953d');

  // --- 나무 상자 (겹쳐 놓은 곳도 있다) ---
  const CRATE = 1.6;
  const crateColors = ['#a97c4b', '#96693b'];
  const crates = [
    [-9.4, -5.8, 2], [-11.2, -6.2, 1],
    [9.2, 5.6, 1], [10.8, 5.8, 2], [7.6, 7.6, 1],
    [13.2, -6.2, 1], [13.2, -4.4, 1],
    [-20.2, 5.6, 1], [-20.2, 7.4, 1],
    [20.2, -6.2, 1],
    [-6.4, -19.4, 1], [-4.6, -19.4, 1],
    [8.4, -20.4, 1], [6.6, -20.2, 1],
  ];
  crates.forEach(([x, z, count], idx) => {
    for (let i = 0; i < count; i++) {
      box(x, i * CRATE, z, CRATE, CRATE, CRATE, crateColors[(idx + i) % 2]);
    }
  });

  // --- 표적 ---
  // 지오메트리와 재질은 모든 표적이 공유한다.
  const boardGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.1, 20).rotateX(Math.PI / 2);
  const ringGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.12, 20).rotateX(Math.PI / 2);
  const bullGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 16).rotateX(Math.PI / 2);
  const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.15, 8);
  const boardMat = new THREE.MeshLambertMaterial({ color: '#f2eee4', side: THREE.DoubleSide });
  const ringMat = new THREE.MeshLambertMaterial({ color: '#d6493d', side: THREE.DoubleSide });
  const bullMat = new THREE.MeshLambertMaterial({ color: '#f2b33d', side: THREE.DoubleSide });
  const postMat = new THREE.MeshLambertMaterial({ color: '#3a3f47' });

  const targetSpots = [
    [0, 1.2, -1.5], [-3.2, 1.2, 1.8],
    [-8.5, 0, -12], [8.5, 0, -13],
    [-15, 0, -8.5], [11.5, 0, -18],
    [-16, 2.6, 15], [17, 2.6, 14],
  ];

  for (const [x, y0, z] of targetSpots) {
    const group = new THREE.Group();
    group.position.set(x, y0, z);

    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.575;

    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.y = 1.55;

    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, 1.55, 0.01);

    const bull = new THREE.Mesh(bullGeo, bullMat);
    bull.position.set(0, 1.55, 0.02);

    group.add(post, board, ring, bull);
    root.add(group);

    const target = { group, board, active: true, timer: 0 };
    board.userData.target = target;
    targets.push(target);
  }

  function update(dt) {
    for (const t of targets) {
      if (t.active) continue;
      t.timer -= dt;
      if (t.timer <= 0) {
        t.active = true;
        t.group.visible = true;
      }
    }
  }

  return {
    colliders,
    solids,
    targets,
    update,
    spawn: { x: 0, y: 0, z: 22, yaw: 0 },
  };
}

function makeFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2b323b';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#303843';
  g.fillRect(6, 6, 244, 244);
  g.strokeStyle = '#3d4855';
  g.lineWidth = 4;
  g.strokeRect(0, 0, 256, 256);
  g.fillStyle = '#485565';
  g.fillRect(16, 16, 10, 10);
  g.fillRect(230, 16, 10, 10);
  g.fillRect(16, 230, 10, 10);
  g.fillRect(230, 230, 10, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(19, 19); // 3m 타일
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
