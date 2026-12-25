// ==UserScript==
// @name         Penpa+ Redirect
// @namespace    https://github.com/chinstrap45/penpa-edit
// @version      1.6.3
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
  // lib/boot.js
  function inBrowser(start) {
    if (typeof document !== "undefined") start();
  }
  var keptStarts = null;
  function launch(id, start) {
    if (keptStarts === null) start();
    else keptStarts.set(id, start);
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
  }));
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
