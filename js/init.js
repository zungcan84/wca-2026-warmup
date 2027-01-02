/**
 * init.js
 * Detects the current page type via `<body data-page="...">` and
 * calls only the functions required by that page.
 * No component logic lives here — shared parts are in js/shared, everything else in the folder of its page (js/home, js/about, js/detail).
 */

// used on every page
import { voteHeader } from "./shared/vote-header.js";
import { fancyboxPopup } from "./shared/popup.js";
import { siteMenu } from "./shared/menu.js";
import { holdHover } from "./shared/hold.js";
import { smoothScroll } from "./shared/smooth.js";
import { hoverText } from "./shared/scramble.js";
import { wcaButton } from "./shared/button.js";
import { scrollEffects } from "./shared/scroll-effects.js";
import { cardArrow } from "./shared/card-arrow.js";
import { countdown } from "./shared/countdown.js";
import { categorySelect } from "./shared/submit-popup.js";
import { pageIntro, landOnSection } from "./shared/opening.js";
// one page only
import { heroVote } from "./home/hero.js";
import { listPage } from "./list/list.js";
import { aboutPage } from "./about/about.js";
import { detailPage } from "./detail/detail.js";
import { otherNominees } from "./detail/others.js";

// Common initializers executed on all pages
const COMMON_INITIALIZERS = [smoothScroll, voteHeader, fancyboxPopup, siteMenu, holdHover, wcaButton, hoverText, scrollEffects, cardArrow, countdown, categorySelect];

// Page-specific initializers
const PAGE_INITIALIZERS = {
  home: [pageIntro, heroVote, landOnSection],
  list: [pageIntro, listPage, landOnSection],
  about: [pageIntro, aboutPage],
  detail: [otherNominees, detailPage]
};

export const initApp = () => {
  COMMON_INITIALIZERS.forEach((init) => init());

  const pageType = document.body.dataset.page;
  PAGE_INITIALIZERS[pageType]?.forEach((init) => init());
};

window.initApp = initApp;

// Auto-run on initial load (Production or static DOM ready)
initApp();
