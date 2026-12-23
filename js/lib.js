/**
 * lib.js
 * Centralized UI behaviors. Every function is idempotent and exits safely
 * when its required DOM / library is not available (init.js can call it more than once).
 */

// ── Config ──
const FANCYBOX_OPTIONS = {
  closeButton: false, // popups ship their own [data-fancybox-close] button
  dragToClose: false,
  // the mobile detail popup opens under the nav; a non-modal dialog keeps the nav visible and clickable
  modal: (fancybox) =>
    !(
      matchMedia("(max-width: 767px)").matches &&
      fancybox.getOptions?.().triggerEl?.dataset.src === "#nominee-detail-popup"
    )
};

// next frame, or soon when the tab is in the background and gets no frames
const nextFrame = () => new Promise((resolve) => (document.hidden ? setTimeout(resolve, 16) : requestAnimationFrame(resolve)));

// ── CTA button (.wca-btn): arrow flies out and back in on hover / keyboard focus ──
const FLY_BTN = ".wca-btn, .about-page__choice";
let isWcaBtnBound = false;

/**
 * Delegated on document, so buttons injected later (popups) work too.
 */
export const wcaButton = () => {
  if (isWcaBtnBound) return;
  isWcaBtnBound = true;

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const fly = (btn) => {
    if (btn.disabled) return;
    const arrow = btn.querySelector(".wca-btn__icon img, .about-page__choice-icon img");
    if (!arrow) return;
    arrow.classList.remove("fly");
    void arrow.offsetWidth;
    arrow.classList.add("fly");
  };

  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const btn = e.target.closest(FLY_BTN);
    if (!btn || btn.contains(e.relatedTarget)) return;
    fly(btn);
  });

  // same as the card arrow: it flies on the way out too
  document.addEventListener("pointerout", (e) => {
    if (e.pointerType === "touch") return;
    const btn = e.target.closest(FLY_BTN);
    if (!btn || btn.contains(e.relatedTarget)) return;
    fly(btn);
  });

  document.addEventListener("focusin", (e) => {
    const btn = e.target.closest(FLY_BTN);
    if (btn && btn.matches(":focus-visible")) fly(btn);
  });
};

// ── Page scroll ──
// On iPhone the page scrolls inside .home-layout (html.is-frame-scroll), elsewhere it is the window.
const pageScrollY = () =>
  document.documentElement.classList.contains("is-frame-scroll")
    ? document.querySelector(".home-layout")?.scrollTop || 0
    : window.scrollY;
// element scroll events do not bubble: capture catches both the window and the frame
const onPageScroll = (fn) => document.addEventListener("scroll", fn, { passive: true, capture: true });

// ── Header menu ──
const scrollToTop = (top, behavior) =>
  (document.documentElement.classList.contains("is-frame-scroll") ? document.querySelector(".home-layout") : window).scrollTo({
    top,
    behavior
  });
// where the page has to scroll so that a section starts right under the nav
const sectionTop = (section) =>
  section.getBoundingClientRect().top + pageScrollY() - (document.querySelector(".site-header")?.offsetHeight || 0);

const CATEGORY_KEY = "wca-category"; // category picked in the menu of another page
const pickCategory = (name) =>
  [...document.querySelectorAll(".nomination-filter__link")].find((link) => link.title === name)?.click();

export const siteMenu = () => {
  const header = document.querySelector(".site-header");
  const menu = header?.querySelector(".site-menu");
  if (!menu || menu.dataset.ready === "true") return;
  menu.dataset.ready = "true";

  const root = document.documentElement;
  const button = header.querySelector(".site-header__menu-btn");
  const toggle = menu.querySelector(".site-menu__toggle");
  const isOpen = () => root.classList.contains("is-menu-open");

  const expand = (on) => {
    menu.classList.toggle("is-expanded", on);
    toggle.setAttribute("aria-expanded", on);
  };
  const open = (on) => {
    if (on) window.Fancybox?.close(); // the mobile detail popup lies over the page, under the nav
    root.classList.toggle("is-menu-open", on);
    button.setAttribute("aria-expanded", on);
    button.setAttribute("aria-label", on ? "Đóng menu" : "Mở menu");
    if (!on) expand(false);
  };

  button.addEventListener("click", () => open(!isOpen()));
  toggle.addEventListener("click", () => expand(!menu.classList.contains("is-expanded")));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !isOpen()) return;
    open(false);
    button.focus();
  });
  header.querySelector(".site-header__submit")?.addEventListener("click", () => open(false));
  addEventListener("pageshow", (e) => e.persisted && open(false));

  menu.addEventListener("click", (e) => {
    if (e.target === menu) open(false); // the dimmed part next to the panel (desktop)
    const link = e.target.closest("a[href^='home.html'], a[href^='about.html']");
    if (!link) return;
    const [file, id] = link.getAttribute("href").split("#");
    const category = link.classList.contains("site-menu__sub-link") && link.textContent.trim();
    if (file !== `${document.body.dataset.page}.html`) {
      try {
        if (category) sessionStorage.setItem(CATEGORY_KEY, category);
      } catch {}
      return; // another page: normal navigation
    }
    // already on that page: just go there
    e.preventDefault();
    open(false);
    if (category) pickCategory(category);
    const section = id && document.getElementById(id);
    scrollToTop(section ? sectionTop(section) : 0, "smooth");
  });
};

// ── Header countdown ──
// Counts down to data-deadline on .site-header__timer and stays at 00 once it has passed.
export const countdown = () => {
  const timer = document.querySelector(".site-header__timer[data-deadline]");
  if (!timer || timer.dataset.ready === "true") return;
  const deadline = Date.parse(timer.dataset.deadline);
  if (Number.isNaN(deadline)) return;
  timer.dataset.ready = "true";

  const cell = (name) => timer.querySelector(`[data-countdown="${name}"]`);
  const cells = { days: cell("days"), hours: cell("hours"), minutes: cell("minutes"), seconds: cell("seconds") };

  const tick = () => {
    const now = Date.now();
    const left = Math.max(0, Math.ceil((deadline - now) / 1000));
    const values = {
      days: Math.floor(left / 86400),
      hours: Math.floor(left / 3600) % 24,
      minutes: Math.floor(left / 60) % 60,
      seconds: left % 60
    };
    for (const [name, el] of Object.entries(cells)) {
      const text = String(values[name]).padStart(2, "0");
      if (el && el.textContent !== text) el.textContent = text;
    }
    // aligned to the clock, so it never skips a second or drifts after the tab has been asleep
    if (left > 0) setTimeout(tick, ((deadline - now) % 1000) + 20);
  };
  tick();
};

// ── Submit popup: category dropdown ──
// The browser's own <select> list cannot be styled (padding, hover colour), so it is replaced by a listbox.
// The <select> stays in the form as the source of truth: value, required state, input / change events.
export const categorySelect = () => {
  const select = document.querySelector("#submit-category");
  if (!select || select.dataset.ready === "true") return;
  select.dataset.ready = "true";

  const wrap = select.closest(".submit-popup__control-wrap");
  const label = document.querySelector('label[for="submit-category"]');
  const placeholder = select.options[0].text.trim();
  const choices = [...select.options].filter((o) => o.value);

  const button = document.createElement("button");
  button.type = "button";
  button.id = "submit-category-button";
  button.className = "submit-popup__control submit-popup__select";
  button.setAttribute("role", "combobox");
  button.setAttribute("aria-haspopup", "listbox");
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", "submit-category-list");
  button.setAttribute("aria-required", "true");
  label.id = "submit-category-label";
  label.htmlFor = button.id;
  button.setAttribute("aria-labelledby", `${label.id} ${button.id}`);

  const list = document.createElement("ul");
  list.id = "submit-category-list";
  list.className = "submit-popup__options";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-labelledby", label.id);
  list.hidden = true;
  const items = choices.map((option, i) => {
    const li = document.createElement("li");
    li.id = `submit-category-${i}`;
    li.className = "submit-popup__option";
    li.setAttribute("role", "option");
    li.textContent = option.text.trim();
    list.append(li);
    return li;
  });

  select.classList.add("submit-popup__select-native");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  wrap.classList.add("submit-popup__control-wrap--select");
  wrap.prepend(button);
  wrap.append(list);

  let current = -1;
  const isOpen = () => !list.hidden;
  const highlight = (i) => {
    current = Math.max(0, Math.min(items.length - 1, i));
    items.forEach((el, k) => el.classList.toggle("is-current", k === current));
    button.setAttribute("aria-activedescendant", items[current].id);
    items[current].scrollIntoView({ block: "nearest" });
  };
  const sync = () => {
    const index = choices.findIndex((o) => o.value === select.value);
    button.textContent = index < 0 ? placeholder : items[index].textContent;
    button.classList.toggle("is-empty", index < 0);
    items.forEach((el, k) => el.setAttribute("aria-selected", String(k === index)));
    return index;
  };
  const toggle = (open) => {
    list.hidden = !open;
    wrap.classList.toggle("is-open", open);
    button.setAttribute("aria-expanded", String(open));
    if (open) highlight(Math.max(0, sync()));
    else button.removeAttribute("aria-activedescendant");
  };
  const choose = (i) => {
    toggle(false);
    if (select.value === choices[i].value) return;
    select.value = choices[i].value;
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };

  wrap.addEventListener("click", (e) => {
    const li = e.target.closest(".submit-popup__option");
    if (li) choose(items.indexOf(li));
    else if (!list.contains(e.target)) toggle(!isOpen());
  });
  list.addEventListener("pointermove", (e) => {
    const i = items.indexOf(e.target.closest(".submit-popup__option"));
    if (e.pointerType !== "touch" && i >= 0 && i !== current) highlight(i);
  });
  // keep the focus on the button while the list is used with a mouse
  list.addEventListener("mousedown", (e) => e.preventDefault());

  let typed = "";
  let typedAt = 0;
  button.addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!isOpen()) {
      if (step || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle(true);
      }
      return;
    }
    if (step) highlight(current + step);
    else if (e.key === "Home") highlight(0);
    else if (e.key === "End") highlight(items.length - 1);
    else if (e.key === "Enter" || e.key === " ") choose(current);
    else if (e.key === "Tab") return toggle(false);
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      typed = Date.now() - typedAt < 700 ? typed + e.key.toLowerCase() : e.key.toLowerCase();
      typedAt = Date.now();
      const i = items.findIndex((el) => el.textContent.toLowerCase().startsWith(typed));
      if (i >= 0) highlight(i);
    } else return;
    e.preventDefault();
  });
  // Escape closes only the list; capture on window runs before Fancybox would close the whole popup
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Escape" || !isOpen()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      toggle(false);
    },
    true
  );
  document.addEventListener("pointerdown", (e) => isOpen() && !wrap.contains(e.target) && toggle(false), true);
  select.addEventListener("change", sync);
  select.form?.addEventListener("reset", () => setTimeout(sync));
  sync();
};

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

// Touch: the button looks hovered while the finger is on it, however long, and opens its target on release.
// Browsers drop the click after a long press, so it is sent from here. Scrolling or sliding off the button cancels it.
const holdButtons = (buttons) =>
  buttons.forEach((btn) => {
    let start = null;
    const cancel = () => {
      start = null;
      btn.classList.remove("is-held");
    };
    btn.draggable = false;
    btn.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length > 1) return cancel();
        start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        btn.classList.add("is-held");
      },
      { passive: true }
    );
    btn.addEventListener(
      "touchmove",
      (e) => {
        const { clientX: x, clientY: y } = e.touches[0];
        if (start && Math.hypot(x - start.x, y - start.y) > 14) cancel();
      },
      { passive: true }
    );
    btn.addEventListener("touchcancel", cancel);
    btn.addEventListener("touchend", (e) => {
      if (!start) return;
      e.preventDefault(); // no second click from the browser
      start = null;
      btn.click();
      setTimeout(cancel, 350); // stays on while the popup or the next page comes in
    });
    btn.addEventListener("contextmenu", (e) => start && e.preventDefault());
    addEventListener("pageshow", cancel); // coming back with the browser's back button
  });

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
  const covered = (target) => target.closest?.(".about-page__panel, .about-page__choice, .site-header, .fancybox__dialog");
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

  holdButtons(page.querySelectorAll(".about-page__choice"));

  // ── live artwork + W (same engine and motion as the home hero) ──
  aboutKv(page, harps);
};

// ── Fancybox ──
let isFancyboxBound = false;

/**
 * Binds Fancybox once (delegated on document), so triggers injected later
 * by importHtml (header, popups) work without re-binding.
 */
export const fancyboxPopup = () => {
  if (isFancyboxBound || !window.Fancybox) return;

  window.Fancybox.bind("[data-fancybox]", FANCYBOX_OPTIONS);
  isFancyboxBound = true;
};

// ── Nomination category filter ──
/**
 * Category tabs: marks the clicked tab as active (`is-active` + aria-current).
 * On mobile the tabs form a horizontal scroller, so the active tab is scrolled into view.
 * Note: only the tab state is handled here; feed filtering is wired by the data layer.
 */
export const nominationFilter = () => {
  const nav = document.querySelector(".nomination-filter");
  if (!nav || nav.dataset.ready === "true") return;
  nav.dataset.ready = "true";

  const list = nav.querySelector(".nomination-filter__list");
  const items = [...nav.querySelectorAll(".nomination-filter__item")];

  const scrollTabIntoView = (item) => {
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const left = item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2;
    list.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  };

  const activate = (item) => {
    items.forEach((el) => {
      const isActive = el === item;
      el.classList.toggle("is-active", isActive);
      const link = el.querySelector(".nomination-filter__link");
      if (isActive) link?.setAttribute("aria-current", "true");
      else link?.removeAttribute("aria-current");
    });
    scrollTabIntoView(item);
  };

  nav.addEventListener("click", (event) => {
    const link = event.target.closest(".nomination-filter__link");
    if (!link) return;
    event.preventDefault();
    activate(link.closest(".nomination-filter__item"));
  });

  // Mobile opens on the first tab ("Tất cả hạng mục"); desktop keeps the tab marked is-active in home.html
  const isMobile = matchMedia("(max-width: 767px)").matches;
  const current = isMobile ? items[0] : items.find((el) => el.classList.contains("is-active"));
  if (current) requestAnimationFrame(() => activate(current));
};

// ── "Xem thêm đề cử": the next 12 cards per click; the button goes once all are shown ──
export const nominationMore = () => {
  const feed = document.querySelector(".nomination-feed");
  const list = feed?.querySelector(".article-list--nominee");
  const cards = list ? [...list.querySelectorAll(":scope > .article-item")] : [];
  if (!cards.length || list.dataset.ready) return;
  list.dataset.ready = "true";

  const STEP = 12;
  const more = feed.querySelector(".nomination-feed__more");
  let shown = 0;
  const show = () => {
    shown += STEP;
    cards.forEach((card, i) => card.classList.toggle("is-waiting", i >= shown));
    more.hidden = shown >= cards.length;
  };
  more.querySelector("button").addEventListener("click", show);
  show();
};

// ── Nomination cover (WebGL2 hero banner) ──
// Mobile artboard, in the coordinates of the supplied portrait reference.
// Each placement maps a landmark in the desktop artwork to its mobile position.
const mobileArtwork = {
  width: 868,
  height: 1144,
  compose(layers) {
    const source = new Map(layers.map(layer => [layer.f, layer]));
    const scene = [];
    const { width, height } = this;

    function place(ids, from, to, sx, sy = sx, shear = 0) {
      function point(x, y) {
        return [
          to[0] + (x - from[0]) * sx + (y - from[1]) * shear,
          to[1] + (y - from[1]) * sy,
        ];
      }
      for (const id of ids) {
        const l = source.get(id);
        const [x, y] = point(l.x, l.y);
        const [cx, cy] = point(l.cx, l.cy);
        const [ax, ay] = point(l.ax, l.ay);
        const placed = {
          ...l,
          x,
          y,
          w: l.w * sx,
          h: l.h * sy,
          cx,
          cy,
          ax,
          ay,
          tip: point(...l.tip),
          oc: l.oc && point(...l.oc),
          wr: (l.wr || 0) * sx,
          fo: (Math.hypot(cx - width / 2, (cy - height / 2) * 1.4) / width) * 1.6,
        };
        if (l.clip) placed.clip = [...point(l.clip[0], l.clip[1]), ...point(l.clip[2], l.clip[3])];
        if (l.role[0] === 'pie') placed.role = ['pie', point(...l.role[1]), l.role[2]];
        if (l.aff || shear) {
          const [ox, oy, xx, xy, yx, yy] = l.aff || [l.x, l.y, l.w, 0, 0, l.h];
          placed.aff = [...point(ox, oy), xx * sx + xy * shear, xy * sy, yx * sx + yy * shear, yy * sy];
        }
        scene.push(placed);
      }
    }

    place(['bg'], [-80, -60], [-32, -32], (this.width + 64) / 2080, (this.height + 64) / 820);
    place(['1'], [735, 262], [501, 146], 1);
    place(['8', '9', '10', '11', '13', '14'], [735, 262], [501, 398], 1.39);
    place(['8', '9', '10', '11'], [735, 263], [358, 146], 1.3);
    place(['43', '45', '47'], [1127, 125], [755, 328], 1.31);
    // A slight lean follows the two winding paths down the sides of the frame.
    place(['20'], [9 + 507, -276 + 219], [275, 110], 1.12, 1.14, 0.09);
    place(['19'], [1209 + 506, -276 + 195], [833, 233], 0.86, 0.94, 0.108);
    place(['21', '22', '23', '24'], [380, 258], [194, 398], 0.98);
    place(['25'], [1526, 72], [755, 166], 1.07);
    place(['30'], [57, 215.5], [71, 514], 1.07);
    // Layer 39 is the chin below the lips in the other desktop profile.
    // Register its top edge to layer 60, using the same clip and parallax pivot.
    const chin = source.get('39');
    source.set('chin', {
      ...source.get('60'),
      f: 'chin',
      tex: chin.tex,
      row: chin.row,
      x: 373.4,
      y: 740,
      w: 318.5,
      h: 83,
      cx: 532.65,
      cy: 781.5,
    });
    place(['55', '57', '60', '61', '62', 'chin'], [735, 508], [266, 902], 0.95);
    place(['32', '33', 'zt', 'u0', 'u1', 'u2', 'u3'], [1407, 261], [735, 793], 0.855);
    // Slopes dx/dy measured from the alpha edges of layers 32 and 46.
    const panelSlope = -0.65061;
    const sliceSlope = -0.47772;
    const splitPivot = [735.22 + panelSlope * (1158 - 793), 1158];
    for (const id of ['44', '46']) {
      place([id], [865, 698.7], splitPivot, 1.7);
      const slice = scene[scene.length - 1];
      slice.restRotation = Math.atan(sliceSlope) - Math.atan(panelSlope);
      slice.role = ['pie', splitPivot, slice.role[2]];
      slice.fo = (Math.hypot(splitPivot[0] - width / 2, (splitPivot[1] - height / 2) * 1.4) / width) * 1.6;
    }
    return scene;
  },
};

