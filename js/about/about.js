/**
 * about.js — About page (about.html, scss/_about.scss).
 */

import { HERO_DONE, heroDone, introStep, loader } from "../shared/intro-state.js";
import { HERO_KV, LIT_RANK } from "../shared/kv-engine.js";
import { nextFrame, pageScrollY } from "../shared/util.js";

// ── About page ──
// Strings of the artwork, in tile coordinates (480 × 440): x at the top edge, beads as y positions.
// Every string of a tile is parallel: x = x0 + slope · y.
// The desktop crops the tile to 440 px; phones show its full 569 px (129 more at the top of tile 3, at the bottom of 6).
const STRING_SETS = {
  3: {
    slope: -0.22866,
    bottom: 440,
    // on phones it stands right above tile 6: same slant as the strings there, turned about the middle of the tile
    phone: { top: -129, bottom: 440, slope: -0.32492, shift: 14.9 },
    strings: [
      [84.36, [94.5]], [144.7, [-43.5]], [205.03, [114.9]], [263.51, [35.9]], [321.99, []]
    ]
  },
  6: {
    slope: -0.32492,
    bottom: 392, // tied to the hill in front of them, which lies lower on phones
    phone: { top: 0, bottom: 484 },
    strings: [
      [349.7, []], [409.64, [403.9]], [469.58, [351.1]], [529.53, [301.2]], [589.47, [422.5]]
    ]
  }
};
const STRING_MODES = 4; // harmonics
const STRING_MAX = 17; // largest swing, tile px

