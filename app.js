(function () {
const STORYBOARD_ITEMS = [
  {
    id: "hero",
    badge: "主視覺全景",
    title: "蘇繡風．江南田園全貌",
    image: "assets/hero_scene.jpg",
    desc: "完整呈現亞麻布底、絲線走針與鎖邊繡，集結梯田稻浪、低頭吃草的小水牛、炊煙農舍、霧藍遠山與夕陽。",
    promptTitle: "主視覺一鏡到底（Google Flow / Veo 3）",
    promptEn:
      "A warm, nostalgic handcrafted silk embroidery animation coming to life on textured natural raw linen fabric. The entire Jiangnan pastoral countryside scene is stitched with lustrous silk threads, clearly showing directional satin stitches, delicate silk sheen, and tactile blanket-stitch edges. Soft low-saturation palette of lotus pink, warm rice yellow, muted bean green, and misty slate blue. Terraced rice paddies ripple in soft waves, a small water buffalo lowers its head to graze and swishes its tail, delicate silk-thread wisps of cooking smoke curl upward from a white-walled dark-tiled farmhouse cottage, misty distant mountains shift slightly, and a warm setting sun softly glows. Subtle parallax and handmade charm. Audio: soft fabric rustling, silk thread pulling smoothly, gentle needle-stitching sounds, faint field crickets, and a calm nostalgic score of guzheng, warm acoustic guitar, and soft percussion."
  },
  {
    id: "shot1",
    badge: "分鏡 01｜0:00–0:08",
    title: "遠景建立：梯田稻浪與夕陽",
    image: "assets/storyboard_01_wide.jpg",
    desc: "Slow Dolly In + 微幅右移。建立亞麻布紋與絲線光澤，層疊梯田稻浪隨微風輕輕起伏。",
    promptTitle: "分鏡 01 — 梯田夕陽遠景（Flow SceneBuilder）",
    promptEn:
      "Wide establishing shot of a living Suzhou silk embroidery tapestry on raw beige linen. Soft low-saturation lotus pink sunset sky, misty blue layered mountains, and sweeping terraced rice fields stitched in muted bean green and rice yellow silk threads. Visible directional stitches and blanket-stitch terrace borders. Embroidered rice waves ripple slowly with subtle parallax depth. Warm raking sunlight shimmers across silk threads. Audio: gentle linen rustle, soft pull of silk thread, distant evening crickets, slow nostalgic guzheng notes over soft acoustic guitar."
  },
  {
    id: "shot2",
    badge: "分鏡 02｜0:08–0:16",
    title: "中近景：田埂吃草的小水牛",
    image: "assets/storyboard_02_buffalo.jpg",
    desc: "微幅手工呼吸感。近看霧藍絲線緞面走針與鎖邊輪廓，小水牛低頭吃草、眨眼並輕擺尾巴。",
    promptTitle: "分鏡 02 — 吃草小水牛（Flow SceneBuilder）",
    promptEn:
      "Medium close-up on textured raw linen embroidery. A simplified, charming water buffalo stitched in misty slate-blue silk thread with neat blanket-stitch outlines stands by a rice field ridge. The buffalo gently lowers its head to nibble embroidered bean-green grass blades, blinks slowly, and swishes its stitched tail while golden-yellow rice stalks sway behind it. Macro detail reveals silk fibers catching sunset light. Audio: soft needle-through-cloth stitch sound, subtle silk thread gliding, warm acoustic guitar melody with gentle guzheng harmonics and faint crickets."
  },
  {
    id: "shot3",
    badge: "分鏡 03｜0:16–0:24",
    title: "中景收尾：炊煙農舍與落日餘暉",
    image: "assets/storyboard_03_cottage.jpg",
    desc: "Slow Pull Out 緩慢拉遠。白牆黛瓦農舍升起絲線般柔白炊煙，窗格透出溫暖米黃微光。",
    promptTitle: "分鏡 03 — 炊煙農舍（Flow SceneBuilder）",
    promptEn:
      "Medium shot slowly pulling back on a handcrafted Suzhou embroidery scene on natural linen. A simplified Jiangnan white-walled farmhouse with dark-tiled roof and blanket-stitch eaves sits beneath misty blue mountains and a glowing lotus-pink setting sun. Delicate pale silk-thread curls of cooking smoke rise and unfurl gently from the chimney. Warm rice-yellow light glows inside the cottage window. Subtle handmade parallax pulling back in tranquil twilight. Audio: soft cloth friction, delicate silk pull, calm nostalgic ensemble of guzheng, warm acoustic guitar, and gentle mellow percussion fading with field crickets."
  }
];

const EXTRA_FLOW_PROMPTS = [
  {
    id: "stitch_magic",
    title: "無手魔法自繡縮時",
    promptTitle: "刺繡動作 A — 無手魔法自繡縮時（Flow Frames to Video）",
    promptEn:
      "Magical self-stitching Suzhou embroidery time-lapse on raw beige linen. Luminous silk threads emerge spontaneously through tiny fabric holes, stitching directional satin stitches and blanket-stitch borders needle-by-needle to form terraced rice fields, a grazing water buffalo, and a Jiangnan cottage with curling smoke in lotus pink, rice yellow, bean green, and misty blue. Once stitched, the completed embroidery gently comes to life with subtle breeze and handmade parallax. Audio: crisp rhythmic needle-through-linen stitches, soft silk thread pulling taut, transitioning smoothly into calm nostalgic guzheng and acoustic guitar."
  },
  {
    id: "stitch_macro",
    title: "特寫銀針穿刺工藝鏡頭",
    promptTitle: "刺繡動作 B — 特寫銀針穿刺工藝（Flow 開場特寫）",
    promptEn:
      "Macro close-up of a fine silver embroidery needle piercing upward through textured natural raw beige linen, pulling a shimmering lotus-pink silk thread smoothly until taut, forming neat directional satin stitches, then dipping softly back into the cloth. Warm sunset raking light reveals the linen weave and 3D silk luster. Audio: intimate ASMR sound of a needle piercing linen, soft fabric rustle, and silk thread gliding smoothly."
  }
];

const audioEngine = new EmbroideryAudioEngine();
const mainCanvas = document.getElementById("embroideryCanvas");
const fxCanvas = document.getElementById("fxOverlayCanvas");
const viewport = document.getElementById("canvasViewport");
const artStage = document.getElementById("artStage");
const artStageImg = document.getElementById("artStageImg");

const stageSection = document.getElementById("stageSection");
const gallerySection = document.getElementById("gallerySection");
const modeButtons = document.querySelectorAll(".tab-btn");

const audioToggleBtn = document.getElementById("audioToggleBtn");
const audioLabel = document.getElementById("audioLabel");
const musicChip = document.getElementById("musicChip");
const sfxChip = document.getElementById("sfxChip");

const stitchStatusPill = document.getElementById("stitchStatusPill");
const replayStitchBtn = document.getElementById("replayStitchBtn");
const finishStitchBtn = document.getElementById("finishStitchBtn");
const handStitchBtn = document.getElementById("handStitchBtn");
const threadPalette = document.getElementById("threadPalette");
const clearHandStitchBtn = document.getElementById("clearHandStitchBtn");
const threadSwatches = document.querySelectorAll(".thread-swatch");
const toastEl = document.getElementById("toast");

let lastAutoStitchAudio = 0;

const embroideryScene = new SuzhouEmbroideryCanvas(mainCanvas, fxCanvas, {
  onStitchStep: () => {
    const now = performance.now();
    if (audioEngine.isPlaying && audioEngine.sfxEnabled && now - lastAutoStitchAudio > 380) {
      lastAutoStitchAudio = now;
      audioEngine.playNeedleStitch(0.32);
    }
  },
  onProgressChange: ({ isStitching, progress, stageLabel }) => {
    if (currentMode === "artwork") {
      stitchStatusPill.textContent = "生圖視差繡框 · 移動滑鼠感受絲線光澤與視差";
      finishStitchBtn.classList.add("hidden");
      return;
    }
    if (embroideryScene.handStitchMode) {
      stitchStatusPill.textContent = "親手刺繡模式 · 按住滑鼠在亞麻布上拖曳走針";
    } else if (isStitching) {
      const pct = Math.round(progress * 100);
      stitchStatusPill.textContent = `正在刺繡：${stageLabel} (${pct}%)`;
    } else {
      stitchStatusPill.textContent = "繡品已完成，微風甦醒中 · 點擊可體驗穿針微光";
    }
    finishStitchBtn.classList.toggle("hidden", !isStitching);
  }
});

let currentMode = "procedural"; // 'procedural' | 'artwork' | 'gallery'
let lastTime = performance.now();
let lastMoveSoundTime = 0;
let lastHandSoundTime = 0;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2200);
}