const TAU = Math.PI * 2;
const MODE = 10;
const DUR = [1.05, 1.5, 1.15, 1.35, 1.1, 1.5, 1.5, 1.8, 1.6, 2.4];
const IB = 2.7;

const VS = `#version 300 es
uniform vec4 uRect,uAff; uniform vec2 uFrame,uAffY,uBleed; uniform float uUseAff; uniform vec2 uPivot,uTr,uIA,uIP; uniform float uRot,uScl; uniform vec3 uIE;
out vec2 vUv; out vec2 vFc;
void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
  vec2 p=uUseAff>.5?uAff.xy+c.x*uAff.zw+c.y*uAffY:uRect.xy+c*uRect.zw;
  p+=(2.*c-1.)*uBleed;
  vec2 d=(p-uPivot)*uScl; float cs=cos(uRot),sn=sin(uRot);
  p=uPivot+vec2(cs*d.x-sn*d.y,sn*d.x+cs*d.y)+uTr;
  // mở đầu: khối bay từ điểm uIP về chỗ, phóng từ 0 lên (uIE = tiến độ vị trí, tỉ lệ, góc)
  vec2 a2=uIP+uIE.x*(uIA-uIP); d=(p-uIA)*uIE.y; cs=cos(uIE.z); sn=sin(uIE.z);
  p=a2+vec2(cs*d.x-sn*d.y,sn*d.x+cs*d.y);
  vUv=c; vFc=p; gl_Position=vec4((p/uFrame*2.-1.)*vec2(1.,-1.),0.,1.);}`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vFc; out vec4 o;
uniform sampler2D uTex,uLut; uniform vec2 uFrame; uniform float uRow,uRows,uSc,uOff,uColor,uWarp,uT,uSeed,uPh0,uKr,uKt;
uniform vec2 uClick,uM; uniform vec4 uRect,uClip; uniform float uFace,uCell,uGK,uZig,uPR,uCone,uAng,uRev,uIM,uQ,uWR,uBias; uniform vec2 uWT; uniform vec4 uCGp,uCGv,uCGp2,uCGv2,uAffB,uAff; uniform vec2 uAffBY,uAffY; uniform float uFlip,uRowB,uAngB,uProw,uParRow,uPh0P,uProc,uBT;
const float TAU=6.2831853;
float rand3(vec3 p){vec3 q=fract(p*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float grain(){
  vec2 cell=floor(gl_FragCoord.xy/uCell);
  return (rand3(vec3(cell,uSeed))+rand3(vec3(cell+71.,uSeed+977.))-1.)*uGK;
}
float tri(float x){return 1.-abs(mod(x,2.)-1.);}
float coneG(vec2 q,vec4 P,vec4 V,float ang){
  vec2 s2=vec2(.50475*q.y+.5,-.5*q.x+.75);
  float ta=fract(atan(s2.y-.5,s2.x-.5)/6.2831853+ang+1.);
  float W=.16, ts=ta>.5?ta-1.:ta;
  float gL=mix(V.z,V.w,clamp((1.-W-P.z)/(P.w-P.z),0.,1.));
  float gR=mix(V.x,V.y,clamp((W-P.x)/(P.y-P.x),0.,1.));
  float g0=ta<=P.y?mix(V.x,V.y,clamp((ta-P.x)/(P.y-P.x),0.,1.)):ta<=P.z?mix(V.y,V.z,(ta-P.y)/(P.z-P.y)):ta<=P.w?mix(V.z,V.w,(ta-P.z)/(P.w-P.z)):V.w;
  float g=abs(ts)<W?mix(gL,gR,smoothstep(-W,W,ts)):g0;
  return g<=.0031308?g*12.92:1.055*pow(g,1./2.4)-.055;}
vec3 introCol(vec3 col){
  if(uIM==1.||uIM==3.||uIM==7.){float Y=dot(col,vec3(.3,.59,.11));float k=clamp(uQ*1.6-(1.-Y)*.6,0.,1.);k*=k*(3.-2.*k);col=mix(vec3(Y*Y*.3+.012),col,k);}
  if(uIM==6.){float Y=dot(col,vec3(.3,.59,.11));col=mix(vec3(Y*.85),col,smoothstep(.25,1.,uQ));}
  return col;}
void main(){
  vec2 uv=vUv;
  if(uProc>.5){ // nền Figma 218:2715 dựng lại bằng toán: dải dọc + 3 vệt tối elip (opacity .4) → gradient map → soft light #494949
    vec2 pp=uRect.xy+vUv*uRect.zw-uFrame*.5+vec2(960.,350.);
    vec2 E=vec2(pp.x,pp.y)*(2500./1920.)+vec2(0.,433.);
    float T=TAU*uBT/24.;
    float v=E.y/1894.4-.024*sin(T)-.012*sin(2.*T+1.);
    float g=v<.58574?mix(0.,27./255.,clamp(v/.58574,0.,1.)):mix(27./255.,1.,clamp((v-.58574)/.41426,0.,1.));
    for(int k=0;k<3;k++){
      vec2 C; vec2 R;
      if(k==0){C=vec2(1250.+70.*sin(T+.6),587.83);R=vec2(323.47*(1.+.10*sin(2.*T+1.3)),1306.6);}
      else if(k==1){C=vec2(-42.978+90.*sin(T+2.4),868.78+40.*sin(2.*T));R=vec2(709.*(1.+.07*sin(T+4.)),1214.8);}
      else {C=vec2(2294.8-90.*sin(T+4.2),1271.-40.*sin(2.*T+2.));R=vec2(680.28*(1.+.07*sin(T+1.)),1165.6);}
      float t=length((E-C)/R);
      float c,a;
      if(k==0){
        a=t<.12097?1.:t<.17591?mix(1.,.9375,(t-.12097)/.05494):t<.23085?mix(.9375,.875,(t-.17591)/.05494):t<.34073?mix(.875,.75,(t-.23085)/.10988):t<.56048?mix(.75,.5,(t-.34073)/.21975):mix(.5,0.,clamp((t-.56048)/.43952,0.,1.));
        c=102.*(1.-a)/255.;
      } else {
        float o0=k==1?.099074:.37616, sp=k==1?.45046:.31192;
        float u=clamp((t-o0)/(1.-o0),0.,1.);
        float uu=u*(1.-o0)/sp;
        a=t<o0?1.:uu<1.?1.-.5*uu:mix(.5,0.,clamp((t-o0-sp)/(1.-o0-sp),0.,1.));
        c=190.*(1.-a)/255.;
      }
      a*=.4; g=g*(1.-a)+c*a;
    }
    float L=g<=.0031308?g*12.92:1.055*pow(g,1./2.4)-.055;
    float t0=clamp(L-.085*sin(T)+grain()*uSc,0.,1.);
    vec3 col=texture(uLut,vec2((t0*255.+.5)/256.,(uRow+.5)/uRows)).rgb;
    col=pow(col,vec3(1.33));
    o=vec4(col,1.); return;}
  if(uWarp>0.) uv.x+=uWarp/uRect.z*sin(TAU*(uv.y*1.6-uT*2.))*smoothstep(0.,.15,uv.y)*(1.-smoothstep(.85,1.,uv.y));
  // Determine the mip footprint while neighbouring fragments are still active.
  vec4 s=texture(uTex,uv,uBias);
  vec2 texels=uv*vec2(textureSize(uTex,0));
  float footprint=max(length(dFdx(texels)),length(dFdy(texels)));
  vec2 fw=max(fwidth(vFc),vec2(1e-3));
  vec2 e2=min(vFc-uClip.xy,uClip.zw-vFc)/fw;
  float cov=clamp(min(e2.x,e2.y)+.5,0.,1.);
  if(cov<=0.||s.a<=.002||any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))){
    o=vec4(0.); return;
  }
  float a0=s.a; vec3 un=s.rgb/a0;
  float cw=0.,gB=0.;
  if(uCone>.5){
    vec2 s2=vec2(.50475*vUv.y+.5,-.5*vUv.x+.75);
    float ta=fract(atan(s2.y-.5,s2.x-.5)/TAU+uAng+1.);
    float g=texture(uLut,vec2(ta*255./256.+.5/256.,(uProw+.5)/uRows)).r;
    un=vec3(g<=.0031308?g*12.92:1.055*pow(g,1./2.4)-.055);
  }
  float A=(uColor>.5?a0:smoothstep(0.,.55,a0))*cov;
  A*=smoothstep(uRev-7.,uRev+7.,vFc.y);
  if(uIM==2.||uIM==3.){float dd=dot(vFc-uWT,vec2(.7071,-.7071));float fr=uQ*(uWR+90.);A*=smoothstep(fr,fr-90.,dd);}
  if(uIM==4.||uIM==6.)A*=smoothstep(0.,.45,uQ);
  if(uIM==7.)A*=smoothstep(0.,.6,uQ);
  if(uIM==8.)A*=smoothstep(0.,.5,uQ);
  if(uIM>=10.){float x=uWR-distance(vFc,uWT);A*=smoothstep(-60.,uIM==11.?340.:240.,x);}
  if(uIM==9.){float d9=distance(vFc,uFrame*.5);float f9=uQ*(length(uFrame)*.5+278.);A*=smoothstep(f9,f9-240.,d9);}
  if(uIM==5.){float th=rand3(vec3(floor(gl_FragCoord.xy/max(uCell,1.)),5.));A*=smoothstep(th-.06,th+.06,uQ*1.12-.04);}
  if(A<=.002){o=vec4(0.); return;}
  float noise=grain();
  vec2 fp=vFc+uM*vec2(140.,60.);
  float u=(fp.x+fp.y*.55)/(uFrame.x+uFrame.y*.55); float c=fract(uT)*1.6-.3;
  float sweepDist=(u-c)/.045;
  float sweep=exp(-sweepDist*sweepDist);
  float d=distance(vFc,uClick)/uFrame.x;
  float ringDist=(d-uKr)/.05;
  float ring=uKt>0.?exp(-ringDist*ringDist):0.;
  float ph=uKt>0.?2.*smoothstep(0.,.35,uKr-d):0.;
  if(uIM>=10.){
    float x=uWR-distance(vFc,uWT);
    float env=uQ*exp(-max(x,0.)/(uIM==11.?800.:550.))*smoothstep(-80.,80.,x);
    ph+=env*.32*sin(x*.017);
    ring+=env*.22*(.5+.5*cos(x*.017));}
  float sc=uSc*(1.+3.*ring)*(uIM==5.?1.+(1.-uQ)*8.:1.);
  if(uColor>.5){
    if(uFace>.5){
      vec4 base=textureLod(uTex,uv,max(2.5,log2(max(footprint,1.))+uBias));
      if(base.a>.002)un=base.rgb/base.a;
    }
    if(uZig>.5){
      vec2 SZ=vec2(381.,356.), P=vUv*SZ, D=vec2(.9511,.3090), Nn=vec2(-.3090,.9511);
      vec2 C0=vec2(159.2,118.7), C1=vec2(121.,236.1); float HL=102.6, RM=62.;
      float u0=dot(P-C0,D), v0=dot(P-C0,Nn), u1=dot(P-C1,D), v1=dot(P-C1,Nn);
      float r0=max(RM*(1.-abs(u0)/HL),1e-3), r1=max(RM*(1.-abs(u1)/HL),1e-3);
      bool lo=abs(v1)/r1<abs(v0)/r0;
      vec2 C=lo?C1:C0; float uu=lo?u1:u0, vv=lo?v1:v0, rr=lo?r1:r0;
      float phi=.224*TAU*sin(TAU*(uT+(lo?.35:0.)))*(lo?-1.:1.);
      float th=asin(clamp(vv/rr,-1.,1.));
      float ta=asin(sin(th-phi));
      float row=uPR+(lo?2.:0.)+(uu<0.?0.:1.);
      vec3 pc=texture(uLut,vec2((ta/3.14159+.5)*255./256.+.5/256.,(row+.5)/uRows)).rgb;
      float lg=dot(un,vec3(.2126,.7152,.0722)), lp=dot(texture(uLut,vec2((th/3.14159+.5)*255./256.+.5/256.,(row+.5)/uRows)).rgb,vec3(.2126,.7152,.0722));
      pc=clamp(pc+(pc-vec3(.5,.6,.5))*.4,0.,1.);
      un=pc*clamp(mix(1.,lg/max(lp,.02),.5),.7,1.3);
    }
    vec3 col=un*(1.+.35*sweep+.6*ring)+noise*(uFace>.5?sc:.15);
    col=introCol(col); o=vec4(col*A,A); return;}
  float l=un.r+.10*sweep-.07*dot(uM,vFc/(uFrame*.5)-1.);
  float scat=noise*sc;
  float t=clamp(l+(uCone>.5?0.:scat)-uOff-uPh0,0.,1.);
  t=tri(t+ph+(uIM==6.?(1.-smoothstep(0.,1.,uQ))*1.6:0.));
  vec3 col=texture(uLut,vec2((t*255.+.5)/256.,(uRow+.5)/uRows)).rgb;
  if(uCone>.5){
    vec3 e=mix(col*12.92,1.055*pow(max(col,0.),vec3(1./2.4))-.055,step(.0031308,col));
    float tp=tri(clamp(dot(e,vec3(.2126,.7152,.0722))+scat-uPh0P,0.,1.)+ph);
    col=texture(uLut,vec2(tp*255./256.+.5/256.,(uParRow+.5)/uRows)).rgb;}
  if(cw>0.){
    float lB=gB+.10*sweep-.07*dot(uM,vFc/(uFrame*.5)-1.);
    float tB=tri(clamp(lB+scat-uOff-uPh0,0.,1.)+ph+(uIM==6.?(1.-smoothstep(0.,1.,uQ))*1.6:0.));
    col=mix(col,texture(uLut,vec2((tB*255.+.5)/256.,(uRowB+.5)/uRows)).rgb,cw);}
  col=introCol(col);
  o=vec4(col*A,A);
}`;

const VS2 = `#version 300 es
out vec2 vUv;void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vUv=c;gl_Position=vec4(c*2.-1.,0.,1.);}`;

const FS2 = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uImg; uniform vec2 uFrame,uClick,uRO; uniform float uKr,uKt,uZoom,uFlash,uDark,uRA,uRR;
void main(){
  vec2 fc=vec2(vUv.x,1.-vUv.y)*uFrame;
  vec2 cz=uClick; fc=cz+(fc-cz)/uZoom;
  float d=distance(fc,uClick)/uFrame.x; vec2 dir=normalize(fc-uClick+1e-4);
  float ringDist=(d-uKr)/.05;
  float ring=uKt>0.?exp(-ringDist*ringDist):0.;
  vec2 disp=-dir*ring*16.;
  vec2 q=fc+disp; vec2 sh=dir*ring*5.;
  if(uRA>0.){vec2 rd=fc-uRO;float rr=length(rd),x=uRR-rr;
    q+=rd/max(rr,1.)*uRA*sin(x*.017)*exp(-max(x,0.)/500.)*smoothstep(-80.,80.,x);}
  vec2 uv=q/uFrame*vec2(1.,-1.)+vec2(0.,1.);
  vec2 fringe=sh/uFrame*vec2(1.,-1.);
  float r=texture(uImg,uv+fringe).r;
  vec4 g=texture(uImg,uv);
  float b=texture(uImg,uv-fringe).b;
  vec3 col=vec3(r,g.g,b);
  col*=1.-uDark; col+=uFlash*vec3(1.,.8,.88)*(.35+.65*exp(-d*3.));
  o=vec4(col,1.);
}`;

const STARS = ['25', '30'];
const TUBES = ['19', '20'];
const FACES = ['24', '17', '67'];
const PIES = [
  [['6', '48', '63'], [1407.5, 125.5], 1],
  [['4', '12'], [304.5, 656], -1],
  [['13', '14'], [735, -21], 1],
  [['44', '46'], [871.7, 698.7], -1],
];

const roleOf = f => {
  if (f === 'zs') return ['inner'];
  if (FACES.includes(f)) return ['face'];
  if (STARS.includes(f)) return ['star'];
  if (TUBES.includes(f)) return ['tube'];
  for (const [ids, pv, dir] of PIES) if (ids.includes(f)) return ['pie', pv, dir];
  return ['base'];
};

const ease = x => (x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3));
const back = x => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 4));
const sm = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const io = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const oc = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return 1 - Math.pow(1 - x, 3);
};

/**
 * Hero WebGL2 banner for `.nomination__cover` (markup lives in the page, JS only enhances it).
 * Idempotent: safe to call more than once.
 * Data attributes on the root: data-asset-base (default "https://event.mediacdn.vn/wca/2026/warmup/skin/nomination").
 * @returns {{ setCount(n: number|string): void, replayIntro(): void, destroy(): void } | undefined}
 */
export const nominationCover = () => {
  const banner = document.querySelector(".nomination__cover");
  if (!banner || banner.dataset.ready === "true") return;
  banner.dataset.ready = "true";
  // it lies below the first screen and is heavy (some 50 images): it must not disturb the preloader and the opening
  if (!document.documentElement.classList.contains("is-intro")) return startCover(banner);
  let started = false;
  const start = () => !started && (started = true) && startCover(banner);
  document.addEventListener(HERO_DONE, start, { once: true });
  loader.full.then(() => setTimeout(start, 6000));
};

