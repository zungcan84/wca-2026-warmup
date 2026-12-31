/**
 * hero-text.js — Zone 3 of the voting hero: texts change line by line, sliding down (as on a24.raviklaassens.com),
 * and settle out of random characters on their way in (js/shared/scramble.js). The first time they are seen (opening of the page,
 * back from the grid) they rise from below instead, slower and fading in.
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
  const IN = { duration: 520, gap: 40, easing: "cubic-bezier(0.19, 1, 0.22, 1)" };
  const RISE = { duration: 1100, gap: 110, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" };
  let running = [];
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

  const settle = (gap, timing, also = []) => {
    const texts = [...root.querySelectorAll(".line > .line__in")].filter((el) => !el.children.length);
    scramble([...texts, ...also, numbers].map((el, i) => ({ el, to: el.textContent, delay: i * gap })), timing);
  };
  // the lines have arrived: they are plain text again
  const end = async (done) => {
    if (!(await done)) return;
    running.forEach((animation) => animation.cancel());
    running = [];
    root.classList.remove("is-sliding");
  };

  const enter = () => {
    render();
    if (still()) return;
    const done = slide(() => [{ transform: "translateY(-102%)" }, { transform: "none" }], IN);
    if (held) running.forEach((animation) => animation.pause());
    else settle(IN.gap, { hold: 130, settle: 330, step: 35 });
    end(done);
  };

  return {
    // hidden until release()
    hold() {
      held = true;
      enter();
    },
    release() {
      if (!held) return;
      held = false;
      if (still()) return;
      end(slide(() => [{ transform: "translateY(102%)", opacity: 0 }, { opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], RISE));
      settle(RISE.gap, { hold: 320, settle: 780, step: 45 }, [...root.querySelectorAll(".wca-btn__label")].filter((el) => el.offsetWidth));
    },
    async change() {
      if (still() || held) return enter();
      if (leaving) return;
      leaving = true;
      await slide((line) => [{ transform: getComputedStyle(line).transform }, { transform: "translateY(102%)" }], OUT);
      leaving = false;
      enter();
    },
    // new width: lines have to be split again
    refresh() {
      if (leaving) return;
      if (held) return enter();
      running.forEach((animation) => animation.cancel());
      running = [];
      root.classList.remove("is-sliding");
      render();
    }
  };
};
