/**
 * rank-panel.js — Zone 1 (ranking) with everything around its list: folds to a strip on desktop, comes up as a sheet from the
 * bottom of the screen on phones, follows the category that the page shows. Used by the home page (hero.js) and the list of all
 * nominees (js/list/list.js); both have the same .hero-vote__side in their HTML.
 */
import { foldIcon } from "./fold-icon.js";
import { CATEGORIES, nomineesOf } from "./nominees.js";
import { nomineeRanking } from "./ranking.js";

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
