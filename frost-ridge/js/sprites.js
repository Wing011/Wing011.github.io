'use strict';
// ===== 像素美術：角色、道具、地形、視差背景（全部程式繪製）=====
const PAL = {
  k: '#1d1a24', n: '#2a2438', w: '#f4ecd8', y: '#f2c14e', Y: '#b8862b', r: '#d9412b', R: '#8e2a1e',
  s: '#f1c28f', S: '#c98d5a', b: '#9a6a3a', B: '#5a3418', o: '#e8833a', g: '#a0a0a8', G: '#5c5c6a',
  c: '#3e7c8c', C: '#24505e', l: '#a8c8d0', p: '#f0a0a8', P: '#c06878', e: '#5aa04a', E: '#2e6a34',
  v: '#6a4a8a', V: '#3e2a5a', x: '#ece6d2', X: '#a8a08a', m: '#e04060'
};
function makeSpr(rows, over) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const c = cv(w, h), x = c.getContext('2d');
  for (let j = 0; j < h; j++) for (let i = 0; i < rows[j].length; i++) {
    const ch = rows[j][i]; if (ch === '.' || ch === ' ') continue;
    x.fillStyle = (over && over[ch]) || PAL[ch] || '#f0f'; x.fillRect(i, j, 1, 1);
  }
  return withFlip(c);
}
function withFlip(c) {
  const f = cv(c.width, c.height), fx = f.getContext('2d'); fx.translate(c.width, 0); fx.scale(-1, 1); fx.drawImage(c, 0, 0);
  return { r: c, l: f, w: c.width, h: c.height };
}
function whiteOf(spr, col) {
  const mk = src => { const c = cv(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col || '#ffffff'; x.fillRect(0, 0, c.width, c.height); return c; };
  return { r: mk(spr.r), l: mk(spr.l), w: spr.w, h: spr.h };
}
function drawSpr(ctx, spr, x, y, face) { ctx.drawImage(face < 0 ? spr.l : spr.r, Math.round(x), Math.round(y)); }

// ---------- 角色點陣 ----------
const WK_BODY = [
  '......kkkk......', '....kkbbbbkk....', '...kyyyyyyyyk...', '...kbbsssssbk...', '...kbsnsssnsk...',
  '...kbsssssssk...', '....kbsSSSsk....', '....kkrrrrkk....', '...krryyyyrrk...', '..ksrrryyrrrsk..',
  '..kskRRRRRRksk..', '...koyoyoyoyk...', '...kyoyoyoyok...'];
const WK_LEGS = {
  stand: ['....kbk..kbk....', '....kBk..kBk....', '...kkkk.kkkk....'],
  run1: ['...kbk....kbk...', '..kBk......kBk..', '..kkk.......kkk.'],
  run2: ['.....kbkkbk.....', '.....kBkkBk.....', '.....kkkkkk.....'],
  jump: ['...kbbk.kbk.....', '...kkk..kBk.....', '........kkk.....']
};
const TANG = ['......kkkk......', '.....kyyyyk.....', '....kyrryrryk...', '....kyyyyyyyk...', '....kssssssk....',
  '....ksnssnsk....', '....kssssssk....', '.....ksSSsk.....', '....kkrrrykk....', '...krrrryrrrk...',
  '..ksrrryrrrrsk..', '...krryrrrrrk...', '...kyrrrrrryk...', '...kyyyyyyyyk...'];
const BAJIE = ['................', '...kk.....kk....', '..kpPk...kPpk...', '..kppkkkkkppk...', '..kpppppppppk...',
  '..kppnpppnppk...', '..kppppppPPPPk..', '..kppppppPkPkk..', '...kpppppPPPk...', '..knnnnwwnnnk...',
  '.kpnnnnwnnnnpk..', '.kknnnnnnnnnkk..', '..knnyyyyyynk...', '..knnnnnnnnnk...'];
const SHA = ['.....kkkkkk.....', '....kRRRRRRk....', '....kRllllRk....', '....klnllnlk....', '....kllllllk....',
  '....kRRllRRk....', '....kRRRRRRk....', '.....kRRRRk.....', '...kwgwgwgwgk...', '...kcccccccck...',
  '..klcccccccclk..', '..kkcccyyccckk..', '...kCCCCCCCCk...', '...kcccccccck...'];
const GOBLIN = ['................', '................', '................', '................', '...k.......k....',
  '...kk.....kk....', '...kekkkkkek....', '..keeeeeeeeek...', '..kewweeewwek...', '..kewneeewnek...',
  '..keeeeeeeeek...', '..keekwkwkeek...', '...kRoRoRoRk....', '..keRRRRRRRek...'];
const HOPPER = ['................', '................', '................', '................', '................', '................',
  '....kkkkkkk.....', '...kgggggggk....', '..kgggggggggk...', '..kgwnggggwnk...', '..kgggggggggk...',
  '..kggkkkkkgGk...', '..kgggggggGGk...', '..kGgggggGGGk...', '...kGGGGGGGk....', '....kkkkkkk.....'];
const BAT1 = ['k..............k', 'kk............kk', 'kvk..k....k..kvk', 'kvvk.kkkkkk.kvvk', '.kvvkvvvvvvkvvk.',
  '.kvvvvmvvmvvvvk.', '..kvvvvvvvvvvk..', '...kk.kvvk.kk...', '......kkkk......', '................'];
const BAT2 = ['................', '................', '.....k....k.....', '.....kkkkkk.....', '....kvmvvmvk....',
  '..kkvvvvvvvvkk..', '.kvvvvvvvvvvvvk.', 'kvvvk.kvvk.kvvvk', 'kvvk...kk...kvvk', 'kk............kk'];
const GIRL = ['....kkk..kkk....', '...knnnkknnnk...', '...knnnnnnnnk...', '...knsssssnk....', '...knsnssnsk....',
  '...knssssssk....', '....kssmssk.....', '.....kssssk.....', '....kpppppk.....', '...kspppppsk....',
  '...kspppppsk....', '....keeeeek.....', '...keeeeeeek....', '...keeeeeeek....', '....krk.krk.....', '....kkk.kkk.....'];
const OLDW = ['.....kkkk.......', '....kggggk......', '...kggggggk.....', '...kgsssssk.....', '...kgsnsnsk.....',
  '...kgssssSk.....', '....kssSsk......', '....kBBBBk......', '...kBBBBBBk.....', '..ksBBBBBBBk....',
  '..kkBBBBBBBsk...', '...kBBBBBBBk....', '...kbbbbbbbk....', '...kbbbbbbbk....', '....kbk.kbk.....', '....kkk.kkk.....'];
const OLDM = ['....kkkkkk......', '...kwwwwwwk.....', '...kssssssk.....', '...kwnsswnk.....', '...kssssssk.....',
  '...kwwsswwk.....', '...kwwwwwwk.....', '....kwwwwk......', '...kgwwwwgk.....', '..ksggggggsk....',
  '..kkggyyggkk....', '...kggggggk.....', '...kGGGGGGk.....', '...kggggggk.....', '....kGk.kGk.....', '....kkk.kkk.....'];
const BONE = [
  '........kkkkkkkk........', '.......kxxxxxxxxk.......', '......kxxxxxxxxxxk......', '.....knxxxxxxxxxxnk.....',
  '.....knxkkxxxxkkxnk.....', '.....knxkmxxxxkmxnk.....', '.....knxxxxkkxxxxnk.....', '.....knnxxxxxxxxnnk.....',
  '....knnnxkxkxkxnnnk.....', '....knnnnxxxxxxnnnnk....', '...knnnnnkkxxkknnnnnk...', '...knnnkkvvxxvvkknnnk...',
  '..knnkvvvvxxxxvvvvknnk..', '..knkvvvxkxxkxvvvvvknk..', '.kxkvvvvxxxxxxvvvvvkxk..', '.kxkvvvvxkxxkxvvvvvkxk..',
  '.kxkvvvvvxxxxvvvvvvkxk..', 'kxxkvvvvvvxxvvvvvvvkxxk.', 'kxkkvvvvvvvvvvvvvvvkkxk.', '.k.kvvvvvvvvvvvvvvvvk.k.',
  '...kvvvvvvvvvvvvvvvvk...', '..kvvvvvvvvvvvvvvvvvvk..', '..kvvvvvvVvvvvVvvvvvvk..', '.kvvvvvVvvvvvvvvVvvvvvk.',
  '.kvvvvVvvvvvvvvvvVvvvvk.', 'kvvvvVvvvvvvvvvvvvVvvvvk', 'kVvVvVvVvVvVvVvVvVvVvVvk', '.kkkkkkkkkkkkkkkkkkkkkk.'];
const COIN = ['....kkkk....', '...kywyyk...', 'kk.kyyyyk.kk', 'kykkyyyyYkyk', 'kyyyyyyyyyyk', '.kYyyyyyyYk.', '..kYYYYYYk..', '...kkkkkk...'];
const PEACH = ['......k.....', '.kk..kBk....', 'keekkkBkkk..', 'keEeekpppPk.', '.kkkpppppPPk', '..kppwpppPPk',
  '.kppwppppPPk', '.kppppppPPPk', '.kpppppPPPk.', '..kppPPPPk..', '...kkPmkk...', '.....kk.....'];
const HEART = ['.kk.kk..', 'kmmkmmk.', 'kmwmmmk.', 'kmmmmmk.', '.kmmmk..', '..kmk...', '...k....'];
const SKULL = ['..kkkk..', '.kxxxxk.', 'kxkxxkxk', 'kxmxxmxk', 'kxxxxxxk', '.kxkkxk.', '.kxxxxk.', '..kkkk..'];

const SPR = {};
(function buildSprites() {
  for (const k in WK_LEGS) SPR['wk_' + k] = makeSpr(WK_BODY.concat(WK_LEGS[k]));
  const L2 = (a, b) => [a, b];
  SPR.tang = [makeSpr(TANG.concat(L2('....kwk..kwk....', '....kkk..kkk....'))), makeSpr(TANG.concat(L2('...kwk....kwk...', '...kkk....kkk...')))];
  SPR.bajie = [makeSpr(BAJIE.concat(L2('...kpk...kpk....', '...kkk...kkk....'))), makeSpr(BAJIE.concat(L2('..kpk.....kpk...', '..kkk.....kkk...')))];
  SPR.sha = [makeSpr(SHA.concat(L2('....klk..klk....', '....kkk..kkk....'))), makeSpr(SHA.concat(L2('...klk....klk...', '...kkk....kkk...')))];
  SPR.goblin = [makeSpr(GOBLIN.concat(L2('...kek...kek....', '...kkk...kkk....'))), makeSpr(GOBLIN.concat(L2('..kek.....kek...', '..kkk.....kkk...')))];
  const red = { e: '#c8502e', w: '#ffe9a8' };
  SPR.thrower = [makeSpr(GOBLIN.concat(L2('...kek...kek....', '...kkk...kkk....')), red), makeSpr(GOBLIN.concat(L2('..kek.....kek...', '..kkk.....kkk...')), red)];
  SPR.hopper = makeSpr(HOPPER);
  SPR.bat = [makeSpr(BAT1), makeSpr(BAT2)];
  SPR.girl = makeSpr(GIRL); SPR.oldw = makeSpr(OLDW); SPR.oldm = makeSpr(OLDM);
  SPR.bone = makeSpr(BONE); SPR.boneW = whiteOf(SPR.bone);
  SPR.coin = makeSpr(COIN); SPR.peach = makeSpr(PEACH);
  SPR.heart = makeSpr(HEART); SPR.heartE = makeSpr(HEART, { m: '#4a4458', w: '#5a5468' });
  SPR.skull = makeSpr(SKULL);
  SPR.white = {};
  ['goblin', 'thrower', 'bat'].forEach(k => SPR.white[k] = SPR[k].map(s => whiteOf(s)));
  SPR.white.hopper = whiteOf(SPR.hopper);
  ['girl', 'oldw', 'oldm'].forEach(k => SPR.white[k] = whiteOf(SPR[k]));
  // 光暈
  const gl = cv(48, 48), gx = gl.getContext('2d');
  const gr = gx.createRadialGradient(24, 24, 0, 24, 24, 24);
  gr.addColorStop(0, 'rgba(255,240,170,0.9)'); gr.addColorStop(0.4, 'rgba(255,210,100,0.35)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
  gx.fillStyle = gr; gx.fillRect(0, 0, 48, 48); SPR.glow = gl;
})();

// 肖像（對話框用）
const PORTRAIT = { wk: () => SPR.wk_stand, tang: () => SPR.tang[0], bajie: () => SPR.bajie[0], sha: () => SPR.sha[0], girl: () => SPR.girl, oldw: () => SPR.oldw, oldm: () => SPR.oldm, bone: () => SPR.bone };
const NAMES = { wk: '赤霄', tang: '慧真法師', bajie: '阿福', sha: '岳沉', girl: '採茶姑娘', oldw: '尋女婆婆', oldm: '拄杖老翁', bone: '霜骨夫人' };

// ---------- 高清 2D 角色圖（AI 生成去背 PNG）----------
const HD = {};
(function loadHD() {
  const keys = ['wk', 'wk_atk', 'wk_run1', 'wk_run2', 'wk_jump', 'wk_fall', 'tang', 'tang_walk', 'bajie', 'bajie_walk', 'sha', 'sha_walk', 'goblin', 'thrower', 'hopper', 'bat', 'girl', 'oldw', 'oldm', 'bone'];
  keys.forEach(k => {
    const img = new Image();
    img.src = 'assets/sprites/' + k + '.png';
    HD[k] = img;
  });
})();
function hdReady(k) { const im = HD[k]; return !!(im && im.complete && im.naturalWidth > 0); }
function drawHD(ctx, k, footX, footY, targetH, face, o) {
  const im = HD[k]; if (!im || !im.complete || !im.naturalWidth) return false;
  o = o || {};
  const aspect = im.naturalWidth / im.naturalHeight;
  const dw = targetH * aspect, dh = targetH;
  const sx = (o.sx || 1) * (face < 0 ? -1 : 1), sy = o.sy || 1;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(footX + (o.ox || 0), footY + (o.oy || 0));
  if (o.rot) ctx.rotate(o.rot * (face < 0 ? -1 : 1));
  if (o.flipY) { ctx.translate(0, -dh * 0.5); ctx.scale(1, -1); ctx.translate(0, dh * 0.5); }
  ctx.scale(sx, sy);
  if (o.flash) { ctx.filter = 'brightness(3.5) contrast(1.2)'; }
  ctx.drawImage(im, -dw / 2, -dh, dw, dh);
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
  return true;
}

// ---------- 主題配色（朱紅・石青・金黃）----------
const THEMES = [
  { skyTop: '#2f5f86', skyBot: '#f4d9a8', sun: '#fff0c0', far: '#86aab4', mid: '#4d7f90', near: '#2c5640', cloud: '#fbf1dc', cloudShade: '#e6cfa8',
    grass: '#5aa04a', grassLight: '#8fd06a', grassDark: '#2e6a34', dirt: '#8a5a3a', dirtDark: '#5e3a24', dirtLight: '#a8744a', rock: '#7d8a8e', rockDark: '#4d585e', rockLight: '#a9b6b8', stone: '#6f8f9a', leaf: ['#7ac05a', '#e8c050'], tree: '#2e6a34' },
  { skyTop: '#2a78a0', skyBot: '#c8ece4', sun: '#ffffff', far: '#92c0c4', mid: '#4a8fa8', near: '#26604a', cloud: '#ffffff', cloudShade: '#cfe6ea',
    grass: '#4fa858', grassLight: '#86d878', grassDark: '#25603a', dirt: '#7a5a44', dirtDark: '#4e3626', dirtLight: '#9a7658', rock: '#6f8a94', rockDark: '#42565e', rockLight: '#a0b8c0', stone: '#5f8ea0', leaf: ['#8ad06a', '#ffffff'], tree: '#25603a' },
  { skyTop: '#355f86', skyBot: '#f2c47a', sun: '#fff2b0', far: '#a8988a', mid: '#6a7a84', near: '#38463a', cloud: '#fbe6bc', cloudShade: '#e0c08a',
    grass: '#8aa04a', grassLight: '#c0d070', grassDark: '#4e6430', dirt: '#8a6040', dirtDark: '#5a3c26', dirtLight: '#aa7e54', rock: '#8a8278', rockDark: '#5a544c', rockLight: '#b4aa9c', stone: '#7a8a8a', leaf: ['#e8a040', '#f0d070'], tree: '#4a5a30' },
  { skyTop: '#33305e', skyBot: '#ec7a4a', sun: '#ffd070', far: '#8a5a6c', mid: '#583c5a', near: '#2a2236', cloud: '#f8c4a0', cloudShade: '#c88a7a',
    grass: '#6a8a5a', grassLight: '#a0b878', grassDark: '#3a4a3a', dirt: '#6a4a48', dirtDark: '#42302e', dirtLight: '#8a6460', rock: '#7a6a78', rockDark: '#4a3e4a', rockLight: '#a898a8', stone: '#6a6a8a', leaf: ['#f0a0b0', '#ffd0a0'], tree: '#3a4a3a' },
  { skyTop: '#26346a', skyBot: '#f4b84a', sun: '#fff4c0', far: '#c08e5e', mid: '#7a5242', near: '#3a2a2a', cloud: '#ffe8a8', cloudShade: '#e0b070',
    grass: '#a0a048', grassLight: '#e0d070', grassDark: '#5a5a2a', dirt: '#7a5038', dirtDark: '#4a3022', dirtLight: '#a07050', rock: '#8a7a6a', rockDark: '#5a4a3e', rockLight: '#bcaa90', stone: '#8a7a6a', leaf: ['#ffe070', '#fff0b0'], tree: '#4a4a24' },
];

// ---------- 地形磚 ----------
function buildTiles(th) {
  const R = rng(99), Tl = {};
  const mk = fn => { const c = cv(16, 16), x = c.getContext('2d'); fn(x); return c; };
  const dots = (x, col, n, y0 = 0, y1 = 16) => { x.fillStyle = col; for (let i = 0; i < n; i++) x.fillRect((R() * 16) | 0, y0 + ((R() * (y1 - y0)) | 0), 1, 1); };
  const stones = x => { for (let i = 0; i < 2; i++) { const sx = (R() * 12) | 0, sy = 7 + ((R() * 6) | 0); x.fillStyle = th.dirtDark; x.fillRect(sx, sy + 1, 4, 2); x.fillStyle = th.dirtLight; x.fillRect(sx, sy, 3, 1); } };
  Tl.fill = mk(x => { x.fillStyle = th.dirt; x.fillRect(0, 0, 16, 16); dots(x, th.dirtDark, 14); dots(x, th.dirtLight, 8); stones(x); });
  Tl.top = mk(x => {
    x.fillStyle = th.dirt; x.fillRect(0, 0, 16, 16); dots(x, th.dirtDark, 10, 6); dots(x, th.dirtLight, 6, 6); stones(x);
    for (let i = 0; i < 16; i++) { const d = 4 + ((R() * 3) | 0); x.fillStyle = th.grass; x.fillRect(i, 0, 1, d); x.fillStyle = th.grassDark; x.fillRect(i, d, 1, 1); }
    x.fillStyle = th.grassLight; x.fillRect(0, 0, 16, 1); dots(x, th.grassLight, 5, 1, 3);
  });
  const rockBase = x => {
    x.fillStyle = th.rock; x.fillRect(0, 0, 16, 16);
    x.fillStyle = th.rockLight; x.fillRect(1, 0, 1, 16); x.fillRect(2, 5, 4, 1); x.fillRect(9, 11, 4, 1);
    x.fillStyle = th.rockDark; x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16); x.fillRect(6, 3, 1, 5); x.fillRect(7, 7, 3, 1); x.fillRect(11, 12, 1, 4);
    dots(x, th.rockDark, 6); dots(x, th.rockLight, 4);
  };
  Tl.rock = mk(rockBase);
  Tl.rockTop = mk(x => { rockBase(x); x.fillStyle = th.grass; x.fillRect(0, 0, 16, 3); for (let i = 0; i < 16; i += 2) x.fillRect(i, 3, 1, 1 + ((R() * 2) | 0)); x.fillStyle = th.grassLight; x.fillRect(0, 0, 16, 1); });
  Tl.brick = mk(x => {
    x.fillStyle = '#b8452f'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#e0705a'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 8, 16, 1);
    x.fillStyle = '#5a1e18'; x.fillRect(0, 7, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(7, 0, 1, 7); x.fillRect(15, 0, 1, 7); x.fillRect(3, 8, 1, 7); x.fillRect(11, 8, 1, 7);
    x.fillStyle = '#9a3424'; x.fillRect(1, 5, 5, 1); x.fillRect(9, 5, 5, 1); x.fillRect(5, 13, 5, 1);
  });
  Tl.stone = mk(x => {
    x.fillStyle = th.stone; x.fillRect(0, 0, 16, 16); x.fillStyle = mix(th.stone, '#ffffff', 0.35); x.fillRect(0, 0, 16, 2); x.fillRect(0, 0, 2, 16);
    x.fillStyle = mix(th.stone, '#000000', 0.4); x.fillRect(0, 14, 16, 2); x.fillRect(14, 0, 2, 16); x.fillStyle = '#1d1a24'; x.fillRect(0, 15, 16, 1); x.fillRect(15, 0, 1, 16);
    dots(x, mix(th.stone, '#000000', 0.2), 6, 3, 13);
  });
  const CLOUD = ['...XXX....', '..X...X...', '.X.XX..XX.', '.X..X....X', '..XX..XXX.'];
  Tl.q = [0, 1, 2].map(f => mk(x => {
    x.fillStyle = ['#e8b53a', '#f2c450', '#ffd868'][f]; x.fillRect(0, 0, 16, 16);
    x.fillStyle = '#fff0a8'; x.fillRect(1, 1, 14, 1); x.fillRect(1, 1, 1, 14);
    x.fillStyle = '#b07a20'; x.fillRect(1, 14, 14, 1); x.fillRect(14, 1, 1, 14);
    x.fillStyle = '#5a3410'; x.strokeStyle = '#5a3410'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16);
    x.fillStyle = '#7a4a14'; x.fillRect(2, 2, 1, 1); x.fillRect(13, 2, 1, 1); x.fillRect(2, 13, 1, 1); x.fillRect(13, 13, 1, 1);
    CLOUD.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === 'X') { x.fillStyle = '#9a5a14'; x.fillRect(3 + i, 6 + j, 1, 1); x.fillStyle = '#fff6c8'; x.fillRect(3 + i, 5 + j, 1, 1); } });
    CLOUD.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === 'X') { x.fillStyle = '#9a5a14'; x.fillRect(3 + i, 6 + j, 1, 1); } });
  }));
  Tl.used = mk(x => {
    x.fillStyle = '#7a5a3a'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#3a2a1a'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16);
    x.fillStyle = '#9a7a54'; x.fillRect(1, 1, 14, 1); x.fillStyle = '#3a2a1a'; [[3, 3], [12, 3], [3, 12], [12, 12]].forEach(p => x.fillRect(p[0], p[1], 1, 1));
  });
  Tl.plank = mk(x => {
    x.fillStyle = '#5a1e18'; x.fillRect(0, 0, 16, 6); x.fillStyle = '#c0452f'; x.fillRect(0, 1, 16, 4); x.fillStyle = '#e8805a'; x.fillRect(0, 1, 16, 1);
    x.fillStyle = '#5a1e18'; x.fillRect(7, 1, 1, 4); x.fillStyle = '#f2c14e'; x.fillRect(2, 2, 2, 2); x.fillRect(11, 2, 2, 2);
    x.fillStyle = 'rgba(90,30,24,0.8)'; x.fillRect(3, 6, 1, 3); x.fillRect(12, 6, 1, 3);
  });
  Tl.spike = mk(x => {
    for (let i = 0; i < 4; i++) {
      const bx = i * 4;
      for (let yy = 0; yy < 9; yy++) { const w = Math.max(1, Math.round((yy + 1) * 4 / 9)); const l = bx + 2 - Math.ceil(w / 2); x.fillStyle = '#1d1a24'; x.fillRect(l - 0, 7 + yy, w, 1); if (w > 2) { x.fillStyle = yy < 3 ? '#f4ecd8' : '#c8b88a'; x.fillRect(l + 1, 7 + yy, w - 2, 1); } }
    }
    x.fillStyle = '#5a4a2a'; x.fillRect(0, 15, 16, 1);
  });
  return Tl;
}

