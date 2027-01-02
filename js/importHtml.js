/**
 * importHtml.js — Puts the shared parts (header, footer: assets/html-modules/) into the page and starts the scripts of the page.
 *   <div data-html-module="assets/html-modules/header.html"></div>  →  the element in that file
 * With a server-side include in their place this file is no longer needed: js/init.js runs by itself as well.
 */
const load = async (place) => {
  const url = place.dataset.htmlModule;
  const res = await fetch(url, { cache: "no-cache" }); // always asks again, never an old one
  if (!res.ok) throw Error(`${url}: ${res.status}`);
  const template = document.createElement("template");
  template.innerHTML = await res.text();
  place.replaceWith(template.content.firstElementChild);
};

const start = async () => {
  await Promise.all([...document.querySelectorAll("[data-html-module]")].map((place) => load(place).catch((e) => console.warn("importHtml", e.message))));
  window.WCA_PAGE_READY = true; // js/loader.js
  document.dispatchEvent(new CustomEvent("htmlModulesLoaded"));
  window.initApp?.(); // js/init.js; if it is not there yet, it runs as soon as it is
};

start();
