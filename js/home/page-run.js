/**
 * page-run.js — The page runs to a category of the grid. It always takes the same time: of a long way it only shows the start and
 * the end, the part between them is skipped at full speed. Any input of the visitor stops it.
 */
import { scrollToTop } from "../shared/smooth.js";
import { pageScrollY } from "../shared/util.js";

const RUN = { time: 1100, screens: 4 };
const curve = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** ended(): the run is over or was stopped */
export const pageRun = (ended) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let run = 0;
  const stop = () => {
    if (!run) return;
    cancelAnimationFrame(run);
    run = 0;
    ended();
  };
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) => addEventListener(type, stop, { passive: true, capture: true }));
  return {
    busy: () => !!run,
    // place(): where to, asked again on the way because heights above it may change
    go(place) {
      if (still.matches) return scrollToTop(place(), "instant");
      stop();
      const from = pageScrollY();
      const way = place() - from;
      const shown = Math.min(Math.abs(way), RUN.screens * innerHeight) * Math.sign(way);
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, Math.max(0, (now - start) / RUN.time));
        const done = shown * curve(t);
        scrollToTop(t < 0.5 ? from + done : place() - (shown - done), "instant");
        if (t < 1) run = requestAnimationFrame(step);
        else stop();
      };
      run = requestAnimationFrame(step);
    }
  };
};