function setMode(mode) {
  currentMode = mode;
  modeButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
  });

  if (mode === "gallery") {
    stageSection.classList.add("hidden");
    gallerySection.classList.remove("hidden");
  } else {
    stageSection.classList.remove("hidden");
    gallerySection.classList.add("hidden");
    artStage.classList.toggle("active", mode === "artwork");

    const isProc = mode === "procedural";
    replayStitchBtn.classList.toggle("hidden", !isProc);
    handStitchBtn.classList.toggle("hidden", !isProc);
    if (!isProc) {
      threadPalette.classList.add("hidden");
      finishStitchBtn.classList.add("hidden");
      stitchStatusPill.textContent = "生圖視差繡框 · 移動滑鼠感受絲線光澤與視差";
    } else {
      threadPalette.classList.toggle("hidden", !embroideryScene.handStitchMode);
      embroideryScene.notifyProgress();
    }
  }
}

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
});

// 刺繡重播與直接完成
replayStitchBtn.addEventListener("click", () => {
  if (currentMode !== "procedural") setMode("procedural");
  if (embroideryScene.handStitchMode) {
    embroideryScene.setHandStitchMode(false);
    handStitchBtn.classList.remove("on");
    threadPalette.classList.add("hidden");
    viewport.classList.remove("hand-stitch-cursor");
  }
  embroideryScene.startStitchReplay();
  showToast("開始從素色亞麻布一針一針繡製江南田園");
});