// ---------- 視差背景 ----------
function buildBG(th, seed) {
  const R = rng(seed), bg = {};
  const sky = cv(1, 180), sx = sky.getContext('2d'); const bands = 14;
  for (let i = 0; i < bands; i++) { sx.fillStyle = mix(th.skyTop, th.skyBot, i / (bands - 1)); sx.fillRect(0, Math.floor(i * 150 / bands), 1, Math.ceil(150 / bands) + 1); }
  sx.fillStyle = th.skyBot; sx.fillRect(0, 150, 1, 30); bg.sky = sky;
  const sun = cv(48, 48), su = sun.getContext('2d');
  su.globalAlpha = 0.18; pcircle(su, 24, 24, 22, th.sun); su.globalAlpha = 0.35; pcircle(su, 24, 24, 15, th.sun); su.globalAlpha = 1; pcircle(su, 24, 24, 10, th.sun);
  bg.sun = sun;
  function ridge(w, h, col, base, waves, pines) {
    const c = cv(w, h), x = c.getContext('2d'); const ph = waves.map(() => R() * 6.28); const hs = [];
    for (let i = 0; i < w; i++) { let v = base; waves.forEach(([k, a], j) => { v += a * (1 - Math.abs(Math.sin(Math.PI * k * i / w + ph[j]))) - a * 0.5; }); hs.push(Math.round(v)); }
    for (let i = 0; i < w; i++) {
      const top = h - hs[i]; x.fillStyle = col; x.fillRect(i, top, 1, h - top);
      const prev = hs[(i + w - 1) % w];
      if (hs[i] > prev) { x.fillStyle = mix(col, '#ffffff', 0.22); x.fillRect(i, top, 1, 3); }
      else if (hs[i] < prev) { x.fillStyle = mix(col, '#000000', 0.12); x.fillRect(i, top, 1, 2); }
    }
    if (pines) { x.fillStyle = mix(col, '#000000', 0.3); for (let i = 0; i < w; i += 3) if (R() < 0.35) { const top = h - hs[i]; const ph2 = 3 + ((R() * 4) | 0); for (let k = 0; k < ph2; k++) x.fillRect(i - (k >> 1), top - ph2 + k + 1, 1 + (k >> 1) * 2, 1); } }
    x.globalCompositeOperation = 'source-atop';
    for (let b = 0; b < 4; b++) { x.globalAlpha = 0.14; x.fillStyle = th.skyBot; x.fillRect(0, h - 12 - b * 12, w, 12 + b * 12); }
    return c;
  }
  bg.far = ridge(640, 110, th.far, 64, [[1, 20], [2, 14], [3, 18], [5, 8], [9, 4]], false);
  bg.mid = ridge(512, 120, th.mid, 56, [[1, 10], [2, 18], [4, 10], [7, 5]], true);
  function cloudBand(w, h, col, shade, n) {
    const c = cv(w, h), x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, h - 9, w, 9);
    for (let i = 0; i < n; i++) { const cx = R() * w, cy = h - 9 - R() * 10, r = 5 + R() * 11; for (const o of [-w, 0, w]) pcircle(x, Math.round(cx + o), Math.round(cy), Math.round(r), col); }
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = shade; x.fillRect(0, h - 5, w, 5);
    return c;
  }
  bg.cloud1 = cloudBand(512, 40, th.cloud, th.cloudShade, 26);
  bg.cloud2 = cloudBand(512, 36, mix(th.cloud, '#ffffff', 0.35), th.cloud, 18);
  const near = cv(480, 90), nx = near.getContext('2d'); nx.fillStyle = th.near; nx.fillRect(0, 72, 480, 18);
  let px = 0;
  while (px < 480) {
    const hgt = 22 + R() * 40, wd = hgt * 0.5;
    for (const o of [0, -480, 480]) {
      const cx = Math.round(px + o);
      for (let t = 0; t < 4; t++) {
        const ty = 74 - hgt + t * hgt * 0.22, tw = wd * (0.35 + t * 0.2);
        for (let r = 0; r < hgt * 0.3; r++) { const ww = Math.round(tw * r / (hgt * 0.3)); nx.fillStyle = th.near; nx.fillRect(cx - ww, Math.round(ty + r), ww * 2 + 1, 1); }
      }
    }
    px += 8 + R() * 16;
  }
  bg.near = near;
  return bg;
}

