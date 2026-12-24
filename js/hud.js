// HUD 갱신은 값이 바뀔 때만 한다.

export function createHud() {
  const ammoEl = document.getElementById('ammo-value');
  const hitsEl = document.getElementById('hits-value');
  const hitMarker = document.getElementById('hit-marker');
  const reloadTip = document.getElementById('reload-tip');
  const reloadBtn = document.getElementById('btn-reload');
  const crosshair = document.getElementById('crosshair');

  let lastAmmo = -1;
  let lastMag = -1;
  let lastReloading = null;
  let hits = 0;

  function setAmmo(ammo, mag) {
    if (ammo === lastAmmo && mag === lastMag) return;
    lastAmmo = ammo;
    lastMag = mag;
    ammoEl.textContent = `${ammo} / ${mag}`;
    ammoEl.classList.toggle('low', ammo <= 3);
  }

  function setReloading(on) {
    if (on === lastReloading) return;
    lastReloading = on;
    reloadTip.classList.toggle('show', on);
    crosshair.classList.toggle('reloading', on);
    reloadBtn.classList.toggle('busy', on);
  }

  function addHit() {
    hits += 1;
    hitsEl.textContent = String(hits);
    hitMarker.classList.remove('show');
    void hitMarker.offsetWidth; // 애니메이션을 다시 시작한다
    hitMarker.classList.add('show');
  }

  return { setAmmo, setReloading, addHit };
}
