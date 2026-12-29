// ==UserScript==
// @name         Logic Masters Puzzle Preview
// @namespace    http://tampermonkey.net/
// @version      1.5.24
// @description  Shows a small picture of each puzzle's grid on Logic Masters portal pages.
// @author       juggler (first version); caching and request limits by ChinStrap
// @match        https://logic-masters.de/Raetselportal/*
// @exclude      https://logic-masters.de/Raetselportal/Raetsel/*
// @exclude      https://logic-masters.de/Raetselportal/Statistik/uebersicht.php*
// @exclude      https://logic-masters.de/Raetselportal/Eigene/kommentare.php*
// @grant        none
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/logic-masters-puzzle-preview.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-puzzle-preview.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-puzzle-preview.user.js
// ==/UserScript==

(function () {
'use strict'
var __exports = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/logic-masters-puzzle-preview/logic-masters-puzzle-preview.js
  var logic_masters_puzzle_preview_exports = {};
  __export(logic_masters_puzzle_preview_exports, {
    currentAddress: () => currentAddress,
    imagesToDrop: () => imagesToDrop,
    runQueue: () => runQueue
  });

  // lib/separate-copy.js
  var NOTE_KEY = "puzzle-megapack-parts";
  var PARTS_ATTRIBUTE = "data-megapack-parts";
  var RUNNING_ATTRIBUTE = "data-separate-running";
  var IDLE_ATTRIBUTE = "data-separate-idle";
  var idsOn = (root, attribute) => {
    const value = root.getAttribute(attribute);
    return typeof value === "string" ? value.split(" ").filter(Boolean) : [];
  };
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
  function readPartsNote(storage) {
    try {
      const note = JSON.parse(storage?.getItem(NOTE_KEY) ?? "null");
      return Array.isArray(note) ? note.filter((id) => typeof id === "string") : [];
    } catch {
      return [];
    }
  }
  function writePartsNote(storage, ids) {
    try {
      storage?.setItem(NOTE_KEY, JSON.stringify(ids));
    } catch {
    }
  }
  var hasRoot = (doc) => typeof doc.documentElement?.getAttribute === "function";
  function withRoot(doc, then) {
    if (hasRoot(doc)) return then(doc.documentElement);
    if (typeof MutationObserver === "undefined") return;
    const rootWatch = new MutationObserver(() => {
      if (!hasRoot(doc)) return;
      rootWatch.disconnect();
      then(doc.documentElement);
    });
    rootWatch.observe(doc, { childList: true });
  }
  function startUnlessMegapack(id, start, { doc = document, storage = pageStorage() } = {}) {
    if (!hasRoot(doc) && typeof MutationObserver === "undefined") return start();
    withRoot(doc, (root) => {
      const run = () => {
        addId(root, RUNNING_ATTRIBUTE, id);
        return start();
      };
      const megapackRuns = () => idsOn(root, PARTS_ATTRIBUTE).includes(id);
      if (megapackRuns()) return addId(root, IDLE_ATTRIBUTE, id);
      if (!readPartsNote(storage).includes(id)) return run();
      let decided = false;
      const decide = () => {
        if (decided) return;
        decided = true;
        if (megapackRuns()) return addId(root, IDLE_ATTRIBUTE, id);
        writePartsNote(storage, readPartsNote(storage).filter((other) => other !== id));
        run();
      };
      if (doc.readyState === "complete") return decide();
      doc.addEventListener("DOMContentLoaded", decide, { once: true });
      doc.addEventListener("readystatechange", () => {
        if (doc.readyState === "complete") decide();
      });
    });
  }

  // lib/boot.js
  function inBrowser(start) {
    if (typeof document !== "undefined") start();
  }
  function onDocumentReady(start) {
    inBrowser(() => {
      if (document.readyState !== "loading") return start();
      document.addEventListener("DOMContentLoaded", () => start(), { once: true });
    });
  }
  var keptStarts = null;
  var inMegapack = false;
  function launch(id, start, { alone = false } = {}) {
    if (keptStarts !== null) keptStarts.set(id, start);
    else if (inMegapack || alone || typeof document === "undefined") start();
    else startUnlessMegapack(id, start);
  }

  // src/logic-masters-puzzle-preview/queue.js
  var REQUEST_GAP_MS = 200;
  var BUSY_PAUSE_MS = 30 * 1e3;
  var MAX_BUSY_IN_A_ROW = 3;
  var BusyError = class extends Error {
  };
  var FAR_RANK = 1e9;
  var turnOf = (entry) => entry.rank + (entry.near && !entry.near() ? FAR_RANK : 0);
  function takeNext(waiting) {
    const turns = waiting.map(turnOf);
    let best = 0;
    turns.forEach((turn, i) => {
      if (turn < turns[best]) best = i;
    });
    return waiting.splice(best, 1)[0];
  }
  function setPaused(line, paused) {
    line.paused = paused;
    if (line.onPause) line.onPause();
  }
  async function runQueue(line, pause) {
    line.running = true;
    await pause(REQUEST_GAP_MS);
    while (line.waiting.length > 0) {
      const { job, resolve, reject } = takeNext(line.waiting);
      let busy = false;
      try {
        const response = await job();
        busy = response.status === 503 || response.status === 429;
        if (busy) reject(new BusyError("server busy"));
        else resolve(response);
      } catch (error) {
        reject(error);
      }
      line.busyInARow = busy ? line.busyInARow + 1 : 0;
      if (line.busyInARow >= MAX_BUSY_IN_A_ROW) {
        line.stopped = true;
        const dropped = line.waiting.filter((entry) => !entry.clicked);
        line.waiting = line.waiting.filter((entry) => entry.clicked);
        for (const entry of dropped) entry.reject(new BusyError("server busy, stopped"));
      }
      if (busy) setPaused(line, true);
      await pause(busy ? BUSY_PAUSE_MS : REQUEST_GAP_MS);
      if (busy) setPaused(line, false);
    }
    line.running = false;
  }

  // src/logic-masters-puzzle-preview/freshness.js
  var PAGE_TTL = 7 * 24 * 3600 * 1e3;
  var MISS_TTL = 24 * 3600 * 1e3;
  async function currentAddress(saved, lookUp, save) {
    const ttl = saved && saved.src ? PAGE_TTL : MISS_TTL;
    if (saved && Date.now() - saved.checked < ttl) return saved.src;
    try {
      const src = await lookUp();
      await save({ src, checked: Date.now() });
      return src;
    } catch (error) {
      if (saved && saved.src) return saved.src;
      throw error;
    }
  }
  function imagesToDrop(entries, limit) {
    const oldestFirst = [...entries].sort((a, b) => a[1] - b[1]);
    return oldestFirst.slice(0, Math.max(0, entries.length - limit)).map(([key]) => key);
  }

  // src/logic-masters-puzzle-preview/storage.js
  var DB_NAME = "lm-puzzle-preview";
  var MAX_IMAGES = 600;
  var openDb = () => new Promise((resolve) => {
    let open;
    try {
      open = indexedDB.open(DB_NAME, 1);
    } catch {
      return resolve(null);
    }
    open.onupgradeneeded = () => {
      open.result.createObjectStore("pages");
      open.result.createObjectStore("images");
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => resolve(null);
  });
  var opened = null;
  var openDatabase = null;
  var database = () => {
    if (opened) return opened;
    const mine = opened = openDb().then((db) => {
      const drop = () => {
        if (opened === mine) opened = openDatabase = null;
      };
      openDatabase = db;
      if (db) {
        db.onclose = drop;
        db.onversionchange = () => {
          db.close();
          drop();
        };
      }
      return db;
    });
    return mine;
  };
  async function withStore(store, mode, use, retry = true) {
    const db = await database();
    if (!db) return void 0;
    try {
      return await new Promise((resolve) => {
        const tx = db.transaction(store, mode);
        use(tx.objectStore(store), tx, resolve);
      });
    } catch (error) {
      if (error.name !== "InvalidStateError") throw error;
      if (openDatabase === db) opened = openDatabase = null;
      return retry ? withStore(store, mode, use, false) : void 0;
    }
  }
  var settles = (tx, resolve) => {
    tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
  };
  var dbGet = (store, key) => withStore(store, "readonly", (objects, tx, resolve) => {
    const req = objects.get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(void 0);
  });
  var dbPut = (store, key, value) => withStore(store, "readwrite", (objects, tx, resolve) => {
    settles(tx, resolve);
    objects.put(value, key);
  });
  var pruneImages = () => withStore("images", "readwrite", (objects, tx, resolve) => {
    settles(tx, resolve);
    const entries = [];
    const request = objects.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        entries.push([cursor.key, cursor.value.used]);
        cursor.continue();
        return;
      }
      for (const key of imagesToDrop(entries, MAX_IMAGES)) objects.delete(key);
    };
  });

  // src/logic-masters-puzzle-preview/network.js
  var REQUEST_TIMEOUT_MS = 20 * 1e3;
  var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  var queue = { waiting: [], running: false, busyInARow: 0, stopped: false };
  function politely(job, turn) {
    return new Promise((resolve, reject) => {
      if (queue.stopped && !turn.clicked) return reject(new BusyError("server busy, stopped"));
      queue.waiting.push({ job, ...turn, resolve, reject });
      if (!queue.running) runQueue(queue, sleep);
    });
  }
  async function fetchImageAddress(pageUrl, turn) {
    const response = await politely(() => fetch(pageUrl, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), turn);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const match = html.match(/<img[^>]+src="([^"]*bild\.php[^"]*)"/i);
    return match ? new URL(match[1].replace(/&amp;/g, "&"), pageUrl).href : null;
  }
  var pending = /* @__PURE__ */ new Map();
  function once(key, make) {
    if (!pending.has(key)) {
      const answer = make();
      pending.set(key, answer);
      answer.catch(() => {
        pending.delete(key);
      });
    }
    return pending.get(key);
  }
  function imageAddressFor(pageUrl, turn) {
    return once("page:" + pageUrl, async () => currentAddress(
      await dbGet("pages", pageUrl),
      () => fetchImageAddress(pageUrl, turn),
      (entry) => dbPut("pages", pageUrl, entry)
    ));
  }
  async function downloadImage(src, turn) {
    const response = await politely(() => fetch(src, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), turn);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.blob();
  }
  function pictureFor(src, turn) {
    return once("image:" + src, async () => {
      const saved = await dbGet("images", src);
      const blob = saved ? saved.blob : await downloadImage(src, turn);
      const written = dbPut("images", src, { blob, used: Date.now() });
      if (!saved) await written;
      return URL.createObjectURL(blob);
    });
  }

  // src/logic-masters-puzzle-preview/logic-masters-puzzle-preview.js
  var NEAR_SCREEN_PX = 400;
  var PRUNE_DELAY_MS = 5e3;
  var PREVIEW_PX = 100;
  var LINKS = 'a[href*="zeigen.php"]';
  var LABEL_STYLE = "font-size: 10px; text-align: center; color: #666; font-style: italic;";
  var PLACEHOLDER_STYLE = `${LABEL_STYLE} box-sizing: border-box; width: ${PREVIEW_PX}px; height: ${PREVIEW_PX}px; display: flex; align-items: center; justify-content: center; padding: 0 4px; background: #f7f7f7; border: 1px dashed #bbb; border-radius: 4px;`;
  var loading = /* @__PURE__ */ new Set();
  var loadingText = () => queue.paused ? "Waiting \u2013 the site is busy" : "Loading...";
  queue.onPause = () => {
    for (const preview of loading) preview.label.textContent = loadingText();
  };
  function stopLoading(preview, ...words) {
    loading.delete(preview);
    preview.label.replaceChildren(...words);
  }
  function sayNoPreview(preview) {
    preview.label.style.cssText = LABEL_STYLE;
    stopLoading(preview, "No preview");
  }
  function insertPreview(link) {
    const parent = link.parentElement;
    if (!parent || parent.querySelector(".puzzle-preview")) return null;
    const box = document.createElement("div");
    box.className = "puzzle-preview";
    box.style.cssText = `float: left; margin-right: 10px; margin-bottom: 5px; width: ${PREVIEW_PX}px; height: ${PREVIEW_PX}px;`;
    const label = document.createElement("div");
    const img = document.createElement("img");
    img.decoding = "async";
    img.alt = "";
    img.style.cssText = `max-width: ${PREVIEW_PX}px; max-height: ${PREVIEW_PX}px; display: none; border-radius: 2px;`;
    img.onload = () => {
      img.alt = `Preview of ${link.textContent.trim()}`;
      img.style.display = "block";
      loading.delete(preview);
      label.remove();
    };
    const preview = { box, img, label };
    img.onerror = () => sayNoPreview(preview);
    box.append(label, img);
    parent.insertBefore(box, parent.firstChild);
    if (parent.style.overflow !== "hidden") parent.style.overflow = "auto";
    return preview;
  }
  function sayRetry(link, preview, words) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = words;
    button.title = "Try this picture again";
    button.style.cssText = "font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline;";
    button.onclick = () => showPreview(link, preview, { rank: CLICKED_RANK, clicked: true });
    stopLoading(preview, button);
  }
  async function showPreview(link, preview, turn) {
    loading.add(preview);
    preview.label.style.cssText = PLACEHOLDER_STYLE;
    preview.label.textContent = loadingText();
    try {
      const src = await imageAddressFor(link.href, turn);
      if (!src) {
        sayNoPreview(preview);
        return;
      }
      preview.img.src = await pictureFor(src, turn);
    } catch (error) {
      sayRetry(link, preview, error instanceof BusyError ? "Busy \u2013 retry" : "Failed \u2013 retry");
    }
  }
  var CLICKED_RANK = -1;
  var seen = /* @__PURE__ */ new WeakSet();
  var linksSeen = 0;
  function isPuzzleLink(link) {
    const url = new URL(link.href, location.href);
    return url.pathname.endsWith("/Raetsel/zeigen.php") && Boolean(url.searchParams.get("id"));
  }
  function isNearScreen(link) {
    const rect = link.getBoundingClientRect();
    return rect.bottom > -NEAR_SCREEN_PX && rect.top < window.innerHeight + NEAR_SCREEN_PX;
  }
  function watch(root) {
    const links = (
      /** @type {HTMLAnchorElement[] | NodeListOf<HTMLAnchorElement>} */
      "matches" in root && root.matches(LINKS) ? [root] : root.querySelectorAll(LINKS)
    );
    for (const link of links) {
      if (seen.has(link)) continue;
      seen.add(link);
      if (!isPuzzleLink(link) || !link.textContent.trim()) continue;
      const preview = insertPreview(link);
      if (!preview) continue;
      showPreview(link, preview, { rank: linksSeen++, clicked: false, near: () => isNearScreen(link) });
    }
  }
  function init() {
    watch(document);
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) watch(
            /** @type {Element} */
            node
          );
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
    setTimeout(pruneImages, PRUNE_DELAY_MS);
  }
  launch("logic-masters-puzzle-preview", () => onDocumentReady(init));
  return __toCommonJS(logic_masters_puzzle_preview_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
