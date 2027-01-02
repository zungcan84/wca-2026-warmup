/**
 * ranking.js — Zone 1 of the voting hero: the ranking, one list with all categories (Figma 1240:5025, phones 1294:17308).
 *
 * The bar above the list always names the category that the list has reached; this one shows its top 5, the ones below it only
 * their name. The list moves in steps: a turn of the wheel or a swipe brings the next category right under the bar and opens it, so
 * its nominees are always there from the first one on. A category that has been unfolded ("Xem thêm") scrolls freely instead: all of
 * it passes by, down into the next one and back up again, and it stays unfolded until "Thu gọn".
 *
 * rankPanel = what the pages use; nomineeRanking = the list in it; foldIcon = its icon.
 */
import { CATEGORIES, nomineesOf } from "./nominees.js";
import { scramble } from "./scramble.js";

// ══ Panel ══
// Zone 1 (ranking) with everything around its list: folds to a strip on desktop, comes up as a sheet from the
// bottom of the screen on phones, follows the category that the page shows. Used by the home page (hero.js) and the list of all
// nominees (js/list/list.js); both have the same .hero-vote__side in their HTML.
export const isNarrow = () => matchMedia("(max-width: 767px), (max-width: 1199px) and (orientation: portrait)");

/**
 * category(): the one to show while the grid has none · pick(category): its name was clicked · busy(): the page is on its way to a
 * category, do not follow · onFold(): the layout is in transition from now on
 */
export const rankPanel = ({ hero, grid, narrow, category, pick, busy, onFold }) => {
  const $ = (name) => hero.querySelector(`.hero-vote__${name}`);
  const rank = $("rank");
  const isOpen = () => hero.classList.contains("is-rank-open");

  // the wheel over it moves its list and never the nominees
  const ranking = nomineeRanking(
    { area: rank, list: $("rank-list"), name: $("rank-now"), thumb: $("rank-thumb") },
    CATEGORIES,
    nomineesOf,
    pick,
    () => hero.classList.contains(narrow.matches ? "is-rank-open" : "is-folded") === narrow.matches
  );
  // it follows when the page comes to another category
  const syncCategory = () => {
    if (busy() || isOpen()) return;
    ranking.go(grid.current()?.category || category());
  };

  const foldButton = $("fold-btn");
  const unfoldButton = $("unfold");
  const drawFoldIcon = foldIcon($("fold-icon"));
  const syncRank = (atOnce) => {
    const folded = hero.classList.contains("is-folded");
    const open = narrow.matches ? isOpen() : !folded;
    foldButton.setAttribute("aria-expanded", open);
    foldButton.setAttribute("aria-label", open ? "Thu gọn bảng xếp hạng" : "Mở bảng xếp hạng");
    drawFoldIcon(open || narrow.matches, atOnce === true); // phones: the same icon turns over
    foldButton.inert = folded;
    unfoldButton.inert = !folded;
    $("rank-body").inert = !open;
  };
  let closing = 0;
  const openRanking = (on) => {
    if (!narrow.matches || on === isOpen()) return;
    // the sheet ends at the bottom of the screen, wherever its bar stands
    if (on) hero.style.setProperty("--rank-top", `${rank.getBoundingClientRect().top - (document.querySelector(".site-header")?.offsetHeight || 0)}px`);
    clearTimeout(closing);
    if (on) hero.classList.add("is-rank-live");
    else closing = setTimeout(() => hero.classList.remove("is-rank-live"), 900); // --fold
    hero.classList.toggle("is-rank-open", on);
    document.documentElement.classList.toggle("is-rank-open", on); // dims the nav as well
    syncRank();
    if (!on) syncCategory();
  };
  const fold = (on) => {
    grid.setColumns(on ? 5 : 4, () => hero.classList.toggle("is-folded", on));
    syncRank();
    onFold?.();
  };
  foldButton.addEventListener("click", () => (narrow.matches ? openRanking(!isOpen()) : fold(true)));
  unfoldButton.addEventListener("click", () => fold(false));
  $("rank-now").addEventListener("click", () => (narrow.matches ? openRanking(!isOpen()) : pick(ranking.current())));
  $("veil").addEventListener("click", () => openRanking(false));
  document.addEventListener("click", (e) => e.target.closest(".site-header") && openRanking(false));
  document.addEventListener("keydown", (e) => e.key === "Escape" && openRanking(false));
  // nothing moves behind the open list
  ["wheel", "touchmove"].forEach((type) => [$("veil"), $("rank-head")].forEach((el) => el.addEventListener(type, (e) => narrow.matches && e.cancelable && e.preventDefault(), { passive: false })));
  // the layout changes between desktop and phone: unfolded and closed
  narrow.addEventListener("change", () => {
    grid.setColumns(4, () => hero.classList.remove("is-folded", "is-rank-open", "is-rank-live"));
    document.documentElement.classList.remove("is-rank-open");
    syncRank(true);
    ranking.refresh();
  });
  syncRank(true);

  return { ranking, syncCategory, openRanking };
};

