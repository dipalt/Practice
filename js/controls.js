// 손가락(터치)과 키보드/마우스 입력을 하나로 모은다.

export function createInput({ canvas, onLockChange }) {
  const touchMode = document.body.classList.contains('touch');
  const keys = new Set();
  const joy = { x: 0, y: 0 };

  const state = {
    firing: false,
    jumpQueued: false,
    reloadQueued: false,
    lookDX: 0,
    lookDY: 0,
  };

  function lockPointer() {
    if (touchMode || document.pointerLockElement === canvas) return;
    try {
      const res = canvas.requestPointerLock();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch (err) {
      // 마우스 잠금을 못 하면 화면 클릭으로 다시 시도한다.
    }
  }

  // ---------- 키보드 ----------
  const MOVE_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  ]);

  window.addEventListener('keydown', (e) => {
    if (MOVE_KEYS.has(e.code) && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') state.jumpQueued = true;
    if (e.code === 'KeyR') state.reloadQueued = true;
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    state.firing = false;
  });

  // ---------- 마우스 ----------
  canvas.addEventListener('mousedown', (e) => {
    if (touchMode || e.button !== 0) return;
    if (document.pointerLockElement === canvas) {
      state.firing = true;
    } else {
      lockPointer();
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) state.firing = false;
  });

  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return;
    state.lookDX += e.movementX;
    state.lookDY += e.movementY;
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (!locked) state.firing = false;
    onLockChange(locked);
  });

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- 터치 UI ----------
  if (touchMode) {
    const moveZone = document.getElementById('move-zone');
    const lookZone = document.getElementById('look-zone');
    const joystick = document.getElementById('joystick');
    const knob = document.getElementById('joystick-knob');

    const JOY_R = 46;
    const DEAD = 0.14;
    let joyId = -1;
    let joyCX = 0;
    let joyCY = 0;

    function joyMove(px, py) {
      let dx = px - joyCX;
      let dy = py - joyCY;
      const len = Math.hypot(dx, dy);
      if (len > JOY_R) {
        dx = (dx / len) * JOY_R;
        dy = (dy / len) * JOY_R;
      }
      knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      const nx = dx / JOY_R;
      const ny = -dy / JOY_R;
      const mag = Math.hypot(nx, ny);
      if (mag < DEAD) {
        joy.x = 0;
        joy.y = 0;
      } else {
        const s = ((mag - DEAD) / (1 - DEAD)) / mag;
        joy.x = nx * s;
        joy.y = ny * s;
      }
    }

    moveZone.addEventListener('pointerdown', (e) => {
      if (joyId !== -1) return;
      e.preventDefault();
      joyId = e.pointerId;
      try { moveZone.setPointerCapture(joyId); } catch (err) { /* synthetic pointer */ }
      const r = moveZone.getBoundingClientRect();
      joyCX = e.clientX - r.left;
      joyCY = e.clientY - r.top;
      joystick.classList.add('dragging');
      joystick.style.setProperty('--jx', `${joyCX}px`);
      joystick.style.setProperty('--jy', `${joyCY}px`);
      joyMove(joyCX, joyCY);
    });

    moveZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyId) return;
      const r = moveZone.getBoundingClientRect();
      joyMove(e.clientX - r.left, e.clientY - r.top);
    });

    function endJoy(e) {
      if (e.pointerId !== joyId) return;
      joyId = -1;
      joy.x = 0;
      joy.y = 0;
      knob.style.transform = '';
      joystick.classList.remove('dragging');
      joystick.style.removeProperty('--jx');
      joystick.style.removeProperty('--jy');
    }
    moveZone.addEventListener('pointerup', endJoy);
    moveZone.addEventListener('pointercancel', endJoy);
    moveZone.addEventListener('lostpointercapture', endJoy);

    // 오른쪽 영역을 끌면 시점이 회전한다.
    let lookId = -1;
    let lastX = 0;
    let lastY = 0;

    lookZone.addEventListener('pointerdown', (e) => {
      if (lookId !== -1) return;
      e.preventDefault();
      lookId = e.pointerId;
      try { lookZone.setPointerCapture(lookId); } catch (err) { /* synthetic pointer */ }
      lastX = e.clientX;
      lastY = e.clientY;
    });

    lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId) return;
      state.lookDX += e.clientX - lastX;
      state.lookDY += e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    function endLook(e) {
      if (e.pointerId !== lookId) return;
      lookId = -1;
    }
    lookZone.addEventListener('pointerup', endLook);
    lookZone.addEventListener('pointercancel', endLook);
    lookZone.addEventListener('lostpointercapture', endLook);

    // 버튼: 누르고 있는 동안 상태를 유지한다 (발사).
    function bindHold(el, onChange) {
      let id = -1;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (id !== -1) return;
        id = e.pointerId;
        try { el.setPointerCapture(id); } catch (err) { /* synthetic pointer */ }
        el.classList.add('held');
        onChange(true);
      });
      function end(e) {
        if (e.pointerId !== id) return;
        id = -1;
        el.classList.remove('held');
        onChange(false);
      }
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('lostpointercapture', end);
    }

    // 버튼: 누른 순간 한 번만 동작한다 (점프, 재장전).
    function bindPress(el, onPress) {
      let id = -1;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (id !== -1) return;
        id = e.pointerId;
        try { el.setPointerCapture(id); } catch (err) { /* synthetic pointer */ }
        el.classList.add('held');
        onPress();
      });
      function end(e) {
        if (e.pointerId !== id) return;
        id = -1;
        el.classList.remove('held');
      }
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('lostpointercapture', end);
    }

    bindHold(document.getElementById('btn-fire'), (down) => {
      state.firing = down;
    });
    bindPress(document.getElementById('btn-jump'), () => {
      state.jumpQueued = true;
    });
    bindPress(document.getElementById('btn-reload'), () => {
      state.reloadQueued = true;
    });
  }

  // ---------- 상태 읽기 ----------
  function getMove(out) {
    let x = joy.x;
    let y = joy.y;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    out.x = x;
    out.y = y;
  }

  function consumeLook(out) {
    out.x = state.lookDX;
    out.y = state.lookDY;
    state.lookDX = 0;
    state.lookDY = 0;
  }

  function consumeJump() {
    const v = state.jumpQueued;
    state.jumpQueued = false;
    return v;
  }

  function consumeReload() {
    const v = state.reloadQueued;
    state.reloadQueued = false;
    return v;
  }

  function clear() {
    state.firing = false;
    state.jumpQueued = false;
    state.reloadQueued = false;
    state.lookDX = 0;
    state.lookDY = 0;
    joy.x = 0;
    joy.y = 0;
    keys.clear();
  }

  return {
    state,
    getMove,
    consumeLook,
    consumeJump,
    consumeReload,
    clear,
    lockPointer,
  };
}
