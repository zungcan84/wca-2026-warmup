/**
 * detail.js — Nominee detail page (detail.html, scss/_detail-page.scss).
 */

import { loader } from "../shared/intro-state.js";
import { lockScroll } from "../shared/opening.js";
import { reveal, sequence, riseWords } from "../shared/reveal.js";
import { smoothScroll } from "../shared/smooth.js";
import { onPageScroll } from "../shared/util.js";

// ── Nominee detail page (detail.html, scss/_detail-page.scss) ──
// Opening: the photo opens from the line of the preloader, then the text of scene 1 comes in (.is-in).
// After that the scenes follow the scroll position; p counts screens scrolled:
//   0   → 1.6  AUTO  everything but the photo leaves, then the coloured block pushes the photo to the left and its lines
//                    rise out of their masks from top to bottom (phones: the block comes from below)
//   1.6 → 3.3  AUTO  the lines leave first, then the coloured block spreads over the whole screen while that screen already
//                    shrinks into the top left corner and the video grows out of the bottom right one
//   3.7 → 4.7  AUTO  the video moves to one half, the credits come in on the other (phones: they come with the video)
//   5 → 6            nothing moves here any more, the article slides over it (phones: 3.7 → 4.7)
// AUTO: the first bit of scrolling is enough, the rest plays by itself (and back again when scrolling up).
export const detailPage = () => {
  const track = document.querySelector(".detail-page__track");
  if (!track || track.dataset.ready) return;
  track.dataset.ready = "true";

  const $ = (name) => track.querySelector(`.detail-page__${name}`);
  const root = document.documentElement;
  const stage = $("stage");
  const panel = $("panel");
  const photo = $("photo");
  const [awards, shade, bg, info, title, flood] = ["awards", "shade", "bg", "info", "title", "flood"].map($);
  const hint = $("hint--first");
  const box = $("video");
  const video = box.querySelector("video");
  const play = $("play");
  const credits = $("credits");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = matchMedia("(max-width: 767px)");
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => v * v * (3 - 2 * v);

  // ── text that comes in line by line ──
  // every word gets its own mask; --row = the line it stands in, counted through the whole block and again when lines wrap differently
  title.setAttribute("aria-label", title.innerHTML.replace(/<[^>]+>/g, " ").trim().replace(/\s+/g, " "));
  const texts = [...info.querySelectorAll("[data-lines], [data-line]")].map((el) => {
    if (el.matches("[data-line]")) return [el];
    const wrap = (word) => `<span class="detail-page__word"><span>${word}</span></span>`;
    el.innerHTML = el.innerHTML
      .split(/<br\s*\/?>/)
      .map((line) => line.trim().split(/\s+/).map(wrap).join(" "))
      .join("<br />");
    return [...el.querySelectorAll(".detail-page__word")];
  });
  const countRows = () => {
    let row = -1;
    texts.forEach((list) => {
      let top = -Infinity;
      list
        .map((el) => el.offsetTop)
        .forEach((y, i) => {
          if (y > top + 2) (row += 1), (top = y);
          list[i].style.setProperty("--row", row);
        });
    });
  };
  countRows();
  document.fonts?.ready.then(countRows);
  addEventListener("resize", countRows);

  const lenis = smoothScroll(); // null with "reduced motion"
  // one screen of scrolling; does not change when the address bar of a phone comes and goes
  const steps = () => (phone.matches ? 5.7 : 7); // height of the track in screens (scss: --steps); the article lies over the last one
  const screenStep = () => track.offsetHeight / steps();
  const progress = () => Math.max(0, -track.getBoundingClientRect().top / screenStep());

  // ── the passages that play by themselves ──
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const AUTO = [
    { from: 0, to: 1.6, time: 2.1 },
    // on the way down the lines get a head start: up to 1.77 nothing but the text moves
    { from: 1.6, to: 3.3, time: 2.7, back: 1.9, easing: (t) => (t < 0.28 ? (0.1 * t) / 0.28 : 0.1 + 0.9 * ease((t - 0.28) / 0.72)) },
    { from: 3.7, to: 4.7, time: 1.2, desktop: true, easing: (t) => 1 - (1 - t) ** 2.4 } // reached while scrolling: goes on at that speed instead of starting from a stop
  ];
  let playing = false; // an automatic passage is running
  let touching = false;
  let lastP = 0;
  let direction = 1;
  let restTimer = 0;
  // finger: a new swipe starts here, so the end of one passage may be the start of the next. Otherwise the page has to have left that
  // resting place a little, or the passages would run into each other
  const autoPassage = (p, dir, finger = false) => {
    const gap = finger ? -0.02 : 0.02;
    return AUTO.find(({ from, to, desktop }) => !(desktop && phone.matches) && (dir > 0 ? p > from + (from ? gap : -0.02) && p < to - 0.02 : p > from + 0.02 && p < to - gap));
  };
  // The tail of a trackpad swipe or of a spun wheel goes on after a passage has arrived: it is swallowed until it is quiet
  let settling = false;
  let lastWheel = 0;
  addEventListener("wheel", (e) => {
    lastWheel = performance.now();
    if (!settling || e.ctrlKey || e.target.closest?.(".site-menu, .fancybox__container")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { passive: false, capture: true });
  const settle = (done) => {
    const start = performance.now();
    settling = true;
    const check = () => {
      const now = performance.now();
      if (now - lastWheel < 110 && now - start < 1200) return void setTimeout(check, 30);
      settling = false;
      done();
    };
    setTimeout(check, 120);
  };
  const runPassage = (passage, dir) => {
    if (playing || !lenis) return;
    playing = true;
    const end = dir > 0 ? passage.to : passage.from;
    const left = Math.abs(end - progress()) / (passage.to - passage.from);
    const done = () => (playing = false);
    const duration = Math.max(0.6, ((dir < 0 && passage.back) || passage.time) * left);
    const safety = setTimeout(done, duration * 1000 + 400);
    lenis.scrollTo(end * screenStep(), {
      duration,
      easing: (!(dir < 0 && passage.back) && passage.easing) || ease,
      lock: true,
      force: true,
      onComplete: () => {
        clearTimeout(safety);
        settle(done);
      }
    });
  };
  // Fingers move the page natively, that cannot be taken over half-way: decide at the first movement of the finger,
  // and once more when the page has come to rest inside a passage.
  if (lenis) {
    let startY = 0;
    let first = false;
    let held = false;
    addEventListener("touchstart", (e) => ((touching = true), (first = true), (held = false), (startY = e.touches[0].clientY)), { passive: true });
    addEventListener(
      "touchmove",
      (e) => {
        const dy = startY - e.touches[0].clientY;
        if (first && Math.abs(dy) > 2 && e.touches.length === 1 && !root.classList.contains("is-intro") && !root.classList.contains("is-menu-open")) {
          first = false;
          const passage = !playing && autoPassage(progress(), Math.sign(dy), true);
          if (passage) {
            held = true;
            runPassage(passage, Math.sign(dy));
          }
        }
        if ((held || playing) && e.cancelable) e.preventDefault();
      },
      { passive: false }
    );
    const lift = (e) => {
      touching = e.touches.length > 0;
      rest();
    };
    addEventListener("touchend", lift, { passive: true });
    addEventListener("touchcancel", lift, { passive: true });
  }
  // End / Home go all the way, straight through the passages
  let jumping = 0;
  addEventListener("keydown", (e) => {
    if (e.key !== "End" && e.key !== "Home") return;
    clearTimeout(jumping);
    jumping = setTimeout(() => (jumping = 0), 2500);
  }, { capture: true });
  let byTouch = false;
  addEventListener("pointerdown", (e) => (byTouch = e.pointerType === "touch"), { passive: true, capture: true });
  addEventListener("wheel", () => (byTouch = false), { passive: true, capture: true });
  const rest = () => {
    clearTimeout(restTimer);
    restTimer = setTimeout(() => {
      const passage = !touching && autoPassage(progress(), direction);
      if (passage && !(direction > 0 && progress() < 0.02)) runPassage(passage, direction);
    }, 140);
  };

  // ── video ──
  let wanted = true; // false once the visitor has paused it
  let near = false;
  // The file is loaded and its decoder started while scene 2 stands still, otherwise the page stutters when the video opens
  let warm = false;
  const warmUp = () => {
    if (warm) return;
    warm = true;
    video.preload = "auto";
    video.play().then(() => near || video.pause()).catch(() => {});
    article.querySelectorAll(".detail-article__intro img, .detail-article__pop img").forEach((img) => {
      img.loading = "eager";
      img.decode().catch(() => {});
    });
  };
  const syncVideo = () => (near && wanted ? video.play().catch(() => {}) : video.pause());
  const label = () => {
    play.classList.toggle("is-playing", !video.paused);
    play.setAttribute("aria-label", video.paused ? "Phát video" : "Tạm dừng video");
  };
  const toggle = () => {
    wanted = video.paused;
    syncVideo();
  };
  video.addEventListener("play", label);
  video.addEventListener("pause", label);
  play.addEventListener("click", toggle);
  box.addEventListener("click", toggle); // the button trails behind the mouse

  // The button rests in the middle of the visible video. Once the film is full-grown it runs after the mouse, a little late;
  // the pointer itself stays visible
  const at = { x: 0, y: 0, scale: 0 }; // resting place
  let reach = 0; // px from the left that belong to the full-grown film: only over it the button runs after the mouse
  const lag = { x: 0, y: 0 }; // current distance from the resting place
  let mouse = null;
  let gliding = 0;
  const placeButton = () =>
    (play.style.transform = `translate3d(${at.x + lag.x}px, ${at.y + lag.y}px, 0) translate(-50%, -50%) scale(${at.scale})`);
  const glide = () => {
    const over = mouse && mouse.x < reach;
    const goal = over ? { x: mouse.x - at.x, y: mouse.y - at.y } : { x: 0, y: 0 };
    lag.x += (goal.x - lag.x) * 0.085;
    lag.y += (goal.y - lag.y) * 0.085;
    const still = Math.abs(goal.x - lag.x) + Math.abs(goal.y - lag.y) < 0.3;
    if (still) Object.assign(lag, goal);
    placeButton();
    gliding = still ? 0 : requestAnimationFrame(glide);
  };
  const follow = () => (gliding ||= requestAnimationFrame(glide));
  if (matchMedia("(hover: hover)").matches && !calm) {
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const top = stage.getBoundingClientRect().top;
      mouse = { x: e.clientX, y: e.clientY - top };
      if (at.scale > 0 && near) follow();
    }, { passive: true });
    root.addEventListener("pointerleave", () => {
      mouse = null;
      follow();
    });
  }

  // ── nav + bar ──
  // The nav comes in with the first scene and stays (scss/_detail-nav.scss). Phones: it hides while scrolling down and comes back while
  // scrolling up, together with the bar at the foot of the screen (nominee, category, vote, share)
  const article = document.querySelector(".detail-article");
  const bar = article.querySelector(".detail-bar");
  let shown = false; // brought back by scrolling up
  let lastTop = 0;
  let travel = 0; // px in the current direction
  const drawBars = () => {
    const header = document.querySelector(".site-header");
    if (!header) return;
    const top = article.getBoundingClientRect().top;
    const moved = lastTop - top; // > 0: scrolling down
    lastTop = top;
    if (moved * travel < 0) travel = 0;
    travel += moved;
    if (root.classList.contains("is-menu-open")) return;
    if (travel > 12) shown = false;
    else if (travel < -28) shown = true;
    const p = progress();
    header.parentElement.classList.toggle("is-nav-on", stage.classList.contains("is-in") && (!phone.matches || shown || p < 0.03));
    // the bar stays away from the opening scene, the other nominees and the footer
    bar.classList.toggle("is-on", shown && p > 1.55 && article.getBoundingClientRect().bottom > innerHeight * 0.6);
  };
  // Parallax and growing pictures: css scroll timelines do it (scss: detailParallax, detailPop); browsers without them get it here
  const scripted = !calm && !CSS.supports("animation-timeline: view()");
  const frames = [...article.querySelectorAll(".detail-article__photo, .detail-article__side, .detail-article__portrait, .detail-article__pop")];
  const rows = article.querySelectorAll(".detail-article__row");
  const drawPictures = () => {
    rows.forEach((row) => row.style.setProperty("--gone", clamp(1 - row.getBoundingClientRect().bottom / innerHeight)));
    frames.forEach((el) => {
      const img = el.querySelector("img");
      const pop = el.matches(".detail-article__pop");
      if (el.matches(".detail-article__side") && !phone.matches) img.style.transform = ""; // pinned beside a text: stands still
      const box = el.getBoundingClientRect();
      if (box.bottom < -100 || box.top > innerHeight + 100) return;
      if (pop) {
        const frame = el.firstElementChild;
        const t = phone.matches ? clamp((innerHeight - box.top) / (innerHeight * 0.7)) : clamp(1 - box.top / innerHeight);
        const small = parseFloat(getComputedStyle(frame).getPropertyValue("--small"));
        frame.style.transform = `translate3d(0, ${(1 - t) * 35}%, 0) scale(${small + (1 - small) * t})`;
        return; // covered by the next row, so the picture itself stands still
      }
      if (el.matches(".detail-article__side") && !phone.matches) return;
      const at01 = clamp((innerHeight - box.top) / (innerHeight + box.height));
      img.style.transform = `translate3d(0, ${(at01 * 2 - 1) * 9.6}%, 0)`;
    });
  };

  // ── coloured screens of the article ── the empty colour comes up; once it covers 70% of the window its contents run in from top to
  // bottom, the screen stands still for a moment (scss: __hold) and then leaves, its contents faster than the colour (scss: detailHurry). One that is taller than the window is pinned by its lower edge
  // Large quotes: the whole text rises row by row, faint; while the screen is pinned, scrolling darkens it word by word (and back)
  const FAINT = 0.15;
  const inkWords = (text) => {
    const words = [];
    [...text.childNodes].forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      const parts = node.textContent.split(/(\s+)/).filter(Boolean).map((part) => {
        if (!part.trim()) return " ";
        const word = document.createElement("span");
        word.className = "reveal-mask reveal-word";
        word.append(Object.assign(document.createElement("span"), { textContent: part }));
        word.style.opacity = FAINT;
        words.push(word);
        return word;
      });
      node.replaceWith(...parts);
    });
    return words;
  };
  const drawInk = ({ el, hold, words }) => {
    const pin = parseFloat(el.style.top) || 0;
    const way = hold.offsetHeight - el.offsetHeight; // px it stands still
    const t = clamp((pin - hold.getBoundingClientRect().top) / (way * 0.85)); // the rest of the way: time to look at the whole
    const front = t * (words.length + 4); // four words are on their way at a time
    words.forEach((word, i) => {
      const dark = `${+(FAINT + (1 - FAINT) * clamp((front - i) / 4)).toFixed(2)}`;
      if (word.style.opacity !== dark) word.style.opacity = dark;
    });
  };
  const q = (el, names) => names.map(([name, kind, wait]) => [el.querySelector(name), kind, wait]).filter(([found]) => found);
  const covers = [...article.querySelectorAll(".detail-article__hold")].map((hold) => {
    const el = hold.firstElementChild;
    if (hold.matches(".detail-article__hold--quote")) {
      const words = calm ? null : inkWords(el.querySelector("p"));
      return { el, hold, words, start: sequence(q(el, [["p", () => riseWords(words), 0], ["footer", "blocks", 700]])) };
    }
    const start = sequence(q(el, [[".detail-article__kicker", "lines", 0], [".detail-article__title", "words", 160], [".detail-article__lead", "lines", 750], [".detail-article__portrait", "unveil", 350]]));
    return { el, start, hold };
  });
  const pinCovers = () => covers.forEach(({ el }) => (el.style.top = `${Math.min(0, Math.round(screenStep()) - el.offsetHeight)}px`));
  pinCovers();
  if ("ResizeObserver" in window) {
    const sizes = new ResizeObserver(pinCovers);
    covers.forEach(({ el }) => sizes.observe(el));
  }
  addEventListener("resize", pinCovers);
  const drawCovers = () => {
    covers.forEach((cover) => {
      const { el, start, hold } = cover;
      if (cover.words) drawInk(cover);
      if (scripted) el.style.setProperty("--gone", clamp(1 - hold.getBoundingClientRect().bottom / innerHeight));
      const { top, bottom } = el.getBoundingClientRect();
      if (bottom < 0) start(true); // jumped over
      else if (top <= innerHeight * 0.3) start();
    });
  };

  // ── iPhone: status bar and address bar stay white ── Safari 26+ colours both after the pinned or fixed box it finds a few px inside
  // that edge of the window and keeps the colour afterwards: the green of the coloured screens got stuck. So there always is a white one
  if (CSS.supports("-webkit-touch-callout", "none")) {
    ["top", "bottom"].forEach((side) => {
      const edge = document.createElement("i");
      edge.className = `detail-edge detail-edge--${side}`;
      edge.setAttribute("aria-hidden", "true");
      document.body.append(edge);
    });
  }

  // ── drawing ──
  const show = (el, opacity) => {
    el.style.opacity = opacity;
    el.style.visibility = opacity > 0 ? "" : "hidden";
  };
  const focus = Object.fromEntries(["x", "y"].map((axis) => [axis, parseFloat(getComputedStyle(bg).getPropertyValue(`--focus-${axis}`)) / 100 || 0.4]));
  let last = "";
  let goneTimer = 0;
  const draw = () => {
    drawBars();
    drawCovers();
    if (scripted) drawPictures();
    const height = stage.offsetHeight;
    const width = stage.offsetWidth;
    const p = progress();
    const key = `${p.toFixed(4)} ${height} ${width}`;
    if (key === last) return;
    last = key;

    if (Math.abs(p - lastP) > 0.0005) {
      direction = p > lastP ? 1 : -1;
      lastP = p;
      if (!playing && !touching && !jumping && !root.classList.contains("is-intro")) {
        const passage = autoPassage(p, direction);
        if (passage) byTouch ? rest() : runPassage(passage, direction);
      }
    }
    if (p > steps() + 0.2) return; // the scenes are out of sight
    const seg = (a, b) => clamp((p - a) / (b - a));

    const mob = phone.matches;
    // scene 1 leaves to the left as one group: big rows and scroll hint
    const leave = smooth(seg(0, 0.75));
    [awards, hint].forEach((el) => {
      el.style.transform = `translate3d(${-leave * width * 1.05}px, 0, 0)`;
      el.style.visibility = leave < 1 ? "" : "hidden";
    });
    show(shade, 1 - leave);

    // scene 2: the block pushes, the photo gives way until it fills what is left; the face stays in the middle of its part
    const push = smooth(seg(0.55, 1.5));
    info.style.transform = mob ? `translate3d(0, ${(1 - push) * 100}%, 0)` : `translate3d(${(1 - push) * 100}%, 0, 0)`;
    info.style.visibility = push ? "visible" : "hidden";
    const room = mob ? { w: width, h: height - info.offsetHeight } : { w: width - info.offsetWidth, h: height };
    const pic = { x: photo.offsetLeft, y: photo.offsetTop, w: photo.offsetWidth, h: photo.offsetHeight };
    const size = Math.min(1, Math.max(room.w / pic.w, room.h / pic.h) * 1.004);
    const fit = (start, length, space, face, place = 0.47) => Math.min(-start * size, Math.max(space - (start + length) * size, space * place - face * size));
    const x = fit(pic.x, pic.w, room.w, focus.x * width);
    const y = fit(pic.y, pic.h, room.h, focus.y * height, mob ? 0.6 : 0.47);
    // scene 3: the colour goes on until it covers everything, the photo keeps giving way
    const spread = smooth(seg(1.8, 2.6));
    const [gx, gy] = mob ? [0, -spread * room.h * 0.5] : [-spread * room.w * 0.5, 0];
    bg.style.transform = push ? `translate3d(${x * push + gx}px, ${y * push + gy}px, 0) scale(${1 + (size - 1) * push})` : "";
    flood.style.visibility = spread ? "visible" : "hidden";
    flood.style.transform = mob ? `translate3d(0, ${room.h * (1 - spread)}px, 0)` : `translate3d(${room.w * (1 - spread)}px, 0, 0)`;

    if (p > 1.22) info.classList.add("is-rows");
    else if (p < 0.9) info.classList.remove("is-rows");
    if (p > 1.64 && direction > 0) info.classList.add("is-out");
    else if (p < 1.64 || (p < 1.9 && direction < 0)) info.classList.remove("is-out");

    if (p > 0.02) warmUp();

    const grown = seg(1.8, 3.3);
    const k = grown > 0.998 ? 1 : grown; // share of the screen that belongs to the video; browsers round scroll positions, so the passage may end a hair early
    const above = mob ? video.offsetTop : 0;
    panel.style.transform = k ? `translate3d(0, ${above * k}px, 0) scale(${1 - k})` : "";
    panel.style.visibility = k < 1 ? "" : "hidden";
    // what cannot be seen any more is not drawn either: every line of the text is a layer of its own
    const out = info.classList.contains("is-out");
    if (!out) {
      clearTimeout(goneTimer);
      goneTimer = 0;
      info.classList.remove("is-gone");
    } else goneTimer ||= setTimeout(() => info.classList.add("is-gone"), 2000); // once the last line has left
    photo.style.visibility = spread < 1 ? "" : "hidden";

    // the video keeps its size, the credits slide over it: left half on desktop.
    // Phones: the 16:9 video and the credits under it are one sheet that grows; the names run in once it is full.
    // The video ends right below the nav: the block of scene 2 sinks by the same amount, so that their corners keep touching
    const moved = mob ? 0 : seg(3.7, 4.7);
    const c = moved > 0.998 ? 1 : moved < 0.002 ? 0 : moved;
    const film = mob ? video.offsetHeight : height;
    const part = 1 - c * 0.5;
    box.style.transform = `scale(${k})`;
    box.style.clipPath = mob ? `inset(0 0 ${height - above - film}px 0)` : ""; // desktop: the credits lie over the other half
    video.style.transform = c ? `translate3d(${-c * 24.6}%, 0, 0)` : "";
    credits.style.transform = mob ? `scale(${k})` : `translate3d(${(1 - c) * 100}%, 0, 0)`;
    credits.style.visibility = (mob ? k : c) ? "visible" : "hidden";
    if (mob ? k > 0.97 : c > 0.4) credits.classList.add("is-in");
    else if (mob ? k < 0.94 : c < 0.05) credits.classList.remove("is-in");

    reach = !mob && k === 1 && p < steps() - 1.5 ? width * part : 0;
    const left = width * (1 - k);
    const top = height * (1 - k);
    at.x = (left + (mob ? width : width * part)) / 2;
    at.y = (top + (mob ? top + (2 * above + film) * k : height)) / 2;
    // phones: no button while the video grows, it fades in once the video is almost full
    const ripe = mob ? smooth(clamp((k - 0.88) / 0.12)) : 1;
    at.scale = mob ? 1 : clamp(k * 3);
    play.style.opacity = ripe;
    play.style.pointerEvents = ripe < 0.5 ? "none" : "";
    box.style.visibility = play.style.visibility = k ? "visible" : "hidden";
    if (mouse && k) follow();
    placeButton();
    const inSight = k > 0.1 && p < steps() - 1.02; // covered by the article
    if (inSight !== near) {
      near = inSight;
      syncVideo();
    }
  };
  let queued = 0;
  const update = () => (queued ||= requestAnimationFrame(() => ((queued = 0), draw())));
  onPageScroll(update);
  addEventListener("resize", update);
  document.addEventListener("htmlModulesLoaded", () => ((last = ""), update()));
  new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ["class"] }); // menu opened / closed
  draw();

  // ── texts of the article appear when they are reached ──
  const a = (names) => names.split(" ").map((name) => `.detail-article__${name}`).join(", ");
  reveal(article, {
    words: `${a("heading quote")}, .detail-article__facts h4`,
    lines: ".detail-article__text p",
    blocks: ".detail-article__facts li, .detail-article__press h3, .detail-article__press li"
  });

  const others = document.querySelector(".detail-others");
  if (others) reveal(others, { words: ".detail-others__title", blocks: ".detail-others__item" });

  // ── sharing ── (Figma 1032:3317) phones open the share sheet of the system (Facebook, Zalo, messages…), elsewhere the link is copied
  // (one listener for all: the nav is loaded later)
  const tips = new Map();
  document.addEventListener("click", async (e) => {
    const button = e.target.closest("[data-share]");
    if (!button) return;
    const group = button.parentElement.closest(".detail-page__cta, .site-nominee__cta");
    const url = location.origin + location.pathname;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        return void (await navigator.share({ title: document.title, url }));
      } catch (error) {
        if (error.name === "AbortError") return; // closed by the visitor
      }
    }
    let text = "Đã sao chép liên kết";
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      text = "Không sao chép được";
    }
    group.querySelector(".detail-page__tip").textContent = text;
    group.classList.add("is-tip");
    clearTimeout(tips.get(group));
    tips.set(group, setTimeout(() => group.classList.remove("is-tip"), 1800));
  });

  // ── opening ──
  // Works with any photo: it comes up dim, a wide light opens from the face (--focus-x/y) over the whole picture
  // then the texts run in (times: scss, "opening").
  // phones: the two big rows take the full width between the margins
  const fitAwards = () => {
    awards.style.fontSize = "";
    if (!phone.matches) return;
    const room = stage.clientWidth - 2 * parseFloat(getComputedStyle(awards).left);
    awards.style.fontSize = `${(parseFloat(getComputedStyle(awards).fontSize) * room) / awards.offsetWidth}px`;
  };
  fitAwards();
  document.fonts?.ready.then(fitAwards);
  addEventListener("resize", fitAwards);

  if (!root.classList.contains("is-intro")) return stage.classList.add("is-in"), drawBars();
  const veil = document.createElement("div");
  veil.className = "detail-page__veil";
  bg.append(veil);
  const unlock = lockScroll();
  lenis?.stop();
  photo.decode().catch(() => {}).then(() => {
    loader.step("data");
    loader.step("art");
  });
  loader.full.then(() => {
    root.classList.add("is-hero-open");
    setTimeout(() => {
      stage.classList.add("is-in");
      drawBars();
    }, 850);
    setTimeout(() => {
      root.classList.remove("is-intro", "is-hero-open");
      veil.remove();
      unlock();
      lenis?.resize();
      lenis?.start();
    }, 2700);
  });
};