// ══ List ══
const TOP = 5; // nominees shown per category; the rest comes with "Xem thêm"
const OPEN = { duration: 550, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" };

const short = (n) => (n < 1000 ? String(n) : `${+(n / 1000).toFixed(1)}k`);
const make = (tag, className, props = {}) => Object.assign(document.createElement(tag), { className, ...props });

const makeRow = (nominee, i) => {
  const el = make("a", "hero-vote__row", { href: nominee.link });
  const info = make("span", "hero-vote__row-info");
  const votes = make("span", "hero-vote__row-votes", { textContent: `${short(nominee.votes)} VOTE` });
  votes.append(make("img", "", { src: `skin/hero-vote/rank-${nominee.trend}.svg`, alt: nominee.trend === "up" ? "tăng hạng" : "giảm hạng" }));
  info.append(make("span", "hero-vote__row-name", { textContent: nominee.name }), votes);
  el.append(make("span", "hero-vote__row-no", { textContent: i + 1 }), info);
  return el;
};

const makeRows = (nominees, from, className) => {
  const ol = make("ol", className, { start: from + 1 });
  ol.append(
    ...nominees.map((nominee, i) => {
      const li = make("li", "");
      li.append(makeRow(nominee, from + i));
      return li;
    })
  );
  return ol;
};

/** parts: { area, list, name, thumb } · pick(category): its name was clicked · live(): the list can be seen, so it takes the wheel */
const nomineeRanking = ({ area, list, name, thumb }, categories, nomineesOf, pick, live) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let now = -1;

  const sections = categories.map((category) => {
    const el = make("section", "hero-vote__rank-section");
    const title = make("h3", "hero-vote__rank-title");
    const link = make("button", "hero-vote__rank-link", { type: "button", textContent: category });
    link.setAttribute("aria-label", `Tới hạng mục ${category}`);
    link.addEventListener("click", () => pick(category));
    title.append(link);

    let unfolded = () => false; // all nominees shown, not only the top 5
    const nominees = nomineesOf(category);
    const body = make("div", "hero-vote__rank-rows");
    body.append(makeRows(nominees.slice(0, TOP), 0, "hero-vote__top-rows"));
    if (nominees.length > TOP) {
      // the rows after the top 5 roll open and shut: height in _hero-vote.scss, out of reach for keyboard and screen readers while shut
      const rest = make("div", "hero-vote__roll");
      const inner = make("div", "");
      inner.append(makeRows(nominees.slice(TOP), TOP, ""));
      rest.append(inner);
      const more = make("button", "hero-vote__row hero-vote__rank-more", { type: "button" });
      const label = make("span", "hero-vote__row-name");
      const box = make("span", "hero-vote__row-no");
      box.append(make("img", "", { src: "skin/hero-vote/chevron-more.svg", alt: "" }));
      more.append(box, label);
      const showAll = (on) => {
        rest.classList.toggle("is-open", on);
        rest.inert = !on;
        more.setAttribute("aria-expanded", on);
        label.textContent = on ? "Thu gọn" : "Xem thêm";
        more.setAttribute("aria-label", on ? `Chỉ xem top ${TOP}: ${category}` : `Xem thêm ${nominees.length - TOP} đề cử: ${category}`);
      };
      more.addEventListener("click", () => {
        const on = more.getAttribute("aria-expanded") !== "true";
        showAll(on);
        // closing above the view would leave the reader somewhere further down: back to the first nominee
        if (!on && list.scrollTop > el.offsetTop) list.scrollTo({ top: el.offsetTop, behavior: still.matches ? "auto" : "smooth" });
      });
      showAll(false);
      unfolded = () => rest.classList.contains("is-open");
      body.append(rest, more);
    }
    el.append(title, body);
    return { category, el, title, body, unfolded };
  });
  const end = make("div", "hero-vote__rank-end"); // so that the last name can reach the bar as well
  list.replaceChildren(...sections.map(({ el }) => el), end);

  // own scrollbar: categories open on the way, a real one would jump
  const drawThumb = () => {
    const { el } = sections[now];
    const within = Math.min(1, Math.max(0, (list.scrollTop - el.offsetTop) / (el.offsetHeight || 1)));
    const done = Math.min(1, (now + within) / (sections.length - 1));
    thumb.style.transform = `translateY(${(done * (thumb.parentElement.offsetHeight - thumb.offsetHeight)).toFixed(1)}px)`;
  };
  // empty room under the last name or nominee, for the way out of the section (--rest in _hero-vote.scss)
  const drawRest = () => {
    const { offsetTop, offsetHeight } = sections.at(-1).el;
    const rest = Math.max(0, list.clientHeight - (offsetTop + offsetHeight - list.scrollTop));
    area.parentElement.style.setProperty("--rest", `${rest}px`);
  };
  const fit = () => {
    const { offsetHeight } = sections.at(-1).el;
    end.style.height = `${Math.max(0, list.clientHeight - offsetHeight)}px`;
  };

  // category i is the one in view; jump: the list goes to its beginning. Whatever changes its place glides there.
  const open = (i, jump) => {
    const first = now === -1;
    if (i === now && !jump) return;
    const before = first || still.matches ? null : sections.map(({ el }) => el.getBoundingClientRect().top);
    const opened = i > now;
    const changed = i !== now;
    now = i;
    sections.forEach(({ el, title, body }, k) => {
      el.classList.toggle("is-open", k <= i);
      title.inert = k <= i; // the bar has its name
      body.inert = k > i;
    });
    fit();
    if (jump) list.scrollTop = sections[i].el.offsetTop;
    if (before && list.offsetHeight) {
      const { top, bottom } = list.getBoundingClientRect();
      sections.forEach(({ el }, k) => {
        el.getAnimations().forEach((animation) => animation.id === "rank" && animation.cancel());
        const to = el.getBoundingClientRect().top;
        const way = before[k] - to;
        if (Math.abs(way) < 1 || Math.min(before[k], to) > bottom || Math.max(before[k], to) + el.offsetHeight < top) return;
        el.animate([{ transform: `translateY(${way}px)` }, { transform: "none" }], { ...OPEN, id: "rank" });
      });
      if (opened) sections[i].body.animate([{ opacity: 0 }, { opacity: 1 }], OPEN);
    }
    if (changed) {
      const to = sections[i].category;
      name.setAttribute("aria-label", `Hạng mục ${to}`);
      if (first) name.textContent = to;
      else scramble([{ el: name, to }], { hold: 80, settle: 260, step: 35 });
    }
    drawThumb();
    drawRest();
  };

  const look = () => {
    // a name counts as reached when half of it has gone under the bar
    const line = list.scrollTop + sections[0].title.offsetHeight / 2;
    const reached = () => Math.max(0, sections.findLastIndex(({ el }) => el.offsetTop <= line));
    // on the way down one at a time: each one that opens moves the names below it away
    while (reached() > now) open(now + 1);
    open(reached());
    drawThumb();
    drawRest();
  };
  // Free scrolling has come to rest with the first nominees of a category cut off: back to its beginning
  let rest = 0;
  let touching = false;
  const settle = () => {
    clearTimeout(rest);
    if (touching) return;
    rest = setTimeout(() => {
      const { el, unfolded } = sections[now];
      if ((!unfolded() || list.scrollTop < el.offsetTop) && Math.abs(list.scrollTop - el.offsetTop) > 1) list.scrollTo({ top: el.offsetTop, behavior: still.matches ? "auto" : "smooth" });
    }, 140);
  };
  list.addEventListener("scroll", () => (look(), settle()), { passive: true });

  // ── steps ──
  const step = (way) => {
    const i = now + way;
    if (i >= 0 && i < sections.length) open(i, true);
  };
  // an unfolded category in that direction: no steps, all of it goes past
  const hasRoom = (way) => {
    const { el, unfolded } = sections[now];
    if (unfolded() && (way > 0 || list.scrollTop > el.offsetTop + 1)) return true;
    return way < 0 && !!sections[now - 1]?.unfolded();
  };

  // One step per turn. The run-out of a trackpad gets weaker and does not count; a wheel that keeps turning does.
  let quiet = 0;
  let busy = false;
  let before = 0;
  let stepped = 0;
  area.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || !live() || !e.deltaY) return;
      const way = Math.sign(e.deltaY);
      const size = Math.abs(e.deltaY);
      const free = hasRoom(way);
      const since = performance.now() - stepped;
      const again = since > 380 && (size > before * 1.4 + 4 || (size === before && size >= 50));
      const held = busy && !again;
      before = size;
      clearTimeout(quiet);
      quiet = setTimeout(() => ((busy = false), (before = 0)), 140);
      busy = true;
      if (free && since > 380) {
        if (list.contains(e.target)) return;
        e.preventDefault(); // over the bar: nothing there that scrolls by itself
        return void (list.scrollTop += e.deltaY * (e.deltaMode ? 40 : 1));
      }
      e.preventDefault();
      if (held) return;
      stepped = performance.now();
      step(way);
    },
    { passive: false }
  );

  // a swipe: the first step at once, one more for every further stretch of the same swipe
  let from = null;
  list.addEventListener("touchstart", (e) => {
    touching = true;
    from = e.touches.length === 1 ? { y: e.touches[0].clientY, next: 24, free: null } : null;
  }, { passive: true });
  list.addEventListener("touchmove", (e) => {
    if (!from) return;
    const way = from.y - e.touches[0].clientY;
    if (from.free === null) from.free = hasRoom(Math.sign(way));
    if (from.free) return;
    if (e.cancelable) e.preventDefault();
    if (Math.abs(way) < from.next) return;
    from.y -= Math.sign(way) * from.next;
    from.next = 110;
    if (!hasRoom(Math.sign(way))) step(Math.sign(way)); // an unfolded one waits for the next swipe
  }, { passive: false });
  ["touchend", "touchcancel"].forEach((type) => list.addEventListener(type, () => ((touching = false), (from = null), settle()), { passive: true }));

  const sizes = new ResizeObserver(() => {
    fit();
    drawThumb();
    drawRest();
  });
  [list, ...sections.map(({ el }) => el)].forEach((el) => sizes.observe(el));
  open(0);

  return {
    current: () => sections[now].category,
    go(category) {
      const i = categories.indexOf(category);
      if (i >= 0 && i !== now) open(i, true);
    },
    refresh: () => open(now, true)
  };
};