const startCover = (banner) => {

  const base = (banner.dataset.assetBase || "https://event.mediacdn.vn/wca/2026/warmup/skin/nomination").replace(/\/+$/, "");
  const cv = banner.querySelector(".nomination__cover-canvas");
  const scrim = banner.querySelector(".nomination__cover-scrim");
  const copy = banner.querySelector(".nomination__cover-copy");
  const ebW = banner.querySelector(".nomination__cover-eb");
  const eb = banner.querySelector(".nomination__cover-eyebrow");
  const win = banner.querySelector(".nomination__cover-win");
  const title = banner.querySelector(".nomination__cover-title");
  const numEl = banner.querySelector(".nomination__cover-num");
  const cta = banner.querySelector(".nomination__cover-cta");
  const ctaArrow = cta.querySelector("img");
  const errEl = banner.querySelector(".nomination__cover-error");

  const mobileQuery = matchMedia('(max-width:767px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loopOn = !reduce;
  const parOn = !reduce;

  let disposed = false;
  let rafId = 0;
  let inView = false;
  let viewObserver = null;
  let FW = 1920;
  let FH = 700;
  let K = null;
  let I0 = -1e9;
  let O10 = null;
  let R10 = 0;
  let TX = null;
  let L = [];
  let mobileLayers = [];
  let lut = null;
  let fbo = null;
  let ftex = null;
  let PR = 0;
  let ZN = 0;
  let PAR = 0;
  let layoutWidth = 0;
  let t = 0;
  let last = performance.now();
  let seed = 0;
  let SPIN = 0;

  const M = { x: 0, y: 0, tx: 0, ty: 0 };
  // parallax khi cuộn: hình rời (sao, ống, mặt, mảng tròn) là lớp trước cùng nên trôi nhanh nhất; chữ và nền chậm dần, xem updateCoverParallax.
  // SCROLL_AMP = quãng trôi thêm so với nền trên mỗi px cuộn, nhân với độ sâu của từng loại.
  const SCROLL_AMP = 0.34;
  const SCROLL_DEP = { star: 1, tube: 0.85, face: 0.7, pie: 0.55 };
  let SCR = 0;
  const onPointerMove = e => {
    if (e.pointerType !== 'mouse') return;
    const r = banner.getBoundingClientRect();
    M.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    M.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  const onPointerLeave = () => {
    M.tx = 0;
    M.ty = 0;
  };
  banner.addEventListener('pointermove', onPointerMove);
  banner.addEventListener('pointerleave', onPointerLeave);

  const kick = e => {
    if (K && performance.now() - K.t0 < 1500) return;
    const br = banner.getBoundingClientRect();
    const cr = cta.getBoundingClientRect();
    K = {
      t0: performance.now(),
      x: ((cr.left + cr.width / 2 - br.left) / br.width) * FW,
      y: ((cr.top + cr.height / 2 - br.top) / br.height) * FH,
    };
    try {
      navigator.vibrate && navigator.vibrate(30);
    } catch {}
  };
  cta.addEventListener('click', kick);

  const flyArrow = () => {
    if (reduce) return;
    ctaArrow.classList.remove('fly');
    void ctaArrow.offsetWidth;
    ctaArrow.classList.add('fly');
  };
  let ctaHover = false;
  let ctaFocus = false;
  let ctaHot = false;
  const syncCtaHot = () => {
    const hot = ctaHover || ctaFocus;
    if (hot === ctaHot) return;
    ctaHot = hot;
    flyArrow();
  };
  const onCtaEnter = e => {
    if (e.pointerType === 'touch') return;
    ctaHover = true;
    syncCtaHot();
  };
  const onCtaLeave = e => {
    if (e.pointerType === 'touch') return;
    ctaHover = false;
    syncCtaHot();
  };
  const onCtaFocus = () => {
    ctaFocus = cta.matches(':focus-visible');
    syncCtaHot();
  };
  const onCtaBlur = () => {
    ctaFocus = false;
    syncCtaHot();
  };
  cta.addEventListener('pointerenter', onCtaEnter);
  cta.addEventListener('pointerleave', onCtaLeave);
  cta.addEventListener('focus', onCtaFocus);
  cta.addEventListener('blur', onCtaBlur);

  function textIntro() {
    for (const e of [ebW, win, cta, title, eb]) e.style.cssText = '';
    if (reduce) {
      copy.classList.add('go');
      scrim.classList.add('go');
      scrim.style.opacity = '';
      TX = null;
      return;
    }
    cta.style.transition = 'none';
    copy.classList.add('go');
    scrim.classList.add('go');
    scrim.style.opacity = '';
    const EH = ebW.offsetHeight;
    const H = win.offsetHeight;
    const CH = cta.offsetHeight;
    const G = parseFloat(getComputedStyle(copy).rowGap) || 0;
    TX = { EH, H, CH, G, T: EH + G + H + G + CH, done: false };
    textFrame(0);
  }

  function textFrame(tt) {
    if (!TX || TX.done) return;
    const { EH, H, CH, G, T } = TX;
    const b = oc(0, 0.6, tt);
    const one = MODE === 10;
    const e = one ? 1 : io(0.55, 1.15, tt);
    let h, eh, g1;
    if (one) {
      const m = (EH + G + H) * io(0.2, 1.55, tt);
      eh = Math.min(m, EH);
      g1 = Math.min(Math.max(m - EH, 0), G);
      h = Math.min(Math.max(m - EH - G, 0), H);
    } else {
      h = H * io(1, 2.55, tt);
      eh = EH * e;
      g1 = G * e;
    }
    const g2 = G * io(0.2, 0.75, tt);
    const V = eh + g1 + h + g2 + CH;
    const ty = -V / 2 + eh + g1 - (-T / 2 + EH + G);
    const cy = (V - T) / 2;
    const ey = -V / 2 - -T / 2 - (one ? 0 : (EH - eh) * 0.5);
    cta.style.clipPath = `inset(0 ${50 * (1 - b)}% 0 ${50 * (1 - b)}%)`;
    cta.style.transform = `translateY(${cy}px)`;
    scrim.style.opacity = io(0.1, 1.3, tt);
    ebW.style.transform = `translateY(${ey}px)`;
    ebW.style.opacity = e;
    if (one) ebW.style.clipPath = `inset(0 0 ${EH - eh}px 0)`;
    win.style.transform = `translateY(${ty}px)`;
    win.style.clipPath = `inset(0 0 ${H - h}px 0)`;
    if (tt >= (one ? 1.6 : 2.6)) {
      TX.done = true;
      scrim.style.opacity = '';
      for (const el of [ebW, win, cta, title, eb]) el.style.cssText = '';
    }
  }

  function startIntro() {
    I0 = performance.now();
    O10 = null;
    textIntro();
  }

  const gl = cv.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
  let P1 = null;
  let P2 = null;
  let ro = null;
  const createdTextures = [];
  const createdShaders = [];

  if (!gl) {
    errEl.hidden = false;
    copy.classList.add('go');
    scrim.classList.add('go');
  } else {
    const mk = (type, src) => {
      const o = gl.createShader(type);
      createdShaders.push(o);
      gl.shaderSource(o, src);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o));
      return o;
    };
    const prog = (v, f) => {
      const p = gl.createProgram();
      gl.attachShader(p, mk(gl.VERTEX_SHADER, v));
      gl.attachShader(p, mk(gl.FRAGMENT_SHADER, f));
      gl.linkProgram(p);
      const U = {};
      return { p, u: n => (U[n] ??= gl.getUniformLocation(p, n)) };
    };
    P1 = prog(VS, FS);
    P2 = prog(VS2, FS2);

    const mkFbo = (w, h) => {
      if (ftex) gl.deleteTexture(ftex);
      if (fbo) gl.deleteFramebuffer(fbo);
      ftex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, ftex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ]) {
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      }
      fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ftex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };

    const fit = () => {
      const mobile = mobileQuery.matches;
      const fw = mobile ? mobileArtwork.width : 1920;
      const fh = mobile ? mobileArtwork.height : 700;
      const width = banner.clientWidth;
      if (!width) return;
      const dpr = Math.min(devicePixelRatio || 1, mobile ? 3 : 2);
      const w = Math.min(2400, Math.round(width * dpr));
      const h = Math.round((w * fh) / fw);
      const resizeBuffer = cv.width !== w || cv.height !== h || !fbo;
      if (!resizeBuffer && layoutWidth === width && FW === fw) return;
      if (K) {
        K.x *= fw / FW;
        K.y *= fh / FH;
      }
      FW = fw;
      FH = fh;
      layoutWidth = width;
      O10 = null;
      if (resizeBuffer) {
        cv.width = w;
        cv.height = h;
        mkFbo(w, h);
      }
      if (TX && !TX.done) textIntro();
    };

    ro = new ResizeObserver(fit);

    const frame = now => {
      if (disposed) return;
      if (!inView) {
        rafId = 0; // paused while off-screen; resumed by viewObserver
        return;
      }
      rafId = requestAnimationFrame(frame);
      fit();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      let kt = -1,
        kr = 0,
        zoom = 1,
        flash = 0,
        dark = 0,
        speed = 1;
      if (K) {
        kt = (now - K.t0) / 1000;
        if (kt < 0.12) {
          const a = ease(kt / 0.12);
          zoom = 1 - 0.02 * a;
          dark = 0.12 * a;
        } else {
          const x = kt - 0.12;
          zoom = 1 - 0.02 * Math.exp(-x * 7) * Math.cos(x * 12);
          dark = 0.12 * Math.max(0, 1 - x * 6);
          flash = reduce ? 0 : 0.28 * Math.exp(-x / 0.09);
          kr = reduce ? 2 : (x / 0.75) * 1.3;
          speed = 1 + 2 * Math.exp(-Math.max(0, x - 0.5) / 0.8);
        }
        if (kt > 3.2) K = null;
      }
      if (loopOn || K) t = (t + (dt / 12) * (loopOn ? speed : speed - 1)) % 1;
      if (loopOn) SPIN += dt;
      {
        const k = 1 - Math.exp(-dt / 0.14);
        const gx = parOn ? M.tx : 0;
        const gy = parOn ? M.ty : 0;
        M.x += (gx - M.x) * k;
        M.y += (gy - M.y) * k;
        // quãng cách giữa tâm banner và tâm màn hình, đơn vị khung: 0 = bố cục gốc, dương = banner đã lên quá giữa
        const br = banner.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        const reach = (vh + br.height) / 2;
        const sp = parOn ? (Math.max(-reach, Math.min(reach, vh / 2 - (br.top + br.height / 2))) / br.height) * FH : 0;
        SCR += (sp - SCR) * k;
      }
      seed = Math.floor((now / 1000) * 4) % 997;
      textFrame((now - I0) / 1000);
      const ti = (now - I0) / 1000 - (MODE === 10 ? 0.15 : IB); // artwork and copy come in together
      let W10 = null;
      if (MODE >= 10 && !reduce && ti < 6) {
        if (!O10 || ti < 0) {
          const br = banner.getBoundingClientRect();
          const cr = cta.getBoundingClientRect();
          O10 = [
            ((cr.left + cr.width / 2 - br.left) / br.width) * FW,
            ((cr.top + cr.height / 2 - br.top) / br.height) * FH,
          ];
          R10 =
            Math.max(
              ...[
                [0, 0],
                [FW, 0],
                [0, FH],
                [FW, FH],
              ].map(([x, y]) => Math.hypot(x - O10[0], y - O10[1])),
            ) + 60;
        }
        const D = MODE === 11 ? 3.8 : 3.4;
        const qq = Math.min(1, Math.max(0, ti / D));
        const Rf = R10 + 700;
        let uVal =
          MODE === 10
            ? 1 - Math.pow(1 - qq, 2.4)
            : qq < 0.5
              ? 4 * qq * qq * qq
              : 1 - Math.pow(-2 * qq + 2, 3) / 2;
        if (MODE === 11) uVal += 0.04 * Math.sin(TAU * 3 * uVal);
        W10 = { r: ti < 0 ? -400 : Rf * uVal, pulse: ti < 0 ? 0 : 1 - sm(0.7, 1, qq) };
      }

      const W = cv.width;
      const H = cv.height;
      const mobile = mobileQuery.matches;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(P1.p);
      const u = P1.u;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(u('uFrame'), FW, FH);
      gl.uniform1i(u('uTex'), 0);
      gl.uniform1i(u('uLut'), 1);
      gl.uniform1f(u('uRows'), L.length + ZN);
      gl.uniform1f(u('uPR'), PR);
      gl.uniform1f(u('uT'), t);
      gl.uniform1f(u('uSeed'), seed);
      gl.uniform2f(u('uM'), M.x, M.y);
      gl.uniform1f(u('uGK'), 0.2);
      gl.uniform1f(u('uCell'), Math.max(1, (0.7475 * W) / banner.clientWidth));
      gl.uniform2f(u('uClick'), K ? K.x : -9e3, K ? K.y : -9e3);
      gl.uniform1f(u('uKr'), kr);
      gl.uniform1f(u('uKt'), K && kt > 0.12 ? 1 : 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, lut);
      gl.activeTexture(gl.TEXTURE0);

      for (const l of mobile ? mobileLayers : L) {
        const [role, pv] = l.role;
        let rot = l.restRotation || 0;
        let scl = 1;
        let px = l.cx;
        let py = l.cy;
        let warp = 0;
        const sw = 0.07 * Math.sin(TAU * (t - l.fo)) + (mobile && role === 'tube' ? 0.09 : 0);
        if (role === 'star') {
          rot = TAU * t;
          scl = 1 + 0.1 * Math.sin(TAU * (t * 3 - l.fo));
        }
        if (role === 'pie') {
          px = pv[0];
          py = pv[1];
          scl = 1 + 0.035 * Math.sin(TAU * (t * 2 - l.fo));
        }
        if (role === 'tube') warp = 7;
        let tx = -M.x * 30 * l.dep;
        let ty = -M.y * 12 * l.dep;
        if (!l.clip && SCROLL_DEP[role]) ty -= SCR * SCROLL_AMP * SCROLL_DEP[role];
        if (l.clip) {
          const cw = l.clip[2] - l.clip[0];
          const ch = l.clip[3] - l.clip[1];
          const z = mobile ? 1.02 : 1.12;
          px = l.ax;
          py = l.ay;
          scl = z;
          const travel = (z - 1) * 0.45 * (l.innerParallax ?? 1);
          tx -= M.x * cw * travel;
          ty -= M.y * ch * travel;
        }
        if (K && kt > 0.12 && !reduce) {
          const dl = (Math.hypot(l.cx - K.x, l.cy - K.y) / FW / 1.3) * 0.75;
          const x = kt - 0.12 - dl;
          if (role === 'star' || role === 'pie') {
            scl *= 1 + 0.1 * (x > 0 ? Math.sin(Math.PI * Math.min(1, x / 0.7)) ** 2 : 0);
          }
          if (role === 'star') rot += TAU * ease((kt - 0.3) / 0.9) * 1.5;
        }
        gl.bindTexture(gl.TEXTURE_2D, l.tex);
        gl.uniform4f(u('uRect'), l.x, l.y, l.w, l.h);
        // Overlap neighbouring flat artwork by one buffer pixel at their join.
        const bleed = mobile && !l.bg && !l.aff && (role === 'base' || role === 'pie');
        gl.uniform2f(u('uBleed'), bleed ? 0.5 * FW / W : 0, bleed ? 0.5 * FH / H : 0);
        gl.uniform2f(u('uPivot'), px, py);
        gl.uniform2f(u('uTr'), tx, ty);
        gl.uniform1f(u('uRot'), rot);
        gl.uniform1f(u('uScl'), scl);
        gl.uniform1f(u('uRow'), l.row);
        gl.uniform1f(u('uSc'), l.sc || 0);
        gl.uniform1f(u('uOff'), l.off || 0);
        gl.uniform1f(u('uPh0'), role === 'face' || (reduce && !loopOn) ? 0 : sw);
        gl.uniform1f(u('uFace'), role === 'face' ? 1 : 0);
        gl.uniform1f(u('uColor'), l.color ? 1 : 0);
        gl.uniform1f(u('uProc'), l.proc ? 1 : 0);
        gl.uniform1f(u('uBT'), SPIN);
        gl.uniform1f(u('uWarp'), warp);
        gl.uniform1f(u('uZig'), 0);
        if (l.aff) {
          gl.uniform1f(u('uUseAff'), 1);
          gl.uniform4f(u('uAff'), l.aff[0], l.aff[1], l.aff[2], l.aff[3]);
          gl.uniform2f(u('uAffY'), l.aff[4], l.aff[5]);
        } else {
          gl.uniform1f(u('uUseAff'), 0);
        }
        if (l.cone) {
          gl.uniform1f(u('uCone'), 1);
          gl.uniform1f(u('uProw'), l.prow);
          gl.uniform1f(u('uParRow'), PAR);
          gl.uniform1f(u('uPh0P'), reduce && !loopOn ? 0 : sw);
          gl.uniform1f(u('uPh0'), 0);
          gl.uniform1f(u('uAng'), reduce && !loopOn ? 0 : 0.085 * 2.64 * Math.sin(TAU * (SPIN / 24 + l.cone.fp)) * l.cone.dir);
        } else {
          gl.uniform1f(u('uCone'), 0);
        }
        let ep = 1,
          es = 1;
        let rev = -1e5,
          q = 1,
          IA = l.tip,
          IQ = l.tip;
        if (!reduce && ti < 5 && !l.bg) {
          const dl = Math.max(0, ((l.tip[0] + (FH - l.tip[1]) * 1.4) / (FW + FH * 1.4)) * (MODE === 7 ? 1.4 : 0.9));
          if (l.tube && MODE !== 10) {
            const q2 = Math.min(1, Math.max(0, (ti - dl) / 1.5));
            rev = l.y + l.h - (l.h + 20) * ease(q2);
          } else if (MODE < 10) {
            q = MODE === 9 ? Math.min(1, Math.max(0, ti / 2.4)) : Math.min(1, Math.max(0, (ti - dl) / DUR[MODE]));
            if (MODE === 0) es = back(q);
            if (MODE === 4) {
              IA = l.oc;
              IQ = [l.oc[0] + (l.tip[0] - l.oc[0]) * 0.5, l.oc[1] + (l.tip[1] - l.oc[1]) * 0.5];
              ep = back(q);
            }
          }
        }
        gl.uniform1f(u('uRev'), rev);
        const act = !reduce && !l.bg && (!l.tube || MODE === 10) && (MODE >= 10 ? !!W10 : ti < 5);
        gl.uniform1f(u('uIM'), act ? MODE : -1);
        gl.uniform1f(u('uBias'), MODE === 8 && !l.bg && !l.tube ? (1 - ease(q)) * 6 : 0);
        gl.uniform1f(u('uQ'), q);
        gl.uniform2f(u('uWT'), l.tip[0], l.tip[1]);
        gl.uniform1f(u('uWR'), l.wr || 0);
        if (W10 && !l.bg && (!l.tube || MODE === 10)) {
          gl.uniform2f(u('uWT'), O10[0], O10[1]);
          gl.uniform1f(u('uWR'), W10.r);
          gl.uniform1f(u('uQ'), W10.pulse);
        }
        gl.uniform2f(u('uIA'), IA[0], IA[1]);
        gl.uniform2f(u('uIP'), IQ[0], IQ[1]);
        gl.uniform3f(u('uIE'), ep, es, 0);
        if (l.clip) {
          const pX = -M.x * 30 * l.dep;
          const pY = -M.y * 12 * l.dep;
          const P0 = [IQ[0] + ep * (IA[0] - IQ[0]), IQ[1] + ep * (IA[1] - IQ[1])];
          const g = 0.75;
          const c0 = [P0[0] + es * (l.clip[0] - g + pX - IA[0]), P0[1] + es * (l.clip[1] - g + pY - IA[1])];
          const c1 = [P0[0] + es * (l.clip[2] + g + pX - IA[0]), P0[1] + es * (l.clip[3] + g + pY - IA[1])];
          gl.uniform4f(u('uClip'), c0[0], c0[1], c1[0], c1[1]);
        } else {
          gl.uniform4f(u('uClip'), -9e4, -9e4, 9e4, 9e4);
        }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.useProgram(P2.p);
      const v = P2.u;
      gl.uniform2f(v('uFrame'), FW, FH);
      gl.bindTexture(gl.TEXTURE_2D, ftex);
      gl.uniform1i(v('uImg'), 0);
      gl.uniform1f(v('uRA'), W10 && MODE === 12 ? 7 * W10.pulse : 0);
      if (W10) {
        gl.uniform2f(v('uRO'), O10[0], O10[1]);
        gl.uniform1f(v('uRR'), W10.r);
      }
      gl.uniform2f(v('uClick'), K ? K.x : FW / 2, K ? K.y : FH / 2);
      gl.uniform1f(v('uKr'), kr);
      gl.uniform1f(v('uKt'), K && kt > 0.12 && !reduce ? 1 : 0);
      gl.uniform1f(v('uZoom'), zoom * (mobile ? 1 : 1.04));
      gl.uniform1f(v('uFlash'), flash);
      gl.uniform1f(v('uDark'), dark);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    fetch(`${base}/layers.json`)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(async list => {
        if (disposed) return;
        const EX = [];
        for (const l of list) {
          if (l.cone) {
            l.prow = list.length + EX.length;
            EX.push(l.cone.gp.map(v => [v, v, v]));
          }
        }
        const pl = list.find(l => l.pst);
        if (pl) {
          PAR = list.length + EX.length;
          const st = pl.pst;
          EX.push(
            [...Array(256)].map((_, i) => {
              const tVal = i / 255;
              let k = 0;
              while (k < st.length && st[k][0] < tVal) k++;
              const A = st[Math.max(0, k - 1)];
              const B = st[Math.min(st.length - 1, k)];
              const f = B[0] === A[0] ? 0 : Math.min(1, Math.max(0, (tVal - A[0]) / (B[0] - A[0])));
              return [1, 2, 3].map(c => A[c] + (B[c] - A[c]) * f);
            }),
          );
        }
        const zp = EX;
        const N = 256;
        const rows = list.length + zp.length;
        const a = new Uint8Array(N * rows * 4);
        PR = list.length;
        ZN = zp.length;
        list.forEach((l, r) => {
          const st = l.st || [
            [0, 0, 0, 0],
            [1, 1, 1, 1],
          ];
          for (let i = 0; i < N; i++) {
            const tVal = i / (N - 1);
            let k = 0;
            while (k < st.length && st[k][0] < tVal) k++;
            const A = st[Math.max(0, k - 1)];
            const B = st[Math.min(st.length - 1, k)];
            const f = B[0] === A[0] ? 0 : Math.min(1, Math.max(0, (tVal - A[0]) / (B[0] - A[0])));
            for (let c = 0; c < 3; c++) a[(r * N + i) * 4 + c] = Math.round((A[1 + c] + (B[1 + c] - A[1 + c]) * f) * 255);
            a[(r * N + i) * 4 + 3] = 255;
          }
        });
        zp.forEach((pf, k) => {
          const r = list.length + k;
          for (let i = 0; i < N; i++) {
            for (let c = 0; c < 3; c++) a[(r * N + i) * 4 + c] = Math.round(pf[i][c] * 255);
            a[(r * N + i) * 4 + 3] = 255;
          }
        });
        lut = gl.createTexture();
        createdTextures.push(lut);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, lut);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, a);
        for (const [k, v] of [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) {
          gl.texParameteri(gl.TEXTURE_2D, k, v);
        }

        // images are decoded off the main thread and handed to the GPU one per frame, so nothing on the page stutters
        let turn = Promise.resolve();
        const loaded = await Promise.all(
          list.map(
            (l, i) =>
              new Promise((resolve, reject) => {
                const im = new Image();
                im.onload = async () => {
                  const bitmap = await window.createImageBitmap?.(im, { premultiplyAlpha: 'premultiply' }).catch(() => null);
                  await (turn = turn.then(nextFrame));
                  if (disposed) {
                    resolve(null);
                    return;
                  }
                  const tex = gl.createTexture();
                  createdTextures.push(tex);
                  gl.activeTexture(gl.TEXTURE0);
                  gl.bindTexture(gl.TEXTURE_2D, tex);
                  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
                  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap || im);
                  bitmap?.close();
                  gl.generateMipmap(gl.TEXTURE_2D);
                  for (const [k, v] of [
                    [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
                    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
                    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
                    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
                  ]) {
                    gl.texParameteri(gl.TEXTURE_2D, k, v);
                  }
                  const cx = l.x + l.w / 2;
                  const cy = l.y + l.h / 2;
                  const role = roleOf(l.f);
                  const dep = role[0] === 'star' ? 1 : role[0] === 'tube' ? 0.75 : 0.35;
                  const pie = role[0] === 'pie' ? role[1] : null;
                  const ax = l.clip ? (l.clip[0] + l.clip[2]) / 2 : pie ? pie[0] : cx;
                  const ay = l.clip ? (l.clip[1] + l.clip[3]) / 2 : pie ? pie[1] : cy;
                  resolve({
                    ...l,
                    row: i,
                    tex,
                    role,
                    dep,
                    cx,
                    cy,
                    ax,
                    ay,
                    ir: (Math.random() - 0.5) * (l.clip || l.w * l.h > 250000 ? 0 : 1.2),
                    fo: (Math.hypot(cx - FW / 2, (cy - FH / 2) * 1.4) / FW) * 1.6,
                  });
                };
                im.onerror = () => reject(new Error(`Failed to load ${im.src}`));
                im.crossOrigin = "anonymous";
                im.src = `${base}/l/${l.img || l.f}.png`;
              }),
          ),
        );
        if (disposed) return;
        L = loaded.filter(Boolean);
        {
          const G = {};
          for (const l of L) if (l.obj !== undefined) (G[l.obj] ??= []).push(l);
          for (const g of Object.values(G)) {
            let x0 = 1e9,
              y0 = 1e9,
              x1 = -1e9,
              y1 = -1e9;
            for (const l of g) {
              x0 = Math.min(x0, l.x);
              y0 = Math.min(y0, l.y);
              x1 = Math.max(x1, l.x + l.w);
              y1 = Math.max(y1, l.y + l.h);
            }
            const T = g[0].tip;
            const wr = Math.max(
              ...[
                [x0, y0],
                [x1, y0],
                [x0, y1],
                [x1, y1],
              ].map(([x, y]) => (x - T[0] - (y - T[1])) * 0.7071),
            );
            for (const l of g) {
              l.oc = [(x0 + x1) / 2, (y0 + y1) / 2];
              l.wr = wr;
            }
          }
        }
        await Promise.race([
          Promise.all([
            document.fonts.load('40px "FLRareDisplay-Medium"'),
            document.fonts.load('20px "FLRareText-Regular"'),
          ]),
          new Promise(r => setTimeout(r, 2500)),
        ]).catch(() => {});
        if (disposed) return;
        mobileLayers = mobileArtwork.compose(L);
        ro.observe(banner);
        fit();
        // Assets are ready: start the intro when the banner first scrolls into view,
        // and pause/resume the render loop as it leaves/re-enters the viewport
        let started = false;
        const begin = () => {
          if (started) return;
          started = true;
          last = performance.now();
          startIntro();
        };
        const resume = () => {
          last = performance.now();
          if (!rafId) rafId = requestAnimationFrame(frame);
        };
        if (!('IntersectionObserver' in window)) {
          inView = true;
          begin();
          resume();
          return;
        }
        viewObserver = new IntersectionObserver(
          entries => {
            const hit = entries[entries.length - 1];
            const was = inView;
            inView = hit.isIntersecting;
            // the gradient backdrop is drawn as soon as the banner peeks in; the intro waits for 30%
            if (inView && !started && hit.intersectionRatio < 0.3) I0 = Infinity;
            else if (inView) begin();
            if (inView && !was) resume();
          },
          { threshold: [0, 0.3] },
        );
        viewObserver.observe(banner);
      })
      .catch(err => {
        if (disposed) return;
        console.error('[nomination-cover]', err);
        errEl.textContent = 'Không tải được dữ liệu animation';
        errEl.hidden = false;
        copy.classList.add('go');
        scrim.classList.add('go');
      });
  }

  return {
    setCount(nextCount) {
      numEl.textContent = String(nextCount);
    },
    replayIntro() {
      if (disposed || !gl) return;
      startIntro();
    },
    destroy() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      if (viewObserver) viewObserver.disconnect();
      banner.removeEventListener('pointermove', onPointerMove);
      banner.removeEventListener('pointerleave', onPointerLeave);
      cta.removeEventListener('click', kick);
      cta.removeEventListener('pointerenter', onCtaEnter);
      cta.removeEventListener('pointerleave', onCtaLeave);
      cta.removeEventListener('focus', onCtaFocus);
      cta.removeEventListener('blur', onCtaBlur);
      if (gl) {
        for (const tex of createdTextures) gl.deleteTexture(tex);
        if (ftex) gl.deleteTexture(ftex);
        if (fbo) gl.deleteFramebuffer(fbo);
        for (const sh of createdShaders) gl.deleteShader(sh);
        if (P1) gl.deleteProgram(P1.p);
        if (P2) gl.deleteProgram(P2.p);
      }
    },
  };
};

