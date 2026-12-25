// ==UserScript==
// @name         Penpa+ Redirect
// @namespace    https://github.com/chinstrap45/penpa-edit
// @version      1.6.5
// @author       ChinStrap
// @description  Opens every Penpa+ link on the chinstrap45 fork, with the same query and # data; a solve link opens on its solve page, and a link the fork's Penpa+ button marked stays on Penpa+'s site.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/penpa-redirect.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://swaroopg92.github.io/penpa-edit/*
// @match        https://zwegner.github.io/penpa-edit/*
// @run-at       document-start
// @grant        none
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/penpa-redirect.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/penpa-redirect.user.js
// ==/UserScript==

(function () {
'use strict'
var __exports = (() => {
  // lib/separate-copy.js
  var NOTE_KEY = "puzzle-megapack-parts";
  var PARTS_ATTRIBUTE = "data-megapack-parts";
  var RUNNING_ATTRIBUTE = "data-separate-running";
  var IDLE_ATTRIBUTE = "data-separate-idle";
  var idsOn = (root, attribute) => (root.getAttribute(attribute) ?? "").split(" ").filter(Boolean);
  function addId(root, attribute, id) {
    const ids = idsOn(root, attribute);
    if (!ids.includes(id)) root.setAttribute(attribute, [...ids, id].join(" "));
  }
  function pageStorage() {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }
  function readNote(storage) {
    try {
      const note = JSON.parse(storage?.getItem(NOTE_KEY) ?? "null");
      return Array.isArray(note) ? note.filter((id) => typeof id === "string") : [];
    } catch {
      return [];
    }
  }
  function writeNote(storage, ids) {
    try {
      storage?.setItem(NOTE_KEY, JSON.stringify(ids));
    } catch {
    }
  }
  function withRoot(doc, then) {
    if (doc.documentElement) return then(doc.documentElement);
    const watch = new MutationObserver(() => {
      if (!doc.documentElement) return;
      watch.disconnect();
      then(doc.documentElement);
    });
    watch.observe(doc, { childList: true });
  }
  function startUnlessMegapack(id, start, { doc = document, storage = pageStorage() } = {}) {
    withRoot(doc, (root) => {
      const run = () => {
        addId(root, RUNNING_ATTRIBUTE, id);
        return start();
      };
      const megapackRuns = () => idsOn(root, PARTS_ATTRIBUTE).includes(id);
      if (megapackRuns()) return addId(root, IDLE_ATTRIBUTE, id);
      if (!readNote(storage).includes(id)) return run();
      const decide = () => {
        if (megapackRuns()) return addId(root, IDLE_ATTRIBUTE, id);
        writeNote(storage, readNote(storage).filter((other) => other !== id));
        run();
      };
      if (doc.readyState !== "loading") decide();
      else doc.addEventListener("DOMContentLoaded", decide, { once: true });
    });
  }

  // lib/boot.js
  function inBrowser(start) {
    if (typeof document !== "undefined") start();
  }
  var keptStarts = null;
  var inMegapack = false;
  function launch(id, start, { alone = false } = {}) {
    if (keptStarts !== null) keptStarts.set(id, start);
    else if (inMegapack || alone || typeof document === "undefined") start();
    else startUnlessMegapack(id, start);
  }

  // src/penpa-redirect/penpa-redirect.js
  var FORK_URL = "https://chinstrap45.github.io/penpa-edit/";
  var TARGET_URL = FORK_URL;
  var SOURCE_URLS = ["https://swaroopg92.github.io/penpa-edit/", "https://zwegner.github.io/penpa-edit/", FORK_URL];
  function targetOf(href) {
    if ((href.split(/[?#]/)[0] + "/").startsWith(TARGET_URL)) return null;
    const source = SOURCE_URLS.find((url) => href.startsWith(url));
    if (!source) return null;
    const tail = href.slice(source.length);
    const data = tail.replace(/^[^?#]*/, "");
    const parts = data.split(/[?#&]/);
    if (parts.includes("ui=penpa")) return null;
    return TARGET_URL + (parts.includes("m=solve") ? "solve.html" + data : tail);
  }
  launch("penpa-redirect", () => inBrowser(() => {
    const target = targetOf(location.href);
    if (target) location.replace(target);
  }), { alone: true });
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