// ---------- 背景裝飾 ----------
const DecorCache = {};
function decorSpr(kind, th, ti) {
  const key = kind + ti; if (DecorCache[key]) return DecorCache[key];
  let c, x;
  const dark = mix(th.tree, '#000000', 0.25), light = mix(th.tree, '#ffffff', 0.15);
  if (kind === 'pine' || kind === 'pine2') {
    const H = kind === 'pine' ? 46 : 34; c = cv(28, H); x = c.getContext('2d');
    x.fillStyle = '#5a3418'; x.fillRect(13, H - 12, 3, 12); x.fillStyle = '#3a2210'; x.fillRect(15, H - 12, 1, 12);
    for (let t = 0; t < 3; t++) {
      const ty = 2 + t * (H - 14) / 3, h = (H - 10) / 2.2, wmax = 6 + t * 3.5;
      for (let r = 0; r < h; r++) { const w = Math.round(wmax * r / h); x.fillStyle = dark; x.fillRect(14 - w, Math.round(ty + r), w * 2 + 1, 1); x.fillStyle = th.tree; x.fillRect(14 - w, Math.round(ty + r), w + 1, 1); x.fillStyle = light; x.fillRect(14 - w, Math.round(ty + r), 1, 1); }
    }
  } else if (kind === 'bush') {
    c = cv(26, 12); x = c.getContext('2d'); pcircle(x, 7, 7, 5, dark); pcircle(x, 14, 5, 6, dark); pcircle(x, 20, 7, 5, dark);
    pcircle(x, 7, 6, 4, th.grass); pcircle(x, 14, 5, 5, th.grass); pcircle(x, 19, 6, 4, th.grass); x.fillStyle = th.grassLight; x.fillRect(11, 1, 4, 1); x.fillRect(5, 3, 3, 1);
  } else if (kind === 'rock') {
    c = cv(18, 10); x = c.getContext('2d'); pcircle(x, 9, 9, 8, th.rockDark); pcircle(x, 8, 8, 7, th.rock); x.fillStyle = th.rockLight; x.fillRect(5, 3, 5, 1); x.fillRect(4, 4, 2, 2);
    x.clearRect(0, 10, 18, 10);
  } else if (kind === 'lantern') {
    c = cv(12, 22); x = c.getContext('2d'); const g = '#8a8a90', gd = '#4a4a54';
    x.fillStyle = gd; x.fillRect(1, 20, 10, 2); x.fillStyle = g; x.fillRect(4, 13, 4, 7); x.fillRect(2, 11, 8, 2);
    x.fillStyle = gd; x.fillRect(2, 6, 8, 5); x.fillStyle = '#ffcf6a'; x.fillRect(4, 7, 4, 3); x.fillStyle = g; x.fillRect(0, 4, 12, 2); x.fillRect(3, 2, 6, 2); x.fillRect(5, 0, 2, 2);
  } else if (kind === 'bamboo') {
    c = cv(16, 48); x = c.getContext('2d');
    [[3, 48], [8, 40], [12, 44]].forEach(([bx, h]) => { x.fillStyle = '#4a8a3a'; x.fillRect(bx, 48 - h, 2, h); x.fillStyle = '#2a5a2a'; for (let y = 48 - h + 6; y < 48; y += 8) x.fillRect(bx, y, 2, 1); x.fillStyle = '#6ab04a'; x.fillRect(bx + 2, 48 - h + 4, 3, 1); x.fillRect(bx - 3, 48 - h + 12, 3, 1); });
  } else if (kind === 'tuft') {
    c = cv(8, 5); x = c.getContext('2d'); x.fillStyle = th.grassDark; [[1, 2], [3, 0], [5, 1], [7, 3]].forEach(([i, y]) => x.fillRect(i, y, 1, 5 - y)); x.fillStyle = th.grassLight; x.fillRect(3, 0, 1, 1);
  } else { // stele 石碑
    c = cv(12, 18); x = c.getContext('2d'); x.fillStyle = '#4a4a54'; x.fillRect(0, 15, 12, 3); x.fillStyle = '#7a7a84'; x.fillRect(2, 2, 8, 13); x.fillRect(3, 0, 6, 2);
    x.fillStyle = '#4a4a54'; for (let y = 4; y < 13; y += 3) x.fillRect(4, y, 4, 1);
  }
  DecorCache[key] = c; return c;
}

