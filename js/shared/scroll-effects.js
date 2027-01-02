/**
 * scroll-effects.js — Reveal on scroll + parallax.
 */

import { onPageScroll } from "./util.js";

// ── Scroll effects: reveal elements as they enter the viewport + parallax on large images ──
const REVEAL_SELECTORS = [
  ".timeline__head",
  ".timeline-item",
  ".news__title",
  ".article-list--news .article-item"
];

// `amount` = fallback max shift (fraction of the frame height); the live value is read from the element's
// CSS custom property `--parallax` (per breakpoint) and must stay inside the over-scan defined in CSS
const PARALLAX_TARGETS = [
  { selector: ".timeline-item__img", amount: 0.16 },
  { selector: ".promo__art", amount: 0.1 },
  { selector: ".promo__rays", amount: 0.04 },
  { selector: ".promo__kv", amount: 0.1 }
];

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
      (entries) =>
        entries.forEach(({ isIntersecting, target }) => {
          if (!isIntersecting) return;
          showReveal(target);
          // a row that scrolls sideways (news on phones) comes in as a whole: no card may still be rising while a finger pulls the row
          if (target.matches(".article-item")) target.parentElement.querySelectorAll(":scope > [data-reveal]:not(.is-in)").forEach(showReveal);
        }),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
    );
  }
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

const updateParallax = () => {
  parallaxFrame = 0;
  const vh = window.innerHeight;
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
