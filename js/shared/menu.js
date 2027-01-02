/**
 * menu.js — Header menu (scss/_menu.scss).
 */

import { pageScrollY } from "./util.js";

// ── Header menu ──
export const scrollToTop = (top, behavior) =>
  (document.documentElement.classList.contains("is-frame-scroll") ? document.querySelector(".home-layout") : window).scrollTo({
    top,
    behavior
  });
// where the page has to scroll so that a section starts right under the nav
// (the header is loaded after the page; until it is there, the room that the page keeps for it says how high it will be)
const navHeight = () =>
  document.querySelector(".site-header")?.offsetHeight ?? (parseFloat(getComputedStyle(document.querySelector(".home-layout")).paddingTop) || 0);
export const sectionTop = (section) => section.getBoundingClientRect().top + pageScrollY() - navHeight();

export const LEAVE_HERO = "wca:leave-hero"; // the pinned hero of the home page (js/home/hero.js) lets go at once

export const CATEGORY_KEY = "wca-category"; // category picked in the menu of another page
export const GO_CATEGORY = "wca:go-category"; // a category was picked in the menu of the home page: js/home/hero.js leads there

export const siteMenu = () => {
  const header = document.querySelector(".site-header");
  const menu = header?.querySelector(".site-menu");
  if (!menu || menu.dataset.ready === "true") return;
  menu.dataset.ready = "true";

  const root = document.documentElement;
  const button = header.querySelector(".site-header__menu-btn");
  const toggle = menu.querySelector(".site-menu__toggle");
  const isOpen = () => root.classList.contains("is-menu-open");

  const expand = (on) => {
    menu.classList.toggle("is-expanded", on);
    toggle.setAttribute("aria-expanded", on);
  };
  const open = (on) => {
    if (on) window.Fancybox?.close(); // the mobile detail popup lies over the page, under the nav
    root.classList.toggle("is-menu-open", on);
    button.setAttribute("aria-expanded", on);
    button.setAttribute("aria-label", on ? "Đóng menu" : "Mở menu");
    if (!on) expand(false);
  };

  button.addEventListener("click", () => open(!isOpen()));
  toggle.addEventListener("click", () => expand(!menu.classList.contains("is-expanded")));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !isOpen()) return;
    open(false);
    button.focus();
  });
  header.querySelector(".site-header__submit")?.addEventListener("click", () => open(false));
  addEventListener("pageshow", (e) => e.persisted && open(false));

  menu.addEventListener("click", (e) => {
    if (e.target === menu) open(false); // the dimmed part next to the panel (desktop)
    const link = e.target.closest("a[href^='home.html'], a[href^='about.html']");
    if (!link) return;
    const [file, id] = link.getAttribute("href").split("#");
    const category = link.classList.contains("site-menu__sub-link") && link.textContent.trim();
    if (file !== `${document.body.dataset.page}.html`) {
      try {
        if (category) sessionStorage.setItem(CATEGORY_KEY, category);
      } catch {}
      return; // another page: normal navigation
    }
    // already on that page: just go there
    e.preventDefault();
    open(false);
    if (category) return document.dispatchEvent(new CustomEvent(GO_CATEGORY, { detail: category }));
    const section = id && document.getElementById(id);
    if (section) document.dispatchEvent(new CustomEvent(LEAVE_HERO));
    scrollToTop(section ? sectionTop(section) : 0, "smooth");
  });
};
