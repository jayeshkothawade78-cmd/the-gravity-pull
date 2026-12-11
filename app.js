(() => {
  "use strict";

  const canvas = document.getElementById("particle-canvas");
  const ctx = canvas.getContext("2d", { alpha: true });

  // UI elements
  const hudPanel = document.getElementById("hud-panel");
  const toggleHudBtn = document.getElementById("toggle-hud-btn");
  const dropOverlay = document.getElementById("drop-overlay");
  const imageUploadInput = document.getElementById("image-upload");
  const particleCountEl = document.getElementById("particle-count");
  const fpsCounterEl = document.getElementById("fps-counter");

  const presetBtns = Array.from(document.querySelectorAll(".preset-btn"));
  const modeBtns = Array.from(document.querySelectorAll(".mode-btn"));
  const zeroGToggle = document.getElementById("zero-g-toggle");

  const densitySlider = document.getElementById("density-slider");
  const sizeSlider = document.getElementById("size-slider");
  const radiusSlider = document.getElementById("radius-slider");
  const forceSlider = document.getElementById("force-slider");
  const easeSlider = document.getElementById("ease-slider");

  const densityValEl = document.getElementById("density-val");
  const sizeValEl = document.getElementById("size-val");
  const radiusValEl = document.getElementById("radius-val");
  const forceValEl = document.getElementById("force-val");
  const easeValEl = document.getElementById("ease-val");

  const explodeBtn = document.getElementById("explode-btn");
  const reformBtn = document.getElementById("reform-btn");
  const snapshotBtn = document.getElementById("snapshot-btn");

  // Simulation state
  const state = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    mode: "repel", // "repel" | "attract" | "vortex"
    zeroG: false,
    resolutionLevel: Number(densitySlider.value), // 3..10 (higher = denser)
    particleSize: Number(sizeSlider.value),
    fieldRadius: Number(radiusSlider.value),
    scatterForce: Number(forceSlider.value),
    reformEase: Number(easeSlider.value),
    activePreset: "nebula",
    customImage: null,
  };

  // Pointer state
  const pointer = {
    x: -9999,
    y: -9999,
    prevX: -9999,
    prevY: -9999,
    vx: 0,
    vy: 0,
    active: false,
    down: false,
  };

  // Particle typed-array storage for smooth performance
  let count = 0;
  let ox = new Float32Array(0);
  let oy = new Float32Array(0);
  let px = new Float32Array(0);
  let py = new Float32Array(0);
  let vx = new Float32Array(0);
  let vy = new Float32Array(0);
  let pSize = new Float32Array(0);
  let pColors = [];

  // Offscreen artwork buffer
  const sourceCanvas = document.createElement("canvas");
  const sourceCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });

  // Shockwave rings for visual click feedback
  const shockwaves = [];

  // ---------- Procedural Preset Artworks ----------
  function drawPresetArtwork(name) {
    const size = 560;
    sourceCanvas.width = size;
    sourceCanvas.height = size;
    const c = sourceCtx;
    c.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;

    if (name === "nebula") {
      // Solaris: Ringed glowing star/planet with orbital particles
      const aura = c.createRadialGradient(cx, cy, 30, cx, cy, 240);
      aura.addColorStop(0, "rgba(255, 240, 160, 0.95)");
      aura.addColorStop(0.28, "rgba(255, 108, 125, 0.78)");
      aura.addColorStop(0.62, "rgba(112, 62, 245, 0.48)");
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      c.fillStyle = aura;
      c.beginPath();
      c.arc(cx, cy, 240, 0, Math.PI * 2);
      c.fill();

      // Core planet sphere
      const core = c.createRadialGradient(cx - 32, cy - 34, 14, cx, cy, 108);
      core.addColorStop(0, "#fff8d6");
      core.addColorStop(0.38, "#ff9e5e");
      core.addColorStop(0.75, "#e11d74");
      core.addColorStop(1, "#3b1d7a");
      c.fillStyle = core;
      c.beginPath();
      c.arc(cx, cy, 108, 0, Math.PI * 2);
      c.fill();

      // Tilted rings
      c.save();
      c.translate(cx, cy);
      c.rotate(-0.36);
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.ellipse(0, 0, 175 + i * 13, 42 + i * 4.5, 0, 0, Math.PI * 2);
        c.lineWidth = i % 2 === 0 ? 5 : 3;
        c.strokeStyle = i % 2 === 0 ? "rgba(34, 211, 238, 0.85)" : "rgba(253, 224, 71, 0.72)";
        c.stroke();
      }
      c.restore();

      // Orbiting satellites & stars
      for (let i = 0; i < 48; i++) {
        const angle = (i / 48) * Math.PI * 2;
        const r = 165 + ((i * 37) % 85);
        const sx = cx + Math.cos(angle) * r;
        const sy = cy + Math.sin(angle) * r * 0.78;
        c.fillStyle = i % 3 === 0 ? "#22d3ee" : i % 3 === 1 ? "#fde047" : "#f472b6";
        c.beginPath();
        c.arc(sx, sy, (i % 4) + 2, 0, Math.PI * 2);
        c.fill();
      }
    } else if (name === "prism") {
      // Prism: Spectral diamond crystal with light beams
      const bgGlow = c.createRadialGradient(cx, cy, 20, cx, cy, 250);
      bgGlow.addColorStop(0, "rgba(124, 92, 255, 0.45)");
      bgGlow.addColorStop(0.55, "rgba(34, 211, 238, 0.18)");
      bgGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      c.fillStyle = bgGlow;
      c.beginPath();
      c.arc(cx, cy, 250, 0, Math.PI * 2);
      c.fill();

      // Spectral rays
      const rayColors = ["#22d3ee", "#38bdf8", "#818cf8", "#c084fc", "#f43f5e", "#fb923c", "#facc15"];
      rayColors.forEach((col, idx) => {
        c.save();
        c.translate(cx, cy);
        c.rotate(-0.42 + idx * 0.14);
        const grad = c.createLinearGradient(0, 0, 260, 0);
        grad.addColorStop(0, col);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(0, -10);
        c.lineTo(255, -26);
        c.lineTo(255, 26);
        c.lineTo(0, 10);
        c.closePath();
        c.fill();
        c.restore();
      });

      // Incoming white beam
      const beam = c.createLinearGradient(25, cy - 55, cx, cy);
      beam.addColorStop(0, "rgba(255,255,255,0)");
      beam.addColorStop(1, "rgba(255,255,255,0.95)");
      c.strokeStyle = beam;
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(25, cy - 55);
      c.lineTo(cx - 25, cy);
      c.stroke();

      // Crystal facets
      const facets = [
        [[cx, cy - 175], [cx + 145, cy], [cx, cy + 15], "#38bdf8"],
        [[cx, cy - 175], [cx - 145, cy], [cx, cy + 15], "#c084fc"],
        [[cx - 145, cy], [cx, cy + 175], [cx, cy + 15], "#7c3aed"],
        [[cx + 145, cy], [cx, cy + 175], [cx, cy + 15], "#f43f5e"],
      ];
      facets.forEach(([p1, p2, p3, color]) => {
        c.fillStyle = color;
        c.globalAlpha = 0.85;
        c.beginPath();
        c.moveTo(p1[0], p1[1]);
        c.lineTo(p2[0], p2[1]);
        c.lineTo(p3[0], p3[1]);
        c.closePath();
        c.fill();
      });
      c.globalAlpha = 1;

      // Crisp crystal outline
      c.strokeStyle = "#ffffff";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(cx, cy - 175);
      c.lineTo(cx + 145, cy);
      c.lineTo(cx, cy + 175);
      c.lineTo(cx - 145, cy);
      c.closePath();
      c.stroke();
    } else if (name === "flora") {
      // Lotus: Sacred geometry luminous bloom
      const halo = c.createRadialGradient(cx, cy, 15, cx, cy, 245);
      halo.addColorStop(0, "rgba(251, 207, 232, 0.9)");
      halo.addColorStop(0.5, "rgba(244, 114, 182, 0.35)");
      halo.addColorStop(1, "rgba(16, 185, 129, 0)");
      c.fillStyle = halo;
      c.beginPath();
      c.arc(cx, cy, 245, 0, Math.PI * 2);
      c.fill();

      // Outer emerald leaves
      for (let i = 0; i < 12; i++) {
        c.save();
        c.translate(cx, cy);
        c.rotate((i * Math.PI * 2) / 12 + Math.PI / 12);
        const g = c.createLinearGradient(0, 0, 0, -230);
        g.addColorStop(0, "#059669");
        g.addColorStop(1, "#34d399");
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(0, -30);
        c.quadraticCurveTo(56, -135, 0, -225);
        c.quadraticCurveTo(-56, -135, 0, -30);
        c.fill();
        c.restore();
      }

      // Middle magenta petals
      for (let i = 0; i < 10; i++) {
        c.save();
        c.translate(cx, cy);
        c.rotate((i * Math.PI * 2) / 10);
        const g = c.createLinearGradient(0, 0, 0, -175);
        g.addColorStop(0, "#be185d");
        g.addColorStop(0.55, "#f472b6");
        g.addColorStop(1, "#fbcfe8");
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(0, -15);
        c.quadraticCurveTo(48, -95, 0, -172);
        c.quadraticCurveTo(-48, -95, 0, -15);
        c.fill();
        c.restore();
      }

      // Golden stamen center
      const centerGrad = c.createRadialGradient(cx, cy, 4, cx, cy, 52);
      centerGrad.addColorStop(0, "#fef9c3");
      centerGrad.addColorStop(0.6, "#facc15");
      centerGrad.addColorStop(1, "#f97316");
      c.fillStyle = centerGrad;
      c.beginPath();
      c.arc(cx, cy, 50, 0, Math.PI * 2);
      c.fill();
    } else if (name === "horizon") {
      // Horizon: Synthwave sun + mountains + neon grid
      const sunRadius = 155;
      const sunY = cy - 35;

      c.save();
      c.beginPath();
      c.arc(cx, sunY, sunRadius, 0, Math.PI * 2);
      c.clip();

      const sunGrad = c.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
      sunGrad.addColorStop(0, "#fde047");
      sunGrad.addColorStop(0.45, "#fb7185");
      sunGrad.addColorStop(1, "#9333ea");
      c.fillStyle = sunGrad;
      c.fillRect(cx - sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);

      // Scanline cutouts
      c.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 6; i++) {
        const y = sunY + 18 + i * 22;
        const h = 4 + i * 2.2;
        c.fillRect(cx - sunRadius, y, sunRadius * 2, h);
      }
      c.restore();

      // Mountain silhouette band
      c.fillStyle = "#31105e";
      c.beginPath();
      c.moveTo(35, cy + 55);
      c.lineTo(125, cy - 15);
      c.lineTo(205, cy + 32);
      c.lineTo(295, cy - 28);
      c.lineTo(385, cy + 28);
      c.lineTo(455, cy - 10);
      c.lineTo(525, cy + 55);
      c.closePath();
      c.fill();

      // Neon cyan perspective grid
      c.strokeStyle = "#22d3ee";
      c.lineWidth = 3;
      const horizonY = cy + 55;
      const bottomY = size - 40;
      for (let i = -6; i <= 6; i++) {
        c.beginPath();
        c.moveTo(cx + i * 22, horizonY);
        c.lineTo(cx + i * 78, bottomY);
        c.stroke();
      }
      for (let j = 0; j < 6; j++) {
        const t = Math.pow(j / 5, 1.55);
        const y = horizonY + t * (bottomY - horizonY);
        c.beginPath();
        c.moveTo(45, y);
        c.lineTo(size - 45, y);
        c.stroke();
      }
    }
  }

  // ---------- Build Particles from Offscreen Canvas ----------
  function buildParticlesFromSource(preserveScatter = false) {
    const srcW = sourceCanvas.width;
    const srcH = sourceCanvas.height;
    if (!srcW || !srcH) return;

    const imageData = sourceCtx.getImageData(0, 0, srcW, srcH).data;

    // Fit artwork nicely inside viewport with generous breathing room
    const padX = state.width < 680 ? 40 : 120;
    const padY = state.height < 680 ? 150 : 140;
    const maxDrawW = Math.max(220, state.width - padX);
    const maxDrawH = Math.max(220, state.height - padY);
    const fitScale = Math.min(maxDrawW / srcW, maxDrawH / srcH);

    const drawW = srcW * fitScale;
    const drawH = srcH * fitScale;
    const offsetX = (state.width - drawW) / 2;
    const offsetY = (state.height - drawH) / 2;

    // Convert resolution level (3..10) to sampling step in source pixels
    let step = Math.max(2, 13 - state.resolutionLevel);

    // Cap particle count around ~16,000 so interaction remains silky smooth
    const estimated = (srcW / step) * (srcH / step);
    if (estimated > 18000) {
      step = Math.ceil(Math.sqrt((srcW * srcH) / 16000));
    }

    const tempOriginsX = [];
    const tempOriginsY = [];
    const tempColors = [];

    for (let y = 0; y < srcH; y += step) {
      for (let x = 0; x < srcW; x += step) {
        const idx = (y * srcW + x) * 4;
        const a = imageData[idx + 3];
        if (a < 28) continue;

        const r = imageData[idx];
        const g = imageData[idx + 1];
        const b = imageData[idx + 2];

        // Skip near-pure-black pixels from opaque uploaded backgrounds only if transparent isn't used?
        // Keep all opaque pixels so dark photographic details remain intact!
        tempOriginsX.push(offsetX + x * fitScale);
        tempOriginsY.push(offsetY + y * fitScale);
        const alpha = a < 250 ? (a / 255).toFixed(2) : null;
        tempColors.push(alpha ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`);
      }
    }

    count = tempOriginsX.length;
    ox = new Float32Array(count);
    oy = new Float32Array(count);
    px = new Float32Array(count);
    py = new Float32Array(count);
    vx = new Float32Array(count);
    vy = new Float32Array(count);
    pSize = new Float32Array(count);
    pColors = tempColors;

    for (let i = 0; i < count; i++) {
      ox[i] = tempOriginsX[i];
      oy[i] = tempOriginsY[i];
      pSize[i] = 0.8 + Math.random() * 0.45;

      if (preserveScatter) {
        px[i] = ox[i];
        py[i] = oy[i];
      } else {
        // Gentle scatter-in entrance from an orbital ring
        const angle = Math.random() * Math.PI * 2;
        const dist = 60 + Math.random() * 240;
        px[i] = ox[i] + Math.cos(angle) * dist;
        py[i] = oy[i] + Math.sin(angle) * dist;
        vx[i] = (Math.random() - 0.5) * 4;
        vy[i] = (Math.random() - 0.5) * 4;
      }
    }

    particleCountEl.textContent = `${count.toLocaleString()} pts`;
  }

  // ---------- Load Custom Uploaded Image ----------
  function loadCustomImage(file) {
    if (!file || !file.type.startsWith("image/")) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.customImage = img;
      presetBtns.forEach((b) => b.classList.remove("active"));

      // Scale image down to a crisp sampling resolution (max 600px on longest side)
      const maxDim = 600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(64, Math.round(img.width * scale));
      const h = Math.max(64, Math.round(img.height * scale));

      sourceCanvas.width = w;
      sourceCanvas.height = h;
      sourceCtx.clearRect(0, 0, w, h);
      sourceCtx.drawImage(img, 0, 0, w, h);

      buildParticlesFromSource(false);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function loadPreset(name) {
    state.activePreset = name;
    state.customImage = null;
    presetBtns.forEach((b) => b.classList.toggle("active", b.dataset.preset === name));
    drawPresetArtwork(name);
    buildParticlesFromSource(false);
  }

  // ---------- Burst / Shockwave & Reform Actions ----------
  function triggerShockwave(cx, cy, strength = 26) {
    shockwaves.push({ x: cx, y: cy, radius: 8, maxRadius: 260, alpha: 0.75 });

    for (let i = 0; i < count; i++) {
      const dx = px[i] - cx;
      const dy = py[i] - cy;
      const distSq = dx * dx + dy * dy + 120;
      const dist = Math.sqrt(distSq);
      const impulse = (strength * 140) / distSq + (Math.random() * 0.4);
      vx[i] += (dx / dist) * impulse * 18 + (Math.random() - 0.5) * 3.5;
      vy[i] += (dy / dist) * impulse * 18 + (Math.random() - 0.5) * 3.5;
    }
  }

  function explodeAll() {
    const cx = state.width / 2;
    const cy = state.height / 2;
    shockwaves.push({ x: cx, y: cy, radius: 12, maxRadius: Math.max(state.width, state.height) * 0.55, alpha: 0.85 });

    for (let i = 0; i < count; i++) {
      const dx = px[i] - cx + (Math.random() - 0.5) * 40;
      const dy = py[i] - cy + (Math.random() - 0.5) * 40;
      const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.65;
      const speed = 10 + Math.random() * 26;
      vx[i] += Math.cos(angle) * speed;
      vy[i] += Math.sin(angle) * speed;
    }
  }

  function reformAll() {
    state.zeroG = false;
    zeroGToggle.checked = false;
    for (let i = 0; i < count; i++) {
      vx[i] *= 0.2;
      vy[i] *= 0.2;
    }
  }

  function saveSnapshot() {
    // Render a crisp composite with dark background so transparent PNG isn't blank
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const eCtx = exportCanvas.getContext("2d");
    eCtx.fillStyle = "#06070b";
    eCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    eCtx.drawImage(canvas, 0, 0);

    const link = document.createElement("a");
    link.download = `aetherscatter-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL("image/png");
    link.click();
  }

  // ---------- Resize Handling ----------
  function resizeCanvas() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    resizeCanvas();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      buildParticlesFromSource(true);
    }, 120);
  });

  // ---------- Main Physics & Render Loop ----------
  let lastTime = performance.now();
  let frameCount = 0;
  let fpsTimer = 0;

  function animate(now) {
    const dt = Math.min((now - lastTime) / 16.6667, 2.5);
    lastTime = now;

    // Update FPS readout every ~400ms
    frameCount++;
    fpsTimer += dt * 16.6667;
    if (fpsTimer >= 400) {
      const fps = Math.round((frameCount * 1000) / fpsTimer);
      fpsCounterEl.textContent = `${fps} fps`;
      frameCount = 0;
      fpsTimer = 0;
    }

    ctx.clearRect(0, 0, state.width, state.height);

    const radius = state.fieldRadius;
    const radiusSq = radius * radius;
    const forceStrength = state.scatterForce;
    const ease = state.reformEase;
    const friction = state.zeroG ? 0.985 : 0.89;
    const baseSize = state.particleSize;
    const mode = state.mode;
    const hasPointer = pointer.active;
    const mx = pointer.x;
    const my = pointer.y;

    // Decay pointer velocity
    pointer.vx *= 0.85;
    pointer.vy *= 0.85;

    for (let i = 0; i < count; i++) {
      let x = px[i];
      let y = py[i];
      let curVx = vx[i];
      let curVy = vy[i];

      if (hasPointer) {
        const dx = x - mx;
        const dy = y - my;
        const distSq = dx * dx + dy * dy;

        if (distSq < radiusSq && distSq > 0.001) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / radius;
          const power = falloff * falloff * forceStrength * 0.28 * dt;
          const nx = dx / dist;
          const ny = dy / dist;

          if (mode === "repel") {
            curVx += nx * power + pointer.vx * falloff * 0.08;
            curVy += ny * power + pointer.vy * falloff * 0.08;
          } else if (mode === "attract") {
            curVx -= nx * power * 0.85;
            curVy -= ny * power * 0.85;
          } else if (mode === "vortex") {
            // Tangential swirl + gentle inward pull
            curVx += (-ny * power * 1.15) - nx * power * 0.22;
            curVy += (nx * power * 1.15) - ny * power * 0.22;
          }
        }
      }

      if (!state.zeroG) {
        curVx += (ox[i] - x) * ease * dt;
        curVy += (oy[i] - y) * ease * dt;
      } else {
        // Gentle boundary wrap/bounce in Zero-G mode so particles stay visible
        if (x < 0) { x = 0; curVx = Math.abs(curVx) * 0.8; }
        else if (x > state.width) { x = state.width; curVx = -Math.abs(curVx) * 0.8; }
        if (y < 0) { y = 0; curVy = Math.abs(curVy) * 0.8; }
        else if (y > state.height) { y = state.height; curVy = -Math.abs(curVy) * 0.8; }
      }

      curVx *= friction;
      curVy *= friction;

      x += curVx * dt;
      y += curVy * dt;

      px[i] = x;
      py[i] = y;
      vx[i] = curVx;
      vy[i] = curVy;

      const s = baseSize * pSize[i];
      ctx.fillStyle = pColors[i];
      ctx.fillRect(x - s * 0.5, y - s * 0.5, s, s);
    }

    // Subtle cursor force-field halo
    if (hasPointer) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(mx, my, radius, 0, Math.PI * 2);
      ctx.strokeStyle =
        mode === "attract"
          ? "rgba(34, 211, 238, 0.25)"
          : mode === "vortex"
          ? "rgba(192, 132, 252, 0.28)"
          : "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 7]);
      ctx.stroke();
      ctx.restore();
    }

    // Render click shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * 0.16;
      sw.alpha *= 0.88;

      ctx.save();
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(124, 92, 255, ${sw.alpha.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      if (sw.alpha < 0.03) {
        shockwaves.splice(i, 1);
      }
    }

    requestAnimationFrame(animate);
  }

  // ---------- Pointer & Touch Listeners ----------
  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const nx = e.clientX - rect.left;
    const ny = e.clientY - rect.top;
    if (pointer.active) {
      pointer.vx = Math.max(-40, Math.min(40, nx - pointer.x));
      pointer.vy = Math.max(-40, Math.min(40, ny - pointer.y));
    }
    pointer.x = nx;
    pointer.y = ny;
    pointer.active = true;
  });

  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const nx = e.clientX - rect.left;
    const ny = e.clientY - rect.top;
    pointer.x = nx;
    pointer.y = ny;
    pointer.active = true;
    pointer.down = true;
    triggerShockwave(nx, ny, state.scatterForce * 1.35);
  });

  window.addEventListener("pointerup", () => {
    pointer.down = false;
  });

  canvas.addEventListener("pointerleave", () => {
    pointer.active = false;
    pointer.down = false;
  });

  // ---------- HUD & Slider Bindings ----------
  toggleHudBtn.addEventListener("click", () => {
    hudPanel.classList.toggle("collapsed");
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => loadPreset(btn.dataset.preset));
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      modeBtns.forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  zeroGToggle.addEventListener("change", () => {
    state.zeroG = zeroGToggle.checked;
  });

  function updateResolutionLabel(val) {
    if (val <= 4) return "Low";
    if (val <= 6) return "Medium";
    if (val <= 8) return "High";
    return "Ultra";
  }

  densitySlider.addEventListener("input", () => {
    state.resolutionLevel = Number(densitySlider.value);
    densityValEl.textContent = updateResolutionLabel(state.resolutionLevel);
    buildParticlesFromSource(true);
  });

  sizeSlider.addEventListener("input", () => {
    state.particleSize = Number(sizeSlider.value);
    sizeValEl.textContent = `${state.particleSize.toFixed(1)} px`;
  });

  radiusSlider.addEventListener("input", () => {
    state.fieldRadius = Number(radiusSlider.value);
    radiusValEl.textContent = `${state.fieldRadius} px`;
  });

  forceSlider.addEventListener("input", () => {
    state.scatterForce = Number(forceSlider.value);
    forceValEl.textContent = `${state.scatterForce}`;
  });

  easeSlider.addEventListener("input", () => {
    state.reformEase = Number(easeSlider.value);
    easeValEl.textContent = state.reformEase.toFixed(2);
  });

  explodeBtn.addEventListener("click", explodeAll);
  reformBtn.addEventListener("click", reformAll);
  snapshotBtn.addEventListener("click", saveSnapshot);

  // ---------- File Upload & Drag-and-Drop ----------
  imageUploadInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) loadCustomImage(file);
    imageUploadInput.value = "";
  });

  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => {
    e.preventDefault();
    dragDepth++;
    dropOverlay.classList.remove("hidden");
  });

  window.addEventListener("dragover", (e) => {
    e.preventDefault();
  });

  window.addEventListener("dragleave", (e) => {
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropOverlay.classList.add("hidden");
  });

  window.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.add("hidden");
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadCustomImage(file);
  });

  // ---------- Keyboard Shortcuts ----------
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    const key = e.key.toLowerCase();
    if (key === "h") {
      hudPanel.classList.toggle("collapsed");
    } else if (key === " ") {
      e.preventDefault();
      explodeAll();
    } else if (key === "r") {
      reformAll();
    } else if (key === "g") {
      state.zeroG = !state.zeroG;
      zeroGToggle.checked = state.zeroG;
    }
  });

  // ---------- Initialize ----------
  densityValEl.textContent = updateResolutionLabel(state.resolutionLevel);
  resizeCanvas();
  loadPreset("nebula");
  requestAnimationFrame(animate);
})();
