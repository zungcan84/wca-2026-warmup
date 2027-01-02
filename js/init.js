/**
 * init.js
 * Detects the current page type via `<body data-page="...">` and
 * calls only the functions required by that page.
 * No component logic lives here — shared parts are in js/shared, everything else in the folder of its page (js/home, js/about, js/detail).
 */

// used on every page
import { siteMenu } from "./shared/menu.js";
import { holdHover } from "./shared/hold.js";
import { smoothScroll } from "./shared/smooth.js";
import { hoverText } from "./shared/scramble.js";
import { wcaButton } from "./shared/button.js";
import { scrollEffects } from "./shared/scroll-effects.js";
import { countdown } from "./shared/countdown.js";
import { pageIntro, landOnSection } from "./shared/opening.js";
// one page only
import { heroVote } from "./home/hero.js";
import { listPage } from "./list/list.js";
import { aboutPage } from "./about/about.js";
import { detailHeader, detailPage, otherNominees } from "./detail/detail.js";

// Common initializers executed on all pages
const COMMON_INITIALIZERS = [smoothScroll, siteMenu, holdHover, wcaButton, hoverText, scrollEffects, countdown];

// Page-specific initializers
const PAGE_INITIALIZERS = {
  home: [pageIntro, heroVote, landOnSection],
  list: [pageIntro, listPage, landOnSection],
  about: [pageIntro, aboutPage],
  detail: [detailHeader, otherNominees, detailPage]
};

export const initApp = () => {
  COMMON_INITIALIZERS.forEach((init) => init());

  const pageType = document.body.dataset.page;
  PAGE_INITIALIZERS[pageType]?.forEach((init) => init());
};

window.initApp = initApp;

// Auto-run on initial load (Production or static DOM ready)
initApp();
