'use strict';
// ===== 輸入：鍵盤 + 手機虛擬搖桿 =====
const Input = (() => {
  const I = { axis: 0, up: false, down: false, jump: false, attack: false, jumpPressed: false, attackPressed: false, pausePressed: false, tapped: false };
  const keys = {};
  const prev = { jump: false, attack: false, pause: false };
  let tapPending = false;
  let tAxis = 0, tUp = false, tDown = false, tJump = false, tAttack = false;

  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Enter') tapPending = true;
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  // --- 搖桿 ---
  const zone = document.getElementById('stickZone');
  const base = document.getElementById('stickBase');
  const knob = document.getElementById('stickKnob');
  let stickId = null, ox = 0, oy = 0;
  function resetBase() {
    base.style.left = 'calc(6vw + 16vh + env(safe-area-inset-left))';
    base.style.top = 'calc(100% - 22vh)';
    knob.style.transform = 'translate(0,0)';
    tAxis = 0; tUp = tDown = false;
  }
  resetBase();
  zone.addEventListener('touchstart', e => {
    e.preventDefault();
    if (stickId !== null) return;
    const t = e.changedTouches[0];
    stickId = t.identifier; ox = t.clientX; oy = t.clientY;
    base.style.left = ox + 'px'; base.style.top = oy + 'px';
  }, { passive: false });
  function moveStick(t) {
    const R = innerHeight * 0.12;
    let dx = t.clientX - ox, dy = t.clientY - oy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx = dx / d * R; dy = dy / d * R; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    let a = dx / R;
    if (Math.abs(a) < 0.18) a = 0; else a = Math.sign(a) * Math.min(1, (Math.abs(a) - 0.18) / 0.6);
    tAxis = a; tUp = dy < -R * 0.6; tDown = dy > R * 0.6;
  }
  document.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) if (t.identifier === stickId) moveStick(t);
    e.preventDefault();
  }, { passive: false });
  function endTouch(e) {
    for (const t of e.changedTouches) if (t.identifier === stickId) { stickId = null; resetBase(); }
  }
  document.addEventListener('touchend', endTouch);
  document.addEventListener('touchcancel', endTouch);

  // --- 按鈕 ---
  function bindBtn(id, set) {
    const el = document.getElementById(id);
    const ids = new Set();
    const on = () => { el.classList.add('on'); set(true); };
    const off = () => { if (ids.size === 0) { el.classList.remove('on'); set(false); } };
    el.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) ids.add(t.identifier); on(); }, { passive: false });
    const end = e => { for (const t of e.changedTouches) ids.delete(t.identifier); off(); };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    el.addEventListener('mousedown', e => { e.preventDefault(); on(); });
    el.addEventListener('mouseup', () => { el.classList.remove('on'); set(false); });
    el.addEventListener('mouseleave', () => { el.classList.remove('on'); set(false); });
  }
  bindBtn('btnA', v => tJump = v);
  bindBtn('btnB', v => tAttack = v);

  // 任意點擊（推進對話用）
  document.addEventListener('touchstart', e => { if (!e.target.closest('#topBtns') && !e.target.closest('.screen')) tapPending = true; }, { passive: true });
  document.addEventListener('mousedown', e => { if (!e.target.closest('#topBtns') && !e.target.closest('.screen')) tapPending = true; });

  I.update = function () {
    const kL = keys.ArrowLeft || keys.KeyA, kR = keys.ArrowRight || keys.KeyD;
    let ax = (kR ? 1 : 0) - (kL ? 1 : 0);
    if (ax === 0) ax = tAxis;
    I.axis = ax;
    I.up = !!(keys.ArrowUp || keys.KeyW || tUp);
    I.down = !!(keys.ArrowDown || keys.KeyS || tDown);
    const j = !!(keys.Space || keys.KeyZ || keys.KeyK || keys.ArrowUp || keys.KeyW || tJump);
    const a = !!(keys.KeyX || keys.KeyJ || keys.KeyL || tAttack);
    const p = !!(keys.KeyP || keys.Escape);
    I.jumpPressed = j && !prev.jump; I.attackPressed = a && !prev.attack; I.pausePressed = p && !prev.pause;
    I.jump = j; I.attack = a;
    prev.jump = j; prev.attack = a; prev.pause = p;
    I.tapped = tapPending; tapPending = false;
  };
  I.reset = function () { tJump = tAttack = false; tAxis = 0; };
  return I;
})();
