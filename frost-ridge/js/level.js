'use strict';
// ===== 關卡定義、劇情、關卡生成器 =====
const STAGES = [
  { sub: '第一關', name: '翠竹古道', theme: 0, len: 250, seed: 1101, diff: 0.15, end: 'join', who: 'bajie',
    enemies: ['goblin', 'goblin', 'bat'], chunks: { flat: 3, gap: 2, up: 1.5, down: 1.5, blocks: 3, planks: 1, enemyRow: 1, pyramid: 1, bridge: 0.5 } },
  { sub: '第二關', name: '飛瀑石峽', theme: 1, len: 290, seed: 2203, diff: 0.35, end: 'join', who: 'sha',
    enemies: ['goblin', 'goblin', 'bat', 'hopper'], chunks: { flat: 2, gap: 2, up: 1.5, down: 1.5, blocks: 2.5, planks: 1.5, enemyRow: 1.5, pyramid: 1, pillars: 1.5, bridge: 1.5, spikes: 1 } },
  { sub: '第三關', name: '霜骨嶺・山腰', theme: 2, len: 300, seed: 3307, diff: 0.5, end: 'boss', phase: 1,
    enemies: ['goblin', 'bat', 'hopper', 'thrower'], chunks: { flat: 2, gap: 2, up: 1.5, down: 1.5, blocks: 2.5, planks: 1.5, enemyRow: 2, pyramid: 1, pillars: 2, bridge: 1, spikes: 1.5 } },
  { sub: '第四關', name: '雲梯絕壁', theme: 3, len: 320, seed: 4409, diff: 0.7, end: 'boss', phase: 2,
    enemies: ['goblin', 'bat', 'bat', 'hopper', 'thrower'], chunks: { flat: 1.5, gap: 2, up: 1.5, down: 1.5, blocks: 2, planks: 2, enemyRow: 2, pyramid: 1, pillars: 2.5, moving: 2, lift: 1.2, spikes: 1.5 } },
  { sub: '第五關', name: '霜骨嶺頂', theme: 4, len: 330, seed: 5513, diff: 0.85, end: 'boss', phase: 3, temple: true,
    enemies: ['goblin', 'bat', 'hopper', 'thrower', 'thrower'], chunks: { flat: 1.5, gap: 2, up: 1.5, down: 1.5, blocks: 2, planks: 1.5, enemyRow: 2.5, pyramid: 1.2, pillars: 2, moving: 1.5, lift: 1.2, spikes: 2, bridge: 1 } },
];

const STORY = {
  intro: [['tang', '赤霄，前方便是霜骨嶺，山高林深，切莫大意。'], ['wk', '法師放心！有俺赤霄在，管他什麼妖魔鬼怪！'],
    ['tang', '一路上若見月華仙桃與金錠，也莫貪心才好。'], ['wk', '嘿嘿，順手收著，順手收著！']],
  bajie: [['bajie', '霄哥！法師！等等俺阿福——俺去尋些乾糧，差點迷了路！'], ['wk', '你這饞嘴，乾糧呢？'],
    ['bajie', '呃……路上餓了，先替法師嚐嚐……'], ['tang', '罷了罷了，阿福，快隨我們上路。']],
  sha: [['sha', '霄哥、福哥、法師！行囊俺都挑來了！'], ['bajie', '岳沉來得正好，這擔子俺可挑不動了。'],
    ['wk', '人齊了！霜骨嶺妖氣沖天，大夥兒跟緊俺赤霄！']],
  boss1: [['girl', '法師～奴家剛採完茶，順道送些齋飯來，山路辛苦，吃一口吧～'], ['bajie', '哎呀，好香的齋飯！好俊的姑娘！'],
    ['wk', '阿福你這饞嘴！那是妖精變的！看俺赤霄的破妄金瞳！']],
  boss1r: [['bone', '可惡的赤毛猴，竟看穿了我！']],
  boss1d: [['bone', '哼……今日算你走運！'], ['tang', '赤霄，那姑娘……當真是妖怪？'], ['wk', '法師，俺赤霄的眼睛從不看錯！']],
  boss2: [['oldw', '我的女兒啊……可曾見到我那上山採茶的女兒？'], ['sha', '霄哥，這老人家年近八十，怎會獨自上山？'],
    ['wk', '問得好！又是那霜骨夫人！']],
  boss2r: [['bone', '又被你識破了！吃我一記寒骨飛刃！']],
  boss2d: [['bone', '臭猴子……咱們嶺頂見！'], ['bajie', '霄哥，這妖精陰魂不散啊！']],
  boss3: [['oldm', '善哉善哉……老漢來尋我那老伴與女兒……'], ['tang', '赤霄，這回總該是好人了吧？'],
    ['wk', '法師莫急，三番兩次，俺赤霄早已看穿！']],
  boss3r: [['bone', '既然藏不住，就讓你們見識霜骨夫人的真面目！']],
  boss3d: [['bone', '啊——我千年的道行……！'], ['wk', '妖精已除！法師，咱們上山吧！']],
  ending: [['tang', '好一座金光閃閃的古剎……赤霄，是貧僧錯怪你了。'], ['wk', '法師言重了，前方的路還長著呢！'],
    ['bajie', '先進金霞古剎吃頓齋飯再說！'], ['sha', '阿福，你就知道吃。']],
};

