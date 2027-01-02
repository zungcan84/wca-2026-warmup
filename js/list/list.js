/**
 * list.js — List of all categories and all their nominees (danh-sach-de-cu.html, Figma 1518:11394): section 2 of the home page on a
 * page of its own, ranking on the left. "Xem thêm đề cử" on the home page leads here, to its category (#slug).
 */
import { nomineeGrid } from "../shared/grid.js";
import { CATEGORIES, nomineesOf } from "../shared/nominees.js";
import { pageRun } from "../shared/page-run.js";
import { isNarrow, rankPanel } from "../shared/ranking.js";
import { heroDone, loader } from "../shared/intro-state.js";
import { GO_CATEGORY, sectionTop } from "../shared/menu.js";

const OPENED = 1100; // ms: listOpen in _opening.scss

// Preloader and opening as on the home page (js/loader.js, js/shared/opening.js). "art" = the photos that the page opens on
const preload = async (grid) => {
  loader.step("data");
  await new Promise((resolve) => setTimeout(resolve, 100)); // the page has landed on its category (landOnSection)
  const inView = ({ img }) => {
    const box = img.getBoundingClientRect();
    return box.bottom > 0 && box.top < innerHeight;
  };
  const photos = grid.sections.flatMap(({ cards }) => cards.filter((card) => !card.el.hidden && inView(card)));
  await Promise.all(photos.map(({ img }) => img.decode().catch(() => {})));
  loader.step("art");
  await loader.full;
  setTimeout(heroDone, OPENED);
};

export const listPage = () => {
  const hero = document.querySelector(".hero-vote");
  if (!hero || hero.dataset.ready) return;
  hero.dataset.ready = "true";

  const grid = nomineeGrid(hero.querySelector(".hero-vote__grid"), CATEGORIES, nomineesOf, { all: true });
  const run = pageRun(() => panel.syncCategory());
  const goToCategory = (category) => {
    const target = grid.sections.find((one) => one.category === category);
    if (!target) return;
    panel.ranking.go(category);
    panel.openRanking(false);
    run.go(() => sectionTop(target.el));
  };
  const panel = rankPanel({ hero, grid, narrow: isNarrow(), category: () => CATEGORIES[0], pick: goToCategory, busy: run.busy });
  grid.onChange(panel.syncCategory);
  document.addEventListener(GO_CATEGORY, (e) => goToCategory(e.detail));
  preload(grid);
};
