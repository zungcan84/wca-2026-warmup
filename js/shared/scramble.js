/**
 * scramble.js — Text that runs through random characters and settles into the real one from left to right.
 *   scramble():   used by the voting hero for new texts (js/home/hero.js, js/home/hero-text.js)
 *   hoverText():  the same on hover and when the mouse leaves, for every button and link whose text reacts to the mouse
 */
const LETTERS = "AĂÂBCDĐEÊGHIKLMNOÔƠPQRSTUƯVXY";
const SMALL = "aăâbcdđeêghiklmnoôơpqrstuưvxy";
const DIGITS = "0123456789";
const pick = (set) => set[Math.floor(Math.random() * set.length)];
const noise = (char) => {
  if (/\d/.test(char)) return pick(DIGITS);
  if (!/\p{L}/u.test(char)) return char;
  return pick(char === char.toUpperCase() ? LETTERS : SMALL);
};
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const owners = new WeakMap(); // element → the job that writes into it; a newer job takes over

/**
 * list: [{ el, to, delay }] — `el` holds nothing but text.
 * hold = ms of pure noise, settle = ms from the first to the last fixed character, step = ms between two sets of noise
 */
export const scramble = (list, { hold = 160, settle = 440, step = 45, done } = {}) => {
  if (still()) {
    list.forEach(({ el, to }) => (el.textContent = to));
    return done?.();
  }
  const jobs = list.map((job) => ({ ...job, from: job.el.textContent }));
  jobs.forEach((job) => owners.set(job.el, job));
  const start = performance.now();
  let last = -step;
  const frame = (now) => {
    const time = now - start;
    if (time - last >= step) {
      last = time;
      let busy = false;
      jobs.forEach((job) => {
        if (job.ready || owners.get(job.el) !== job) return;
        busy = true;
        const t = time - (job.delay || 0);
        if (t < 0) return;
        const settled = Math.min(1, Math.max(0, (t - hold) / settle));
        if (settled === 1) {
          job.el.textContent = job.to;
          job.ready = true;
          owners.delete(job.el);
          return;
        }
        // the length runs from the old text to the new one as well
        const size = Math.round(job.from.length + (job.to.length - job.from.length) * Math.min(1, t / hold));
        const fixed = Math.floor(job.to.length * settled);
        const basis = job.to + job.from.slice(job.to.length);
        job.el.textContent = job.to.slice(0, fixed) + [...basis.slice(fixed, size)].map(noise).join("");
      });
      if (!busy) return done?.();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

// ── on hover ──
// what is hovered → its text (default: the element itself). In the menu only the social links have it, on purpose.
const HOVER = {
  ".wca-btn": ".wca-btn__label",
  ".about-page__choice": ".about-page__choice-label",
  ".about-page__social-link": "span",
  ".hero-vote__more": "span",
  ".vote-grid__more": "",
  ".hero-vote__rank-link": "",
  ".site-nominee__vote": "span",
  ".site-header__submit": ".site-header__submit-text",
  ".site-menu__social-link": "",
  ".site-footer a": ""
};
const TRIGGERS = Object.keys(HOVER).join(", ");
const FAST = { hold: 90, settle: 300, step: 35 };
const restore = new Map(); // text element → puts the real text back at once
const again = new Set(); // left while still running: one more round follows

const play = (el) => {
  if (restore.has(el)) return again.add(el);
  if ( owners.has(el) || !el.textContent.trim()) return;
  if ([...el.children].some((child) => child.tagName !== "BR")) return;
  const text = el.textContent;
  const nodes = [...el.childNodes];
  let parts;
  if (getComputedStyle(el).textOverflow === "ellipsis") parts = [{ el, to: text }];
  else {
    // every word keeps its width, so neither the line breaks nor the button move
    const words = [];
    const holder = document.createElement("span"); // one box: a flex button would swallow the spaces between the words
    holder.style.pointerEvents = "none"; // a click hits the button itself: these spans are gone before its handlers look at the target
    holder.append(
      ...nodes.flatMap((node) => {
        if (node.nodeType !== Node.TEXT_NODE) return [node];
        return node.data.split(/(\s+)/).map((word) => {
          if (!word.trim()) return word;
          words.push(Object.assign(document.createElement("span"), { textContent: word }));
          return words.at(-1);
        });
      })
    );
    el.replaceChildren(holder);
    const widths = words.map((word) => word.getBoundingClientRect().width);
    words.forEach((word, i) => {
      word.style.cssText = `display:inline-block;width:${widths[i]}px;white-space:nowrap;text-align:left`;
    });
    parts = words.map((word, i) => ({ el: word, to: word.textContent, delay: i * 25 }));
  }
  const end = () => {
    if (!restore.delete(el)) return;
    parts.forEach((part) => owners.delete(part.el));
    el.replaceChildren(...nodes);
    if (parts[0].el === el) el.textContent = text;
  };
  restore.set(el, end);
  scramble(parts, { ...FAST, done: () => (end(), again.delete(el) && play(el)) });
};

let bound = false;
export const hoverText = () => {
  if (bound || still()) return;
  bound = true;
  const run = (e) => {
    const trigger = e.target.closest?.(TRIGGERS);
    if (!trigger || trigger.contains(e.relatedTarget)) return;
    const selector = HOVER[Object.keys(HOVER).find((key) => trigger.matches(key))];
    const el = selector ? trigger.querySelector(selector) : trigger;
    if (el) play(el);
  };
  // one round when the mouse comes, one when it leaves
  ["pointerover", "pointerout"].forEach((type) => document.addEventListener(type, (e) => e.pointerType !== "touch" && run(e)));
  ["holdstart", "holdend"].forEach((type) => document.addEventListener(type, run)); // touch: js/shared/hold.js
  // scripts read the text of what is clicked (js/shared/menu.js)
  document.addEventListener("click", () => (again.clear(), [...restore.values()].forEach((end) => end())), true);
};
