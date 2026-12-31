/**
 * hero-text.js — Zone 3 of the voting hero: name, description, button and votes come in line by line. They rise from below, fade in and
 * settle out of random characters on the way (js/shared/scramble.js); the old ones leave upwards. The first time they are seen
 * (opening of the page, back from the grid) all of it is slower.
 */
import { scramble } from "../shared/scramble.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const span = (className, content) => {
  const el = document.createElement("span");
  el.className = className;
  el.append(content);
  return el;
};

// Every line of a text gets its own window (.line, overflow hidden) with the moving part inside.
// `parts` = lines that are given; a part that is too long is split where the browser wraps it.
export const splitLines = (el, parts) => {
  // a dash stays with the word before it and may stand out of the column at the end of a line
  const words = parts.map((part) =>
    part.trim().split(/\s+(?![–-]\s|[–-]$)/).map((word) => {
      const el = span("", word);
      if (/[–-]$/.test(word)) el.style.cssText = "display:inline-block;white-space:nowrap;margin-right:-1.2em";
      return el;
    })
  );
  el.replaceChildren(...words.flatMap((list, i) => [...(i ? [document.createElement("br")] : []), ...list.flatMap((word) => [word, " "])]));
  const lines = [];
  let top = null;
  words.flat().forEach((word) => {
    if (top === null || Math.abs(word.offsetTop - top) > word.offsetHeight / 2) {
      lines.push([]);
      top = word.offsetTop;
    }
    lines.at(-1).push(word.textContent);
  });
  el.replaceChildren(...lines.map((line) => span("line", span("line__in", `${line.join(" ")} `))));
  return lines.length;
};

/**
 * root: block with the texts · numbers: element whose text also settles · render(): puts the current texts in (called while nothing is visible)
 * change() may be called at any time, also in the middle of a change: only the newest texts come in.
 */
export const lineSlider = (root, numbers, render) => {
  const OUT = { duration: 200, gap: 18, easing: "cubic-bezier(0.55, 0, 0.8, 0.4)" };
  const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";
  const NEXT = { duration: 700, gap: 55, easing: EASE, text: { hold: 180, settle: 460, step: 40 } };
  const FIRST = { duration: 1100, gap: 110, easing: EASE, text: { hold: 320, settle: 780, step: 45 } };
  const HIDDEN = { transform: "translateY(102%)", opacity: 0 };
  let running = [];
  let kind = null; // NEXT or FIRST while lines come in
  let leaving = false;
  let held = false;

  const lines = () => [...root.querySelectorAll(".line__in")];
  const slide = (frames, { duration, gap, easing }) => {
    const old = running;
    running = lines().map((line, i) => line.animate(frames(line), { duration, delay: i * gap, easing, fill: "both" }));
    old.forEach((animation) => animation.cancel());
    root.classList.add("is-sliding");
    const mine = running;
    return Promise.all(mine.map((animation) => animation.finished)).then(() => mine === running, () => false);
  };
  const stop = () => {
    running.forEach((animation) => animation.cancel());
    running = [];
    kind = null;
    root.classList.remove("is-sliding");
  };

  // from = ms that have passed already: new line breaks in the middle of it do not start it again
  const enter = async (how, from = 0) => {
    const done = slide(() => [HIDDEN, { opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], how);
    kind = how;
    if (held) running.forEach((animation) => animation.pause());
    else {
      if (from) running.forEach((animation) => (animation.currentTime = from));
      const texts = [...root.querySelectorAll(".line > .line__in")].filter((el) => !el.children.length);
      const labels = how === FIRST ? [...root.querySelectorAll(".wca-btn__label")].filter((el) => el.offsetWidth) : [];
      labels.forEach((el) => (el.dataset.text ||= el.textContent));
      scramble([...texts, ...labels, numbers].map((el, i) => ({ el, to: el.dataset.text || el.textContent, delay: i * how.gap - from })), how.text);
    }
    if (await done) stop();
  };

  return {
    // hidden until release()
    hold() {
      held = true;
      render();
      if (!still()) enter(FIRST);
    },
    release() {
      if (!held) return;
      held = false;
      if (!still()) enter(FIRST);
    },
    async change() {
      if (!still() && !held) {
        if (leaving) return;
        leaving = true;
        await slide((line) => [{ transform: getComputedStyle(line).transform, opacity: getComputedStyle(line).opacity }, { transform: "translateY(-102%)", opacity: 0 }], OUT);
        leaving = false;
      }
      render();
      if (!still()) enter(held ? FIRST : NEXT);
    },
    // new width or fonts: lines have to be split again
    refresh() {
      if (leaving) return;
      const how = kind;
      const from = how && !held ? running[0]?.currentTime || 0 : 0;
      if (!how) stop();
      render();
      if (how) enter(how, from);
    }
  };
};
