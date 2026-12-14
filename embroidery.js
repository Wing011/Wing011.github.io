/**
 * 蘇繡風．江南田園 — 即時絲線刺繡動畫畫布引擎
 * 支援：
 * 1. 逐針自動刺繡過程（由空白亞麻布一針針繡出全圖 + 動態銀針與絲線拉曳）
 * 2. 活過來的蘇繡動態（微風稻浪、低頭吃草小水牛、嫋嫋炊煙、細微視差）
 * 3. 滑鼠親手刺繡畫筆（拖曳即可在亞麻布上親手繡出帶光澤走針）
 */

class SuzhouEmbroideryCanvas {
  constructor(canvas, fxCanvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.fxCanvas = fxCanvas;
    this.fxCtx = fxCanvas.getContext("2d");
    this.onStitchStep = options.onStitchStep || null;
    this.onProgressChange = options.onProgressChange || null;

    this.width = 1280;
    this.height = 720;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.fxCanvas.width = this.width;
    this.fxCanvas.height = this.height;

    this.linenPatternCanvas = this.createLinenTexture();
    this.time = 0;
    this.pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.stitchRipples = [];
    this.buffaloNudge = 0;

    // 逐針自動刺繡狀態
    this.isStitching = true;
    this.stitchProgress = 0; // 0 ~ 1
    this.stitchDuration = 15.5; // 秒
    this.needleCyclePhase = 0;
    this.lastPlungeCount = 0;
    this.activeNeedle = {
      visible: false,
      x: 640,
      y: 360,
      prevX: 620,
      prevY: 360,
      color: "#dfaba0",
      stageLabel: "準備穿針引線"
    };

    // 使用者親手刺繡畫筆狀態
    this.handStitchMode = false;
    this.isDrawingHandStitch = false;
    this.handThreadColor = "#d8a9a1";
    this.userStitches = []; // { x1, y1, x2, y2, color }
    this.lastHandPoint = null;
    this.handNeedlePos = null;

    // 預先生成穩定的稻穗與飛鳥
    this.riceStalks = this.generateRiceStalks();
    this.birds = [
      { x: 240, y: 155, speed: 12, wingPhase: 0.4, scale: 0.9 },
      { x: 292, y: 138, speed: 13.5, wingPhase: 1.7, scale: 0.72 },
      { x: 332, y: 164, speed: 11.4, wingPhase: 2.9, scale: 0.65 }
    ];
    this.smokeSeeds = Array.from({ length: 18 }, (_, i) => ({
      offset: i / 18,
      drift: (Math.sin(i * 1.9) * 0.5 + 0.5) * 14
    }));
  }

