/**
 * loader.js — preloader (Figma 397:8403) and page transition. Styles: scss/_loader.scss.
 * Plain script, loaded right after the page markup so that the bar runs before the app bundle has arrived.
 *
 * First visit / reload  html.is-loading: a string fills with black from left to right, in step with the number below.
 *                       Before that: logo + number in the middle, then they part while the grey string is drawn (CSS).
 *                       Once it is full the first screen opens from that very line (lib.js pageIntro).
 * Link to another page  a black sheet opens from the middle to the top and bottom, then the browser moves on. The next page
 *                       (html.is-arrive) starts black; the bar shows up there, inverted, only if loading takes longer.
 *
 * window.WCA_LOADER: step(name) = that part is ready · full = promise, resolved when the opening may start
 */
(() => {
  const root = document.documentElement;
  const el = document.querySelector(".page-loader");
  const string = el.querySelector(".page-loader__fill");
  const number = el.querySelector(".page-loader__number");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const arrive = root.classList.contains("is-arrive");
  const land = root.classList.contains("is-land"); // arrives in the middle of the page, not at the first screen

  // ── progress ──
  // share of each part; lib.js reports "data" (artwork file loaded) and "art" (artwork built and drawn once)
  const PARTS = land ? { page: 0.6, fonts: 0.4 } : { page: 0.2, fonts: 0.15, data: 0.25, art: 0.4 };
  const FASTEST = 1.3; // s from 0 to 100 even when everything is cached, so that the string can be seen running
  const RUN_AT = 1250; // ms: logo and number have parted, the grey string is (almost) drawn → the black part starts
  const LIMIT = 12000; // ms: a part that never arrives does not keep the visitor out
  const SHOW_BAR_AFTER = 500; // ms on the black screen between two pages

  const ready = new Set();
  const step = (name) => name in PARTS && ready.add(name);
  let resolveFull;
  const full = new Promise((resolve) => (resolveFull = resolve));
  window.WCA_LOADER = { step, full };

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

  const finish = async () => {
    if (land) {
      // two black halves part from the middle
      el.classList.add("is-split");
      setTimeout(() => resolveFull(), 250);
      await new Promise((resolve) => setTimeout(resolve, 900));
    } else if (arrive) {
      // the black sheet draws back to the first screen, which is black as well and lights up from there
      el.classList.add("is-full");
      const box = document.querySelector(".hero-news, .about-page").getBoundingClientRect();
      const bottom = Math.max(0, innerHeight - box.bottom);
      await el
        .animate([{ clipPath: "inset(0)" }, { clipPath: `inset(${box.top}px 0 ${bottom}px)` }], {
          duration: 500,
          easing: "cubic-bezier(0.65, 0, 0.35, 1)",
          fill: "forwards"
        })
        .finished.catch(() => {});
      resolveFull();
      el.classList.add("is-gone");
      await new Promise((resolve) => setTimeout(resolve, 350));
      el.getAnimations().forEach((a) => a.cancel());
    } else {
      place();
      el.classList.add("is-full"); // only the black line is left, and the page opens under it
      resolveFull();
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
    root.classList.remove("is-loading", "is-land");
    if (land) root.classList.remove("is-arrive"); // otherwise pageIntro does it at the end: until then the first screen must not close again
    root.style.background = "";
    el.classList.remove("is-full", "is-split", "is-gone", "is-late");
  };

  const run = () => {
    const now = () => performance.now();
    const start = now();
    let last = start;
    let shown = 0;
    const grey = string.parentElement.getAnimations({ subtree: true })[0]; // runs since the first paint, unlike this script
    const opened = () => arrive || (grey ? grey.playState === "finished" || grey.currentTime >= RUN_AT : now() - start > RUN_AT);
    const frame = (time) => {
      const sec = Math.min(50, time - last) / 1000; // a busy moment makes the bar wait, not jump
      last = time;
      const late = time - start > LIMIT;
      const done = late ? 1 : Object.entries(PARTS).reduce((sum, [name, part]) => sum + (ready.has(name) ? part : 0), 0);
      const all = late || Object.keys(PARTS).every((name) => ready.has(name));
      if (arrive && all && !el.classList.contains("is-late")) return finish(); // nothing on screen that has to reach 100
      if (arrive && time - start > SHOW_BAR_AFTER) el.classList.add("is-late");
      // towards what is ready; while waiting it creeps on a little, so it never looks stuck
      const goal = all ? 1 : Math.min(0.94, done + 0.12);
      const speed = !opened() ? 0 : Math.min(1 / FASTEST, all ? 9 : Math.max(0, goal - shown) * 2.5);
      shown = Math.min(goal, Math.max(shown, shown + speed * sec));
      if (!arrive) place();
      string.style.setProperty("--p", shown.toFixed(4));
      number.textContent = `${Math.floor(shown * 100 + 1e-6)}%`;
      if (shown < 1) requestAnimationFrame(frame);
      else setTimeout(finish, 120); // one beat on 100%
    };
    requestAnimationFrame(frame);
  };

  if (root.classList.contains("is-loading")) {
    if (window.WCA_PAGE_READY) step("page");
    // after lib.js landOnSection has moved the page
    document.addEventListener("htmlModulesLoaded", () => setTimeout(step, land ? 250 : 0, "page"), { once: true });
    document.fonts.ready.then(() => step("fonts"));
    run();
  } else resolveFull();

  // ── to another page ──
  const PAGE = /\/(home|about)\.html$/;
  const COVER = 720; // ms, .is-leaving in _loader.scss
  let leaving = false;
  const reset = () => {
    leaving = false;
    el.classList.remove("is-leaving");
  };

  document.addEventListener("click", (e) => {
    const link = e.target.closest?.("a[href]");
    if (!link || calm || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (link.target && link.target !== "_self") return;
    if (link.origin !== location.origin || !PAGE.test(link.pathname)) return;
    e.preventDefault();
    if (leaving) return;
    leaving = true;
    const hint = document.createElement("link");
    hint.rel = "prefetch";
    hint.href = link.pathname;
    document.head.append(hint);
    el.classList.add("is-leaving");
    setTimeout(() => {
      try {
        sessionStorage.setItem("wca-arrive", Date.now());
      } catch {}
      location.href = link.href;
      setTimeout(reset, 8000); // the next page never came
    }, COVER);
  });
  addEventListener("pageshow", (e) => e.persisted && reset()); // back button
})();
