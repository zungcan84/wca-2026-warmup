/**
 * smooth.js — Smooth scrolling of the page (Lenis) on every page, and everything that moves the page from a script.
 *
 * Wheel, trackpad and keyboard are smoothed; fingers keep the native scrolling of the phone. Nobody else may call scrollTo on the
 * page: Lenis would go on to where it was heading. Off with "reduced motion".
 */
import Lenis from "lenis";
import { pageScrollY } from "./util.js";

const root = document.documentElement;
const frame = () => (root.classList.contains("is-frame-scroll") && document.querySelector(".home-layout")) || null; // iPhones
let lenis = null;

// parts with a scroll of their own; the ranking of the home page only while it is unfolded
const OWN_SCROLL = ".site-menu, .fancybox__container, .fancybox__dialog, .hero-vote:not(.is-folded) .hero-vote__rank-list";

export const smoothScroll = () => {
  if (lenis || matchMedia("(prefers-reduced-motion: reduce)").matches) return lenis;
  const wrapper = frame();
  lenis = new Lenis({
    ...(wrapper && { wrapper, content: wrapper.querySelector(".detail-page__content") || wrapper }),
    lerp: 0.1,
    smoothKeyboard: true,
    autoRaf: true,
    prevent: (el) => !!el.matches?.(OWN_SCROLL),
    virtualScroll: ({ event }) => {
      // somebody else has used it, or the page is not to move: leave it to the browser
      if (event.defaultPrevented || root.matches(".is-scroll-locked, .is-menu-open, .with-fancybox")) return false;
      if (!event.type.startsWith("touch")) lenis.dimensions.resize(); // the page grows and shrinks (grid, sections drawn late)
      return true;
    }
  });
  return lenis;
};

/** behavior: "instant" | "smooth" */
export const scrollToTop = (top, behavior) => {
  lenis?.reset();
  if (!lenis || behavior === "instant") {
    (frame() || window).scrollTo({ top, behavior });
    return void lenis?.reset();
  }
  lenis.dimensions.resize();
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  lenis.scrollTo(top, { duration: 1.2, easing: ease, force: true });
};

/** Moves the page along with something that changed its height; a scroll that is under way goes on from there. */
export const shiftScroll = (by) => {
  (frame() || window).scrollBy({ top: by, behavior: "instant" });
  if (lenis?.isScrolling !== "smooth") return void lenis?.reset();
  lenis.animatedScroll += by;
  lenis.targetScroll += by;
  ["value", "from", "to"].forEach((key) => (lenis.animate[key] += by));
};

/** Where the page will be once the smoothing has caught up with the wheel. */
export const scrollGoal = () => (lenis?.isScrolling === "smooth" ? lenis.targetScroll : pageScrollY());
