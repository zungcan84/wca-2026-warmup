/**
 * hero.js — Home: hero of the voting stage (Figma 907:8018, ranking folded 907:10793).
 *
 * The hero stays pinned under the nav while the page scrolls through the nominees (--step of scrolling each).
 * `at` = position in the list (0 = first nominee), follows the scroll softly. A card sits at slot = its index − at:
 * Phones ("narrow") have no scroll track: while the hero stands at the top, every swipe moves on by exactly one nominee,
 * and the page only scrolls on after the last one.
 * Zone 1 (ranking, js/home/rank-panel.js) has a scroll of its own that leaves the other two zones alone. It opens at the category
 * that the page shows, and a click on a category in it leads the page there.
 * Section 2 (js/home/grid.js) shows the same nominees as a grid; zone 1 stays next to both. "Kiểu trình bày" puts the grid in the
 * place of the hero (.is-grid-view) and back, while the photos fly from their old places to the new ones.
 *   slot 0 = zone 2 (active) · 1…4 = the staircase in zone 3 · 5 = waiting off the right edge · −1 = gone to the left, under zone 1
 */
import { heroDone, loader } from "../shared/intro-state.js";
import { GO_CATEGORY, LEAVE_HERO, sectionTop } from "../shared/menu.js";
import { scrollGoal, scrollToTop } from "../shared/smooth.js";
import { nextFrame, onPageScroll, pageScrollY } from "../shared/util.js";
import { cardPainter } from "./hero-cards.js";
import { LIST_PAGE, nomineeGrid, slug } from "./grid.js";
import { cardHover, lean, stepHover } from "./hero-hover.js";
import { lineSlider, splitLines } from "./hero-text.js";
import { CATEGORIES, nomineesOf } from "./nominees.js";
import { pageRun } from "./page-run.js";
import { isNarrow, rankPanel } from "./rank-panel.js";

const FOLLOW = 6.5; // how quickly the cards catch up with the scroll (1/s)
const TOP_SPEED = 16; // cards per second at most, for jumps across the list
const BEND = { amount: 0.13, spring: 130, damping: 13 }; // softness: bend per card/s, and the spring that lets it settle
const DRAG = { side: 0.2, corner: 0.17 }; // how far (in slots) the right side / the top and bottom corners trail behind
const RUN_IN = 4.6; // slots the cards travel when a list opens
const SNAP_AFTER = 160; // ms without scrolling

// Figma, 960 × 943 zone: width, centre x, centre y measured from the bottom. The last two wait outside the frame.
const STAIRS = [
  [480, 240, 116.5],
  [360, 487, 259.65],
  [260, 682, 402.8],
  [200, 860, 576.2],
  [150, 1045, 730],
  [110, 1190, 850]
];
// Phones: shares of the screen width, x from the right edge of the active photo
const STAIRS_MOBILE = [
  [0.3, 0, 0.1875],
  [0.22, 0.14, 0.4],
  [0.155, 0.205, 0.609],
  [0.11, 0.25, 0.732],
  [0.08, 0.4, 0.83],
  [0.06, 0.52, 0.89]
];

const two = (n) => String(n).padStart(2, "0");
const make = (tag, className, props = {}) => Object.assign(document.createElement(tag), { className, ...props });

