/**
 * vote-header.js — Header of the voting stage: <body data-stage="vote">.
 */

import { navInk } from "../detail/nav-ink.js";

// ── Header of the voting stage (<body data-stage="vote">) ──
// Same header.html as the other pages; label, deadline and right-hand side change. Runs before countdown.
const VOTE_DEADLINE = "2027-01-22T23:59:59+07:00"; // end of the voting stage in the timeline, Vietnam time
export const voteHeader = () => {
  const header = document.querySelector(".site-header");
  if (document.body.dataset.stage !== "vote" || !header || header.dataset.stage) return;
  header.dataset.stage = "vote";
  const timer = header.querySelector(".site-header__countdown");
  timer.setAttribute("aria-label", "Thời gian còn lại của giai đoạn bình chọn");
  timer.querySelector(".site-header__countdown-label").innerHTML = "Giai đoạn bình chọn<br />sẽ đóng lại sau";
  timer.querySelector(".site-header__timer").dataset.deadline = VOTE_DEADLINE;
  // not signed in: dark icon (Figma 503:3920 / 503:3954)
  const user = `<button class="site-header__avatar" type="button" aria-label="Tài khoản"><img class="site-header__avatar-icon" src="skin/icon-user-dark.svg" width="20" height="20" alt="" /></button>`;
  const action = header.querySelector(".site-header__action");
  action.innerHTML = user;
  if (document.body.dataset.page !== "detail") return;

  // nominee page (Figma 1109:3536): who can be voted for instead of the countdown, vote + share instead of the user; phones keep the user
  const { nominee, category, votes } = document.body.dataset;
  timer.remove();
  action.insertAdjacentHTML("beforebegin", `<div class="site-nominee"><div class="site-nominee__item"><p class="site-nominee__label"><span>Tên đề cử</span></p><p title="${nominee}"><span>${nominee}</span></p></div><div class="site-nominee__item"><p class="site-nominee__label"><span>Hạng mục</span></p><p title="${category}"><span>${category}</span></p></div></div>`);
  action.insertAdjacentHTML("beforeend", `<div class="site-nominee__cta"><button class="site-nominee__vote" type="button"><span>Bình chọn</span><b>${votes}</b></button><button class="site-nominee__share" type="button" data-share aria-label="Chia sẻ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 4V8C6.425 9.028 3.98 14.788 3 20C2.963 20.206 8.384 14.038 13 14V18L21 11L13 4Z" /></svg></button><span class="detail-page__tip" role="status"></span></div>`);
  // icon, logo and texts show the reverse of the page below (js/detail/nav-ink.js); the buttons keep their own colours and stand beside the header
  action.classList.add("site-header__action--beside");
  header.after(action);
  const first = header.querySelector(".site-nominee__item");
  const room = () => {
    header.parentElement.style.setProperty("--action-w", `${action.offsetWidth}px`);
    if (first.offsetWidth) header.parentElement.style.setProperty("--nominee-w", `${first.offsetWidth}px`);
  };
  room();
  if ("ResizeObserver" in window) {
    const sizes = new ResizeObserver(room);
    [action, first].forEach((el) => sizes.observe(el));
  }

  // open menu: the header shows itself, on white, until the menu has rolled up again
  const root = document.documentElement;
  let later = 0;
  const blend = () => {
    clearTimeout(later);
    if (root.classList.contains("is-menu-open")) header.classList.remove("is-blended");
    else if (!header.classList.contains("is-blended")) later = setTimeout(() => header.classList.add("is-blended"), 620);
  };
  navInk(header);
  header.classList.add("is-blended");
  new MutationObserver(blend).observe(root, { attributes: true, attributeFilter: ["class"] });
};