function buildLevel(def) {
  const R = rng(def.seed), D = def.diff, H = 14, MAXW = def.len + 140;
  const g = []; for (let y = 0; y < H; y++) g.push(new Array(MAXW).fill('.'));
  const ents = [], decor = [];
  const set = (x, y, c) => { if (x >= 0 && x < MAXW && y >= 0 && y < H) g[y][x] = c; };
  const col = (x, top) => { for (let y = top; y < H; y++) set(x, y, '#'); };
  const add = (k, tx, ty, o) => ents.push(Object.assign({ k, tx, ty }, o || {}));
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = a => a[Math.floor(R() * a.length)];
  let gy = 10;
  const flatRun = (x, w) => { for (let i = 0; i < w; i++) col(x + i, gy); };
  const groundEnemy = () => pick(def.enemies.filter(e => e !== 'bat'));
  const hasBat = def.enemies.includes('bat');
  const C = {
    flat(x) { const w = ri(5, 9); flatRun(x, w); if (R() < 0.6) for (let i = 0; i < Math.min(4, w - 2); i++) add('coin', x + 1 + i, gy - 3); if (R() < 0.3 + D * 0.5) add(groundEnemy(), x + w - 2, gy - 1); return w; },
    gap(x) {
      const gw = ri(2, D < 0.3 ? 3 : 4); flatRun(x, 2);
      for (let i = 0; i < gw; i++) add('coin', x + 2 + i, gy - 3 - ((i > 0 && i < gw - 1) ? 1 : 0));
      flatRun(x + 2 + gw, 3); if (hasBat && R() < D * 0.6) add('bat', x + 2 + (gw >> 1), gy - 5); return gw + 5;
    },
    up(x) { if (gy <= 6) return C.flat(x); flatRun(x, 2); gy -= ri(1, 2); const w = ri(4, 6); flatRun(x + 2, w); if (R() < 0.5) add('coin', x + 3, gy - 2); return w + 2; },
    down(x) { if (gy >= 11) return C.flat(x); flatRun(x, 3); gy += ri(1, 2); const w = ri(4, 6); flatRun(x + 3, w); return w + 3; },
    blocks(x) {
      const w = 10; flatRun(x, w); const by = gy - 4;
      const pat = pick(['b?b?b', '?b?', 'b??b', '?', 'b?bb?b', '???', 'bb?bb']); const sx = x + ((w - pat.length) >> 1);
      for (let i = 0; i < pat.length; i++) { const c = pat[i]; set(sx + i, by, c); if (c === '?') add('q', sx + i, by, { item: R() < 0.22 ? 'peach' : 'coin' }); }
      if (pat.length >= 3 && R() < 0.45 && by - 4 >= 1) { const hx = sx + (pat.length >> 1); set(hx, by - 4, '?'); add('q', hx, by - 4, { item: R() < 0.6 ? 'peach' : 'coin' }); }
      if (R() < 0.4 + D * 0.4) add(groundEnemy(), x + w - 2, gy - 1); return w;
    },
    pillars(x) {
      flatRun(x, 2); let px = x + 2, top = gy; const n = ri(2, 4);
      for (let k = 0; k < n; k++) {
        px += ri(2, 3); top = Math.max(5, Math.min(11, top + ri(-2, 2)));
        for (let i = 0; i < 2; i++) for (let y = top; y < H; y++) set(px + i, y, 'R');
        add('coin', px, top - 1); add('coin', px + 1, top - 1);
        if (hasBat && R() < D * 0.3) add('bat', px, top - 4);
        px += 2;
      }
      px += 2; gy = top; flatRun(px, 3); return px + 3 - x;
    },
    planks(x) {
      flatRun(x, 2); const n = ri(2, 4); let px = x + 2;
      for (let k = 0; k < n; k++) { px += 2; const py = gy - ri(1, 3); for (let i = 0; i < 3; i++) set(px + i, py, '-'); add('coin', px + 1, py - 1); px += 3; }
      px += 2; flatRun(px, 3); return px + 3 - x;
    },
    bridge(x) {
      flatRun(x, 2); const bw = ri(5, 8); for (let i = 0; i < bw; i++) set(x + 2 + i, gy, '-');
      if (R() < 0.5 + D * 0.3) add('goblin', x + 2 + (bw >> 1), gy - 1);
      for (let i = 1; i < bw - 1; i += 2) add('coin', x + 2 + i, gy - 3);
      flatRun(x + 2 + bw, 3); return bw + 5;
    },
    moving(x) {
      flatRun(x, 2); const pw = ri(8, 11); add('mplat', x + 2, gy, { range: (pw - 3) * 16 });
      for (let i = 0; i < 3; i++) add('coin', x + 2 + ((pw / 2) | 0) - 1 + i, gy - 4);
      if (hasBat && R() < D * 0.5) add('bat', x + 2 + (pw >> 1), gy - 6);
      flatRun(x + 2 + pw, 3); return pw + 5;
    },
    lift(x) {
      if (gy < 10) return C.down(x);
      flatRun(x, 3); const up = ri(4, 5); add('mplat', x + 3, gy, { vert: up * 16 });
      gy -= up; flatRun(x + 6, 5); add('coin', x + 7, gy - 1); add('coin', x + 8, gy - 1); return 11;
    },
    enemyRow(x) {
      const w = 12; flatRun(x, w); const n = ri(2, 3);
      for (let i = 0; i < n; i++) add(groundEnemy(), x + 3 + i * 3, gy - 1);
      if (hasBat && R() < 0.5) add('bat', x + 6, gy - 5);
      for (let i = 0; i < 3; i++) add('coin', x + 4 + i * 2, gy - 4); return w;
    },
    spikes(x) { const w = 9; flatRun(x, w); const sw = ri(2, 3); for (let i = 0; i < sw; i++) { set(x + 3 + i, gy - 1, '^'); add('coin', x + 3 + i, gy - 4); } return w; },
    pyramid(x) {
      const hgt = ri(3, 4); let px = x; flatRun(x, 1); px++;
      for (let i = 1; i <= hgt; i++) { col(px, gy); for (let y = gy - i; y < gy; y++) set(px, y, '='); px++; }
      if (R() < D + 0.2) px += 2; else { col(px, gy); for (let y = gy - hgt; y < gy; y++) set(px, y, '='); add('coin', px, gy - hgt - 2); px++; }
      for (let i = hgt; i >= 1; i--) { col(px, gy); for (let y = gy - i; y < gy; y++) set(px, y, '='); px++; }
      flatRun(px, 2); px += 2; return px - x;
    },
  };
  const weights = def.chunks; const names = Object.keys(weights); const tot = names.reduce((s, n) => s + weights[n], 0);
  const weighted = () => { let r = R() * tot; for (const n of names) { r -= weights[n]; if (r <= 0) return n; } return names[0]; };

  flatRun(0, 12); add('spawn', 3, gy - 1);
  for (let i = 0; i < 3; i++) add('coin', 7 + i, gy - 3);
  let x = 12, nextCP = 62, last = '';
  while (x < def.len) {
    if (x >= nextCP) { flatRun(x, 4); add('cp', x + 1, gy - 1); x += 4; nextCP += ri(55, 70); continue; }
    let c; let tries = 0; do { c = weighted(); tries++; } while (c === last && tries < 6);
    last = c; x += C[c](x);
  }
  while (gy > 10) { flatRun(x, 2); x += 2; gy -= Math.min(2, gy - 10); }
  if (gy < 10) { flatRun(x, 3); x += 3; gy = 10; }
  flatRun(x, 4); add('cp', x + 1, gy - 1); x += 4;
  let decoStop = 1e9;
  if (def.end === 'join') {
    flatRun(x, 32); add('npc', x + 12, gy - 1, { who: def.who }); add('gate', x + 25, gy - 1); x += 32;
  } else {
    flatRun(x, 6); x += 6; const ax0 = x; flatRun(x, 26);
    add('arena', ax0, gy, { x1: ax0 + 26, phase: def.phase }); x += 26;
    if (!def.temple) { flatRun(x, 14); add('gate', x + 7, gy - 1); x += 14; }
    else {
      flatRun(x, 4); x += 4;
      for (let s = 0; s < 3; s++) { gy -= 1; flatRun(x, 2); x += 2; }
      decoStop = x; flatRun(x, 26); add('temple', x + 13, gy); x += 26;
    }
  }
  const W = x;
  for (let y = 0; y < H; y++) g[y].length = W;
  // 背景裝飾
  const kinds = def.theme <= 1 ? ['pine', 'pine2', 'bush', 'bush', 'rock', 'bamboo', 'tuft', 'tuft', 'tuft'] : ['pine', 'pine2', 'bush', 'rock', 'rock', 'lantern', 'stele', 'tuft', 'tuft'];
  let skip = 0;
  for (let tx = 2; tx < W - 2; tx++) {
    if (skip > 0) { skip--; continue; }
    if (tx * 16 > decoStop * 16 - 40) break;
    let top = -1; for (let y = 1; y < H; y++) if (g[y][tx] === '#' && g[y - 1][tx] === '.') { top = y; break; }
    if (top < 0 || R() > 0.32) continue;
    if (g[top - 1][tx - 1] !== '.' || g[top - 1][tx + 1] !== '.') continue;
    const k = pick(kinds); decor.push({ k, x: tx * 16 + ri(0, 6), y: top * 16 });
    skip = k.startsWith('pine') || k === 'bamboo' ? 3 : 1;
  }
  return { g, w: W, ents, decor };
}
