/**
 * ranking.js — Zone 1 of the voting hero: one list with all categories (Figma 1240:5025, phones 1294:17308).
 *
 * The bar above the list always names the category that the list has reached; this one shows its top 5, the ones below it only
 * their name. The list moves in steps: a turn of the wheel or a swipe brings the next category right under the bar and opens it, so
 * its nominees are always there from the first one on. Only a category that is longer than the view ("Xem thêm") scrolls freely.
 * Categories that have been passed stay open above the view, but back at their top 5: "Xem thêm" lasts as long as one is in view.
 */
import { scramble } from "../shared/scramble.js";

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
export const nomineeRanking = ({ area, list, name, thumb }, categories, nomineesOf, pick, live) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let now = -1;

  const sections = categories.map((category) => {
    const el = make("section", "hero-vote__rank-section");
    const title = make("h3", "hero-vote__rank-title");
    const link = make("button", "hero-vote__rank-link", { type: "button", textContent: category });
    link.setAttribute("aria-label", `Tới hạng mục ${category}`);
    link.addEventListener("click", () => pick(category));
    title.append(link);

    let shut = () => {}; // back to the top 5 at once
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
      shut = () => {
        if (!rest.classList.contains("is-open")) return;
        rest.style.transition = "none";
        showAll(false);
        rest.getBoundingClientRect(); // takes effect before the transition is back
        rest.style.transition = "";
      };
      body.append(rest, more);
    }
    el.append(title, body);
    return { category, el, title, body, shut };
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
    const offset = list.scrollTop - sections[i].el.offsetTop;
    if (changed) sections[now]?.shut();
    now = i;
    sections.forEach(({ el, title, body }, k) => {
      el.classList.toggle("is-open", k <= i);
      title.inert = k <= i; // the bar has its name
      body.inert = k > i;
    });
    fit();
    const place = sections[i].el.offsetTop + (jump ? 0 : offset); // the one above may have become shorter
    if (Math.abs(list.scrollTop - place) > 1) list.scrollTop = place;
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
  };

  const look = () => {
    // a name counts as reached when half of it has gone under the bar
    const line = list.scrollTop + sections[0].title.offsetHeight / 2;
    open(Math.max(0, sections.findLastIndex(({ el }) => el.offsetTop <= line)));
    drawThumb();
  };
  // Free scrolling has come to rest with the first nominees of a category cut off: back to its beginning
  let rest = 0;
  let touching = false;
  const settle = () => {
    clearTimeout(rest);
    if (touching) return;
    rest = setTimeout(() => {
      const { el } = sections[now];
      if (el.offsetHeight <= list.clientHeight && Math.abs(list.scrollTop - el.offsetTop) > 1) list.scrollTo({ top: el.offsetTop, behavior: still.matches ? "auto" : "smooth" });
    }, 140);
  };
  list.addEventListener("scroll", () => (look(), settle()), { passive: true });

  // ── steps ──
  const step = (way) => {
    const i = now + way;
    if (i >= 0 && i < sections.length) open(i, true);
  };
  // more of a long category in that direction?
  const hasRoom = (way) => {
    const { offsetTop, offsetHeight } = sections[now].el;
    if (offsetHeight <= list.clientHeight) return false;
    return way > 0 ? list.scrollTop < offsetTop + offsetHeight - list.clientHeight - 1 : list.scrollTop > offsetTop + 1;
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
      const free = hasRoom(way) && list.contains(e.target);
      const since = performance.now() - stepped;
      const again = since > 380 && (size > before * 1.4 + 4 || (size === before && size >= 50));
      const held = busy && !again;
      before = size;
      clearTimeout(quiet);
      quiet = setTimeout(() => ((busy = false), (before = 0)), 140);
      busy = true;
      if (free && since > 380) return;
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
    step(Math.sign(way));
  }, { passive: false });
  ["touchend", "touchcancel"].forEach((type) => list.addEventListener(type, () => ((touching = false), (from = null), settle()), { passive: true }));

  new ResizeObserver(() => {
    fit();
    drawThumb();
  }).observe(list);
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