finishStitchBtn.addEventListener("click", () => {
  embroideryScene.finishStitchNow();
  showToast("已直接完成刺繡，整幅繡品進入微風甦醒狀態");
});

// 親手刺繡畫筆切換
handStitchBtn.addEventListener("click", () => {
  const next = !embroideryScene.handStitchMode;
  embroideryScene.setHandStitchMode(next);
  handStitchBtn.classList.toggle("on", next);
  threadPalette.classList.toggle("hidden", !next);
  viewport.classList.toggle("hand-stitch-cursor", next);
  embroideryScene.notifyProgress();
  showToast(next ? "已開啟親手刺繡畫筆：按住滑鼠拖曳即可走針" : "已關閉親手刺繡畫筆");
});

threadSwatches.forEach((swatch) => {
  swatch.addEventListener("click", () => {
    threadSwatches.forEach((s) => s.classList.remove("active"));
    swatch.classList.add("active");
    embroideryScene.setHandThreadColor(swatch.dataset.color);
  });
});

clearHandStitchBtn.addEventListener("click", () => {
  embroideryScene.clearUserStitches();
  showToast("已清除手繡線段");
});

// 音訊總開關
audioToggleBtn.addEventListener("click", async () => {
  const playing = await audioEngine.toggle();
  audioToggleBtn.classList.toggle("playing", playing);
  audioLabel.textContent = playing ? "暫停配樂與音效" : "開啟古箏配樂與手工音效";
  showToast(playing ? "已開啟古箏・原聲吉他配樂與蘇繡環境音" : "已暫停配樂與環境音");
});

musicChip.addEventListener("click", () => {
  const next = !musicChip.classList.contains("on");
  musicChip.classList.toggle("on", next);
  audioEngine.setMusicEnabled(next);
});

sfxChip.addEventListener("click", () => {
  const next = !sfxChip.classList.contains("on");
  sfxChip.classList.toggle("on", next);
  audioEngine.setSfxEnabled(next);
});

