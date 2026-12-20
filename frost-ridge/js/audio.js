'use strict';
// ===== 音效與音樂（Web Audio API 即時合成，免費、無外部音檔）=====
const Sound = (() => {
  let ctx = null, master, musicBus, sfxBus, noiseBuf, pulse125, pulse25;
  let muted = false;
  try { muted = localStorage.getItem('xybhl_mute') === '1'; } catch (e) { }
  let cur = null, curName = null, step = 0, nextT = 0, timer = null, intensity = 1, bpmMul = 1, pending = null;

  function init() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.6;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.85; sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    pulse125 = makePulse(0.125); pulse25 = makePulse(0.25);
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else { ctx.resume(); nextT = ctx.currentTime + 0.05; }
    });
    if (pending) { const p = pending; pending = null; play(p.name, p.opt); }
  }
  function makePulse(d) {
    const N = 32, re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) re[n] = 2 * Math.sin(n * Math.PI * d) / (n * Math.PI);
    return ctx.createPeriodicWave(re, im);
  }
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function osc(type, freq, t, dur, vol, dest, o = {}) {
    const os = ctx.createOscillator(), g = ctx.createGain();
    if (type === 'p125') os.setPeriodicWave(pulse125); else if (type === 'p25') os.setPeriodicWave(pulse25); else os.type = type;
    os.frequency.setValueAtTime(o.bend ? freq * 0.94 : freq, t);
    if (o.bend) os.frequency.exponentialRampToValueAtTime(freq, t + o.bend);
    if (o.slide) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + (o.slideT || dur));
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = 5.5; lg.gain.value = freq * 0.012; l.connect(lg); lg.connect(os.frequency);
      l.start(t + 0.15); l.stop(t + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    if (o.hold) { g.gain.linearRampToValueAtTime(vol * 0.7, t + dur * 0.75); }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    os.connect(g); g.connect(dest); os.start(t); os.stop(t + dur + 0.03);
  }
  function noise(t, dur, vol, dest, type, freq, q) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 4000; if (q) f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
    return f;
  }

  // ---------- 音效 ----------
  const S = {
    jump(t) { osc('p25', 280, t, 0.15, 0.13, sfxBus, { slide: 760, slideT: 0.12 }); },
    coin(t) { osc('square', 988, t, 0.07, 0.08, sfxBus, { hold: true }); osc('square', 1319, t + 0.07, 0.3, 0.08, sfxBus); },
    peach(t) { [74, 78, 81, 86, 90].forEach((m, i) => osc('p25', mtof(m), t + i * 0.055, 0.12, 0.1, sfxBus)); osc('triangle', mtof(98), t + 0.28, 0.45, 0.14, sfxBus); },
    stomp(t) { osc('square', 520, t, 0.12, 0.11, sfxBus, { slide: 120 }); noise(t, 0.06, 0.2, sfxBus, 'bandpass', 1500); },
    hit(t) { noise(t, 0.12, 0.35, sfxBus, 'bandpass', 1800, 1.2); osc('square', 320, t, 0.12, 0.1, sfxBus, { slide: 70 }); },
    swing(t) { const f = noise(t, 0.12, 0.14, sfxBus, 'bandpass', 700, 2); f.frequency.exponentialRampToValueAtTime(4200, t + 0.1); },
    bump(t) { osc('triangle', 190, t, 0.1, 0.3, sfxBus, { slide: 90 }); },
    brk(t) { noise(t, 0.25, 0.35, sfxBus, 'lowpass', 2600); osc('square', 140, t, 0.08, 0.1, sfxBus, { slide: 60 }); },
    sprout(t) { osc('p25', 300, t, 0.3, 0.1, sfxBus, { slide: 900, slideT: 0.28 }); },
    hurt(t) { osc('square', 700, t, 0.35, 0.11, sfxBus, { slide: 140 }); osc('p25', 690, t, 0.35, 0.06, sfxBus, { slide: 130 }); },
    die(t) { [81, 78, 74, 69, 66, 62, 57].forEach((m, i) => osc('p25', mtof(m), t + i * 0.13, 0.16, 0.11, sfxBus)); },
    oneup(t) { [74, 78, 81, 86, 81, 86, 90].forEach((m, i) => osc('square', mtof(m), t + i * 0.07, 0.1, 0.08, sfxBus)); },
    join(t) { [62, 66, 69, 74, 78, 81].forEach((m, i) => osc('p25', mtof(m), t + i * 0.08, 0.2, 0.1, sfxBus)); osc('triangle', mtof(50), t, 0.7, 0.2, sfxBus); },
    check(t) { osc('sine', 1320, t, 0.7, 0.16, sfxBus); osc('sine', 1980, t + 0.09, 0.8, 0.1, sfxBus); },
    gong(t) { [110, 148, 197, 262, 331].forEach((f, i) => osc('sine', f * (1 + i * 0.013), t, 2.4 - i * 0.3, 0.24 / (i + 1), sfxBus)); noise(t, 0.4, 0.15, sfxBus, 'lowpass', 900); },
    reveal(t) { S.gong(t); [93, 90, 86, 81, 78].forEach((m, i) => osc('p25', mtof(m), t + i * 0.05, 0.12, 0.07, sfxBus)); },
    bossHit(t) { noise(t, 0.22, 0.4, sfxBus, 'lowpass', 1800); osc('square', 170, t, 0.22, 0.13, sfxBus, { slide: 50 }); },
    bossDie(t) { for (let i = 0; i < 7; i++) noise(t + i * 0.12, 0.25, 0.3, sfxBus, 'lowpass', 2200 - i * 250); S.gong(t + 0.3); },
    shoot(t) { osc('p125', 900, t, 0.12, 0.06, sfxBus, { slide: 300 }); },
    select(t) { osc('square', 880, t, 0.05, 0.08, sfxBus); osc('square', 1320, t + 0.05, 0.09, 0.08, sfxBus); },
    pause(t) { osc('square', 660, t, 0.06, 0.08, sfxBus); osc('square', 440, t + 0.07, 0.09, 0.08, sfxBus); },
    poof(t) { noise(t, 0.3, 0.2, sfxBus, 'highpass', 1500); },
  };
  function sfx(n) { if (!ctx || muted) return; try { S[n] && S[n](ctx.currentTime + 0.005); } catch (e) { } }

  // ---------- 音樂（簡譜記法，1=D 宮調五聲音階）----------
  const DEG = { '1': 0, '2': 2, '3': 4, '4': 5, '5': 7, '6': 9, '7': 11 };
  function parse(str, base) {
    const out = [];
    for (const tk of str.replace(/\|/g, ' ').trim().split(/\s+/)) {
      if (tk === '-') { out.push({ h: 1 }); continue; }
      if (tk === '0') { out.push({ r: 1 }); continue; }
      let m = base + DEG[tk[0]];
      for (const ch of tk.slice(1)) { if (ch === "'") m += 12; else if (ch === ',') m -= 12; }
      out.push({ m });
    }
    for (let i = 0; i < out.length; i++) if (out[i].m != null) { let l = 1; while (out[i + l] && out[i + l].h) l++; out[i].len = l; }
    return out;
  }
  const MAIN_A = "3 5 6 1' 6 5 3 5 | 6 - 5 3 2 - 0 0 | 1 2 3 5 3 2 1 6, | 1 - - - 0 0 5, 6, |";
  const MAIN_B = "1 1 2 3 5 3 2 1 | 2 3 5 - 6 5 3 2 | 3 5 6 1' 2' 1' 6 5 | 6 - - - 5 - 0 0 |";
  const MAIN_A2 = "3 5 6 1' 6 5 3 5 | 6 - 5 3 2 - 0 0 | 1 2 3 5 3 2 1 6, | 1 - - - 0 0 0 0 |";
  const MAIN_C = "1' - 6 5 6 - 5 3 | 5 6 5 3 2 - 3 - | 5 3 2 1 6, 1 2 3 | 1 - - - - - 0 0 |";
  const MAIN_D = "6 6 1' 6 5 5 6 5 | 3 3 5 3 2 - 1 2 | 3 5 3 2 1 2 6, 1 | 2 - - - 3 - 5 - |";
  const R_A = [0, -3, -5, 0], R_B = [0, 2, -5, -3], R_C = [-3, 2, -5, 0], R_D = [-3, 0, -5, 2];
  function song(d) { const p = parse(d.lead, 62); return Object.assign({ loop: true }, d, { leadP: p, len: p.length }); }
  const SONGS = {
    title: song({ bpm: 92, lead: MAIN_A2 + MAIN_C, roots: [...R_A, ...R_C], wood: 'x...x...', fixed: 3 }),
    main: song({ bpm: 128, lead: MAIN_A + MAIN_B + MAIN_A2 + MAIN_C + MAIN_D + MAIN_C, roots: [...R_A, ...R_B, ...R_A, ...R_C, ...R_D, ...R_C], drums: 'khshkhsh', wood: 'x..x..x.' }),
    boss: song({
      bpm: 160, lead: "6, 1 2 3 2 1 6, - | 6, 1 3 5 3 2 1 - | 3 5 6 5 3 2 1 2 | 3 - - - 0 3 2 1 | 6, - 6, 1 2 - 3 - | 5 3 2 1 6, - 5, - | 6, 1 2 3 5 6 5 3 | 6 - - - 6, - - - |",
      roots: [-3, -3, 2, 2, -3, -5, -3, -3], drums: 'kkshkksh', wood: 'x.x.x.x.', minLv: 4
    }),
    clear: song({ bpm: 150, lead: "5 6 1' 2' 3' - 2' 3' | 5' - - - - - 0 0", roots: [0, 0], fixed: 3, loop: false, wood: 'x.x.x...' }),
    over: song({ bpm: 90, lead: "3 2 1 6, 5, - 3, - | 1, - - - 0 0 0 0", roots: [0, -5], fixed: 2, loop: false }),
    ending: song({ bpm: 108, lead: MAIN_A + MAIN_B + MAIN_C + MAIN_D + MAIN_C, roots: [...R_A, ...R_B, ...R_C, ...R_D, ...R_C], drums: 'k.shk.sh', wood: 'x..x..x.', fixed: 5 }),
  };

  function playStep(i, t, spb) {
    const s = cur;
    const lv = s.fixed || Math.max(intensity, s.minLv || 0);
    const n = s.leadP[i];
    if (n && n.m != null) osc('square', mtof(n.m), t, n.len * spb * 0.95, 0.05, musicBus, { hold: n.len > 1, bend: n.len >= 3 ? 0.05 : 0, vib: n.len >= 4 });
    const bar = Math.floor(i / 8), b8 = i % 8, root = s.roots[bar % s.roots.length];
    if (s.wood && s.wood[b8] === 'x') osc('triangle', 1250, t, 0.04, 0.08, musicBus);
    if (lv >= 2 && b8 % 2 === 0) osc('triangle', mtof(38 + root + [0, 7, 12, 7][b8 / 2]), t, spb * 1.8, 0.2, musicBus, { hold: true });
    if (lv >= 3) osc('p125', mtof(50 + root + [0, 7, 12, 7, 0, 7, 12, 19][b8]), t, spb * 0.8, 0.03, musicBus);
    if (lv >= 4 && s.drums) {
      const d = s.drums[b8];
      if (d === 'k') osc('sine', 150, t, 0.14, 0.45, musicBus, { slide: 45, slideT: 0.12 });
      if (d === 's') { noise(t, 0.12, 0.2, musicBus, 'bandpass', 2000, 0.8); osc('triangle', 190, t, 0.06, 0.1, musicBus); }
      if (d === 'h') noise(t, 0.035, 0.07, musicBus, 'highpass', 7000);
    }
    if (lv >= 5) { const p = s.leadP[(i - 1 + s.len) % s.len]; if (p && p.m != null) osc('p25', mtof(p.m + 12), t, Math.min(p.len, 2) * spb * 0.9, 0.022, musicBus); }
  }
  function tick() {
    if (!cur || !ctx) return;
    const spb = 60 / (cur.bpm * bpmMul) / 2;
    if (nextT < ctx.currentTime - 0.2) nextT = ctx.currentTime + 0.05;
    while (nextT < ctx.currentTime + 0.15) {
      if (!muted) playStep(step, nextT, spb);
      nextT += spb; step++;
      if (step >= cur.len) { if (cur.loop) step = 0; else { stop(); return; } }
    }
  }
  function play(name, opt = {}) {
    if (!ctx) { pending = { name, opt }; return; }
    if (curName === name && !opt.restart) { bpmMul = opt.bpmMul || 1; return; }
    stop(); cur = SONGS[name]; if (!cur) return;
    curName = name; bpmMul = opt.bpmMul || 1; step = 0; nextT = ctx.currentTime + 0.08;
    timer = setInterval(tick, 25); tick();
  }
  function stop() { if (timer) clearInterval(timer); timer = null; cur = null; curName = null; pending = null; }
  function setIntensity(n) { intensity = n; }
  function toggleMute() {
    muted = !muted; try { localStorage.setItem('xybhl_mute', muted ? '1' : '0'); } catch (e) { }
    if (master) master.gain.value = muted ? 0 : 0.6; return muted;
  }
  function duck(on) { if (musicBus) musicBus.gain.value = on ? 0.15 : 0.55; }
  return { init, sfx, play, stop, setIntensity, toggleMute, duck, isMuted: () => muted, current: () => curName };
})();
