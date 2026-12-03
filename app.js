/* Sakura ASCII — Denslab experiment 03
 * A procedural sakura garden (or the visitor's own video) is drawn to an
 * offscreen canvas, sampled down to one pixel per character cell, and
 * re-lettered as ASCII on the visible canvas.
 */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- palette & glyphs ---------- */
  const PAL = {
    bg: [169, 207, 221], ink: [31, 36, 40], white: [251, 253, 254],
    pinkLight: [249, 208, 220], pinkMid: [236, 150, 176], pinkDeep: [192, 86, 120],
  };
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const css = (c, a = 1) => (a === 1 ? `rgb(${c})` : `rgba(${c},${a})`);
  // Long glyph ramp, sparse -> dense, so the field reads as woven texture (index 0 = empty).
  const GLYPHS = " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
  const NG = GLYPHS.length;
  const gi = (ch) => GLYPHS.indexOf(ch);
  const PETAL_BIG = [gi('*'), gi('%'), gi('&'), gi('8')];
  const PETAL_SMALL = [gi("'"), gi('`'), gi(','), gi('.')];
  const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const BG_L = lum(...PAL.bg);
  const FONT = '"JetBrains Mono", ui-monospace, "SF Mono", Menlo, monospace';

  /* ---------- canvases ---------- */
  const canvas = $('#ascii');
  const GL = makeGL(canvas);
  const ctx = GL ? null : canvas.getContext('2d');
  const mctx = document.createElement('canvas').getContext('2d');
  const world = document.createElement('canvas');
  const wctx = world.getContext('2d');
  const sample = document.createElement('canvas');
  const sctx = sample.getContext('2d', { willReadFrequently: true });

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 2: an ordinary day in full bloom; 4: 11 November itself, full bloom under a petal shower
  const STAGES = { 2: { bloom: 1, fall: 14 }, 4: { bloom: 1, fall: 96 } };

  const S = {
    W: 0, H: 0, dpr: 1, fs: 10, cw: 6, ch: 12, cols: 0, rows: 0,
    atlas: null, acw: 0, ach: 0, quiet: null,
    t: 0, stage: 2, bloom: 1, bloomTarget: 1, fall: 8, fallTarget: 8,
    wind: 0.4, windBoost: 0, spawnAcc: 0,
    source: 'garden', video: null, videoURL: null, pivot: BG_L,
    motion: !reduceMotion, dirty: true,
    pointer: { x: 0, y: 0, vx: 0, vy: 0, t: 0, active: false },
    frames: 0, scene: null, dark: false, darkScore: -1,
  };
  const petals = [];
  const ground = [];

  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- sizing ---------- */
  function resize() {
    S.dpr = Math.min(window.devicePixelRatio || 1, 2);
    S.W = window.innerWidth;
    S.H = window.innerHeight;
    canvas.width = Math.round(S.W * S.dpr);
    canvas.height = Math.round(S.H * S.dpr);
    canvas.style.width = `${S.W}px`;
    canvas.style.height = `${S.H}px`;

    S.fs = clamp(S.W / 140, 9, 13);
    mctx.font = `500 ${S.fs}px ${FONT}`;
    S.cw = mctx.measureText('M').width || S.fs * 0.6;
    S.ch = S.fs * 1.2;
    S.cols = Math.ceil(S.W / S.cw);
    S.rows = Math.ceil(S.H / S.ch);
    sample.width = S.cols;
    sample.height = S.rows;
    S.cells = new Uint8Array(S.cols * S.rows * 4);
    S.prevL = new Float32Array(S.cols * S.rows);
    S.jit = new Int8Array(S.cols * S.rows);
    world.width = Math.round(S.cols * 1.5);
    world.height = Math.round(world.width * (S.rows * S.ch) / (S.cols * S.cw));

    buildAtlas();
    buildScene();
    buildQuiet();
    petals.length = 0;
    ground.length = 0;
    warmup(5);
    S.dirty = true;
  }

  function buildAtlas() {
    const a = document.createElement('canvas');
    const cw = Math.ceil(S.cw * S.dpr);
    const ch = Math.ceil(S.ch * S.dpr);
    a.width = cw * NG;
    a.height = ch;
    const c = a.getContext('2d');
    c.font = `500 ${S.fs * S.dpr}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';
    for (let g = 1; g < NG; g++) c.fillText(GLYPHS[g], g * cw + cw / 2, ch / 2 + 0.5);
    S.atlas = a; S.acw = cw; S.ach = ch;
    if (GL) GL.setAtlas(a);
  }

  // Cells behind UI text get quieter glyphs so the copy stays readable.
  // Copy blocks clear the field inside their box. The decorative kana column
  // only thins it, per character, so the canopy runs on behind it instead of being cut into a channel.
  const SOFT = '.vkana'; // nothing is marked quiet now: all copy sits on the field with a shadow (style.css)
  function charRects(el) {
    const out = [], range = document.createRange();
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      for (let k = 0; k < t.length; k++) {
        if (!t.data[k].trim()) continue;
        range.setStart(t, k); range.setEnd(t, k + 1);
        for (const r of range.getClientRects()) if (r.width && r.height) out.push(r);
      }
    }
    return out;
  }
  function buildQuiet() {
    const tq = performance.now();
    const q = new Uint8Array(S.cols * S.rows);
    const mark = (r, pad, feather, peak) => {
      const a0 = Math.floor((r.left - pad) / S.cw), a1 = Math.ceil((r.right + pad) / S.cw);
      const b0 = Math.floor((r.top - pad * 0.6) / S.ch), b1 = Math.ceil((r.bottom + pad * 0.6) / S.ch);
      for (let j = Math.max(0, b0 - feather); j <= Math.min(S.rows - 1, b1 + feather); j++) {
        for (let i = Math.max(0, a0 - feather); i <= Math.min(S.cols - 1, a1 + feather); i++) {
          const dist = Math.max(a0 - i, i - a1, b0 - j, j - b1, 0);
          const w = Math.round(peak * (1 - dist / (feather + 1)));
          const n = j * S.cols + i;
          if (w > q[n]) q[n] = w;
        }
      }
    };
    document.querySelectorAll('[data-quiet]').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (el.matches(SOFT)) for (const c of charRects(el)) mark(c, 2, 2, 200); // peak < 255: thin, never empty
      else mark(r, 6, 4, 255); // full weight over the copy, feathered over 4 cells
    });
    S.quiet = q;
    if (window.__sakura) { S.qCalls = (S.qCalls || 0) + 1; S.qMs = performance.now() - tq; }
    // fixed per-cell grain so flat areas do not band into rows of one glyph
    const r = mulberry32(77);
    S.grain = Int8Array.from({ length: S.cols * S.rows }, () => { const v = r(); return v < 0.3 ? -1 : v > 0.72 ? 1 : 0; });
  }

  /* ---------- the garden ---------- */
  function buildScene() {
    const w = world.width, h = world.height;
    const portrait = h > w * 1.05;
    const U = portrait ? w * 0.92 : h;
    const rnd = mulberry32(31);

    const horizon = portrait ? 0.7 : 0.71;
    const lawnY = (xn) => horizon - 0.035 * Math.sin(xn * Math.PI * 1.15 + 0.25) + 0.03 * xn;

    const ridge = (base, amp, seed) => {
      const r = mulberry32(seed), p1 = r() * TAU, p2 = r() * TAU;
      return Array.from({ length: 65 }, (_, i) => {
        const x = i / 64;
        return base - amp * (0.6 * Math.sin(x * 5.2 + p1) + 0.4 * Math.sin(x * 11.3 + p2) + 0.35);
      });
    };

    const cloud = (cx, cy, rx, ry, n, seed) => {
      const r = mulberry32(seed);
      const puffs = [];
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = Math.sqrt(r());
        const x = cx + Math.cos(a) * d * rx;
        // flatter base, billowing top
        const y = cy + Math.min(0.35, Math.sin(a)) * d * ry;
        const rad = (0.035 + r() * 0.06) * (1.2 - d * 0.5);
        puffs.push({ x, y, r: rad, shade: y > cy + ry * 0.15 ? 1 : 0 });
      }
      return { puffs, ph: r() * TAU };
    };

    const trees = portrait
      ? [makeTree(5, 0.5, lawnY(0.5) + 0.012, 1.0), makeTree(9, 0.08, lawnY(0.08) + 0.01, 0.55), makeTree(13, 0.93, lawnY(0.93) + 0.01, 0.48)]
      : [makeTree(9, 0.05, lawnY(0.05) + 0.01, 0.5), makeTree(5, 0.33, lawnY(0.33) + 0.012, 1.0), makeTree(13, 0.57, lawnY(0.57) + 0.006, 0.42)];

    // distant blossom trees along the far ridge
    const far = Array.from({ length: portrait ? 7 : 12 }, () => ({ x: rnd(), r: 0.012 + rnd() * 0.018, k: rnd() }));

    S.scene = {
      portrait, U, lawnY, trees, far,
      ridge1: ridge(horizon - 0.07, 0.035, 3),
      ridge2: ridge(horizon - 0.025, 0.025, 4),
      clouds: portrait
        ? [cloud(0.72, 0.42, 0.3, 0.06, 26, 2), cloud(0.2, 0.47, 0.2, 0.04, 14, 8)]
        : [cloud(0.74, 0.36, 0.2, 0.16, 46, 2), cloud(0.47, 0.13, 0.11, 0.05, 16, 8), cloud(0.12, 0.2, 0.09, 0.05, 12, 6)],
    };
  }

  function makeTree(seed, x, y, s) {
    const r = mulberry32(seed);
    const DEPTH = 5;
    const root = { len: 0.175, ang: -Math.PI / 2 + (r() - 0.5) * 0.12, w: 0.024, depth: 0, kids: [], blooms: null };
    const grow = (b, absAng) => {
      if (b.depth >= DEPTH) { b.blooms = blooms(8, 0.075); return; }
      const n = b.depth === 0 ? 3 : r() < 0.55 ? 2 : 3;
      const spread = b.depth === 0 ? 0.55 : 0.46;
      for (let i = 0; i < n; i++) {
        let ang = (i - (n - 1) / 2) * (spread + r() * 0.22) + (r() - 0.5) * 0.25;
        const abs = absAng + ang;
        // somei-yoshino habit: deeper limbs drift toward the horizontal
        if (b.depth >= 1) {
          const target = abs < -Math.PI / 2 ? -Math.PI + 0.38 : -0.38;
          ang += (target - abs) * 0.13;
        }
        const k = {
          len: b.len * (b.depth === 0 ? 0.62 : 0.74 + r() * 0.12), ang,
          w: b.w * 0.62, depth: b.depth + 1, kids: [], blooms: null,
        };
        if (k.depth >= 2) k.blooms = blooms(k.depth >= 4 ? 4 : 2, 0.06);
        b.kids.push(k);
        grow(k, absAng + ang);
      }
    };
    function blooms(n, spread) {
      return Array.from({ length: n }, () => {
        const a = r() * TAU, d = Math.sqrt(r()) * spread;
        return { dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.7 - 0.02, r: 0.026 + r() * 0.03, ord: r() };
      });
    }
    grow(root, root.ang);
    return { x, y, s, root, phase: r() * TAU, tips: [] };
  }

  function drawGarden(t) {
    const w = world.width, h = world.height, sc = S.scene, U = sc.U;
    wctx.fillStyle = css(PAL.bg);
    wctx.fillRect(0, 0, w, h);

    // clouds — soft white mass, slightly greyer underside
    for (const cl of sc.clouds) {
      const ox = Math.sin(t * 0.04 + cl.ph) * 0.012 * w;
      for (const p of cl.puffs) {
        const x = p.x * w + ox, y = p.y * h, r = p.r * U;
        const g = wctx.createRadialGradient(x, y, 0, x, y, r);
        const c = p.shade ? [228, 238, 243] : PAL.white;
        g.addColorStop(0, css(c, 1));
        g.addColorStop(0.55, css(c, 0.9));
        g.addColorStop(1, css(c, 0));
        wctx.fillStyle = g;
        wctx.beginPath(); wctx.arc(x, y, r, 0, TAU); wctx.fill();
      }
    }

    // far ridges
    const ridgeFill = (pts, col) => {
      wctx.fillStyle = css(col);
      wctx.beginPath(); wctx.moveTo(0, h);
      pts.forEach((v, i) => wctx.lineTo((i / (pts.length - 1)) * w, v * h));
      wctx.lineTo(w, h); wctx.fill();
    };
    ridgeFill(sc.ridge1, [150, 186, 198]);
    for (const f of sc.far) {
      const i = Math.round(f.x * 64), y = sc.ridge2[i] * h;
      wctx.fillStyle = css(f.k > 0.5 ? [236, 178, 196] : [226, 190, 204]);
      wctx.beginPath(); wctx.ellipse(f.x * w, y - f.r * U * 0.4, f.r * U * 1.4, f.r * U, 0, 0, TAU); wctx.fill();
    }
    ridgeFill(sc.ridge2, [138, 174, 180]);

    // lawn
    const top = (xn) => sc.lawnY(xn) * h;
    const lg = wctx.createLinearGradient(0, h * 0.62, 0, h);
    lg.addColorStop(0, 'rgb(150,186,172)');
    lg.addColorStop(1, 'rgb(128,166,150)');
    wctx.fillStyle = lg;
    wctx.beginPath(); wctx.moveTo(0, h);
    for (let i = 0; i <= 48; i++) wctx.lineTo((i / 48) * w, top(i / 48));
    wctx.lineTo(w, h); wctx.fill();

    // wind travelling across the grass
    wctx.lineWidth = Math.max(1, U * 0.004);
    for (let k = 0; k < 9; k++) {
      const f = (k + 0.5) / 9;
      wctx.strokeStyle = k % 2 ? 'rgba(92,132,116,.95)' : 'rgba(200,222,212,.9)';
      wctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const xn = i / 60, y0 = top(xn);
        const y = y0 + (h - y0) * f * f + Math.sin(xn * 14 + k * 1.7 - t * (1 + S.wind) * 1.6) * U * 0.006 * (1 + f);
        i ? wctx.lineTo(xn * w, y) : wctx.moveTo(xn * w, y);
      }
      wctx.stroke();
    }

    for (const tr of sc.trees) drawTree(tr, t, w, h, U);
  }

  function drawTree(tr, t, w, h, U) {
    const s = tr.s * U;
    const tips = [];
    const gust = S.wind + S.windBoost;
    wctx.lineCap = 'round';
    wctx.strokeStyle = 'rgb(58,50,56)';
    const rec = (b, x, y, a) => {
      const sway = b.depth * (Math.sin(t * 1.1 + tr.phase + b.depth * 0.8) * 0.018 + gust * 0.022);
      const ang = a + b.ang + sway;
      const x2 = x + Math.cos(ang) * b.len * s;
      const y2 = y + Math.sin(ang) * b.len * s;
      wctx.lineWidth = Math.max(0.7, b.w * s);
      wctx.beginPath(); wctx.moveTo(x, y); wctx.lineTo(x2, y2); wctx.stroke();
      if (b.blooms) tips.push(x2, y2, b);
      for (const k of b.kids) rec(k, x2, y2, ang);
    };
    rec(tr.root, tr.x * w, tr.y * h, 0);
    tr.tips = tips;

    // blossoms in three passes: shadow, body, highlight
    const bloom = S.bloom, grow = 0.5 + 0.5 * bloom;
    const passes = [
      [PAL.pinkDeep, 1.0, 0.08, 0.42],
      [PAL.pinkMid, 0.88, 0, 0],
      [PAL.pinkLight, 0.5, -0.25, -0.32],
    ];
    for (const [col, rs, ox, oy] of passes) {
      wctx.fillStyle = css(col);
      wctx.beginPath();
      for (let i = 0; i < tips.length; i += 3) {
        const x = tips[i], y = tips[i + 1], b = tips[i + 2];
        for (const c of b.blooms) {
          if (c.ord > bloom) continue;
          const r = c.r * s * rs * grow;
          const cx = x + c.dx * s + ox * r, cy = y + c.dy * s + oy * r;
          wctx.moveTo(cx + r, cy);
          wctx.arc(cx, cy, r, 0, TAU);
        }
      }
      wctx.fill();
    }
  }

  /* ---------- petals ---------- */
  function spawnPetals(dt) {
    // over a video, petals only fall on the day itself (the shower); the clip letters itself the rest of the year
    if (S.source !== 'garden' && S.fall <= 40) { S.spawnAcc = 0; return; }
    S.spawnAcc += S.fall * dt;
    const w = world.width, h = world.height;
    while (S.spawnAcc >= 1) {
      S.spawnAcc -= 1;
      if (petals.length > 720) break;
      let x, y;
      if (S.source === 'garden' && S.fall > 40 && Math.random() < 0.45) {
        // the birthday shower: petals also drift in across the whole sky, not only from the crowns
        x = Math.random() * w * 1.1 - w * 0.05;
        y = -Math.random() * h * 0.08;
      } else if (S.source === 'garden') {
        const tr = S.scene.trees[Math.random() < 0.7 ? 1 % S.scene.trees.length : Math.floor(Math.random() * S.scene.trees.length)];
        const n = tr.tips.length / 3;
        if (!n) continue;
        const k = Math.floor(Math.random() * n) * 3;
        x = tr.tips[k] + (Math.random() - 0.5) * S.scene.U * 0.06;
        y = tr.tips[k + 1] + (Math.random() - 0.5) * S.scene.U * 0.04;
      } else {
        x = Math.random() * w * 1.1 - w * 0.1;
        y = -4 - Math.random() * h * 0.1;
      }
      petals.push({ id: ++petalSerial % 1000, x, y, vx: 0, vy: 0, ph: Math.random() * TAU, s: Math.random() < 0.3 ? 2 : 1.3, dead: false });
    }
  }

  function updatePetals(dt) {
    const w = world.width, h = world.height, U = S.scene.U, p0 = S.pointer;
    const wind = (S.wind + S.windBoost) * U * 0.09;
    const R = U * 0.14, R2 = R * R;
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.vx += (wind - p.vx) * Math.min(1, dt * 1.1);
      p.vy += (U * 0.045 - p.vy) * Math.min(1, dt * 1.4);
      if (p0.active) {
        const dx = p.x - p0.x, dy = p.y - p0.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const f = 1 - Math.sqrt(d2) / R;
          p.vx += p0.vx * f * dt * 5;
          p.vy += p0.vy * f * dt * 5;
        }
      }
      p.x += (p.vx + Math.sin(S.t * 3.1 + p.ph) * U * 0.03) * dt;
      p.y += (p.vy + Math.cos(S.t * 2.3 + p.ph) * U * 0.015) * dt;

      const floor = S.source === 'garden' ? S.scene.lawnY(p.x / w) * h + 2 + (p.ph % 1) * (h - S.scene.lawnY(p.x / w) * h) : h + 4;
      if (p.y >= floor && S.source === 'garden') {
        const cap = S.fall > 40 ? 1400 : 380;
        if (ground.length < cap) ground.push({ x: p.x, y: p.y, s: p.s, k: (p.id * 7) & 3, life: S.fall > 40 ? 40 : 12 });
        p.dead = true;
        petals.splice(i, 1);
      } else if (p.y > h + 6 || p.x < -w * 0.2 || p.x > w * 1.2 || p.y < -h * 0.3) {
        p.dead = true;
        petals.splice(i, 1);
      }
    }
    for (let i = ground.length - 1; i >= 0; i--) {
      ground[i].life -= dt * (S.fall > 40 ? 0.5 : 1);
      if (ground[i].life <= 0) ground.splice(i, 1);
    }
  }

  /* ---------- video source ---------- */
  function drawVideo() {
    const v = S.video, w = world.width, h = world.height;
    wctx.fillStyle = css(PAL.bg);
    wctx.fillRect(0, 0, w, h);
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    const k = Math.max(w / v.videoWidth, h / v.videoHeight);
    const dw = v.videoWidth * k, dh = v.videoHeight * k;
    wctx.drawImage(v, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  /* ---------- simulation ---------- */
  function step(dt) {
    S.t += dt;
    const e = 1 - Math.exp(-dt * 1.6);
    S.bloom = lerp(S.bloom, S.bloomTarget, e);
    S.fall = lerp(S.fall, S.fallTarget, e);
    const base = 0.35 + 0.28 * Math.sin(S.t * 0.17) + 0.16 * Math.sin(S.t * 0.53 + 1.3);
    S.wind = lerp(S.wind, base, 1 - Math.exp(-dt * 0.8));
    S.windBoost *= Math.exp(-dt * 0.9);
    S.pointer.vx *= Math.exp(-dt * 6);
    S.pointer.vy *= Math.exp(-dt * 6);
    spawnPetals(dt);
    updatePetals(dt);
  }

  function warmup(seconds) {
    if (!S.scene) return;
    drawGarden(S.t); // fills tree tips for spawning
    for (let i = 0; i < seconds * 20; i++) step(0.05);
  }

  function composeSource() {
    if (S.source === 'video' && S.video) drawVideo();
    else drawGarden(S.t);
  }

  // Pass 1: per cell, a colour sampled from the source and a glyph index (RGB = colour, A = glyph; 0 = empty).
  let rng = 0x9e3779b9;
  const rand = () => { rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5; return (rng >>> 0) / 4294967296; };
  const [BR, BG, BB] = PAL.bg, [IR, IG, IB] = PAL.ink;

  function computeCells() {
    sctx.drawImage(world, 0, 0, S.cols, S.rows);
    const d = sctx.getImageData(0, 0, S.cols, S.rows).data;
    const DARK_FLOOR = 0.15;
    // A video that is mostly black switches the page to a black ground (with hysteresis). Decided before the
    // cell pass, and only on decoded frames, so even the first video frame is drawn on the right ground.
    const vReady = S.source === 'video' && S.video && S.video.readyState >= 2 && S.video.videoWidth;
    let firstRead = false;
    if (S.source !== 'video' || !S.video) S.darkScore = -1;
    else if (vReady) {
      firstRead = S.darkScore < 0;
      let darkCount = 0;
      for (let o = 0; o < d.length; o += 4) if (lum(d[o], d[o + 1], d[o + 2]) < DARK_FLOOR) darkCount++;
      S.darkScore = lerp(S.darkScore, darkCount / (S.cols * S.rows), S.darkScore < 0 ? 1 : 0.15);
    }
    const wantDark = S.darkScore > (S.dark ? 0.42 : 0.55);
    if (wantDark !== S.dark) setGround(wantDark, firstRead);
    const cells = S.cells, pv = S.pivot, q = S.quiet, gr = S.grain, prev = S.prevL, jit = S.jit;
    const top = NG - 1, churn = S.motion, dark = S.dark;
    let sum = 0;
    for (let n = 0, total = S.cols * S.rows; n < total; n++) {
      const o = n * 4;
      const r = d[o], g = d[o + 1], b = d[o + 2];
      const L = lum(r, g, b);
      sum += L;
      // glyph field: every cell slowly re-rolls its character; cells whose source changed re-roll fast
      const delta = Math.abs(L - prev[n]);
      prev[n] = L;
      if (churn && rand() < 0.02 + delta * 10) jit[n] = Math.floor(rand() * 9) - 4;

      let t = 0, cr = 0, cg = 0, cb = 0, sheen = false, pinkCell = false;
      const pk = (r - g) / 255;
      const garden = S.source === 'garden';
      if (dark) {
        // dark ground: black stays plain black, only the lit subject becomes glyphs
        if (L >= DARK_FLOOR) {
          t = clamp((L - DARK_FLOOR) / 0.7, 0.08, 1);
          const m = L * 255, k = 1.45, lift = 1.1 + (1 - L) * 0.35;
          cr = clamp((m + (r - m) * k) * lift, 0, 255); cg = clamp((m + (g - m) * k) * lift, 0, 255); cb = clamp((m + (b - m) * k) * lift, 0, 255);
        }
      } else if (pk > (garden ? 0.14 : 0.1) && r - b > 4 && r > 140) {
        // blossom mass: one dense silhouette; haze at the rim falls back to the (empty) sky band
        const lit = clamp((L - 0.76) / 0.14, 0, 1), shade = clamp((0.66 - L) / 0.2, 0, 1);
        // lit petals take the dense end of the ramp: one bright mass, like the cloud in the reference
        t = lit > 0 ? 0.86 + lit * 0.14 : clamp(0.72 + pk * 0.3 + shade * 0.16, 0, 1);
        pinkCell = true;
        if (lit > 0) {
          const base = PAL.pinkLight, k = 0.15 + lit * 0.4; // brighter than the sky (L .78) so the mass separates
          cr = base[0] + (255 - base[0]) * k; cg = base[1] + (255 - base[1]) * k; cb = base[2] + (255 - base[2]) * k;
          sheen = lit > 0.3;
        } else if (shade > 0) {
          cr = lerp(PAL.pinkMid[0], PAL.pinkDeep[0], shade); cg = lerp(PAL.pinkMid[1], PAL.pinkDeep[1], shade); cb = lerp(PAL.pinkMid[2], PAL.pinkDeep[2], shade);
        } else {
          [cr, cg, cb] = PAL.pinkMid;
        }
      } else {
        const dl = L - pv;
        if (dl > 0) {
          const tt = dl / (1 - pv);
          if (tt >= (garden ? 0.2 : 0.1)) {
            t = tt; const k = 0.35 + tt * 0.55;
            cr = r + (255 - r) * k; cg = g + (255 - g) * k; cb = b + (255 - b) * k;
          }
        } else {
          const tt = -dl / pv;
          if (tt >= (garden ? 0.18 : 0.09)) {
            t = tt; const m = L * 255, k = 0.08 + tt * 0.7;
            const sr = m + (r - m) * 1.3, sg = m + (g - m) * 1.3, sb = m + (b - m) * 1.3;
            cr = sr + (IR - sr) * k; cg = sg + (IG - sg) * k; cb = sb + (IB - sb) * k;
          }
        }
      }
      if (!t) { cells[o + 3] = 0; continue; }
      // gamma keeps faint areas in light punctuation; the shimmer grows with density
      let g2 = clamp(1 + Math.round(Math.pow(t, 1.5) * (top - 1) + (jit[n] + gr[n] * 2) * Math.min(1, t * 2.2) * (pinkCell ? 0.5 : 1)), 1, top);
      if (q[n]) {
        // keep the shape, drop the weight behind copy (feathered)
        const w = q[n] / 255;
        // inside the copy itself the field is empty; the 4-cell feather around it only thins
        if (w > 0.99 || t < 0.35 * w + gr[n] * 0.06 * w) { cells[o + 3] = 0; continue; }
        g2 = clamp(Math.round(g2 * (1 - 0.7 * w)), 1, top);
        const [qr, qg, qb] = dark ? [0, 0, 0] : [BR, BG, BB];
        const pull = 0.45 * w;
        cr += (qr - cr) * pull; cg += (qg - cg) * pull; cb += (qb - cb) * pull;
        sheen = false;
      }
      cells[o] = cr; cells[o + 1] = cg; cells[o + 2] = cb; cells[o + 3] = g2 | (sheen ? 128 : 0);
    }
    // petals are lettered straight into the grid so a one-cell petal never averages away
    const kx = S.cols / world.width, ky = S.rows / world.height;
    const put = (x, y, g3, col) => {
      const i = Math.floor(x * kx), j = Math.floor(y * ky);
      if (i < 0 || j < 0 || i >= S.cols || j >= S.rows) return;
      const n = j * S.cols + i;
      if (q[n] > 96) return; // feathered halo counts too, so petals never letter over copy
      const o = n * 4;
      cells[o] = col[0]; cells[o + 1] = col[1]; cells[o + 2] = col[2]; cells[o + 3] = g3;
    };
    if (S.source === 'garden' || S.fall > 40) {
    for (const gp of ground) if (gp.life > 0.3) put(gp.x, gp.y, gp.s > 1.5 ? PETAL_BIG[gp.k & 3] : PETAL_SMALL[gp.k & 3], gp.s > 1.5 ? PAL.pinkMid : PAL.pinkDeep);
    for (const p of petals) {
      const spin = (Math.floor(S.t * 6 + p.ph * 3) & 3);
      put(p.x, p.y, p.s > 1.5 ? PETAL_BIG[spin] : PETAL_SMALL[spin], p.s > 1.5 ? PAL.pinkDeep : PAL.pinkMid);
    }
    } // garden petals all year; over a video only the 11 November shower
    S.meanL = sum / (S.cols * S.rows);
    if (S.source === 'video') S.pivot = lerp(S.pivot, clamp(S.meanL, 0.28, 0.82), 0.08);
    else S.pivot = BG_L;
  }

  // Pass 2: draw the grid. WebGL does it in one draw call; 2D text is the fallback.
  function present() {
    if (GL) { GL.draw(); return; }
    const cells = S.cells, cwp = S.cw * S.dpr, chp = S.ch * S.dpr;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = `500 ${S.fs * S.dpr}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let j = 0; j < S.rows; j++) {
      const y = j * chp + chp / 2;
      for (let i = 0; i < S.cols; i++) {
        const o = (j * S.cols + i) * 4, g3 = cells[o + 3] & 127;
        if (!g3) continue;
        ctx.fillStyle = `rgb(${cells[o]},${cells[o + 1]},${cells[o + 2]})`;
        ctx.fillText(GLYPHS[g3], i * cwp + cwp / 2, y);
      }
    }
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function setGround(dark, instant) {
    S.dark = dark;
    // the first decision for a new video snaps (no sky-blue flash under a black clip); later flips ease
    if (instant) {
      document.body.classList.add('snap');
      document.body.dataset.ground = dark ? 'dark' : 'sky';
      void document.body.offsetWidth;
      requestAnimationFrame(() => document.body.classList.remove('snap'));
    } else document.body.dataset.ground = dark ? 'dark' : 'sky';
    themeMeta.setAttribute('content', dark ? '#000000' : '#A9CFDD');
    S.dirty = true;
  }

  function renderAscii() { computeCells(); present(); }

  function makeGL(cv) {
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const hi = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!hi || hi.precision === 0) return null;
    const sh = (type, src) => {
      const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
      return o;
    };
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision highp float;
uniform sampler2D uCells, uAtlas;
uniform vec2 uGrid, uCell, uAtlasCell, uAtlasSize;
uniform float uH, uTime, uIri;
void main(){
  vec2 p = vec2(gl_FragCoord.x, uH - gl_FragCoord.y);
  vec2 ij = floor(p / uCell);
  if (ij.x >= uGrid.x || ij.y >= uGrid.y) { gl_FragColor = vec4(0.); return; }
  vec4 c = texture2D(uCells, (ij + .5) / uGrid);
  float g = floor(c.a * 255. + .5);
  float lit = step(127.5, g);
  g -= lit * 128.;
  if (g < .5) { gl_FragColor = vec4(0.); return; }
  vec2 local = clamp(floor(p - floor(ij * uCell + .5)), vec2(0.), uAtlasCell - 1.);
  float m = texture2D(uAtlas, (vec2(g * uAtlasCell.x, 0.) + local + .5) / uAtlasSize).a;
  vec3 col = c.rgb;
  // thin-film sheen on the brightest glyphs: drifts across the field like oil on water
  float l = dot(col, vec3(.2126, .7152, .0722));
  float ph = ij.x * .012 + ij.y * .019 - uTime * .06;
  vec3 film = mix(mix(vec3(.98, .78, .87), vec3(.74, .89, 1.), .5 + .5 * cos(6.28318 * ph)), vec3(.85, .8, 1.), .5 + .5 * sin(6.28318 * ph * 1.7));
  col = mix(col, film * col.r * 1.08, smoothstep(.78, 1., l) * uIri * lit);
  gl_FragColor = vec4(col * m, m);
}`));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (err) {
      console.warn('ASCII: WebGL unavailable, using 2D canvas.', err);
      return null;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(prog, n);
    const tex = (unit) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    const tCells = tex(0), tAtlas = tex(1);
    gl.uniform1i(U('uCells'), 0);
    gl.uniform1i(U('uAtlas'), 1);
    gl.uniform1f(U('uIri'), 0.38);
    const uTime = U('uTime');
    return {
      setAtlas(a) {
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tAtlas);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a);
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(U('uGrid'), S.cols, S.rows);
        gl.uniform2f(U('uCell'), S.cw * S.dpr, S.ch * S.dpr);
        gl.uniform2f(U('uAtlasCell'), S.acw, S.ach);
        gl.uniform2f(U('uAtlasSize'), a.width, a.height);
        gl.uniform1f(U('uH'), cv.height);
      },
      draw() {
        gl.uniform1f(uTime, S.t);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tCells);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S.cols, S.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, S.cells);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }

  let petalSerial = 0;

  /* ---------- the day: Sakura is celebrated every 11 November ---------- */
  const BDAY_MONTH = 10, BDAY_DATE = 11; // 0-based month: November
  const countN = $('#count-n'), countL = $('#count-l');
  const PREVIEW = (() => {
    // ?date=YYYY-MM-DD previews another day (e.g. the birthday itself) at the current time of day
    const q = new URLSearchParams(location.search).get('date');
    return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q.split('-').map(Number) : null;
  })();
  function localNow() {
    const n = new Date();
    return PREVIEW ? new Date(PREVIEW[0], PREVIEW[1] - 1, PREVIEW[2], n.getHours(), n.getMinutes(), n.getSeconds()) : n;
  }
  function localToday() {
    const d = localNow();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function daysUntilBirthday() {
    const today = localToday();
    let next = new Date(today.getFullYear(), BDAY_MONTH, BDAY_DATE);
    if (next < today) next = new Date(today.getFullYear() + 1, BDAY_MONTH, BDAY_DATE);
    return Math.round((next - today) / 864e5); // round absorbs DST hours
  }
  // the big countdown: whole days left after today, then what is left of today as hh:mm:ss
  const cdD = $('#cd-d'), cdU = $('#cd-u'), cdT = $('#cd-t');
  const pad = (n) => String(n).padStart(2, '0');
  function tickCountdown() {
    const days = daysUntilBirthday();
    if (days === 0) return;
    const now = localNow();
    const left = Math.max(0, Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
    const d = days - 1 + (left >= 86400 ? 1 : 0), r = left % 86400;
    cdD.textContent = String(d);
    cdU.textContent = d === 1 ? 'day' : 'days';
    cdT.textContent = `${pad(Math.floor(r / 3600))}:${pad(Math.floor(r / 60) % 60)}:${pad(r % 60)}`;
  }

  let lastDays = null;
  function updateDay() {
    const days = daysUntilBirthday();
    if (days === lastDays) return;
    lastDays = days;
    const today = days === 0;
    document.body.dataset.day = today ? 'today' : 'count';
    countN.textContent = today ? 'Today' : String(days);
    countL.textContent = today ? '11 November · every year' : `${days === 1 ? 'day' : 'days'} until 11.11`;
    setStage(today ? 4 : 2);
  }

  /* ---------- loop ---------- */
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const elapsed = now - last;
    if (S.motion) {
      if (elapsed < 1000 / 31) return;
      step(Math.min(0.05, elapsed / 1000));
    } else if (!S.dirty) {
      return;
    }
    last = now;
    const p0 = performance.now();
    composeSource();
    const p1 = performance.now();
    renderAscii();
    if (window.__sakura) { const pf = (S.perf ||= { compose: 0, render: 0 }); pf.compose = lerp(pf.compose, p1 - p0, 0.1); pf.render = lerp(pf.render, performance.now() - p1, 0.1); }
    S.dirty = false;
    S.frames++;
  }

  /* ---------- UI ---------- */
  function setStage(n) {
    S.stage = n;
    S.bloomTarget = STAGES[n].bloom;
    S.fallTarget = STAGES[n].fall;
    if (!S.motion) {
      S.bloom = S.bloomTarget; S.fall = S.fallTarget;
      petals.length = 0; ground.length = 0; warmup(5);
    }
    S.dirty = true;
  }

  // no toggle: motion follows the visitor's reduced-motion setting only
  function setMotion(on) {
    S.motion = on;
    if (S.video) on ? S.video.play().catch(() => {}) : S.video.pause();
    S.dirty = true;
  }

  // pointer = wind
  function onPointer(e) {
    const now = performance.now();
    const x = (e.clientX / S.W) * world.width;
    const y = (e.clientY / S.H) * world.height;
    const p = S.pointer;
    if (p.active) {
      const dt = Math.max(8, now - p.t) / 1000;
      p.vx = lerp(p.vx, (x - p.x) / dt, 0.5);
      p.vy = lerp(p.vy, (y - p.y) / dt, 0.5);
      S.windBoost = clamp(S.windBoost + ((x - p.x) / world.width) * 2.2, -1.6, 1.6);
    }
    p.x = x; p.y = y; p.t = now; p.active = true;
  }
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });
  document.addEventListener('pointerleave', () => { S.pointer.active = false; });

  /* ---------- video ---------- */
  // The page plays one clip, the user's Sakura.mp4. The procedural garden only holds the field until the
  // clip's first frame decodes (and stays as the fallback if this browser cannot play it).
  const VIDEO = 'media/sakura.mp4';
  function loadVideo(url) {
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    v.src = url;
    v.addEventListener('loadeddata', () => {
      S.video = v;
      S.source = 'video';
      document.body.dataset.source = 'video';
      petals.length = 0; ground.length = 0;
      if (S.motion) v.play().catch(() => {});
      S.dirty = true;
    }, { once: true });
  }

  /* ---------- boot ---------- */
  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120); });
  document.addEventListener('visibilitychange', () => {
    if (!S.video || S.source !== 'video') return;
    document.hidden ? S.video.pause() : S.motion && S.video.play().catch(() => {});
  });

  // copy that reflows after a late web font must re-cut its quiet zone
  document.fonts?.addEventListener?.('loadingdone', () => { if (S.cols) { buildQuiet(); S.dirty = true; } });
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => { if (S.cols) { buildQuiet(); S.dirty = true; } });
    document.querySelectorAll('.title, .date, .poem, .wish, .count').forEach((el) => ro.observe(el));
  }

  async function boot() {
    try { await document.fonts.load(`500 12px ${FONT}`); await document.fonts.ready; } catch (_) {}
    resize();
    updateDay();
    tickCountdown();
    // every second: the clock ticks, and the page crosses midnight into (or out of) the day on its own
    setInterval(() => { updateDay(); tickCountdown(); }, 1000);
    setMotion(S.motion);
    requestAnimationFrame(frame);

    loadVideo(VIDEO);
  }
  if (new URLSearchParams(location.search).has('debug')) window.__sakura = { S, world, sample };
  boot();
})();
