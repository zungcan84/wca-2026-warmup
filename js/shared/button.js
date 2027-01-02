/**
 * button.js — CTA button .wca-btn.
 */

// ── CTA button (.wca-btn): arrow flies out and back in on hover / keyboard focus ──
const FLY_BTN = ".wca-btn, .about-page__choice, .article-card__cta";
let isWcaBtnBound = false;

/**
 * Delegated on document, so buttons injected later (popups) work too.
 */
export const wcaButton = () => {
  if (isWcaBtnBound) return;
  isWcaBtnBound = true;

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const fly = (btn) => {
    if (btn.disabled) return;
    const arrow = btn.querySelector(".wca-btn__icon img, .about-page__choice-icon img, :scope > img");
    if (!arrow) return;
    arrow.classList.remove("fly");
    void arrow.offsetWidth;
    arrow.classList.add("fly");
  };

  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const btn = e.target.closest(FLY_BTN);
    if (!btn || btn.contains(e.relatedTarget)) return;
    fly(btn);
  });

  // same as the card arrow: it flies on the way out too
  document.addEventListener("pointerout", (e) => {
    if (e.pointerType === "touch") return;
    const btn = e.target.closest(FLY_BTN);
    if (!btn || btn.contains(e.relatedTarget)) return;
    fly(btn);
  });

  // touch: js/shared/hold.js
  ["holdstart", "holdend"].forEach((type) =>
    document.addEventListener(type, (e) => {
      const btn = e.target.closest(FLY_BTN);
      if (btn) fly(btn);
    })
  );

  document.addEventListener("focusin", (e) => {
    const btn = e.target.closest(FLY_BTN);
    if (btn && btn.matches(":focus-visible")) fly(btn);
  });
};
