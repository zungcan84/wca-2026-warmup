/**
 * fold-icon.js — Icon that folds and opens the ranking of the voting hero (Figma 1240:8803): a bar and an arrow that points at it.
 * To open, the same icon the other way round. Redrawn along the arrow: it runs into the bar, the bar crosses to the other side and
 * the arrow comes out of it again, now pointing there. Opening plays the same backwards. As long as the ranking takes to move
 * (--fold in _hero-vote.scss).
 */
const TIME = 800;
const BAR = 5; // x of the bar, in a box of 20; on the other side 15
const TIP = 8.34; // x of the tip of the arrow
const END = 17; // and of its other end
const HEAD = 3.335;

const clamp = (t) => Math.min(1, Math.max(0, t));
const ease = (t) => ((t = clamp(t)), t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const make = (name, parent) => parent.appendChild(document.createElementNS("http://www.w3.org/2000/svg", name));
const put = (el, points, opacity = 1) => {
  el.setAttribute("points", points.map((p) => p.map((v) => v.toFixed(2)).join()).join(" "));
  el.setAttribute("opacity", opacity);
};

/** svg: empty <svg viewBox="0 0 20 20">. Returns set(open, atOnce): open = the ranking is open, so the icon folds it */
export const foldIcon = (svg) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const [bar, shaft, head] = [0, 0, 0].map(() => make("polyline", svg));

  // t: 0 = icon that folds, 1 = icon that opens
  const draw = (t) => {
    const second = t > 0.5;
    const x = (value) => (second ? 20 - value : value); // the second half is the mirror image of the first
    const a = ease((second ? 1 - t : t) / 0.42); // 0 = arrow out, 1 = gone into the bar
    const cross = BAR + (20 - 2 * BAR) * ease((t - 0.32) / 0.36);
    const home = x(BAR);
    const tip = TIP + (BAR - TIP) * a;
    const end = END + (BAR - END) * a;
    const size = HEAD * clamp((1 - a) / 0.35); // folds up at the bar
    const shift = (value) => x(value) + cross - home;
    put(bar, [[cross, 4], [cross, 16]]);
    put(shaft, [[shift(tip), 10], [shift(end), 10]], a < 1 ? 1 : 0);
    put(head, [[shift(tip + size), 10 - size], [shift(tip), 10], [shift(tip + size), 10 + size]], a < 1 ? 1 : 0);
  };

  let at = 0;
  let goal = 0;
  let last = 0;
  let raf = 0;
  const frame = (now) => {
    const step = last ? (now - last) / TIME : 0;
    last = now;
    at = goal > at ? Math.min(goal, at + step) : Math.max(goal, at - step);
    draw(at);
    raf = at === goal ? 0 : requestAnimationFrame(frame);
  };
  draw(0);
  return (open, atOnce) => {
    goal = open ? 0 : 1;
    if (atOnce || still.matches) {
      at = goal;
      draw(at);
    } else if (!raf && at !== goal) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
};
