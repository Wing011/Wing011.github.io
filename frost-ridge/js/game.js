'use strict';
// ===== 遊戲核心 =====
(function () {
  const T = 16, MH = 14, VH = 180;
  let VW = 320, SCALE = 4;
  const $ = id => document.getElementById(id);
  const cvs = $('game'), ctx = cvs.getContext('2d');
  const params = new URLSearchParams(location.search);
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || params.has('touch');
  document.body.classList.add(isTouch ? 'touch' : 'no-touch');

  function resize() {
    const W = innerWidth, H = innerHeight;
    VW = Math.round(Math.max(240, Math.min(430, VH * W / H)));
    const s = Math.min(W / VW, H / VH);
    SCALE = Math.min(5, Math.max(3, Math.ceil(s * (window.devicePixelRatio || 1))));
    cvs.width = VW * SCALE; cvs.height = VH * SCALE;
    cvs.style.width = (VW * s) + 'px'; cvs.style.height = (VH * s) + 'px';
    cvs.style.left = ((W - VW * s) / 2) + 'px'; cvs.style.top = ((H - VH * s) / 2) + 'px';
    ctx.imageSmoothingEnabled = false;
  }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

  // ---------- 存檔 ----------
  const SAVE_KEY = 'linghou_shuanggu_v1';
  let save = {}; try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { }
  const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };

  // ---------- 狀態 ----------
  const G = { state: 'title', lives: 5, coins: 0, peaches: 0, kills: 0, deaths: 0, totalFrames: 0, party: ['tang'], frame: 0, shake: 0, flash: 0, cp: null, dialog: null, timers: [], introDone: false, st: null, clearT: 0 };
  const P = {};
  let L = null;
  const BGC = {}, TLC = {};
  const partyFor = i => i >= 2 ? ['tang', 'bajie', 'sha'] : i >= 1 ? ['tang', 'bajie'] : ['tang'];
  const after = (n, fn) => G.timers.push({ n, fn });

  // 雲朵平台
  const CLOUDP = (() => {
    const c = cv(48, 12), x = c.getContext('2d');
    [[8, 7, 6], [19, 5, 6], [30, 5, 6], [40, 7, 6]].forEach(([a, b, r]) => pcircle(x, a, b, r + 1, '#5a4a6a'));
    [[8, 7, 6], [19, 5, 6], [30, 5, 6], [40, 7, 6]].forEach(([a, b, r]) => pcircle(x, a, b, r, '#fff6e0'));
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#e8c890'; x.fillRect(0, 8, 48, 4); x.fillStyle = '#ffffff'; x.fillRect(12, 1, 10, 1);
    return c;
  })();

  // ---------- 載入關卡 ----------
  function loadStage(idx, cp) {
    const def = STAGES[idx]; const lv = buildLevel(def); const th = THEMES[def.theme];
    if (!BGC[def.theme]) BGC[def.theme] = buildBG(th, def.theme * 77 + 5);
    if (!TLC[def.theme]) TLC[def.theme] = buildTiles(th);
    L = { def, idx, w: lv.w, g: lv.g, th, tiles: TLC[def.theme], bg: BGC[def.theme], decor: lv.decor, items: [], enemies: [], plats: [], projs: [], parts: [], cps: [],
      qmap: {}, bumps: {}, npc: null, gate: null, arena: null, temple: null, boss: null, lock: null, camX: 0, camY: 0, look: 0, hist: [], ambient: [], bossDone: false, finished: false, templeGlow: 0 };
    let spawn = { x: 52, y: 100 };
    for (const e of lv.ents) {
      const px = e.tx * T, py = e.ty * T;
      switch (e.k) {
        case 'spawn': spawn = { x: px + 4, y: py + 2 }; break;
        case 'coin': L.items.push({ k: 'coin', x: px + 2, y: py + 4, w: 12, h: 8, t: Math.random() * 6 }); break;
        case 'q': L.qmap[e.tx + ',' + e.ty] = e.item; break;
        case 'goblin': case 'thrower': case 'hopper': case 'bat': L.enemies.push(mkEnemy(e.k, px, py)); break;
        case 'cp': L.cps.push({ x: px + 6, y: py + 16, active: false, i: L.cps.length }); break;
        case 'npc': L.npc = { who: e.who, x: px, y: py + 16, done: false }; break;
        case 'gate': L.gate = { x: px + 8, y: py + 16 }; break;
        case 'arena': L.arena = { x0: e.tx * T, x1: e.x1 * T, gy: e.ty * T, phase: e.phase, started: false }; break;
        case 'temple': L.temple = { x: px, y: py }; break;
        case 'mplat': L.plats.push({ x: px, y: py - 8, w: 48, h: 8, bx: px, by: py - 8, range: e.range || 0, vert: e.vert || 0, t: 0, dx: 0, dy: 0 }); break;
      }
    }
    if (cp && L.cps[cp.i]) { for (const c of L.cps) if (c.i <= cp.i) c.active = true; const c = L.cps[cp.i]; spawn = { x: c.x + 8, y: c.y - 14 }; }
    resetPlayer(spawn.x, spawn.y);
    updateCamera(true);
  }
  function resetPlayer(x, y) {
    Object.assign(P, { x, y, w: 8, h: 14, vx: 0, vy: 0, onGround: false, face: 1, coyote: 0, jbuf: 0, atk: 0, atkCD: 0, inv: 40, dead: false, deadT: 0, anim: 0, hearts: 3, plat: null, bounce: false });
    L.hist = []; for (let i = 0; i < 80; i++) L.hist.push({ x: x + 4, y: y + 14, f: 1 });
    L.tang = { x: x + 4, y: y + 14, f: 1, moving: false, onGap: false };
  }
  function groundYAt(wx, refY) {
    const tx = Math.floor(wx / T);
    if (tx < 0 || tx >= L.w) return null;
    for (const p of L.plats) if (wx >= p.x - 2 && wx <= p.x + p.w + 2 && p.y >= refY - 26 && p.y <= refY + 48) return p.y;
    const startTy = Math.max(0, Math.floor((refY - 26) / T));
    for (let ty = startTy; ty < MH; ty++) {
      const c = tileAt(tx, ty);
      if (isSolid(c) || c === '-') {
        if (ty > 0 && isSolid(tileAt(tx, ty - 1))) continue;
        return ty * T;
      }
    }
    return null;
  }
  function updateTang() {
    if (!L.tang) return;
    const tg = L.tang;
    const px = P.x + P.w / 2;
    const targetX = px - P.face * 22;
    const dx = targetX - tg.x;
    if (Math.abs(px - tg.x) > 18 && Math.abs(dx) > 2) {
      const sp = clamp(Math.abs(dx) * 0.14, 0.7, 2.0);
      tg.x += Math.sign(dx) * Math.min(sp, Math.abs(dx));
      tg.f = dx > 0 ? 1 : -1;
      tg.moving = true;
    } else {
      tg.moving = false;
      if (Math.abs(px - tg.x) > 4) tg.f = px > tg.x ? 1 : -1;
    }
    const gy = groundYAt(tg.x, tg.y);
    if (gy !== null) {
      tg.onGap = false;
      const dy = gy - tg.y;
      tg.y += Math.abs(dy) < 1 ? dy : dy * 0.32;
    } else {
      tg.onGap = true;
    }
  }
  function mkEnemy(k, px, py) {
    const e = { k, alive: true, dying: false, t: (Math.random() * 100) | 0, face: -1, dir: -1, vx: 0, vy: 0, active: false, onGround: false, cd: 60 + ((Math.random() * 60) | 0), throwT: 0 };
    if (k === 'goblin' || k === 'thrower') { e.w = 10; e.h = 12; e.x = px + 3; e.y = py + 4; }
    else if (k === 'hopper') { e.w = 11; e.h = 10; e.x = px + 2; e.y = py + 6; }
    else { e.w = 12; e.h = 8; e.bx = px + 2; e.by = py + 4; e.x = e.bx; e.y = e.by; }
    return e;
  }

  // ---------- 地形碰撞 ----------
  const isSolid = c => c === '#' || c === '=' || c === '?' || c === 'u' || c === 'b' || c === 'R';
  const tileAt = (tx, ty) => (ty < 0 || ty >= MH || tx < 0 || tx >= L.w) ? '.' : L.g[ty][tx];
  const solidT = (tx, ty) => { if (tx < 0 || tx >= L.w) return true; return isSolid(tileAt(tx, ty)); };
  function moveBody(o, oneway) {
    const res = { wall: 0, ground: false, ceil: null };
    o.x += o.vx;
    const ty0 = Math.floor(o.y / T), ty1 = Math.floor((o.y + o.h - 0.01) / T);
    if (o.vx > 0) { const tx = Math.floor((o.x + o.w - 0.01) / T); for (let ty = ty0; ty <= ty1; ty++) if (solidT(tx, ty)) { o.x = tx * T - o.w; res.wall = 1; o.vx = 0; break; } }
    else if (o.vx < 0) { const tx = Math.floor(o.x / T); for (let ty = ty0; ty <= ty1; ty++) if (solidT(tx, ty)) { o.x = (tx + 1) * T; res.wall = -1; o.vx = 0; break; } }
    const prevBottom = o.y + o.h;
    o.y += o.vy;
    const tx0 = Math.floor(o.x / T), tx1 = Math.floor((o.x + o.w - 0.01) / T);
    if (o.vy > 0) {
      const ty = Math.floor((o.y + o.h - 0.01) / T);
      for (let tx = tx0; tx <= tx1; tx++) { const c = tileAt(tx, ty); if (isSolid(c) || (oneway && c === '-' && prevBottom <= ty * T + 0.5)) { o.y = ty * T - o.h; o.vy = 0; res.ground = true; break; } }
    } else if (o.vy < 0) {
      const ty = Math.floor(o.y / T); let best = null, bd = 99; const cxm = o.x + o.w / 2;
      for (let tx = tx0; tx <= tx1; tx++) if (solidT(tx, ty)) { const d = Math.abs(tx * T + 8 - cxm); if (d < bd) { bd = d; best = tx; } }
      if (best !== null) { o.y = (ty + 1) * T; o.vy = 0; res.ceil = { tx: best, ty }; }
    }
    return res;
  }

  // ---------- 粒子 ----------
  function part(x, y, vx, vy, c, life, s, g) { L.parts.push({ x, y, vx, vy, c, life, max: life, s: s || 1, g: g == null ? 0.15 : g }); }
  function dust(x, y, n) { for (let i = 0; i < n; i++) part(x, y - 1, (Math.random() - 0.5) * 1.6, -Math.random() * 0.8, '#e8dcc0', 18, 2, 0.02); }
  function sparkle(x, y, n, cols) { cols = cols || ['#fff3c0', '#f2c14e', '#ffffff']; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = 0.5 + Math.random() * 1.8; part(x, y, Math.cos(a) * sp, Math.sin(a) * sp, cols[i % cols.length], 22 + Math.random() * 10, 1, 0.02); } }
  function burst(x, y, n, cols, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (sp || 2) * (0.4 + Math.random()); part(x, y, Math.cos(a) * v, Math.sin(a) * v - 1, cols[i % cols.length], 30, 2, 0.15); } }
  function updateParts() {
    for (const p of L.parts) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--; }
    L.parts = L.parts.filter(p => p.life > 0);
  }
  function updateAmbient() {
    if (G.frame % 18 === 0 && L.ambient.length < 14) L.ambient.push({ x: Math.random() * VW + 60, y: -4, vx: -0.3 - Math.random() * 0.4, vy: 0.3 + Math.random() * 0.35, ph: Math.random() * 6, c: L.th.leaf[(Math.random() * 2) | 0] });
    for (const a of L.ambient) { a.ph += 0.05; a.x += a.vx + Math.sin(a.ph) * 0.35; a.y += a.vy; }
    L.ambient = L.ambient.filter(a => a.y < VH + 4 && a.x > -8);
  }

  // ---------- 主角 ----------
  const MAXV = 1.9;
  function atkBox() { if (P.atk < 4 || P.atk > 13 || P.dead) return null; return { x: P.face > 0 ? P.x + P.w - 2 : P.x - 22, y: P.y - 3, w: 24, h: 15 }; }
  function updatePlayer() {
    const ax = Input.axis;
    if (Math.abs(ax) > 0.05) {
      const target = ax * MAXV; let acc = P.onGround ? 0.16 : 0.11;
      if (P.vx !== 0 && Math.sign(target) !== Math.sign(P.vx)) acc *= 2;
      P.vx += clamp(target - P.vx, -acc, acc);
      if (P.atk === 0) P.face = ax > 0 ? 1 : -1;
    } else { const f = P.onGround ? 0.18 : 0.04; P.vx = Math.abs(P.vx) <= f ? 0 : P.vx - Math.sign(P.vx) * f; }
    if (Input.jumpPressed) P.jbuf = 8; else if (P.jbuf > 0) P.jbuf--;
    if (P.onGround) P.coyote = 6; else if (P.coyote > 0) P.coyote--;
    if (P.jbuf > 0 && P.coyote > 0) {
      P.vy = -(5.9 + Math.abs(P.vx) * 0.35); P.jbuf = 0; P.coyote = 0; P.onGround = false; P.plat = null; P.bounce = false;
      Sound.sfx('jump'); dust(P.x + P.w / 2, P.y + P.h, 4);
    }
    if (!Input.jump && P.vy < -2.5 && !P.bounce) P.vy = -2.5;
    P.vy += (Input.jump && P.vy < 0) ? 0.28 : 0.42; if (P.vy > 6.5) P.vy = 6.5;
    if (P.vy >= 0) P.bounce = false;
    if (P.atkCD > 0) P.atkCD--;
    if (Input.attackPressed && P.atkCD === 0) { P.atk = 16; P.atkCD = 20; Sound.sfx('swing'); }
    if (P.atk > 0) P.atk--;
    if (P.inv > 0) P.inv--;
    const wasGround = P.onGround;
    if (P.plat) { P.x += P.plat.dx; P.y += P.plat.dy; }
    const prevBottom = P.y + P.h;
    const r = moveBody(P, true);
    P.onGround = r.ground; P.plat = null;
    if (P.vy >= 0) for (const p of L.plats) {
      if (P.x + P.w > p.x + 1 && P.x < p.x + p.w - 1 && prevBottom <= p.y + 3 && P.y + P.h >= p.y) { P.y = p.y - P.h; P.vy = 0; P.onGround = true; P.plat = p; break; }
    }
    if (L.lock) { if (P.x < L.lock.x0) { P.x = L.lock.x0; P.vx = 0; } if (P.x + P.w > L.lock.x1) { P.x = L.lock.x1 - P.w; P.vx = 0; } }
    if (r.ceil) bumpTile(r.ceil.tx, r.ceil.ty);
    if (!wasGround && P.onGround) dust(P.x + P.w / 2, P.y + P.h, 3);
    if (P.onGround && Math.abs(P.vx) > 1.6 && G.frame % 10 === 0) dust(P.x + P.w / 2, P.y + P.h, 1);
    // 攻擊打碎磚塊
    const ab = atkBox();
    if (ab && P.atk === 10) {
      for (let ty = Math.floor(ab.y / T); ty <= Math.floor((ab.y + ab.h) / T); ty++) for (let tx = Math.floor(ab.x / T); tx <= Math.floor((ab.x + ab.w) / T); tx++) if (tileAt(tx, ty) === 'b') breakBrick(tx, ty);
    }
    // 尖刺
    const sx0 = Math.floor(P.x / T), sx1 = Math.floor((P.x + P.w - 1) / T), sy = Math.floor((P.y + P.h - 1) / T);
    for (let tx = sx0; tx <= sx1; tx++) if (tileAt(tx, sy) === '^' && P.y + P.h > sy * T + 8) { hurtPlayer(P.x + P.w / 2 - P.face * 4); if (!P.dead) P.vy = -4.5; break; }
    if (P.y > MH * T + 24) killPlayer(true);
    // 足跡（隊友跟隨）
    const h = L.hist[L.hist.length - 1];
    const fx = P.x + P.w / 2, fy = P.y + P.h;
    if (Math.abs(h.x - fx) + Math.abs(h.y - fy) > 0.6) { L.hist.push({ x: fx, y: fy, f: P.face }); if (L.hist.length > 140) L.hist.shift(); }
    updateTang();
  }
  function hurtPlayer(srcX) {
    if (P.inv > 0 || P.dead) return;
    P.hearts--; G.shake = 6; Sound.sfx('hurt');
    if (P.hearts <= 0) { killPlayer(false); return; }
    P.inv = 100; P.vx = (P.x + P.w / 2 < srcX) ? -2.2 : 2.2; P.vy = -3.5;
  }
  function killPlayer(pit) {
    if (P.dead) return;
    P.dead = true; P.deadT = 0; P.vy = pit ? 0 : -5; P.hearts = 0; P.atk = 0;
    Sound.stop(); Sound.sfx('die'); G.deaths++;
  }
  function updateDeath() {
    P.deadT++;
    if (P.deadT > 24 && P.y < MH * T + 60) { P.vy += 0.25; P.y += P.vy; }
    if (P.deadT === 150) {
      G.lives--;
      if (G.lives < 0) gameOver();
      else startStage(L.idx, (G.cp && G.cp.stage === L.idx) ? G.cp : null, true);
    }
  }

  // ---------- 方塊 ----------
  function bumpTile(tx, ty) {
    const c = tileAt(tx, ty), key = tx + ',' + ty;
    if (c === '?') {
      L.g[ty][tx] = 'u'; L.bumps[key] = 10;
      const it = L.qmap[key] || 'coin';
      if (it === 'coin') { L.items.push({ k: 'coin', x: tx * T + 2, y: ty * T - 10, w: 12, h: 8, t: 0, fly: true, vy: -4 }); addCoin(1); }
      else { L.items.push({ k: 'peach', x: tx * T + 2, y: ty * T, w: 12, h: 12, t: 0, rise: 13 }); Sound.sfx('sprout'); }
      Sound.sfx('bump'); bumpKill(tx, ty);
    } else if (c === 'b') breakBrick(tx, ty);
    else { Sound.sfx('bump'); L.bumps[key] = 0; }
  }
  function breakBrick(tx, ty) {
    L.g[ty][tx] = '.'; Sound.sfx('brk'); G.shake = Math.max(G.shake, 2);
    for (let i = 0; i < 4; i++) part(tx * T + 4 + (i % 2) * 8, ty * T + 4 + (i >> 1) * 8, (i % 2 ? 1 : -1) * (1 + Math.random()), -3 - (i >> 1) * 1.5 - Math.random(), '#b8452f', 50, 4, 0.25);
    bumpKill(tx, ty);
  }
  function bumpKill(tx, ty) {
    const box = { x: tx * T, y: ty * T - 4, w: T, h: 4 };
    for (const e of L.enemies) if (e.alive && !e.dying && aabb(box, e)) killEnemy(e, 0);
    for (const it of L.items) if (!it.dead && it.k === 'coin' && !it.fly && aabb(box, it)) collect(it);
  }

  // ---------- 道具 ----------
  function addCoin(n) {
    G.coins += n; G.st.coins += n; Sound.sfx('coin');
    if (Math.floor((G.coins - n) / 100) < Math.floor(G.coins / 100)) { G.lives++; setTimeout(() => Sound.sfx('oneup'), 200); hint('金錠滿百！增加一條命'); }
  }
  function collect(it) {
    it.dead = true;
    if (it.k === 'coin') { addCoin(1); sparkle(it.x + 6, it.y + 4, 6); }
    else {
      G.peaches++; G.st.peaches++; Sound.sfx('peach'); sparkle(it.x + 6, it.y + 6, 14, ['#ffb0c0', '#fff3c0', '#ffffff']);
      if (P.hearts < 3) P.hearts++; else { G.coins += 5; G.st.coins += 5; }
    }
  }
  function updateItems() {
    for (const it of L.items) {
      if (it.dead) continue; it.t += 0.08;
      if (it.rise > 0) { it.y -= 0.5; it.rise -= 0.5; continue; }
      if (it.fly) { it.y += it.vy; it.vy += 0.25; if (it.vy > 2) { it.dead = true; sparkle(it.x + 6, it.y + 4, 6); } continue; }
      if (aabb(P, it)) collect(it);
    }
    L.items = L.items.filter(i => !i.dead);
  }

  // ---------- 平台 ----------
  function updatePlats() {
    for (const p of L.plats) {
      p.t++; const ph = (1 - Math.cos(p.t * 0.02)) / 2;
      const nx = p.vert ? p.bx : p.bx + ph * p.range, ny = p.vert ? p.by - ph * p.vert : p.by;
      p.dx = nx - p.x; p.dy = ny - p.y; p.x = nx; p.y = ny;
    }
  }

  // ---------- 敵人 ----------
  function killEnemy(e, dir, stomp) {
    e.dying = true; e.vy = -3; e.vx = dir * 1.2; G.kills++; G.st.kills++;
    Sound.sfx(stomp ? 'stomp' : 'hit'); G.shake = Math.max(G.shake, 2);
    sparkle(e.x + e.w / 2, e.y + e.h / 2, 8, ['#ffffff', '#f2c14e', '#e8833a']);
    if (Math.random() < 0.25) { L.items.push({ k: 'coin', x: e.x, y: e.y - 6, w: 12, h: 8, t: 0, fly: true, vy: -4 }); addCoin(1); }
  }
  function updateEnemies() {
    const ab = atkBox();
    for (const e of L.enemies) {
      if (!e.alive) continue;
      if (e.dying) { e.vy += 0.3; e.y += e.vy; e.x += e.vx; if (e.y > MH * T + 40) e.alive = false; continue; }
      if (!e.active) { if (e.x < L.camX + VW + 24 && e.x > L.camX - 40) e.active = true; else continue; }
      if (e.x < L.camX - 220 || e.x > L.camX + VW + 220) continue;
      e.t++;
      if (e.k === 'goblin') {
        e.vx = e.dir * 0.45; e.vy = Math.min(e.vy + 0.35, 5);
        const r = moveBody(e, true); e.onGround = r.ground;
        if (r.wall) e.dir = -e.dir;
        else if (e.onGround) {
          const tx = Math.floor((e.dir > 0 ? e.x + e.w + 1 : e.x - 1) / T), ty = Math.floor((e.y + e.h + 2) / T);
          const c = tileAt(tx, ty); if (!isSolid(c) && c !== '-') e.dir = -e.dir;
        }
        e.face = e.dir;
      } else if (e.k === 'thrower') {
        e.vx = 0; e.vy = Math.min(e.vy + 0.35, 5); moveBody(e, true);
        const dx = P.x - e.x; e.face = dx > 0 ? 1 : -1; if (e.throwT > 0) e.throwT--;
        if (--e.cd <= 0 && Math.abs(dx) < 160 && !P.dead) {
          L.projs.push({ k: 'rock', x: e.x + e.w / 2 - 3, y: e.y - 4, w: 6, h: 6, vx: clamp(dx / 70, -2, 2), vy: -3.2, g: 0.13 });
          e.cd = 100 + ((Math.random() * 60) | 0); e.throwT = 12; Sound.sfx('shoot');
        }
      } else if (e.k === 'hopper') {
        e.vy = Math.min(e.vy + 0.3, 5); const r = moveBody(e, true); e.onGround = r.ground;
        if (e.onGround) { e.vx = 0; if (--e.cd <= 0) { e.vy = -4.6; e.dir = P.x > e.x ? 1 : -1; e.vx = e.dir * 1.1; e.cd = 70 + ((Math.random() * 40) | 0); } }
        else if (r.wall) e.vx = 0;
        e.face = e.dir;
      } else if (e.k === 'bat') {
        e.x = e.bx + Math.sin(e.t * 0.02) * 40; e.y = e.by + Math.sin(e.t * 0.07) * 10; e.face = Math.cos(e.t * 0.02) > 0 ? 1 : -1;
      }
      if (e.y > MH * T + 20) { e.alive = false; continue; }
      if (P.dead) continue;
      if (ab && aabb(ab, e)) { killEnemy(e, P.face); continue; }
      if (aabb(P, e)) {
        if (P.vy > 0 && (P.y + P.h) - e.y < 9) { killEnemy(e, 0, true); P.vy = Input.jump ? -6.2 : -4; P.bounce = true; }
        else hurtPlayer(e.x + e.w / 2);
      }
    }
    L.enemies = L.enemies.filter(e => e.alive);
  }
  function updateProjs() {
    const ab = atkBox();
    for (const p of L.projs) {
      p.life = (p.life || 0) + 1; p.rot = (p.rot || 0) + 0.3;
      p.x += p.vx;
      if (p.k === 'skull') { p.y = p.by + Math.sin(p.life * 0.12) * 3; if (p.life % 3 === 0) part(p.x + 4 - p.vx * 3, p.y + 4, 0, -0.3, '#9a6ad0', 14, 2, 0); }
      else { p.y += p.vy; p.vy += p.g || 0; }
      if (p.k !== 'skull' && isSolid(tileAt(Math.floor((p.x + p.w / 2) / T), Math.floor((p.y + p.h / 2) / T)))) { p.dead = true; burst(p.x + 3, p.y + 3, 4, p.k === 'bone' ? ['#ece6d2', '#a8a08a'] : ['#8a8a96', '#5c5c6a'], 1.2); }
      if (p.y > MH * T + 20 || p.life > 500 || p.x < L.camX - 60 || p.x > L.camX + VW + 60) p.dead = true;
      if (p.dead) continue;
      if (ab && aabb(ab, p)) { p.dead = true; sparkle(p.x + 4, p.y + 4, 8); Sound.sfx('hit'); continue; }
      if (!P.dead && aabb(P, p)) { hurtPlayer(p.x + p.w / 2); p.dead = true; }
    }
    L.projs = L.projs.filter(p => !p.dead);
  }

  // ---------- 霜骨夫人 ----------
  const BOSS_CFG = {
    1: { hp: 4, disguise: 'girl', pats: ['throw'], n: 2, story: 'boss1' },
    2: { hp: 5, disguise: 'oldw', pats: ['throw', 'swoop'], n: 3, story: 'boss2' },
    3: { hp: 7, disguise: 'oldm', pats: ['throw', 'swoop', 'skulls', 'teleport', 'throw', 'swoop'], n: 4, story: 'boss3' },
  };
  function startBoss() {
    const a = L.arena; a.started = true; L.lock = { x0: a.x0, x1: a.x1 }; Sound.stop();
    const cfg = BOSS_CFG[a.phase];
    L.boss = { cfg, phase: a.phase, form: 'disguise', state: 'enter', t: 0, x: a.x1 - 48, y: a.gy - 14, w: 10, h: 14, face: -1, hp: cfg.hp, inv: 0, pi: 0, alpha: 1, floorY: a.gy, tx: 0, sx: 0 };
    P.vx = 0;
    after(30, () => startDialog(STORY[cfg.story], () => { hint('揮流金棍打她，識破妖怪原形！'); if (L.boss) { L.boss.state = 'walk'; L.boss.t = 0; } }));
  }
  function reveal(b) {
    b.form = 'bone'; b.state = 'reveal'; b.t = 0; b.x -= 4; b.w = 18; b.h = 24; b.y = b.floorY - 44; b.inv = 60;
    G.flash = 22; G.shake = 10; Sound.sfx('reveal'); banner('', '識破！', 1600);
    burst(b.x + 9, b.y + 12, 24, ['#ece6d2', '#6a4a8a', '#ffffff'], 2.5);
  }
  function damageBoss(b) {
    b.hp--; b.inv = 50; Sound.sfx('bossHit'); G.shake = 6;
    burst(b.x + b.w / 2, b.y + b.h / 2, 12, ['#ece6d2', '#a8a08a', '#f2c14e'], 2);
    if (b.hp <= 0) {
      b.state = 'defeat'; b.t = 0; L.projs = []; Sound.stop(); Sound.sfx('bossDie'); G.flash = 26;
    }
  }
  function updateBoss() {
    const b = L.boss; if (!b) return;
    b.t++; if (b.inv > 0) b.inv--;
    const ab = atkBox();
    const mid = (L.lock.x0 + L.lock.x1) / 2;
    if (b.form === 'disguise') {
      if (b.state === 'walk') {
        const dx = P.x - b.x; b.face = dx > 0 ? 1 : -1;
        if (Math.abs(dx) > 22) b.x += Math.sign(dx) * 0.35;
        if (b.t > 600) reveal(b);
      }
      if (b.state === 'walk' || b.state === 'enter') {
        const stomp = aabb(P, b) && P.vy > 0 && P.y + P.h - b.y < 9;
        if ((ab && aabb(ab, b)) || stomp) { if (stomp) { P.vy = -4; P.bounce = true; } reveal(b); }
      }
      return;
    }
    const floatY = b.floorY - 46;
    switch (b.state) {
      case 'reveal':
        b.y = floatY + Math.sin(b.t * 0.06) * 6;
        if (b.t >= 60) { b.state = 'talk'; startDialog(STORY[b.cfg.story + 'r'], () => { Sound.play('boss', { restart: true }); b.state = 'float'; b.t = 0; }); }
        break;
      case 'float':
        if (b.t === 1) b.tx = (b.x < mid) ? L.lock.x1 - 60 : L.lock.x0 + 40;
        b.x += (b.tx - b.x) * 0.025; b.y = floatY + Math.sin(b.t * 0.06) * 6; b.face = P.x < b.x ? -1 : 1;
        if (b.t > 110 - b.phase * 15) { b.state = b.cfg.pats[b.pi % b.cfg.pats.length]; b.pi++; b.t = 0; }
        break;
      case 'throw':
        b.y = floatY + Math.sin(b.t * 0.06) * 6; b.face = P.x < b.x ? -1 : 1;
        if (b.t % 18 === 0 && b.t / 18 <= b.cfg.n) {
          L.projs.push({ k: 'bone', x: b.x + b.w / 2 - 4, y: b.y + 8, w: 8, h: 8, vx: clamp((P.x - b.x) / 54 + (Math.random() - 0.5) * 0.6, -2.6, 2.6), vy: -2.6, g: 0.12 });
          Sound.sfx('shoot');
        }
        if (b.t > b.cfg.n * 18 + 30) { b.state = 'float'; b.t = 0; }
        break;
      case 'swoop':
        if (b.t < 36) { b.sx = P.x - 4; b.y = floatY - Math.min(b.t, 12); }
        else if (b.t < 66) { b.x += (b.sx - b.x) * 0.12; b.y += ((b.floorY - b.h) - b.y) * 0.18; }
        else if (b.t < 100) { if (b.t === 66) { b.y = b.floorY - b.h; G.shake = 6; dust(b.x + 4, b.floorY, 6); dust(b.x + 14, b.floorY, 6); } }
        else if (b.t < 130) b.y += (floatY - b.y) * 0.1;
        else { b.state = 'float'; b.t = 0; }
        break;
      case 'skulls':
        if (b.t % 26 === 1 && b.t < 80) { const d = P.x < b.x ? -1 : 1; L.projs.push({ k: 'skull', x: b.x + b.w / 2 - 4, y: b.floorY - 12, by: b.floorY - 12, w: 8, h: 8, vx: d * 1.5, vy: 0 }); Sound.sfx('shoot'); }
        if (b.t > 100) { b.state = 'float'; b.t = 0; }
        break;
      case 'teleport':
        if (b.t < 20) b.alpha = 1 - b.t / 20;
        else if (b.t === 20) b.x = (b.x < mid) ? L.lock.x1 - 60 : L.lock.x0 + 40;
        else if (b.t < 40) b.alpha = (b.t - 20) / 20;
        else { b.alpha = 1; b.state = 'throw'; b.t = 0; }
        break;
      case 'defeat':
        b.y -= 0.25; b.alpha = Math.max(0, 1 - b.t / 110);
        if (b.t % 5 === 0) burst(b.x + Math.random() * b.w, b.y + Math.random() * b.h, 3, ['#ece6d2', '#6a4a8a'], 1.5);
        if (b.t === 110) {
          const ph = b.phase;
          startDialog(STORY[b.cfg.story + 'd'], () => {
            L.boss = null; L.lock = null; L.bossDone = true;
            Sound.play('main', { bpmMul: 1 + L.idx * 0.03, restart: true });
            if (ph === 3) banner('霜骨夫人伏誅', '前往金霞古剎！', 2600); else banner('', '霜骨夫人被擊退！', 2200);
          });
        }
        return;
    }
    if (b.state === 'reveal' || b.state === 'talk') return;
    if (b.inv === 0 && ab && aabb(ab, b)) { damageBoss(b); return; }
    if (aabb(P, b) && b.alpha > 0.5) {
      if (P.vy > 0 && P.y + P.h - b.y < 10) { if (b.inv === 0) damageBoss(b); P.vy = -5; P.bounce = true; }
      else if (b.inv === 0) hurtPlayer(b.x + b.w / 2);
    }
  }

  // ---------- 觸發 ----------
  function checkTriggers() {
    for (const c of L.cps) if (!c.active && P.x + P.w > c.x && Math.abs(P.y + P.h - c.y) < 48) {
      c.active = true; G.cp = { stage: L.idx, i: c.i }; Sound.sfx('check'); sparkle(c.x + 8, c.y - 28, 12);
    }
    if (L.npc && !L.npc.done && P.x > L.npc.x - 60 && P.onGround) {
      L.npc.done = true; P.vx = 0;
      const who = L.npc.who;
      startDialog(STORY[who], () => {
        G.party.push(who); burst(L.npc.x + 8, L.npc.y - 8, 16, ['#ffffff', '#f2c14e'], 1.5); L.npc = null;
        Sound.sfx('join'); Sound.setIntensity(intensityNow()); banner('', NAMES[who] + ' 加入隊伍！', 2000);
      });
    }
    if (L.gate && !L.finished && P.x > L.gate.x - 4) stageClear();
    if (L.arena && !L.arena.started && P.x > L.arena.x0 + 40) startBoss();
    if (L.temple && L.bossDone && !L.finished && P.x > L.temple.x - 16) { L.finished = true; endingSeq(); }
  }
  const intensityNow = () => Math.min(5, G.party.length + (L.idx >= 3 ? 1 : 0));

  // ---------- 鏡頭 ----------
  function updateCamera(snap) {
    L.look += ((P.face * 28) - L.look) * 0.04;
    let tx = P.x + P.w / 2 - VW / 2 + L.look;
    let minX = 0, maxX = L.w * T - VW;
    if (L.lock) { minX = L.lock.x0 - 8; maxX = L.lock.x1 + 8 - VW; if (maxX < minX) minX = maxX = (L.lock.x0 + L.lock.x1 - VW) / 2; }
    tx = clamp(tx, minX, Math.max(minX, maxX));
    L.camX = snap ? tx : L.camX + (tx - L.camX) * 0.14;
    const ty = clamp(P.y - VH * 0.62, 0, MH * T - VH);
    L.camY = snap ? ty : L.camY + (ty - L.camY) * 0.1;
  }

  // ---------- 對話 ----------
  const pctx = $('portrait').getContext('2d');
  function startDialog(lines, cb) {
    G.dialog = { lines, i: 0, chars: 0, text: '', cb, prev: G.state === 'dialog' ? 'play' : G.state };
    G.state = 'dialog'; $('dialog').classList.remove('hidden'); showLine();
  }
  function drawPortrait(who) {
    pctx.clearRect(0, 0, 160, 160);
    const im = HD[who];
    if (im && im.complete && im.naturalWidth > 0) {
      pctx.imageSmoothingEnabled = true; pctx.imageSmoothingQuality = 'high';
      const cropH = im.naturalHeight * 0.72, cropW = Math.min(im.naturalWidth, cropH);
      const sx = (im.naturalWidth - cropW) / 2;
      pctx.drawImage(im, sx, 0, cropW, cropH, 6, 8, 148, 148);
    } else {
      pctx.imageSmoothingEnabled = false;
      const spr = PORTRAIT[who]();
      if (spr.w > 16) pctx.drawImage(spr.r, 0, 0, 24, 24, 10, 10, 140, 140);
      else pctx.drawImage(spr.r, 0, 0, 16, 16, 0, 10, 160, 160);
      if (im) im.addEventListener('load', () => { if (G.dialog && G.dialog.lines[G.dialog.i][0] === who) drawPortrait(who); }, { once: true });
    }
  }
  function showLine() {
    const d = G.dialog, [who, text] = d.lines[d.i];
    $('dname').textContent = NAMES[who]; d.text = text; d.chars = 0; $('dtext').textContent = '';
    drawPortrait(who);
  }
  function updateDialog() {
    const d = G.dialog; if (!d) return;
    if (d.chars < d.text.length) { d.chars = Math.min(d.text.length, d.chars + 0.7); $('dtext').textContent = d.text.slice(0, Math.floor(d.chars)); }
    if (Input.jumpPressed || Input.attackPressed || Input.tapped) {
      if (d.chars < d.text.length) { d.chars = d.text.length; $('dtext').textContent = d.text; }
      else {
        d.i++; Sound.sfx('select');
        if (d.i >= d.lines.length) { $('dialog').classList.add('hidden'); G.dialog = null; G.state = d.prev; if (d.cb) d.cb(); }
        else showLine();
      }
    }
  }
  let bannerTimer = null;
  function banner(b1, b2, ms, b3) {
    const el = $('banner');
    el.innerHTML = (b1 ? `<div class="b1">${b1}</div>` : '') + (b2 ? `<div class="b2">${b2}</div>` : '') + (b3 ? `<div class="b3">${b3}</div>` : '');
    el.classList.add('show'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => el.classList.remove('show'), ms || 2200);
  }
  const hint = t => banner('', '', 3000, t);

  // ---------- 流程 ----------
  const screens = ['title', 'pause', 'clear', 'gameover', 'ending'];
  function showScreen(id) { screens.forEach(s => $(s).classList.toggle('hidden', s !== id)); if (id) $('banner').classList.remove('show'); }
  function setPlayUI(on) {
    $('controls').classList.toggle('hidden', !(on && isTouch));
    $('topBtns').classList.toggle('hidden', !on);
    $('stageName').classList.toggle('hidden', !on);
  }
  function startStage(idx, cp, respawn) {
    showScreen(null); $('dialog').classList.add('hidden'); G.dialog = null; G.timers = [];
    loadStage(idx, cp);
    G.party = partyFor(idx); G.state = 'play';
    if (!respawn) { G.st = { coins: 0, kills: 0, peaches: 0, frames: 0 }; }
    $('stageName').textContent = STAGES[idx].sub + '・' + STAGES[idx].name;
    setPlayUI(true);
    Sound.setIntensity(intensityNow());
    Sound.play('main', { bpmMul: 1 + idx * 0.03, restart: true });
    if (!respawn) banner(STAGES[idx].sub, STAGES[idx].name, 2600);
    if (idx === 0 && !cp && !G.introDone) {
      G.introDone = true;
      after(50, () => startDialog(STORY.intro, () => hint(isTouch ? '左手搖桿移動　「跳」跳躍　「棍」揮流金棍' : '← → 移動　Z／空白鍵 跳躍　X 揮流金棍')));
    }
  }
  function stageClear() {
    L.finished = true; G.state = 'clear'; G.clearT = 0; Sound.play('clear', { restart: true });
    save.stage = Math.max(save.stage || 0, L.idx + 1); writeSave(save); G.cp = null;
  }
  function updateClear() {
    G.clearT++;
    if (G.clearT < 110) {
      P.face = 1; P.x += 1.2; P.anim += 0.15; P.onGround = true; P.vx = 1.2;
      L.hist.push({ x: P.x + P.w / 2, y: P.y + P.h, f: 1 }); if (L.hist.length > 140) L.hist.shift();
      updateTang();
      updateCamera(false);
    }
    if (G.clearT === 120) {
      const s = G.st, sec = Math.floor(s.frames / 60);
      $('clearTitle').textContent = STAGES[L.idx].sub + ' 過關！';
      $('clearStats').innerHTML = `用時 <b>${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}</b>　金錠 <b>${s.coins}</b><br>月華仙桃 <b>${s.peaches}</b>　擊退妖怪 <b>${s.kills}</b>`;
      showScreen('clear');
    }
  }
  function endingSeq() {
    G.state = 'play'; P.vx = 0; L.templeGlow = 1; Sound.sfx('join');
    startDialog(STORY.ending, () => {
      G.state = 'ending'; setPlayUI(false); Sound.play('ending', { restart: true });
      const sec = Math.floor(G.totalFrames / 60);
      $('endStats').innerHTML = `總用時 <b>${Math.floor(sec / 60)} 分 ${sec % 60} 秒</b><br>金錠 <b>${G.coins}</b>　月華仙桃 <b>${G.peaches}</b>　擊退妖怪 <b>${G.kills}</b>　倒下 <b>${G.deaths}</b> 次<br>霜骨夫人三變皆被識破，一行人平安抵達金霞古剎！`;
      showScreen('ending'); save.stage = 0; save.cleared = true; writeSave(save);
    });
  }
  function gameOver() { G.state = 'gameover'; setPlayUI(false); Sound.play('over', { restart: true }); showScreen('gameover'); }
  function goTitle() {
    G.state = 'title'; setPlayUI(false); $('dialog').classList.add('hidden'); G.dialog = null;
    loadStage(0); L.camX = 0; showScreen('title'); refreshTitle(); Sound.play('title');
  }
  function refreshTitle() {
    const b = $('btnContinue');
    if (save.stage > 0 && save.stage < STAGES.length) { b.classList.remove('hidden'); b.textContent = '繼續：' + STAGES[save.stage].sub; } else b.classList.add('hidden');
  }
  function newGame(stage) {
    Sound.init(); Sound.sfx('select'); tryFullscreen();
    Object.assign(G, { lives: 5, coins: 0, peaches: 0, kills: 0, deaths: 0, totalFrames: 0, cp: null, introDone: stage > 0 });
    startStage(stage);
  }
  function tryFullscreen() {
    if (!isTouch) return;
    try {
      const el = document.documentElement, fn = el.requestFullscreen || el.webkitRequestFullscreen;
      if (fn && !document.fullscreenElement) { const p = fn.call(el); if (p && p.then) p.then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { }); }
    } catch (e) { }
  }
  function pauseGame() { if (G.state !== 'play') return; G.state = 'pause'; Sound.duck(true); Sound.sfx('pause'); showScreen('pause'); }
  function resumeGame() { showScreen(null); G.state = 'play'; Sound.duck(false); Input.reset(); }

  $('btnStart').onclick = () => newGame(0);
  $('btnContinue').onclick = () => newGame(save.stage || 0);
  $('btnResume').onclick = resumeGame;
  $('btnRetry').onclick = () => { Sound.duck(false); G.cp = null; startStage(L.idx); };
  $('btnHome').onclick = () => { Sound.duck(false); goTitle(); };
  $('btnNext').onclick = () => { Sound.sfx('select'); startStage(L.idx + 1); };
  $('btnGoRetry').onclick = () => { G.lives = 5; G.cp = null; startStage(L.idx); };
  $('btnGoHome').onclick = goTitle;
  $('btnAgain').onclick = goTitle;
  $('btnPause').onclick = () => { if (G.state === 'play') pauseGame(); else if (G.state === 'pause') resumeGame(); };
  $('btnMute').onclick = () => { Sound.init(); const m = Sound.toggleMute(); $('btnMute').textContent = m ? '✕' : '♪'; };
  $('btnMute').textContent = Sound.isMuted() ? '✕' : '♪';
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') pauseGame(); });
  ['touchstart', 'mousedown', 'keydown'].forEach(ev => addEventListener(ev, () => Sound.init(), { once: true, passive: true }));

  // ---------- 更新 ----------
  function update() {
    G.frame++; Input.update();
    if (params.has('walk') && G.state === 'play') { Input.axis = 1; if (G.frame % 40 === 0) Input.jumpPressed = true; Input.jump = G.frame % 40 < 20; if (G.frame % 25 === 0) Input.attackPressed = true; }
    if (params.has('walk') && G.state === 'dialog') Input.tapped = G.frame % 20 === 0;
    if (Input.pausePressed) { if (G.state === 'play') pauseGame(); else if (G.state === 'pause') resumeGame(); }
    if (G.flash > 0) G.flash--;
    switch (G.state) {
      case 'title': L.camX += 0.5; if (L.camX > L.w * T - VW) L.camX = 0; updateAmbient(); break;
      case 'play':
        G.totalFrames++; G.st.frames++;
        for (const t of G.timers) if (--t.n === 0) t.fn();
        G.timers = G.timers.filter(t => t.n > 0);
        if (P.dead) { updateDeath(); updateParts(); break; }
        updatePlats(); updatePlayer(); updateItems(); updateEnemies(); updateBoss(); updateProjs(); updateParts();
        if (G.state === 'play' || G.state === 'dialog') checkTriggersSafe();
        updateCamera(false); updateAmbient();
        break;
      case 'dialog': updateDialog(); updateParts(); updateAmbient(); break;
      case 'clear': updateClear(); updateParts(); updateAmbient(); break;
    }
    for (const k in L.bumps) { if (L.bumps[k] > 0) L.bumps[k]--; else delete L.bumps[k]; }
  }
  function checkTriggersSafe() { if (G.state === 'play' && !P.dead) checkTriggers(); }

  // ---------- 繪製 ----------
  function tileLayer(img, off, y) { y = Math.round(y); const w = img.width; let x0 = -Math.floor(((off % w) + w) % w); for (let x = x0; x < VW; x += w) ctx.drawImage(img, x, y); }
  function drawBG(cx, cy) {
    const b = L.bg, f = G.frame;
    ctx.drawImage(b.sky, 0, 0, VW, VH);
    ctx.drawImage(b.sun, Math.round(VW * 0.7 - cx * 0.01 % 40), Math.round(18 - cy * 0.05));
    tileLayer(b.far, cx * 0.08, 28 - cy * 0.08);
    tileLayer(b.cloud1, cx * 0.15 + f * 0.05, 84 - cy * 0.15);
    tileLayer(b.mid, cx * 0.25, 58 - cy * 0.2);
    tileLayer(b.cloud2, cx * 0.4 + f * 0.12, 112 - cy * 0.3);
    tileLayer(b.near, cx * 0.55, 96 - cy * 0.45);
    ctx.fillStyle = L.th.near; ctx.fillRect(0, Math.round(96 - cy * 0.45) + 89, VW, VH);
  }
  function drawTiles(cx, cy) {
    const x0 = Math.max(0, Math.floor(cx / T)), x1 = Math.min(L.w - 1, Math.floor((cx + VW) / T));
    const y0 = Math.max(0, Math.floor(cy / T)), y1 = Math.min(MH - 1, Math.floor((cy + VH) / T));
    const tl = L.tiles, qf = tl.q[[0, 1, 2, 1][(G.frame >> 3) % 4]];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = L.g[y][x]; if (c === '.') continue;
      let img;
      switch (c) {
        case '#': img = (y > 0 && L.g[y - 1][x] !== '#') ? tl.top : tl.fill; break;
        case 'R': img = (y > 0 && L.g[y - 1][x] !== 'R') ? tl.rockTop : tl.rock; break;
        case '=': img = tl.stone; break; case 'b': img = tl.brick; break; case '?': img = qf; break;
        case 'u': img = tl.used; break; case '-': img = tl.plank; break; case '^': img = tl.spike; break;
        default: continue;
      }
      const bk = L.bumps[x + ',' + y]; const bo = bk ? -Math.round(Math.sin(bk / 10 * Math.PI) * 5) : 0;
      ctx.drawImage(img, x * T - cx, y * T - cy + bo);
    }
  }
  function drawRod(x0, y0, x1, y1) {
    pline(ctx, x0, y0, x1, y1, '#1d1a24', 3); pline(ctx, x0, y0, x1, y1, '#f2c14e', 1);
    ctx.fillStyle = '#d9412b'; ctx.fillRect(Math.round(x0) - 1, Math.round(y0) - 1, 2, 2); ctx.fillRect(Math.round(x1) - 1, Math.round(y1) - 1, 2, 2);
  }
  function drawPlayer(cx, cy) {
    if (P.inv > 0 && !P.dead && (G.frame >> 2) % 2 === 0) return;
    const fx = P.x + P.w / 2 - cx, fy = P.y + P.h - cy, f = P.face;
    if (Math.abs(P.vx) > 0.15 && P.onGround && !P.dead && G.state === 'play') P.anim += Math.abs(P.vx) * 0.16;
    if (hdReady('wk')) {
      if (P.dead) { drawHD(ctx, 'wk', fx, fy, 25, f, { flipY: true }); return; }
      const isAtk = P.atk >= 4 && P.atk <= 14 && hdReady('wk_atk');
      if (isAtk) {
        if (P.atk >= 8) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const grad = ctx.createRadialGradient(fx + f * 12, fy - 11, 4, fx + f * 14, fy - 11, 20);
          grad.addColorStop(0, 'rgba(255,245,190,0.0)'); grad.addColorStop(0.65, 'rgba(255,215,90,0.55)'); grad.addColorStop(1, 'rgba(255,245,190,0)');
          ctx.fillStyle = grad; ctx.beginPath();
          ctx.arc(fx + f * 11, fy - 11, 20, f > 0 ? -0.9 : Math.PI - 0.5, f > 0 ? 0.5 : Math.PI + 0.9);
          ctx.lineTo(fx + f * 11, fy - 11); ctx.fill(); ctx.restore();
        }
        drawHD(ctx, 'wk_atk', fx + f * 4, fy + 1, 25, f, { rot: 0.05 });
        return;
      }
      let key = 'wk', oy = 0, rot = 0, sx = 1, sy = 1;
      if (!P.onGround) {
        if (P.vy < 0.8 && hdReady('wk_jump')) { key = 'wk_jump'; sy = 1.04; sx = 0.97; }
        else if (hdReady('wk_fall')) { key = 'wk_fall'; }
        else { sy = P.vy < 0 ? 1.08 : 0.96; sx = 1 / sy; }
      } else if (Math.abs(P.vx) > 0.15) {
        const step = Math.floor(P.anim) % 2;
        key = step === 0 ? (hdReady('wk_run1') ? 'wk_run1' : 'wk') : (hdReady('wk_run2') ? 'wk_run2' : 'wk');
        oy = -Math.abs(Math.sin(P.anim * Math.PI)) * 1.4;
      } else {
        sy = 1 + Math.sin(G.frame * 0.07) * 0.02; sx = 1 / sy;
      }
      drawHD(ctx, key, fx, fy + 1, 25, f, { oy, rot, sx, sy });
      return;
    }
    const sx = Math.round(P.x - 4 - cx), sy = Math.round(P.y + P.h - 16 - cy);
    let fr = 'stand';
    if (P.dead || !P.onGround) fr = 'jump';
    else if (Math.abs(P.vx) > 0.15) fr = ['run1', 'stand', 'run2', 'stand'][Math.floor(P.anim) % 4];
    const hx = f > 0 ? sx + 12 : sx + 3, hy = sy + 9;
    if (P.dead) { ctx.save(); ctx.translate(sx, sy + 16); ctx.scale(1, -1); ctx.drawImage(SPR.wk_jump.r, 0, 0); ctx.restore(); return; }
    drawSpr(ctx, SPR['wk_' + fr], sx, sy, f);
    if (P.atk > 13) drawRod(hx, hy, hx - f * 9, sy - 8);
    else if (P.atk >= 5) {
      if (P.atk >= 9) { ctx.globalAlpha = 0.55; ctx.fillStyle = '#fff3c0'; for (let a = -1.2; a <= 0.3; a += 0.12) ctx.fillRect(Math.round(hx + f * Math.cos(a) * 24), Math.round(hy + Math.sin(a) * 18), 2, 2); ctx.globalAlpha = 1; }
      drawRod(hx - f * 4, hy - 1, hx + f * 24, hy - 1);
    } else if (P.atk > 0) drawRod(hx, hy, hx + f * 10, hy + 6);
    else drawRod(hx, sy - 3, hx, sy + 14);
  }
  function drawCompanion(who, x, y, f, fr, moving) {
    if (hdReady(who)) {
      const ph = G.frame * 0.22 + (who === 'bajie' ? 1.5 : who === 'sha' ? 3 : 0);
      const wk = who + '_walk';
      const key = (moving && fr === 1 && hdReady(wk)) ? wk : who;
      const oy = moving ? -Math.abs(Math.sin(ph)) * 1.3 : 0;
      const sy = moving ? 1 : 1 + Math.sin(G.frame * 0.06 + ph) * 0.018;
      drawHD(ctx, key, x, y + 1, 24, f, { oy, sx: 1 / sy, sy });
      return;
    }
    const sx = Math.round(x - 8), sy = Math.round(y - 16);
    drawSpr(ctx, SPR[who][fr], sx, sy, f);
    const hx = f > 0 ? sx + 13 : sx + 2;
    if (who === 'tang') { pline(ctx, hx, sy - 1, hx, sy + 15, '#b8862b', 1); ctx.fillStyle = '#f2c14e'; ctx.fillRect(hx - 2, sy - 4, 5, 1); ctx.fillRect(hx - 2, sy - 4, 1, 3); ctx.fillRect(hx + 2, sy - 4, 1, 3); }
    else if (who === 'bajie') { pline(ctx, hx, sy + 1, hx, sy + 15, '#7a7a86', 1); ctx.fillStyle = '#c0c0c8'; ctx.fillRect(hx - 3, sy - 1, 7, 2); for (let i = 0; i < 4; i++) ctx.fillRect(hx - 3 + i * 2, sy - 4, 1, 3); }
    else if (who === 'sha') { pline(ctx, hx, sy, hx, sy + 15, '#7a7a86', 1); ctx.fillStyle = '#f2c14e'; ctx.fillRect(hx - 3, sy - 2, 7, 1); ctx.fillRect(hx - 3, sy - 4, 1, 2); ctx.fillRect(hx + 3, sy - 4, 1, 2); }
  }
  function drawFollowers(cx, cy) {
    const n = G.party.length, H = L.hist;
    for (let i = n - 1; i >= 0; i--) {
      const who = G.party[i];
      if (who === 'tang' && L.tang) {
        const tg = L.tang;
        const fr = tg.moving ? ((G.frame >> 3) & 1) : 0;
        if (tg.onGap) {
          ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#fff3c0';
          ctx.beginPath(); ctx.ellipse(tg.x - cx, tg.y - cy + 1, 9, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        drawCompanion('tang', tg.x - cx, tg.y - cy, tg.f, fr, tg.moving);
        continue;
      }
      const idx = Math.max(0, H.length - 1 - (i + 1) * 15), h = H[idx];
      const moving = idx < H.length - 1 && (G.state === 'clear' || Math.abs(P.vx) > 0.1 || !P.onGround);
      const fr = moving ? ((G.frame >> 3) + i) & 1 : 0;
      drawCompanion(who, h.x - cx, h.y - cy, h.f, fr, moving);
    }
  }
  const EOFF = { goblin: [3, 4], thrower: [3, 4], hopper: [2, 6], bat: [2, 1] };
  const EH = { goblin: 20, thrower: 21, hopper: 18, bat: 18 };
  function enemySpr(e) {
    if (e.k === 'goblin') return SPR.goblin[(e.t >> 3) & 1];
    if (e.k === 'thrower') return SPR.thrower[e.throwT > 0 ? 1 : 0];
    if (e.k === 'hopper') return SPR.hopper;
    return SPR.bat[(e.t >> 3) & 1];
  }
  function drawEnemies(cx, cy) {
    for (const e of L.enemies) {
      const fx = e.x + e.w / 2 - cx, fy = e.y + e.h - cy;
      if (fx < -28 || fx > VW + 28) continue;
      if (hdReady(e.k)) {
        const h = EH[e.k] || 20;
        if (e.dying) { drawHD(ctx, e.k, fx, fy, h, e.face, { flipY: true }); continue; }
        let oy = 0, rot = 0, sx = 1, sy = 1;
        if (e.k === 'goblin') { oy = -Math.abs(Math.sin(e.t * 0.16)) * 1.4; rot = Math.sin(e.t * 0.16) * 0.08; }
        else if (e.k === 'thrower') { rot = e.throwT > 0 ? 0.18 : (e.cd < 24 ? -0.14 : 0); }
        else if (e.k === 'hopper') {
          if (e.onGround && e.cd < 14) { sy = 0.82; sx = 1.18; }
          else if (!e.onGround) { sy = 1.12; sx = 0.9; }
        } else if (e.k === 'bat') { oy = 4 + Math.sin(e.t * 0.25) * 1.5; sy = 0.92 + Math.sin(e.t * 0.35) * 0.12; }
        drawHD(ctx, e.k, fx, fy + 1, h, e.face, { oy, rot, sx, sy });
        continue;
      }
      const spr = enemySpr(e), o = EOFF[e.k];
      const sx = Math.round(e.x - o[0] - cx), sy = Math.round(e.y - o[1] - cy);
      if (e.dying) { ctx.save(); ctx.translate(sx, sy + spr.h); ctx.scale(1, -1); ctx.drawImage(e.face < 0 ? spr.l : spr.r, 0, 0); ctx.restore(); continue; }
      let dy = 0; if (e.k === 'hopper' && e.onGround && e.cd < 12) dy = 1;
      drawSpr(ctx, spr, sx, sy + dy, e.face);
      if (e.k === 'thrower' && e.cd < 24) { ctx.fillStyle = '#1d1a24'; ctx.fillRect(sx + 5, sy - 1, 6, 6); ctx.fillStyle = '#8a8a96'; ctx.fillRect(sx + 6, sy, 4, 4); }
    }
  }
  function drawBoss(cx, cy) {
    const b = L.boss; if (!b) return;
    if (b.form === 'disguise') {
      const k = b.cfg.disguise;
      if (hdReady(k)) {
        const walking = b.state === 'walk';
        const oy = walking ? -Math.abs(Math.sin(G.frame * 0.14)) * 1.3 : 0;
        const rot = walking ? Math.sin(G.frame * 0.14) * 0.05 : 0;
        drawHD(ctx, k, b.x + b.w / 2 - cx, b.y + b.h - cy + 1, 24, b.face, { oy, rot });
        return;
      }
      const sx = Math.round(b.x - 3 - cx), sy = Math.round(b.y - 2 - cy);
      const bob = b.state === 'walk' && ((G.frame >> 4) & 1) ? 1 : 0;
      drawSpr(ctx, SPR[k], sx, sy + bob, b.face);
      const hx = b.face > 0 ? sx + 12 : sx + 2;
      if (k === 'girl') { ctx.fillStyle = '#5a3418'; ctx.fillRect(hx - 3, sy + 9, 7, 5); ctx.fillStyle = '#c89a5a'; ctx.fillRect(hx - 2, sy + 10, 5, 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - 1, sy + 8, 3, 2); }
      else pline(ctx, hx, sy + 6, hx, sy + 16, '#5a3418', 1);
      return;
    }
    if (G.frame % 4 === 0 && b.state !== 'defeat') part(b.x + Math.random() * b.w, b.y + b.h, (Math.random() - 0.5) * 0.4, -0.4, '#6a4a8a', 26, 2, -0.01);
    ctx.globalAlpha = b.alpha;
    const flashW = (b.inv > 0 && (G.frame >> 2) % 2 === 0) || (b.state === 'swoop' && b.t < 36 && (G.frame >> 2) % 2 === 0);
    if (hdReady('bone')) {
      const rot = Math.sin(G.frame * 0.06) * 0.05;
      drawHD(ctx, 'bone', b.x + b.w / 2 - cx, b.y + b.h - cy + 4, 40, b.face, { rot, flash: flashW });
    } else {
      const sx = Math.round(b.x - 3 - cx), sy = Math.round(b.y - 4 - cy);
      drawSpr(ctx, flashW ? SPR.boneW : SPR.bone, sx, sy, b.face);
    }
    ctx.globalAlpha = 1;
  }
  function drawProjs(cx, cy) {
    for (const p of L.projs) {
      const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
      if (p.k === 'rock') { ctx.fillStyle = '#1d1a24'; ctx.fillRect(x, y + 1, 6, 4); ctx.fillRect(x + 1, y, 4, 6); ctx.fillStyle = '#8a8a96'; ctx.fillRect(x + 1, y + 1, 4, 4); ctx.fillStyle = '#c0c0c8'; ctx.fillRect(x + 1, y + 1, 2, 1); }
      else if (p.k === 'bone') {
        ctx.save(); ctx.translate(x + 4, y + 4); ctx.rotate(p.rot);
        ctx.fillStyle = '#1d1a24'; ctx.fillRect(-5, -2, 10, 4); ctx.fillStyle = '#ece6d2'; ctx.fillRect(-4, -1, 8, 2); ctx.fillRect(-5, -2, 2, 4); ctx.fillRect(3, -2, 2, 4);
        ctx.restore();
      } else drawSpr(ctx, SPR.skull, x, y, p.vx > 0 ? 1 : -1);
    }
  }
  function drawItems(cx, cy) {
    for (const it of L.items) {
      const x = Math.round(it.x - cx), y = Math.round(it.y - cy);
      if (x < -20 || x > VW + 20) continue;
      if (it.k === 'coin') {
        const w = Math.max(2, Math.round(12 * Math.abs(Math.cos(it.t * (it.fly ? 4 : 1)))));
        ctx.drawImage(SPR.coin.r, 0, 0, 12, 8, x + 6 - (w >> 1), y, w, 8);
        if (((G.frame + it.x) % 90) < 6) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 3, y + 1, 1, 1); }
      } else {
        const by = y + Math.round(Math.sin(it.t * 1.5) * 1.5);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45 + Math.sin(it.t * 2) * 0.2; ctx.drawImage(SPR.glow, x - 12, by - 12, 36, 36); ctx.restore();
        ctx.drawImage(SPR.peach.r, x, by);
      }
    }
  }
  const FONT = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111', 'x': '000101010101000' };
  function pixText(s, x, y, c) {
    for (let k = 0; k < 2; k++) {
      ctx.fillStyle = k ? c : '#1d1a24';
      for (let i = 0; i < s.length; i++) { const f = FONT[s[i]]; if (!f) continue; for (let j = 0; j < 15; j++) if (f[j] === '1') ctx.fillRect(x + i * 4 + (j % 3) + (k ? 0 : 1), y + ((j / 3) | 0) + (k ? 0 : 1), 1, 1); }
    }
  }
  function drawHudIcon(who, x, y, sz) {
    const im = HD[who];
    if (im && im.complete && im.naturalWidth > 0) {
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      const ch = im.naturalHeight * 0.55, cw = Math.min(im.naturalWidth, ch);
      ctx.drawImage(im, (im.naturalWidth - cw) / 2, 0, cw, ch, x, y, sz, sz);
      ctx.restore(); ctx.imageSmoothingEnabled = false;
      return true;
    }
    return false;
  }
  function drawHUD() {
    for (let i = 0; i < 3; i++) drawSpr(ctx, i < P.hearts ? SPR.heart : SPR.heartE, 6 + i * 10, 6, 1);
    if (!drawHudIcon('wk', 4, 15, 11)) ctx.drawImage(SPR.wk_stand.r, 3, 0, 10, 8, 5, 16, 10, 8);
    pixText('x' + Math.max(0, G.lives), 17, 18, '#fff3c0');
    ctx.drawImage(SPR.coin.r, 5, 27); pixText('x' + String(G.coins).padStart(3, '0'), 19, 28, '#f2c14e');
    const n = G.party.length;
    for (let i = 0; i < n; i++) {
      if (!drawHudIcon(G.party[i], 5 + i * 13, 37, 11)) { const s = SPR[G.party[i]][0]; ctx.drawImage(s.r, 3, 0, 10, 8, 6 + i * 12, 37, 10, 8); }
    }
    const b = L.boss;
    if (b && b.form === 'bone' && b.state !== 'defeat') {
      const w = 90, x = Math.round(VW / 2 - w / 2), y = 20;
      if (!drawHudIcon('bone', x - 13, y - 4, 11)) ctx.drawImage(SPR.skull.r, x - 11, y - 2);
      ctx.fillStyle = '#1d1a24'; ctx.fillRect(x - 1, y - 1, w + 2, 7); ctx.fillStyle = '#3e2a5a'; ctx.fillRect(x, y, w, 5);
      ctx.fillStyle = '#d9412b'; ctx.fillRect(x, y, Math.round(w * b.hp / b.cfg.hp), 5); ctx.fillStyle = '#f08060'; ctx.fillRect(x, y, Math.round(w * b.hp / b.cfg.hp), 1);
    }
  }
  function render() {
    if (!L) return;
    ctx.save();
    ctx.scale(SCALE, SCALE);
    ctx.imageSmoothingEnabled = false;
    let sh = 0; if (G.shake > 0.4) { sh = (Math.random() - 0.5) * G.shake; G.shake *= 0.86; } else G.shake = 0;
    const cx = Math.round(L.camX + sh), cy = Math.round(L.camY + sh * 0.5);
    drawBG(cx, cy);
    for (const d of L.decor) {
      const s = decorSpr(d.k, L.th, L.def.theme), x = Math.round(d.x - cx - s.width / 2);
      if (x > VW || x + s.width < 0) continue; ctx.drawImage(s, x, d.y - s.height - cy);
    }
    if (L.temple) drawTemple(ctx, L.temple.x - cx, L.temple.y - cy, G.frame, L.templeGlow + (L.bossDone ? 0.4 : 0));
    if (L.gate) drawGate(ctx, L.gate.x - cx, L.gate.y - cy);
    for (const c of L.cps) drawFlag(ctx, c.x - cx, c.y - cy, c.active, G.frame);
    drawTiles(cx, cy);
    for (const p of L.plats) ctx.drawImage(CLOUDP, Math.round(p.x - cx), Math.round(p.y - 2 - cy));
    drawItems(cx, cy);
    if (L.npc) { drawCompanion(L.npc.who, L.npc.x + 8 - cx, L.npc.y - cy, -1, 0, false); if (!L.npc.done) { const by = Math.round(L.npc.y - 32 - cy + Math.sin(G.frame * 0.1) * 2), bx = Math.round(L.npc.x + 7 - cx); ctx.fillStyle = '#1d1a24'; ctx.fillRect(bx - 1, by - 1, 4, 9); ctx.fillStyle = '#f2c14e'; ctx.fillRect(bx, by, 2, 5); ctx.fillRect(bx, by + 6, 2, 1); } }
    drawEnemies(cx, cy);
    if (G.state !== 'title') { drawFollowers(cx, cy); drawBoss(cx, cy); drawPlayer(cx, cy); }
    drawProjs(cx, cy);
    for (const p of L.parts) { ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5); ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), p.s, p.s); }
    ctx.globalAlpha = 1;
    for (const a of L.ambient) { ctx.fillStyle = a.c; ctx.fillRect(Math.round(a.x), Math.round(a.y), 2, 1 + ((a.ph * 2 | 0) & 1)); }
    if (G.flash > 0) { ctx.globalAlpha = G.flash / 26; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
    if (G.state !== 'title' && G.state !== 'ending' && G.state !== 'gameover') drawHUD();
    ctx.restore();
    if (params.has('walk')) { const e = $('err'); e.classList.remove('hidden'); e.textContent = `state=${G.state} f=${G.frame} P=${P.x|0},${P.y|0} vx=${P.vx.toFixed(2)} dead=${P.dead} lives=${G.lives} boss=${L.boss ? L.boss.state + '/' + L.boss.hp : '-'} lock=${!!L.lock} ax=${Input.axis}`; }
  }

  // ---------- 主迴圈 ----------
  let acc = 0, last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = (now - last) / 1000; last = now; if (dt > 0.1) dt = 0.1; acc += dt;
    let n = 0; while (acc >= 1 / 60 && n < 5) { update(); acc -= 1 / 60; n++; }
    render();
  }
  goTitle();
  if (params.has('stage')) {
    const s = clamp(parseInt(params.get('stage')) || 0, 0, 4);
    Object.assign(G, { introDone: true }); startStage(s);
    if (params.has('boss') && L.arena) { P.x = L.arena.x0 - 30; P.y = L.arena.gy - 14; updateCamera(true); }
    if (params.has('temple') && L.temple) { L.bossDone = true; L.arena.started = true; P.x = L.temple.x - 100; P.y = 40; updateCamera(true); }
    if (params.has('end') && (L.gate || L.npc)) { P.x = (L.npc ? L.npc.x : L.gate.x) - 120; P.y = 40; updateCamera(true); }
  }
  if (params.has('sim')) { const n = parseInt(params.get('sim')) || 0; for (let i = 0; i < n; i++) update(); }
  requestAnimationFrame(loop);
})();