// One canvas of strings. Each string is fixed at both ends; plucking it at a point excites its harmonics like a real
// string (amplitudes of a triangular pluck), then every harmonic rings and fades on its own.
const createStrings = (canvas) => {
  const set = STRING_SETS[canvas.dataset.strings];
  const tile = canvas.closest(".about-page__tile");
  const ctx = canvas.getContext("2d");
  let slope, norm, dir, nor; // slant · its length per y · along the string, downwards · across it, to the right
  const slant = (value) => {
    slope = value;
    norm = Math.hypot(1, slope);
    dir = [slope / norm, 1 / norm];
    nor = [dir[1], -dir[0]];
  };
  let scale = 1;
  let frame = 0;
  let last = 0;
  let strings = [];
  let version = 0; // grows with every redraw, so the live artwork knows when to take a new copy

  let area = { top: 0, height: 440 }; // the part of the tile that this canvas covers

  const layout = () => {
    const phone = matchMedia("(max-width: 1023px)").matches;
    slant((phone && set.phone.slope) || set.slope);
    const shift = (phone && set.phone.shift) || 0;
    area = phone ? { top: set.phone.top, height: 569 } : { top: 0, height: 440 };
    const box = canvas.getBoundingClientRect();
    const clip = tile.getBoundingClientRect();
    if (!box.width || !clip.width) return;
    const css = box.width / 480;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    scale = canvas.width / 480;
    // the ends sit where the string leaves the visible part of the tile
    const view = {
      left: (clip.left - box.left) / css,
      right: (clip.right - box.left) / css,
      top: area.top + (clip.top - box.top) / css,
      bottom: Math.min(phone ? set.phone.bottom : set.bottom, area.top + (clip.bottom - box.top) / css)
    };
    strings = set.strings.map(([left, beads], i) => {
      const x0 = left + shift;
      const yRight = (view.right - x0) / slope;
      const yLeft = (view.left - x0) / slope;
      const y0 = Math.max(view.top, yRight);
      const y1 = Math.max(y0 + 1, Math.min(view.bottom, yLeft));
      const old = strings[i];
      return {
        x0,
        y0,
        y1,
        beads,
        length: (y1 - y0) * norm,
        visible: y1 - y0 > 12,
        hz: 6.2 + i * 0.55, // shorter / thinner towards the right
        re: old?.re || new Float32Array(STRING_MODES),
        im: old?.im || new Float32Array(STRING_MODES)
      };
    });
    draw();
  };

  const offset = (s, t) => {
    if (t <= 0 || t >= 1) return 0;
    let v = 0;
    for (let n = 0; n < STRING_MODES; n++) v += s.re[n] * Math.sin((n + 1) * Math.PI * t);
    return v;
  };

  const trace = (s, sign) => {
    const steps = 32;
    // outside its fixed ends the string goes on straight (it is hidden or clipped there)
    ctx.beginPath();
    ctx.moveTo(s.x0 + slope * (area.top - 20), area.top - 20);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = s.y0 + (s.y1 - s.y0) * t;
      const o = offset(s, t) * sign;
      ctx.lineTo(s.x0 + slope * y + nor[0] * o, y + nor[1] * o);
    }
    ctx.lineTo(s.x0 + slope * 600, 600);
    ctx.stroke();
  };

  const draw = () => {
    version++;
    ctx.setTransform(scale, 0, 0, scale, 0, -area.top * scale);
    ctx.clearRect(0, area.top, 480, area.height);
    ctx.strokeStyle = ctx.fillStyle = "#fff";
    ctx.lineWidth = 4.7;
    ctx.lineJoin = "round";
    for (const s of strings) {
      if (energy(s) > 0.6) {
        // the eye sees a vibrating string on both sides at once
        ctx.globalAlpha = 0.3;
        trace(s, -1);
        ctx.globalAlpha = 1;
      }
      trace(s, 1);
      for (const beadY of s.beads) {
        const o = offset(s, (beadY - s.y0) / (s.y1 - s.y0));
        ctx.save();
        ctx.translate(s.x0 + slope * beadY + nor[0] * o, beadY + nor[1] * o);
        ctx.transform(nor[0], nor[1], dir[0], dir[1], 0, 0);
        ctx.beginPath();
        ctx.moveTo(2.35, -20.3);
        ctx.bezierCurveTo(2.35, -13.4, 9, -6.9, 9, 0);
        ctx.bezierCurveTo(9, 6.9, 2.35, 13.4, 2.35, 20.3);
        ctx.lineTo(-2.35, 20.3);
        ctx.bezierCurveTo(-2.35, 13.4, -9, 6.9, -9, 0);
        ctx.bezierCurveTo(-9, -6.9, -2.35, -13.4, -2.35, -20.3);
        ctx.fill();
        ctx.restore();
      }
    }
  };

  const energy = (s) => {
    let e = 0;
    for (let n = 0; n < STRING_MODES; n++) e += Math.hypot(s.re[n], s.im[n]);
    return e;
  };

  const tick = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    let ringing = false;
    for (const s of strings) {
      if (energy(s) < 0.12) {
        s.re.fill(0);
        s.im.fill(0);
        continue;
      }
      ringing = true;
      for (let n = 0; n < STRING_MODES; n++) {
        const fade = Math.exp(-(1.5 + n * 1.1) * dt); // higher harmonics die first
        const a = 2 * Math.PI * s.hz * (n + 1) * dt;
        const re = s.re[n];
        s.re[n] = (re * Math.cos(a) - s.im[n] * Math.sin(a)) * fade;
        s.im[n] = (re * Math.sin(a) + s.im[n] * Math.cos(a)) * fade;
      }
    }
    draw();
    frame = ringing ? requestAnimationFrame(tick) : 0;
  };

  const pluck = (index, t, amount) => {
    const s = strings[index];
    if (!s?.visible) return;
    const p = Math.max(0.08, Math.min(0.92, t));
    const size = amount * Math.min(1, s.length / 200); // a short string cannot swing far
    const room = Math.max(0, 1 - energy(s) / (STRING_MAX * 1.6));
    for (let n = 1; n <= STRING_MODES; n++) {
      s.re[n - 1] += (room * 2 * size * Math.sin(n * Math.PI * p)) / (n * n * Math.PI * Math.PI * p * (1 - p));
    }
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const toTile = (x, y) => {
    const box = canvas.getBoundingClientRect();
    return [((x - box.left) / box.width) * 480, area.top + ((y - box.top) / box.height) * area.height];
  };
  const side = (s, [x, y]) => (x - s.x0 - slope * y) / norm;

  return {
    canvas,
    layout,
    get version() {
      return version;
    },
    get area() {
      return area;
    },
    // the pointer went from a to b (client px): pluck every string in between, harder when it moves faster
    sweep(a, b, speed) {
      const p = toTile(...a);
      const q = toTile(...b);
      strings.forEach((s, i) => {
        const da = side(s, p);
        const db = side(s, q);
        if (da === db || da > 0 === db > 0) return;
        const y = p[1] + ((q[1] - p[1]) * da) / (da - db);
        const t = (y - s.y0) / (s.y1 - s.y0);
        if (t > 0.01 && t < 0.99) pluck(i, t, Math.sign(db - da) * Math.min(STRING_MAX, 5 + speed * 9));
      });
    },
    tap(point) {
      const p = toTile(...point);
      const t = (s) => (p[1] - s.y0) / (s.y1 - s.y0);
      let best = -1;
      strings.forEach((s, i) => {
        if (t(s) < 0 || t(s) > 1 || Math.abs(side(s, p)) > 26) return;
        if (best < 0 || Math.abs(side(s, p)) < Math.abs(side(strings[best], p))) best = i;
      });
      if (best >= 0) pluck(best, t(strings[best]), 14);
    },
    strum(amount, gap) {
      strings.forEach((s, i) => setTimeout(() => pluck(i, 0.4 + 0.05 * (i % 3), amount), i * gap));
    }
  };
};

