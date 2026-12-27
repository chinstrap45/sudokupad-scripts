// ==UserScript==
// @name         Logic Masters List Tools
// @namespace    http://tampermonkey.net/
// @version      1.1.25
// @description  Opens a random puzzle you have not solved from a Logic Masters list you choose, and takes solved puzzles off your observation list.
// @author       ChinStrap
// @match        https://logic-masters.de/Raetselportal/*
// @grant        none
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/logic-masters-list-tools.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-list-tools.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-list-tools.user.js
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

  // src/logic-masters-list-tools/logic-masters-list-tools.js
  var logic_masters_list_tools_exports = {};
  __export(logic_masters_list_tools_exports, {
    OBSERVATION_LIST: () => OBSERVATION_LIST,
    RANDOMS_KEY: () => RANDOMS_KEY,
    addList: () => addList,
    allLists: () => allLists,
    defaultList: () => defaultList,
    idsOfKinds: () => idsOfKinds,
    ignoreUrl: () => ignoreUrl,
    moveList: () => moveList,
    overviewUrl: () => overviewUrl,
    parseOverview: () => parseOverview,
    pickPuzzle: () => pickPuzzle,
    puzzleUrl: () => puzzleUrl,
    removeList: () => removeList,
    renameList: () => renameList,
    savedAs: () => savedAs,
    savedRandoms: () => savedRandoms,
    setDefault: () => setDefault,
    stopObservingUrl: () => stopObservingUrl
  });

  // lib/basics.js
  var wrapIndex = (index, delta, count) => ((index + delta) % count + count) % count;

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

  // lib/element.js
  var SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  var SVG_TAGS = /* @__PURE__ */ new Set(["svg", "g", "defs", "path", "rect", "circle", "ellipse", "line", "polygon", "polyline", "text", "tspan", "use", "clipPath", "mask", "pattern", "linearGradient", "radialGradient", "stop", "filter", "marker", "symbol", "image"]);
  var isSvg = (tag) => SVG_TAGS.has(tag) || /^fe[A-Z]/.test(tag) || tag.startsWith("svg:");
  var ATTRIBUTE_NAME = /^(data-|aria-)|^role$/;
  function element(tag, properties = {}, ...children) {
    const svg = isSvg(tag);
    const made = (
      /** @type {any} */
      svg ? document.createElementNS(SVG_NAMESPACE, tag.replace(/^svg:/, "")) : document.createElement(tag)
    );
    for (const [name, value] of Object.entries(properties)) {
      if (value === void 0) continue;
      if (name === "style" && typeof value === "object") Object.assign(made.style, value);
      else if (svg && name !== "textContent" || ATTRIBUTE_NAME.test(name)) made.setAttribute(name === "className" ? "class" : name, String(value));
      else made[name] = value;
    }
    made.append(...children);
    return made;
  }

  // src/logic-masters-list-tools/site.js
  var PORTAL = "/Raetselportal/";
  var ORIGIN = "https://logic-masters.de";
  var OBSERVATION_KEY = "beobachtung";
  var OBSERVATION_LIST = { name: "Observation list", url: `${PORTAL}Suche/erweitert.php?suchliste=${OBSERVATION_KEY}` };
  var SEARCH_PAGE = "Suche/erweitert.php";
  var OVERVIEW_PAGE = "Statistik/uebersicht.php";
  var PUZZLE_PAGE = "Raetsel/zeigen.php";
  var LIST_PAGE = "Einstellungen/listen.php";
  var puzzleUrl = (id) => `${PORTAL}${PUZZLE_PAGE}?id=${encodeURIComponent(id)}`;
  var listActionUrl = (list, id, action) => `${PORTAL}${LIST_PAGE}?list=${list}&id=${encodeURIComponent(id)}&aktion=${action}`;
  var ignoreUrl = (id) => listActionUrl("ignoriert", id, "add");
  var stopObservingUrl = (id) => listActionUrl(OBSERVATION_KEY, id, "delete");
  var puzzles = (count) => `${count} solved puzzle${count === 1 ? "" : "s"}`;
  function isObservationPage({ pathname, search }) {
    const params = new URLSearchParams(search);
    const shows = (page, name) => pathname === PORTAL + page && params.get(name) === OBSERVATION_KEY;
    return shows(SEARCH_PAGE, "suchliste") || shows(OVERVIEW_PAGE, "suchliste") || shows(LIST_PAGE, "list");
  }
  function overviewUrl(searchUrl) {
    const url = new URL(searchUrl, ORIGIN);
    if (!url.pathname.endsWith(PORTAL + SEARCH_PAGE)) throw new Error(`${searchUrl} is not an extended search address`);
    url.pathname = PORTAL + OVERVIEW_PAGE;
    return url.pathname + url.search;
  }
  function parseOverview(html) {
    const found = [];
    for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
      const kind = /class="rp_uebersicht_(\w+)"/.exec(tag);
      const id = /href="[^"]*zeigen\.php\?id=([^"&]+)/.exec(tag);
      if (kind && id) found.push({ id: id[1], kind: kind[1] });
    }
    return found;
  }
  var idsOfKinds = (links, ...kinds) => links.filter((link) => kinds.includes(link.kind)).map((link) => link.id);
  function pickPuzzle(candidates, offered, current, random = Math.random) {
    if (candidates.length === 0) return null;
    if (candidates.every((puzzle) => puzzle === current)) return { only: true };
    let pool = candidates.filter((puzzle) => !offered.includes(puzzle));
    let kept = offered;
    if (pool.length === 0) {
      pool = candidates.filter((puzzle) => puzzle !== current);
      kept = [];
    }
    const id = pool[Math.floor(random() * pool.length)];
    return { only: false, id, offered: [...kept, id] };
  }

  // src/logic-masters-list-tools/lists.js
  var RANDOMS_KEY = "lm-list-tools:randoms";
  var DEFAULT_KEY = "lm-list-tools:default";
  var OFFERED_KEY = "lm-list-tools:offered:";
  var savedRandoms = (storage) => {
    const raw = storage.getItem(RANDOMS_KEY);
    return raw === null ? [] : JSON.parse(raw);
  };
  function allLists(storage) {
    const saved = savedRandoms(storage);
    return saved.some((list) => list.url === OBSERVATION_LIST.url) ? saved : [OBSERVATION_LIST, ...saved];
  }
  var saveLists = (storage, lists) => storage.setItem(RANDOMS_KEY, JSON.stringify(lists));
  function searchKey(searchUrl) {
    const url = new URL(searchUrl, ORIGIN);
    for (const name of ["sort", "start", "lang"]) url.searchParams.delete(name);
    url.searchParams.sort();
    return url.pathname + url.search;
  }
  var savedAs = (storage, searchUrl) => allLists(storage).find((list) => searchKey(list.url) === searchKey(searchUrl));
  var cleanName = (lists, name) => {
    const clean = String(name).trim();
    if (!clean) throw new Error("Give the list a name");
    if (lists.some((list) => list.name === clean)) throw new Error(`A list is already named "${clean}"`);
    return clean;
  };
  function addList(storage, name, address) {
    const text = String(address).trim();
    if (!text) throw new Error("An empty link is not an extended search address");
    const url = new URL(text, ORIGIN);
    overviewUrl(url.href);
    const saved = savedAs(storage, url.pathname + url.search);
    if (saved) throw new Error(`Already saved as "${saved.name}"`);
    const lists = allLists(storage);
    saveLists(storage, [...lists, { name: cleanName(lists, name), url: url.pathname + url.search }]);
  }
  var indexOfList = (lists, { name, url }) => {
    const at = lists.findIndex((list) => list.name === name && list.url === url);
    if (at < 0) throw new Error(`"${name}" is no longer saved`);
    return at;
  };
  function renameList(storage, list, name) {
    const lists = allLists(storage);
    const at = indexOfList(lists, list);
    const clean = cleanName(lists.filter((_, i) => i !== at), name);
    saveLists(storage, lists.map((other, i) => i === at ? { name: clean, url: other.url } : other));
    return { name: clean, url: list.url };
  }
  function moveList(storage, list, step) {
    const lists = [...allLists(storage)];
    const at = indexOfList(lists, list);
    const to = at + step;
    if (to < 0 || to >= lists.length) return;
    [lists[at], lists[to]] = [lists[to], lists[at]];
    saveLists(storage, lists);
  }
  function defaultList(storage) {
    const lists = allLists(storage);
    const url = storage.getItem(DEFAULT_KEY);
    return lists.find((list) => list.url === url) || lists.find((list) => list.url === OBSERVATION_LIST.url);
  }
  var setDefault = (storage, url) => storage.setItem(DEFAULT_KEY, url);
  function removeList(storage, list) {
    if (list.url === OBSERVATION_LIST.url) throw new Error("The observation list cannot be removed");
    const lists = allLists(storage);
    const at = indexOfList(lists, list);
    if (storage.getItem(DEFAULT_KEY) === list.url) setDefault(storage, OBSERVATION_LIST.url);
    saveLists(storage, lists.filter((_, i) => i !== at));
  }
  var offeredIn = (storage, url) => JSON.parse(storage.getItem(OFFERED_KEY + url) || "[]");

  // src/logic-masters-list-tools/requests.js
  var OPENED_KEY = "lm-list-tools:opened";
  var UNOBSERVE_GAP_MS = 2e3;
  var REQUEST_TIMEOUT_MS = 20 * 1e3;
  var NOTHING_UNSOLVED = "Nothing unsolved here";
  var ONLY_ONE_LEFT = "This is the only one left";
  function openedIn(storage) {
    try {
      const opened = JSON.parse(storage.getItem(OPENED_KEY) || "{}");
      return opened && typeof opened === "object" && !Array.isArray(opened) ? opened : {};
    } catch {
      return {};
    }
  }
  var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  var LOGIN_BOX = /type\s*=\s*["']?password/i;
  async function request(url) {
    const response = await fetch(url, { credentials: "same-origin", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (LOGIN_BOX.test(await response.clone().text())) throw new Error("the site shows its login box (logged in?)");
    return response;
  }
  async function overviewOf(url) {
    const response = await request(url);
    const wanted = new URL(url, ORIGIN).pathname;
    if (new URL(response.url).pathname !== wanted) throw new Error(`sent to ${new URL(response.url).pathname} instead of the overview (logged in?)`);
    return parseOverview(await response.text());
  }
  async function pickFor(searchUrl, current, skip) {
    const candidates = idsOfKinds(await overviewOf(overviewUrl(searchUrl)), "notsolved").filter((id) => id !== skip);
    const picked = pickPuzzle(candidates, offeredIn(sessionStorage, searchUrl), current);
    if (!picked) return { message: NOTHING_UNSOLVED };
    if (!("id" in picked)) return { message: ONLY_ONE_LEFT };
    sessionStorage.setItem(OFFERED_KEY + searchUrl, JSON.stringify(picked.offered));
    sessionStorage.setItem(OPENED_KEY, JSON.stringify({ ...openedIn(sessionStorage), [picked.id]: searchUrl }));
    return { address: puzzleUrl(picked.id) };
  }
  async function goToRandom(searchUrl, current, skip) {
    const picked = await pickFor(searchUrl, current, skip);
    if ("message" in picked) return picked.message;
    location.assign(picked.address);
    return void 0;
  }
  async function unobserveSolved(report) {
    const ids = idsOfKinds(await overviewOf(overviewUrl(OBSERVATION_LIST.url)), "solved", "bewmiss");
    if (ids.length === 0) return "No solved puzzles to remove";
    if (!window.confirm(`Remove ${puzzles(ids.length)} from your observation list?`)) return void 0;
    let removed = 0;
    for (const id of ids) {
      if (removed > 0) await sleep(UNOBSERVE_GAP_MS);
      try {
        await request(stopObservingUrl(id));
      } catch (error) {
        return `Removed ${removed} of ${ids.length}, then stopped: ${error.message}`;
      }
      removed++;
      report(`Removing... ${removed} of ${ids.length}`);
    }
    return `Removed ${puzzles(removed)}`;
  }

  // src/logic-masters-list-tools/controls.js
  var UNOBSERVE_LABEL = "Unobserve all solveds";
  var ADD_LABEL = "+ Add this search";
  var DIALOG_TITLE = "Manage lists";
  var CSS = `
  .lm-lt-button { box-sizing: border-box; margin: 0; font: bold 12px sans-serif; line-height: 16px; color: #000; background: #fff; border: 1px solid #000; border-radius: 5px; padding: 5px 10px; cursor: pointer; text-align: center; }
  .lm-lt-button.lm-lt-current { background: #ccf; }
  .lm-lt-button:hover:not(:disabled) { background: #88f; }
  .lm-lt-button:disabled { color: #888; cursor: default; }
  .lm-lt-shadow { box-shadow: 5px 5px 10px #000; }
  .lm-lt-row { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
  .lm-lt-box { box-sizing: border-box; display: flex; flex-direction: column; align-items: stretch; gap: 5px; padding: 8px 10px 10px; font: 12px sans-serif; color: #000; background: #fff; border: 1px solid #000; border-radius: 5px; box-shadow: 5px 5px 10px #000; overflow-y: auto; }
  .lm-lt-title { margin: 0 0 3px; padding: 0; font: bold 15px sans-serif; text-align: center; color: #000; }
  .lm-lt-separator { flex: none; border-top: 1px solid #000; margin: 3px 0; }
  .lm-lt-hint { font-size: 11px; font-style: italic; color: #555; text-align: center; }
  .lm-lt-input { box-sizing: border-box; min-width: 0; margin: 0; font: 12px sans-serif; color: #000; background: #fff; border: 1px solid #000; border-radius: 3px; padding: 4px 6px; }
  .lm-lt-dialog::backdrop { background: rgba(0, 0, 0, 0.4); }
  .lm-lt-dialog { border-color: #ccc; border-radius: 8px; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.25); padding: 12px 14px 14px; }
  .lm-lt-dialog .lm-lt-input { border-color: #bbc; }
  .lm-lt-dialog .lm-lt-separator { border-top-color: #ddd; }
  .lm-lt-button.lm-lt-primary { color: #fff; background: #3557b7; border-color: #3557b7; }
  .lm-lt-button.lm-lt-primary:hover:not(:disabled) { background: #2a4596; }
`;
  function makeButton(label, id, extra = "") {
    const button = element("button", { type: "button", textContent: label, className: `lm-lt-button ${extra}`.trim() });
    if (id) button.id = id;
    return button;
  }
  var menuBusy = (menu) => Boolean(menu.querySelector(".lm-list-tools-random:disabled"));
  async function withStatus(button, label, work) {
    button.disabled = true;
    let shown;
    try {
      shown = await work((text) => {
        button.textContent = text;
      });
    } catch (error) {
      shown = `${label}: ${error.message}`;
    }
    button.textContent = shown === void 0 ? label : shown;
    button.disabled = false;
  }
  function readLists() {
    try {
      return { lists: allLists(localStorage), current: defaultList(localStorage) };
    } catch (error) {
      return { lists: [OBSERVATION_LIST], current: OBSERVATION_LIST, unreadable: `Saved lists unreadable: ${error.message}` };
    }
  }
  var permanentLink = () => (
    /** @type {HTMLAnchorElement | null} */
    document.querySelector('.rp_permalink a[href*="erweitert.php"]')
  );
  function searchOnPage() {
    const link = permanentLink();
    if (!link) return null;
    const url = new URL(link.href, location.href);
    return url.pathname + url.search;
  }
  var runRandom = (button, label, url) => withStatus(button, label, () => goToRandom(url, null, null));
  var mainLabel = (list = readLists().current) => `Random: ${list.name}`;
  function relabelMain() {
    const main = (
      /** @type {HTMLButtonElement | null} */
      document.querySelector("#lm-list-tools-button")
    );
    if (main && !main.disabled) main.textContent = mainLabel();
  }
  var pressesEnter = (event) => event.key === "Enter" && !event.repeat;
  function ignoreHeldEnter(event) {
    if (event.key === "Enter" && event.repeat) event.preventDefault();
  }
  function addSlot(menu) {
    const slot = element("div", { className: "lm-list-tools-add" });
    slot.style.cssText = "display: flex; flex-direction: column; gap: 4px;";
    const disabled = (label, hint) => {
      const button = makeButton(label);
      button.disabled = true;
      slot.replaceChildren(button);
      if (hint) slot.append(element("div", { className: "lm-lt-hint", textContent: hint }));
      return slot;
    };
    const url = searchOnPage();
    if (url === null) return disabled(ADD_LABEL, "Open a search to add it.");
    const { unreadable } = readLists();
    if (unreadable) return disabled(ADD_LABEL);
    const saved = savedAs(localStorage, url);
    if (saved) return disabled(`Saved as "${saved.name}"`);
    const add = makeButton(ADD_LABEL);
    add.addEventListener("click", () => {
      const name = element("input", { type: "text", className: "lm-lt-input", placeholder: "Name" });
      name.setAttribute("aria-label", "Name for this search");
      name.style.flex = "1";
      const save = makeButton("Save");
      const failure = element("div", { className: "lm-lt-hint" });
      const submit = () => {
        try {
          addList(localStorage, name.value, url);
        } catch (error) {
          failure.textContent = error.message;
          return;
        }
        if (!menuBusy(menu)) fillMenu(menu);
        else slot.replaceWith(addSlot(menu));
        menu.focus();
      };
      save.addEventListener("click", submit);
      name.addEventListener("keydown", (event) => {
        if (pressesEnter(event)) submit();
      });
      slot.replaceChildren(element("div", { className: "lm-lt-row" }, name, save), failure);
      name.focus();
    });
    slot.append(add);
    return slot;
  }
  function markCurrent(entry, isCurrent) {
    entry.classList.toggle("lm-lt-current", isCurrent);
    if (isCurrent) entry.setAttribute("aria-current", "true");
    else entry.removeAttribute("aria-current");
  }
  function fillMenu(menu) {
    const { lists, current, unreadable } = readLists();
    menu.replaceChildren(element("h3", { className: "lm-lt-title", textContent: "Random from" }));
    if (unreadable) menu.append(element("div", { className: "lm-lt-hint", textContent: unreadable }));
    for (const list of lists) {
      const entry = makeButton(list.name, void 0, "lm-list-tools-random");
      markCurrent(entry, list.url === current.url);
      entry.addEventListener("click", () => {
        try {
          setDefault(localStorage, list.url);
        } catch (error) {
          entry.textContent = `${list.name}: not made the default: ${error.message}`;
          return;
        }
        relabelMain();
        for (const other of menu.querySelectorAll(".lm-list-tools-random")) markCurrent(other, other === entry);
        runRandom(entry, list.name, list.url);
      });
      menu.append(entry);
    }
    const manage = makeButton("Manage lists...", void 0, "lm-list-tools-manage");
    manage.disabled = Boolean(unreadable);
    manage.addEventListener("click", () => {
      menu.dispatchEvent(new Event("lm-close"));
      openManageDialog();
    });
    menu.append(element("div", { className: "lm-lt-separator" }), addSlot(menu), manage);
  }
  var menuItems = (menu) => (
    /** @type {HTMLButtonElement[]} */
    [...menu.querySelectorAll("button:not(:disabled)")]
  );
  function moveFocus(event, menu) {
    const step = (
      /** @type {Record<string, number>} */
      { ArrowDown: 1, ArrowUp: -1 }[event.key]
    );
    const items = menuItems(menu);
    const onMenu = event.target === menu;
    const at = items.indexOf(
      /** @type {HTMLButtonElement} */
      event.target
    );
    if (!step || !items.length || at < 0 && !onMenu) return;
    event.preventDefault();
    const next = onMenu ? step > 0 ? 0 : items.length - 1 : wrapIndex(at, step, items.length);
    items[next].focus();
  }
  function openManageDialog() {
    const opener = (
      /** @type {HTMLElement | null} */
      document.querySelector("#lm-list-tools-menu-button")
    );
    if (document.getElementById("lm-list-tools-dialog")) return;
    const rows = element("div");
    rows.style.cssText = "display: flex; flex-direction: column; gap: 5px;";
    const failure = element("div", { className: "lm-lt-hint", id: "lm-list-tools-failure" });
    failure.setAttribute("role", "alert");
    let closing = false;
    let renameRefused = false;
    const attempt = (change) => {
      failure.textContent = "";
      renameRefused = false;
      try {
        change();
        relabelMain();
        return true;
      } catch (error) {
        failure.textContent = error.message;
        return false;
      }
    };
    const fillRows = (keep = null) => {
      const lists = allLists(localStorage);
      rows.replaceChildren(...lists.map((saved, i) => {
        let list = saved;
        const name = element("input", { type: "text", className: "lm-lt-input", value: list.name });
        name.setAttribute("aria-label", "Name");
        name.style.flex = "1";
        name.addEventListener("change", () => {
          if (attempt(() => {
            list = renameList(localStorage, list, name.value);
          })) return;
          name.value = list.name;
          renameRefused = closing;
        });
        const act = (label, title, off, change, step = 0) => {
          const button = makeButton(label);
          button.title = title;
          button.setAttribute("aria-label", title);
          button.disabled = off;
          button.addEventListener("click", () => {
            if (attempt(change)) fillRows(step ? { row: i + step, title } : null);
          });
          return button;
        };
        const row = element(
          "div",
          { className: "lm-lt-row lm-list-tools-row" },
          name,
          act("\u2191", "Move up", i === 0, () => moveList(localStorage, list, -1), -1),
          act("\u2193", "Move down", i === lists.length - 1, () => moveList(localStorage, list, 1), 1),
          act("Remove", "Remove", list.url === OBSERVATION_LIST.url, () => removeList(localStorage, list))
        );
        return row;
      }));
      if (!keep) return;
      const moved = rows.children[keep.row];
      const arrows = (
        /** @type {HTMLButtonElement[]} */
        [...moved.querySelectorAll('button[aria-label^="Move"]')]
      );
      const same = arrows.find((button) => button.getAttribute("aria-label") === keep.title);
      const wanted = same && !same.disabled ? same : arrows.find((button) => !button.disabled);
      setTimeout(() => wanted?.focus(), 0);
    };
    const newName = element("input", { type: "text", className: "lm-lt-input", id: "lm-list-tools-new-name", placeholder: "Name" });
    newName.setAttribute("aria-label", "New list name");
    newName.style.width = "130px";
    const onPage = searchOnPage();
    const newLink = element("input", { type: "text", className: "lm-lt-input", id: "lm-list-tools-new-link", placeholder: "Paste permanent link to search", value: onPage === null ? "" : ORIGIN + onPage });
    newLink.setAttribute("aria-label", "New list link");
    newLink.style.flex = "1";
    const add = makeButton("Add", "lm-list-tools-new-add", "lm-lt-primary");
    const submit = () => {
      if (!attempt(() => addList(localStorage, newName.value, newLink.value))) return;
      newName.value = newLink.value = "";
      fillRows();
    };
    add.addEventListener("click", submit);
    for (const input of [newName, newLink]) input.addEventListener("keydown", (event) => {
      if (pressesEnter(event)) submit();
    });
    const done = makeButton("Done", "lm-list-tools-done", "lm-lt-primary");
    const box = element(
      "dialog",
      { id: "lm-list-tools-dialog", className: "lm-lt-box lm-lt-dialog" },
      element("h3", { className: "lm-lt-title", textContent: DIALOG_TITLE }),
      rows,
      element("div", { className: "lm-lt-separator" }),
      element("b", { textContent: "Add" }),
      element("div", { className: "lm-lt-row" }, newName, newLink, add),
      failure,
      element("div", { className: "lm-lt-row" }, done)
    );
    box.style.cssText = "width: min(520px, calc(100vw - 24px)); max-height: calc(100vh - 24px);";
    box.tabIndex = -1;
    box.setAttribute("aria-label", DIALOG_TITLE);
    let gone = false;
    const finish = () => {
      if (gone) return;
      gone = true;
      box.remove();
      opener?.focus();
    };
    const close = () => {
      closing = true;
      const focused = (
        /** @type {HTMLElement | null} */
        document.activeElement
      );
      if (focused && box.contains(focused)) focused.blur();
      closing = false;
      if (renameRefused) {
        renameRefused = false;
        return;
      }
      box.close();
      finish();
    };
    box.addEventListener("keydown", ignoreHeldEnter);
    box.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
    box.addEventListener("close", finish);
    done.addEventListener("mousedown", () => {
      closing = true;
    });
    done.addEventListener("click", close);
    const outside = (event) => {
      const { left, right, top, bottom } = box.getBoundingClientRect();
      return event.target === box && (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom);
    };
    let pressed = false;
    box.addEventListener("mousedown", (event) => {
      pressed = outside(event);
      if (pressed) closing = true;
    });
    box.addEventListener("click", (event) => {
      if (pressed && outside(event)) close();
    });
    attempt(fillRows);
    document.body.append(box);
    box.showModal();
    box.focus();
  }
  function withUnobserveBeside(split) {
    const row = element("div", { className: "lm-lt-row" }, split);
    if (!isObservationPage(location)) return row;
    const unobserve = makeButton(UNOBSERVE_LABEL, void 0, "lm-list-tools-unobserve lm-lt-shadow");
    unobserve.style.color = "#c00";
    unobserve.addEventListener("click", () => withStatus(unobserve, UNOBSERVE_LABEL, unobserveSolved));
    row.prepend(unobserve);
    return row;
  }
  var CORNER_MARGIN_PX = 16;
  var CORNER_GAP_PX = 10;
  var BUTTON_HEIGHT_PX = 28;
  var CORNER_TOP_PX = CORNER_MARGIN_PX + 2 * BUTTON_HEIGHT_PX + CORNER_GAP_PX;
  function addCornerMenu() {
    const corner = element("div", { id: "lm-list-tools" });
    corner.style.cssText = `position: fixed; right: ${CORNER_MARGIN_PX}px; bottom: ${CORNER_MARGIN_PX}px; z-index: 2147483647; display: flex; flex-direction: column; align-items: flex-end; gap: ${CORNER_GAP_PX}px;`;
    const menu = element("div", { id: "lm-list-tools-menu", className: "lm-lt-box" });
    menu.style.cssText = "width: 230px; max-height: calc(100vh - 110px);";
    menu.tabIndex = -1;
    const main = makeButton(mainLabel(), "lm-list-tools-button");
    main.style.borderRadius = "5px 0 0 5px";
    main.addEventListener("click", () => {
      const { current } = readLists();
      runRandom(main, mainLabel(current), current.url);
    });
    const caret = makeButton("\u25BE", "lm-list-tools-menu-button");
    caret.setAttribute("aria-label", "Lists");
    caret.style.borderRadius = "0 5px 5px 0";
    caret.style.borderLeft = "none";
    const split = element("div", { className: "lm-lt-shadow" }, main, caret);
    split.style.cssText = "display: flex; border-radius: 5px;";
    const show = (open) => {
      menu.hidden = !open;
      menu.style.display = open ? "flex" : "none";
      caret.setAttribute("aria-expanded", String(open));
    };
    show(false);
    caret.addEventListener("click", (event) => {
      if (menu.hidden && !menuBusy(menu)) {
        fillMenu(menu);
        relabelMain();
      }
      show(menu.hidden);
      if (event.detail === 0 && !menu.hidden) menuItems(menu)[0]?.focus();
    });
    window.addEventListener("storage", (event) => {
      if (event.storageArea === localStorage && (event.key === null || event.key === DEFAULT_KEY || event.key === RANDOMS_KEY)) relabelMain();
    });
    menu.addEventListener("keydown", (event) => moveFocus(event, menu));
    menu.addEventListener("keydown", ignoreHeldEnter);
    menu.addEventListener("lm-close", () => show(false));
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      const inMenu = menu.contains(document.activeElement);
      show(false);
      if (inMenu) caret.focus();
    }, true);
    document.addEventListener("click", (event) => {
      const target = (
        /** @type {Node} */
        event.target
      );
      if (target !== caret && !menu.contains(target)) show(false);
    }, true);
    corner.append(menu, withUnobserveBeside(split));
    document.head.append(element("style", { textContent: CSS }));
    document.body.append(corner);
    return corner;
  }
  function addPuzzleButtons(corner, opened, id) {
    const next = makeButton("Next", "lm-list-tools-next", "lm-lt-shadow");
    next.addEventListener("click", () => withStatus(next, "Next", () => goToRandom(opened.url, id, null)));
    const ignore = makeButton("Ignore", "lm-list-tools-ignore", "lm-lt-shadow");
    ignore.addEventListener("click", () => withStatus(ignore, "Ignore", async () => {
      await request(ignoreUrl(id));
      try {
        return await goToRandom(opened.url, id, id);
      } catch (error) {
        return `Ignored, but the next pick failed: ${error.message}`;
      }
    }));
    corner.prepend(element("div", { id: "lm-list-tools-puzzle", className: "lm-lt-row" }, ignore, next));
  }
  function openedPuzzle() {
    if (!location.pathname.endsWith(`${PORTAL}${PUZZLE_PAGE}`)) return null;
    const id = new URLSearchParams(location.search).get("id");
    const url = id && openedIn(sessionStorage)[id];
    return id && typeof url === "string" ? { opened: { url, id }, id } : null;
  }
  function addSearchRandom() {
    const url = searchOnPage();
    if (url === null) return;
    const label = "Random from this search";
    const button = makeButton(label, "lm-list-tools-search");
    button.style.marginLeft = "8px";
    button.addEventListener("click", () => runRandom(button, label, url));
    permanentLink().after(button);
  }

  // src/logic-masters-list-tools/logic-masters-list-tools.js
  function init() {
    const corner = addCornerMenu();
    const puzzle = openedPuzzle();
    if (puzzle) addPuzzleButtons(corner, puzzle.opened, puzzle.id);
    addSearchRandom();
  }
  launch("logic-masters-list-tools", () => onDocumentReady(init));
  return __toCommonJS(logic_masters_list_tools_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