// ---------- 牌坊（關卡終點）----------
function drawGate(ctx, x, y) {
  x = Math.round(x); y = Math.round(y);
  const K = '#1d1a24';
  ctx.fillStyle = '#5c5c6a'; ctx.fillRect(x - 27, y - 4, 12, 4); ctx.fillRect(x + 15, y - 4, 12, 4);
  [x - 24, x + 18].forEach(px => { ctx.fillStyle = K; ctx.fillRect(px - 1, y - 52, 8, 48); ctx.fillStyle = '#c8372d'; ctx.fillRect(px, y - 52, 6, 48); ctx.fillStyle = '#e8705a'; ctx.fillRect(px, y - 52, 1, 48); });
  ctx.fillStyle = K; ctx.fillRect(x - 31, y - 47, 62, 8); ctx.fillStyle = '#c8372d'; ctx.fillRect(x - 30, y - 46, 60, 6); ctx.fillStyle = '#f2c14e'; ctx.fillRect(x - 30, y - 44, 60, 1);
  ctx.fillStyle = K; ctx.fillRect(x - 12, y - 41, 24, 12); ctx.fillStyle = '#f2c14e'; ctx.fillRect(x - 11, y - 40, 22, 10); ctx.fillStyle = '#8e2a1e'; ctx.fillRect(x - 7, y - 37, 3, 4); ctx.fillRect(x + 4, y - 37, 3, 4);
  for (let r = 0; r < 8; r++) { const w = 30 + r; ctx.fillStyle = r === 7 ? K : (r % 2 ? '#2f6f8a' : '#3e8aa8'); ctx.fillRect(x - w, y - 58 + r, w * 2, 1); }
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(x - 40, y - 54, 4, 2); ctx.fillRect(x + 36, y - 54, 4, 2); ctx.fillRect(x - 33, y - 59, 66, 1);
}
// ---------- 旗幟（存檔點）----------
function drawFlag(ctx, x, y, active, t) {
  x = Math.round(x); y = Math.round(y);
  ctx.fillStyle = '#5c5c6a'; ctx.fillRect(x - 3, y - 3, 8, 3);
  ctx.fillStyle = '#5a3418'; ctx.fillRect(x, y - 34, 2, 31); ctx.fillStyle = '#f2c14e'; ctx.fillRect(x - 1, y - 36, 4, 2);
  const col = active ? '#c8372d' : '#6a6a7a', trim = active ? '#f2c14e' : '#8a8a9a';
  for (let i = 0; i < 12; i++) { const wv = Math.round(Math.sin(t * 0.15 + i * 0.5) * (active ? 1.5 : 0.5)); ctx.fillStyle = col; ctx.fillRect(x + 2 + i, y - 33 + wv, 1, 10 - (i >> 2)); ctx.fillStyle = trim; ctx.fillRect(x + 2 + i, y - 33 + wv + 9 - (i >> 2), 1, 1); }
  if (active) { ctx.fillStyle = '#f2c14e'; ctx.fillRect(x + 6, y - 30, 3, 3); }
}
// ---------- 金霞古剎 ----------
function drawTemple(ctx, x, y, t, glow) {
  x = Math.round(x); y = Math.round(y);
  const K = '#1d1a24', RED = '#c8372d', DR = '#8e2a1e', TEAL = '#2f6f8a', TL = '#3e8aa8', GOLD = '#f2c14e';
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 12; i++) {
    const a = t * 0.004 + i * Math.PI / 6; ctx.globalAlpha = 0.08 + glow * 0.1;
    ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.moveTo(x, y - 70);
    ctx.lineTo(x + Math.cos(a) * 260, y - 70 + Math.sin(a) * 260); ctx.lineTo(x + Math.cos(a + 0.18) * 260, y - 70 + Math.sin(a + 0.18) * 260); ctx.fill();
  }
  ctx.globalAlpha = 0.5 + glow * 0.3; ctx.drawImage(SPR.glow, x - 70, y - 140, 140, 140);
  ctx.restore();
  ctx.fillStyle = '#5c5c6a'; ctx.fillRect(x - 76, y - 8, 152, 8); ctx.fillStyle = '#8a8a96'; ctx.fillRect(x - 76, y - 8, 152, 2);
  ctx.fillStyle = '#7a7a86'; ctx.fillRect(x - 20, y - 4, 40, 4);
  ctx.fillStyle = DR; ctx.fillRect(x - 60, y - 50, 120, 42);
  ctx.fillStyle = GOLD; for (const wx of [-48, 30]) { ctx.fillRect(x + wx, y - 40, 18, 18); ctx.fillStyle = DR; for (let i = 0; i < 18; i += 4) { ctx.fillRect(x + wx + i, y - 40, 1, 18); ctx.fillRect(x + wx, y - 40 + i, 18, 1); } ctx.fillStyle = GOLD; }
  const dg = 0.6 + Math.sin(t * 0.08) * 0.2 + glow * 0.3; ctx.fillStyle = K; ctx.fillRect(x - 14, y - 44, 28, 36);
  ctx.globalAlpha = Math.min(1, dg); ctx.fillStyle = '#ffe9a0'; ctx.fillRect(x - 12, y - 42, 24, 34); ctx.globalAlpha = 1;
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(x - 1, y - 42, 2, 34);
  [-60, -26, 20, 54].forEach(px => { ctx.fillStyle = K; ctx.fillRect(x + px - 1, y - 52, 8, 44); ctx.fillStyle = RED; ctx.fillRect(x + px, y - 52, 6, 44); ctx.fillStyle = '#e8705a'; ctx.fillRect(x + px, y - 52, 1, 44); });
  for (let r = 0; r < 12; r++) { const w = 70 + r * 1.6 + (r > 9 ? 4 : 0); ctx.fillStyle = r === 11 ? K : (r % 2 ? TEAL : TL); ctx.fillRect(Math.round(x - w), y - 64 + r, Math.round(w * 2), 1); }
  ctx.fillStyle = GOLD; ctx.fillRect(x - 70, y - 65, 140, 2); ctx.fillRect(x - 92, y - 58, 6, 3); ctx.fillRect(x + 86, y - 58, 6, 3); ctx.fillRect(x - 94, y - 61, 3, 3); ctx.fillRect(x + 91, y - 61, 3, 3);
  ctx.fillStyle = DR; ctx.fillRect(x - 40, y - 86, 80, 22); ctx.fillStyle = K; ctx.fillRect(x - 13, y - 84, 26, 14); ctx.fillStyle = GOLD; ctx.fillRect(x - 12, y - 83, 24, 12);
  ctx.fillStyle = DR; ctx.fillRect(x - 8, y - 80, 6, 6); ctx.fillRect(x + 2, y - 80, 6, 6);
  [-40, 34].forEach(px => { ctx.fillStyle = RED; ctx.fillRect(x + px, y - 86, 6, 22); });
  for (let r = 0; r < 12; r++) { const w = 46 + r * 1.8 + (r > 9 ? 4 : 0); ctx.fillStyle = r === 11 ? K : (r % 2 ? TEAL : TL); ctx.fillRect(Math.round(x - w), y - 98 + r, Math.round(w * 2), 1); }
  ctx.fillStyle = GOLD; ctx.fillRect(x - 46, y - 99, 92, 2); ctx.fillRect(x - 68, y - 92, 6, 3); ctx.fillRect(x + 62, y - 92, 6, 3);
  ctx.fillRect(x - 50, y - 104, 4, 6); ctx.fillRect(x + 46, y - 104, 4, 6); ctx.fillRect(x - 3, y - 108, 6, 9); ctx.fillRect(x - 1, y - 112, 2, 4);
}