export const aboutPage = () => {
  const page = document.querySelector(".about-page");
  if (!page || page.dataset.ready === "true") return;
  page.dataset.ready = "true";

  const art = page.querySelector(".about-page__art");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── strings ──
  const harps = [...page.querySelectorAll("canvas[data-strings]")].map(createStrings);
  const relayout = () => harps.forEach((h) => h.layout());
  new ResizeObserver(relayout).observe(art);
  relayout();

  let from = null;
  const covered = (target) => target.closest?.(".about-page__panel, .about-page__choice, .about-page__end, .site-header, .fancybox__dialog");
  addEventListener(
    "pointermove",
    (e) => {
      const at = { x: e.clientX, y: e.clientY, time: e.timeStamp };
      if (covered(e.target)) {
        from = null;
        return;
      }
      if (from) {
        const speed = Math.hypot(at.x - from.x, at.y - from.y) / Math.max(1, at.time - from.time);
        harps.forEach((h) => h.sweep([from.x, from.y], [at.x, at.y], speed));
      }
      from = at;
    },
    { passive: true }
  );
  document.addEventListener("pointerleave", () => (from = null));
  addEventListener("pointerdown", (e) => {
    from = e.pointerType === "touch" ? { x: e.clientX, y: e.clientY, time: e.timeStamp } : from;
    if (!covered(e.target)) harps.forEach((h) => h.tap([e.clientX, e.clientY]));
  });
  // a first, soft strum shows that they can be played
  const greet = () => harps.forEach((h) => h.strum(7, 90));
  if (document.documentElement.classList.contains("is-intro")) document.addEventListener(HERO_DONE, greet, { once: true });
  else if (!calm) setTimeout(greet, 900);

  // ── live artwork + W (same engine and motion as the home hero) ──
  aboutKv(page, harps);
};

/**
 * About artwork: the hero engine with its own data (skin/about/kv-about.json, laid out as in Figma 364:4564; the W is the hero's own).
 * Same motion as the hero: colours flow, loose shapes drift up the 18° axis, fireworks ripple; the pointer moves shapes by
 * depth and pulls the two wings of the W apart. Two canvases, because the text scrolls between artwork and W.
 * The static images stay underneath: they show while loading, without WebGL2 and with reduced motion. At t = 0 the live
 * picture equals them, so it can simply fade in.
 */