export const heroVote = () => {
  const hero = document.querySelector(".hero-vote");
  if (!hero || hero.dataset.ready) return;
  hero.dataset.ready = "true";

  const $ = (name) => hero.querySelector(`.hero-vote__${name}`);
  const stage = $("stage");
  const trackEl = $("track");
  const grid = nomineeGrid($("grid"), CATEGORIES, nomineesOf);
  const photo = $("photo");
  const cardList = $("cards");
  const text = $("text");
  const title = $("title");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = isNarrow();

  let items = []; // zones 2 and 3
  let stageCategory = "";
  let cards = []; // { el, img, hover }
  let active = -1;
  let painter = null;

  // ── geometry ──
  let slots = [];
  let tangents = [];
  let stageH = 0;
  const KEYS = ["x", "y", "w", "h"];

  const measure = () => {
    const s = stage.getBoundingClientRect();
    const p = photo.getBoundingClientRect();
    const box = { x: p.left - s.left, y: p.top - s.top, w: p.width, h: p.height };
    // desktop: zone 3 never moves, so its edge is where the photo ends, also while zone 1 folds
    const right = narrow.matches ? box.x + box.w : $("info").getBoundingClientRect().left - s.left;
    box.w = right - box.x;
    if (narrow.matches) {
      // the first card always ends where the progress bar ends, the others at the edge of the screen; when the photo gets
      // lower on short screens, they move closer together
      const k = (hero.querySelector(".hero-vote__bar").getBoundingClientRect().right - s.left - right) / (0.3 * s.width);
      slots = STAIRS_MOBILE.map(([w, x, cy], i) => {
        const size = w * k * s.width;
        const height = size * 1.25;
        const up = (cy - w * 0.625) / (0.8 - w * 1.25); // 0 = at the bottom of the photo, 1 = at its top
        return { x: right + (i ? (x + w) * s.width - size : 0), y: box.y + (box.h - height) * (1 - up), w: size, h: height };
      });
    } else {
      // scaled with the frame; what is left of the width is shared out, so the first card keeps to the left edge and the fourth to the right
      const zone = s.width - right;
      const k = Math.min(s.height / 943, (zone / 960) * 1.2);
      slots = STAIRS.map(([w, cx, cy], i) => ({
        x: Math.max(right + (cx - w / 2) * k + ((zone - 960 * k) * i) / 3, i > 3 ? s.width + 4 : 0), // the waiting ones stay outside
        y: s.height - cy * k - w * 0.625 * k,
        w: w * k,
        h: w * 1.25 * k
      }));
    }
    slots.unshift(box);
    tangents = slots.map((slot, i) => {
      const next = slots[i + 1] || slot;
      const before = slots[i - 1] || slot;
      return Object.fromEntries(KEYS.map((key) => [key, i ? (next[key] - before[key]) / 2 : 0]));
    });
    tangents[0].x = tangents[1].x; // no kink where a card passes the active place
    if (s.width !== measure.w || s.height !== measure.h) painter?.resize((measure.w = s.width), (measure.h = s.height));
    stageH = s.height;
  };

  // box at a (fractional) slot: a smooth curve through all places
  const boxAt = (d) => {
    if (d < 0) {
      const next = boxAt(d + 1); // pushed out by the card that takes over
      return { x: next.x - slots[0].w, y: slots[0].y, w: slots[0].w, h: slots[0].h };
    }
    const i = Math.min(slots.length - 2, Math.floor(d));
    const t = Math.min(1, d - i);
    const t2 = t * t;
    const t3 = t2 * t;
    const box = {};
    for (const key of KEYS) {
      box[key] =
        slots[i][key] * (2 * t3 - 3 * t2 + 1) + tangents[i][key] * (t3 - 2 * t2 + t) + slots[i + 1][key] * (3 * t2 - 2 * t3) + tangents[i + 1][key] * (t3 - t2);
    }
    return box;
  };

  // ── motion ──
  let at = 0;
  let goal = 0;
  let runIn = 0;
  let nearly = null; // called when the cards of a new list are about to reach their places …
  let arrived = null; // … and once they stand there
  let bend = 0;
  let bendSpeed = 0;
  let raf = 0;
  let last = 0;
  let visible = true;
  let moving = 0; // until then the layout itself is in transition (zone 1 folding)
  let frozen = false; // on the way to a section below: the cards stay as they are
  let touching = false;
  let hovered = null; // card under the mouse
  let gridView = false; // the grid stands in for the hero
  let flying = false; // the photos are on their way between the two views

  const draw = () => {
    if (flying) return;
    const n = items.length;
    const q = at - runIn;
    const seen = new Set();
    painter?.clear();
    for (let k = Math.floor(q) + 6; k >= Math.floor(q); k--) {
      if (k < 0 || k >= n) continue; // after the last nominee zone 3 is empty
      const d = k - q;
      if (d <= -1 || d > 5) continue;
      const card = cards[k];
      const box = boxAt(d);
      seen.add(k);
      if (painter) {
        const { hover } = card;
        const move = hover.x || hover.y ? lean(hover, box) : (point) => point;
        painter.card(items[k].photo, box.w / box.h, (u, v) => {
          const b = bend ? boxAt(Math.max(-0.999, Math.min(slots.length - 1, d + bend * ((u - 0.5) * DRAG.side + ((2 * v - 1) ** 2 - 0.4) * DRAG.corner)))) : box;
          return move([b.x + b.w * u, b.y + b.h * v]);
        });
      }
      const { style } = card.el;
      style.transform = `translate3d(${box.x.toFixed(2)}px, ${box.y.toFixed(2)}px, 0)`;
      style.width = `${box.w.toFixed(2)}px`;
      style.height = `${box.h.toFixed(2)}px`;
      style.zIndex = 10 - Math.ceil(d);
    }
    cards.forEach((card, i) => {
      if (card.el.hidden === seen.has(i)) card.el.hidden = !seen.has(i);
    });
    hero.style.setProperty("--done", ((Math.min(Math.max(at, 0), n - 1) + 1) / n).toFixed(4));
    show(Math.min(n - 1, Math.max(0, Math.round(at))));
  };

  const frame = (now) => {
    const sec = Math.min(0.05, (now - last) / 1000) || 0.016;
    last = now;
    const from = at - runIn;
    if (still) at = goal;
    else {
      const most = TOP_SPEED * sec;
      at += Math.max(-most, Math.min(most, (goal - at) * (1 - Math.exp(-FOLLOW * sec))));
      runIn *= Math.exp(-3.4 * sec);
      if (Math.abs(goal - at) < 0.0005) at = goal;
      if (runIn < 0.0005) runIn = 0;
      const speed = (at - runIn - from) / sec;
      const pull = Math.max(-1.1, Math.min(1.1, speed * BEND.amount));
      // small steps keep the spring stable on slow machines
      for (let i = 0; i < 4; i++) {
        bendSpeed += ((pull - bend) * BEND.spring - bendSpeed * BEND.damping) * (sec / 4);
        bend += bendSpeed * (sec / 4);
      }
      if (!speed && Math.abs(bend) < 0.002 && Math.abs(bendSpeed) < 0.02) bend = bendSpeed = 0;
    }
    if (now < moving) measure();
    // no hover while the cards travel
    const calm = Math.abs(goal - at) < 0.02 && runIn < 0.02;
    let hovering = false;
    if (painter) cards.forEach((card) => (hovering = stepHover(card.hover, calm && card === hovered, sec) || hovering));
    draw();
    if (nearly && runIn < 0.25) nearly = nearly();
    if (arrived && runIn < 0.02) arrived = arrived();
    const busy = at !== goal || runIn || bend || now < moving || hovering;
    raf = busy && visible && !document.hidden ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => {
    if (raf || !visible || flying || !items.length) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  // ── scroll ⇄ position ──
  // where the hero starts to be pinned, and the scroll distance per nominee
  const track = () => ({ start: sectionTop(hero), step: (trackEl.offsetHeight - stageH) / Math.max(1, items.length - 1) });
  const goTo = (i, instant) => {
    const { start, step } = track();
    // the stage is pinned, so the page may jump: the cards glide after it
    scrollToTop(narrow.matches ? start : start + i * step, "instant");
    goal = settled = i;
    if (instant) at = i;
    wake();
  };

  // Once the scrolling rests between two nominees, move on in the direction of the scroll: one notch of a wheel = one card
  // While the stage is pinned the cards have their own motion: they look at where the wheel leads, not at the smoothed page behind it.
  const heading = (start, step) => {
    const now = pageScrollY();
    return now < start || now > start + (items.length - 1) * step ? now : scrollGoal();
  };
  let snapTimer = 0;
  let snapPlace = 0;
  let settled = 0;
  const snap = () => {
    if (narrow.matches || touching || frozen || flying || gridView || document.documentElement.classList.contains("is-scroll-locked")) return;
    const { start, step } = track();
    const pos = (heading(start, step) - start) / step;
    if (pos <= 0 || pos >= items.length - 1 || Math.abs(pos - Math.round(pos)) * step < 1) {
      settled = Math.max(0, Math.min(items.length - 1, Math.round(pos)));
      return;
    }
    const way = pos - settled;
    goTo(Math.abs(way) < 0.1 ? settled : way > 0 ? Math.ceil(pos - 0.1) : Math.floor(pos + 0.1));
  };
  const onScroll = (e) => {
    if (e && e.target !== document && !e.target.classList?.contains("home-layout")) return; // the ranking scrolls too
    if (frozen || flying || gridView || narrow.matches) return;
    const { start, step } = track();
    const place = heading(start, step);
    goal = Math.max(0, Math.min(items.length - 1, (place - start) / step));
    if (!e || Math.abs(place - snapPlace) > 0.5) {
      snapPlace = place;
      clearTimeout(snapTimer);
      snapTimer = setTimeout(snap, SNAP_AFTER);
    }
    wake();
  };
  onPageScroll(onScroll);

  // Links to a section below: skip the rest of the nominees instead of running through all of them
  const leave = () => {
    if (gridView || narrow.matches) return;
    const { start, step } = track();
    const end = start + (items.length - 1) * step;
    if (pageScrollY() >= end) return;
    frozen = true;
    clearTimeout(snapTimer);
    scrollToTop(end, "instant");
    setTimeout(() => {
      // the visitor may have stopped the scrolling half-way
      if (!frozen || !visible) return;
      frozen = false;
      onScroll();
    }, 2500);
  };
  document.addEventListener(LEAVE_HERO, leave);
  hero.addEventListener("click", (e) => {
    const link = e.target.closest("a[data-leave]");
    const target = link && document.querySelector(link.getAttribute("href"));
    if (!target) return;
    e.preventDefault();
    leave();
    scrollToTop(sectionTop(target), still ? "instant" : "smooth");
  });

  // ── zone 3: texts ──
  const slider = lineSlider(text, $("votes"), () => {
    const { name, lines, desc, votes, link } = items[active];
    $("detail").href = link;
    title.textContent = name;
    title.classList.add("is-one-line");
    const fits = title.scrollWidth <= title.clientWidth + 1;
    title.classList.toggle("is-one-line", fits);
    // break after the role; if that takes more than two lines, wrap the whole name when it then fits in two
    if (splitLines(title, fits ? [name] : lines) > 2 && splitLines(title, [name]) > 2) splitLines(title, lines);
    splitLines($("desc"), [desc]);
    $("votes").textContent = votes.toLocaleString("vi-VN");
  });

  const show = (i) => {
    if (i === active) return;
    const first = active === -1;
    active = i;
    $("top").textContent = `Top ${i + 1}`;
    $("now").textContent = two(i + 1);
    if (first) slider.refresh();
    else slider.change();
    cards.forEach(({ el }, c) => {
      el.setAttribute("aria-label", c === i ? `Xem chi tiết: ${items[c].name}` : `Chọn ${items[c].name}`);
    });
  };

  // ── zone 1: ranking ──
  const run = pageRun(() => syncCategory()); // to a category of the grid
  const { ranking, syncCategory, openRanking } = rankPanel({
    hero,
    grid,
    narrow,
    category: () => stageCategory,
    pick: (category) => goToCategory(category),
    busy: run.busy,
    onFold: () => {
      moving = performance.now() + 900;
      wake();
    }
  });

  const fillStage = (category) => {
    stageCategory = category;
    items = nomineesOf(category);
    hero.style.setProperty("--n", items.length);
    $("category").textContent = category;
    $("total").textContent = `/${two(items.length)}`;

    cards = items.map((item, i) => {
      const el = make("a", "hero-vote__card", { href: item.link, draggable: false, hidden: true });
      const img = make("img", "", { alt: "", draggable: false, decoding: "async", crossOrigin: "anonymous" }); // WebGL needs CORS for a photo CDN
      img.setAttribute("src", item.photo);
      el.append(img);
      el.addEventListener("click", (e) => {
        if (i === active) return; // the active card opens the nominee
        e.preventDefault();
        goTo(i);
      });
      const card = { el, img, hover: cardHover() };
      const leanTo = (x, y) => {
        const box = el.getBoundingClientRect();
        card.hover.toX = Math.max(-1, Math.min(1, ((x - box.left) / box.width) * 2 - 1));
        card.hover.toY = Math.max(-1, Math.min(1, ((y - box.top) / box.height) * 2 - 1));
        hovered = card;
        wake();
      };
      const leave = () => {
        if (hovered === card) hovered = null;
        wake();
      };
      const follow = (e) => e.pointerType === "mouse" && leanTo(e.clientX, e.clientY);
      el.addEventListener("pointerenter", follow);
      el.addEventListener("pointermove", follow);
      el.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && leave());
      // touch: js/shared/hold.js
      el.addEventListener("holdstart", (e) => leanTo(e.detail.x, e.detail.y));
      el.addEventListener("holdend", leave);
      return card;
    });
    hovered = null;
    cardList.replaceChildren(...cards.map((card) => card.el));
  };

  const loadPhotos = () => {
    const mine = cards;
    return mine.map(({ img }) =>
      img.decode().catch(() => {
        // host without CORS headers: load it as a plain picture
        img.removeAttribute("crossorigin");
        img.src = img.getAttribute("src");
        return img.decode().catch(() => {});
      }).then(() => {
        if (!painter || mine !== cards) return;
        try {
          painter.add(img);
          if (!raf) draw();
        } catch (error) {
          console.warn("[hero] photo without CORS headers: cards are shown without bending", error);
          painter.clear();
          painter = null;
          stage.classList.remove("is-soft");
        }
      })
    );
  };

  const isPinned = () => {
    if (gridView) return false;
    const { start, step } = track();
    const y = pageScrollY();
    if (narrow.matches) return Math.abs(y - start) < 3;
    return y >= start - 2 && y <= start + step * (items.length - 1) + 2;
  };
  document.addEventListener("keydown", (e) => {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!way || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest("input, textarea, select, [contenteditable], .fancybox__container")) return;
    if (document.querySelector(".is-menu-open, .fancybox__container") || !isPinned()) return;
    e.preventDefault();
    goTo(Math.max(0, Math.min(items.length - 1, Math.round(goal) + way)));
  });

  // ── touch ──
  // sideways: one nominee per swipe, everywhere · up and down: the same on phones, normal scrolling on larger screens
  let swipe = null; // { x, y, way: "" | "step" | "page" }
  let swiped = false;
  // one step in the list; false when there is nothing more in that direction
  const stepBy = (way) => {
    const next = Math.round(goal) + way;
    if (next < 0 || next >= items.length) return false;
    goTo(next);
    return true;
  };
  stage.addEventListener("touchstart", (e) => {
    touching = true;
    swiped = false;
    swipe = e.touches.length > 1 ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, way: "" };
  }, { passive: true });
  stage.addEventListener("touchmove", (e) => {
    if (!swipe) return;
    const dx = swipe.x - e.touches[0].clientX;
    const dy = swipe.y - e.touches[0].clientY;
    if (!swipe.way) {
      const sideways = Math.abs(dx) > Math.abs(dy);
      const next = Math.round(goal) + Math.sign(sideways ? dx : dy);
      const more = next >= 0 && next < items.length;
      swipe.sideways = sideways;
      swipe.way = sideways || (narrow.matches && more && isPinned()) ? "step" : "page";
    }
    if (swipe.way === "page") return;
    if (e.cancelable) e.preventDefault(); // the page stands still
    const distance = swipe.sideways ? dx : dy;
    if (swiped || Math.abs(distance) < 28) return;
    swiped = true;
    stepBy(Math.sign(distance));
  }, { passive: false });
  const release = () => {
    touching = false;
    swipe = null;
    clearTimeout(snapTimer);
    snapTimer = setTimeout(snap, SNAP_AFTER);
  };
  stage.addEventListener("touchend", release, { passive: true });
  stage.addEventListener("touchcancel", release, { passive: true });

  // narrow windows with a mouse: one nominee per turn of the wheel
  let wheelRest = 0;
  let wheelBusy = false;
  stage.addEventListener("wheel", (e) => {
    if (!narrow.matches || e.ctrlKey || flying || !isPinned() || !e.deltaY) return;
    const next = Math.round(goal) + Math.sign(e.deltaY);
    if (!wheelBusy && (next < 0 || next >= items.length)) return;
    e.preventDefault();
    clearTimeout(wheelRest);
    wheelRest = setTimeout(() => (wheelBusy = false), 140);
    if (wheelBusy) return;
    wheelBusy = true;
    stepBy(Math.sign(e.deltaY));
  }, { passive: false });
  cardList.addEventListener("click", (e) => {
    if (!swiped) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  // ── the two views ──
  const FLY = { time: 820, gap: 55, lag: 0.16 }; // ms per photo, ms between two photos, how far (0…1) the far corner trails behind
  const curve = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const inStage = (el) => {
    const s = stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
  };
  const onScreen = (box) => box.y + box.h > 0 && box.y < stageH;
  const block = (e) => e.cancelable && e.preventDefault(); // the page stands still during the flight

  // flights: [{ photo, from, to, order }], drawn from last to first, so the active nominee is on top
  const fly = (flights) =>
    new Promise((resolve) => {
      const start = performance.now();
      // a small card on a long way bends as little as a big one on a short way
      flights.forEach((flight) => {
        const { from, to } = flight;
        flight.lag = Math.min(FLY.lag, (0.14 * Math.min(from.w, to.w)) / (Math.hypot(to.x - from.x, to.y - from.y) || 1));
      });
      const end = FLY.time + Math.max(0, ...flights.map((flight) => flight.order)) * FLY.gap;
      const step = () => {
        const now = performance.now() - start;
        painter.clear();
        flights.forEach(({ photo, from, to, order, lag }) => {
          const t = (now - order * FLY.gap) / FLY.time;
          // the side that leads arrives first, the opposite corner follows
          const right = to.x + to.w / 2 > from.x + from.w / 2;
          const down = to.y + to.h / 2 > from.y + from.h / 2;
          const at = (key, late) => from[key] + (to[key] - from[key]) * curve(t * (1 + lag) - late);
          painter.card(photo, at("w", 0) / at("h", 0), (u, v) => {
            const late = (((right ? 1 - u : u) + (down ? 1 - v : v)) / 2) * lag;
            return [at("x", late) + at("w", late) * u, at("y", late) + at("h", late) * v];
          });
        });
        if (now < end && painter) requestAnimationFrame(step);
        else resolve();
      };
      step();
    });

  const setViews = () => {
    hero.classList.toggle("is-grid", !!grid.current());
    syncCategory();
  };
  const setGridView = (on) => {
    gridView = on;
    hero.classList.toggle("is-grid-view", on);
  };
  grid.onChange(setViews);

  const begin = () => {
    flying = true;
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(snapTimer);
    openRanking(false);
    ["wheel", "touchmove"].forEach((type) => addEventListener(type, block, { passive: false, capture: true })); // before smooth.js
  };
  const finish = () => {
    flying = false;
    stage.classList.remove("is-flying", "is-back");
    ["wheel", "touchmove"].forEach((type) => removeEventListener(type, block, { capture: true }));
    setViews();
  };

  // The grid opens with "Kiểu trình bày", the banner and the first rows. Its first category is the one of the ribbon.
  const section = grid.sections[0];

  // Things that slide out of an edge on their left and back behind it: numbers of the top 3, on phones also "Kiểu trình bày"
  const slideIn = (els) =>
    els.map((el, n) => el.animate([{ transform: "translateX(-101%)" }, { transform: "none" }], { duration: 600, delay: n * 90, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)", fill: "backwards" }).finished);
  const slideOut = (els) =>
    els.map((el, n) => el.animate([{ transform: "none", clipPath: "inset(0)" }, { transform: "translateX(-100%)", clipPath: "inset(0 0 0 100%)" }], { duration: 220, delay: n * 30, easing: "ease-in", fill: "both" }).finished);

  // phones: the two squares of "Kiểu trình bày" leave with the old view and come back, together with the numbers, once the photos
  // have arrived. A copy on top of the flying photos does the leaving. Returns the function that brings them back.
  const turnViews = (from, to) => {
    if (!narrow.matches || still) return () => {};
    const copy = from.cloneNode(true);
    copy.classList.add("hero-vote__turn");
    copy.inert = true;
    copy.style.top = `${from.getBoundingClientRect().top}px`;
    hero.append(copy);
    [from, to].forEach((views) => (views.style.visibility = "hidden"));
    const gone = Promise.all(slideOut([...copy.querySelectorAll("button")])).then(() => copy.remove());
    return async () => {
      await gone;
      [from, to].forEach((views) => (views.style.visibility = ""));
      slideIn([...to.querySelectorAll("button")]);
    };
  };

  const [heroViews, gridViews] = [".hero-vote__head", ".vote-grid__bar"].map((bar) => hero.querySelector(`${bar} .hero-vote__views`));

  // ribbon → grid: the photos of the ribbon take their places in the grid, starting with the active one
  const toGrid = async () => {
    if (flying) return;
    const openViews = turnViews(heroViews, gridViews);
    const i = Math.max(0, Math.round(goal));
    const land = () => {
      setGridView(true);
      scrollToTop(sectionTop(hero), "instant");
      setViews();
    };
    if (!painter) return land(), openViews();
    begin();
    const boxes = section.cards.map((_, k) => boxAt(Math.max(-0.999, Math.min(slots.length - 1, k - at))));
    section.el.classList.add("is-landing");
    section.cards.forEach((card) => card.el.classList.add("is-in"));
    // the stage stays in the window while the page moves on below it
    stage.classList.add("is-flying");
    land();
    await nextFrame();
    // far down the list: its photos drop out below, the first ones come in from the left, where they had gone
    const far = i >= grid.shown();
    const flights = section.cards
      .map((card, k) => {
        const from = boxes[k];
        const to = card.el.hidden ? { ...from, y: stageH + 40 } : inStage(card.thumb);
        return { card, photo: items[k].photo, from, to, order: far ? (k < i ? k + 1 : k - i) : Math.abs(k - i), near: k >= i && k < i + 5 };
      })
      .filter(({ to, near }) => near || onScreen(to))
      .reverse();
    flights.forEach(({ card }) => (card.img.loading = "eager"));
    section.el.classList.add("is-landing-run");
    cards.forEach((card) => (card.el.hidden = true));
    await fly(flights);
    await Promise.race([Promise.all(flights.map(({ card }) => card.img.decode().catch(() => {}))), wait(400)]);
    section.el.classList.remove("is-landing");
    // top 1, 2, 3 slide out of the left edge of their photo
    slideIn([...section.el.querySelectorAll(".vote-card__no")]);
    openViews();
    await nextFrame();
    painter?.clear();
    finish();
    setTimeout(() => section.el.classList.remove("is-landing-run"), 1150);
  };

  // places in the window under the nav, which is where the stage stands while it flies
  const placer = () => {
    const header = document.querySelector(".site-header")?.offsetHeight || 0;
    return (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top - header, w: r.width, h: r.height };
    };
  };
  // copies that fade where the originals were
  const ghostsOf = (els, place) => {
    const ghosts = make("div", "hero-vote__ghosts");
    els.forEach((el) => {
      const box = place(el);
      if (!onScreen(box)) return;
      const ghost = el.cloneNode(true);
      ghost.style.cssText = `position:absolute;left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;margin:0`;
      ghosts.append(ghost);
    });
    ghosts.inert = true;
    return ghosts;
  };

  // ── home → list of all nominees ("Xem thêm đề cử", categories in the menu) ──
  // The list is a page of its own (LIST_PAGE). From here it opens without loading: this page already has all of it, so it hides the
  // rest (.is-list), takes over the address, and the photos fly to their places. "Back" brings the home page back where it was.
  let home = null; // { y, gridView, title } while the list is open
  const showList = (on, target) => {
    if (on) home ??= { y: pageScrollY(), gridView, title: document.title };
    hero.classList.toggle("is-list", on);
    document.body.dataset.page = on ? "list" : "home";
    document.title = on ? "Danh sách đề cử - WeChoice Awards 2026" : home.title;
    grid.setAll(on);
    setGridView(on || home.gridView);
    scrollToTop(on ? sectionTop(target.el) : home.y, "instant");
    if (!on) home = null;
    setViews();
  };
  const openList = async (category) => {
    const target = grid.sections.find((one) => one.category === category);
    if (flying || !target) return;
    openRanking(false);
    const land = () => {
      history.pushState({ list: category }, "", `${LIST_PAGE}#${slug(category)}`);
      showList(true, target);
    };
    if (!painter) return land();
    begin();
    const place = placer();
    const boxes = target.cards.map((card) => (card.el.hidden ? null : place(card.thumb)));
    // photos of this category that the canvas does not have yet; one that comes too late just appears in its place
    const missing = [...new Set(target.cards.slice(0, 15).map(({ img }) => img.getAttribute("src")))].filter((photo) => !painter.has(photo));
    await Promise.race([
      wait(500),
      Promise.all(
        missing.map(async (photo) => {
          const img = make("img", "", { crossOrigin: "anonymous" });
          img.setAttribute("src", photo);
          await img.decode();
          painter?.add(img);
        })
      ).catch(() => {})
    ]);
    if (!painter) return finish(), land();
    const ghosts = ghostsOf(
      [...grid.root.querySelectorAll(".vote-grid__banner, .vote-card__info, .vote-grid__more"), ...grid.sections.flatMap((one) => (one === target ? [] : one.cards.filter(({ el }) => !el.hidden).map(({ thumb }) => thumb)))],
      place
    );
    target.el.classList.add("is-landing");
    target.cards.forEach((card) => card.el.classList.add("is-in"));
    cards.forEach((card) => (card.el.hidden = true)); // the ribbon
    stage.classList.add("is-flying");
    land();
    stage.append(ghosts);
    await nextFrame();
    const flights = target.cards
      .map((card, k) => {
        const to = inStage(card.thumb);
        const old = boxes[k];
        // from where it was, at most just outside the window; one that was not there comes up from below
        const from = old ? { ...old, y: Math.max(-old.h - 40, Math.min(stageH + 40, old.y)) } : { ...to, y: stageH + 40 };
        return { card, photo: card.img.getAttribute("src"), from, to, order: Math.min(8, k) };
      })
      .filter(({ from, to }) => onScreen(from) || onScreen(to))
      .reverse();
    flights.forEach(({ card }) => (card.img.loading = "eager"));
    target.el.classList.add("is-landing-run");
    await fly(flights);
    await Promise.race([Promise.all(flights.map(({ card }) => card.img.decode().catch(() => {}))), wait(400)]);
    target.el.classList.remove("is-landing");
    slideIn([...target.el.querySelectorAll(".vote-card__no")]);
    await nextFrame();
    painter?.clear();
    ghosts.remove();
    finish();
    setTimeout(() => target.el.classList.remove("is-landing-run"), 1150);
  };
  hero.addEventListener("click", (e) => {
    const link = e.target.closest("a.vote-grid__more");
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openList(link.closest("[data-category]").dataset.category);
  });
  document.addEventListener(GO_CATEGORY, (e) => {
    e.preventDefault();
    if (home) goToCategory(e.detail);
    else openList(e.detail);
  });
  addEventListener("popstate", (e) => {
    const target = e.state?.list && grid.sections.find((one) => one.category === e.state.list);
    if (flying) return location.reload();
    if (target) showList(true, target);
    else if (home) showList(false);
    else return;
    if (!still) grid.root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
  });

  // grid → ribbon: the first photo in view becomes the active nominee, the next ones line up behind it
  const toRibbon = async () => {
    if (flying) return;
    const openViews = turnViews(gridViews, heroViews);
    const i = Math.max(0, section.cards.findIndex(({ el, thumb }) => {
      if (el.hidden) return false;
      const r = thumb.getBoundingClientRect();
      return r.top + r.height * 0.5 > (document.querySelector(".site-header")?.offsetHeight || 0);
    }));
    if (!painter) {
      setGridView(false);
      active = -1;
      goTo(i, true);
      setViews();
      openViews();
      return draw();
    }
    begin();
    const place = placer();
    const places = section.cards.map((card) => (card.el.hidden ? null : place(card.thumb)));
    // what is not a photo fades where it is
    const ghosts = ghostsOf([section.banner, ...section.cards.filter(({ el }) => !el.hidden).map(({ info }) => info)], place);
    // the numbers slide back behind the edge of their photo
    const numbers = [...section.el.querySelectorAll(".vote-card__no")].map((no) => ({ el: no.cloneNode(true), box: place(no) })).filter(({ box }) => onScreen(box));
    cards.forEach((card) => (card.el.hidden = true));
    at = goal = settled = i;
    runIn = bend = bendSpeed = 0;
    stage.classList.add("is-back");
    setGridView(false);
    const { start, step } = track();
    scrollToTop(narrow.matches ? start : start + i * step, "instant");
    setViews();
    stage.append(ghosts, ...numbers.map(({ el }) => el));
    numbers.reverse().forEach(({ el, box }) => {
      el.classList.add("hero-vote__leaving");
      el.style.cssText = `left:${box.x}px;top:${box.y}px`;
    });
    slideOut(numbers.map(({ el }) => el)).forEach((done, n) => done.finally(() => numbers[n].el.remove()));
    measure();
    active = -1;
    show(i);
    slider.hold();
    hero.style.setProperty("--done", ((i + 1) / items.length).toFixed(4));
    const flights = items
      .map((item, k) => {
        const from = places[k];
        const to = boxAt(Math.max(-0.999, Math.min(slots.length - 1, k - i)));
        return { photo: item.photo, from: from || to, to, order: Math.min(8, Math.abs(k - i)), k, seen: from && onScreen(from) };
      })
      .filter(({ seen, k }) => seen || (k >= i && k < i + 5 && places[k]))
      .reverse();
    setTimeout(() => slider.release(), FLY.time + Math.max(0, ...flights.map(({ order }) => order)) * FLY.gap - 300); // just before they land
    await fly(flights);
    ghosts.remove();
    finish();
    openViews();
    draw();
    wake();
  };

  const goToCategory = (category) => {
    if (flying || !CATEGORIES.includes(category)) return;
    ranking.go(category);
    openRanking(false);
    leave(); // from the hero: past the rest of its nominees
    const target = grid.sections.find((one) => one.category === category);
    // the first one with "Kiểu trình bày" above it
    const place = () => (gridView && target === section ? sectionTop(hero) : sectionTop(target.el));
    run.go(place);
  };

  hero.addEventListener("click", (e) => {
    const button = e.target.closest("[data-view]");
    if (!button) return;
    const view = button.dataset.view;
    if (view === (button.closest(".vote-grid") ? "grid" : "ribbon")) return;
    if (flying) return;
    if (view === "grid") toGrid();
    else toRibbon();
  });

  // ── start ──
  fillStage(CATEGORIES[0]);
  if (!still) painter = cardPainter($("canvas"));
  stage.classList.toggle("is-soft", !!painter);
  $("canvas").addEventListener("webglcontextlost", () => {
    painter = null;
    stage.classList.remove("is-soft");
    wake();
  });
  measure();

  const relayout = () => {
    measure();
    if (active >= 0) slider.refresh();
    draw();
    wake();
  };
  new ResizeObserver(relayout).observe(stage);
  // zone 1 folds: only the photo grows, the texts and zone 3 are left alone
  new ResizeObserver(() => {
    if (photo.offsetHeight) hero.style.setProperty("--photo-h", `${photo.offsetHeight}px`); // phones: the banners of the grid are as high
    measure();
    draw();
  }).observe(photo);
  narrow.addEventListener("change", () => {
    relayout();
    if (visible && !gridView) goTo(Math.round(goal), true);
  });
  document.fonts.ready.then(relayout);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible && frozen && !flying) {
      frozen = false;
      onScroll();
      at = goal;
    }
    wake();
  }).observe(stage);
  document.addEventListener("visibilitychange", wake);

  const opening = document.documentElement.classList.contains("is-intro");
  runIn = opening && !still ? RUN_IN : 0;
  onScroll();
  draw();
  if (opening) slider.hold(); // the texts come in with the last bit of the cards' way
  loader.step("data");
  Promise.all(loadPhotos().slice(0, 5)).then(async () => {
    loader.step("art");
    if (opening) {
      // the cards wait on the right until the frame has opened far enough to see them run in
      cancelAnimationFrame(raf);
      raf = -1;
      await loader.full;
      await new Promise((resolve) => setTimeout(resolve, 350));
      raf = 0;
      nearly = () => void slider.release();
      arrived = () => void heroDone(); // the page can be scrolled from now on
      wake();
    } else heroDone();
  });
};