  // 建立天然粗紋亞麻布底紋（離屏快取）
  createLinenTexture() {
    const off = document.createElement("canvas");
    off.width = this.width;
    off.height = this.height;
    const c = off.getContext("2d");

    const bgGrad = c.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, "#ede2d2");
    bgGrad.addColorStop(0.45, "#e9dcc9");
    bgGrad.addColorStop(1, "#e2d3bc");
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, this.width, this.height);

    c.lineWidth = 1;
    for (let y = 0; y < this.height; y += 4) {
      c.strokeStyle = y % 8 === 0 ? "rgba(148, 126, 98, 0.09)" : "rgba(255, 250, 240, 0.14)";
      c.beginPath();
      c.moveTo(0, y + 0.5);
      c.lineTo(this.width, y + 0.5);
      c.stroke();
    }
    for (let x = 0; x < this.width; x += 4) {
      c.strokeStyle = x % 8 === 0 ? "rgba(138, 118, 90, 0.085)" : "rgba(255, 250, 240, 0.11)";
      c.beginPath();
      c.moveTo(x + 0.5, 0);
      c.lineTo(x + 0.5, this.height);
      c.stroke();
    }

    for (let i = 0; i < 420; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 19341.2123) % 1;
      const px = Math.abs(x) * this.width;
      const py = Math.abs(y) * this.height;
      const horizontal = i % 2 === 0;
      const len = 8 + (i % 18);
      c.strokeStyle = i % 3 === 0 ? "rgba(126, 104, 78, 0.12)" : "rgba(255, 248, 236, 0.18)";
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(horizontal ? px + len : px, horizontal ? py : py + len);
      c.stroke();
    }

    return off;
  }

  generateRiceStalks() {
    const layers = [
      { yBase: 412, ySpan: 48, count: 115, colors: ["#9bb092", "#b3c2a4", "#d8c796"], len: 18 },
      { yBase: 468, ySpan: 56, count: 135, colors: ["#d7c28d", "#c7b37f", "#9fb394"], len: 22 },
      { yBase: 534, ySpan: 64, count: 155, colors: ["#dfca95", "#cbb57c", "#95aa8b"], len: 26 },
      { yBase: 612, ySpan: 76, count: 165, colors: ["#8ca384", "#b2c1a0", "#d9c28a"], len: 30 }
    ];

    return layers.map((layer, layerIdx) => {
      const items = [];
      for (let i = 0; i < layer.count; i++) {
        const u = i / layer.count;
        const x = -30 + u * (this.width + 60) + Math.sin(i * 3.7 + layerIdx) * 8;
        const curveY = Math.sin(u * Math.PI * 2.2 + layerIdx * 1.1) * 16;
        const y = layer.yBase + curveY + ((i * 29) % layer.ySpan);
        items.push({
          x,
          y,
          len: layer.len + ((i * 13) % 9),
          color: layer.colors[i % layer.colors.length],
          phase: u * 6.5 + layerIdx * 0.9,
          tilt: -0.22 + ((i % 7) - 3) * 0.05
        });
      }
      return items;
    });
  }

  // 控制自動逐針刺繡
  startStitchReplay() {
    this.isStitching = true;
    this.stitchProgress = 0;
    this.needleCyclePhase = 0;
    this.lastPlungeCount = 0;
    this.notifyProgress();
  }

  finishStitchNow() {
    this.isStitching = false;
    this.stitchProgress = 1;
    this.activeNeedle.visible = false;
    this.notifyProgress();
  }

  setHandStitchMode(enabled) {
    this.handStitchMode = enabled;
    if (!enabled) {
      this.isDrawingHandStitch = false;
      this.lastHandPoint = null;
      this.handNeedlePos = null;
    }
  }

  setHandThreadColor(color) {
    this.handThreadColor = color;
  }

  clearUserStitches() {
    this.userStitches = [];
  }

  beginHandStitch(normX, normY) {
    if (!this.handStitchMode) return;
    this.isDrawingHandStitch = true;
    const x = normX * this.width;
    const y = normY * this.height;
    this.lastHandPoint = { x, y };
    this.handNeedlePos = { x, y, prevX: x - 12, prevY: y - 4 };
  }

  moveHandStitch(normX, normY) {
    if (!this.handStitchMode || !this.isDrawingHandStitch || !this.lastHandPoint) return false;
    const x = normX * this.width;
    const y = normY * this.height;
    const dist = Math.hypot(x - this.lastHandPoint.x, y - this.lastHandPoint.y);

    this.handNeedlePos = {
      x,
      y,
      prevX: this.lastHandPoint.x,
      prevY: this.lastHandPoint.y
    };

    // 每移動約 14px 落下一針真實走針線段
    if (dist >= 14) {
      this.userStitches.push({
        x1: this.lastHandPoint.x,
        y1: this.lastHandPoint.y,
        x2: x,
        y2: y,
        color: this.handThreadColor
      });
      this.lastHandPoint = { x, y };
      return true;
    }
    return false;
  }

  endHandStitch() {
    this.isDrawingHandStitch = false;
    this.lastHandPoint = null;
    this.handNeedlePos = null;
  }

  setPointerNormalized(nx, ny) {
    this.pointer.targetX = Math.max(-1, Math.min(1, nx));
    this.pointer.targetY = Math.max(-1, Math.min(1, ny));
  }

  addStitchRipple(normX, normY) {
    const x = normX * this.width;
    const y = normY * this.height;
    this.stitchRipples.push({
      x,
      y,
      age: 0,
      maxAge: 1.8,
      color: Math.random() > 0.5 ? "#d8a9a1" : "#d9be84"
    });

    if (x > 170 && x < 480 && y > 470 && y < 660) {
      this.buffaloNudge = 1.0;
    }
  }

  stageRatio(start, end) {
    if (this.stitchProgress <= start) return 0;
    if (this.stitchProgress >= end) return 1;
    return (this.stitchProgress - start) / (end - start);
  }

  notifyProgress() {
    if (!this.onProgressChange) return;
    this.onProgressChange({
      isStitching: this.isStitching,
      progress: this.stitchProgress,
      stageLabel: this.isStitching ? this.activeNeedle.stageLabel : "繡品已完成，微風甦醒中"
    });
  }

  // 繪製鎖邊繡（Blanket Stitch）支援進度截斷 0~1
  drawBlanketStitch(ctx, points, color = "rgba(116, 98, 78, 0.58)", tickLen = 7, spacing = 12, progress = 1) {
    if (progress <= 0 || points.length < 2) return null;
    const maxSeg = Math.max(1, Math.floor((points.length - 1) * progress));
    const slicePts = points.slice(0, maxSeg + 1);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.45;
    ctx.lineCap = "round";

    ctx.beginPath();
    slicePts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    let tip = slicePts[slicePts.length - 1];
    let prevTip = slicePts[Math.max(0, slicePts.length - 2)];

    for (let i = 0; i < slicePts.length - 1; i++) {
      const p1 = slicePts[i];
      const p2 = slicePts[i + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) continue;
      const steps = Math.max(1, Math.floor(dist / spacing));
      const nx = -dy / dist;
      const ny = dx / dist;

      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const bx = p1.x + dx * t;
        const by = p1.y + dy * t;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + nx * tickLen, by + ny * tickLen);
        ctx.stroke();
      }
    }
    ctx.restore();
    return { x: tip.x, y: tip.y, prevX: prevTip.x, prevY: prevTip.y };
  }

  drawSilkThread(ctx, x1, y1, x2, y2, color, width = 2.1, sheen = 0.25) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    if (sheen > 0) {
      ctx.strokeStyle = `rgba(255, 250, 238, ${sheen})`;
      ctx.lineWidth = Math.max(0.7, width * 0.36);
      ctx.beginPath();
      ctx.moveTo(x1 + (x2 - x1) * 0.2, y1 + (y2 - y1) * 0.2);
      ctx.lineTo(x1 + (x2 - x1) * 0.68, y1 + (y2 - y1) * 0.68);
      ctx.stroke();
    }
  }

  setNeedleTip(x, y, prevX, prevY, color, stageLabel) {
    this.activeNeedle.visible = true;
    this.activeNeedle.x = x;
    this.activeNeedle.y = y;
    this.activeNeedle.prevX = prevX;
    this.activeNeedle.prevY = prevY;
    this.activeNeedle.color = color;
    this.activeNeedle.stageLabel = stageLabel;
  }

  render(dt, showProcedural = true) {
    this.time += dt;

    // 推進自動刺繡進度
    if (showProcedural && this.isStitching) {
      this.stitchProgress = Math.min(1, this.stitchProgress + dt / this.stitchDuration);
      this.needleCyclePhase += dt * 11.5;

      const plungeCount = Math.floor(this.needleCyclePhase / (Math.PI * 2));
      if (plungeCount > this.lastPlungeCount) {
        this.lastPlungeCount = plungeCount;
        if (this.onStitchStep) {
          this.onStitchStep(this.stitchProgress);
        }
      }

      if (this.stitchProgress >= 1) {
        this.isStitching = false;
        this.activeNeedle.visible = false;
      }
      this.notifyProgress();
    }

    // 刺繡進行中降低視差幅度，讓下針點穩固如繃在繡架上；完成後視差完整甦醒
    const aliveFactor = this.isStitching ? 0.18 : 1.0;
    const autoX = Math.sin(this.time * 0.35) * 0.16 * aliveFactor;
    const autoY = Math.cos(this.time * 0.27) * 0.1 * aliveFactor;
    this.pointer.x += (this.pointer.targetX * aliveFactor + autoX - this.pointer.x) * 0.05;
    this.pointer.y += (this.pointer.targetY * aliveFactor + autoY - this.pointer.y) * 0.05;
    this.buffaloNudge = Math.max(0, this.buffaloNudge - dt * 0.7);

    if (showProcedural) {
      this.drawMainScene();
    }
    this.drawFxOverlay(dt, !showProcedural);
  }

  drawMainScene() {
    const ctx = this.ctx;
    const px = this.pointer.x;
    const py = this.pointer.y;

    this.activeNeedle.visible = false;

    // 1. 天然亞麻布底
    ctx.drawImage(this.linenPatternCanvas, 0, 0);

    // 階段進度
    const pSun = this.stageRatio(0.0, 0.14);
    const pSky = this.stageRatio(0.14, 0.28);
    const pMtn1 = this.stageRatio(0.28, 0.39);
    const pMtn2 = this.stageRatio(0.39, 0.49);
    const pTerrace = this.stageRatio(0.49, 0.72);
    const pCottage = this.stageRatio(0.72, 0.84);
    const pBuffalo = this.stageRatio(0.84, 0.95);
    const pBorder = this.stageRatio(0.95, 1.0);

    // 2. 藕粉天空平針
    if (pSky > 0) {
      this.drawEmbroideredSky(ctx, px * 4, py * 3, pSky);
    }

    // 3. 一輪夕陽（螺旋絲線繡）
    if (pSun > 0) {
      this.drawEmbroideredSun(ctx, 885 - px * 8, 182 - py * 5, pSun);
    }

    // 4. 飛鳥（天空繡完後出現）
    if (pSky > 0.75) {
      this.drawEmbroideredBirds(ctx, px * 10, py * 6, (pSky - 0.75) / 0.25);
    }

    // 5. 霧藍遠山
    if (pMtn1 > 0) {
      this.drawMountainLayer(ctx, 295, 76, "#9fb2be", "#8399a8", px * 10, py * 5, 0.3, pMtn1, "遠山霧藍斜針");
    }
    if (pMtn2 > 0) {
      this.drawMountainLayer(ctx, 338, 62, "#879ca9", "#6f8696", px * 16, py * 7, 1.8, pMtn2, "近山緞面走針");
    }

    // 6. 層疊梯田稻浪
    if (pTerrace > 0) {
      this.drawTerracedFields(ctx, px, py, pTerrace);
    }

    // 7. 江南白牆黛瓦農舍與炊煙
    if (pCottage > 0) {
      this.drawCottageAndSmoke(ctx, 910 - px * 24, 342 - py * 11, pCottage);
    }

    // 8. 低頭吃草的小水牛（前景放大呈現）
    if (pBuffalo > 0) {
      this.drawWaterBuffalo(ctx, 328 - px * 32, 548 - py * 14, pBuffalo, 1.38);
    }

    // 9. 外框鎖邊繡收邊
    if (pBorder > 0) {
      this.drawForegroundBorder(ctx, pBorder);
    }

    // 10. 使用者親手繡上的自訂絲線
    this.drawUserStitches(ctx);
  }

  drawEmbroideredSky(ctx, ox, oy, progress) {
    ctx.save();
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 390);
    skyGrad.addColorStop(0, `rgba(221, 184, 178, ${0.42 * progress})`);
    skyGrad.addColorStop(0.55, `rgba(236, 214, 184, ${0.38 * progress})`);
    skyGrad.addColorStop(1, "rgba(237, 226, 210, 0.04)");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width * progress, 410);

    const rows = [];
    for (let y = 18; y < 310; y += 11) rows.push(y);
    const totalRows = rows.length;
    const activeFloat = progress * totalRows;
    const completedRows = Math.floor(activeFloat);
    const partial = activeFloat - completedRows;
    const sheenWave = Math.sin(this.time * 0.6) * 60;

    for (let i = 0; i <= Math.min(completedRows, totalRows - 1); i++) {
      const y = rows[i];
      const rowProgress = i < completedRows ? 1 : partial;
      const drawW = this.width * rowProgress;
      const alpha = 0.14 + 0.08 * Math.sin(y * 0.04 + this.time * 0.5);

      ctx.strokeStyle = y < 140 ? `rgba(216, 169, 161, ${alpha})` : `rgba(232, 206, 164, ${alpha})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([28, 12, 44, 16]);
      ctx.lineDashOffset = -ox * 2 + (y % 22) + sheenWave * 0.15;
      ctx.beginPath();
      ctx.moveTo(0, y + oy * 0.4);
      ctx.lineTo(drawW, y + oy * 0.4);
      ctx.stroke();

      if (progress < 1 && i === completedRows) {
        this.setNeedleTip(drawW, y + oy * 0.4, Math.max(0, drawW - 28), y + oy * 0.4, "#d8a9a1", "鋪繡藕粉晚霞平針");
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawEmbroideredSun(ctx, cx, cy, progress) {
    ctx.save();
    const pulse = this.isStitching ? 1 : 1 + Math.sin(this.time * 1.1) * 0.025;
    const maxRadius = 58 * pulse;

    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxRadius * 2.1);
    glow.addColorStop(0, `rgba(235, 192, 165, ${0.42 * progress})`);
    glow.addColorStop(0.55, `rgba(228, 188, 168, ${0.16 * progress})`);
    glow.addColorStop(1, "rgba(228, 188, 168, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, maxRadius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // 由內圈向外圈螺旋繡出夕陽
    const rings = [];
    for (let r = 6; r <= maxRadius; r += 4.2) rings.push(r);
    const ringProgress = Math.min(1, progress / 0.85);
    const activeIdx = ringProgress * rings.length;

    rings.forEach((r, idx) => {
      if (idx > activeIdx) return;
      const frac = idx < Math.floor(activeIdx) ? 1 : activeIdx - Math.floor(activeIdx);
      const ratio = r / maxRadius;
      const color = ratio > 0.65 ? "#dfaba0" : ratio > 0.35 ? "#e5be9e" : "#edd1a6";
      const endAngle = -Math.PI / 2 + Math.PI * 2 * frac;

      ctx.strokeStyle = color;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, endAngle);
      ctx.stroke();

      if (frac > 0.4) {
        ctx.strokeStyle = "rgba(255, 250, 238, 0.34)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 0.6, -Math.PI * 0.78, Math.min(-Math.PI * 0.18, endAngle));
        ctx.stroke();
      }

      if (progress < 0.85 && idx === Math.floor(activeIdx)) {
        const nx = cx + Math.cos(endAngle) * r;
        const ny = cy + Math.sin(endAngle) * r;
        const px = cx + Math.cos(endAngle - 0.3) * r;
        const py = cy + Math.sin(endAngle - 0.3) * r;
        this.setNeedleTip(nx, ny, px, py, color, "盤金螺旋繡夕陽");
      }
    });

    // 外圈細鎖邊點針
    if (progress > 0.85) {
      const dotProg = (progress - 0.85) / 0.15;
      const totalDots = 36;
      const count = Math.floor(totalDots * dotProg);
      ctx.strokeStyle = "rgba(196, 138, 122, 0.55)";
      ctx.lineWidth = 1.3;
      for (let i = 0; i < count; i++) {
        const a = (i / totalDots) * Math.PI * 2;
        const r1 = maxRadius + 1;
        const r2 = maxRadius + 6;
        const x1 = cx + Math.cos(a) * r1;
        const y1 = cy + Math.sin(a) * r1;
        const x2 = cx + Math.cos(a) * r2;
        const y2 = cy + Math.sin(a) * r2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        if (progress < 1 && i === count - 1) {
          this.setNeedleTip(x2, y2, x1, y1, "#d8a9a1", "夕陽外緣鎖邊點針");
        }
      }
    }
    ctx.restore();
  }

  drawEmbroideredBirds(ctx, ox, oy, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#5b6973";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";

    this.birds.forEach((b) => {
      const x = ((b.x + this.time * b.speed) % (this.width + 140)) - 70 - ox;
      const y = b.y + Math.sin(this.time * 1.4 + b.wingPhase) * 6 - oy;
      const flap = Math.sin(this.time * 4.2 + b.wingPhase) * 5 * b.scale;
      const span = 12 * b.scale;

      ctx.beginPath();
      ctx.moveTo(x - span, y - flap);
      ctx.quadraticCurveTo(x - span * 0.4, y - 4 * b.scale, x, y);
      ctx.quadraticCurveTo(x + span * 0.4, y - 4 * b.scale, x + span, y - flap);
      ctx.stroke();
    });
    ctx.restore();
  }

  drawMountainLayer(ctx, baseY, amp, lightColor, darkColor, ox, oy, seed, progress, stageLabel) {
    ctx.save();
    const ridge = [];
    for (let x = -40; x <= this.width + 40; x += 26) {
      const h =
        Math.sin(x * 0.0042 + seed) * amp * 0.58 +
        Math.sin(x * 0.0095 + seed * 2.1) * amp * 0.3 +
        Math.cos(x * 0.0021 - seed) * amp * 0.25;
      ridge.push({ x: x - ox, y: baseY - Math.abs(h) - oy });
    }

    const revealX = -40 + (this.width + 100) * progress;

    ctx.beginPath();
    ridge.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.lineTo(this.width + 60, 480);
    ctx.lineTo(-60, 480);
    ctx.closePath();

    ctx.save();
    ctx.clip();

    // 剪裁至目前走針進度 X
    ctx.beginPath();
    ctx.rect(-60, 0, revealX + 60, this.height);
    ctx.clip();

    ctx.fillStyle = lightColor;
    ctx.globalAlpha = 0.46;
    ctx.fillRect(-60, 0, this.width + 120, 480);
    ctx.globalAlpha = 1;

    const sheenShift = Math.sin(this.time * 0.7 + seed) * 0.12;
    let lastX = -80;
    for (let x = -80; x < Math.min(this.width + 120, revealX + 36); x += 7.5) {
      const topY = baseY - amp - 20;
      const botY = 470;
      const isHighlight = Math.sin(x * 0.025 + seed) > 0.2;
      this.drawSilkThread(
        ctx,
        x - ox,
        topY,
        x - 42 - ox,
        botY,
        isHighlight ? lightColor : darkColor,
        3.2,
        isHighlight ? 0.22 + sheenShift : 0.08
      );
      lastX = x - ox;
    }
    ctx.restore();

    const tip = this.drawBlanketStitch(ctx, ridge, "rgba(92, 114, 128, 0.52)", 6, 15, progress);
    if (progress < 1 && tip) {
      this.setNeedleTip(tip.x, tip.y + 18, lastX - 18, tip.y + 42, darkColor, stageLabel);
    }
    ctx.restore();
  }

  drawTerracedFields(ctx, px, py, progress) {
    const bands = [
      { y: 392, fill: "#a5b79c", border: "#768d6f", parallax: 18, phase: 0.2 },
      { y: 454, fill: "#dfd0a6", border: "#a99364", parallax: 22, phase: 1.4 },
      { y: 522, fill: "#cbb98a", border: "#917d53", parallax: 26, phase: 2.6 },
      { y: 602, fill: "#93a88a", border: "#667c5e", parallax: 30, phase: 3.8 }
    ];

    bands.forEach((band, idx) => {
      const bStart = idx * 0.25;
      const bEnd = (idx + 1) * 0.25;
      const bp = Math.max(0, Math.min(1, (progress - bStart) / (bEnd - bStart)));
      if (bp <= 0) return;

      const ox = px * band.parallax;
      const oy = py * (band.parallax * 0.42);
      const ridge = [];
      for (let x = -40; x <= this.width + 40; x += 32) {
        const u = x / this.width;
        const wave =
          Math.sin(u * Math.PI * 2.2 + idx * 1.1) * 16 +
          Math.sin(this.time * 1.2 + u * 4 + band.phase) * (this.isStitching ? 0.5 : 2.2);
        ridge.push({ x: x - ox, y: band.y + wave - oy });
      }

      const revealX = -40 + (this.width + 100) * bp;

      ctx.save();
      ctx.beginPath();
      ridge.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.lineTo(this.width + 60, this.height + 40);
      ctx.lineTo(-60, this.height + 40);
      ctx.closePath();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = band.fill;
      ctx.fillRect(-60, 0, revealX + 60, this.height + 40);

      const stalks = this.riceStalks[idx];
      const maxStalks = Math.floor(stalks.length * bp);
      let lastStalk = null;
      for (let i = 0; i < maxStalks; i++) {
        const s = stalks[i];
        const sx = s.x - ox;
        const sy = s.y - oy;
        const wind = Math.sin(this.time * 1.85 + s.phase + sx * 0.008) * (this.isStitching ? 1.5 : 6.5);
        const sheen = 0.14 + 0.16 * Math.max(0, Math.sin(this.time * 1.6 + s.phase));
        this.drawSilkThread(
          ctx,
          sx,
          sy + s.len * 0.5,
          sx + wind + s.tilt * s.len,
          sy - s.len * 0.5,
          s.color,
          2.6,
          sheen
        );
        lastStalk = { x: sx, y: sy, color: s.color };
      }
      ctx.restore();

      const tip = this.drawBlanketStitch(ctx, ridge, band.border, 6.5, 13, bp);
      if (bp < 1 && lastStalk) {
        this.setNeedleTip(
          lastStalk.x,
          lastStalk.y,
          (tip ? tip.x : lastStalk.x) - 18,
          lastStalk.y + 16,
          lastStalk.color,
          `繡製第 ${idx + 1} 層梯田稻浪`
        );
      }
      ctx.restore();
    });
  }

  drawCottageAndSmoke(ctx, cx, cy, progress) {
    ctx.save();

    // 1. 白牆（0.0 ~ 0.42）
    const pWall = Math.min(1, progress / 0.42);
    const wallX = cx - 56;
    const wallY = cy + 6;
    const wallW = 136;
    const wallH = 72;

    ctx.fillStyle = "#f4ede0";
    ctx.fillRect(wallX, wallY, wallW * pWall, wallH);

    const wallEndX = wallX + wallW * pWall;
    for (let x = wallX + 4; x < wallEndX - 2; x += 5) {
      this.drawSilkThread(ctx, x, wallY + 2, x, wallY + wallH - 2, "#ebe2d2", 2.2, 0.2);
    }
    if (pWall < 1) {
      this.setNeedleTip(wallEndX, wallY + wallH * 0.5, wallEndX - 10, wallY + 8, "#ebe2d2", "直針繡江南白牆");
    }

    if (pWall >= 1) {
      ctx.strokeStyle = "#8a7f72";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(wallX, wallY, wallW, wallH);

      // 窗與門
      const winX = cx - 24;
      const winY = cy + 28;
      const glowAlpha = 0.72 + Math.sin(this.time * 2.1) * 0.12;
      ctx.fillStyle = `rgba(239, 206, 134, ${glowAlpha})`;
      ctx.fillRect(winX, winY, 28, 24);
      ctx.strokeStyle = "#7a634b";
      ctx.lineWidth = 2;
      ctx.strokeRect(winX, winY, 28, 24);
      ctx.beginPath();
      ctx.moveTo(winX + 14, winY);
      ctx.lineTo(winX + 14, winY + 24);
      ctx.moveTo(winX, winY + 12);
      ctx.lineTo(winX + 28, winY + 12);
      ctx.stroke();

      ctx.fillStyle = "#9d7e62";
      ctx.fillRect(cx + 28, cy + 32, 26, 46);
      ctx.strokeStyle = "#6b5440";
      ctx.strokeRect(cx + 28, cy + 32, 26, 46);
    }

    // 2. 黛瓦屋頂與煙囪（0.42 ~ 0.78）
    if (progress > 0.42) {
      const pRoof = Math.min(1, (progress - 0.42) / 0.36);
      ctx.fillStyle = "#6c747a";
      ctx.fillRect(cx + 54, cy - 44, 15, 28 * pRoof);

      const roofPts = [
        { x: cx - 76, y: cy + 12 },
        { x: cx + 10, y: cy - 36 },
        { x: cx + 98, y: cy + 12 }
      ];
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(roofPts[0].x, roofPts[0].y);
      ctx.lineTo(roofPts[1].x, roofPts[1].y);
      ctx.lineTo(roofPts[2].x, roofPts[2].y);
      ctx.closePath();
      ctx.clip();

      const roofStartX = cx - 72;
      const roofEndX = roofStartX + 168 * pRoof;
      ctx.fillStyle = "#525e66";
      ctx.fillRect(roofStartX - 6, cy - 40, 174 * pRoof, 58);

      for (let x = roofStartX; x <= roofEndX; x += 6.5) {
        const slope = x < cx + 10 ? -12 : 12;
        this.drawSilkThread(ctx, x, cy - 38, x + slope, cy + 16, x % 13 === 0 ? "#65747e" : "#49545c", 2.8, 0.16);
      }
      ctx.restore();

      this.drawBlanketStitch(ctx, roofPts, "#3e484f", 5.5, 11, pRoof);
      if (pRoof < 1) {
        this.setNeedleTip(roofEndX, cy - 8, roofEndX - 16, cy + 8, "#525e66", "斜針繡黛瓦屋簷");
      }
    }

    // 3. 裊裊炊煙（0.78 ~ 1.0）
    if (progress > 0.78) {
      const pSmoke = Math.min(1, (progress - 0.78) / 0.22);
      const chimneyX = cx + 62;
      const chimneyY = cy - 42;
      ctx.lineCap = "round";

      const visibleCount = Math.max(1, Math.floor(this.smokeSeeds.length * pSmoke));
      let smokeTip = null;
      for (let i = 0; i < visibleCount; i++) {
        const seed = this.smokeSeeds[i];
        const t = (seed.offset + this.time * 0.11) % 1;
        const sy = chimneyY - t * 145 * pSmoke;
        const sx = chimneyX + Math.sin(t * 7.5 + this.time * 1.4) * (10 + t * 22) + t * 24;
        const alpha = Math.sin(t * Math.PI) * 0.78;
        const r = 3.2 + t * 7.5;

        ctx.strokeStyle = `rgba(250, 245, 236, ${alpha})`;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0.2, Math.PI * 1.65);
        ctx.stroke();
        smokeTip = { x: sx, y: sy };
      }

      if (pSmoke < 1 && smokeTip) {
        this.setNeedleTip(smokeTip.x, smokeTip.y, chimneyX, chimneyY, "#f6f0e4", "鏈條繡勾勒嫋嫋炊煙");
      }
    }

    ctx.restore();
  }

  drawWaterBuffalo(ctx, bx, by, progress, scale = 1.38) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(scale, scale);
    ctx.translate(-bx, -by);

    const setScaledTip = (x, y, prevX, prevY, color, label) => {
      this.setNeedleTip(
        bx + (x - bx) * scale,
        by + (y - by) * scale,
        bx + (prevX - bx) * scale,
        by + (prevY - by) * scale,
        color,
        label
      );
    };
    // 自然的吃草節奏：低頭啃草 -> 微微抬頭咀嚼 -> 偶爾張望
    const cycle = this.time * 0.65;
    const rawGraze = Math.sin(cycle) * 0.5 + 0.5;
    // 平滑停留於低頭啃草與抬頭咀嚼
    const grazePose = Math.pow(rawGraze, 1.35);
    const alive = this.isStitching ? 0 : 1;
    const nudge = this.buffaloNudge;

    // 頸部俯仰角度與頭部位置
    const headDrop = alive ? grazePose * 19 * (1 - nudge * 0.9) - nudge * 10 : 9;
    const chew = alive ? Math.sin(this.time * 5.8) * (1 - grazePose * 0.35) * 1.9 : 0;
    const breathe = alive ? Math.sin(this.time * 1.9) * 1.6 : 0;
    const earTwitch = alive && (Math.sin(this.time * 1.35) > 0.88 || nudge > 0.1)
      ? Math.sin(this.time * 18) * 0.28
      : 0;
    const tailWag = alive ? Math.sin(this.time * 2.8 + nudge * 7) * (10 + nudge * 12) : 0;

    // 地上柔和草地陰影
    ctx.fillStyle = `rgba(74, 88, 70, ${0.26 * progress})`;
    ctx.beginPath();
    ctx.ellipse(bx + 4, by + 51, 74, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. 遠側前後腿（先畫，色調略深製造立體景深）
    if (progress > 0.35) {
      const pFarLegs = Math.min(1, (progress - 0.35) / 0.25);
      ctx.save();
      ctx.globalAlpha = pFarLegs;
      // 遠側前腿
      this.drawBuffaloLeg(ctx, bx - 22, by + 16, bx - 26, by + 35, bx - 24, by + 49, "#3d4952", "#2c353c", 7.2);
      // 遠側後腿
      this.drawBuffaloLeg(ctx, bx + 26, by + 14, bx + 33, by + 33, bx + 30, by + 49, "#3d4952", "#2c353c", 7.6);
      ctx.restore();
    }

    // 2. 動態尾巴與蓬鬆尾穗（0.45 ~ 0.78）
    if (progress > 0.45) {
      const pTail = Math.min(1, (progress - 0.45) / 0.25);
      ctx.save();
      ctx.globalAlpha = pTail;
      const tailEndX = bx + 72 + tailWag;
      const tailEndY = by + 27 - Math.abs(tailWag) * 0.22;
      ctx.strokeStyle = "#485660";
      ctx.lineWidth = 3.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bx + 56, by - 5 + breathe * 0.4);
      ctx.quadraticCurveTo(bx + 76, by + 6, tailEndX, tailEndY);
      ctx.stroke();

      // 尾端深青絲線毛穗
      for (let t = -2; t <= 2; t++) {
        this.drawSilkThread(
          ctx,
          tailEndX,
          tailEndY,
          tailEndX + t * 2.4 + tailWag * 0.12,
          tailEndY + 11 - Math.abs(t) * 1.4,
          t % 2 === 0 ? "#354048" : "#4b5a64",
          2.0,
          0.16
        );
      }
      ctx.restore();
    }

    // 3. 身體流暢曲線輪廓（肩峰微隆、圓潤垂腹、柔順臀線）
    const pBody = Math.min(1, progress / 0.56);
    const traceBodyPath = () => {
      ctx.beginPath();
      ctx.moveTo(bx - 48, by - 8 + breathe * 0.5);
      // 肩峰與背脊
      ctx.bezierCurveTo(bx - 36, by - 40 + breathe, bx - 4, by - 42 + breathe, bx + 24, by - 32 + breathe * 0.6);
      // 圓潤後臀
      ctx.bezierCurveTo(bx + 52, by - 26, bx + 64, by - 8, bx + 58, by + 12);
      // 柔和肚腹
      ctx.bezierCurveTo(bx + 46, by + 29 - breathe * 0.3, bx - 16, by + 32 - breathe * 0.3, bx - 44, by + 18);
      // 胸口接頸處
      ctx.bezierCurveTo(bx - 56, by + 12, bx - 56, by - 2, bx - 48, by - 8 + breathe * 0.5);
      ctx.closePath();
    };

    ctx.save();
    traceBodyPath();
    ctx.clip();

    const bodyStartX = bx - 60;
    const bodyEndX = bodyStartX + 128 * pBody;
    // 底色漸層（背脊帶暖霧藍，腹底較沉穩）
    const bodyGrad = ctx.createLinearGradient(bx, by - 40, bx, by + 32);
    bodyGrad.addColorStop(0, "#758996");
    bodyGrad.addColorStop(0.55, "#5c6e7b");
    bodyGrad.addColorStop(1, "#485762");
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(bodyStartX, by - 46, 128 * pBody, 84);

    // 隨體態弧度鋪設的緞面走針（上段斜向、下段微彎）
    for (let x = bodyStartX; x <= bodyEndX; x += 4.6) {
      const u = (x - bodyStartX) / 128;
      const slant = -14 + u * 22;
      const col = x % 9.2 < 4.6 ? "#6b7e8c" : "#536470";
      this.drawSilkThread(ctx, x, by - 44, x + slant, by + 34, col, 3.0, 0.2);
    }

    // 背脊夕陽暖藕粉絲線高光（受落日映照的絲光感）
    for (let x = bodyStartX + 10; x <= Math.min(bodyEndX, bx + 48); x += 6.2) {
      this.drawSilkThread(ctx, x, by - 38 + breathe, x - 6, by - 16 + breathe, "rgba(232, 198, 184, 0.42)", 2.2, 0.34);
    }
    ctx.restore();

    if (pBody < 1) {
      setScaledTip(bodyEndX, by - 6, bodyEndX - 14, by + 20, "#6b7e8c", "緞面走針繡小水牛身軀");
    }

    // 4. 近側前後腿（帶小關節與深色牛蹄）
    if (progress > 0.48) {
      const pNearLegs = Math.min(1, (progress - 0.48) / 0.25);
      ctx.save();
      ctx.globalAlpha = pNearLegs;
      const frontStep = alive ? grazePose * 2.5 : 0;
      this.drawBuffaloLeg(ctx, bx - 36, by + 13, bx - 40 - frontStep, by + 34, bx - 38 - frontStep, by + 51, "#556672", "#353f46", 8.4);
      this.drawBuffaloLeg(ctx, bx + 38, by + 11, bx + 44, by + 32, bx + 41, by + 51, "#556672", "#353f46", 8.8);
      ctx.restore();
    }

    // 5. 身體外緣鎖邊繡輪廓
    if (progress > 0.46) {
      const pOut = Math.min(1, (progress - 0.46) / 0.3);
      const bodyOutline = [
        { x: bx - 48, y: by - 8 + breathe * 0.5 },
        { x: bx - 30, y: by - 33 + breathe },
        { x: bx - 4, y: by - 37 + breathe },
        { x: bx + 24, y: by - 31 + breathe * 0.6 },
        { x: bx + 49, y: by - 21 },
        { x: bx + 59, y: by - 2 },
        { x: bx + 55, y: by + 14 },
        { x: bx + 34, y: by + 25 },
        { x: bx + 2, y: by + 27 - breathe * 0.2 },
        { x: bx - 30, y: by + 23 },
        { x: bx - 49, y: by + 11 },
        { x: bx - 48, y: by - 8 + breathe * 0.5 }
      ];
      const tip = this.drawBlanketStitch(ctx, bodyOutline, "rgba(58, 70, 78, 0.72)", 4.2, 11, pOut);
      if (pOut < 1 && tip) {
        setScaledTip(tip.x, tip.y, tip.prevX, tip.prevY, "#404d56", "鎖邊繡勾勒水牛身形");
      }
    }

    // 6. 柔韌頸部、藕粉小頸繩與銅鈴鐺、生動頭部與五官（0.70 ~ 1.0）
    if (progress > 0.7) {
      const pHead = Math.min(1, (progress - 0.7) / 0.3);
      const hx = bx - 64 - headDrop * 0.22;
      const hy = by + 2 + headDrop;
      const headAngle = -0.32 + headDrop * 0.022;

      ctx.save();
      ctx.globalAlpha = pHead;

      // 頸部連接（平滑隨低頭伸展）
      ctx.fillStyle = "#5a6b78";
      ctx.beginPath();
      ctx.moveTo(bx - 42, by - 14 + breathe * 0.5);
      ctx.quadraticCurveTo(bx - 56, by - 8 + headDrop * 0.45, hx + 8, hy - 14);
      ctx.lineTo(hx + 14, hy + 10);
      ctx.quadraticCurveTo(bx - 48, by + 16 + headDrop * 0.3, bx - 34, by + 16);
      ctx.closePath();
      ctx.fill();

      // 頸部絲線走針
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        this.drawSilkThread(
          ctx,
          bx - 42 + t * 4,
          by - 10 + t * 22,
          hx + 8 + t * 4,
          hy - 10 + t * 18,
          i % 2 === 0 ? "#667886" : "#4f606c",
          2.6,
          0.18
        );
      }

      // 溫馨江南藕粉編織小頸繩與搖曳銅鈴鐺
      const ropeX1 = bx - 44;
      const ropeY1 = by - 11 + headDrop * 0.25;
      const ropeX2 = bx - 46;
      const ropeY2 = by + 15 + headDrop * 0.35;
      ctx.strokeStyle = "#cf8f86";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ropeX1, ropeY1);
      ctx.quadraticCurveTo(bx - 52, (ropeY1 + ropeY2) * 0.5 + 3, ropeX2, ropeY2);
      ctx.stroke();

      // 小銅鈴鐺（隨吃草或點擊微微晃動）
      const bellSwing = Math.sin(this.time * 4.5 + nudge * 10) * (2.5 + nudge * 5);
      const bellX = ropeX2 - 3 + bellSwing;
      const bellY = ropeY2 + 6;
      ctx.fillStyle = "#dfb874";
      ctx.strokeStyle = "#9b7a42";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bellX, bellY, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 250, 232, 0.75)";
      ctx.beginPath();
      ctx.arc(bellX - 1.3, bellY - 1.3, 1.3, 0, Math.PI * 2);
      ctx.fill();

      // 頭部群組（旋轉俯仰更自然）
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(headAngle);

      // 遠側小耳朵
      ctx.save();
      ctx.translate(8, -14);
      ctx.rotate(-0.55 - earTwitch * 0.7);
      ctx.fillStyle = "#52626d";
      ctx.beginPath();
      ctx.ellipse(6, 0, 9, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 雙彎月牛角（米黃漸層象牙色 + 細環紋）
      ctx.strokeStyle = "#e6d8b9";
      ctx.lineWidth = 4.6;
      ctx.lineCap = "round";
      // 後角
      ctx.beginPath();
      ctx.moveTo(6, -14);
      ctx.quadraticCurveTo(18, -32, 3, -34);
      ctx.stroke();
      // 前角
      ctx.strokeStyle = "#efe4cb";
      ctx.lineWidth = 5.0;
      ctx.beginPath();
      ctx.moveTo(10, -12);
      ctx.quadraticCurveTo(28, -28, 16, -34);
      ctx.stroke();
      // 角尖柔光與紋路
      ctx.strokeStyle = "rgba(166, 146, 114, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(16, -22);
      ctx.lineTo(20, -19);
      ctx.moveTo(19, -27);
      ctx.lineTo(22, -25);
      ctx.stroke();

      // 頭部主體（柔和梨形牛臉）
      ctx.beginPath();
      ctx.moveTo(16, -12);
      ctx.bezierCurveTo(22, -2, 18, 12, 4, 15);
      ctx.bezierCurveTo(-12, 18, -26, 13, -28, 3);
      ctx.bezierCurveTo(-30, -8, -14, -18, 2, -17);
      ctx.quadraticCurveTo(11, -17, 16, -12);
      ctx.closePath();
      ctx.fillStyle = "#5f717e";
      ctx.fill();

      // 頭頂額毛走針
      for (let f = -8; f <= 8; f += 4) {
        this.drawSilkThread(ctx, f + 4, -15, f - 4, -4, "#728593", 2.0, 0.25);
      }

      ctx.strokeStyle = "#3c4851";
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // 淺米灰溫潤圓鼻吻 + 咀嚼下巴
      ctx.fillStyle = "#9aa7b0";
      ctx.beginPath();
      ctx.ellipse(-20, 4 + chew * 0.45, 11, 8.5, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#52616b";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 兩顆小鼻孔點針
      ctx.fillStyle = "#3b464e";
      ctx.beginPath();
      ctx.ellipse(-24, 2 + chew * 0.35, 1.8, 1.3, -0.3, 0, Math.PI * 2);
      ctx.ellipse(-18, 4 + chew * 0.35, 1.8, 1.3, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // 微笑咀嚼小嘴線
      ctx.strokeStyle = "#3c474f";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-25, 9 + chew * 0.5);
      ctx.quadraticCurveTo(-18, 12 + chew * 0.85, -12, 9 + chew * 0.4);
      ctx.stroke();

      // 近側小耳朵（帶藕粉耳內，會靈活抖動）
      ctx.save();
      ctx.translate(12, -9);
      ctx.rotate(-0.25 + earTwitch);
      ctx.fillStyle = "#6c7f8c";
      ctx.strokeStyle = "#3f4c55";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(8, 2, 11, 5.2, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(216, 169, 161, 0.52)";
      ctx.beginPath();
      ctx.ellipse(8, 2.5, 6.2, 2.4, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 溫馴靈動的大眼睛（墨瞳 + 眼神光 + 自然眨眼）
      const blinking = alive && Math.sin(this.time * 0.72) > 0.955;
      if (blinking) {
        ctx.strokeStyle = "#2b3338";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-5, -4, 4.2, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#262e33";
        ctx.beginPath();
        ctx.arc(-5, -4, 3.6, 0, Math.PI * 2);
        ctx.fill();
        // 米白絲線眼神光
        ctx.fillStyle = "#fbf6ec";
        ctx.beginPath();
        ctx.arc(-6.2, -5.2, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // 嘴邊叼著的一根小嫩草（低頭吃草時出現）
      if (grazePose > 0.55 && alive) {
        ctx.strokeStyle = "#7f9a74";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-22, 10 + chew * 0.5);
        ctx.quadraticCurveTo(-30, 18 + chew, -26, 26);
        ctx.stroke();
      }

      ctx.restore(); // 結束頭部旋轉群組

      // 嘴邊一叢被微風與啃咬輕輕扯動的豆綠嫩草
      const nibbleShake = alive && grazePose > 0.65 ? Math.sin(this.time * 9) * 2.2 : 0;
      for (let g = 0; g < 7; g++) {
        const gx = bx - 102 + g * 8;
        const sway = Math.sin(this.time * 2.4 + g) * 2.6 + (g > 1 && g < 5 ? nibbleShake : 0);
        const h = 20 + (g % 3) * 5;
        this.drawSilkThread(ctx, gx, by + 51, gx + sway - 3, by + 51 - h, g % 2 === 0 ? "#7c9674" : "#95ad8b", 2.4, 0.18);
      }

      ctx.restore();

      if (pHead < 1) {
        setScaledTip(hx - 14, hy + 6, hx + 10, hy - 8, "#e6d8b9", "細繡水牛五官、彎角與銅鈴");
      }
    }
    ctx.restore();
  }

  // 繪製自然微彎的水牛腿與深色小牛蹄
  drawBuffaloLeg(ctx, x0, y0, x1, y1, x2, y2, legColor, hoofColor, width) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = legColor;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y1, x2, y2 - 4);
    ctx.stroke();

    // 腿部絲線柔光
    ctx.strokeStyle = "rgba(255, 248, 236, 0.16)";
    ctx.lineWidth = Math.max(1.2, width * 0.25);
    ctx.beginPath();
    ctx.moveTo(x0 - 1, y0 + 2);
    ctx.quadraticCurveTo(x1 - 1, y1, x2 - 1, y2 - 6);
    ctx.stroke();

    // 小牛蹄
    ctx.fillStyle = hoofColor;
    ctx.beginPath();
    ctx.ellipse(x2 - 1.5, y2, width * 0.58, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawForegroundBorder(ctx, progress) {
    const pad = 16;
    const perimeter = [
      { x: pad, y: pad },
      { x: this.width * 0.5, y: pad },
      { x: this.width - pad, y: pad },
      { x: this.width - pad, y: this.height * 0.5 },
      { x: this.width - pad, y: this.height - pad },
      { x: this.width * 0.5, y: this.height - pad },
      { x: pad, y: this.height - pad },
      { x: pad, y: this.height * 0.5 },
      { x: pad, y: pad }
    ];
    const tip = this.drawBlanketStitch(ctx, perimeter, "rgba(145, 122, 94, 0.38)", 5, 16, progress);
    if (progress < 1 && tip) {
      this.setNeedleTip(tip.x, tip.y, tip.prevX, tip.prevY, "#c9a265", "四邊鎖邊繡收框");
    }
  }

  drawUserStitches(ctx) {
    if (this.userStitches.length === 0) return;
    ctx.save();
    for (const st of this.userStitches) {
      this.drawSilkThread(ctx, st.x1, st.y1, st.x2, st.y2, st.color, 3.0, 0.34);
    }
    ctx.restore();
  }

  // 繪製真實感銀針與動態拉曳絲線
  drawEmbroideryNeedle(ctx, x, y, prevX, prevY, threadColor, phase) {
    ctx.save();
    // 針刺入與抽起的高度變化（0 = 刺入布面，1 = 抽起拉緊絲線）
    const lift = Math.sin(phase) * 0.5 + 0.5;
    const angle = -0.68; // 優雅斜角握針
    const needleLen = 68;

    const tipX = x + Math.cos(angle) * (lift * 16);
    const tipY = y + Math.sin(angle) * (lift * 16);
    const eyeX = tipX + Math.cos(angle) * needleLen;
    const eyeY = tipY + Math.sin(angle) * needleLen;

    // 1. 落針處的亞麻布微凹小陰影
    ctx.fillStyle = `rgba(74, 58, 42, ${0.32 * (1 - lift * 0.6)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 4.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. 連接上一針到針眼的動態絲線（隨抽起逐漸拉緊）
    const slack = (1 - lift) * 26 + 8;
    const midX = (prevX + eyeX) * 0.5 + 14;
    const midY = (prevY + eyeY) * 0.5 + slack;

    ctx.strokeStyle = threadColor;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.quadraticCurveTo(midX, midY, eyeX, eyeY);
    ctx.stroke();

    // 絲線柔光高光
    ctx.strokeStyle = "rgba(255, 251, 240, 0.45)";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.quadraticCurveTo(midX - 1, midY - 1, eyeX, eyeY);
    ctx.stroke();

    // 針尾垂落的一小段鬆軟餘線
    ctx.strokeStyle = threadColor;
    ctx.lineWidth = 1.8;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(eyeX, eyeY);
    ctx.quadraticCurveTo(eyeX + 26, eyeY + 10 + lift * 12, eyeX + 42, eyeY + 34);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 3. 銀針在布面上的柔和投影
    ctx.strokeStyle = "rgba(62, 50, 38, 0.16)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 6);
    ctx.lineTo(eyeX + 10, eyeY + 18);
    ctx.stroke();

    // 4. 金屬光澤細銀針本體
    const grad = ctx.createLinearGradient(tipX, tipY, eyeX, eyeY);
    grad.addColorStop(0, "#eef2f5");
    grad.addColorStop(0.45, "#9ea8b0");
    grad.addColorStop(0.75, "#f7f9fa");
    grad.addColorStop(1, "#7b858d");

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(eyeX, eyeY);
    ctx.stroke();

    // 針眼微孔
    ctx.fillStyle = "#5b646b";
    ctx.beginPath();
    ctx.ellipse(eyeX - Math.cos(angle) * 6, eyeY - Math.sin(angle) * 6, 2.2, 1.0, angle, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 疊加層（動態銀針、穿針星芒漣漪、生圖浮動絲絮）
  drawFxOverlay(dt, isArtworkMode) {
    const ctx = this.fxCtx;
    ctx.clearRect(0, 0, this.width, this.height);

    if (isArtworkMode) {
      for (let i = 0; i < 16; i++) {
        const x = (i * 97 + this.time * (8 + (i % 5) * 2)) % this.width;
        const y = 90 + ((i * 53) % 520) + Math.sin(this.time * 1.1 + i) * 14;
        const alpha = 0.22 + 0.2 * Math.sin(this.time * 1.8 + i * 1.3);
        ctx.fillStyle = `rgba(255, 245, 220, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.8 + (i % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 自動逐針刺繡銀針
      if (this.isStitching && this.activeNeedle.visible) {
        this.drawEmbroideryNeedle(
          ctx,
          this.activeNeedle.x,
          this.activeNeedle.y,
          this.activeNeedle.prevX,
          this.activeNeedle.prevY,
          this.activeNeedle.color,
          this.needleCyclePhase
        );
      }

      // 滑鼠親手刺繡銀針
      if (this.handStitchMode && this.isDrawingHandStitch && this.handNeedlePos) {
        this.drawEmbroideryNeedle(
          ctx,
          this.handNeedlePos.x,
          this.handNeedlePos.y,
          this.handNeedlePos.prevX,
          this.handNeedlePos.prevY,
          this.handThreadColor,
          this.time * 16
        );
      }
    }

    // 點擊觸發的穿針星芒漣漪
    for (let i = this.stitchRipples.length - 1; i >= 0; i--) {
      const r = this.stitchRipples[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.stitchRipples.splice(i, 1);
        continue;
      }
      const p = r.age / r.maxAge;
      const alpha = (1 - p) * 0.85;
      const radius = 10 + p * 46;

      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4 + p * 0.4;
        const inner = radius * 0.45;
        const outer = radius * 0.92;
        ctx.beginPath();
        ctx.moveTo(r.x + Math.cos(ang) * inner, r.y + Math.sin(ang) * inner);
        ctx.lineTo(r.x + Math.cos(ang) * outer, r.y + Math.sin(ang) * outer);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