const aboutKv = async (page, harps) => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const art = page.querySelector(".about-page__art");
  const artCanvas = page.querySelector(".about-page__art-canvas");
  const logoCanvas = page.querySelector(".about-page__logo-canvas");
  if (!artCanvas || !logoCanvas) return;

  const { Engine, KW, KH, makeMotion, GROUPS, G_OF } = HERO_KV;
  const U = 1220.65 / 481.744; // artwork units per Figma px
  const TILE_W = KW / 4;
  const TILE_H = KH / 2;
  const TILE_CUT = 129 * U; // the top row shows the lower part of its tiles
  // layers that belong to one tile and must not run over its edge
  const PANELS = { 3353: 0, 3454: 3, 3415: 3, 3464: 4, h5: 4, 3744: 5, m3744: 5, 3285: 6, 3809: 6, 3714: 7, 3777: 7 };
  G_OF.m3744 = "hill"; // the hill of tile 6 as it lies on phones, where the tile is taller
  const phone = matchMedia("(max-width: 1023px)");
  // shapes that appear twice in the design: offset of the second one
  const TREE = [2 * TILE_W + 240 * U, 255 * U];
  const TWINS = { 3445: TREE, 3448: TREE, 3451: TREE, 3472: [-119 * U, -178.75 * U] };
  // W: the one of the home hero, in the 500 × 450.5 px box of Figma 366:8604, centred, with room for the wings to move
  const W_UNIT = 746.9 / 207.918;
  const W_BOX = [2441.1 - 250 * W_UNIT, 1463.4 - 225.25 * W_UNIT];
  const W_ROOM = 40; // px of the 500 px box on every side, same as in _about.scss
  const LEFT = ["3373", "3376", "3377", "3378"]; // layers of the left wing
  const WINGS = [["3371a", true, -0.6], ["3371b", false, 1]]; // id, left wing?, how far it moves apart

  // pointer (0 = middle), as in the hero; touch screens drift slowly on their own
  const PAR = { amt: 0.44, amp: 21, bg: 0.07, w: 1.12, w2: 3 };
  const DEPTH = { sun: 0.2, ball: 0.5, fire: 0.6, stem: 0.4, cone: 0.75, chain: 0.75, pill: 0.9, star: 1 };
  const TIPS = ["4473", "3469", "3470"]; // stars at the tip of a firework move with it
  const rnd = (id) => (parseInt(id) * 0.6180339) % 1 || 0;
  const depth = (id) => {
    if (TIPS.includes(id)) return DEPTH.fire;
    if (id === "3471" || id === "3415") return 0; // tied to the edge of their tile
    const group = G_OF[id];
    return (DEPTH[group] || 0) * (group === "star" || group === "pill" ? 0.8 + 0.4 * rnd(id) : 1);
  };
  const par = { x: 0, y: 0, tx: 0, ty: 0, free: matchMedia("(hover: none)").matches };
  addEventListener(
    "pointermove",
    (e) => {
      par.free = false;
      par.tx = (e.clientX / innerWidth) * 2 - 1;
      par.ty = (e.clientY / innerHeight) * 2 - 1;
    },
    { passive: true }
  );
  document.addEventListener("pointerleave", () => (par.tx = par.ty = 0));
  for (const type of ["pointerup", "pointercancel"])
    addEventListener(type, (e) => e.pointerType !== "mouse" && (par.free = true));

  let back, wing, motBack, motWing, P, logoLook;
  let tiles = [];
  let dpr = 1;
  let cap = 2;
  let t = 0;
  let scaleBack = 1; // canvas px per artwork unit
  let bakeTimer = 0;
  let logoVisible = true;
  // opening, same as the hero (times in s): black → tiles light up clockwise around the W → left wing → right wing
  const IN = { soft: 0.78, step: 0.23, tile: 1.2, w: 0.85, wd: 1.5, w2: 0.65, end: 3.05 };
  const TILE_ORDER = { 2: 0, 3: 1, 5: 2, 4: 3 }; // the tiles that the text leaves free
  let it = document.documentElement.classList.contains("is-intro") ? 0 : IN.end;
  const smooth = (x) => {
    const v = Math.min(1, Math.max(0, x));
    return v * v * (3 - 2 * v);
  };
  const lit = (p) => (p < 1 ? [p, Math.min(1, p * 5), 1] : null);
  const tileLit = (panel) => {
    const a = Math.min(1, Math.max(0, (it - (TILE_ORDER[panel] ?? 0) * IN.step) / IN.tile));
    return a < 1 ? (id) => lit(smooth((a - (1 - IN.soft) * (LIT_RANK[id] ?? 0.5)) / IN.soft)) : null;
  };
  let stale = false; // the canvases were resized and have not been drawn yet

  const layout = (first) => {
    const box = art.getBoundingClientRect();
    const logo = logoCanvas.offsetWidth;
    if (!box.width || !logo) return;
    dpr = Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(4.2e6 / (box.width * box.height)));
    const w = Math.round(box.width * dpr);
    const h = Math.round(box.height * dpr);
    tiles = [...art.querySelectorAll(".about-page__tile")].flatMap((tile, i) => {
      const clip = tile.getBoundingClientRect();
      if (!clip.width) return []; // hidden on mobile
      const frame = tile.querySelector(".about-page__tile-art").getBoundingClientRect(); // 480 × 440 px of the design
      const k = (frame.width / 480 / U) * dpr;
      scaleBack = k;
      const wx = (i % 4) * TILE_W;
      const wy = (i >> 2) * TILE_H + (i < 4 ? TILE_CUT : 0);
      const view = [wx - ((frame.left - box.left) * dpr) / k, wy - ((frame.top - box.top) * dpr) / k, w / k, h / k];
      const x0 = Math.round((clip.left - box.left) * dpr);
      const y0 = Math.round((clip.top - box.top) * dpr);
      const x1 = Math.round((clip.right - box.left) * dpr);
      const y1 = Math.round((clip.bottom - box.top) * dpr);
      const harp = harps.find((q) => tile.contains(q.canvas));
      const strings = harp && { harp, rect: [wx, (i >> 2) * TILE_H + (i < 4 ? 129 + harp.area.top : harp.area.top) * U, 480 * U, harp.area.height * U] };
      return {
        view,
        panel: i,
        box: [x0, y0, x1 - x0, y1 - y0],
        world: [view[0] + x0 / k, view[1] + y0 / k, view[0] + x1 / k, view[1] + y1 / k],
        harp: strings,
        // on every background layer except the blue slope, which lies in front of the strings
        strings: (id) => (strings?.tex && G_OF[id] === "bg" && id !== "3366" ? strings : null)
      };
    });
    // the W is small and in focus: it never drops below 1.5× even when the artwork does
    const lw = Math.round(logo * Math.min(2, window.devicePixelRatio || 1, Math.max(1.5, cap)));
    const lh = Math.round((lw * (450.5 + 2 * W_ROOM)) / (500 + 2 * W_ROOM));
    const sharpBack = scaleBack * 1.05;
    const sharpWing = (lw / (500 + 2 * W_ROOM) / W_UNIT) * 1.05;
    const size = (sharp) => {
      back.resize(w, h, [0, 0, KW, KH], sharp ? sharpBack : back.ts);
      wing.resize(lw, lh, [0, 0, KW, KH], sharp ? sharpWing : wing.ts);
      stale = true;
    };
    if (first) return back.warm(sharpBack).then(() => wing.warm(sharpWing)).then(() => size(true));
    size(false);
    clearTimeout(bakeTimer);
    bakeTimer = setTimeout(() => size(true), 180); // shapes are redrawn sharp once resizing has stopped
  };

  const takeStrings = () => {
    const gl = back.gl;
    for (const { harp: s } of tiles) {
      if (!s || (s.tex && s.version === s.harp.version)) continue;
      s.tex = s.harp.texture ??= gl.createTexture();
      s.version = s.harp.version;
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, s.harp.canvas);
      back.flt(gl.LINEAR);
    }
  };

  const draw = (resized) => {
    takeStrings();
    const look = {
      grade: [P.con, P.sat, P.bri, P.dep],
      grain: P.grain,
      cell: Math.max(1, P.cell * dpr * 0.65),
      seed: Math.floor(t * Math.round(P.T * P.gfps) + 1e-6),
      sgn: -1,
      hide: (id) => id === "logo" || id === (phone.matches ? "3744" : "m3744")
    };
    const X = par.x * PAR.amt;
    const Y = par.y * PAR.amt;
    const base = motBack(t);
    back.renderTiles(
      {
        ...look,
        still: (id) => G_OF[id] === "bg",
        panelOf: (id) => PANELS[id],
        fly: true,
        inst: (id) => {
          const list = motBack.offsets(t, id);
          return list && TWINS[id] ? [...list, ...motBack.offsets(t, id, ...TWINS[id])] : list;
        },
        motion: (id) => {
          const m = base(id);
          if (G_OF[id] === "bg") {
            const k = PAR.bg * (0.5 + rnd(id));
            return { ...m, gp: [X * k, Y * k] };
          }
          const d = depth(id);
          if (!d) return m;
          const A = [...(m?.A || [1, 0, 0, 0, 1, 0])];
          A[2] -= X * PAR.amp * d;
          if (G_OF[id] !== "stem") A[5] -= Y * PAR.amp * d;
          return { ...m, A };
        }
      },
      tiles.map((tile) => ({ ...tile, lit: tileLit(tile.panel) })),
      [{ ids: new Set(), lit: [1, 1, 1], view: [0, 0, KW, KH] }]
    );

    // the W moves as many px as in the hero, although it is drawn smaller here (less on phones, where it is tiny)
    if (!logoVisible && !resized) return;
    const W = logoCanvas.width;
    const H = logoCanvas.height;
    const k = W / (500 + 2 * W_ROOM) / W_UNIT;
    const zoom = Math.min((scaleBack * (W / logoCanvas.offsetWidth)) / dpr / k, 1.42);
    const px = -X * PAR.amp * zoom;
    const py = -Y * PAR.amp * zoom;
    WINGS.forEach(([id, , apart], i) => {
      const move = PAR.w + PAR.w2 * apart;
      wing.view = [W_BOX[0] - W_ROOM * W_UNIT - px * move, W_BOX[1] - W_ROOM * W_UNIT - py * move, W / k, H / k];
      const glow = lit(smooth((it - IN.w - i * IN.w2) / IN.wd));
      wing.render({ ...look, grade: logoLook, lit: glow || [1, 1, 1], keep: i > 0, pick: (q) => q === id, motion: motWing(t) });
    });
  };

  // too slow on this device → fewer pixels, once or twice
  let frames = 0;
  let spent = 0;
  const pace = (ms) => {
    if (ms > 250) return;
    spent += ms;
    if (++frames < 60) return;
    const slow = spent / frames > 24;
    frames = spent = 0;
    if (slow && cap > 0.75) {
      cap = Math.max(0.75, Math.min(cap, dpr) * 0.7);
      layout();
    }
  };

  let raf = 0;
  let last = 0;
  let visible = true;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const ms = Math.min(100, now - last);
    const gap = now - last;
    last = now;
    t = (t + ms / 1000 / P.T) % 1;
    if (par.free) {
      par.tx = 0.55 * Math.sin(now / 3400);
      par.ty = 0.55 * Math.sin(now / 4700 + 1);
    }
    if (it < IN.end) {
      it += introStep(it, Math.min(34, ms) / 1000);
      if (it >= IN.end) heroDone();
    }
    const f = 1 - Math.exp((-Math.min(60, ms) / 1000) * 3.2);
    par.x += (par.tx - par.x) * f;
    par.y += (par.ty - par.y) * f;
    // on phones the story covers the artwork completely once the first screen has gone; it only shows again through a
    // held button. A resized canvas is empty, so it is always drawn once.
    const hidden = phone.matches && pageScrollY() > art.offsetHeight + 40 && !page.querySelector(".is-held");
    if (hidden && !stale) return;
    if (!hidden) pace(gap);
    const resized = stale;
    stale = false;
    draw(resized);
  };
  const sync = () => {
    const run = visible && !document.hidden && page.classList.contains("is-live");
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  try {
    const res = await fetch(`${page.dataset.kvSrc}?v=${window.WCA_VERSION || ""}`);
    if (!res.ok) throw Error(`about-kv: ${res.status}`);
    const { data, logo, params } = await res.json();
    loader.step("data");
    P = { ...params };
    logoLook = logo.look; // colour grade of the hero
    const blank = document.createElement("canvas");
    const [backProgram, wingProgram] = [await Engine.prepare(artCanvas, { strings: true }), await Engine.prepare(logoCanvas, { alpha: true })];
    await nextFrame();
    back = new Engine(artCanvas, data, blank, false, { strings: true, program: backProgram });
    await nextFrame();
    wing = new Engine(logoCanvas, logo, blank, false, { alpha: true, program: wingProgram });
    await nextFrame();
    // small bleeds close the hairlines between neighbouring shapes (as in the hero)
    GROUPS.bg[1].forEach((id) => back.leaves[id] && (back.leaves[id].bleed = 2.5));
    for (const o of back.ops)
      if (o.k === "comp") o.list.forEach((q) => q.L.bb[3] > o.n.bb[3] - 8 && (q.L.bleed = 4));
    wing.ops = wing.ops.flatMap((o) =>
      WINGS.map(([id, left]) => ({
        ...o,
        n: { ...o.n, id },
        cache: undefined,
        list: o.list.filter((q) => LEFT.includes(q.L.id) === left)
      }))
    );
    wing.ops.forEach((o) => o.list.forEach((q) => (q.L.bleed = 2)));
    WINGS.forEach(([id]) => (G_OF[id] = "w"));
    motBack = makeMotion(back, P);
    motWing = makeMotion(wing, P);
    await layout(true);
    draw(true);
    page.classList.add("is-live");
    if (it < IN.end) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      loader.step("art");
      await loader.full;
      it = 0.2;
    }
    sync();
    new ResizeObserver(() => layout()).observe(art);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    }).observe(art);
    new IntersectionObserver(([e]) => (logoVisible = e.isIntersecting)).observe(logoCanvas);
    document.addEventListener("visibilitychange", sync);
    for (const canvas of [artCanvas, logoCanvas])
      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        page.classList.remove("is-live"); // back to the static images
        sync();
      });
  } catch (e) {
    console.error(e);
    loader.step("data"); // the opening goes on with the static images
    loader.step("art");
    await loader.full;
    setTimeout(heroDone, 1900);
  }
};
