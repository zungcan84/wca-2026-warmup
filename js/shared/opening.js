/**
 * opening.js — Opening of a page after the preloader, scroll lock, arriving at a section from another page.
 */

import { HERO_DONE, loader } from "./intro-state.js";
import { CATEGORY_KEY, sectionTop } from "./menu.js";
import { scrollToTop } from "./smooth.js";

// ── Opening sequence ──
// Preloader full (js/loader.js) → the hero frame opens from its line (.is-hero-open in _home.scss); half-way through,
// the nav follows. Scrolling stays locked until the hero animation has finished. Same on desktop and mobile.
// html.is-intro (set inline in home.html and about.html) hides everything; heroVote / aboutKv fires HERO_DONE.
const NAV_SLIDE = 700; // ms, a little under the .site-header transition
const HERO_HALF_OPEN = 550; // ms into the 1.1s heroOpen keyframes: the frame is at 50% height
const INTRO_LIMIT = 5500; // ms after the opening has started: scrollable by then, whatever happens

export const lockScroll = () => {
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
      root.classList.remove("is-intro");
      setTimeout(() => root.classList.remove("is-nav-in"), 1000);
    }, HERO_HALF_OPEN + NAV_SLIDE);
  };

  document.addEventListener(HERO_DONE, unlock, { once: true });
  loader.full.then(open);
};

// ── Arriving from another page at a section (home.html#tin-tuc) or a category of the grid (home.html#tat-ca-de-cu) ──
// The inline script in home.html removes the hash (a reload starts at the top), keeps the id in WCA_LAND and skips the
// opening sequence. The position is corrected while the page above still grows, until the visitor scrolls.
export const landOnSection = () => {
  let target = window.WCA_LAND && document.getElementById(window.WCA_LAND);
  if (!target) return;
  window.WCA_LAND = "";

  try {
    const category = sessionStorage.getItem(CATEGORY_KEY);
    sessionStorage.removeItem(CATEGORY_KEY);
    target = [...target.querySelectorAll("[data-category]")].find((el) => el.dataset.category === category) || target;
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
