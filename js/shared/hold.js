/**
 * hold.js — Touch screens: holding the finger on something does what the mouse does by hovering over it.
 *   css:  the link or button (and the card it belongs to) gets .is-held, see the mixin "hover" in scss/_mixins.scss
 *   js:   events "holdstart" / "holdend" on the touched element, bubbling, detail: { x, y } (px in the window)
 * Lifting the finger opens the link like a tap; browsers drop the click after a long press, so it is sent from here.
 * Scrolling, swiping or sliding away cancels everything.
 */
const AFTER = 120; // ms, shorter touches are taps or the start of a swipe
const SLACK = 10; // px
const STAY = 350; // ms that the look stays on after the finger is gone, while a popup or the next page comes in

let bound = false;
export const holdHover = () => {
  if (bound) return;
  bound = true;

  let touch = null; // { target, trigger, marked, x, y, on }
  let timer = 0;
  let ending = null; // the look that is still on after the release

  const fire = (type, { target, x, y }) => target.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { x, y } }));
  const off = (held) => {
    held.marked.forEach((el) => el.classList.remove("is-held"));
    fire("holdend", held);
  };
  const finish = () => {
    if (!ending) return;
    clearTimeout(ending.timer);
    off(ending.held);
    ending = null;
  };
  const cancel = () => {
    clearTimeout(timer);
    if (touch?.on) off(touch);
    touch = null;
  };

  document.addEventListener("touchstart", (e) => {
    cancel();
    finish();
    if (e.touches.length > 1) return;
    const trigger = e.target.closest("a, button");
    const { clientX: x, clientY: y } = e.touches[0];
    touch = { target: e.target, trigger, marked: [trigger, e.target.closest(".article-card")].filter(Boolean), x, y, on: false };
    timer = setTimeout(() => {
      touch.on = true;
      touch.marked.forEach((el) => el.classList.add("is-held"));
      fire("holdstart", touch);
    }, AFTER);
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (touch && Math.hypot(e.touches[0].clientX - touch.x, e.touches[0].clientY - touch.y) > SLACK) cancel();
  }, { passive: true });
  document.addEventListener("touchcancel", cancel);
  document.addEventListener("touchend", (e) => {
    clearTimeout(timer);
    const held = touch;
    touch = null;
    if (!held?.on) return;
    ending = { held, timer: setTimeout(finish, STAY) };
    if (!held.trigger) return;
    if (e.cancelable) e.preventDefault(); // no second click from the browser
    held.trigger.click();
  }, { passive: false });
  // no link preview while holding
  document.addEventListener("contextmenu", (e) => touch?.trigger && e.preventDefault());
  // back with the browser's button
  addEventListener("pageshow", () => {
    cancel();
    finish();
  });
};
