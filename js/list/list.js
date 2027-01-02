/**
 * list.js — List of all categories and all their nominees (danh-sach-de-cu.html, Figma 1518:11394): section 2 of the home page on a
 * page of its own, ranking on the left. "Xem thêm đề cử" on the home page leads here, to its category (#slug).
 */
import { nomineeGrid } from "../home/grid.js";
import { CATEGORIES, nomineesOf } from "../home/nominees.js";
import { pageRun } from "../home/page-run.js";
import { isNarrow, rankPanel } from "../home/rank-panel.js";
import { GO_CATEGORY, sectionTop } from "../shared/menu.js";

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
  document.addEventListener(GO_CATEGORY, (e) => {
    e.preventDefault();
    goToCategory(e.detail);
  });
};
