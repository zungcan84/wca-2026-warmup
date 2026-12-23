/**
 * loader.js — preloader (Figma 397:8403). Styles: scss/_loader.scss.
 * Plain script, loaded right after the page markup so that the bar runs before the app bundle has arrived.
 *
 * Order: logo + number in the middle → they part while the grey string is drawn (both CSS) → the string fills with black
 * from left to right, in step with the number → once it is full the first screen opens from that very line (lib.js pageIntro).
 * Everything that moves is a transform animation run by the compositor, so it stays smooth while the page is being built.
 *
 * window.WCA_LOADER: step(name) = that part is ready · full = promise, resolved when the opening may start
 */
(() => {
  const root = document.documentElement;
  const el = document.querySelector(".page-loader");
  const string = el.querySelector(".page-loader__string");
  const fill = el.querySelector(".page-loader__fill");
  const number = el.querySelector(".page-loader__number");

  // share of each part; lib.js reports "data" (artwork file loaded) and "art" (artwork built and drawn once)
  const PARTS = { page: 0.2, fonts: 0.15, data: 0.25, art: 0.4 };
  const RUN_AT = 1250; // ms: logo and number have parted, the grey string is (almost) drawn → the black part starts
  const RUN = 1500; // ms from 0 to 100 when everything is ready
  const LIMIT = 12000; // ms: a part that never arrives does not keep the visitor out

  const ready = new Set();
  let resolveFull;
  const full = new Promise((resolve) => (resolveFull = resolve));
  let update = () => {};
  const step = (name) => {
    if (!(name in PARTS) || ready.has(name)) return;
    ready.add(name);
    update();
  };
  window.WCA_LOADER = { step, full };
  if (!root.classList.contains("is-loading")) return resolveFull();

  // The line sits in the middle of the screen (as in the design) but always inside the first screen that opens from it:
  // --open-y = its place in the window, --open-in = in that section
  const place = () => {
    const stage = document.querySelector(".hero-news, .about-page");
    if (!stage || !innerHeight) return;
    const box = stage.getBoundingClientRect();
    const height = stage.matches(".hero-news") ? box.height : innerHeight - box.top;
    const y = Math.round(Math.min(Math.max(el.clientHeight / 2, box.top + height * 0.25), box.top + height * 0.7));
    root.style.setProperty("--open-y", `${y}px`);
    root.style.setProperty("--open-in", `${y - box.top}px`);
  };
  place();
  addEventListener("resize", place);

  // ── the black part ──
  const at = (p) => `translate3d(calc(${p} * (100% + var(--tip)) - 100% - var(--tip)), 0, 0)`;
  let from = 0;
  let to = 0;
  let run = null; // current animation of the string, from → to
  const shown = () => (run ? from + (to - from) * (run.effect.getComputedTiming().progress ?? 1) : 0);
  const go = (goal, duration, easing) => {
    const now = shown();
    if (goal <= now) return;
    const old = run;
    from = now;
    to = goal;
    run = fill.animate([{ transform: at(from) }, { transform: at(to) }], { duration, easing, fill: "both" });
    old?.cancel();
  };

  let late = false;
  const start = () => {
    update = () => {
      const all = late || ready.size === Object.keys(PARTS).length;
      const p = shown();
      if (all) return go(1, Math.max(500, RUN * (1 - p)), p ? "cubic-bezier(0.3, 0.3, 0.4, 1)" : "cubic-bezier(0.4, 0.05, 0.6, 0.95)");
      // towards what is ready and a little beyond, slowing down, so that it never looks stuck
      const done = [...ready].reduce((sum, name) => sum + PARTS[name], 0);
      go(Math.min(0.92, done + 0.15), 2600, "cubic-bezier(0.2, 0.5, 0.3, 1)");
    };
    update();
    const count = () => {
      const p = shown();
      number.textContent = `${Math.floor(p * 100 + 1e-6)}%`;
      if (p < 1) requestAnimationFrame(count);
      else setTimeout(finish, 100); // one beat on 100%
    };
    count();
  };

  const finish = () => {
    removeEventListener("resize", place);
    place();
    el.classList.add("is-full"); // only the black line is left, and the page opens under it
    resolveFull();
    setTimeout(() => {
      root.classList.remove("is-loading");
      el.classList.remove("is-full");
    }, 450);
  };

  const grey = string.getAnimations({ subtree: true })[0]; // runs since the first paint, unlike this script
  setTimeout(start, Math.max(0, RUN_AT - (grey?.currentTime ?? 0)));
  setTimeout(() => {
    late = true;
    update();
  }, LIMIT);

  if (window.WCA_PAGE_READY) step("page");
  document.addEventListener("htmlModulesLoaded", () => step("page"), { once: true });
  document.fonts.ready.then(() => step("fonts"));
})();