// ── Hero KV (WebGL2 artwork) ──
// Engine + motion are module-private; only heroKv() is exported.
const HERO_KV = (() => {
const { Engine, KW, KH, about, mul } = (() => {
// WCA26 KV Motion — dựng lại artwork Figma bằng WebGL2.
// Mỗi lớp = gradient xám (fill + inner shadow) → gradient map (bảng màu) + hạt. Mọi chuyển động là hàm tuần hoàn của t∈[0,1).
const KW = 4882.6, KH = 2884.3;
const TAU = Math.PI * 2;

const VS = `#version 300 es
uniform vec4 uQ; uniform mat3 uA; uniform vec4 uView; out vec2 vW;
void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); vec2 p=mix(uQ.xy,uQ.zw,c);
 vW=(uA*vec3(p,1.)).xy; vec2 n=(vW-uView.xy)/uView.zw*2.-1.; gl_Position=vec4(n.x,-n.y,0.,1.); }`;

const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vW; out vec4 o;
uniform int uMode;            // 0 xám (vẽ vào FBO) · 1 xám→màu · 2 màu đặc · 3 FBO→màu · 4 ảnh
uniform mat3 uInv; uniform vec2 uSize; uniform vec4 uTR; uniform vec4 uRect;
uniform sampler2D uMask,uClip,uLut,uFbo;
uniform mat3 uClipM; uniform bool uHasClip;
uniform int uNF; uniform int uFT[4]; uniform mat3 uFM[4]; uniform float uFO[4]; uniform float uFR[4];
uniform vec4 uSh; uniform vec4 uSolid;
uniform vec4 uWave; uniform vec2 uWaveE; uniform vec3 uBead; uniform vec4 uGW; uniform float uAng;
uniform float uPh,uOff,uScat,uRamp; uniform float uCell; uniform int uSeed;
uniform int uNR; uniform vec4 uRay[16]; uniform vec2 uRC; uniform vec3 uSweep;
uniform vec3 uLit; uniform vec2 uGP; uniform vec4 uGrade; uniform vec4 uView; uniform vec4 uFV; uniform float uOp, uGam; uniform int uFB[4];
/*STR_U*/
const float TAU=6.28318530718;
uint h(uint x){ x^=x>>16; x*=0x7feb352dU; x^=x>>15; x*=0x846ca68bU; x^=x>>16; return x; }
float rnd(ivec2 p,int s){ return float(h(uint(p.x)+h(uint(p.y)+h(uint(s)))))/4294967295.; }
float env(float a){ a=clamp(a,0.,1.); return uWaveE.y<.5?1.: uWaveE.y<1.5?a: uWaveE.y<2.5?sin(3.14159265*a): 1.-a; }
float tri(float x){ return 1.-abs(mod(x,2.)-1.); }
vec4 toColor(float t,float a){
  t=pow(clamp(t,0.,1.),uGam); float v=tri(t+uPh);
  ivec2 c=ivec2(floor(gl_FragCoord.xy/uCell));
  float n=(rnd(c,uSeed)+rnd(c,uSeed+977))-1.;
  v=clamp(v+uOff+n*uScat,0.,1.);
  vec3 col=texture(uLut,vec2((v*511.+.5)/512.,(uRamp+.5)/64.)).rgb;
  // lớp chỉnh đậm nhạt: x tương phản · y độ đậm màu · z sáng tối · w dìm vùng tối
  col=pow(max(col,0.),vec3(uGrade.w)); float ct=uGrade.x-1.;
  col=ct>0.?mix(col,col*col*(3.-2.*col),ct):.5+(col-.5)*uGrade.x;
  col=clamp(mix(vec3(dot(col,vec3(.3,.59,.11))),col,uGrade.y)+uGrade.z,0.,1.);
/*STR_C*/
  if(uLit.x<1.){ float Y=dot(col,vec3(.3,.59,.11)); // chưa sáng = gradient đen; màu sáng lên trước, màu tối theo sau
    float k=clamp(uLit.x*1.6-(1.-Y)*.6,0.,1.); k*=k*(3.-2.*k); col=mix(vec3(Y*Y*.3+.012)*uLit.y,col,k); }
  col*=uLit.z; // z: tối dần đều khi cuộn, giữ sắc độ nên không gắt
  return vec4(col*a,a);
}
void main(){
  if(uRect.z>uRect.x && (vW.x<uRect.x||vW.y<uRect.y||vW.x>uRect.z||vW.y>uRect.w)) discard;
  if(uMode==3){
    vec2 w=vW; if(uWave.x!=0.){ float a=(uRect.w-vW.y)/(uRect.w-uRect.y); w.y+=uWave.x*smoothstep(0.,1.,a)*(sin(TAU*uWave.y*(vW.x-uRect.x)/(uRect.z-uRect.x)-uWave.z)); }
    vec2 u=(w-uFV.xy)/uFV.zw; vec4 f=texture(uFbo,vec2(u.x,1.-u.y)); if(f.a<.004) discard;
    float t=f.r/f.a;
    o=toColor(t,f.a)*uOp; return;
  }
  vec2 p=(uInv*vec3(vW,1.)).xy;
  if(uWave.x!=0.){ if(uWaveE.x>.5){ float a=p.y/uSize.y; p.x-=uWave.x*env(a)*sin(TAU*uWave.y*a-uWave.z);} else { float a=p.x/uSize.x; p.y-=uWave.x*env(a)*sin(TAU*uWave.y*a-uWave.z);} }
  if(uBead.x!=0.){ float a=p.x/uSize.x; float s=1.+uBead.x*sin(TAU*uBead.y*a-uBead.z); p.y=(p.y-uSize.y*.5)/s+uSize.y*.5; }
  vec2 uv=(p-uTR.xy)/uTR.zw; if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) discard;
  vec4 m=texture(uMask,uv);
  if(uMode==4){ o=m*uOp; return; }
  float a=m.r;
  if(uHasClip){ vec2 c=(uClipM*vec3(vW,1.)).xy; a*= (c.x<0.||c.y<0.||c.x>1.||c.y>1.)?0.:texture(uClip,c).r; }
  float rsh=0.;
  vec2 rd=p-uRC; float ang=atan(rd.y,max(rd.x,-1e3)); float rl=length(rd);
  if(uNR>0){ float r=0.; for(int i=0;i<uNR;i++){ float e=1.2/max(rl,2.)*uRay[i].w; float k=smoothstep(-e,e,ang-uRay[i].x)*smoothstep(-e,e,uRay[i].y-ang); if(k>r){ r=k; rsh=.3*(1.-smoothstep(0.,22.,(ang-uRay[i].x)*rl)); } } a*=r; }
  a*=uOp; if(a<.002) discard;
  if(uMode==2){ o=vec4(uSolid.rgb*a,a); return; }
  vec2 q=p/uSize-uGP;
  if(uGW.x!=0.){ vec2 k=q; q.y+=uGW.x*(sin(TAU*(k.x*1.3+uGW.z)-uGW.y)*.6+sin(TAU*(k.x*2.7-uGW.z)+uGW.y)*.4);
                 q.x+=uGW.x*.8*(sin(TAU*(k.y*1.1+uGW.z*2.)+uGW.y)*.6+sin(TAU*(k.y*2.3)-uGW.y)*.4)*uGW.w; }
  float g=0.,ga=0.;
  for(int i=0;i<uNF;i++){
    vec2 s=(uFM[i]*vec3(q,1.)).xy; float t;
    if(uFT[i]==0) t=s.x; else if(uFT[i]==1) t=length(s-.5)*2.; else t=fract(atan(s.y-.5,s.x-.5)/TAU+uAng+1.);
    vec4 f=texture(uLut,vec2((clamp(t,0.,1.)*511.+.5)/512.,(uFR[i]+.5)/64.));
    float fa=f.g*uFO[i]; if(uFB[i]==1) g=mix(g,min(g,f.r),fa); else if(uFB[i]==2) g=mix(g,g*f.r,fa); else g=f.r*fa+g*(1.-fa); ga=fa+ga*(1.-fa);
  }
  g/=max(ga,.001);
  g=mix(g,uSh.x,m.g*uSh.y); g=mix(g,uSh.z,m.b*uSh.w); g*=1.-rsh;
  if(uSweep.x!=0.){ float d=ang-uSweep.y; g=clamp(g+uSweep.x*exp(-d*d/(uSweep.z*uSweep.z)),0.,1.); }
  a*=ga;
  if(uMode==0){ o=vec4(g*a,0.,0.,a); return; }
  o=toColor(g,a);
}`;

const mul = (a, b) => [ // ma trận 2×3 dạng [a,c,e,b,d,f] theo hàng
  a[0]*b[0]+a[1]*b[3], a[0]*b[1]+a[1]*b[4], a[0]*b[2]+a[1]*b[5]+a[2],
  a[3]*b[0]+a[4]*b[3], a[3]*b[1]+a[4]*b[4], a[3]*b[2]+a[4]*b[5]+a[5]];
const inv = m => { const d = m[0]*m[4]-m[1]*m[3], s = Math.abs(d) < 1e-6 ? 1e-6 : d;
  const a = m[4]/s, b = -m[1]/s, c = -m[3]/s, e = m[0]/s; return [a, b, -(a*m[2]+b*m[5]), c, e, -(c*m[2]+e*m[5])]; };
const m3 = m => new Float32Array([m[0], m[3], 0, m[1], m[4], 0, m[2], m[5], 1]);
const app = (m, x, y) => [m[0]*x+m[1]*y+m[2], m[3]*x+m[4]*y+m[5]];
const about = (px, py, r = 0, sx = 1, sy = sx, dx = 0, dy = 0, ax = 0) => {
  // xoay r quanh (px,py), co giãn sx,sy theo hệ trục nghiêng ax, rồi dời
  const c = Math.cos(r), s = Math.sin(r), ca = Math.cos(ax), sa = Math.sin(ax);
  const S = mul([ca, -sa, 0, sa, ca, 0], mul([sx, 0, 0, 0, sy, 0], [ca, sa, 0, -sa, ca, 0]));
  return mul([1, 0, px+dx, 0, 1, py+dy], mul([c, -s, 0, s, c, 0], mul(S, [1, 0, -px, 0, 1, -py])));
};

// Vẽ một hình rồi làm mờ Gauss và đặt lên c. Tự tính thay cho ctx.filter = 'blur()' vì Safari / iPhone không hỗ trợ (bóng trong bị cứng).
// Bóng càng mờ thì vẽ ở cỡ càng nhỏ rồi phóng lên, nên nhẹ máy mà vẫn mịn.
function softDraw(c, W, H, pad, sg, paint) {
  const q = sg > 1.8 ? 1.8/sg : 1, w = Math.max(1, Math.ceil((W+pad*2)*q)), h = Math.max(1, Math.ceil((H+pad*2)*q)), x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  paint(x, q); x.setTransform(1, 0, 0, 1, 0, 0);
  if (sg > .3) {
    const im = x.getImageData(0, 0, w, h), d = im.data, s = sg*q, R = Math.ceil(s*3), K = new Float32Array(R+1); let sum = 0; for (let i = 0; i <= R; i++) sum += (K[i] = Math.exp(-i*i/2/s/s)) * (i ? 2 : 1); for (let i = 0; i <= R; i++) K[i] /= sum;
    let col = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 250) { col = i-3; break; } const C = [d[col], d[col+1], d[col+2]];
    const a = new Float32Array(w*h), row = new Float32Array(Math.max(w, h) + R*2), sm = (get, set, n) => { row.fill(0); for (let i = 0; i < n; i++) row[i+R] = get(i); for (let i = 0; i < n; i++) { let v = row[i+R]*K[0]; for (let j = 1; j <= R; j++) v += (row[i+R-j] + row[i+R+j])*K[j]; set(i, v); } };
    for (let y = 0; y < h; y++) sm(i => d[(y*w+i)*4+3], (i, v) => a[y*w+i] = v, w);
    for (let u = 0; u < w; u++) sm(i => a[i*w+u], (i, v) => { const o = (i*w+u)*4; d[o] = C[0]; d[o+1] = C[1]; d[o+2] = C[2]; d[o+3] = v + .5; }, h);
    x.putImageData(im, 0, 0);
  }
  c.imageSmoothingEnabled = true; c.drawImage(x.canvas, 0, 0, w, h, -pad, -pad, w/q, h/q);
}
// Dây đàn của trang About: texture trắng, hoà kiểu Overlay lên các lớp nền (vật bay và đồi nằm trên dây).
const STR_U = 'uniform sampler2D uStr; uniform vec4 uStrR; uniform bool uStrOn;';
const STR_C = '  if(uStrOn) col=mix(col,min(col*2.,1.),texture(uStr,(vW-uStrR.xy)/uStrR.zw).a);';
class Engine {
  // compiles the shaders in the background (the page keeps running) → pass the result to the constructor as `program`
  static async prepare(canvas, { alpha = false, strings = false } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha, preserveDrawingBuffer: false, powerPreference: 'high-performance' }); if (!gl) return null;
    const ext = gl.getExtension('KHR_parallel_shader_compile'), p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, strings ? FS.replace('/*STR_U*/', STR_U).replace('/*STR_C*/', STR_C) : FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
    gl.linkProgram(p); gl.flush();
    for (let i = 0; i < 300 && ext && !gl.isContextLost() && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR); i++) await nextFrame();
    return p;
  }
  // draws all shapes at the given sharpness, a few milliseconds per frame; the next resize() then finds them ready
  async warm(tsWant) {
    const ts = Math.min(1.3, Math.max(.2, tsWant)); let t0 = performance.now();
    for (const L of Object.values(this.leaves)) { this.bake(L, ts); if (performance.now() - t0 > 5) { await nextFrame(); t0 = performance.now(); } }
    this.bakeLogo(ts); this.ts = ts; await nextFrame();
  }
  constructor(canvas, data, logoImg, keep = true, { alpha = false, strings = false, program = null } = {}) { this.alpha = alpha; // keep: giữ lại khung hình để chụp / xuất; bản web tắt cho nhẹ
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha, preserveDrawingBuffer: keep, powerPreference: 'high-performance' });
    if (!gl) throw Error('Trình duyệt không hỗ trợ WebGL2');
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.cv = canvas; this.D = data; this.logoImg = logoImg;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
    const p = this.pr = program || gl.createProgram(); if (!program) { gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, strings ? FS.replace('/*STR_U*/', STR_U).replace('/*STR_C*/', STR_C) : FS)); gl.linkProgram(p); }
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); this.u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); this.u[k] = gl.getUniformLocation(p, a.name); }
    gl.uniform1i(this.u.uMask, 0); gl.uniform1i(this.u.uClip, 1); gl.uniform1i(this.u.uLut, 2); gl.uniform1i(this.u.uFbo, 3); if (strings) gl.uniform1i(this.u.uStr, 4);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.build(); this.lut(); this.ts = 0;
  }
  // phẳng hoá cây layer thành danh sách lệnh vẽ
  build() {
    const D = this.D, leaves = this.leaves = {}, ops = this.ops = [];
    const bb = n => { const t = n.T, c = [[0,0],[n.w,0],[0,n.h],[n.w,n.h]].map(([x, y]) => app(t, x, y)); const X = c.map(q => q[0]), Y = c.map(q => q[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
    const walk = (n, ctx) => {
      n.T = n.t.flat(); n.bb = bb(n);
      if (n.c) {
        if (n.s) { const list = []; n.c.forEach(k => walk(k, { list, crop: n.bb })); ops.push({ k: 'comp', n, list }); }
        else n.c.forEach(k => walk(k, { ...ctx, rect: n.n.startsWith('Frame') && n.id !== '3266' && !ctx.list ? n.bb : ctx.rect }));
        return;
      }
      const L = { id: n.id, T: n.T, w: n.w, h: n.h, g: D.P[n.g ?? n.sg], gt: n.gt, f: n.f, sh: n.i, blur: n.b, s: n.s, bb: n.bb, crop: ctx.crop, rect: ctx.rect, clip: n.clip, bm: n.bm };
      const list = ctx.list || ops;
      if (n.f) { leaves[n.id] = L; list.push({ k: 'leaf', L }); }
      if (n.sg !== undefined && n.sf) { const S = { ...L, id: n.f ? n.id + 's' : n.id, g: D.P[n.sg], f: n.sf.map(f => ({ ...f, op: 1 })), sh: n.f ? null : n.i }; leaves[S.id] = S; list.push({ k: 'leaf', L: S }); }
    };
    walk(D.root, {});
    // thứ tự khi vật bay: mọi nền và đồi ở dưới, vật bay ở trên, chữ W trên cùng
    { const id = o => o.k === 'leaf' ? o.L.id : o.n.id, low = new Set(['4371','4356','4359','4363','4366']), k = ops.findIndex(o => id(o) === '3366') + 1, a = ops.slice(0, k), z = ops.slice(k);
      this.opsFly = [...a.filter(o => !low.has(id(o))), ...a.filter(o => low.has(id(o))), ...z.filter(o => id(o) !== '3371'), ...z.filter(o => id(o) === '3371')]; }
    for (const id of ['3714','3454','3459','3464']) if (leaves[id]) leaves[id].line = 33; // thân pháo hoa: nét 33 nằm trong, ruột rỗng (như Figma 15/12)
    // nan quạt của chữ W: đo góc từng nan rồi vẽ bằng công thức để xoè được
    for (const [ray, fan, cy] of [['3378', '3377', 518], ['3389', '3388', 509]]) {
      if (!leaves[ray]) continue; // bộ artwork không có chữ W
      const L = leaves[ray], c = new OffscreenCanvas(4, 4).getContext('2d'), P2 = new Path2D(L.g); const iv = []; let on = false, a0 = 0;
      for (let a = -90; a <= 90; a += .05) { const r = a * Math.PI / 180, hit = c.isPointInPath(P2, Math.max(.4, Math.cos(r) * 300), cy + Math.sin(r) * 300); if (hit && !on) { on = true; a0 = r; } if (!hit && on) { on = false; iv.push([a0, r]); } }
      if (on) iv.push([a0, Math.PI / 2]);
      L.rays = iv; L.rc = [0, cy]; L.g = leaves[fan].g; L.sh = null; leaves[fan].rc = [0, cy];
    }
  }
  lut() {
    const gl = this.gl, N = 512, H = 64, a = new Float32Array(N * H * 4); this.rows = {}; let r = 0;
    const put = (st, ch) => { for (let i = 0; i < N; i++) { const t = i / (N - 1); let k = 0; while (k < st.length && st[k][0] < t) k++; const A = st[Math.max(0, k-1)], B = st[Math.min(st.length-1, k)], f = B[0] === A[0] ? 0 : Math.min(1, Math.max(0, (t-A[0])/(B[0]-A[0]))); for (let c = 0; c < ch; c++) a[(r*N+i)*4+c] = A[1+c] + (B[1+c]-A[1+c])*f; } return r++; };
    this.D.R.forEach(s => put(s, 3));
    const key = {}; for (const L of Object.values(this.leaves)) for (const f of L.f) if (f.s) { const cyc = f.y === 'A', k = cyc + JSON.stringify(f.s), z = f.s; // góc: nội suy vòng qua mốc 0/1
      f.row = key[k] ??= put(cyc ? [[z.at(-1)[0]-1, ...z.at(-1).slice(1)], ...z, [z[0][0]+1, ...z[0].slice(1)]] : z, 2); }
    if (r > H) throw Error('LUT đầy: ' + r);
    this.lutA = a; this.tLut = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tLut);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, H, 0, gl.RGBA, gl.FLOAT, a); this.flt(gl.LINEAR);
  }
  setRamp(i, st) { this.D.R[i] = st; this.gl.deleteTexture(this.tLut); this.lut(); }
  flt(f) { const gl = this.gl; for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, f); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
  path(g) { const p = new Path2D(); let eo = false; for (const s of g.split('|')) { if (s[0] === 'E') eo = true; p.addPath(new Path2D(s[0] === 'E' ? s.slice(1) : s)); } return [p, eo ? 'evenodd' : 'nonzero']; }
  off(L, x, y) { // độ lệch bóng tính theo trục artwork → đổi về trục của hình
    const t = L.T; 
    const d = t[0]*t[4]-t[1]*t[3]; return [(t[4]*x-t[1]*y)/d, (-t[3]*x+t[0]*y)/d]; }
  bake(L, ts) {
    const gl = this.gl, bleed = L.bleed ? Math.max(L.bleed, 1.5/ts) : 0, e = Math.max(3, bleed + 1.5/ts); // độ nét thấp thì phần nới mép phải dày ít nhất 1,5 điểm ảnh mới đủ che khe
    let r = [-e, -e, L.w+e, L.h+e]; if (L.gt) r = [Math.min(r[0], L.gt[0]-e), Math.min(r[1], L.gt[1]-e), Math.max(r[2], L.gt[0]+L.w+e), Math.max(r[3], L.gt[1]+L.w+e)];
    const ex = L.blur || 0; r = [r[0]-ex, r[1]-ex, r[2]+ex, r[3]+ex];
    if (L.crop) { const I = inv(L.T), b = L.crop, M = 90, c = [[b[0]-M,b[1]-M],[b[2]+M,b[1]-M],[b[0]-M,b[3]+M],[b[2]+M,b[3]+M]].map(q => app(I, ...q)); const X = c.map(q => q[0]), Y = c.map(q => q[1]);
      r = [Math.max(r[0], Math.min(...X)), Math.max(r[1], Math.min(...Y)), Math.min(r[2], Math.max(...X)), Math.min(r[3], Math.max(...Y))]; }
    else if (L.h > 4000) { r[1] = Math.max(r[1], 0); }
    L.tr = r; if (r[2] <= r[0] || r[3] <= r[1]) { L.empty = true; return; }
    let k = ts; const mx = 4096; k = Math.min(k, mx/(r[2]-r[0]), mx/(r[3]-r[1]));
    const W = Math.max(2, Math.ceil((r[2]-r[0])*k)), H = Math.max(2, Math.ceil((r[3]-r[1])*k));
    const cv = new OffscreenCanvas(W, H), c = cv.getContext('2d'), [p, rule] = this.path(L.g);
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
    const draw = (x, pad, dx, dy, q = 1) => { x.setTransform(k*q, 0, 0, k*q, ((-r[0]+dx)*k+pad)*q, ((-r[1]+dy)*k+pad)*q); if (L.gt) x.translate(...L.gt); if (L.line) { x.save(); x.clip(p, rule); x.strokeStyle = x.fillStyle; x.lineWidth = L.line*2; x.stroke(p); x.restore(); } else x.fill(p, rule); if (bleed) { x.strokeStyle = x.fillStyle; x.lineWidth = bleed*2; x.stroke(p); } x.setTransform(1, 0, 0, 1, 0, 0); };
    if (L.blur) softDraw(c, W, H, 0, L.blur/2*k, (x, q) => { x.fillStyle = '#f00'; draw(x, 0, 0, 0, q); });
    else { c.fillStyle = '#f00'; draw(c, 0, 0, 0); }
    (L.sh || []).slice(0, 2).forEach((s, i) => { const sg = s[0]/2*k, pad = Math.ceil(sg*3)+2;
      softDraw(c, W, H, pad, sg, (x, q) => { x.fillStyle = i ? '#00f' : '#0f0'; x.fillRect(0, 0, x.canvas.width, x.canvas.height); x.globalCompositeOperation = 'destination-out'; draw(x, pad, ...this.off(L, s[1], s[2]), q); }); });
    L.tex ??= gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); this.flt(gl.LINEAR);
  }
  resize(w, h, view, tsWant) { // view = [x,y,w,h] trong toạ độ artwork
    const gl = this.gl; this.view = view; const ts = Math.min(1.3, Math.max(.2, tsWant ?? w / view[2] * 1.05));
    if (this.cv.width !== w || this.cv.height !== h) {
      this.cv.width = w; this.cv.height = h;
    }
    if (Math.abs(ts - this.ts) / ts > .12) { this.ts = ts; for (const L of Object.values(this.leaves)) this.bake(L, ts); this.bakeLogo(ts); }
  }
  bakeLogo(ts) { const gl = this.gl, W = Math.round(1049*Math.max(ts, .8)), H = Math.round(W*(this.logoImg.naturalHeight || 164)/(this.logoImg.naturalWidth || 400)), c = new OffscreenCanvas(W, H); c.getContext('2d').drawImage(this.logoImg, 0, 0, W, H);
    this.tL ??= gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tL); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); this.flt(gl.LINEAR); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
  common(mo, rect) { const gl = this.gl, u = this.u;
    const w = mo.wave || [0,1,0,0,0]; gl.uniform4f(u.uWave, w[0], w[1], w[2], 0); gl.uniform2f(u.uWaveE, w[3]||0, w[4]||0);
    gl.uniform4f(u.uRect, ...(rect || [0,0,0,0])); gl.uniform1f(u.uOp, mo.op ?? 1); gl.uniform1f(u.uPh, mo.ph || 0); }
  colour(s, G) { const gl = this.gl, u = this.u; gl.uniform1f(u.uRamp, s[0]); gl.uniform1f(u.uOff, G.sgn*s[1]/100); gl.uniform1f(u.uScat, s[2]/100*G.grain); }
  leaf(L, mo, mode, G) {
    if (L.empty) return; const gl = this.gl, u = this.u, A = mo.A ? mul(mo.A, L.T) : L.T;
    gl.uniform1i(u.uMode, mode); this.common(mo, mo.rect || L.rect);
    gl.uniformMatrix3fv(u.uA, false, m3(A)); gl.uniformMatrix3fv(u.uInv, false, m3(inv(A)));
    const e = (mo.wave ? Math.abs(mo.wave[0]) : 0) + (mo.bead ? L.h*Math.abs(mo.bead[0])*.5 : 0) + 2, r = L.tr; gl.uniform4f(u.uQ, r[0]-e, r[1]-e, r[2]+e, r[3]+e);
    gl.uniform2f(u.uSize, L.w, L.h); gl.uniform4f(u.uTR, r[0], r[1], r[2]-r[0], r[3]-r[1]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.tex);
    const C = L.clip && this.leaves[L.clip]; gl.uniform1i(u.uHasClip, C ? 1 : 0);
    if (C) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, C.tex); const q = C.tr, I = inv(C.T), sx = 1/(q[2]-q[0]), sy = 1/(q[3]-q[1]); gl.uniformMatrix3fv(u.uClipM, false, m3(mul([sx,0,-q[0]*sx,0,sy,-q[1]*sy], I))); }
    const b = mo.bead || [0,1,0]; gl.uniform3f(u.uBead, b[0], b[1], b[2]); const g = mo.gw || [0,0,0,0]; gl.uniform4f(u.uGW, g[0], g[1], g[2], g[3] ?? 1); gl.uniform1f(u.uAng, mo.ang || 0); gl.uniform2f(u.uGP, ...(mo.gp || [0, 0]));
    const F = L.f; if (F[0].y === 'S') { gl.uniform4f(u.uSolid, ...F[0].c); gl.uniform1i(u.uNF, 0); }
    else { gl.uniform1i(u.uNF, F.length); const M = new Float32Array(36), T = new Int32Array(4), O = new Float32Array(4), R = new Float32Array(4), B = new Int32Array(4); F.forEach((f, i) => { M.set(m3(f.m), i*9); T[i] = 'LRA'.indexOf(f.y); O[i] = f.op; R[i] = f.row; B[i] = F.length === 4 && F[0].y === 'R' && i ? 2 : 0; }); gl.uniform1iv(u.uFB, B); gl.uniformMatrix3fv(u.uFM, false, M); gl.uniform1iv(u.uFT, T); gl.uniform1fv(u.uFO, O); gl.uniform1fv(u.uFR, R); }
    const s = L.sh || [], s0 = s[0], s1 = s[1]; gl.uniform4f(u.uSh, s0?s0[3]:0, s0?s0[4]:0, s1?s1[3]:0, s1?s1[4]:0);
    const ry = mo.rays || L.rays; gl.uniform1i(u.uNR, ry ? ry.length : 0); if (ry) { const a = new Float32Array(64); ry.forEach((q, i) => a.set([q[0], q[1], 0, 1/this.ts], i*4)); gl.uniform4fv(u.uRay, a); }
    const c = L.rc || [0,0]; gl.uniform2f(u.uRC, c[0], c[1]); const sw = mo.sweep || [0,0,1]; gl.uniform3f(u.uSweep, ...sw);
    if (L.s) this.colour(L.s, G);
    if (L.bm === 'EXCLUSION') gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE_MINUS_SRC_COLOR);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (L.bm === 'EXCLUSION') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  // Bản web: ghép artwork từ nhiều ô. tiles = [{view, box:[x,y,w,h] px tính từ góc trên trái, world:[x0,y0,x1,y1], lit}], tops = danh sách {view, ids, lit} vẽ đè lên sau cùng (chữ W: cánh trái rồi cánh phải)
  renderTiles(G, tiles, tops) {
    const gl = this.gl, v0 = this.view, H = this.cv.height; let first = true; this.M0 = new Map();
    const motion = id => { if (!this.M0.has(id)) this.M0.set(id, G.motion(id)); const m = this.M0.get(id); return m && { ...m }; };
    const run = (view, pick, extra) => { this.view = view; this.render({ ...G, motion, hide: id => id === 'logo' || G.hide(id), pick, keep: !first, ...extra }); first = false; };
    run(tops[0].view, () => false, {});
    gl.enable(gl.SCISSOR_TEST);
    for (const t of tiles) { const [x, y, w, h] = t.box; gl.scissor(x, H - y - h, w, h); const q = t.world;
      run(t.view, (id, b) => { if (tops.some(p => p.ids.has(id))) return false;
        const only = G.panelOf && G.panelOf(id); if (only !== undefined && only !== t.panel) return false; // lớp thuộc riêng một ô
        if (G.still(id) && (Math.floor((b[0]+b[2])/2/(KW/4)) !== t.panel % 4 || Math.floor((b[1]+b[3])/2/(KH/2)) !== t.panel >> 2)) return false; // nền ô nào chỉ vẽ trong ô đó, không để viền lấn sang ô bên
        const m = G.still(id) ? 4 : 220, s = G.inst(id); if (s) return s.some(v => b[0]+v[0]-m < q[2] && b[2]+v[0]+m > q[0] && b[1]+v[1]-m < q[3] && b[3]+v[1]+m > q[1]); return b[0]-m < q[2] && b[2]+m > q[0] && b[1]-m < q[3] && b[3]+m > q[1]; }, { bounds: [q[0]-6, q[1]-6, q[2]+6, q[3]+6], litOf: t.lit, strings: t.strings }); }
    gl.disable(gl.SCISSOR_TEST);
    for (const p of tops) run(p.view, id => p.ids.has(id), { lit: p.lit });
    this.view = v0;
  }
  // Nhóm nhiều mảnh (đồi, trứng, chữ W): vẽ gradient xám vào texture riêng một lần rồi dùng lại, chỉ vẽ lại khi mảnh bên trong đổi hình hoặc đổi độ nét.
  // Đổi framebuffer giữa khung hình rất tốn với GPU điện thoại nên phải tránh làm mỗi khung.
  comp(o, ex, px, G) {
    const gl = this.gl, u = this.u, b = o.n.bb, r = [b[0]-ex-60, b[1]-60, b[2]+ex+60, b[3]+60], w = r[2]-r[0], h = r[3]-r[1], s = Math.min(px*1.2, 4096/w, 4096/h);
    const ms = o.list.map(({ L }) => { const { ph, ...m } = G.motion(L.id, L) || {}; for (const n of ['wave', 'bead', 'gw', 'sweep']) if (m[n] && !m[n][0]) delete m[n]; return m; }), key = this.ts + '|' + s.toFixed(4) + '|' + JSON.stringify(ms), c = o.cache ??= {};
    if (c.key === key) return c; c.key = key;
    const W = Math.max(2, Math.round(w*s)), H = Math.max(2, Math.round(h*s)), sc = gl.isEnabled(gl.SCISSOR_TEST), v = this.view; if (sc) gl.disable(gl.SCISSOR_TEST);
    gl.activeTexture(gl.TEXTURE3);
    if (c.W !== W || c.H !== H) { c.tex ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null); this.flt(gl.LINEAR); c.W = W; c.H = H; }
    gl.bindTexture(gl.TEXTURE_2D, null); c.view = [r[0], r[1], w, h];
    this.fbo ??= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.tex, 0);
    gl.viewport(0, 0, W, H); gl.uniform4f(u.uView, ...c.view); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    o.list.forEach(({ L }, i) => this.leaf(L, { ...ms[i], rect: r }, 0, G));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.uniform4f(u.uView, ...v); if (sc) gl.enable(gl.SCISSOR_TEST);
    return c;
  }
  // G: {grain, cell, seed, sgn, hide:Set, motion:id=>mo}
  render(G) {
    const gl = this.gl, u = this.u, W = this.cv.width, H = this.cv.height, v = this.view;
    gl.useProgram(this.pr); gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform4f(u.uView, ...v); gl.uniform1f(u.uGam, G.gam ?? 1/2.2); gl.uniform1f(u.uCell, G.cell); gl.uniform1i(u.uSeed, G.seed); gl.uniform4f(u.uGrade, ...(G.grade || [1, 1, 0, 1])); gl.uniform3f(u.uLit, ...(G.lit || [1, 1, 1]));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tLut);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!G.keep) { gl.clearColor(...(G.bg || [0,0,0]), this.alpha ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    const kv = G.bounds || [0, 0, KW, KH], X = (a, b) => a ? [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])] : b;
    for (const o of G.fly ? this.opsFly : this.ops) {
      if (G.pick && !G.pick(o.k === 'leaf' ? o.L.id : o.n.id, o.k === 'leaf' ? o.L.bb : o.n.bb)) continue;
      if (G.strings) { const q = G.strings(o.k === 'leaf' ? o.L.id : o.n.id); gl.uniform1i(u.uStrOn, q ? 1 : 0); if (q) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.uniform4f(u.uStrR, ...q.rect); } }
      const li = G.litOf && G.litOf(o.k === 'leaf' ? o.L.id : o.n.id); if (G.litOf) gl.uniform3f(u.uLit, ...(li || [1, 1, 1])); // độ sáng riêng từng lớp
      if (o.k === 'leaf') { if (G.hide(o.L.id)) continue; const mo = { ...(G.motion(o.L.id, o.L) || {}) }; if (li && o.L.bm === 'EXCLUSION') mo.op = (mo.op ?? 1)*li[0]*li[2]; mo.rect = X(mo.rect || o.L.rect, kv); const mode = o.L.bm === 'EXCLUSION' ? 2 : 1, I = G.inst && G.inst(o.L.id);
        if (I) { const b = o.L.bb, A = mo.A || [1,0,0, 0,1,0]; for (const v of I) if (b[0]+v[0]-220 < kv[2] && b[2]+v[0]+220 > kv[0] && b[1]+v[1]-220 < kv[3] && b[3]+v[1]+220 > kv[1]) this.leaf(o.L, { ...mo, A: [A[0], A[1], A[2]+v[0], A[3], A[4], A[5]+v[1]] }, mode, G); }
        else this.leaf(o.L, mo, mode, G); continue; }
      if (G.hide(o.n.id)) continue;
      const cm = G.motion(o.n.id, o.n) || {}, b = o.n.bb, ex = cm.ex || 0, g = G.bounds && cm.ey !== undefined ? 7 : 0, rc = X([b[0]-ex-g, b[1]-(cm.ey||0), b[2]+ex+g, b[3]+g], kv); // g: đồi phủ quá mép ô vài đơn vị để không hở đường 1px ở chân
      const q = this.comp(o, ex, W/v[2], G);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.uniform4f(u.uFV, ...q.view);
      gl.uniform1i(u.uMode, 3); this.common(cm, rc); this.colour(o.n.s, G); gl.uniformMatrix3fv(u.uA, false, m3([1,0,0,0,1,0])); gl.uniform4f(u.uQ, ...rc); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (!G.hide('logo')) { const mo = G.motion('logo') || {}, s = mo.s ?? 1, w = 1049*s, h = w*(this.logoImg.naturalHeight || 164)/(this.logoImg.naturalWidth || 400), A = [1,0,KW/2-w/2,0,1,1228+(430-h)/2];
      gl.uniform1i(u.uMode, 4); this.common({}, null); gl.uniformMatrix3fv(u.uA, false, m3(A)); gl.uniformMatrix3fv(u.uInv, false, m3(inv(A))); gl.uniform4f(u.uQ, 0, 0, w, h); gl.uniform4f(u.uTR, 0, 0, w, h); gl.uniform3f(u.uBead, 0,1,0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tL); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  }
}

return { Engine, KW, KH, about, mul }; })();
const { makeMotion, GROUPS, G_OF } = (() => {
// Chuyển động: mỗi lớp nhận một hàm tuần hoàn của t (0→1) nên frame cuối khớp frame đầu.
const TAU = Math.PI * 2, S = (t, k = 1, f = 0) => Math.sin(TAU * (k * t + f)), C = (t, k = 1, f = 0) => Math.cos(TAU * (k * t + f));
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const fr = x => x - Math.floor(x);
const bell = (t, c, w) => { let d = Math.abs(fr(t - c + .5) - .5) / w; return d >= 1 ? 0 : Math.pow(.5 + .5 * Math.cos(Math.PI * d), 1.3); };

const GROUPS = { // tên nhóm → id lớp
  bg: ['Nền', ['3267','3268','3269','3270','3284','3316','3317','3318','3319','3322','3325','3329','3345','3349','3362','3366']],
  str: ['Dây mảnh', ['3566','3271']],
  hill: ['Đồi & trứng', ['3744','3809','3333','3777']],
  sun: ['Mặt trời', ['3285']],
  w: ['Chữ W', ['3371']],
  cone: ['Kim cương & nón', ['3419','3422','3426','3429','3438','3441','3445','3448','3451','3476','3479','4356','4359','4363','4366']],
  chain: ['Chuỗi vuông – tròn – cờ', ['3433','3434','3435','3436','3483','3484','3485','3486','3546','3547','3548']],
  ball: ['Hình tròn lớn', ['3394','3395','3401','3402','3407','3408']],
  star: ['Sao', ['3370','4473','3469','3470','3471','3472','4375','3473','3487','4476']],
  fire: ['Pháo hoa', ['3714','3454','3459','3464']],
  stem: ['Dây uốn', ['3353','3356','3413','3415']],
  pill: ['Viên thuốc', ['4371','3393','3488','3491','3492','3493','4373','4378']],
  logo: ['Logo & slogan', ['logo']],
};
const G_OF = {}; for (const [g, [, ids]] of Object.entries(GROUPS)) ids.forEach(i => G_OF[i] = g);

const CONES = [[['3419','3422'], 0], [['3426','3429'], .16], [['3438','3441'], .4], [['3476','3479'], .65], [['4356','4359'], .3], [['4363','4366'], .46]];
const TREE = ['3451','3448','3445'];
const CHAINS = [['3433','3434','3435','3436'], ['3483','3484','3485','3486'], ['3546','3547','3548']];
// Vật rời bay chéo lên mãi: mỗi cụm đi như một khối. [danh sách lớp, số vòng mỗi loop]
const FLY = [[['3419','3422','3426','3429','3433','3434','3435','3436'], 1], [['3438','3441'], 1], [['3476','3479','3483','3484','3485','3486'], 1], [['4356','4359','4363','4366'], 1], [TREE, 1],
  [['3546','3547','3548'], 1], [['3394','3395'], 1], [['3401','3402'], 1], [['3407','3408'], 1],
  ...['3370','3472','4375','3487','4476','4371','3393','3488','3491','3492','3493','4373','4378'].map(i => [[i], 2])];
// Pháo hoa không bay và giữ đúng vị trí artwork để thân luôn bị mép ô / đồi cắt: đừng dời hay thêm đầu sao thứ hai.
const FIRE = { '3464': [-1, '4473', 0], '3714': [-1, '3469', .5], '3459': [1, '3473', .25], '3454': [1, '3470', .75] };
const seed = id => fr(parseInt(id) * .6180339);

function makeMotion(eng, P) {
  const L = eng.leaves, mid = id => { const l = L[id], T = l.T, x = l.w/2, y = l.h/2; return [T[0]*x+T[1]*y+T[2], T[3]*x+T[4]*y+T[5]]; };
  const A0 = -.31416; // trục nghiêng 18° của artwork
  const tip = {}; for (const k in FIRE) tip[FIRE[k][1]] = FIRE[k][2];
  // màu chảy: 'swing' lắc quanh màu gốc, 'cycle' chạy hết dải rồi quay lại (cả hai đều khép vòng)
  const flow = (t, amt, f = 0, dir = 1, n = 1) => P.flow === 'cycle' ? dir * 2 * Math.max(1, Math.round(n)) * t || 1e-6 : amt * (S(t, 1, f) - Math.sin(TAU * f)) || 0;
  const lo = id => L[id].s[0] === 2 && P.flow !== 'cycle' ? .35 : 1; // bảng kem–cam: vật cùng màu với nền, chảy ít để không chìm
  const FG = {}; for (const [all, n] of FLY) { const ids = all.filter(i => L[i]); if (!ids.length) continue; const b = ids.map(i => L[i].bb), x0 = Math.min(...b.map(q => q[0])), y0 = Math.min(...b.map(q => q[1])), x1 = Math.max(...b.map(q => q[2])), y1 = Math.max(...b.map(q => q[3]));
    const g = { n, x: (x0+x1)/2, y: (y0+y1)/2, mx: (x1-x0)/2 + 190, my: (y1-y0)/2 + 190 }; ids.forEach(i => FG[i] = g); }
  // bay theo trục nghiêng 18°, coi artwork như hoa văn lặp vô tận: vật vừa ra mép trên thì bản kế tiếp vào từ mép dưới nên mật độ luôn như gốc.
  // trả về danh sách độ dời của các bản đang nằm trong khung
  const offsets = (t, id, ox = 0, oy = 0) => { const g = P.fly && FG[id]; /* ox, oy: bản thứ hai của cùng một vật */ if (!g) return null; const d = fr(Math.round(P.fly)*g.n*t) * KH, K = .3249, out = [];
    for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) { const dx = K*d - j*K*KH + i*KW + ox, dy = -d + j*KH + oy, x = g.x+dx, y = g.y+dy; if (x > -g.mx && x < KW+g.mx && y > -g.my && y < KH+g.my) out.push([dx, dy]); }
    return out; };
  local.offsets = offsets; local.groups = FG; return local;
  function local(t) { return (id) => {
    const g = G_OF[id], s = seed(id || 1);
    switch (g) {
      case 'bg': return { gw: [.05 * P.bgWave, TAU * t, s, 1], ph: P.bgFlow ? flow(t, .16 * P.bgFlow * lo(id), s) : 0 };
      case 'str': { const k = P.str; const d = 300*k*S(t,2,s); return { A: [1,0, -.309*d, 0,1, .951*d] }; } // dòng kẻ luôn thẳng, chỉ chạy qua lại dọc theo chính nó
      case 'sun': { const k = P.sun; return { A: [1,0,0, 0,1, 95*k*(1-C(t))], ph: 0 }; }
      case 'hill': return { wave: [16*P.hill, 1, TAU*t + s*6, 0, 0], ey: 40*P.hill, ph: P.hillFlow ? flow(t, .14*P.hillFlow, s) : 0 };
      case 'w': return { ph: P.wFlow ? flow(t, .12*P.wFlow, 0) : 0 };
      case 'fire': { const [d, , f] = FIRE[id]; return { bead: [.17*P.fire, 1.6, -d*TAU*(2*t+f)], ph: P.fireFlow ? (-2*Math.round(P.fireFlow)*t || 1e-6) : 0 }; }
      case 'star': { const c = mid(id), k = P.star, f = id in tip ? tip[id] + .12 : s, b = (bell(t, fr(f), .16) + bell(t, fr(f+.5), .16)) * (id in tip ? 1 : .55);
        return { A: about(c[0], c[1], TAU*Math.round(P.starTurn)*t*(s > .5 ? 1 : -1), 1 + .38*k*b) }; }
      case 'ball': { const pr = { '3395': '3394', '3402': '3401', '3408': '3407' }[id] || id, f = seed(pr), k = 46*P.ball*(pr === '3401' ? .55 : 1), dx = k*(S(t,1,f)-Math.sin(TAU*f)), dy = k*(C(t,1,f)-Math.cos(TAU*f));
        return { A: [1,0,dx, 0,1,dy], ph: P.ballFlow ? flow(t, .26*P.ballFlow, f) : 0 }; }
      case 'pill': { const c = mid(id), k = P.pill, u = S(t,1,s)-Math.sin(TAU*s); // trượt dọc trục nghiêng + lắc nhẹ
        return { A: about(c[0], c[1], .16*k*S(t,1,s+.25), 1, 1, Math.sin(A0)*60*k*u, Math.cos(A0)*60*k*u), ph: P.pillFlow ? flow(t, .3*P.pillFlow * lo(id), s) : 0 }; }
      case 'stem': return stem(id, t, P);
      case 'cone': {
        const ti = TREE.indexOf(id); if (ti >= 0) { const c = mid(id), b = mid('3445'), a = S(t, 2, -ti*.0) ; return { A: about(b[0], b[1]+80, .07*P.cone*S(t,1,(2-ti)*-.08), 1, 1, 0, -14*P.cone*(2-ti)*(.5-.5*C(t,2,0))), ang: P.coneSpin ? spin(t, ti*.1) : 0 }; }
        const q = CONES.find(x => x[0].includes(id)), f = q[1], c0 = mid(q[0][0]), c1 = mid(q[0][1]), x = (c0[0]+c1[0])/2, y = (c0[1]+c1[1])/2, dn = id === q[0][0];
        return { A: about(x, y, .08*P.cone*S(t,1,f), 1, 1, 0, 20*P.cone*(S(t,1,f+.2)-Math.sin(TAU*(f+.2)))), ang: P.coneSpin ? spin(t, f) * (dn ? -1 : 1) : 0 }; }
      case 'chain': {
        const ch = CHAINS.find(c => c.includes(id)), i = ch.indexOf(id), n = ch.length, ci = CHAINS.indexOf(ch), top = mid(ch[0]), m = mid(id), k = P.chain, f = ci*.3;
        const sw = .075*k*S(t,1,f), lag = .11*k*S(t,1,f-.1*i-.08);
        const u = ease((fr(t - .12*ci) - .1 - i*.11) / .26), flip = P.chainFlip ? Math.cos(TAU*u) : 1;
        const A = mul(about(top[0]+50, top[1]-160, sw), about(m[0], m[1], lag, Math.abs(flip) < .02 ? .02 : flip, 1, 0, 0, -A0));
        const mo = { A, ph: P.chainFlow ? flow(t, .22*P.chainFlow, f-.1*i) : 0 };
        if (id === '3486' || id === '3548') mo.wave = [11*k, .9, TAU*2*t, 1, 1];
        return mo; }
      case 'logo': return { s: P.logoSize };
    }
    return inner(id, t, P, L);
  }; }
  function spin(t, f) { return .085 * P.coneSpin * (S(t, 1, f) - (P.zero ? Math.sin(TAU * f) : 0)); } // zero: khung đầu trùng bản thiết kế
}
function stem(id, t, P) {
  const k = P.stem, ph = P.stemFlow ? .28*P.stemFlow*(S(t, 1, seed(id)) - (P.zero ? Math.sin(TAU*seed(id)) : 0)) : 0;
  if (id === '3353') return { wave: [58*k, 1.1, TAU*t, 1, 2], rectX: 120, ph };
  if (id === '3356') return { wave: [46*k, 1.2, TAU*t+2, 1, 2], ph };
  return { ex: 60, ph };
}
function inner(id, t, P, L) { // lớp con nằm trong khung (chữ W, đồi, dây xoắn)
  if (id === '3414') return { wave: [24*P.stem, 1.3, -TAU*2*t, 0, 1] };
  if (id === '3416') return { wave: [26*P.stem, 1.4, TAU*2*t, 0, 3] };
  if (id === '3378' || id === '3389') { // nan quạt xoè lần lượt
    const l = L[id], n = l.rays.length, k = P.wFan;
    return { rays: l.rays.map(([a, b], i) => { const d = .055*k*S(t, 1, -i/n*.9), w = (b-a)*.28*k*S(t, 2, -i/n*1.5); return [a+d-w/2, b+d+w/2]; }), sweep: sweep(t, P) };
  }
  if (id === '3377' || id === '3388') return { sweep: sweep(t, P) };
  if (id === '3387') { const k = P.wDoor, l = L[id].T, o = .5-.5*C(t, 1); return { A: [1-.62*k*o, 0, l[2]*.62*k*o, 0, 1, 0] }; } // cánh cửa khép mở
  const egg = { '3339': .1, '3342': .16, '3764': .55, '3767': .6, '3748': .3, '3756': .36, '3781': .75, '3789': .8, '3813': .4, '3821': .45, '3829': .2, '3832': .26 }[id];
  if (egg !== undefined) { const l = L[id], b = l.bb, u = bell(t, egg, .1) + bell(t, fr(egg+.5), .1) * .7, k = P.egg; return { A: about((b[0]+b[2])/2, b[3], .1*k*S(t,1,egg), 1-.1*k*u, 1+.28*k*u) }; }
  return null;
}
function sweep(t, P) { return [.42*P.wSweep*Math.min(1, 6*(.5-.5*C(t, 2))), -2.1 + 4.2*fr(2*t), .28]; }

return { makeMotion, GROUPS, G_OF }; })();
return { Engine, KW, KH, about, mul, makeMotion, GROUPS, G_OF };
})();

// thứ tự trong một ô: nền (0) → mảng hình → đồi, mặt trời, dây → từng vật (1)
const PAIR = { 3395: 3394, 3402: 3401, 3408: 3407, 3422: 3419, 3429: 3426, 3441: 3438, 3479: 3476, 4359: 4356, 4366: 4363 }, BASE = ['3267','3268','3269','3270','3284','3316','3317','3318'];
const LIT_RANK = { h5: .36, m3744: .36 }; for (const [g, [, list]] of Object.entries(HERO_KV.GROUPS)) for (const id of list) { const q = (parseInt(PAIR[id] || id) * .6180339) % 1;
  LIT_RANK[id] = BASE.includes(id) ? 0 : g === 'bg' ? .16 + .16*q : g === 'hill' ? .36 : g === 'sun' ? .42 : g === 'str' ? .46 : g === 'stem' ? .5 : .52 + .48*q; }

/**
 * Hero KV: WebGL2 artwork canvas for `.hero-news` (markup lives in the page, JS only enhances it).
 * Data attributes on `.hero-news`: data-kv-src (default "https://event.mediacdn.vn/wca/2026/warmup/skin/hero-kv/kv.json").
 * Idempotent: safe to call more than once.
 */
const HERO_DONE = "heroIntroDone";
// preloader (js/loader.js): reports what has been loaded; `full` resolves when the first screen starts to open
const loader = window.WCA_LOADER || { step() {}, full: Promise.resolve() };
const INTRO_RUSH = 1.95; // s: up to here the artwork lights up faster, so that the frame does not open on plain black
const introStep = (it, sec) => sec * (it < INTRO_RUSH ? 2.2 : 1);
const heroDone = () => document.dispatchEvent(new CustomEvent(HERO_DONE));

export const heroKv = () => {
  const hero = document.querySelector(".hero-news");
  const cv = hero?.querySelector(".hero-news__canvas");
  if (!cv || hero.dataset.ready === "true") return;
  hero.dataset.ready = "true";

  const { Engine, KW, KH, about, mul, makeMotion, GROUPS, G_OF } = HERO_KV;
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const P = { T: 12, flow: 'swing', fly: 1,
    bgFlow: 1, bgWave: 1, hill: 1, hillFlow: 1, egg: 1, sun: 1, str: 1, wFan: 1, wSweep: 1, wFlow: 1, wDoor: 1, cone: 1, coneSpin: 1, chain: 1, chainFlip: true, chainFlow: 1,
    ball: 1, ballFlow: 1, star: 1, starTurn: 1, fire: 1, fireFlow: 2, stem: 1, stemFlow: 1, pill: 1, pillFlow: 1,
    grain: .75, cell: 1.1, gfps: 12, con: 1, sat: 1, bri: 0, dep: 1, coverLogo: 0, hide: {}, pal: null };

  // ---------- bố cục: 8 ô của artwork (cột + hàng×4) xếp lại theo tỉ lệ khung
  const CW = KW / 4, CH = KH / 2, CENTER = 8; // ô 8 = nền phụ nằm sau chữ W khi xếp 3×3 (dùng lại hình của ô 1)
  const LAYOUTS = {
    wide:   { c: 4, r: 2, g: [0,1,2,3, 4,5,6,7],            w: 1,    frac: .92, logo: .456 }, // logo: bề rộng cụm logo / khung chữ W
    square: { c: 3, r: 3, g: [0,1,2, 4,CENTER,3, 5,6,7],    w: 1.36, frac: .8,  logo: .47 },
    tall:   { c: 2, r: 4, g: [0,1, 4,5, 2,3, 6,7],          w: 1.24, frac: .78, logo: .5 },
  };
  const WB = [1564, 655, 3316, 2270], WC = [KW/2, 1462]; // khung bao và tâm chữ W
  const pickLayout = a => Object.entries(LAYOUTS).map(([k, l]) => [Math.abs(Math.log(a / (l.c*CW / (l.r*CH)))), k]).sort((a, b) => a[0]-b[0])[0][1];
  const target = (w, h) => { const name = pickLayout(w/h), l = LAYOUTS[name], k = Math.max(w / (l.c*CW), h / (l.r*CH));
    const s = Math.min(l.w, l.frac*w / ((WB[2]-WB[0])*k), .9*h / ((WB[3]-WB[1])*k)), pos = Array(9).fill([0, 0]);
    l.g.forEach((p, i) => pos[p] = [i % l.c - l.c/2 + .5, Math.floor(i / l.c) - l.r/2 + .5]);
    return { name, k, s, logo: l.logo, pos }; };

  let E, mot, cur, from, goal, t0 = 0, dpr = 1, cap = 3, t = 0, last = 0, playing = !still.matches, need = true, bakeT = 0, visible = true, rafId = 0, clipTop = 0;
  // ---------- màn mở đầu (giây): đen tuyền → từng ô sáng lần lượt theo vòng kim đồng hồ quanh chữ W → chữ W → logo
  const IN = { soft: .3, start: .3, step: .22, tile: 2.1, w: 2.3, wd: 1.5, w2: .6, logo: 3.1, ld: .9, get end() { return Math.max(this.start + 7*this.step + this.tile, this.w + this.w2 + this.wd) + .05; } };
  let it = still.matches ? IN.end : 0;
  const smooth = x => { x = Math.min(1, Math.max(0, x)); return x*x*(3-2*x); };
  const seg = (a, d) => smooth((it-a)/d);
  const order = pos => { const g = i => Math.atan2(pos[i][1], pos[i][0]), a = [0,1,2,3,4,5,6,7].map(i => [(g(i) - g(0) + Math.PI*2 + .01) % (Math.PI*2), i]).sort((p, q) => p[0]-q[0]), o = Array(9).fill(8); a.forEach((p, n) => o[p[1]] = n); return o; };
  const WL = '3371a', WR = '3371b', LEFT = ['3373','3376','3377','3378'], mix = (a, b, f) => a + (b-a)*f, ease = x => 1 - Math.pow(1-x, 4);

  // ---------- parallax: mỗi lớp một độ sâu; hình gần lệch nhiều và ngược hướng con trỏ, gradient nền lệch nhẹ cùng hướng
  const PAR = { amt: 1, amp: 75, bg: .07, w: 1.15, w2: 3, gap: 0, logo: 1.6 }; // w2: hai cánh chữ W trôi ngược nhau bao nhiêu · gap: khoảng tách cố định giữa hai cánh
  G_OF[WL] = G_OF[WR] = 'w';
  const DEPTH = { str: .25, sun: .2, ball: .5, fire: .6, cone: .75, chain: .75, pill: .9, star: 1 };
  const TIP = ['4473','3469','3473','3470'], rnd = id => (parseInt(id) * .6180339) % 1; // sao đầu pháo hoa đi cùng pháo hoa
  const depth = id => id === '3471' ? 0 : TIP.includes(id.slice(0, 4)) ? DEPTH.fire : id === '3353' || id === '3356' ? .4 : (DEPTH[G_OF[id]] || 0) * (G_OF[id] === 'star' || G_OF[id] === 'pill' ? .8 + .4*rnd(id) : 1);
  const par = { x: 0, y: 0, tx: 0, ty: 0, s: 0, ts: 0, b0: null, free: matchMedia('(hover: none)').matches };
  // parallax khi cuộn, càng xa càng chậm (tỉ lệ so với tốc độ cuộn của trang):
  //   UI trước (hình rời: sao, nón, chuỗi, bóng, viên) ≥ 1× · logo W 0.82× · nền 0.65×
  // LAG = phần chậm lại so với trang; RISE = hình rời gần nhất trôi nhanh hơn trang bao nhiêu.
  const SCROLL = { bgLag: .35, logoLag: .18, rise: .12 };
  // Mobile: parallax chỉ có ở nền và logo W; hình rời giữ nguyên chuyển động riêng và đi cùng nền.
  const phone = matchMedia('(max-width: 767px)');
  const FRONT = new Set(['star', 'cone', 'chain', 'ball', 'pill']);
  const scrollAim = () => { par.ts = still.matches ? 0 : Math.max(0, Math.min(1, pageScrollY() / (hero.offsetHeight || 1))); need = true; };
  onPageScroll(scrollAim);
  const parStep = sec => { if (still.matches || !PAR.amt || !playing) return;
    if (par.free) { par.tx = .55*Math.sin(performance.now()/3400); par.ty = .55*Math.sin(performance.now()/4700 + 1); } // máy cảm ứng chưa có tín hiệu: tự trôi chậm
    const f = 1 - Math.exp(-sec*3.2); par.x += (par.tx-par.x)*f; par.y += (par.ty-par.y)*f; };
  const clamp1 = v => Math.max(-1, Math.min(1, v)), aim = (x, y) => { par.free = false; par.tx = clamp1(x); par.ty = clamp1(y); };
  addEventListener('pointermove', e => aim(e.clientX/innerWidth*2 - 1, e.clientY/innerHeight*2 - 1), { passive: true });
  document.addEventListener('pointerleave', () => { par.tx = par.ty = 0; });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType !== 'mouse') par.free = !par.b0; });
  addEventListener('deviceorientation', e => { if (e.gamma == null || e.beta == null) return; // nghiêng máy: tư thế cầm quen dần thành mốc giữa
    const b = par.b0 ??= [e.gamma, e.beta]; b[0] += (e.gamma-b[0])*.004; b[1] += (e.beta-b[1])*.004; const land = innerWidth > innerHeight; aim((land ? e.beta-b[1] : e.gamma-b[0])/18, (land ? -(e.gamma-b[0]) : e.beta-b[1])/18); });
  const withPar = (M, S) => { const X = par.x*PAR.amt, Y = par.y*PAR.amt; // S: quãng trôi khi cuộn, đơn vị artwork
    if (Math.abs(X) + Math.abs(Y) + Math.abs(S) < 1e-4) return M;
    return id => { const m = M(id), d = depth(id); if (G_OF[id] === 'bg') { const k = PAR.bg*(.5 + rnd(id)); return { ...m, gp: [X*k, Y*k] }; } if (!d) return m;
      const A = [...(m && m.A || [1,0,0, 0,1,0])]; A[2] -= X*PAR.amp*d; if (G_OF[id] !== 'stem') A[5] -= Y*PAR.amp*d; if (FRONT.has(G_OF[id]) && !TIP.includes(id.slice(0, 4))) A[5] -= S*(SCROLL.bgLag + SCROLL.rise*d); return { ...m, A }; }; };

  // chữ W vốn là hai cánh quạt giống nhau ghép lại: tách thành hai lớp để sáng và trôi riêng
  const splitW = eng => { for (const k of ['ops', 'opsFly']) eng[k] = eng[k].flatMap(o => o.k !== 'comp' || o.n.id !== '3371' ? [o] : [[WL, 1], [WR, 0]].map(([id, l]) => ({ ...o, n: { ...o.n, id }, list: o.list.filter(q => LEFT.includes(q.L.id) == l) }))); };
  const layout = (now = performance.now(), first, keepTs) => {
    const w = hero.clientWidth, h = hero.clientHeight, g = target(w, h);
    // tối đa ~5,2 triệu điểm ảnh để máy yếu không bị nóng
    dpr = Math.min(devicePixelRatio || 1, cap, Math.sqrt(5.2e6 / (w*h)));
    const W = Math.round(w*dpr), H = Math.round(h*dpr), ts = g.k*dpr*Math.max(1, g.s)*1.05;
    if (goal && goal.name !== g.name && playing) { from = cur; t0 = now; } else if (!goal || goal.name !== g.name) from = null;
    goal = g; clearTimeout(bakeT);
    if (first) E.resize(W, H, [0, 0, KW, KH], ts);
    else { E.resize(W, H, [0, 0, KW, KH], E.ts); if (!keepTs) bakeT = setTimeout(() => { E.resize(W, H, [0, 0, KW, KH], ts); need = true; }, 180); }
    need = true;
  };
  const draw = now => {
    const W = cv.width, H = cv.height; let f = 1;
    if (from) { f = Math.min(1, (now-t0) / 900); if (f >= 1) from = null; }
    if (from) { const e = ease(f); cur = { name: goal.name, k: mix(from.k, goal.k, e), s: mix(from.s, goal.s, e), logo: mix(from.logo, goal.logo, e), pos: goal.pos.map((q, i) => [mix(from.pos[i][0], q[0], e), mix(from.pos[i][1], q[1], e)]) }; } else cur = goal;
    const lag = Math.min(par.s*SCROLL.bgLag, par.ts)*H; // nền tụt lại phía sau; không vượt quãng đã cuộn nên mép trên không hở
    // vài trình duyệt trong app cho thấy cả vùng phía trên nav: cắt bỏ dải trống ở đỉnh canvas để lộ nền trắng thay vì đen
    const gap = Math.ceil(lag/dpr); if (gap !== clipTop) { clipTop = gap; cv.style.clipPath = gap ? `inset(${gap}px 0 0)` : ''; }
    const k = cur.k*dpr, tiles = [], ord = order(goal.pos), lin = x => Math.min(1, Math.max(0, x)), on = it < IN.end,
      pack = p => p < 1 ? [p, Math.min(1, p*5), 1] : null, // [sáng lúc mở trang, gradient tối, độ sáng chung]
      litW = n => pack(on ? seg(IN.w + n*IN.w2, IN.wd) : 1), // n: 0 cánh trái sáng trước, 1 cánh phải sáng sau
      tileLit = i => { const a = on ? lin((it-IN.start-ord[i]*IN.step)/IN.tile) : 1; if (a >= 1) return null;
        return id => pack(smooth((a - (1-IN.soft)*(LIT_RANK[id] ?? .5))/IN.soft)); };
    for (const i of [8,0,1,2,3,4,5,6,7]) {
      if (i === CENTER && !from && cur.name !== 'square') continue;
      const p = i === CENTER ? 1 : i, wx = p%4*CW, wy = (p>>2)*CH, X = W/2 + (cur.pos[i][0]-.5)*CW*k, Y = H/2 + (cur.pos[i][1]-.5)*CH*k + lag;
      const x0 = Math.max(0, Math.round(X)), x1 = Math.min(W, Math.round(X+CW*k)); let y0 = Math.max(0, Math.round(Y)), y1 = Math.min(H, Math.round(Y+CH*k)); if (x1 <= x0 || y1 <= y0) continue;
      const view = [wx - X/k, wy - Y/k, W/k, H/k];
      tiles.push({ view, panel: p, box: [x0, y0, x1-x0, y1-y0], world: [view[0]+x0/k, view[1]+y0/k, view[0]+x1/k, view[1]+y1/k], lit: tileLit(i) });
    }
    const ks = k*cur.s, px = -par.x*PAR.amt*PAR.amp, py = -par.y*PAR.amt*PAR.amp, lift = -par.s*SCROLL.logoLag*H/ks, wx = px*PAR.w*k/ks, wy = py*PAR.w*k/ks;
    E.renderTiles({ grade: [P.con, P.sat, P.bri, P.dep], grain: P.grain, cell: cv.clientWidth < 700 ? 1 : Math.max(1, P.cell*dpr*.65), seed: P.gfps ? Math.floor(t*Math.round(P.T*P.gfps) + 1e-6) : 0, sgn: -1, bg: [0, 0, 0], hide: id => P.hide[G_OF[id]], still: id => G_OF[id] === 'bg', motion: withPar(mot(t), phone.matches ? 0 : par.s*H/k), fly: P.fly > 0, inst: id => mot.offsets(t, id) },
      tiles, [[WL, 0, -.6], [WR, 1, 1]].map(([id, n, d]) => ({ ids: new Set([id]), lit: litW(n), view: [WC[0] - W/2/ks - wx - px*PAR.w2*d - (n - .5)*PAR.gap, WC[1] - H/2/ks - wy - py*PAR.w2*d + lift, W/ks, H/ks] })));
  };
  // đo tốc độ thật, chậm thì hạ độ nét một nấc rồi đo lại: có nhanh lên thì giữ, không thì trả lại độ nét và thôi hẳn
  let n = 0, sum = 0, old = null, locked = false;
  const pace = ms => { if (from || it < IN.end || ms > 250 || locked) return; n++; sum += ms; if (n < 60) return; const avg = sum/n, low = Math.min(devicePixelRatio || 1, 1.5); n = sum = 0;
    if (old && avg > old[0]*.85) { cap = old[1]; locked = true; layout(undefined, false, true); return; }
    old = null; if (avg > 21 && dpr > low + .01) { old = [avg, dpr]; cap = Math.max(low, dpr*.7); layout(undefined, false, true); } };
  const frame = now => {
    rafId = requestAnimationFrame(frame); const ms = now - last; last = now;
    if (playing) { t = (t + Math.min(100, ms)/1000/P.T) % 1; pace(ms); }
    parStep(Math.min(60, ms)/1000);
    { const ds = par.ts - par.s; if (Math.abs(ds) > 1e-3) { par.s += ds*(1 - Math.exp(-Math.min(60, ms)/1000*14)); need = true; } }
    if (it < IN.end) { it += introStep(it, Math.min(34, ms)/1000); need = true; if (it >= IN.end) heroDone(); } // máy khựng thì chậm lại chứ không nhảy cóc
    if (playing || from || need) { need = false; draw(now); }
  };
  // hero ra khỏi viewport (hoặc tab bị ẩn) → huỷ vòng rAF; quay lại thì chạy tiếp từ đúng nhịp cũ
  const sync = () => {
    if (visible && !document.hidden) { if (!rafId) { need = true; rafId = requestAnimationFrame(x => { last = x; frame(x); }); } }
    else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  };
  const setPlay = v => { playing = v; n = sum = 0; need = true; };

  (async () => {
    try {
      const res = await fetch(hero.dataset.kvSrc || "https://event.mediacdn.vn/wca/2026/warmup/skin/hero-kv/kv.json");
      if (!res.ok) throw Error(`hero-kv: ${res.status}`);
      const { data, params = {} } = await res.json(), { web = {}, ...tuned } = params; loader.step('data');
      Object.assign(P, tuned);
      for (const [o, k] of [[IN, 'in'], [PAR, 'par']]) for (const key in web[k] || {}) if (key in o && key !== 'end') o[key] = web[k][key]; // thông số đã chốt từ bảng chỉnh
      if (P.pal) data.R = P.pal;
      // logo texture is unused (hidden), so a blank canvas stands in for the logo image
      const program = await Engine.prepare(cv); await nextFrame();
      E = new Engine(cv, data, document.createElement("canvas"), false, { program }); await nextFrame();
      splitW(E); GROUPS.bg[1].forEach(i => E.leaves[i].bleed = 2.5);
      for (const o of E.ops) if (o.k === 'comp' && (o.n.id === WL || o.n.id === WR)) o.list.forEach(q => q.L.bleed = 2); // vá khe hở giữa các mảnh chữ W
      for (const o of E.ops) if (o.k === 'comp' && G_OF[o.n.id] === 'hill') o.list.forEach(q => { if (q.L.bb[3] > o.n.bb[3] - 8) q.L.bleed = 4; }); // chân đồi phủ kín mép ô
      mot = makeMotion(E, P);
      { const w = hero.clientWidth, h = hero.clientHeight, g = target(w, h); await E.warm(g.k*Math.min(devicePixelRatio || 1, cap, Math.sqrt(5.2e6 / (w*h)))*Math.max(1, g.s)*1.05); }
      layout(0, true); draw(0); setPlay(playing); hero.classList.add('is-on'); if (it >= IN.end) heroDone();
      await new Promise(x => setTimeout(x, 120)); loader.step('art'); await loader.full; // khung đầu tiên đen tuyền, khớp với vạch đen của preloader
      it = Math.max(it, .3); sync();
      new ResizeObserver(() => layout()).observe(hero);
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(hero);
      document.addEventListener("visibilitychange", sync);
      still.onchange = () => setPlay(!still.matches);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); hero.classList.remove('is-on'); hero.classList.add('is-nogl'); });
    } catch (e) { console.error(e); hero.classList.add('is-nogl'); loader.step('data'); loader.step('art'); await loader.full; setTimeout(heroDone, 1900); }
  })();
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


// ── Scroll effects: reveal elements as they enter the viewport + parallax on large images ──
const REVEAL_SELECTORS = [
  ".article-list--nominee .article-item",
  ".timeline__head",
  ".timeline-item",
  ".recap__inner",
  ".news__title",
  ".article-list--news .article-item"
];

// `amount` = fallback max shift (fraction of the frame height); the live value is read from the element's
// CSS custom property `--parallax` (per breakpoint) and must stay inside the over-scan defined in CSS
const PARALLAX_TARGETS = [
  { selector: ".timeline-item__img", amount: 0.16 },
  { selector: ".recap", amount: 0.16 }
];

// About belongs to the opening sequence (pageIntro), so it is registered only after the nav has appeared.
// Mobile: title → label → "scroll" hint → text + button. Desktop: head, then title.
const ABOUT_REVEAL = {
  mobile: [".about__title", ".about__label", ".about__scroll", ".about__content"],
  desktop: [".about__head", ".about__title"]
};
const ABOUT_STAGGER = { mobile: 0.3, desktop: 0.08 };

let revealObserver = null;
let isParallaxBound = false;
let parallaxFrame = 0;
const parallaxItems = new Map(); // el -> { amount (fallback), live (read from CSS) }

const finishReveal = (el) => {
  el.removeAttribute("data-reveal");
  el.classList.remove("is-in");
  el.style.removeProperty("--rd");
  el.dataset.revealDone = "1";
};

const showReveal = (el) => {
  revealObserver.unobserve(el);
  el.classList.add("is-in");
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    finishReveal(el);
  };
  el.addEventListener("transitionend", (e) => e.target === el && e.propertyName === "transform" && end());
  setTimeout(end, 2600); // fallback if transitionend never fires
};

const ensureRevealObserver = () => {
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => entries.forEach((en) => en.isIntersecting && showReveal(en.target)),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
    );
  }
};

const revealAbout = () => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  ensureRevealObserver();
  const mode = matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop";
  const els = ABOUT_REVEAL[mode].map((s) => document.querySelector(s)).filter(Boolean);
  els.forEach((el, i) => {
    el.style.setProperty("--rd", `${i * ABOUT_STAGGER[mode]}s`);
    el.setAttribute("data-reveal", "");
    revealObserver.observe(el);
  });
  // the stagger is only for the opening; what is reached later by scrolling shows at once
  setTimeout(() => els.forEach((el) => !el.classList.contains("is-in") && el.style.setProperty("--rd", "0s")), 1500);
};

const registerReveal = () => {
  ensureRevealObserver();

  for (const selector of REVEAL_SELECTORS) {
    document.querySelectorAll(selector).forEach((el) => {
      if (el.hasAttribute("data-reveal") || el.dataset.revealDone) return;
      const index = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
      el.style.setProperty("--rd", `${(index % 4) * 0.08}s`); // stagger siblings in a row
      el.setAttribute("data-reveal", "");
      revealObserver.observe(el);
    });
  }
};

// Nomination banner, the further back the slower: loose shapes (drawn faster in nominationCover) → copy 0.9× → artwork 0.8×.
// Values are the share of the scroll distance each layer falls behind the page.
const COVER_LAG = { copy: 0.1, artwork: 0.2 };
const COVER_OVERSCAN = 0.06; // the canvas is scaled 1.12 in _home.scss → 6% spare on each edge

const updateCoverParallax = (vh) => {
  const banner = document.querySelector(".nomination__cover");
  if (!banner) return;
  const r = banner.getBoundingClientRect();
  if (r.bottom < -100 || r.top > vh + 100) return;
  const dist = vh / 2 - (r.top + r.height / 2); // > 0: banner is above the viewport centre
  const spare = r.height * COVER_OVERSCAN;
  // never slide further than the spare artwork + the part of the banner that is off screen
  const down = spare + Math.max(0, -r.top);
  const up = spare + Math.max(0, r.bottom - vh);
  const artwork = Math.max(-up, Math.min(down, dist * COVER_LAG.artwork));
  banner.style.setProperty("--art-y", `${artwork.toFixed(1)}px`);
  banner.style.setProperty("--copy-y", `${(dist * COVER_LAG.copy).toFixed(1)}px`);
};

const updateParallax = () => {
  parallaxFrame = 0;
  const vh = window.innerHeight;
  updateCoverParallax(vh);
  parallaxItems.forEach(({ live }, el) => {
    const box = el.matches("img, canvas") ? el.parentElement : el;
    const r = box.getBoundingClientRect();
    if (r.bottom < -100 || r.top > vh + 100) return;
    // -1 (frame centre at the viewport bottom edge) … +1 (at the top edge)
    const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2)));
    el.style.setProperty("--py", `${(-p * r.height * live).toFixed(1)}px`);
  });
};

// per-breakpoint amplitude lives in CSS (--parallax) next to the over-scan it depends on
const readParallaxAmounts = () => {
  parallaxItems.forEach((item, el) => {
    const v = parseFloat(getComputedStyle(el).getPropertyValue("--parallax"));
    item.live = Number.isFinite(v) ? v : item.amount;
  });
};

const scheduleParallax = () => {
  if (!parallaxFrame) parallaxFrame = requestAnimationFrame(updateParallax);
};

const registerParallax = () => {
  for (const { selector, amount } of PARALLAX_TARGETS) {
    document.querySelectorAll(selector).forEach((el) => {
      if (!parallaxItems.has(el)) parallaxItems.set(el, { amount, live: amount });
    });
  }
  readParallaxAmounts();

  if (!isParallaxBound) {
    isParallaxBound = true;
    onPageScroll(scheduleParallax);
    window.addEventListener("resize", () => {
      readParallaxAmounts();
      scheduleParallax();
    });
  }
  scheduleParallax();
};

/**
 * Idempotent: initApp runs once on load and again after the HTML modules are injected,
 * so each call only picks up elements that were not registered yet.
 */
export const scrollEffects = () => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  registerReveal();
  registerParallax();
};

// ── Opening sequence ──
// Preloader full (js/loader.js) → the hero frame opens from its line (.is-hero-open in _home.scss); half-way through,
// nav and about follow. Scrolling stays locked until the hero animation has finished. Same on desktop and mobile.
// html.is-intro (set inline in home.html and about.html) hides everything; heroKv / aboutKv fires HERO_DONE.
const NAV_SLIDE = 700; // ms, a little under the .site-header transition so about follows without a gap
const HERO_HALF_OPEN = 550; // ms into the 1.1s heroOpen keyframes: the frame is at 50% height
const INTRO_LIMIT = 5500; // ms after the opening has started: scrollable by then, whatever happens

const lockScroll = () => {
  const block = (e) => e.cancelable && e.preventDefault();
  const root = document.documentElement;
  root.classList.add("is-scroll-locked");
  // iOS keeps rubber-banding with overflow:hidden alone
  document.addEventListener("touchmove", block, { passive: false });
  return () => {
    root.classList.remove("is-scroll-locked");
    document.removeEventListener("touchmove", block);
  };
};

export const pageIntro = () => {
  const root = document.documentElement;
  if (root.dataset.intro) return;
  root.dataset.intro = "wait";
  if (!root.classList.contains("is-intro")) return;

  const unlock = lockScroll();
  const open = () => {
    root.classList.add("is-hero-open");
    setTimeout(() => root.classList.add("is-nav-in"), HERO_HALF_OPEN);
    setTimeout(unlock, INTRO_LIMIT);
    setTimeout(() => {
      revealAbout();
      root.classList.remove("is-intro");
      setTimeout(() => root.classList.remove("is-nav-in"), 1000);
    }, HERO_HALF_OPEN + NAV_SLIDE);
  };

  document.addEventListener(HERO_DONE, unlock, { once: true });
  loader.full.then(open);
};

// ── Arriving from another page at a section (home.html#de-cu) ──
// The inline script in home.html removes the hash (a reload starts at the top), keeps the id in WCA_LAND and skips the
// opening sequence. The position is corrected while the page above still grows, until the visitor scrolls.
export const landOnSection = () => {
  const target = window.WCA_LAND && document.getElementById(window.WCA_LAND);
  if (!target) return;
  window.WCA_LAND = "";

  try {
    const category = sessionStorage.getItem(CATEGORY_KEY);
    sessionStorage.removeItem(CATEGORY_KEY);
    // after nominationFilter has set its default tab (next frame)
    if (category) requestAnimationFrame(() => requestAnimationFrame(() => pickCategory(category)));
  } catch {}

  const frame = document.documentElement.classList.contains("is-frame-scroll") && document.querySelector(".home-layout");
  const land = () => scrollToTop(sectionTop(target), "instant");
  land();
  const watch = new ResizeObserver(land);
  watch.observe(document.body);
  if (frame) [...frame.children].forEach((el) => watch.observe(el));
  const stop = () => watch.disconnect();
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) => addEventListener(type, stop, { once: true, passive: true }));
  setTimeout(stop, 4000);
};

// ── Card arrow: flies out and back in when the pointer enters / leaves the CTA button itself ──
let isCardArrowBound = false;

export const cardArrow = () => {
  if (isCardArrowBound) return;
  isCardArrowBound = true;

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const fly = (cta) => {
    const arrow = cta.querySelector("img");
    if (!arrow) return;
    arrow.classList.remove("fly");
    void arrow.offsetWidth;
    arrow.classList.add("fly");
  };

  const handler = (e) => {
    if (e.pointerType === "touch") return;
    const cta = e.target.closest(".article-card__cta");
    if (!cta || cta.contains(e.relatedTarget)) return;
    fly(cta);
  };

  document.addEventListener("pointerover", handler);
  document.addEventListener("pointerout", handler);
};