// ══ Icon ══
// Icon that folds and opens the ranking of the voting hero (Figma 1240:8803): a bar and an arrow that points at it.
// To open, the same icon the other way round. Redrawn along the arrow: it runs into the bar, the bar crosses to the other side and
// the arrow comes out of it again, now pointing there. Opening plays the same backwards. As long as the ranking takes to move
// (--fold in _hero-vote.scss).
const TIME = 800;
const BAR = 5; // x of the bar, in a box of 20; on the other side 15
const TIP = 8.34; // x of the tip of the arrow
const END = 17; // and of its other end
const HEAD = 3.335;

const clamp = (t) => Math.min(1, Math.max(0, t));
const ease = (t) => ((t = clamp(t)), t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const line = (name, parent) => parent.appendChild(document.createElementNS("http://www.w3.org/2000/svg", name));
const put = (el, points, opacity = 1) => {
  el.setAttribute("points", points.map((p) => p.map((v) => v.toFixed(2)).join()).join(" "));
  el.setAttribute("opacity", opacity);
};

/** svg: empty <svg viewBox="0 0 20 20">. Returns set(open, atOnce): open = the ranking is open, so the icon folds it */
const foldIcon = (svg) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const [bar, shaft, head] = [0, 0, 0].map(() => line("polyline", svg));

  // t: 0 = icon that folds, 1 = icon that opens
  const draw = (t) => {
    const second = t > 0.5;
    const x = (value) => (second ? 20 - value : value); // the second half is the mirror image of the first
    const a = ease((second ? 1 - t : t) / 0.42); // 0 = arrow out, 1 = gone into the bar
    const cross = BAR + (20 - 2 * BAR) * ease((t - 0.32) / 0.36);
    const home = x(BAR);
    const tip = TIP + (BAR - TIP) * a;
    const end = END + (BAR - END) * a;
    const size = HEAD * clamp((1 - a) / 0.35); // folds up at the bar
    const shift = (value) => x(value) + cross - home;
    put(bar, [[cross, 4], [cross, 16]]);
    put(shaft, [[shift(tip), 10], [shift(end), 10]], a < 1 ? 1 : 0);
    put(head, [[shift(tip + size), 10 - size], [shift(tip), 10], [shift(tip + size), 10 + size]], a < 1 ? 1 : 0);
  };

  let at = 0;
  let goal = 0;
  let last = 0;
  let raf = 0;
  const frame = (now) => {
    const step = last ? (now - last) / TIME : 0;
    last = now;
    at = goal > at ? Math.min(goal, at + step) : Math.max(goal, at - step);
    draw(at);
    raf = at === goal ? 0 : requestAnimationFrame(frame);
  };
  draw(0);
  return (open, atOnce) => {
    goal = open ? 0 : 1;
    if (atOnce || still.matches) {
      at = goal;
      draw(at);
    } else if (!raf && at !== goal) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
};
