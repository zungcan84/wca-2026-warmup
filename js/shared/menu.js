/**
 * menu.js — Header menu (scss/_menu.scss).
 */

import { scrollToTop } from "./smooth.js";
import { pageScrollY } from "./util.js";

// ── Header menu ──
// where the page has to scroll so that a section starts right under the nav
// (the header is loaded after the page; until it is there, the room that the page keeps for it says how high it will be)
const navHeight = () =>
  document.querySelector(".site-header")?.offsetHeight ??
  // iPhones: the first section keeps it, not the layout (.is-frame-scroll in _common.scss)
  (parseFloat(getComputedStyle(document.querySelector(".home-layout")).paddingTop) || parseFloat(getComputedStyle(document.querySelector(".hero-vote, .about-page") || document.body).marginTop) || 0);
export const sectionTop = (section) => section.getBoundingClientRect().top + pageScrollY() - navHeight();

export const LEAVE_HERO = "wca:leave-hero"; // the pinned hero of the home page (js/home/hero.js) lets go at once

export const GO_CATEGORY = "wca:go-category"; // a category was picked in the menu; js/home/hero.js and js/list/list.js lead there and cancel it

const PAGES = { home: "home.html", about: "about.html", list: "danh-sach-de-cu.html" }; // links to the page itself scroll instead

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
    const link = e.target.closest("a[href]");
    if (!link) return;
    // a category: the home page and the list go there themselves, from any other page the link leads to the list
    if (link.classList.contains("site-menu__sub-link")) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || document.dispatchEvent(new CustomEvent(GO_CATEGORY, { detail: link.textContent.trim(), cancelable: true }))) return;
      e.preventDefault();
      return open(false);
    }
    const [file, id] = link.getAttribute("href").split("#");
    if (file !== PAGES[document.body.dataset.page]) return; // another page: normal navigation
    // already on that page: just go there
    e.preventDefault();
    open(false);
    const section = id && document.getElementById(id);
    if (section) document.dispatchEvent(new CustomEvent(LEAVE_HERO));
    scrollToTop(section ? sectionTop(section) : 0, "smooth");
  });
};