// 舞台滑鼠視差、穿針互動與親手刺繡拖曳
viewport.addEventListener("pointermove", (e) => {
  const rect = viewport.getBoundingClientRect();
  const normX = (e.clientX - rect.left) / rect.width;
  const normY = (e.clientY - rect.top) / rect.height;
  const nx = normX * 2 - 1;
  const ny = normY * 2 - 1;

  if (currentMode === "procedural" && embroideryScene.handStitchMode && embroideryScene.isDrawingHandStitch) {
    const added = embroideryScene.moveHandStitch(normX, normY);
    const now = performance.now();
    if (added && now - lastHandSoundTime > 180) {
      lastHandSoundTime = now;
      audioEngine.playNeedleStitch(0.36);
    }
    return;
  }

  embroideryScene.setPointerNormalized(nx, ny);

  if (currentMode === "artwork") {
    artStageImg.style.transform = `translate(${-nx * 12}px, ${-ny * 8}px) scale(1.03)`;
  }

  const now = performance.now();
  if (audioEngine.isPlaying && now - lastMoveSoundTime > 1600) {
    lastMoveSoundTime = now;
    audioEngine.playClothRustle(0.24);
  }
});

viewport.addEventListener("pointerleave", () => {
  embroideryScene.endHandStitch();
  embroideryScene.setPointerNormalized(0, 0);
  if (currentMode === "artwork") {
    artStageImg.style.transform = "translate(0px, 0px) scale(1.02)";
  }
});

viewport.addEventListener("pointerdown", (e) => {
  const rect = viewport.getBoundingClientRect();
  const normX = (e.clientX - rect.left) / rect.width;
  const normY = (e.clientY - rect.top) / rect.height;

  if (currentMode === "procedural" && embroideryScene.handStitchMode) {
    embroideryScene.beginHandStitch(normX, normY);
    audioEngine.playNeedleStitch(0.45);
    return;
  }

  embroideryScene.addStitchRipple(normX, normY);
  audioEngine.playNeedleStitch(0.5);
});

window.addEventListener("pointerup", () => {
  embroideryScene.endHandStitch();
});

// 渲染分鏡藝廊與 Google Flow 提示詞
function renderGalleryAndPrompts() {
  const galleryGrid = document.getElementById("galleryGrid");
  const promptList = document.getElementById("promptList");
  const allPrompts = [...STORYBOARD_ITEMS, ...EXTRA_FLOW_PROMPTS];

  galleryGrid.innerHTML = STORYBOARD_ITEMS.map(
    (item) => `
      <article class="story-card">
        <div class="story-thumb-wrap" data-stage-img="${item.image}" data-title="${item.title}">
          <img class="story-thumb" src="${item.image}" alt="${item.title}" loading="lazy" />
          <span class="story-badge">${item.badge}</span>
        </div>
        <div class="story-body">
          <h3 class="story-title">${item.title}</h3>
          <p class="story-desc">${item.desc}</p>
          <div class="story-actions">
            <button class="action-btn primary" data-stage-img="${item.image}" data-title="${item.title}">在繡框舞台動態預覽</button>
            <button class="action-btn" data-copy-prompt="${item.id}">複製 Flow 提示詞</button>
          </div>
        </div>
      </article>
    `
  ).join("");

  promptList.innerHTML = allPrompts
    .map(
      (item) => `
      <div class="prompt-item">
        <div class="prompt-item-head">
          <span class="prompt-item-title">${item.promptTitle}</span>
          <button class="action-btn" data-copy-prompt="${item.id}">複製英文 Prompt</button>
        </div>
        <div class="prompt-text">${item.promptEn}</div>
      </div>
    `
    )
    .join("");

  gallerySection.querySelectorAll("[data-stage-img]").forEach((el) => {
    el.addEventListener("click", () => {
      artStageImg.src = el.dataset.stageImg;
      setMode("artwork");
      showToast(`已切換繡品舞台：${el.dataset.title}`);
    });
  });

  gallerySection.querySelectorAll("[data-copy-prompt]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = allPrompts.find((x) => x.id === btn.dataset.copyPrompt);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.promptEn);
        showToast(`已複製「${target.title}」的 Google Flow 提示詞`);
      } catch {
        showToast("無法自動複製，請手動選取下方提示詞文字");
      }
    });
  });
}

renderGalleryAndPrompts();

// 主動畫迴圈
function animate(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (currentMode !== "gallery") {
    embroideryScene.render(dt, currentMode === "procedural");
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
})();
