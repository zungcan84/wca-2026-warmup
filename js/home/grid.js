/**
 * grid.js — Home: the nominees as a grid, all categories one below the other (Figma 907:11106).
 * It is section 2, reached when the page scrolls past the last nominee of the hero, and also the second view of "Kiểu trình bày":
 * then it takes the place of the hero at the top of the page, with the view bar above it (hero.js, .is-grid-view).
 */
import { onPageScroll } from "../shared/util.js";

const ROWS = 2; // shown per category; the rest comes with "Xem thêm đề cử"
const COLUMNS = 4; // next to the ranking; 5 when it is folded; phones: 2 columns with the same number of cards (_hero-vote.scss)
const FOLD = { duration: 800, easing: "cubic-bezier(0.65, 0, 0.35, 1)" }; // as the ranking folds: --fold and --ease
const TOP = 3; // places with a number on the photo

// Banner artwork per category. Only this one is designed so far; the others show their name on black until theirs arrive.
const BANNERS = { "Young Face powered by VPBank Prime": "assets/images/hero/banner-young-face.webp" };

const make = (tag, className, props = {}) => Object.assign(document.createElement(tag), { className, ...props });

const makeCard = (nominee, i) => {
  const el = make("article", "vote-card");
  const thumb = make("a", "vote-card__thumb", { href: nominee.link, tabIndex: -1 });
  thumb.setAttribute("aria-hidden", "true"); // the name below is the same link
  const img = make("img", "", { alt: "", loading: "lazy", decoding: "async", draggable: false });
  img.src = nominee.photo;
  thumb.append(img);
  if (i < TOP) thumb.append(make("span", "vote-card__no", { textContent: i + 1 }));

  const info = make("div", "vote-card__info");
  const name = make("h3", "vote-card__name");
  name.append(make("a", "", { href: nominee.link, textContent: nominee.name }));
  const cta = make("div", "vote-card__cta");
  cta.innerHTML = `<a class="wca-btn" href="${nominee.link}">
      <span class="wca-btn__icon"><img src="skin/cta-arrow-white.svg" width="24" height="24" alt="" /></span>
      <span class="wca-btn__label">Bình chọn</span>
    </a>
    <p class="vote-card__count"><img src="skin/hero-vote/heart.svg" width="24" height="24" alt="Lượt bình chọn" />${nominee.votes.toLocaleString("vi-VN")}</p>`;
  cta.querySelector("a").setAttribute("aria-label", `Bình chọn: ${nominee.name}`);
  info.append(name, make("p", "vote-card__desc", { textContent: nominee.desc }), cta);
  el.append(thumb, info);
  return { el, thumb, img, info };
};

const makeBanner = (category) => {
  const el = make("header", "vote-grid__banner");
  const art = BANNERS[category];
  if (art) {
    el.append(make("img", "vote-grid__art", { src: art, alt: "", loading: "lazy", decoding: "async" }), make("h2", "sr-only", { textContent: category }));
  } else {
    const title = make("div", "vote-grid__title");
    title.append(make("img", "", { src: "skin/header-logo-mob-wca26.svg", alt: "" }), make("h2", "", { textContent: category }));
    el.append(title);
  }
  return el;
};

// "Kiểu trình bày", in the same place as in the hero. Only in the grid view, not when the page has scrolled down to the grid.
const makeBar = () => {
  const el = make("div", "vote-grid__bar");
  el.innerHTML = `<div class="hero-vote__views" role="group" aria-label="Kiểu trình bày"><span>Kiểu trình bày</span><span class="hero-vote__views-icons">
      <button class="hero-vote__view hero-vote__view--ribbon" type="button" data-view="ribbon" aria-label="Dạng ribbon" aria-pressed="false"></button>
      <button class="hero-vote__view hero-vote__view--list" type="button" data-view="grid" aria-label="Dạng lưới" aria-pressed="true"></button>
    </span></div>`;
  return el;
};

