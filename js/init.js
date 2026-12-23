/**
 * init.js
 * Detects the current page type via `<body data-page="...">` and
 * calls only the functions required by that page.
 * No component logic lives here — all implementations belong in lib.js.
 */

import { fancyboxPopup, heroKv, nominationFilter, nominationCover, wcaButton, scrollEffects, cardArrow, pageIntro, countdown, categorySelect, aboutPage, landOnSection, siteMenu, nominationMore } from "./lib.js";

// Common initializers executed on all pages
const COMMON_INITIALIZERS = [fancyboxPopup, siteMenu, wcaButton, scrollEffects, cardArrow, countdown, categorySelect];

// Page-specific initializers
const PAGE_INITIALIZERS = {
  home: [pageIntro, heroKv, nominationCover, nominationFilter, nominationMore, landOnSection],
  about: [pageIntro, aboutPage]
};

export const initApp = () => {
  COMMON_INITIALIZERS.forEach((init) => init());

  const pageType = document.body.dataset.page;
  PAGE_INITIALIZERS[pageType]?.forEach((init) => init());
};

window.initApp = initApp;

// Auto-run on initial load (Production or static DOM ready)
initApp();