export const nomineeGrid = (root, categories, nomineesOf) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let columns = COLUMNS;
  const shown = () => ROWS * columns;
  const sections = categories.map((category) => {
    const el = make("section", "vote-grid__section");
    el.dataset.category = category; // js/shared/opening.js
    const banner = makeBanner(category);
    const list = make("div", "vote-grid__list");
    const cards = nomineesOf(category).map(makeCard);
    list.append(...cards.map((card) => card.el));
    el.append(banner, list);

    const section = { category, el, banner, cards, open: false };
    const button = make("button", "vote-grid__more", { type: "button" });
    section.expand = (on, animate) => {
      section.open = on;
      cards.forEach((card, i) => (card.el.hidden = !on && i >= shown()));
      button.textContent = on ? "Thu gọn" : "Xem thêm đề cử";
      button.setAttribute("aria-expanded", on);
      if (!on || !animate || still.matches) return;
      cards.slice(shown()).forEach((card, i) => {
        card.el.classList.add("is-in");
        card.el.animate([{ opacity: 0, transform: "translateY(48px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: i * 45, easing: "cubic-bezier(0.19, 1, 0.22, 1)", fill: "backwards" });
      });
    };
    if (cards.length > shown()) {
      el.append(button);
      button.addEventListener("click", () => {
        const before = button.getBoundingClientRect().top;
        section.expand(!section.open, true);
        // rows above the button went away: keep it under the pointer
        if (!section.open) (document.documentElement.classList.contains("is-frame-scroll") ? document.querySelector(".home-layout") : window).scrollBy({ top: button.getBoundingClientRect().top - before, behavior: "instant" });
      });
    }
    section.expand(false);
    return section;
  });
  root.replaceChildren(makeBar(), ...sections.map((section) => section.el));

  // cards rise into place when the page scrolls to them
  if (!still.matches) {
    root.classList.add("is-rising");
    const seen = new IntersectionObserver(
      (entries) =>
        entries.forEach(({ isIntersecting, target }) => {
          if (!isIntersecting) return;
          target.classList.add("is-in");
          seen.unobserve(target);
        }),
      { rootMargin: "0px 0px -8% 0px" }
    );
    sections.forEach(({ cards }) => cards.forEach(({ el }) => seen.observe(el)));
  }

  // category at the upper part of the screen; null while the hero is still there
  const current = () => {
    const line = innerHeight * 0.45;
    return sections.findLast(({ el }) => el.getBoundingClientRect().top <= line) || null;
  };
  let last = null;
  const watchers = [];
  const look = () => {
    const now = current();
    if (now === last) return;
    last = now;
    watchers.forEach((tell) => tell(now));
  };
  onPageScroll(look);

  // Folding the ranking makes room for one more column. The widths grow with the page (padding-left in _hero-vote.scss); on top of
  // that every card moves from its old place to the new one: along its row, or, when it changes rows, out on one side and in on the other.
  // What the visitor was looking at stays at the same height. apply(): folds the ranking.
  const setColumns = (next, apply) => {
    const before = columns;
    const live = current() && !still.matches && next !== before;
    const top = document.querySelector(".site-header")?.offsetHeight || 0;
    const seen = ({ top: t, bottom }) => bottom > top && t < innerHeight;
    const all = sections.flatMap(({ cards }) => cards.map((card, k) => ({ el: card.el, k })));
    const old = new Map();
    let anchor = null;
    if (live) {
      all.forEach(({ el }) => {
        const box = !el.hidden && el.getBoundingClientRect();
        if (box && seen(box)) old.set(el, box);
      });
      if (root.firstElementChild.getBoundingClientRect().bottom <= top)
        anchor = sections.flatMap(({ banner, cards }) => [banner, ...cards.map(({ el }) => el)]).find((el) => !el.hidden && el.getBoundingClientRect().bottom > top + 1);
    }
    // a banner that is partly gone: its lower edge
    const height = () => anchor.getBoundingClientRect()[anchor.matches(".vote-card") ? "top" : "bottom"];
    const place = anchor && height();

    columns = next;
    root.style.setProperty("--columns", columns);
    sections.forEach((section) => section.open || section.expand(false));
    apply();
    if (!live) return;

    // keep the place while the heights above change
    let base = place;
    let last = scrollY;
    const hold = () => {
      if (!anchor) return;
      base -= scrollY - last; // scrolled by the visitor
      scrollBy({ top: height() - base, behavior: "instant" });
      last = scrollY;
    };
    hold();
    const end = performance.now() + FOLD.duration + 60;
    const follow = () => {
      hold();
      if (performance.now() < end) requestAnimationFrame(follow);
      else root.classList.remove("is-moving");
    };
    requestAnimationFrame(follow);

    root.classList.add("is-moving");
    const way = next > before ? 1 : -1;
    const moves = all
      .filter(({ el }) => !el.hidden)
      .map(({ el, k }) => ({ el, k, from: old.get(el), to: el.getBoundingClientRect() }))
      .filter(({ from, to }) => from || seen(to));
    moves.forEach(({ el, k, from, to }) => {
      el.classList.add("is-in");
      const stays = from && Math.floor(k / before) === Math.floor(k / next);
      // changes rows: a copy leaves the old place on the other side
      if (from && !stays) {
        const list = el.parentElement;
        const box = list.getBoundingClientRect();
        const copy = el.cloneNode(true);
        copy.inert = true;
        copy.style.cssText = `position:absolute;left:${from.left - box.left}px;top:${from.top - box.top}px;width:${from.width}px;height:${from.height}px`;
        list.append(copy);
        copy.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-way * from.width * 1.1}px)` }], { ...FOLD, fill: "forwards" }).finished.finally(() => copy.remove());
      }
      const start = stays
        ? { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }
        : { transform: `translateX(${way * to.width * 1.1}px)`, opacity: 0 };
      el.animate([{ transformOrigin: "0 0", ...start }, { transformOrigin: "0 0", transform: "none", opacity: 1 }], FOLD);
    });
  };

  return { root, sections, setColumns, shown, current, onChange: (tell) => watchers.push(tell) };
};
