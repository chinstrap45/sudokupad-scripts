// ==UserScript==
// @name         SudokuPad UI Tweaks
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.1.187
// @author       ChinStrap
// @description  Small changes to SudokuPad, each chosen in a settings dialog.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/ui-tweaks.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/ui-tweaks.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/ui-tweaks.user.js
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

  // src/ui-tweaks/ui-tweaks.js
  var ui_tweaks_exports = {};
  __export(ui_tweaks_exports, {
    CELL_WIDTH: () => CELL_WIDTH,
    CENTER_MARK_WIDTHS: () => CENTER_MARK_WIDTHS,
    DEFAULT_OPTIONS: () => DEFAULT_OPTIONS,
    DIGIT_SIZES: () => DIGIT_SIZES,
    FEATURES: () => FEATURES,
    FIREFOX_CENTER_MARK_WIDTHS: () => FIREFOX_CENTER_MARK_WIDTHS,
    FIREFOX_LARGE_CENTER_MARK_WIDTHS: () => FIREFOX_LARGE_CENTER_MARK_WIDTHS,
    HALO_STRENGTHS: () => HALO_STRENGTHS,
    LARGE_CENTER_MARK_WIDTHS: () => LARGE_CENTER_MARK_WIDTHS,
    MARK_HALO_SIZES: () => MARK_HALO_SIZES,
    MARK_SIZES: () => MARK_SIZES,
    MARK_WEIGHTS: () => MARK_WEIGHTS,
    MINIMAP_ASKED_KEY: () => MINIMAP_ASKED_KEY,
    MINIMAP_CORNERS: () => MINIMAP_CORNERS,
    MINIMAP_SIZES: () => MINIMAP_SIZES,
    OPTIONS: () => OPTIONS,
    READERS: () => READERS,
    REDRAW_WAIT_MS: () => REDRAW_WAIT_MS,
    SIZE_RANGES: () => SIZE_RANGES,
    SLOW_NOTE: () => SLOW_NOTE,
    SLOW_OPTIONS: () => SLOW_OPTIONS,
    VERSION: () => VERSION,
    WHEEL_NOTCH: () => WHEEL_NOTCH,
    accumulateWheel: () => accumulateWheel,
    addColorPage: () => addColorPage,
    addedPageCount: () => addedPageCount,
    boxOf: () => boxOf,
    buildBoardCss: () => buildBoardCss,
    buildCss: () => buildCss,
    buildHaloCss: () => buildHaloCss,
    centerMarkScale: () => centerMarkScale,
    colorPageCss: () => colorPageCss,
    copiedSettings: () => copiedSettings,
    cornerStyle: () => cornerStyle,
    firstMinimapChoice: () => firstMinimapChoice,
    frameOfPixels: () => frameOfPixels,
    gridFrame: () => gridFrame,
    ignoreKey: () => ignoreKey,
    isHeldTabToStop: () => isHeldTabToStop,
    letterKeyHandlers: () => letterKeyHandlers,
    limitRightDrag: () => limitRightDrag,
    mapSize: () => mapSize,
    mapToScreen: () => mapToScreen,
    opensOnDigits: () => opensOnDigits,
    paintablePalette: () => paintablePalette,
    panToCentre: () => panToCentre,
    pastedOptions: () => pastedOptions,
    reachPastGrid: () => reachPastGrid,
    readOptions: () => readOptions,
    removeColorPage: () => removeColorPage,
    samePalette: () => samePalette,
    sampleBoardSvg: () => sampleBoardSvg,
    saveOptions: () => saveOptions,
    screenToMap: () => screenToMap,
    setLetterModeUnder: () => setLetterModeUnder,
    sizeText: () => sizeText,
    snapToGrid: () => snapToGrid,
    steppedIndex: () => steppedIndex,
    wheelDelta: () => wheelDelta,
    withInertTab: () => withInertTab,
    withoutAddedPages: () => withoutAddedPages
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
      const decide = () => {
        if (megapackRuns()) return addId(root, IDLE_ATTRIBUTE, id);
        writePartsNote(storage, readPartsNote(storage).filter((other) => other !== id));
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
  function onSudokuPad(start) {
    inBrowser(() => {
      if (typeof Framework !== "undefined") return start();
      document.addEventListener("DOMContentLoaded", () => {
        if (typeof Framework !== "undefined") start();
      }, { once: true });
    });
  }
  var keptStarts = null;
  var inMegapack = false;
  var insideMegapack = () => inMegapack;
  var namedMegapack = null;
  var megapackInfo = () => namedMegapack;
  function launch(id, start, { alone = false } = {}) {
    if (keptStarts !== null) keptStarts.set(id, start);
    else if (inMegapack || alone || typeof document === "undefined") start();
    else startUnlessMegapack(id, start);
  }

  // lib/sudokupad.js
  var NOTICE_HOST_ID = "sudokupad-scripts-notices";
  var BOARD_SELECTOR = "#board";
  var SUDOKUPAD_PURPLE = "#6a1b9a";
  var REPORT_URL = "https://github.com/chinstrap45/sudokupad-scripts/issues/new";
  var MOVED_FILES = { "color-by-digit": "auto-color-cells" };
  var installUrl = (script) => `https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/${MOVED_FILES[script] ?? script}.user.js`;
  var offSentence = (name, labels) => `${name}: ${labels.join(", ")} ${labels.length === 1 ? "is" : "are"} off because SudokuPad changed.`;
  var PAGE_VERSION = /\?v=(\d+(?:\.\d+)+)/;
  var INTERNAL_KINDS = {
    function: (value) => typeof value === "function",
    array: Array.isArray,
    integer: Number.isInteger,
    number: (value) => typeof value === "number",
    object: (value) => Boolean(value) && typeof value === "object"
  };
  function readInternal(roots, path) {
    const [root, ...keys] = path.split(".");
    return keys.reduce((owner, key) => owner === void 0 || owner === null ? void 0 : owner[key], roots[root]);
  }
  function lackingInternals(features, roots) {
    const lacking = /* @__PURE__ */ new Map();
    Object.entries(features).forEach(([name, { needs }]) => {
      const missing = Object.entries(needs).find(([path, kind]) => !INTERNAL_KINDS[kind](readInternal(roots, path)));
      if (missing) lacking.set(missing[0], [...lacking.get(missing[0]) || [], name]);
    });
    return lacking;
  }
  function sudokupadVersion(doc) {
    const found = PAGE_VERSION.exec(doc.documentElement.outerHTML);
    return found ? found[1] : null;
  }
  var ERROR_LOG_KEY = "sudokupad-scripts-error-log";
  var ERROR_LOG_LIMIT = 50;
  var isRefusedWrite = (error) => Boolean(error) && error.name === "QuotaExceededError";
  var REPORT_STACK_LIMIT = 1200;
  function readErrorLog(store) {
    const saved = store.getItem(ERROR_LOG_KEY);
    if (saved === null) return [];
    const log = JSON.parse(saved);
    if (!Array.isArray(log)) throw new Error("the saved error log is not a list");
    return log;
  }
  function clearErrorLog(store) {
    store.removeItem(ERROR_LOG_KEY);
  }
  var withStack = (headline, stack) => typeof stack !== "string" || stack === "" ? headline : stack.startsWith(headline) ? stack : `${headline}
${stack}`;
  function formatErrorLog(log) {
    if (log.length === 0) return "The error log is empty.";
    return [...log].reverse().map((record) => [
      `${record.time} ${record.script}@${record.version} on SudokuPad ${record.sudokupad || "unknown"}: ${record.feature}`,
      `  ${record.url}`,
      record.missing ? `  SudokuPad has no ${record.missing}` : withStack(record.name ? `${record.name}: ${record.message}` : record.message, record.stack).split("\n").map((line) => `  ${line}`).join("\n")
    ].join("\n")).join("\n\n");
  }
  function reportUrl({ name, version, sudokupad, off }) {
    const shownVersion = sudokupad || "unknown";
    const labels = off.map((feature) => feature.label).join(", ");
    const body = [
      `Script: ${name} ${version}`,
      `SudokuPad version: ${shownVersion}`,
      "",
      ...off.map(({ label, why }) => `- ${label}: ${typeof why === "string" ? `SudokuPad has no ${why}` : withStack(String(why), why && why.stack).slice(0, REPORT_STACK_LIMIT)}`)
    ].join("\n");
    return `${REPORT_URL}?${new URLSearchParams({ title: `${name}: ${labels} off on SudokuPad ${shownVersion}`, body })}`;
  }
  function megapackReportUrl(megapack, { sudokupad, parts }) {
    const shownVersion = sudokupad || "unknown";
    const labelsOf = (off) => off.map((feature) => feature.label).join(", ");
    const body = [
      `Script: ${megapack.name} ${megapack.version}`,
      `SudokuPad version: ${shownVersion}`,
      "",
      ...parts.flatMap(({ name, version, off }) => [
        `Part: ${name} ${version}`,
        ...off.map(({ label, why }) => `- ${label}: ${typeof why === "string" ? `SudokuPad has no ${why}` : withStack(String(why), why && why.stack).slice(0, REPORT_STACK_LIMIT)}`)
      ])
    ].join("\n");
    const title = `${megapack.name}: ${parts.map(({ name, off }) => `${name} ${labelsOf(off)}`).join("; ")} off on SudokuPad ${shownVersion}`;
    return `${REPORT_URL}?${new URLSearchParams({ title, body })}`;
  }
  var megapackParts = /* @__PURE__ */ new Map();
  var megapackBar = null;
  function showMegapackBar(doc, megapack) {
    if (megapackBar) megapackBar.remove();
    megapackBar = null;
    const parts = [...megapackParts.values()].filter(({ shown }) => shown.length > 0);
    if (parts.length === 0 || !doc.body) return;
    const host = noticeHost(doc);
    const bar = doc.createElement("div");
    bar.setAttribute("data-script", megapack.script);
    bar.style.cssText = NOTICE_BAR_CSS;
    const text = doc.createElement("span");
    text.textContent = `${megapack.name}: ${parts.map(({ name, shown }) => `${name} (${shown.map((reason) => reason.label).join(", ")})`).join(", ")} ${parts.length === 1 && parts[0].shown.length === 1 ? "is" : "are"} off because SudokuPad changed.`;
    const update = noticeLink(doc, "Check for an update", installUrl(megapack.script));
    const report = noticeLink(doc, "Report", megapackReportUrl(megapack, { sudokupad: parts[0].sudokupad, parts: parts.map(({ name, version, shown }) => ({ name, version, off: shown })) }));
    const dismiss = dismissButton(doc);
    dismiss.addEventListener("click", () => {
      parts.forEach((part) => part.dismiss());
      showMegapackBar(doc, megapack);
    });
    bar.append(text, update, report, dismiss);
    host.append(bar);
    megapackBar = bar;
  }
  var NOTICE_HOST_CSS = "position: fixed; left: 50%; bottom: 8px; transform: translateX(-50%); z-index: 10000; display: flex; flex-direction: column; gap: 4px; align-items: center;";
  var NOTICE_BAR_CSS = `display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 14px; border-radius: 6px; background: ${SUDOKUPAD_PURPLE}; color: #fff; font: 14px/1.3 sans-serif; box-shadow: 0 2px 6px rgba(0, 0, 0, .3);`;
  var NOTICE_LINK_CSS = "color: #fff; font-weight: bold; text-decoration: underline; white-space: nowrap;";
  var NOTICE_DISMISS_CSS = "background: none; border: none; color: #fff; font-size: 18px; line-height: 1; padding: 0 4px; cursor: pointer;";
  function noticeHost(doc) {
    let host = doc.getElementById(NOTICE_HOST_ID);
    if (!host) {
      host = doc.createElement("div");
      host.id = NOTICE_HOST_ID;
      host.style.cssText = NOTICE_HOST_CSS;
      host.addEventListener("mousedown", (event) => event.stopPropagation());
      doc.body.append(host);
    }
    return host;
  }
  function dismissButton(doc) {
    const dismiss = doc.createElement("button");
    dismiss.type = "button";
    dismiss.textContent = "\xD7";
    dismiss.title = "Dismiss";
    dismiss.setAttribute("aria-label", "Dismiss");
    dismiss.style.cssText = NOTICE_DISMISS_CSS;
    return dismiss;
  }
  function noticeLink(doc, text, href) {
    const link = doc.createElement("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = text;
    link.style.cssText = NOTICE_LINK_CSS;
    return link;
  }
  var LATE_WAIT_MS = 5e3;
  var LATE_POLL_MS = 50;
  function createGuard({ script, name, version, features }) {
    const reasons = [];
    let page = null;
    const dismissKey = `${script}-notice`;
    const dismissedHere = [];
    let storeFailed = false;
    const savesDismissals = () => !storeFailed && page.sudokupad !== null && typeof page.store.getData === "function" && typeof page.store.setData === "function";
    function useStore(fn) {
      try {
        return fn();
      } catch (error) {
        storeFailed = true;
        console.warn(`${script}: a dismissal of the notice bar cannot be saved, so it holds for this page load only:`, error);
        return null;
      }
    }
    const dismissed = () => {
      const saved = savesDismissals() ? useStore(() => page.store.getData(dismissKey)) : null;
      return [...saved && saved.version === page.sudokupad && Array.isArray(saved.features) ? saved.features : [], ...dismissedHere];
    };
    let sudokupad = null;
    let logFailed = false;
    function recordFeatureOff(label, why) {
      if (logFailed) return;
      const fields = typeof why === "string" ? { missing: why } : { name: why && why.name, message: String(why && why.message !== void 0 ? why.message : why), stack: why && why.stack };
      try {
        const log = readErrorLog(globalThis.localStorage);
        const same = (record) => record.script === script && record.version === version && record.sudokupad === sudokupad && record.feature === label && record.missing === fields.missing;
        if (fields.missing && log.some(same)) return;
        log.push({ time: (/* @__PURE__ */ new Date()).toISOString(), script, version, sudokupad, feature: label, url: globalThis.location.href, ...fields });
        globalThis.localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(log.slice(-ERROR_LOG_LIMIT)));
      } catch (error) {
        logFailed = true;
        console.warn(`${script}: the error log cannot be saved, so ${label} and later features turned off are not recorded:`, error);
      }
    }
    let bar = null;
    function showNotice() {
      if (bar) bar.remove();
      bar = null;
      const gone = dismissed();
      const shown = reasons.filter((reason) => !gone.includes(reason.name));
      const megapack = megapackInfo();
      if (megapack && megapack.script !== script) {
        const dismissShown = () => {
          dismissedHere.push(...shown.map((reason) => reason.name));
          if (savesDismissals()) useStore(() => page.store.setData(dismissKey, { version: page.sudokupad, features: dismissed() }));
          megapackParts.delete(script);
        };
        if (shown.length === 0) megapackParts.delete(script);
        else megapackParts.set(script, { name, version, shown, sudokupad: page.sudokupad, dismiss: dismissShown });
        showMegapackBar(page.doc, megapack);
        return;
      }
      if (shown.length === 0 || !page.doc.body) return;
      const { doc } = page;
      const host = noticeHost(doc);
      bar = doc.createElement("div");
      bar.setAttribute("data-script", script);
      bar.style.cssText = NOTICE_BAR_CSS;
      const text = doc.createElement("span");
      text.textContent = offSentence(name, shown.map((reason) => reason.label));
      const update = noticeLink(doc, "Check for an update", installUrl(script));
      const report = noticeLink(doc, "Report", reportUrl({ name, version, sudokupad: page.sudokupad, off: shown }));
      const dismiss = dismissButton(doc);
      dismiss.addEventListener("click", () => {
        dismissedHere.push(...shown.map((reason) => reason.name));
        if (savesDismissals()) useStore(() => page.store.setData(dismissKey, { version: page.sudokupad, features: dismissed() }));
        showNotice();
      });
      bar.append(text, update, report, dismiss);
      host.append(bar);
    }
    const told = /* @__PURE__ */ new Set();
    function tell(text) {
      if (told.has(text) || !page || !page.doc.body) return;
      told.add(text);
      const { doc } = page;
      const host = noticeHost(doc);
      const message = doc.createElement("div");
      message.setAttribute("data-script", script);
      message.style.cssText = NOTICE_BAR_CSS;
      const span = doc.createElement("span");
      span.textContent = text;
      const dismiss = dismissButton(doc);
      dismiss.addEventListener("click", () => message.remove());
      message.append(span, dismiss);
      host.append(message);
    }
    const offListeners = [];
    let dialogActions = 0;
    const storeFailures = /* @__PURE__ */ new WeakSet();
    function createFeature(featureName, declared) {
      const { label, onSkip } = declared;
      const feature = {
        label,
        off: false,
        skip(why, installed = true) {
          if (feature.off) return;
          feature.off = true;
          reasons.push({ name: featureName, label, why });
          recordFeatureOff(label, why);
          if (installed) {
            console.warn(`${script}: ${label} skipped because SudokuPad changed:`, why);
            try {
              if (onSkip) onSkip();
            } catch (error) {
              console.warn(`${script}: could not undo ${label}:`, error);
            }
          }
          if (page) showNotice();
          offListeners.forEach((listener) => listener());
        },
        // For a `late` feature: runs `fn` once its internals are there, or turns the feature off after LATE_WAIT_MS. Polled, since SudokuPad announces no event when a feature file has loaded.
        async whenPresent(fn) {
          const lacking = () => lackingInternals({ [featureName]: declared }, currentRoots());
          const patience = currentRoots().app === void 0 ? 0 : LATE_WAIT_MS;
          for (let waited = 0; lacking().size > 0 && waited < patience; waited += LATE_POLL_MS) {
            await new Promise((resolve) => setTimeout(resolve, LATE_POLL_MS));
          }
          const [missing] = lacking().keys();
          if (missing === void 0) return feature.run(fn);
          reportMissing(missing, [featureName]);
        },
        run(fn, fallback = () => {
        }) {
          if (feature.off) return fallback();
          try {
            return fn();
          } catch (error) {
            if (storeFailures.has(error)) throw error;
            feature.skip(error);
            return fallback();
          }
        },
        bind(handler, fallback) {
          return (...args) => feature.run(() => handler(...args), fallback);
        },
        // An action the user asked for in a dialog: its throw goes on to the caller and leaves the feature on, so the caller can write the
        // earlier values back and say why; one with the feature off throws saying so. A store write that fails in it throws on too.
        runInDialog(fn) {
          if (feature.off) throw new Error(`${name} turned off its ${label}`);
          dialogActions++;
          try {
            return fn();
          } finally {
            dialogActions--;
          }
        },
        // SudokuPad's code runs only through `stock` or `stock.sudokupad`, so a throw from it passes through as SudokuPad's own. After the
        // body's own throw, the original runs only if nothing was sent for this event: a click half sent must not be sent again. A call
        // that sends nothing (`stock.sudokupad(fn, false)`) leaves the original to run.
        wrap(owner, method, body) {
          const original = owner[method];
          owner[method] = /** @param {any[]} args SudokuPad's own arguments, passed on whole */
          function(...args) {
            if (feature.off) return original.apply(this, args);
            let reached = false;
            let result;
            let failure = null;
            const callSudokupad = (fn, sends = true) => {
              if (sends) reached = true;
              try {
                return fn();
              } catch (error) {
                failure = { error };
                throw error;
              }
            };
            const stock = (...stockArgs) => callSudokupad(() => {
              result = original.apply(this, stockArgs);
              return result;
            });
            stock.sudokupad = callSudokupad;
            try {
              return body.call(this, stock, ...args);
            } catch (error) {
              if (failure && failure.error === error) throw error;
              feature.skip(error);
              return reached ? result : original.apply(this, args);
            }
          };
        }
      };
      return feature;
    }
    let currentRoots = () => ({ Framework });
    const guarded = Object.fromEntries(Object.entries(features).map(([featureName, declared]) => [featureName, createFeature(featureName, declared)]));
    function reportMissing(missing, names) {
      names.forEach((featureName) => guarded[featureName].skip(missing, false));
      console.warn(`${script}: ${names.map((featureName) => features[featureName].label).join(", ")} skipped because SudokuPad has no ${missing}`);
    }
    function probe({ roots, store = Framework, doc = document }) {
      sudokupad = sudokupadVersion(doc);
      const probed = Object.fromEntries(Object.entries(features).filter(([, { late }]) => !late));
      lackingInternals(probed, roots).forEach((names, missing) => reportMissing(missing, names));
      page = { store, doc, sudokupad };
      showNotice();
    }
    const startup = createFeature("startup", { label: "startup" });
    const startupFailed = (error) => startup.skip(error);
    const catchStartup = (fn) => (...args) => {
      try {
        return Promise.resolve(fn(...args)).catch(startupFailed);
      } catch (error) {
        startupFailed(error);
        return Promise.resolve();
      }
    };
    function start(begin, { roots = () => ({}) } = {}) {
      const run = catchStartup((app) => {
        currentRoots = () => ({ Framework, app, ...roots() });
        probe({ roots: currentRoots() });
        return begin(app);
      });
      return typeof Framework.getApp === "function" ? Framework.getApp().then(run, startupFailed) : run(void 0);
    }
    function storeFor(feature) {
      const throwMarked = (error) => {
        if (Object(error) === error) storeFailures.add(error);
        throw error;
      };
      const write = (fn) => {
        if (feature.off) return;
        try {
          fn();
        } catch (error) {
          if (dialogActions > 0) throwMarked(error);
          if (!isRefusedWrite(error)) return feature.skip(error);
          console.warn(`${script}: ${feature.label} could not save, the browser refused the write:`, error);
          tell(`${name}: the browser has no room left, so ${feature.label} could not be saved.`);
        }
      };
      const read = (key) => {
        if (feature.off) return null;
        try {
          return Framework.getData(key);
        } catch (error) {
          throwMarked(error);
        }
      };
      return {
        getData: (key) => dialogActions > 0 ? read(key) : feature.run(() => Framework.getData(key), () => null),
        setData: (key, value) => write(() => Framework.setData(key, value)),
        removeData: (key) => write(() => Framework.removeData(key)),
        keep: (key, value) => feature.run(() => Framework.setData(key, value))
      };
    }
    const dialogsFor = (feature) => ({
      get settingGroups() {
        return Framework.settingGroups;
      },
      addGroup: (group) => Framework.addGroup(group),
      addSetting: (setting) => Framework.addSetting(setting),
      showDialog: (options) => Framework.showDialog(options),
      closeDialog: () => feature.run(() => Framework.closeDialog())
    });
    const offNote = (runs) => runs.length > 0 && runs.every((feature) => feature.off) ? offSentence(name, runs.map((feature) => feature.label)) : null;
    const onOff = (owner, listener) => {
      offListeners.push(owner.bind(listener));
    };
    return { features: guarded, get off() {
      return reasons.map((reason) => reason.label);
    }, offNote, onOff, probe, start, catchStartup, storeFor, dialogsFor };
  }

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var rem = (value) => Math.round(value * 100) / 100;
  var typedIntoField = (event) => Boolean(event.target && event.target.closest && event.target.closest("input, textarea, select, [contenteditable]"));
  var hasChord = (event) => Boolean(event.ctrlKey || event.altKey || event.metaKey);
  var PRIMARY_BUTTON = 0;
  var DIALOG_PURPLE = "#6b3fa0";
  var MIN_TARGET_PX = 24;
  function writeStyle(id, css, doc = document) {
    let style = doc.getElementById(id);
    if (!style) {
      style = doc.createElement("style");
      style.id = id;
      doc.head.appendChild(style);
    }
    if (style.textContent !== css) style.textContent = css;
  }
  var wrapIndex = (index, delta, count) => ((index + delta) % count + count) % count;

  // lib/press-end.js
  var RELEASE_EVENTS = ["pointerup", "pointercancel", "mouseup", "touchend"];
  var PRESS_END_EVENTS = ["pointerup", "pointercancel"];
  function dropUntilPressEnds(types, target = window) {
    const drop = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const stop = () => {
      types.forEach((type) => target.removeEventListener(type, drop, true));
      PRESS_END_EVENTS.forEach((type) => target.removeEventListener(type, end, true));
      target.removeEventListener("pointerdown", stop, true);
    };
    const end = () => setTimeout(stop, 0);
    PRESS_END_EVENTS.forEach((type) => target.addEventListener(type, end, true));
    target.addEventListener("pointerdown", stop, true);
    types.forEach((type) => target.addEventListener(type, drop, true));
  }

  // lib/press-claim.js
  var PRESS_CLAIM_ATTRIBUTE = "data-sudokupad-scripts-press-claimed";
  var pressClaimCount = () => Number(document.documentElement.getAttribute(PRESS_CLAIM_ATTRIBUTE)) || 0;
  function claimPress() {
    document.documentElement.setAttribute(PRESS_CLAIM_ATTRIBUTE, String(pressClaimCount() + 1));
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      const left = pressClaimCount() - 1;
      if (left > 0) document.documentElement.setAttribute(PRESS_CLAIM_ATTRIBUTE, String(left));
      else document.documentElement.removeAttribute(PRESS_CLAIM_ATTRIBUTE);
    };
  }

  // lib/settings-dialog.js
  var SETTINGS_SECTION = { name: "chinstrapsscripts", label: "ChinStrap's Script Settings" };
  var FALLBACK_GROUP = "experimental";
  var TITLE_MUTED = "#777";
  var CONTROL_HOVER = "#f3e5f5";
  var DIALOG_RULE = "#e3dff0";
  var DIALOG_BUTTON_FACE = "#f1eff5";
  var DIALOG_BUTTON_INK = "#333";
  var DIALOG_BUTTON_BORDER = "#cfc9db";
  var DIALOG_SAVE_BORDER = "#5a3489";
  var DIALOG_SAVE_HOVER = "#4f2d78";
  var DIALOG_TOOLS_HOVER = "#f0edf5";
  var STATUS_ERROR_COLOR = "#b3261e";
  var CONTENT_INSET = "16px";
  var DIALOG_FACE = "#fff";
  var ROW_FOOT_PX = 6;
  var ROW_CLEARANCE_PX = 120;
  var DROPDOWN_ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='${encodeURIComponent(DIALOG_PURPLE)}'/%3E%3C/svg%3E")`;
  var FIELD_BORDER = "#b9b0c9";
  var FIELD_FACE = `font-size: 1rem; color: ${DIALOG_BUTTON_INK}; border: 1px solid ${FIELD_BORDER}; border-radius: 6px;`;
  var SELECT_FACE = `font-size: 1rem; font-weight: 500; color: ${DIALOG_PURPLE}; border: 2px solid ${DIALOG_PURPLE}; border-radius: 6px;`;
  var CHECKBOX_PX = 18;
  var CHECKBOX_GAP_PX = 8;
  var SWITCH_PX = 38;
  var FIELD_INDENT_PX = SWITCH_PX + CHECKBOX_GAP_PX;
  var SWITCH_PICTURE_PROPERTY = "--icon-toggle";
  var SWITCH_CLASS = "setting-toggle";
  var PRESS_LAYER = "box-shadow: inset 0 0 0 100vmax rgb(0 0 0 / .1)";
  var STATUS_ATTRIBUTE = 'data-role="settings-status"';
  var STATUS_SELECTOR = `[${STATUS_ATTRIBUTE}]`;
  var REFUSAL_ATTRIBUTE = 'data-role="refusal"';
  var refusalId = (fieldId) => `${fieldId}-refusal`;
  function setDialogStatus(dialog, message, { error = false } = {}) {
    const status = (
      /** @type {HTMLElement} */
      dialog.querySelector(STATUS_SELECTOR)
    );
    status.textContent = message;
    if (error) status.dataset.tone = "error";
    else delete status.dataset.tone;
  }
  function clearDialogError(dialog) {
    if (
      /** @type {HTMLElement} */
      dialog.querySelector(STATUS_SELECTOR).dataset.tone === "error"
    ) setDialogStatus(dialog, "");
  }
  function markRefused(field, slot, message) {
    slot.textContent = message;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", slot.id);
  }
  function clearRefusal(field) {
    if (!field.hasAttribute("aria-invalid")) return;
    field.ownerDocument.getElementById(refusalId(field.id)).textContent = "";
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
  }
  function snapshotStore(store, keys, holdMirror = () => () => {
  }) {
    const before = keys.map((key) => [key, store.getData(key)]);
    const putMirrorBack = holdMirror();
    return () => {
      const failures = [];
      before.forEach(([key, value]) => {
        try {
          if (value == null) store.removeData(key);
          else store.setData(key, value);
        } catch (error) {
          failures.push(error);
        }
      });
      putMirrorBack();
      if (failures.length > 0) throw failures[0];
    };
  }
  var errorText = (error) => error?.message ?? String(error);
  function writeOrRestore(snapshot, write) {
    const restore = snapshot();
    try {
      write();
    } catch (error) {
      try {
        restore();
      } catch (restoreError) {
        throw new Error(`${errorText(error)}; the earlier values could not be put back: ${errorText(restoreError)}`, { cause: error });
      }
      throw error;
    }
  }
  var DOUBLE_PRESS_MS = 500;
  var DOUBLE_PRESS_PX = 6;
  function dropSecondPress(first, win) {
    const releaseClaim = claimPress();
    const near = (event) => Math.hypot(event.clientX - first.clientX, event.clientY - first.clientY) < DOUBLE_PRESS_PX;
    const stop = () => {
      clearTimeout(timer);
      releaseClaim();
      win.removeEventListener("pointermove", onMove, true);
      win.removeEventListener("pointerdown", onPress, true);
    };
    const onMove = (event) => {
      if (!near(event)) stop();
    };
    const onPress = (event) => {
      stop();
      if (!near(event)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      dropUntilPressEnds([...RELEASE_EVENTS, "click", "dblclick"], win);
    };
    const timer = setTimeout(stop, DOUBLE_PRESS_MS);
    win.addEventListener("pointermove", onMove, true);
    win.addEventListener("pointerdown", onPress, true);
  }
  function dropReleaseAndSecondPress(press, win) {
    dropUntilPressEnds(RELEASE_EVENTS, win);
    dropSecondPress(press, win);
  }
  function closeDialogKeepingGrid(framework, press, win = window) {
    press?.stopPropagation();
    framework.closeDialog();
    if (press) dropReleaseAndSecondPress(press, win);
  }
  function keepOverlayPressOffGrid(dialog, win = window) {
    const overlay = dialog.closest?.(".dialog-overlay");
    if (overlay) overlay.addEventListener("pointerdown", (event) => {
      if (event.target === overlay) dropReleaseAndSecondPress(event, win);
    });
  }
  var SETTINGS_DIALOG_NEEDS = { "Framework.addSetting": "function", "Framework.showDialog": "function", "Framework.closeDialog": "function" };
  function settingsGroup(framework) {
    const isSection = ({ name }) => name === SETTINGS_SECTION.name;
    try {
      const groups = framework.settingGroups;
      if (groups.some(isSection)) return SETTINGS_SECTION.name;
      framework.addGroup({ ...SETTINGS_SECTION });
      const added = groups.findIndex(isSection);
      if (added === -1) return FALLBACK_GROUP;
      const undrawn = groups.findIndex(({ name }) => name === void 0 || name === "hidden");
      if (undrawn !== -1 && undrawn < added) groups.splice(undrawn, 0, ...groups.splice(added, 1));
      return SETTINGS_SECTION.name;
    } catch {
      return FALLBACK_GROUP;
    }
  }
  function addSettingsEntry(framework, feature, { name, content, open }) {
    feature.run(() => framework.addSetting({
      tag: "button",
      name,
      group: settingsGroup(framework),
      content,
      handler: (press) => {
        closeDialogKeepingGrid(framework, press);
        setTimeout(() => feature.run(open), 0);
      }
    }));
  }
  var COPY_PASTE_PICTURES = {
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    paste: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 9h6M9 13h6M9 17h4"/>'
  };
  var titleButton = (act, word, picture) => `<button type="button" data-act="${act}" title="${word} settings" aria-label="${word} settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${picture}</svg>${word}</button>`;
  var AUTHOR = "ChinStrap";
  function renderDialogTitle({ prefix, name, copyPaste = true }) {
    const tools = copyPaste ? `<span class="${prefix}tools">${titleButton("copy-settings", "Copy", COPY_PASTE_PICTURES.copy)}${titleButton("paste-settings", "Paste", COPY_PASTE_PICTURES.paste)}</span>` : "";
    return `<style>${dialogTitleCss(prefix)}</style><div class="${prefix}title-row"><span><b>${name}</b></span>${tools}</div><div ${STATUS_ATTRIBUTE} role="status"></div>`;
  }
  var BARE_BUTTON = "background: none !important; border: none !important; box-shadow: none !important; margin: 0 !important; width: auto !important; min-width: 0 !important; height: auto !important; cursor: pointer;";
  var ERROR_LOG_ATTRIBUTE = 'data-role="error-log"';
  var ERROR_LOG_SELECTOR = `[${ERROR_LOG_ATTRIBUTE}]`;
  var HOMEPAGE_URL = "https://chinstrap45.github.io/sudokupad-scripts/";
  function bottomRowCss(prefix) {
    const row = `.${prefix}bottom-row`;
    const look = `font-size: .8rem !important; font-weight: 400 !important; color: ${TITLE_MUTED} !important; text-decoration: underline;`;
    return [
      `.${prefix}version { margin-left: auto; font-size: .8rem; color: ${TITLE_MUTED}; }`,
      // Its links' click areas are taller than their text; the margins take that height back out of the dialog's.
      `${row} { display: flex; align-items: baseline; gap: 12px; margin: -5px 0 -4px; }`,
      `${row} ${ERROR_LOG_SELECTOR} { display: flex; gap: 12px; }`,
      `${row} ${ERROR_LOG_SELECTOR}[hidden] { display: none; }`,
      `${row} a { ${look} line-height: ${MIN_TARGET_PX}px; }`,
      `${row} button { ${BARE_BUTTON} padding: 0 !important; line-height: ${MIN_TARGET_PX}px !important; ${look} }`,
      `${row} a:focus-visible, ${row} button:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE} !important; outline-offset: 2px; }`
    ].join("\n");
  }
  function renderBottomRow({ prefix, name, version, detailsPage, section }) {
    const help = detailsPage ? `<a href="${HOMEPAGE_URL}${detailsPage}" target="_blank" rel="noopener">Help: the ${name} page</a>` : `<a href="${HOMEPAGE_URL}${section ? `#${section}` : ""}" target="_blank" rel="noopener">Help</a>`;
    return `<style>${bottomRowCss(prefix)}</style><div class="${prefix}bottom-row">${help}<span ${ERROR_LOG_ATTRIBUTE} hidden><button type="button" data-act="copy-error-log">Copy error log</button><button type="button" data-act="clear-error-log">Clear error log</button></span><small class="${prefix}version">v${version} by ${AUTHOR}</small></div>`;
  }
  function showErrorLogLinks(dialog, win) {
    let empty = false;
    try {
      empty = readErrorLog(win.localStorage).length === 0;
    } catch {
    }
    dialog.querySelector(ERROR_LOG_SELECTOR).hidden = empty;
  }
  var NOT_A_COPY = "that is not a copy of these settings. Copy them again in the other browser.";
  var COPY_OWNERS = {
    AdjustableGridLabels_: "Adjustable Grid Labels",
    AutoRulesResizer_: "Auto Rules Resizer",
    ColorByDigit_: "Auto Color Cells",
    DarkPage_: "Dark Page",
    PenColor_: "Pen Tool Extras",
    EdgeMarks_: "Pen Tool Extras",
    TextAnywhere_: "Text Anywhere",
    DrawTool_: "Text Anywhere",
    UiTweaks_: "UI Tweaks"
  };
  var keyStart = (key) => key.slice(0, key.indexOf("_") + 1);
  function pastedSettings(text, readers, upgrade = (data) => data) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new Error(NOT_A_COPY, { cause: error });
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(NOT_A_COPY);
    data = upgrade(data);
    const values = {};
    let skipped = 0;
    for (const [key, read] of Object.entries(readers)) {
      if (!Object.hasOwn(data, key)) continue;
      const value = read(data[key]);
      if (value === void 0) skipped++;
      else values[key] = value;
    }
    const own = new Set(Object.keys(readers).map(keyStart));
    const starts = Object.keys(data).map(keyStart);
    if (starts.some((start) => own.has(start))) return { values, skipped };
    const other = starts.find((start) => Object.hasOwn(COPY_OWNERS, start));
    return other ? { values, skipped, from: COPY_OWNERS[other] } : { values, skipped };
  }
  function pasteReport(applied, skipped, from) {
    if (from) return `Nothing to paste: that copy is from ${from}. Paste it there.`;
    if (applied === 0 && skipped === 0) return "Nothing to paste: the text holds none of this script's settings.";
    return `Pasted ${applied} setting${applied === 1 ? "" : "s"}${skipped ? `; skipped ${skipped} that did not check out` : ""}.`;
  }
  function wireActs(root, { copied, readers, upgrade, apply, snapshot, feature }, win) {
    const say = (message, options) => setDialogStatus(root, message, options);
    const acts = {
      "copy-settings": {
        verb: "copy",
        run: async () => {
          await win.navigator.clipboard.writeText(copied());
          say("Settings copied.");
        }
      },
      "paste-settings": {
        verb: "paste",
        run: async () => {
          const { values, skipped, from } = pastedSettings(await win.navigator.clipboard.readText(), readers, upgrade);
          if (Object.keys(values).length > 0) feature.runInDialog(() => writeOrRestore(snapshot, () => apply(values)));
          say(pasteReport(Object.keys(values).length, skipped, from));
        }
      },
      "copy-error-log": {
        verb: "copy the error log",
        run: async () => {
          const log = readErrorLog(win.localStorage);
          if (log.length === 0) {
            showErrorLogLinks(root, win);
            say(formatErrorLog(log));
            return;
          }
          await win.navigator.clipboard.writeText(formatErrorLog(log));
          say("Error log copied.");
        }
      },
      "clear-error-log": {
        verb: "clear the error log",
        run: async () => {
          clearErrorLog(win.localStorage);
          showErrorLogLinks(root, win);
          root.focus({ preventScroll: true });
          say("Error log cleared.");
        }
      }
    };
    root.addEventListener("click", async (event) => {
      const act = (
        /** @type {HTMLElement | null} */
        /** @type {Element} */
        event.target.closest("button[data-act]")?.dataset.act
      );
      if (!Object.hasOwn(acts, act)) return;
      event.preventDefault();
      event.stopPropagation();
      try {
        await acts[act].run();
      } catch (error) {
        say(`Could not ${acts[act].verb}: ${errorText(error)}`, { error: true });
      }
    });
  }
  function dialogTitleCss(prefix) {
    const tools = `.${prefix}tools`;
    return [
      `.${prefix}title-row { display: flex; align-items: center; gap: 12px; }`,
      `.${prefix}title-row > span:first-child { flex: 1; }`,
      `${tools} { display: flex; align-items: center; gap: 4px; }`,
      `.${prefix}off-note { margin: 6px 0; font-size: .85rem; color: ${TITLE_MUTED}; }`,
      `.${prefix}off-note:empty { display: none; }`,
      `${tools} button { ${BARE_BUTTON} display: inline-flex !important; align-items: center; gap: 4px; padding: 4px 6px !important; font-size: .8rem !important; font-weight: 400 !important; line-height: 1 !important; color: ${TITLE_MUTED} !important; border-radius: 6px !important; }`,
      `${tools} button:hover { background: ${DIALOG_TOOLS_HOVER} !important; }`,
      `${tools} button:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE} !important; outline-offset: 0; }`,
      `${tools} svg { width: 18px; height: 18px; }`,
      `${tools} svg * { fill: none !important; }`,
      // With no intrinsic width a long message wraps and never widens the dialog. An empty line has no height and no margin.
      `.${prefix}title-row + ${STATUS_SELECTOR} { text-align: left; contain: inline-size; font-size: .8rem; color: ${TITLE_MUTED}; }`,
      `.${prefix}title-row + ${STATUS_SELECTOR}:not(:empty) { margin-top: 4px; }`,
      `.${prefix}title-row + ${STATUS_SELECTOR}[data-tone="error"] { color: ${STATUS_ERROR_COLOR}; font-weight: 600; }`
    ].join("\n");
  }
  function dialogFieldsCss(bodyId, switches = false) {
    const at = (selector) => `#${bodyId} ${selector}`;
    const switchRules = switches ? [
      `${at(`input.${SWITCH_CLASS}`)} { position: relative; flex: none; box-sizing: border-box; width: 2.4rem; height: 1.2rem; margin: 1px 0 0; padding: 0; border: 0; background: none; appearance: none; cursor: pointer; }`,
      `${at(`input.${SWITCH_CLASS}:focus-visible`)} { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px; }`
    ] : [`${at(`input.${SWITCH_CLASS}::after`)} { content: none; }`];
    return [
      `${at("label")} { margin: 0; }`,
      `${at("label:where(:has(> input[type=checkbox]))")} { box-sizing: border-box; display: flex; align-items: flex-start; gap: ${CHECKBOX_GAP_PX}px; min-height: ${MIN_TARGET_PX}px; padding: 2px 0; cursor: pointer; }`,
      `${at("input:where([type=checkbox])")} { flex: none; width: ${CHECKBOX_PX}px; height: ${CHECKBOX_PX}px; margin: 1px 0 0; cursor: pointer; }`,
      `${at("input:where([type=range])")} { height: ${MIN_TARGET_PX}px; margin: 0; }`,
      `${at("input:where([type=color])")} { flex: none; width: 44px; height: 30px; margin: 0; padding: 0; cursor: pointer; }`,
      `${at("input:where([type=number])")} { box-sizing: border-box; margin: 0; padding: 4px 10px; ${FIELD_FACE} }`,
      `${at("select")} { box-sizing: border-box; flex: none; margin: 0; padding: 4px 28px 4px 10px; ${SELECT_FACE} appearance: none; background: #fff ${DROPDOWN_ARROW} no-repeat right 10px center; cursor: pointer; }`,
      `${at("small")} { display: block; line-height: 1.125; opacity: .65; }`,
      `${at('[aria-invalid="true"]')} { border-color: ${STATUS_ERROR_COLOR}; }`,
      `${at(`[${REFUSAL_ATTRIBUTE}]`)} { font-size: .8rem; font-weight: 600; color: ${STATUS_ERROR_COLOR}; }`,
      `${at(`[${REFUSAL_ATTRIBUTE}]:empty`)} { display: none; }`,
      ...switchRules
    ].join("\n");
  }
  function dialogShellCss(bodyId, switches = false) {
    const dialog = `.dialog:has(#${bodyId})`;
    const row = `${dialog} .dialog-options`;
    return [
      // Inherited by every checkbox, slider and other form control in the dialog, in place of the browser's blue.
      `${dialog} { accent-color: ${SUDOKUPAD_PURPLE}; }`,
      dialogFieldsCss(bodyId, switches),
      // The dialog takes the focus only to have it inside, so it shows no ring of its own.
      `${dialog}:focus { outline: none; }`,
      // The row sits on the text parts' box, so their side padding as its margin puts its edges, the top line's included, on the content column's.
      `${row} { display: flex !important; flex-direction: row !important; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 10px; border-top: 1px solid ${DIALOG_RULE}; margin: 8px ${CONTENT_INSET} 0; padding: 14px 0 2px; box-sizing: border-box; }`,
      // SudokuPad's dialog is what scrolls in a short window, so the row sticks near its lower edge. Positioned and after the content, it paints over it; the box after it covers the strip below, under a button's focus ring.
      // The side margins need no cover: the content is inset as far as they are wide.
      `${row} { position: sticky; bottom: ${ROW_FOOT_PX}px; background: ${DIALOG_FACE}; }`,
      `${row}::after { content: ""; position: absolute; z-index: -1; top: 100%; left: 0; right: 0; height: ${ROW_FOOT_PX}px; background: ${DIALOG_FACE}; }`,
      `${dialog} { scroll-padding-bottom: ${ROW_CLEARANCE_PX}px; }`,
      `${row} button { background: ${DIALOG_BUTTON_FACE} !important; color: ${DIALOG_BUTTON_INK} !important; border: 1px solid ${DIALOG_BUTTON_BORDER} !important; border-radius: 8px !important; font-size: 1rem !important; padding: 0 22px !important; height: 38px !important; line-height: 36px !important; margin: 0 !important; width: auto !important; min-width: 0 !important; flex: none; cursor: pointer; }`,
      `${row} button[data-role="save"] { background: ${DIALOG_PURPLE} !important; color: #fff !important; border: 1px solid ${DIALOG_SAVE_BORDER} !important; font-weight: 600; }`,
      `${row} button:hover { background: ${CONTROL_HOVER} !important; }`,
      `${row} button[data-role="save"]:hover { background: ${DIALOG_SAVE_HOVER} !important; color: #fff !important; }`,
      `${row} button:active { ${PRESS_LAYER} !important; }`,
      `${row} button:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px; }`
    ].join("\n");
  }
  var SAVE_LABEL = "Save";
  var CANCEL_LABEL = "Cancel";
  var RESTORE_LABEL = "Restore defaults";
  var OFF_NOTE_ATTRIBUTE = 'data-role="off-note"';
  function setOffNote(dialog, off) {
    dialog.querySelector(`[${OFF_NOTE_ATTRIBUTE}]`).textContent = off.length > 0 ? `Off because SudokuPad changed: ${off.join(", ")}` : "";
  }
  function watchDialogClosed(body, onClosed, feature, { doc, win }) {
    const observer = new win.MutationObserver(() => {
      if (body.isConnected) return;
      observer.disconnect();
      if (!feature.off) return feature.run(onClosed);
      try {
        onClosed();
      } catch (error) {
        console.warn("could not undo what the settings dialog previewed:", error);
      }
    });
    observer.observe(doc.body, { childList: true, subtree: true });
  }
  var TAB_STOPS = "a[href], button, input, select, textarea, [tabindex]";
  function keepFocusInDialog(dialog, name, doc) {
    for (const [attribute, value] of [["role", "dialog"], ["aria-modal", "true"], ["aria-label", name]]) dialog.setAttribute(attribute, value);
    dialog.tabIndex = -1;
    dialog.focus({ preventScroll: true });
    const onKey = (event) => {
      if (!dialog.isConnected) return doc.removeEventListener("keydown", onKey);
      if (event.defaultPrevented) return;
      if (event.key === "Enter" && event.repeat && event.target.closest?.("button")) return event.preventDefault();
      if (event.key !== "Tab" || event.ctrlKey || event.altKey || event.metaKey) return;
      const stops = Array.from(
        /** @type {NodeListOf<HTMLButtonElement>} */
        dialog.querySelectorAll(TAB_STOPS)
      ).filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length > 0);
      const focused = doc.activeElement;
      const at = stops.indexOf(
        /** @type {HTMLButtonElement} */
        focused
      );
      if (at < 0 && focused !== dialog && dialog.contains(focused)) return;
      event.preventDefault();
      moveFocus(stops, at, event.shiftKey ? -1 : 1, doc);
    };
    doc.addEventListener("keydown", onKey);
  }
  function moveFocus(stops, at, step, doc) {
    const from = at >= 0 || step > 0 ? at : stops.length;
    for (let i = 1; i <= stops.length; i++) {
      const next = stops[(from + step * i + stops.length) % stops.length];
      next.focus({ preventScroll: true, focusVisible: true });
      if (doc.activeElement !== next) continue;
      if (next.tagName === "INPUT") /** @type {unknown} */
      next.select();
      if (!next.closest(".dialog-options")) next.scrollIntoView({ block: "nearest" });
      return;
    }
  }
  function actOnKeyClick(button, handler) {
    let pressed = false;
    for (const type of ["mousedown", "touchstart"]) button.addEventListener(type, () => {
      pressed = true;
    });
    button.addEventListener("keydown", () => {
      pressed = false;
    });
    button.addEventListener("click", () => {
      if (!pressed) handler();
      pressed = false;
    });
  }
  var hasSwitchPicture = (doc) => Boolean(doc.defaultView?.getComputedStyle(doc.documentElement).getPropertyValue(SWITCH_PICTURE_PROPERTY).trim());
  function wireDialog(dialog, { buttons, off, name, acts }, { doc, win }) {
    setOffNote(dialog, off);
    showErrorLogLinks(dialog, win);
    for (const type of ["change", "click"]) dialog.addEventListener(type, () => showErrorLogLinks(dialog, win));
    keepOverlayPressOffGrid(dialog, win);
    wireActs(
      dialog,
      /** @type {any} */
      acts,
      win
    );
    const row = dialog.querySelector(".dialog-options");
    if (row) {
      row.querySelectorAll("button").forEach((button, index) => {
        button.dataset.role = buttons[index].role;
        actOnKeyClick(button, buttons[index].handler);
      });
    }
    keepFocusInDialog(dialog, name, doc);
  }
  function showSettingsDialog(framework, { prefix, name, version, detailsPage, bodyId, styleId, css, centerOverBoard = true, off, changed, save, snapshot, feature, copyPaste, restore, extraButtons = [], onClosed }, { doc = document, win = window } = {}) {
    if (typeof snapshot !== "function") throw new Error(`${name}: a settings dialog needs a snapshot`);
    if (!Array.isArray(off)) throw new Error(`${name}: a settings dialog needs the guard's off list`);
    writeStyle(`settings-dialog-shell-${bodyId}`, dialogShellCss(bodyId, hasSwitchPicture(doc)), doc);
    if (css) writeStyle(styleId, css, doc);
    const close = (press) => closeDialogKeepingGrid(framework, press, win);
    let failed = false;
    const saveAndClose = (press) => {
      try {
        if (failed || changed()) feature.runInDialog(() => writeOrRestore(snapshot, save));
      } catch (error) {
        failed = true;
        showSaveFailure(error);
        return;
      }
      close(press);
    };
    const clearError = () => clearDialogError(doc.getElementById(bodyId).closest(".dialog"));
    const showSaveFailure = (error) => {
      const placed = (error?.refusals ?? []).map(({ fieldId, message }) => ({ field: doc.getElementById(fieldId), slot: doc.getElementById(refusalId(fieldId)), message }));
      if (placed.length === 0 || placed.some(({ field, slot }) => !field || !slot)) return setDialogStatus(doc.getElementById(bodyId).closest(".dialog"), `Not saved: ${errorText(error)}`, { error: true });
      clearError();
      for (const { field, slot, message } of placed) markRefused(field, slot, `Not saved: ${message}`);
    };
    const buttons = [
      { content: SAVE_LABEL, role: "save", handler: saveAndClose },
      { content: CANCEL_LABEL, role: "cancel", handler: close },
      // Restore defaults edits the draft, so it clears an error first. An extra button edits no field (Reset puzzle size) and leaves it.
      ...restore ? [{ content: RESTORE_LABEL, role: "restore", handler: () => feature.run(() => {
        clearError();
        restore();
      }) }] : [],
      ...extraButtons.map((button) => ({ ...button, handler: () => feature.run(button.handler) }))
    ];
    framework.showDialog({
      centerOverBoard,
      parts: [
        { tag: "text", innerHTML: renderDialogTitle({ prefix, name, copyPaste: copyPaste !== false }) },
        { tag: "text", innerHTML: `<div class="${prefix}off-note" ${OFF_NOTE_ATTRIBUTE}></div>` },
        { tag: "text", innerHTML: `<div id="${bodyId}"></div>` },
        { tag: "options", options: buttons.map(({ content, handler }) => ({ tag: "button", content, handler })) },
        // Below the footer, so the script's own layout still runs down to the footer line.
        { tag: "text", innerHTML: renderBottomRow({ prefix, name, version, detailsPage }) }
      ]
    });
    const body = doc.getElementById(bodyId);
    if (!body) return null;
    const dialog = (
      /** @type {HTMLElement} */
      body.closest(".dialog")
    );
    const clearOnEdit = (event) => {
      if (event.type !== "click" || event.target?.closest?.("button")) clearError();
    };
    for (const type of ["input", "click"]) body.addEventListener(type, clearOnEdit);
    body.addEventListener("input", (event) => clearRefusal(
      /** @type {Element} */
      event.target
    ));
    if (onClosed) watchDialogClosed(body, onClosed, feature, { doc, win });
    wireDialog(dialog, { buttons, off, name, acts: { ...copyPaste, snapshot, feature } }, { doc, win });
    return body;
  }

  // lib/welcome-bar.js
  var WELCOME_BAR_CLASS = "sudokupad-scripts-welcome-bar";
  var WELCOME_BAR_STYLE_ID = "sudokupad-scripts-welcome-bar-style";
  var actionBarCss = (bar, act) => [
    // The host is as wide as half the window, which would wrap the text.
    `.${bar} { ${NOTICE_BAR_CSS} width: max-content; max-width: 96vw; box-sizing: border-box; }`,
    // It would cover the foot of a SudokuPad dialog, where the settings dialog has the scripts' own entries.
    `body:has(.dialog-overlay) .${bar} { display: none; }`,
    // SudokuPad gives every button on the page the size of its own.
    `.${bar} button { height: 28px; min-width: 28px; flex: none; }`,
    `.${bar} [data-act="${act}"] { background: #fff; color: ${SUDOKUPAD_PURPLE}; border: none; border-radius: 4px; padding: 4px 10px; font: bold 14px/1.3 sans-serif; white-space: nowrap; cursor: pointer; }`,
    `.${bar} [data-act="${act}"]:hover { background: ${CONTROL_HOVER}; }`,
    `.${bar} button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`
  ].join("\n");
  var welcomeBarCss = () => actionBarCss(WELCOME_BAR_CLASS, "open-options");
  var WELCOME_BAR_SUFFIX = "-welcome-bar";
  var SHARED = "data-welcome-shared";
  var SCRIPT = "data-welcome-script";
  var NAME = "data-welcome-name";
  var TEXT = "data-welcome-text";
  var DISMISS = "data-welcome-dismiss";
  var LINE = "data-welcome-line";
  var LABEL = "data-welcome-label";
  var HIDDEN = "data-welcome-hidden";
  var optionsPath = (name) => `Settings \u203A ${SETTINGS_SECTION.label} \u203A ${name}`;
  function drawWelcomeBar(bar) {
    const buttons = [...bar.querySelectorAll(`[${SCRIPT}]`)];
    if (buttons.length === 0) return bar.remove();
    const names = buttons.map((button) => button.getAttribute(NAME));
    const alone = buttons.length === 1;
    const lines = buttons.map((button) => button.getAttribute(LINE)).filter(Boolean);
    const state = alone ? `${names[0]} is on.` : `${names.join(" and ")} are on.`;
    const options = alone && lines.length === 0 ? [`Its options: ${optionsPath(names[0])}`] : lines;
    bar.querySelector(`[${TEXT}]`).textContent = [state, ...options].join(" ");
    buttons.forEach((button, i) => {
      button.textContent = button.getAttribute(LABEL) ?? (alone ? "Open options" : `${names[i]} options`);
    });
  }
  var welcomeBarFeature = (script) => ({
    label: "welcome bar",
    needs: { "Framework.getData": "function", "Framework.setData": "function" },
    onSkip: () => document.querySelectorAll(`[${SCRIPT}="${script}"]`).forEach((button) => {
      const bar = button.closest(`.${WELCOME_BAR_CLASS}`);
      button.remove();
      drawWelcomeBar(bar);
    })
  });
  function offerWelcomeBar({ script, name, about, store, feature, settings, open }) {
    if (feature.off || settings.off || insideMegapack()) return;
    const key = `${script}${WELCOME_BAR_SUFFIX}`;
    if (store.getData(key) !== null || document.querySelector(`[${HIDDEN}]`)) return;
    feature.run(() => {
      writeStyle(WELCOME_BAR_STYLE_ID, welcomeBarCss());
      let bar = document.querySelector(`.${WELCOME_BAR_CLASS}[${SHARED}]`);
      if (!bar) {
        const made = newBar(WELCOME_BAR_CLASS, [SHARED, ""]);
        made.line.setAttribute(TEXT, "");
        made.dismiss.setAttribute(DISMISS, "");
        bar = made.bar;
      }
      const button = actionButton("open-options");
      button.setAttribute(SCRIPT, script);
      button.setAttribute(NAME, name);
      if (about) {
        button.setAttribute(LINE, about.line);
        button.setAttribute(LABEL, about.button);
      }
      const next = [...bar.querySelectorAll(`[${SCRIPT}]`)].find((other) => other.getAttribute(NAME) > name);
      const dismiss = bar.querySelector(`[${DISMISS}]`);
      bar.insertBefore(button, next ?? dismiss);
      drawWelcomeBar(bar);
      const release = keepPressKeys(feature, bar);
      const onPress = feature.bind((event) => {
        if (!event.target.closest?.(BOARD_SELECTOR)) return;
        noticeHost(document).setAttribute(HIDDEN, "");
        window.removeEventListener("pointerdown", onPress, true);
        release();
        bar.remove();
      });
      window.addEventListener("pointerdown", onPress, true);
      const answer = () => {
        window.removeEventListener("pointerdown", onPress, true);
        release();
        store.setData(key, true);
        button.remove();
        drawWelcomeBar(bar);
      };
      button.addEventListener("click", feature.bind(() => {
        answer();
        settings.run(open);
      }));
      dismiss.addEventListener("click", feature.bind(answer));
    });
  }
  function newBar(className, attribute) {
    const bar = document.createElement("div");
    bar.className = className;
    bar.setAttribute(...attribute);
    const line = document.createElement("span");
    const dismiss = dismissButton(document);
    bar.append(line, dismiss);
    noticeHost(document).append(bar);
    return { bar, line, dismiss };
  }
  function actionButton(act) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("data-act", act);
    return button;
  }
  function keepPressKeys(feature, bar) {
    const listener = feature.bind((event) => {
      if (["Enter", "NumpadEnter", "Space"].includes(event.code) && bar.contains(event.target)) event.stopPropagation();
    });
    window.addEventListener("keydown", listener, true);
    return () => window.removeEventListener("keydown", listener, true);
  }

  // lib/bottom-row.js
  var BOTTOM_ROW = ".controls-aux";
  var BOTTOM_ROW_CSS = `${BOTTOM_ROW} { max-width: 21.6rem !important; }`;
  var rowIsCapped = (doc, ownStyleId) => [...doc.querySelectorAll("style")].some((style) => style.id !== ownStyleId && /\.controls-aux\s*\{\s*max-width:/.test(style.textContent));

  // lib/settings-table.js
  var savedBoolean = (data) => typeof data === "boolean" ? data : void 0;
  function sameValue(a, b) {
    return a === b || isPlainObject(a) && isPlainObject(b) && Object.keys(a).every((name) => a[name] === b[name]);
  }
  var tableKeys = (rows) => rows.map((row) => row.key);
  var tableDefaults = (rows) => Object.fromEntries(rows.map((row) => [row.name, row.fallback]));
  var readRow = (row, store) => (row.envelope ? row.envelope.load(store, row).value : row.read(store.getData(row.key))) ?? row.fallback;
  var readByField = (rows, store, by) => Object.fromEntries(rows.map((row) => [row[by], readRow(row, store)]));
  var readTable = (rows, store) => readByField(rows, store, "name");
  var copiedTable = (rows, store) => readByField(rows, store, "key");
  var pasteReaders = (rows) => Object.fromEntries(rows.map(({ key, read }) => [key, read]));
  var changedRows = (rows, draft, now) => rows.filter((row) => !sameValue(draft[row.name], now[row.name]));
  var withPasted = (rows, draft, values) => ({ ...draft, ...Object.fromEntries(rows.filter((row) => row.key in values).map((row) => [row.name, values[row.key]])) });
  function saveRow(store, row, value) {
    if (sameValue(value, row.fallback)) store.removeData(row.key);
    else if (row.envelope) row.envelope.save(store, row.key, value);
    else store.setData(row.key, value);
  }
  var saveTable = (store, rows, values) => rows.forEach((row) => saveRow(store, row, values[row.name]));

  // src/ui-tweaks/names.js
  var SCRIPT_ID = "ui-tweaks";
  var SCRIPT_NAME = "UI Tweaks";
  var CLASS_PREFIX = "ui-tweaks-";
  var STYLE_ID = `${CLASS_PREFIX}style`;
  var HALO_STYLE_ID = `${CLASS_PREFIX}halo-style`;
  var SVG_NS = "http://www.w3.org/2000/svg";

  // lib/board-picture.js
  var FOGGED_LAYERS = ["background", "underlay", "arrows", "cages", "overlay", "cell-givens"];
  var FOG_MASK = "url(#fog-mask-fog)";
  var MARGIN_CELLS = 3;
  function fogReady() {
    const { app } = Framework;
    const { puzzle } = app;
    if (![app.currentPuzzle, puzzle.currentPuzzle].some((each) => each?.foglight !== void 0)) return true;
    const fog = Framework.features?.fog;
    const svg = app.svgRenderer.getElem();
    return Boolean(fog) && fog.rafId === void 0 && Boolean(svg.querySelector("#fog-fogcover > rect") && svg.querySelector("#fog-mask-fog")) && FOGGED_LAYERS.every((id) => svg.querySelector(`#${id}`)?.getAttribute("mask") === FOG_MASK) && puzzle.cells.every((cell) => typeof cell.hideclue === "boolean");
  }
  function drawnBounds({ data, width }, frame) {
    const bounds = [...frame];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 250 && data[i + 1] > 250 && data[i + 2] > 250) continue;
      const x = i / 4 % width;
      const y = Math.floor(i / 4 / width);
      bounds[0] = Math.min(bounds[0], x);
      bounds[1] = Math.min(bounds[1], y);
      bounds[2] = Math.max(bounds[2], x + 1);
      bounds[3] = Math.max(bounds[3], y + 1);
    }
    return bounds;
  }
  var canvasOf = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
  async function withBoardImage(text, { viewBox, width, height }, use) {
    const root = new window.DOMParser().parseFromString(text, "image/svg+xml").documentElement;
    root.setAttribute("viewBox", viewBox.join(" "));
    root.setAttribute("width", String(width));
    root.setAttribute("height", String(height));
    const url = window.URL.createObjectURL(new window.Blob([new window.XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }));
    try {
      const image = Object.assign(new window.Image(), { src: url });
      await image.decode();
      return use(image);
    } finally {
      window.URL.revokeObjectURL(url);
    }
  }

  // src/ui-tweaks/minimap-geometry.js
  var MINIMAP_CORNERS = ["bottom-left", "bottom-right", "top-left", "top-right"];
  var EDGE_PX = 8;
  var BORDER_PX = 1;
  var EDGE_SLACK = 0.1;
  var gridFrame = ({ rows, cols, cell }) => ({ x: 0, y: 0, width: cols * cell, height: rows * cell });
  function reachPastGrid(bounds, { rows, cols, cell }) {
    const past = [-bounds.x, -bounds.y, bounds.x + bounds.width - cols * cell, bounds.y + bounds.height - rows * cell];
    const reach = past.map((value) => Math.min(MARGIN_CELLS, Math.max(0, Math.ceil(value / cell - EDGE_SLACK))));
    return reach.some(Boolean) ? reach : null;
  }
  function snapToGrid(frame, grid) {
    const own = gridFrame(grid);
    const snap = (value, edge) => Math.abs(value - edge) <= EDGE_SLACK * grid.cell ? edge : value;
    const [left, top] = [snap(frame.x, own.x), snap(frame.y, own.y)];
    const [right, bottom] = [snap(frame.x + frame.width, own.width), snap(frame.y + frame.height, own.height)];
    return { x: left, y: top, width: right - left, height: bottom - top };
  }
  var frameOfPixels = ([left, top, right, bottom], view, scale) => ({ x: view.x + left / scale, y: view.y + top / scale, width: (right - left) / scale, height: (bottom - top) / scale });
  function mapSize(frame, long, room) {
    const fit = Math.min(long / Math.max(frame.width, frame.height), room.width / frame.width, room.height / frame.height);
    return { width: Math.max(1, Math.floor(frame.width * fit)), height: Math.max(1, Math.floor(frame.height * fit)) };
  }
  function cornerStyle(corner, topBarBottom) {
    const [side, edge] = corner.split("-").reverse();
    return {
      [side]: `${EDGE_PX}px`,
      [edge]: edge === "top" ? `${topBarBottom + EDGE_PX}px` : `${EDGE_PX}px`
    };
  }
  function screenToMap({ svgRect, viewBox, frame, size }, sx, sy) {
    const u = viewBox.x + (sx - svgRect.left) / (svgRect.right - svgRect.left) * viewBox.width;
    const v = viewBox.y + (sy - svgRect.top) / (svgRect.bottom - svgRect.top) * viewBox.height;
    return [(u - frame.x) / frame.width * size.width, (v - frame.y) / frame.height * size.height];
  }
  function mapToScreen({ svgRect, viewBox, frame, size }, mx, my) {
    const u = frame.x + mx / size.width * frame.width;
    const v = frame.y + my / size.height * frame.height;
    return [svgRect.left + (u - viewBox.x) / viewBox.width * (svgRect.right - svgRect.left), svgRect.top + (v - viewBox.y) / viewBox.height * (svgRect.bottom - svgRect.top)];
  }
  function boxOf(geometry, area) {
    const [left, top] = screenToMap(geometry, area.left, area.top);
    const [right, bottom] = screenToMap(geometry, area.right, area.bottom);
    const { width, height } = geometry.size;
    const within = (value, limit) => Math.min(limit, Math.max(0, value));
    const [x0, x1] = [within(left, width), within(right, width)];
    const [y0, y1] = [within(top, height), within(bottom, height)];
    return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
  }
  function panToCentre(geometry, area, pan, mx, my) {
    const [sx, sy] = mapToScreen(geometry, mx, my);
    return [pan[0] + sx - (area.left + area.right) / 2, pan[1] + sy - (area.top + area.bottom) / 2];
  }

  // src/ui-tweaks/options.js
  var MINIMAP_OPTION_ID = "minimap";
  var OPTIONS = [
    { id: "tab", key: "UiTweaks_tab", label: "Tab never switches to letters", hint: "The button and / still switch. Alt, Shift and Alt+Tab leave the pad as it was.", default: true },
    { id: "buttonOnly", key: "UiTweaks_buttonOnly", label: "Only the letter button switches to letters", hint: "No key turns letters on, / still turns them off, and puzzles open on digits.", default: false },
    { id: "hideSelect", key: "UiTweaks_hideSelect", label: "Hide the Select button", hint: "The other buttons in the row close up.", default: false },
    { id: "wrapButtons", key: "UiTweaks_wrapButtons", label: "Wrap buttons", hint: "The bottom row of tool buttons wraps onto a second line after five. It has no effect with Auto Color Cells or Adjustable Grid Labels installed, which already wrap it.", default: false },
    { id: "rightDrag", key: "UiTweaks_rightDrag", label: "Right-drag pans only when zoomed in", hint: "With SudokuPad's Test Large Puzzle UI on, a right-drag pans the board only after you zoom in, and zooming back out centers it again.", default: true },
    { id: "wheelMode", key: "UiTweaks_wheelMode", label: "Mouse wheel changes mode", hint: "Over the board or the tool buttons, the wheel selects the next or previous tool button, wrapping round. With Test Large Puzzle UI on, Shift+wheel zooms the board instead.", default: false },
    { id: MINIMAP_OPTION_ID, key: "UiTweaks_minimap", label: "Minimap when zoomed in", hint: "With SudokuPad's Test Large Puzzle UI on and the board zoomed in, a small picture of the whole board sits in a corner of the window, with a box round the part on screen. Press it to move the board there. Turning this on turns on Test Large Puzzle UI.", default: false }
  ];
  var stepsOf = ({ min, max, step }) => Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step);
  var MARK_RANGE = { min: 100, max: 150, step: 5 };
  var SIZE_RANGES = {
    markHalo: { min: 0, max: 10, step: 1 },
    haloStrength: { min: 20, max: 100, step: 5 },
    digitSize: { min: 100, max: 130, step: 1 },
    centerMarkSize: MARK_RANGE,
    cornerMarkSize: MARK_RANGE,
    markWeight: { min: 0, max: 150, step: 5 },
    minimapSize: { min: 120, max: 400, step: 10 }
  };
  var SIZE_NAMES = Object.keys(SIZE_RANGES);
  var MARK_HALO = "markHalo";
  var MARK_HALO_LABEL = "Halo size";
  var MARK_HALO_SIZES = stepsOf(SIZE_RANGES.markHalo);
  var MARK_HALO_KEY = "UiTweaks_markHalo";
  var MARK_HALO_DEFAULT = 0;
  var sizeText = (name, value) => {
    if (name === MARK_WEIGHT) return value === MARK_WEIGHT_DEFAULT ? "Off" : `${value / 100} px`;
    if (name === MARK_HALO) return value === MARK_HALO_DEFAULT ? "Off" : `${value} px`;
    return name === MINIMAP_SIZE ? `${value} px` : `${value}%`;
  };
  var savedMarkHalo = (data) => MARK_HALO_SIZES.includes(data) ? data : void 0;
  var HALO_STRENGTH = "haloStrength";
  var HALO_STRENGTH_LABEL = "Halo strength";
  var HALO_STRENGTHS = stepsOf(SIZE_RANGES.haloStrength);
  var HALO_STRENGTH_KEY = "UiTweaks_haloStrength";
  var HALO_STRENGTH_DEFAULT = 70;
  var savedHaloStrength = (data) => HALO_STRENGTHS.includes(data) ? data : void 0;
  var DIGIT_SIZE = "digitSize";
  var DIGIT_SIZES = stepsOf(SIZE_RANGES.digitSize);
  var DIGIT_SIZE_DEFAULT = 100;
  var DIGIT_SIZE_KEY = "UiTweaks_digitSize";
  var savedDigitSize = (data) => DIGIT_SIZES.includes(data) ? data : void 0;
  var CENTER_MARK_SIZE = "centerMarkSize";
  var CORNER_MARK_SIZE = "cornerMarkSize";
  var MARK_SIZES = stepsOf(MARK_RANGE);
  var MARK_SIZE_DEFAULT = 100;
  var CENTER_MARK_SIZE_KEY = "UiTweaks_centerMarkSize";
  var CORNER_MARK_SIZE_KEY = "UiTweaks_cornerMarkSize";
  var savedMarkSize = (data) => MARK_SIZES.includes(data) ? data : void 0;
  var MARK_WEIGHT = "markWeight";
  var MARK_WEIGHT_LABEL = "Mark weight";
  var MARK_WEIGHTS = stepsOf(SIZE_RANGES.markWeight);
  var MARK_WEIGHT_DEFAULT = 0;
  var markWeightPx = (options) => options[MARK_WEIGHT] / 100;
  var MARK_WEIGHT_KEY = "UiTweaks_markWeight";
  var savedMarkWeight = (data) => MARK_WEIGHTS.includes(data) ? data : void 0;
  var MINIMAP_SIZE = "minimapSize";
  var MINIMAP_SIZE_LABEL = "Minimap size";
  var MINIMAP_SIZES = stepsOf(SIZE_RANGES.minimapSize);
  var MINIMAP_SIZE_DEFAULT = 200;
  var MINIMAP_SIZE_KEY = "UiTweaks_minimapSize";
  var savedMinimapSize = (data) => MINIMAP_SIZES.includes(data) ? data : void 0;
  var MINIMAP_CORNER = "minimapCorner";
  var MINIMAP_CORNER_DEFAULT = "bottom-left";
  var MINIMAP_CORNER_KEY = "UiTweaks_minimapCorner";
  var savedMinimapCorner = (data) => MINIMAP_CORNERS.includes(data) ? data : void 0;
  var CHOICE_NAMES = [MINIMAP_CORNER];
  var MINIMAP_ASKED_KEY = "UiTweaks_minimapAsked";
  var firstMinimapChoice = (asked, largePuzzleOn) => asked === null || asked === void 0 ? { mark: true, minimap: Boolean(largePuzzleOn) } : { mark: false, minimap: false };
  var SLOW_OPTIONS = [];
  var SLOW_NOTE = "* can slow a very large puzzle.";
  var OPTION_ROWS = [
    ...OPTIONS.map((option) => ({ name: option.id, key: option.key, fallback: option.default, read: savedBoolean })),
    { name: MARK_HALO, key: MARK_HALO_KEY, fallback: MARK_HALO_DEFAULT, read: savedMarkHalo },
    { name: HALO_STRENGTH, key: HALO_STRENGTH_KEY, fallback: HALO_STRENGTH_DEFAULT, read: savedHaloStrength },
    { name: DIGIT_SIZE, key: DIGIT_SIZE_KEY, fallback: DIGIT_SIZE_DEFAULT, read: savedDigitSize },
    { name: CENTER_MARK_SIZE, key: CENTER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
    { name: CORNER_MARK_SIZE, key: CORNER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
    { name: MARK_WEIGHT, key: MARK_WEIGHT_KEY, fallback: MARK_WEIGHT_DEFAULT, read: savedMarkWeight },
    { name: MINIMAP_CORNER, key: MINIMAP_CORNER_KEY, fallback: MINIMAP_CORNER_DEFAULT, read: savedMinimapCorner },
    { name: MINIMAP_SIZE, key: MINIMAP_SIZE_KEY, fallback: MINIMAP_SIZE_DEFAULT, read: savedMinimapSize }
  ];
  var DEFAULT_OPTIONS = tableDefaults(OPTION_ROWS);
  var readOptions = (store) => readTable(OPTION_ROWS, store);
  var saveOptions = (store, options) => saveTable(store, OPTION_ROWS, options);
  var READERS = pasteReaders(OPTION_ROWS);
  var copiedSettings = (store) => JSON.stringify(copiedTable(OPTION_ROWS, store));
  var pastedOptions = (current, values) => withPasted(OPTION_ROWS, current, values);

  // src/ui-tweaks/letter-keys.js
  var TOGGLE_KEY = "/";
  var TAB_KEY = "Tab";
  var LETTER_MODE_KEY = "ToolLetter_letterMode";
  function ignoreKey(event) {
    event.preventDefault();
  }
  function withInertTab(handlers, inert) {
    if (!Array.isArray(handlers)) return null;
    const toggle = handlers.find((entry) => entry.key === TOGGLE_KEY);
    if (!toggle) return null;
    const isTabToggle = (entry) => entry.key === TAB_KEY && entry.handler === toggle.handler;
    if (!handlers.some(isTabToggle)) return null;
    return handlers.map((entry) => isTabToggle(entry) ? { ...entry, handler: inert } : entry);
  }
  function withOffOnlyToggle(handlers) {
    const { handler: toggle } = handlers.find((entry) => entry.key === TOGGLE_KEY);
    function turnOff(event) {
      if (typedIntoField(event)) return;
      if (this.letterMode) return toggle.call(this, event);
      event.preventDefault();
    }
    return handlers.map((entry) => entry.handler === toggle ? { ...entry, handler: turnOff } : entry);
  }
  function letterKeyHandlers(handlers, { tab, buttonOnly }) {
    const inert = withInertTab(handlers, ignoreKey);
    if (!inert) return null;
    const chosen = tab ? inert : handlers;
    return buttonOnly ? withOffOnlyToggle(chosen) : chosen;
  }
  function setLetterModeUnder(options, tool, stock, letterMode, tempSwitch) {
    if (!options.tab && !options.buttonOnly) return stock(letterMode, tempSwitch);
    if (tempSwitch) {
      if (options.buttonOnly) {
        tool.tempSwitch = false;
        return;
      }
      tool.prevMode = tool.letterMode;
    } else if (letterMode !== void 0) {
      tool.tempSwitch = false;
    }
    return stock(letterMode, tempSwitch);
  }
  var opensOnDigits = (mode, { tab, buttonOnly }) => buttonOnly && Boolean(mode) || tab && mode === "undefined";
  function isHeldTabToStop(event, { toolOn, dialogOpen }) {
    return event.key === TAB_KEY && event.repeat === true && toolOn && !dialogOpen;
  }

  // src/ui-tweaks/wheel.js
  var WHEEL_NOTCH = 100;
  var WHEEL_LINE = WHEEL_NOTCH / 3;
  var WHEEL_PAUSE_MS = 400;
  function wheelDelta(event) {
    const delta = event.deltaY || (event.shiftKey ? event.deltaX : 0);
    return event.deltaMode === 1 ? delta * WHEEL_LINE : event.deltaMode === 2 ? Math.sign(delta) * WHEEL_NOTCH : delta;
  }
  function accumulateWheel({ rest, at }, delta, now) {
    const kept = now - at > WHEEL_PAUSE_MS || Math.sign(rest) === -Math.sign(delta) ? 0 : rest;
    const total = kept + delta;
    const steps = Math.trunc(total / WHEEL_NOTCH) || 0;
    return { steps, state: { rest: total - steps * WHEEL_NOTCH, at: now } };
  }
  var steppedIndex = (index, count, steps) => wrapIndex(index < 0 && steps < 0 ? 0 : index, steps, count);

  // src/ui-tweaks/right-drag.js
  function limitRightDrag(feature, isOn) {
    const { handleMousemove, handleZoomInOut } = feature;
    const atZoom1 = () => isOn() && feature.zoomLevel <= 1;
    const recentre = () => {
      if (!atZoom1() || !feature.panPos) return;
      feature.panPos = [0, 0];
      feature.updateTransform();
    };
    feature.handleMousemove = function(...args) {
      if (!atZoom1()) return handleMousemove.apply(this, args);
    };
    feature.handleZoomInOut = function(...args) {
      const result = handleZoomInOut.apply(this, args);
      recentre();
      return result;
    };
    return recentre;
  }

  // lib/grid-labels-marks.js
  var GRID_LABELS_GROUP_ID = "adjustable-grid-labels";
  var GRID_LABELS_FRAME_ID = `${GRID_LABELS_GROUP_ID}-frame`;
  var GRID_LABELS_CLASS_PREFIX = `${GRID_LABELS_GROUP_ID}-`;
  var GRID_LABELS_BAND_CLASS = `${GRID_LABELS_CLASS_PREFIX}band`;
  var GRID_LABELS_NAME_CLASS = `${GRID_LABELS_CLASS_PREFIX}name`;
  var GRID_LABELS_SELECTION_CLASSES = [GRID_LABELS_BAND_CLASS, GRID_LABELS_NAME_CLASS];

  // lib/pointer-session.js
  var CAPTURE = { capture: true };
  function trackPointer(target, { move, end = () => {
  } }) {
    const finish = (event) => {
      stop();
      end(event);
    };
    const stop = () => {
      target.removeEventListener("pointermove", move, CAPTURE);
      PRESS_END_EVENTS.forEach((type) => target.removeEventListener(type, finish, CAPTURE));
    };
    target.addEventListener("pointermove", move, CAPTURE);
    PRESS_END_EVENTS.forEach((type) => target.addEventListener(type, finish, CAPTURE));
    return stop;
  }

  // lib/browser.js
  var isFirefox = () => globalThis.CSS?.supports("-moz-appearance", "none") === true;

  // src/ui-tweaks/board-css.js
  var HIDE_SELECT_CSS = `${BOTTOM_ROW} [data-control="select"] { display: none !important; }`;
  var HALO_LAYER_ID = `${CLASS_PREFIX}halo-layer`;
  var HALO_CLASS = `${CLASS_PREFIX}halo`;
  var HALO_TOP_CLASS = `${CLASS_PREFIX}halo-top`;
  var HALO_CELL_GROUPS = ["cell-givens", "cell-values", "cell-candidates", "cell-pencilmarks"];
  var HALO_MIXED_GROUPS = ["underlay", "cages", "overlay"];
  var HALO_GROUPS = [...HALO_MIXED_GROUPS, ...HALO_CELL_GROUPS];
  var HALO_UNDER_GROUPS = [...HALO_MIXED_GROUPS, "cell-givens"];
  var MIXED_SHAPE_SELECTOR = ":is(rect, circle, ellipse, path, polygon)";
  var SETTER_STROKE = ':not([style*="stroke:"])';
  var HALO_COLOR = "rgb(from var(--puzzle-outlines) r g b / 1)";
  var haloStrokeCss = (group, size, strength) => `${group} text, ${group} tspan { fill: ${HALO_COLOR} !important; fill-opacity: 1 !important; stroke: ${HALO_COLOR} !important; stroke-opacity: 1 !important; stroke-width: ${size}px !important; stroke-linejoin: round !important; stroke-linecap: round !important; paint-order: normal !important; }
${group} { opacity: ${strength / 100}; }`;
  function haloCss(size, strength, weight) {
    if (!size) return false;
    const texts = [...HALO_CELL_GROUPS.map((id) => `#svgrenderer #${id} text`), ...HALO_MIXED_GROUPS.map((id) => `#svgrenderer #${id} text${SETTER_STROKE}`)];
    return `${texts.join(", ")} { stroke: none !important; }
` + haloStrokeCss(`#${HALO_LAYER_ID} > .${HALO_CLASS}`, size, strength) + haloWeightCss(MARK_GROUPS.flatMap((id) => [`#${HALO_LAYER_ID} > .${HALO_CLASS} > .${id} text`, `#${HALO_LAYER_ID} > .${HALO_CLASS} > .${id} tspan`]), size, weight);
  }
  var MARK_GROUPS = ["cell-candidates", "cell-pencilmarks"];
  var CENTER_INK = "var(--puzzle-candidate, #000)";
  var CORNER_INK = "var(--puzzle-pencilmark, #000)";
  var BOARD_MARK_COLORS = [
    [["#svgrenderer #cell-candidates .cell-candidate .given"], "var(--puzzle-givenCandidate, #000)"],
    [["#svgrenderer #cell-pencilmarks text.cell-pencilmark.givenCornermark"], "var(--puzzle-givenCornermark, #000)"],
    [[".setting-checkpencilmarks #svgrenderer #cell-candidates .conflict", ".setting-checkpencilmarks #svgrenderer #cell-pencilmarks .conflict"], "var(--puzzle-pencilmarkerror)"]
  ];
  var haloWeightCss = (selectors, size, weight) => weight ? `
${selectors.join(", ")} { stroke-width: ${size + weight}px !important; }` : "";
  function markWeightCss(weight, { center = "#svgrenderer #cell-candidates text.cell-candidate", corner = "#svgrenderer #cell-pencilmarks text.cell-pencilmark", colors = BOARD_MARK_COLORS } = {}) {
    if (!weight) return false;
    const look = (ink) => `stroke: ${ink} !important; stroke-width: ${weight}px !important; stroke-linejoin: round !important; stroke-linecap: round !important;`;
    return [
      `${center} { ${look(CENTER_INK)} }`,
      `${corner} { ${look(CORNER_INK)} }`,
      ...colors.map(([selectors, ink]) => `${selectors.join(", ")} { stroke: ${ink} !important; }`)
    ].join("\n");
  }
  var CELL_WIDTH = 70.59;
  var BOARD_CELL = 64;
  var CENTER_MARK_WIDTHS = { 1: 12.13, 2: 24.27, 3: 36.4, 4: 48.53, 5: 60.67, 6: 59.56, 7: 62.49, 8: 63.56, 9: 62.51, 10: 66.18 };
  var LARGE_CENTER_MARK_WIDTHS = { ...CENTER_MARK_WIDTHS, 1: 13.24, 2: 26.47, 3: 39.71, 4: 52.94, 5: 66.18, 9: 59.56 };
  var FIREFOX_CENTER_MARK_WIDTHS = { 1: 11.92, 2: 23.83, 3: 35.75, 4: 47.67, 5: 59.56, 6: 57.83, 7: 62.63, 8: 63.58, 9: 62.63, 10: 64.62 };
  var FIREFOX_LARGE_CENTER_MARK_WIDTHS = { ...FIREFOX_CENTER_MARK_WIDTHS, 1: 12.92, 2: 25.83, 3: 38.75, 4: 51.67, 5: 64.59, 9: 58.16 };
  var CENTER_COUNT_PERCENTS = { 6: 97, 7: 90, 8: 80, 9: 70, 10: 65 };
  var LARGE_DIGITS_COUNT_PERCENTS = { 9: 65 };
  function centerMarkScale(percent, count, large = false, firefox = isFirefox(), weight = 0) {
    const widths = firefox ? large ? FIREFOX_LARGE_CENTER_MARK_WIDTHS : FIREFOX_CENTER_MARK_WIDTHS : large ? LARGE_CENTER_MARK_WIDTHS : CENTER_MARK_WIDTHS;
    const width = widths[
      /** @type {keyof typeof CENTER_MARK_WIDTHS} */
      count
    ];
    return Math.min(percent / 100, Math.floor((CELL_WIDTH - weight * CELL_WIDTH / BOARD_CELL) / width * 100) / 100);
  }
  function centerMarkCss(percent, { cls = ".cell-candidate", scope = "", always = false, weight = 0 } = {}) {
    if (percent === MARK_SIZE_DEFAULT && !always) return false;
    const at = (large) => `${large ? ".setting-largedigits " : ""}${scope ? `${scope} ` : ""}${cls}`;
    const rule = (count, size, large) => `${at(large)}[data-count="${count}"] { font-size: calc(${size} * ${centerMarkScale(percent, count, large, isFirefox(), weight)}) !important; }`;
    const counts = [1, 2, 3, 4, 5];
    return [
      `${at(false)} { font-size: calc(1.2rem * ${percent / 100}) !important; }`,
      `${at(true)} { font-size: calc(1.3rem * ${percent / 100}) !important; }`,
      ...counts.map((count) => rule(count, "1.2rem", false)),
      ...Object.entries(CENTER_COUNT_PERCENTS).map(([count, of]) => rule(Number(count), `${of}%`, false)),
      ...counts.map((count) => rule(count, "1.3rem", true)),
      ...Object.entries(LARGE_DIGITS_COUNT_PERCENTS).map(([count, of]) => rule(Number(count), `${of}%`, true))
    ].join("\n");
  }
  var cornerMarkCss = (percent, { cls = ".cell-pencilmark", scope = "", always = false } = {}) => (percent !== MARK_SIZE_DEFAULT || always) && [
    `${scope ? `${scope} ` : ""}${cls} { font-size: calc(1.1rem * ${percent / 100}) !important; }`,
    `.setting-largedigits ${scope ? `${scope} ` : ""}${cls} { font-size: calc(1.3rem * ${percent / 100}) !important; }`
  ].join("\n");
  var NO_PUZZLE_FONT = 'body:not([class*="puzzlefont-"])';
  var digitSizeCss = (percent, { classes = [`${NO_PUZZLE_FONT} .cell-given`, `${NO_PUZZLE_FONT} .cell-value`], scope = "", always = false } = {}) => (percent !== DIGIT_SIZE_DEFAULT || always) && `${classes.map((cls) => `${scope ? `${scope} ` : ""}${cls}`).join(", ")} { font-size: calc(3rem * ${percent / 100}) !important; }`;
  function buildCss(options) {
    return [options.hideSelect && HIDE_SELECT_CSS, options.wrapButtons && BOTTOM_ROW_CSS, haloCss(options[MARK_HALO], options[HALO_STRENGTH], markWeightPx(options)), markWeightCss(markWeightPx(options)), digitSizeCss(options[DIGIT_SIZE]), centerMarkCss(options[CENTER_MARK_SIZE], { weight: markWeightPx(options) }), cornerMarkCss(options[CORNER_MARK_SIZE])].filter(Boolean).join("\n");
  }
  var buildHaloCss = (options) => haloCss(options[MARK_HALO], options[HALO_STRENGTH], markWeightPx(options)) || "";
  var buildBoardCss = (options) => buildCss({ ...options, [MARK_HALO]: 0 });

  // src/ui-tweaks/minimap.js
  var MINIMAP_ID = `${CLASS_PREFIX}minimap`;
  var MINIMAP_STYLE_ID = `${MINIMAP_ID}-style`;
  var REDRAW_WAIT_MS = 0;
  var SVG_REQUEST_PX = 96;
  var SCAN_CELL_PX = 8;
  var MAP_Z_INDEX = 20;
  var KEPT_EVENTS = ["pointermove", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "click", "dblclick", "contextmenu", "wheel"];
  var CSS = `
#${MINIMAP_ID} { position: fixed; z-index: ${MAP_Z_INDEX}; box-sizing: content-box; background: #fff; border: ${BORDER_PX}px solid #555; box-shadow: 0 1px 6px rgba(0, 0, 0, 0.35); cursor: crosshair; touch-action: none; user-select: none; overflow: hidden; }
#${MINIMAP_ID}[hidden] { display: none; }
#${MINIMAP_ID} canvas { display: block; }
#${MINIMAP_ID} .${CLASS_PREFIX}minimap-box { position: absolute; box-sizing: border-box; border: 2px solid #d02020; background: rgba(208, 32, 32, 0.12); pointer-events: none; }`;
  var LARGE_PUZZLE = "largepuzzle";
  var gridOfPuzzle = () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols, cell: SvgRenderer.CellSize });
  var boardSvg = () => Framework.app.svgRenderer.getElem();
  var windowArea = () => ({ left: 0, top: document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0, right: window.innerWidth, bottom: window.innerHeight });
  var rectOf = (element) => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { left, top, right, bottom };
  };
  function createMinimap(guard, { options }) {
    const { minimap: feature } = guard.features;
    const largePuzzle = () => Framework.features[LARGE_PUZZLE];
    let root;
    let canvas;
    let box;
    let shown = false;
    let frame = null;
    let cropKey = null;
    let size = { width: 1, height: 1 };
    let drawnSize = "";
    let timer = null;
    let running = false;
    let again = false;
    let held = null;
    let warned = false;
    const wanted = () => options().minimap && Framework.getSetting(LARGE_PUZZLE) && largePuzzle().zoomLevel > 1;
    const currentFrame = () => frame ?? gridFrame(gridOfPuzzle());
    async function frameFor(text) {
      const grid = gridOfPuzzle();
      const bounds = boardSvg().getBBox();
      const reach = reachPastGrid(bounds, grid);
      if (!reach) {
        cropKey = null;
        return gridFrame(grid);
      }
      const revealed = Framework.app.puzzle.cells.reduce((count, cell) => count + (cell.hideclue === false ? 1 : 0), 0);
      const key = `${[bounds.x, bounds.y, bounds.x + bounds.width, bounds.y + bounds.height].map(Math.round).join(",")}:${revealed}`;
      if (key === cropKey && frame) return frame;
      const { cell: cellSize } = grid;
      const margin = MARGIN_CELLS * cellSize;
      const view = { x: -margin, y: -margin, width: grid.cols * cellSize + 2 * margin, height: grid.rows * cellSize + 2 * margin };
      const scale = SCAN_CELL_PX / cellSize;
      const [width, height] = [view.width * scale, view.height * scale];
      const found = await withBoardImage(text, { viewBox: [view.x, view.y, view.width, view.height], width, height }, (image) => {
        const scan = canvasOf(width, height);
        const context = scan.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0, width, height);
        const inner = margin * scale;
        return snapToGrid(frameOfPixels(drawnBounds(context.getImageData(0, 0, width, height), [inner, inner, width - inner, height - inner]), view, scale), grid);
      });
      cropKey = key;
      return found;
    }
    async function drawPicture() {
      if (!fogReady()) return false;
      const text = await PuzzleTools.puzzleToSvg({ width: SVG_REQUEST_PX, height: SVG_REQUEST_PX, background: "#fff", showselection: false });
      if (!fogReady()) return false;
      frame = await frameFor(text);
      placeMap();
      await withBoardImage(text, { viewBox: [frame.x, frame.y, frame.width, frame.height], width: size.width, height: size.height }, (image) => {
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, size.width, size.height);
        context.drawImage(image, 0, 0, size.width, size.height);
      });
      return true;
    }
    function placeMap() {
      const area = windowArea();
      const gap = 2 * (EDGE_PX + BORDER_PX);
      size = mapSize(currentFrame(), options().minimapSize, { width: area.right - area.left - gap, height: area.bottom - area.top - gap });
      const sizeKey = `${size.width}x${size.height}`;
      Object.assign(root.style, { left: "", right: "", top: "", bottom: "", width: `${size.width}px`, height: `${size.height}px` }, cornerStyle(options().minimapCorner, area.top));
      if (sizeKey === drawnSize) return false;
      drawnSize = sizeKey;
      canvas.width = size.width;
      canvas.height = size.height;
      return true;
    }
    async function redraw() {
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        if (!shown) return;
        let drawn = false;
        try {
          drawn = await drawPicture();
        } catch (error) {
          if (!warned) console.warn(`${feature.label}: the picture could not be drawn, so the map shows the board's outline:`, error);
          warned = true;
        }
        canvas.style.display = drawn ? "block" : "none";
        moveBox();
      } finally {
        running = false;
        if (again) {
          again = false;
          schedule();
        }
      }
    }
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(feature.bind(redraw), REDRAW_WAIT_MS);
    }
    function moveBox() {
      if (placeMap()) schedule();
      const view = boardSvg().viewBox.baseVal;
      const geometry = { svgRect: rectOf(boardSvg()), viewBox: { x: view.x, y: view.y, width: view.width, height: view.height }, frame: currentFrame(), size };
      held = { geometry, pan: [...largePuzzle().panPos] };
      const place = boxOf(geometry, windowArea());
      Object.assign(box.style, { left: `${place.left}px`, top: `${place.top}px`, width: `${place.width}px`, height: `${place.height}px` });
    }
    const isSelectionMark = (node) => GRID_LABELS_SELECTION_CLASSES.some((name) => node.classList?.contains(name));
    const selectionMarksOnly = (record) => record.type === "childList" && record.target.id === GRID_LABELS_GROUP_ID && [...record.addedNodes, ...record.removedNodes].every(isSelectionMark);
    const inHaloLayer = (record) => record.target.closest?.(`#${HALO_LAYER_ID}`);
    const matters = (record) => record.target !== boardSvg() && !record.target.closest?.("defs, #cell-highlights") && !selectionMarksOnly(record) && !inHaloLayer(record);
    const watcher = new window.MutationObserver(feature.bind((records) => {
      if (records.some(matters)) schedule();
    }));
    function build() {
      writeStyle(MINIMAP_STYLE_ID, CSS);
      root = document.createElement("div");
      root.id = MINIMAP_ID;
      root.hidden = true;
      canvas = document.createElement("canvas");
      box = document.createElement("div");
      box.className = `${CLASS_PREFIX}minimap-box`;
      root.append(canvas, box);
      const keep = feature.bind((event) => {
        event.preventDefault();
        event.stopPropagation();
      });
      for (const type of KEPT_EVENTS) root.addEventListener(type, keep, { passive: false });
      root.addEventListener("pointerdown", feature.bind((event) => {
        keep(event);
        press(event);
      }), { passive: false });
      document.body.append(root);
    }
    function refresh() {
      feature.run(() => {
        if (!wanted()) {
          if (shown) {
            shown = false;
            watcher.disconnect();
            clearTimeout(timer);
            root.hidden = true;
          }
          return;
        }
        if (!root) build();
        if (!shown) {
          shown = true;
          root.hidden = false;
          watcher.observe(boardSvg(), { subtree: true, attributes: true, childList: true, characterData: true });
          schedule();
        }
        moveBox();
      });
    }
    function optionsChanged() {
      refresh();
      feature.run(() => {
        if (shown) schedule();
      });
    }
    function press(event) {
      if (event.button !== PRIMARY_BUTTON) return;
      const centre = (at) => {
        const inner = root.getBoundingClientRect();
        const lp = largePuzzle();
        lp.panPos = panToCentre(held.geometry, windowArea(), held.pan, at.clientX - inner.left - root.clientLeft, at.clientY - inner.top - root.clientTop);
        lp.updateTransform();
      };
      centre(event);
      trackPointer(window, {
        move: feature.bind((at) => {
          at.stopPropagation();
          centre(at);
        }),
        end: feature.bind((at) => at.stopPropagation())
      });
    }
    let started = false;
    function start() {
      if (started) return;
      started = true;
      const watchBoard = () => {
        const board = document.getElementById("board");
        if (!board) return false;
        new window.MutationObserver(feature.bind(refresh)).observe(board, { attributes: true, attributeFilter: ["style"] });
        return true;
      };
      if (!watchBoard()) {
        const wait = new window.MutationObserver(feature.bind(() => {
          if (watchBoard()) wait.disconnect();
        }));
        wait.observe(document.body, { childList: true, subtree: true });
      }
      window.addEventListener("resize", feature.bind(refresh));
      refresh();
    }
    function remove() {
      watcher.disconnect();
      clearTimeout(timer);
      root?.remove();
    }
    return { start, optionsChanged, remove };
  }

  // src/ui-tweaks/color-pages.js
  var STOCK_COLOR_KEYS = new Set("0123456789abcdefghijklmnopqrst");
  var ADDED_PAGE_SIZE = 10;
  var ADDED_COLOR_KEYS = ["u", "v", "w"].flatMap((letter) => Array.from({ length: ADDED_PAGE_SIZE }, (_, n) => `${letter}${n}`));
  var ADDED_PAGE_PRESETS = [
    ["rgb(255, 179, 186)", "rgb(255, 223, 186)", "rgb(255, 255, 186)", "rgb(186, 255, 201)", "rgb(186, 225, 255)", "rgb(213, 186, 255)", "rgb(255, 186, 240)", "rgb(196, 164, 132)", "rgb(176, 196, 196)"],
    ["rgb(128, 0, 0)", "rgb(154, 99, 36)", "rgb(128, 128, 0)", "rgb(70, 153, 144)", "rgb(0, 0, 117)", "rgb(230, 25, 75)", "rgb(60, 180, 75)", "rgb(67, 99, 216)", "rgb(245, 130, 49)"],
    ["rgb(170, 255, 195)", "rgb(255, 216, 177)", "rgb(220, 190, 255)", "rgb(250, 190, 212)", "rgb(255, 250, 200)", "rgb(66, 212, 244)", "rgb(191, 239, 69)", "rgb(240, 50, 230)", "rgb(169, 169, 169)"]
  ];
  var cssName = (key) => key.replace(/[^\w-]/g, (c) => `\\${c.codePointAt(0).toString(16)} `);
  var colorPageCss = (palette) => {
    const names = Object.keys(palette.colors).filter((key) => !STOCK_COLOR_KEYS.has(key)).map(cssName);
    const root = names.length ? [`:root { ${names.map((name) => `--cell-color-${name}: initial;`).join(" ")} }`] : [];
    return [...root, ...names.flatMap((name) => [
      `.tool-colour button.digit[data-value="${name}"]:after { background: var(--cell-color-${name}); }`,
      `.color-${name} { fill: var(--cell-color-${name}); }`
    ])].join("\n");
  };
  var canPaint = (key) => key === key.toLowerCase() && !/[/,_]/.test(key);
  function paintablePalette(palette) {
    if (!palette?.colors || !Array.isArray(palette.pages) || !palette.pages.every(Array.isArray)) return null;
    const free = ADDED_COLOR_KEYS.filter((key) => !Object.hasOwn(palette.colors, key));
    const names = new Map(Object.keys(palette.colors).filter((key) => !canPaint(key)).slice(0, free.length).map((key, at) => [key, free[at]]));
    if (names.size === 0) return null;
    const named = (key) => names.get(key) ?? key;
    return {
      ...palette,
      colors: Object.fromEntries(Object.entries(palette.colors).map(([key, color]) => [named(key), color])),
      pages: palette.pages.map((page) => page.map(named))
    };
  }
  var isAddedPage = (page) => page.length > 0 && page.every((key) => ADDED_COLOR_KEYS.includes(key));
  var addedPageCount = (palette) => palette.pages.filter(isAddedPage).length;
  function addColorPage(palette) {
    const keys = ADDED_COLOR_KEYS.filter((key) => !Object.hasOwn(palette.colors, key)).slice(0, ADDED_PAGE_SIZE);
    if (keys.length < ADDED_PAGE_SIZE) return null;
    const preset = ADDED_PAGE_PRESETS[addedPageCount(palette) % ADDED_PAGE_PRESETS.length];
    const colors = ["transparent", ...preset];
    return {
      ...palette,
      colors: { ...palette.colors, ...Object.fromEntries(keys.map((key, at) => [key, colors[at]])) },
      pages: [...palette.pages, keys]
    };
  }
  function removeColorPage(palette) {
    const at = palette.pages.findLastIndex(isAddedPage);
    if (at < 0) return null;
    const pages = palette.pages.filter((page, index) => index !== at);
    const shown = new Set(pages.flat());
    const colors = Object.fromEntries(Object.entries(palette.colors).filter(([key]) => shown.has(key) || !palette.pages[at].includes(key)));
    return { ...palette, colors, pages };
  }
  function withoutAddedPages(palette) {
    let next = null;
    for (let less = removeColorPage(palette); less; less = removeColorPage(less)) next = less;
    return next;
  }
  var samePalette = (a, b) => JSON.stringify(a.pages) === JSON.stringify(b.pages) && Object.keys(a.colors).length === Object.keys(b.colors).length && Object.entries(a.colors).every(([key, color]) => b.colors[key] === color);

  // src/ui-tweaks/halo.js
  var PAINT_STYLES = ["display", "visibility", "opacity", "fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "paint-order"];
  var SHAPE_STYLES = ["font-family", "font-size", "font-style", "font-weight", "font-variant", "letter-spacing", "text-transform", "text-anchor", "dominant-baseline", "transform", "transform-origin"];
  var partsOf = (element) => [element, ...element.querySelectorAll("*")];
  function copyText(text, copiedOver) {
    const under = (
      /** @type {Element} */
      text.cloneNode(true)
    );
    const from = partsOf(text);
    const shape = [];
    for (const [i, part] of partsOf(under).entries()) {
      const computed = window.getComputedStyle(from[i]);
      part.removeAttribute("id");
      for (const name of PAINT_STYLES) part.style.setProperty(name, computed.getPropertyValue(name));
      shape.push(SHAPE_STYLES.map((name) => computed.getPropertyValue(name)));
    }
    return { under, over: copiedOver ? (
      /** @type {Element} */
      under.cloneNode(true)
    ) : void 0, shape };
  }
  function fitCopies(made) {
    const misses = [];
    for (const { under, over, shape } of made) {
      const overParts = over ? partsOf(over) : [];
      for (const [i, part] of partsOf(under).entries()) {
        const computed = window.getComputedStyle(part);
        for (const [at, name] of SHAPE_STYLES.entries()) {
          if (computed.getPropertyValue(name) !== shape[i][at]) misses.push({ parts: [part, overParts[i]], name, value: shape[i][at] });
        }
      }
    }
    for (const { parts, name, value } of misses) {
      for (const part of parts) if (part) part.style.setProperty(name, value, "important");
    }
  }
  function childGroup(parent, cls) {
    const found = [...parent.children].find((child) => child.getAttribute("class") === cls);
    if (found) return found;
    const made = parent.appendChild(document.createElementNS(SVG_NS, "g"));
    made.setAttribute("class", cls);
    return made;
  }
  var opaqueShapes = () => (
    /** @type {SVGGeometryElement[]} */
    [...document.querySelectorAll(HALO_MIXED_GROUPS.map((id) => `#svgrenderer #${id} ${MIXED_SHAPE_SELECTOR}`).join(", "))].filter((shape) => {
      const { fill, fillOpacity, opacity } = window.getComputedStyle(shape);
      return fill !== "none" && !fill.startsWith("rgba") && Number(fillOpacity) === 1 && Number(opacity) === 1;
    })
  );
  function isCovered(text, shapes) {
    const box = text.getBBox();
    const middle = new window.DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(text.getCTM() ?? void 0);
    return shapes.some((shape) => Boolean(text.compareDocumentPosition(shape) & window.Node.DOCUMENT_POSITION_FOLLOWING) && shape.isPointInFill(middle.matrixTransform(shape.getCTM()?.inverse())));
  }
  function hideAs(copies, source, opacity) {
    for (const name of ["mask", "clip-path"]) {
      const value = source.getAttribute(name);
      if (value === null) copies.removeAttribute(name);
      else copies.setAttribute(name, value);
    }
    ;
    copies.style.opacity = opacity;
  }
  var haloCopies = /* @__PURE__ */ new Map();
  var wholeBoard = () => new Map(HALO_GROUPS.map(
    /** @returns {[string, null]} */
    (id) => [id, null]
  ));
  function readCopy(text, shapes, copiedOver) {
    const shown = text.getClientRects().length > 0 && !(shapes && isCovered(
      /** @type {SVGGraphicsElement} */
      text,
      shapes
    ));
    return shown ? copyText(text, copiedOver) : null;
  }
  function dropCopies(entries, text) {
    entries.get(text)?.under.remove();
    entries.get(text)?.over?.remove();
    entries.delete(text);
  }
  function drawHaloCopies(plan) {
    const board = document.querySelector("#svgrenderer");
    if (!board) return;
    const givens = board.querySelector("#cell-givens");
    if (!givens) throw new Error("#cell-givens is missing from the board");
    const marks = board.querySelector("#cell-pencilmarks");
    if (!marks) throw new Error("#cell-pencilmarks is missing from the board");
    let layer = document.getElementById(HALO_LAYER_ID);
    const rebuilt = !layer || layer.nextElementSibling !== marks;
    if (rebuilt) plan = wholeBoard();
    const shapes = [...plan].some(([id, only]) => HALO_MIXED_GROUPS.includes(id) && (!only || only.size > 0)) ? opaqueShapes() : void 0;
    const reads = [];
    for (const [id, only] of plan) {
      const source = board.querySelector(`#${id}`);
      if (!source) continue;
      const mixed = HALO_MIXED_GROUPS.includes(id);
      const texts = only ? [...only].filter((text) => source.contains(text)) : [...source.querySelectorAll("text")];
      const gone = only ? [...only].filter((text) => !texts.includes(text)) : [];
      const copiedOver = HALO_UNDER_GROUPS.includes(id);
      reads.push({ id, source, copiedOver, gone, whole: !only, opacity: window.getComputedStyle(source).opacity, copies: texts.map(
        /** @returns {[Element, ShapedCopy | null]} */
        (text) => [text, readCopy(text, mixed ? shapes : void 0, copiedOver)]
      ) });
    }
    if (rebuilt) {
      layer?.remove();
      haloCopies.clear();
      layer = document.createElementNS(SVG_NS, "g");
      layer.id = HALO_LAYER_ID;
      layer.setAttribute("pointer-events", "none");
      marks.before(layer);
    }
    const halo = childGroup(
      /** @type {Element} */
      layer,
      HALO_CLASS
    );
    const top = childGroup(
      /** @type {Element} */
      layer,
      HALO_TOP_CLASS
    );
    const made = [];
    for (const { id, source, copiedOver, whole, opacity, copies, gone } of reads) {
      made.push(...copies.flatMap(([, copy]) => copy ? [copy] : []));
      const under = childGroup(halo, id);
      const over = copiedOver ? childGroup(top, id) : void 0;
      if (whole) {
        const entries = /* @__PURE__ */ new Map();
        for (const [text, copy] of copies) if (copy) entries.set(text, { under: copy.under, over: copy.over });
        under.replaceChildren(...[...entries.values()].map((entry) => entry.under));
        over?.replaceChildren(...[...entries.values()].map((entry) => (
          /** @type {Element} */
          entry.over
        )));
        haloCopies.set(id, entries);
      } else {
        const entries = haloCopies.get(id) ?? /* @__PURE__ */ new Map();
        haloCopies.set(id, entries);
        for (const text of gone) dropCopies(entries, text);
        for (const [text, copy] of [...copies].reverse()) {
          const old = entries.get(text);
          if (!copy) {
            dropCopies(entries, text);
            continue;
          }
          const entry = { under: copy.under, over: copy.over };
          if (old) {
            old.under.replaceWith(entry.under);
            if (old.over && entry.over) old.over.replaceWith(entry.over);
          } else {
            const walk = document.createTreeWalker(source, window.NodeFilter.SHOW_ELEMENT);
            walk.currentNode = text;
            let next;
            while (!next && walk.nextNode()) next = entries.get(
              /** @type {Element} */
              walk.currentNode
            );
            under.insertBefore(entry.under, next?.under ?? null);
            if (over && entry.over) over.insertBefore(entry.over, next?.over ?? null);
          }
          entries.set(text, entry);
        }
      }
      hideAs(under, source, opacity);
      if (over) hideAs(over, source, opacity);
    }
    fitCopies(made);
  }
  var OWN_STYLE = `style[id^="${CLASS_PREFIX}"]:not(#${STYLE_ID})`;
  var holdsHaloGroup = (node) => node instanceof window.Element && (HALO_GROUPS.includes(node.id) || node.querySelector(HALO_GROUP_IDS) !== null);
  var HALO_GROUP_IDS = HALO_GROUPS.map((id) => `#${id}`).join(", ");
  var HALO_GROUP_SELECTOR = HALO_GROUPS.map((id) => `#svgrenderer #${id}`).join(", ");
  function haloPlanOf(records) {
    const plan = /* @__PURE__ */ new Map();
    const whole = (ids) => ids.forEach((id) => plan.set(id, null));
    const touch = (id, text) => {
      const only = plan.get(id);
      if (only === null) return;
      if (!plan.has(id)) plan.set(id, /* @__PURE__ */ new Set());
      if (text) plan.get(id).add(text);
    };
    for (const { type, target, addedNodes, removedNodes } of records) {
      const element = target instanceof window.Element ? target : target.parentElement;
      if (!element || element.closest(`#${HALO_LAYER_ID}`) || element.closest(OWN_STYLE)) continue;
      const changed = [...addedNodes, ...removedNodes].filter((node) => !(node instanceof window.Element && node.matches(OWN_STYLE)));
      if (type === "childList" && changed.length === 0) continue;
      const group = element.closest(HALO_GROUP_SELECTOR);
      if (group) {
        const ids = HALO_MIXED_GROUPS.includes(group.id) ? HALO_MIXED_GROUPS : [group.id];
        const inText = element.closest("text");
        if (inText) touch(group.id, inText);
        else if (type !== "childList") whole(ids);
        else {
          for (const node of [...addedNodes, ...removedNodes]) {
            if (!(node instanceof window.Element)) continue;
            if (ids === HALO_MIXED_GROUPS && (node.matches(MIXED_SHAPE_SELECTOR) || node.querySelector(MIXED_SHAPE_SELECTOR))) whole(ids);
            else for (const text of node.matches("text") ? [node] : node.querySelectorAll("text")) touch(group.id, text);
          }
          touch(group.id);
        }
      } else if (element.id === "svgrenderer" && (type !== "childList" || changed.some(holdsHaloGroup)) || element.closest("head") || type !== "childList" && (element === document.body || element === document.documentElement) || changed.some((node) => node instanceof window.Element && (node.id === "svgrenderer" || node.querySelector("#svgrenderer") || node.matches("style, link")))) {
        return wholeBoard();
      }
    }
    return plan;
  }
  var haloWatches = [];
  var watchedBoard = null;
  var stopHaloWatches = () => {
    for (const watch of haloWatches) watch.disconnect();
    haloWatches = [];
    watchedBoard = null;
  };
  function watchHaloCopies(on, digitHalo) {
    stopHaloWatches();
    haloCopies.clear();
    document.getElementById(HALO_LAYER_ID)?.remove();
    if (!on) return;
    const keepInStep = (records) => digitHalo.run(() => {
      const plan = haloPlanOf([...records, ...haloWatches.flatMap((watch) => watch.takeRecords())]);
      if (plan.size > 0) drawHaloCopies(plan);
      watchBoard();
      for (const watch of haloWatches) watch.takeRecords();
    });
    const board = new window.MutationObserver(keepInStep);
    const page = new window.MutationObserver(keepInStep);
    const roots = new window.MutationObserver(keepInStep);
    haloWatches = [board, page, roots];
    roots.observe(document.documentElement, { attributes: true });
    if (document.body) roots.observe(document.body, { attributes: true });
    page.observe(document.documentElement, { subtree: true, childList: true });
    page.observe(document.head, { subtree: true, childList: true, attributes: true, characterData: true });
    const watchBoard = () => {
      const now = document.querySelector("#svgrenderer");
      if (now === watchedBoard) return;
      board.disconnect();
      watchedBoard = now;
      if (now) board.observe(now, { subtree: true, childList: true, attributes: true, characterData: true });
    };
    watchBoard();
    digitHalo.run(() => drawHaloCopies(wholeBoard()));
    for (const watch of haloWatches) watch.takeRecords();
  }

  // src/ui-tweaks/sample.js
  var SAMPLE_ID = `${CLASS_PREFIX}sample`;
  var SAMPLE_CELL = 64;
  var SAMPLE_COLORS = ["4", "8", "9", "r", "3"];
  var SAMPLE_TEXT_Y = 0.56 * SAMPLE_CELL;
  var CAGE_INSET = 0.08 * SAMPLE_CELL;
  var CAGE_LABEL_X = 0.035 * SAMPLE_CELL;
  var CAGE_LABEL_Y = 0.162 * SAMPLE_CELL;
  var CAGE_LABEL_BOX_CLASS = "sample-label-box";
  function sampleBoardCss(options) {
    const scope = `#${SAMPLE_ID}`;
    const halo = options[MARK_HALO];
    return [
      `${scope} text { fill: var(--color-black, #000); stroke: var(--puzzle-outlines); stroke-width: var(--text-stroke-width); stroke-linecap: butt; stroke-linejoin: miter; paint-order: stroke fill; font-family: Tahoma, Roboto, Arial, sans-serif; text-anchor: middle; dominant-baseline: middle; }`,
      `${scope} .sample-given { fill: var(--puzzle-given, #000); }`,
      `${scope} .sample-value { fill: var(--puzzle-value, #1d6ae5); }`,
      digitSizeCss(options[DIGIT_SIZE], { classes: [".sample-given", ".sample-value"], scope, always: true }),
      `${scope} .sample-candidate { fill: var(--puzzle-candidate, #000); }`,
      `${scope} .sample-pencilmark { fill: var(--puzzle-pencilmark, #000); }`,
      `${scope} .sample-label { font-size: 13px; text-anchor: start; }`,
      markWeightCss(markWeightPx(options), { center: `${scope} .sample-candidate`, corner: `${scope} .sample-pencilmark`, colors: [] }),
      centerMarkCss(options[CENTER_MARK_SIZE], { cls: ".sample-candidate", scope, always: true, weight: markWeightPx(options) }),
      cornerMarkCss(options[CORNER_MARK_SIZE], { cls: ".sample-pencilmark", scope, always: true }),
      halo && `${scope} text { stroke: none !important; }
${haloStrokeCss(`${scope} .${HALO_CLASS}`, halo, options[HALO_STRENGTH])}${haloWeightCss([`${scope} .${HALO_CLASS} .sample-candidate`, `${scope} .${HALO_CLASS} .sample-pencilmark`], halo, markWeightPx(options))}`
    ].filter(Boolean).join("\n");
  }
  function sampleBoardSvg(options, { compactMarks = false } = {}) {
    const size = SAMPLE_CELL;
    const cells = SAMPLE_COLORS.map((key, i) => `<rect x="${i * size}" y="0" width="${size}" height="${size}" fill="var(--cell-color-${key}, #ccc)" fill-opacity="var(--cell-color-opacity, 0.6)" stroke="#888" stroke-width="1"/>`);
    const text = (cls, x, y, content, extra = "") => `<text class="${cls}" x="${x}" y="${y}"${extra}>${content}</text>`;
    const centered = (cls, cell, content, extra = "") => text(cls, rem(cell * size + size / 2), rem(SAMPLE_TEXT_Y), content, extra);
    const left = 4 * size + CAGE_INSET;
    const right = 5 * size - CAGE_INSET;
    const nine = compactMarks ? "1-9" : "123456789";
    const texts = [
      centered("sample-given", 0, "5"),
      centered("sample-value", 1, "7"),
      centered("sample-candidate", 2, nine, ` data-count="${nine.length}"`),
      // SudokuPad's own `.pm-N` rules move each corner mark from the middle of its cell, under Large digits too, and its alt marks rules,
      // on `.cell-pencilmark[data-val]`, place it by its value instead.
      ...["1", "2", "3"].map((digit, i) => centered(`sample-pencilmark cell-pencilmark pm-${i}`, 3, digit, ` data-val="${digit}"`)),
      centered("sample-candidate", 3, "4567", ' data-count="4"'),
      text("sample-label", rem(4 * size + CAGE_LABEL_X), rem(CAGE_LABEL_Y), "15")
    ].join("");
    const shapes = [
      `<path class="sample-cage" d="M${rem(left)} ${rem(CAGE_INSET)} H${rem(right)} V${rem(size - CAGE_INSET)} H${rem(left)} Z" fill="none" stroke="#000" stroke-width="1.5" stroke-dasharray="5 3" shape-rendering="geometricPrecision"/>`,
      // Sized from the total's text once it is on the page (fitCageLabelBox).
      `<rect class="${CAGE_LABEL_BOX_CLASS}" fill="rgba(255,255,255,0.9)" stroke="none"/>`
    ].join("");
    return `<svg id="${SAMPLE_ID}" viewBox="0 0 ${size * SAMPLE_COLORS.length} ${size}" width="${size * SAMPLE_COLORS.length}" role="img" aria-label="A sample of the board text at these settings" style="max-width: 100%; height: auto; display: block;"><style>${sampleBoardCss(options)}</style>${cells.join("")}${shapes}${options[MARK_HALO] ? `<g class="${HALO_CLASS}">${texts}</g>` : ""}${texts}</svg>`;
  }
  function fitCageLabelBox(holder) {
    const label = (
      /** @type {SVGTextElement} */
      holder.querySelector(".sample-label")
    );
    const box = (
      /** @type {Element} */
      holder.querySelector(`.${CAGE_LABEL_BOX_CLASS}`)
    );
    const { x, y, width, height } = label.getBBox();
    for (const [name, value] of Object.entries({ x, y: y + 2, width, height: height - 3 })) box.setAttribute(name, String(value));
  }

  // lib/two-column.js
  var GRID_LINE_COLOR = "#ddd";
  var COLUMN_GAP_PX = 24;
  var ONE_COLUMN_BELOW_PX = 600;
  var twoColumnCss = ({ editor, prefix, columns, width = "fit-content" }) => [
    // Sized to its content and centred in the window; the paragraph around the editor loses SudokuPad's bottom margin so the vertical line meets the footer's line.
    `.dialog:has(${editor}) { width: ${width} !important; max-width: 96vw !important; }`,
    `.dialog p:has(> ${editor}) { margin-bottom: 0 !important; }`,
    `.dialog:has(${editor}) .dialog-options { margin-top: 0 !important; }`,
    `${editor} .${prefix}layout { display: grid; grid-template-columns: ${columns}; margin-top: 8px; }`,
    // Every cell has its own top line, so the vertical line starts at the line under the title.
    `${editor} .${prefix}cell { min-width: 0; padding: 10px ${COLUMN_GAP_PX}px 10px 0; border-top: 1px solid ${GRID_LINE_COLOR}; }`,
    `${editor} .${prefix}cell:nth-child(2n) { border-left: 1px solid ${GRID_LINE_COLOR}; padding: 10px 0 10px ${COLUMN_GAP_PX}px; }`,
    `${editor} .${prefix}section-title { font-weight: 600; margin: 0 0 4px; }`,
    // It starts at the vertical line: the column gap and the line's own width back.
    `${editor} .${prefix}divider { border-top: 1px solid ${GRID_LINE_COLOR}; margin: 10px 0 10px calc(-1 * (${COLUMN_GAP_PX}px + 1px)); }`,
    `@media (max-width: ${ONE_COLUMN_BELOW_PX}px) {
${editor} .${prefix}layout { grid-template-columns: minmax(0, 1fr); }
${editor} .${prefix}cell:nth-child(n) { border-left: none; padding: 10px 0; }
${editor} .${prefix}divider { margin-left: 0; }
}`
  ].join("\n");
  var twoColumnHtml = (prefix) => {
    const cell = (markup) => `<div class="${prefix}cell">${markup}</div>`;
    return {
      /** @param {...string} cells each block's markup, left to right, then top to bottom */
      layout: (...cells) => `<div class="${prefix}layout">${cells.map(cell).join("")}</div>`,
      /** @param {string} text */
      sectionTitle: (text) => `<div class="${prefix}section-title">${text}</div>`,
      divider: `<div class="${prefix}divider"></div>`
    };
  };

  // src/ui-tweaks/dialog-rows.js
  var MINIMAP_CORNER_LABELS = { "bottom-left": "Bottom left", "bottom-right": "Bottom right", "top-left": "Top left", "top-right": "Top right" };
  var DIALOG_ID = `${CLASS_PREFIX}dialog`;
  var DIALOG_STYLE_ID = `${DIALOG_ID}-style`;
  var COLUMNS = "minmax(0, 400px) minmax(0, 450px)";
  var DIALOG_CSS = [
    twoColumnCss({ editor: `#${DIALOG_ID}`, prefix: CLASS_PREFIX, columns: COLUMNS, width: "max-content" }),
    `#${DIALOG_ID} input[data-option]:disabled { opacity: 0.5; cursor: default; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}option { margin: 6px 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}choice { display: grid; grid-template-columns: 10em 1fr 4em; align-items: center; gap: 12px; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}range { min-width: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}minimap-section { margin-top: 18px; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}minimap-note { display: block; margin: -2px 0 6px 2.6em; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}choice select { min-width: 0; align-self: center; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}choice output { text-align: right; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}sample-holder { margin: 6px 0 10px; }`,
    `#${DIALOG_ID} [data-color-page] { font: inherit; min-height: ${MIN_TARGET_PX}px; margin: 4px 8px 4px 0; padding: 4px 12px; }`,
    `#${DIALOG_ID} [data-color-page]:disabled { opacity: 0.5; }`,
    // The notice bars sit at the foot of the page, where this dialog's buttons reach on a laptop's height, so they go to the top while it is open.
    `body:has(#${DIALOG_ID}) #${NOTICE_HOST_ID} { top: 8px !important; bottom: auto !important; }`
  ].join("\n");
  var optionRow = (option) => `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-option="${option.id}"><span>${option.label}<small>${option.hint}</small></span></label>`;
  var sliderRow = (name, label, hint) => {
    const { min, max, step } = SIZE_RANGES[name];
    return `<div class="${CLASS_PREFIX}option"><label class="${CLASS_PREFIX}choice"><span>${label}${SLOW_OPTIONS.includes(name) ? " *" : ""}</span><input type="range" class="${CLASS_PREFIX}range" data-option="${name}" min="${min}" max="${max}" step="${step}"><output data-readout="${name}"></output></label><small>${hint}</small></div>`;
  };
  var choiceRow = (name, label, hint, choices) => `<div class="${CLASS_PREFIX}option"><label class="${CLASS_PREFIX}choice"><span>${label}</span><select data-option="${name}">${choices.map(([value, text]) => `<option value="${value}">${text}</option>`).join("")}</select><span></span></label><small>${hint}</small></div>`;
  var { layout, sectionTitle, divider } = twoColumnHtml(CLASS_PREFIX);
  var SWITCH_ROWS_TITLE = sectionTitle("Keys and buttons");
  var MINIMAP_OPTION = OPTIONS.find((option) => option.id === MINIMAP_OPTION_ID);
  var MINIMAP_ROWS = `<div class="${CLASS_PREFIX}minimap-section">` + sectionTitle("Minimap") + optionRow(MINIMAP_OPTION) + `<small class="${CLASS_PREFIX}minimap-note" data-minimap-note></small>` + choiceRow(MINIMAP_CORNER, "Corner", "The map sits in this corner of the window. The top corners are below the top bar.", MINIMAP_CORNERS.map((corner) => [corner, MINIMAP_CORNER_LABELS[corner]])) + sliderRow(MINIMAP_SIZE, MINIMAP_SIZE_LABEL, "The map's longer side, in px. It shrinks to fit a small window.") + "</div>";
  var BOARD_TEXT_ROWS = sectionTitle("Board text") + `<div class="${CLASS_PREFIX}sample-holder"></div>` + sliderRow(MARK_HALO, MARK_HALO_LABEL, "An outline in SudokuPad's outline color behind every number on the board (givens, entered digits, center and corner marks, cage totals and the text of overlays and underlays), so they read on colored cells. While it is on, SudokuPad's own outline is off on that text. Larger sizes cost more on big puzzles.") + sliderRow(HALO_STRENGTH, HALO_STRENGTH_LABEL, "How solid the halo is. Lower is fainter.") + sliderRow(DIGIT_SIZE, "Digit size", "Bigger givens and entered digits. A custom puzzle font keeps its own size.") + sliderRow(CENTER_MARK_SIZE, "Center mark size", "Bigger center marks. A mark stops growing where it would run past its cell.") + sliderRow(CORNER_MARK_SIZE, "Corner mark size", "Bigger corner marks. They stay in their cell but may overlap each other or a center mark.") + sliderRow(MARK_WEIGHT, MARK_WEIGHT_LABEL, "Thicker center and corner marks, for a stream that makes thin text look stepped. Off leaves them as SudokuPad draws them. Givens and entered digits stay as they are.") + // The note explains the *.
  (SLOW_OPTIONS.length ? `<small class="${CLASS_PREFIX}slow-note">${SLOW_NOTE}</small>` : "");
  var COLOR_PAGE_ROWS = sectionTitle("Color pages") + `<div class="${CLASS_PREFIX}option"><button type="button" data-color-page="add">Add color page</button> <button type="button" data-color-page="remove">Remove last added page</button><small>A page of nine more cell colors, after SudokuPad's three. Recolor a page with SudokuPad's Alt edit mode. Cells painted from a removed page turn gray, and adding the page again brings back its standard colors.</small></div>`;
  var dialogBody = () => layout(
    SWITCH_ROWS_TITLE + OPTIONS.filter((option) => option !== MINIMAP_OPTION).map(optionRow).join("") + MINIMAP_ROWS,
    BOARD_TEXT_ROWS + divider + COLOR_PAGE_ROWS
  );

  // src/ui-tweaks/page.js
  function runPage(guard, { version: scriptVersion, skips }) {
    const { saved, letterKeys, rightDrag, minimap, colorPages, wheel, welcomeBar, digitHalo, settings: settingsEntry } = guard.features;
    let options = DEFAULT_OPTIONS;
    let swapped = null;
    function applyLetterKeys(chosen) {
      letterKeys.run(() => {
        if (swapped) swapped.tool.keyHandlers = swapped.original;
        swapped = null;
        if (!chosen.tab && !chosen.buttonOnly) return;
        const tool = ToolLetter.tool;
        const changed = letterKeyHandlers(tool.keyHandlers, chosen);
        if (!changed) throw new Error("the letter tool has no Tab binding to the toggle");
        swapped = { tool, original: tool.keyHandlers };
        tool.keyHandlers = changed;
      });
    }
    function wrapSetLetterMode() {
      letterKeys.run(() => letterKeys.wrap(ToolLetter.tool, "setLetterMode", function(stock, letterMode, tempSwitch) {
        return setLetterModeUnder(options, this, stock, letterMode, tempSwitch);
      }));
    }
    function listenForBlur() {
      window.addEventListener("blur", () => letterKeys.run(() => {
        if (options.tab && ToolLetter.tool.tempSwitch) ToolLetter.tool.setLetterMode();
      }));
    }
    function openOnDigits(store) {
      letterKeys.run(() => {
        if (!opensOnDigits(store.getData(LETTER_MODE_KEY), options)) return;
        store.setData(LETTER_MODE_KEY, false);
        const tool = ToolLetter.tool;
        if (!tool.letterMode) return;
        if (tool.isEnabled) tool.setLetterMode(false);
        else tool.letterMode = false;
      });
    }
    const COLOR_STYLE_ID = `${CLASS_PREFIX}color-pages`;
    const writeColorRules = (palette) => writeStyle(COLOR_STYLE_ID, colorPageCss(palette));
    function showColorPages() {
      colorPages.run(() => {
        const tool = Framework.app.tools.colour;
        colorPages.wrap(tool, "setPalette", function(stock, palette) {
          const result = stock(paintablePalette(palette) ?? palette);
          writeColorRules(this.palette);
          return result;
        });
        if (!tool.palette) return;
        const renamed = paintablePalette(tool.palette);
        if (!renamed) return writeColorRules(tool.palette);
        tool.setPalette(renamed);
        tool.savePalette(renamed);
      });
    }
    const currentPalette = () => colorPages.run(() => Framework.app.tools.colour.palette);
    function savePalette(next) {
      colorPages.runInDialog(() => {
        const tool = Framework.app.tools.colour;
        writeOrRestore(() => {
          const was = tool.palette;
          return () => tool.setPalette(was);
        }, () => {
          tool.setPalette(next);
          tool.savePalette(next);
        });
      });
    }
    const minimapOf = createMinimap(guard, { options: () => options });
    let updateMinimap = () => {
    };
    let recentreBoard = () => {
    };
    function writeBoardStyle(shown = options) {
      const wanted = digitHalo.off ? { ...shown, [MARK_HALO]: 0 } : shown;
      writeStyle(STYLE_ID, buildBoardCss(wanted));
      writeStyle(HALO_STYLE_ID, buildHaloCss(wanted));
    }
    function previewSizes(draft) {
      const shown = { ...options };
      for (const name of SIZE_NAMES) shown[name] = draft[name];
      writeBoardStyle(shown);
      const copiesWanted = Boolean(shown[MARK_HALO]) && !digitHalo.off;
      if (copiesWanted === (document.getElementById(HALO_LAYER_ID) !== null)) return;
      watchHaloCopies(copiesWanted, digitHalo);
      updateMinimap();
    }
    function applyOptions(next) {
      const rightDragTurnedOn = next.rightDrag && !options.rightDrag;
      options = next;
      if (rightDragTurnedOn) recentreBoard();
      writeBoardStyle();
      watchHaloCopies(Boolean(next[MARK_HALO]) && !digitHalo.off, digitHalo);
      applyLetterKeys(next);
      updateMinimap();
    }
    const turnsOnLargePuzzle = (next) => {
      if (next.minimap && !options.minimap) minimap.runInDialog(() => Framework.setSetting(LARGE_PUZZLE, true));
    };
    skips.minimap = minimapOf.remove;
    skips.digitHalo = () => {
      writeBoardStyle();
      watchHaloCopies(false, digitHalo);
      updateMinimap();
    };
    const dialogs = guard.dialogsFor(settingsEntry);
    const savedOptionsStore = guard.storeFor(saved);
    const snapshotSave = () => snapshotStore(savedOptionsStore, tableKeys(OPTION_ROWS), () => {
      const was = options;
      return () => applyOptions(was);
    });
    function openDialog() {
      const draft = { ...options };
      let pages = null;
      const draftPalette = () => pages ?? currentPalette();
      const pagesChanged = () => {
        if (pages === null) return false;
        const palette = currentPalette();
        return !palette || !samePalette(pages, palette);
      };
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX,
        name: SCRIPT_NAME,
        version: scriptVersion,
        detailsPage: "ui-tweaks.html",
        off: guard.off,
        bodyId: DIALOG_ID,
        styleId: DIALOG_STYLE_ID,
        css: DIALOG_CSS,
        changed: () => changedRows(OPTION_ROWS, draft, options).length > 0 || pagesChanged(),
        centerOverBoard: false,
        snapshot: snapshotSave,
        feature: settingsEntry,
        save: () => {
          turnsOnLargePuzzle(draft);
          saveOptions(savedOptionsStore, draft);
          applyOptions({ ...draft });
          if (pagesChanged()) savePalette(pages);
        },
        copyPaste: {
          copied: () => saved.runInDialog(() => copiedSettings(savedOptionsStore)),
          readers: READERS,
          apply: (values) => {
            const next = pastedOptions(options, values);
            turnsOnLargePuzzle(next);
            saveOptions(savedOptionsStore, next);
            applyOptions(next);
            OPTION_ROWS.filter((row) => row.key in values).forEach((row) => {
              draft[row.name] = next[row.name];
              showDraft(row.name);
            });
            drawSample();
          }
        },
        restore: () => restoreDefaults(),
        // A dragged slider has shown its step on the board; closing without Save puts the saved sizes back (a Save has made them the saved ones).
        onClosed: () => previewSizes(options)
      });
      if (!body) return;
      const field = (name) => (
        /** @type {HTMLInputElement} */
        body.querySelector(`[data-option="${name}"]`)
      );
      const drawSample = () => {
        previewSizes(draft);
        const holder = body.querySelector(`.${CLASS_PREFIX}sample-holder`);
        if (!holder) return;
        holder.innerHTML = sampleBoardSvg(draft, { compactMarks: Boolean(Framework.getSetting("compactmarks")) });
        fitCageLabelBox(holder);
      };
      const showDraft = (name) => {
        if (SIZE_NAMES.includes(name)) {
          field(name).value = String(draft[name]);
          body.querySelector(`output[data-readout="${name}"]`).textContent = sizeText(name, draft[name]);
        } else if (CHOICE_NAMES.includes(name)) field(name).value = draft[name];
        else field(name).checked = draft[name];
        if (name === MINIMAP_OPTION_ID) showMinimapNote();
      };
      const showMinimapNote = () => {
        const off = minimap.run(() => !Framework.getSetting(LARGE_PUZZLE), () => false);
        let text = "";
        if (off) text = options.minimap ? "SudokuPad's Test Large Puzzle UI is off, so no map shows." : "Saving this turns on SudokuPad's Test Large Puzzle UI.";
        body.querySelector("[data-minimap-note]").textContent = draft.minimap ? text : "";
      };
      const restoreDefaults = () => {
        OPTION_ROWS.filter((row) => !field(row.name).disabled).forEach((row) => {
          draft[row.name] = DEFAULT_OPTIONS[row.name];
          showDraft(row.name);
        });
        drawSample();
        colorPages.run(() => {
          const palette = draftPalette();
          if (palette) pages = withoutAddedPages(palette) ?? pages;
        });
        showPageButtons();
      };
      body.innerHTML = dialogBody();
      if (rowIsCapped(document, STYLE_ID)) {
        field("wrapButtons").disabled = true;
        field("wrapButtons").parentElement.querySelector("small").textContent = "Auto Color Cells or Adjustable Grid Labels already wraps this row, so this has no effect.";
      }
      const colorPageButton = (act) => (
        /** @type {HTMLButtonElement} */
        body.querySelector(`[data-color-page="${act}"]`)
      );
      function showPageButtons() {
        const palette = draftPalette();
        colorPageButton("add").disabled = !palette || !addColorPage(palette);
        colorPageButton("remove").disabled = !palette || !removeColorPage(palette);
      }
      for (const act of ["add", "remove"]) {
        colorPageButton(act).addEventListener("click", settingsEntry.bind((event) => {
          const change = event.currentTarget.dataset.colorPage === "add" ? addColorPage : removeColorPage;
          colorPages.run(() => {
            pages = change(draftPalette()) ?? pages;
          });
          showPageButtons();
        }));
      }
      showPageButtons();
      OPTION_ROWS.forEach((row) => {
        showDraft(row.name);
        const sized = SIZE_NAMES.includes(row.name);
        const chosen = CHOICE_NAMES.includes(row.name);
        field(row.name).addEventListener(sized ? "input" : "change", settingsEntry.bind((event) => {
          draft[row.name] = sized ? Number(event.target.value) : chosen ? event.target.value : event.target.checked;
          showDraft(row.name);
          if (sized) drawSample();
        }));
      });
      drawSample();
    }
    function listenForHeldTab() {
      document.addEventListener("keydown", (event) => {
        letterKeys.run(() => {
          if (!swapped || !options.tab) return;
          const toolOn = Object.values(Framework.app.tools).includes(swapped.tool);
          if (isHeldTabToStop(event, { toolOn, dialogOpen: document.querySelector(".dialog") !== null })) event.preventDefault();
        });
      }, true);
    }
    const TOOL_BAR = ".controls-tool";
    function toolButtonsOnScreen() {
      return (
        /** @type {HTMLElement[]} */
        [...document.querySelectorAll(`${TOOL_BAR} > button`)].filter((button) => Object.hasOwn(Framework.app.tools, button.dataset.control) && button.getClientRects().length > 0).map((button) => ({ button, box: button.getBoundingClientRect() })).sort((a, b) => Math.round(a.box.left) - Math.round(b.box.left) || a.box.top - b.box.top).map(({ button }) => button)
      );
    }
    function stepTool(steps) {
      const buttons = toolButtonsOnScreen();
      if (buttons.length === 0) return;
      if (typeof Framework.app.tool !== "string") throw new Error("SudokuPad's app has no current tool name");
      const current = buttons.findIndex((candidate) => candidate.id === `control-${Framework.app.tool}`);
      const button = buttons[steppedIndex(current, buttons.length, steps)];
      const { left, top, width, height } = button.getBoundingClientRect();
      button.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window, clientX: left + width / 2, clientY: top + height / 2 }));
    }
    function scrollsUnder(target, boundary) {
      for (let element = target; element && element !== boundary; element = element.parentElement) {
        const { overflowY } = window.getComputedStyle(element);
        if ((overflowY === "auto" || overflowY === "scroll") && element.scrollHeight > element.clientHeight) return true;
      }
      return false;
    }
    function listenForWheel() {
      let state = { rest: 0, at: 0 };
      window.addEventListener("wheel", (event) => wheel.run(() => {
        if (!options.wheelMode || !event.isTrusted || hasChord(event)) return;
        const target = (
          /** @type {Element} */
          event.target
        );
        const overBoard = target.closest?.(BOARD_SELECTOR);
        if (!overBoard && !target.closest?.(TOOL_BAR)) return;
        if (scrollsUnder(target, overBoard ?? target.closest?.(TOOL_BAR))) return;
        const delta = wheelDelta(event);
        if (delta === 0) return;
        if (event.shiftKey) {
          if (!overBoard) return;
          event.preventDefault();
          event.stopPropagation();
          const { clientX, clientY, deltaMode } = event;
          document.querySelector(BOARD_SELECTOR).dispatchEvent(new window.WheelEvent("wheel", { bubbles: true, cancelable: true, view: window, clientX, clientY, deltaMode, deltaY: delta }));
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        const next = accumulateWheel(state, delta, performance.now());
        state = next.state;
        if (next.steps !== 0) stepTool(next.steps);
      }), { capture: true, passive: false });
    }
    function startMinimap() {
      const first = firstMinimapChoice(savedOptionsStore.getData(MINIMAP_ASKED_KEY), Framework.getSetting(LARGE_PUZZLE));
      if (first.mark) savedOptionsStore.setData(MINIMAP_ASKED_KEY, true);
      if (first.minimap) {
        const next = { ...options, minimap: true };
        saveOptions(savedOptionsStore, next);
        options = next;
      }
      updateMinimap = minimapOf.optionsChanged;
      minimapOf.start();
    }
    const start = () => {
      listenForWheel();
      showColorPages();
      wrapSetLetterMode();
      applyOptions(saved.run(() => readOptions(Framework), () => DEFAULT_OPTIONS));
      openOnDigits(savedOptionsStore);
      rightDrag.whenPresent(() => {
        recentreBoard = limitRightDrag(Framework.features.largepuzzle, () => options.rightDrag);
      });
      minimap.whenPresent(startMinimap);
      listenForHeldTab();
      listenForBlur();
      addSettingsEntry(dialogs, settingsEntry, { name: "uitweaks", content: SCRIPT_NAME, open: openDialog });
      offerWelcomeBar({ script: SCRIPT_ID, name: SCRIPT_NAME, store: guard.storeFor(welcomeBar), feature: welcomeBar, settings: settingsEntry, open: openDialog });
    };
    guard.start(start, {
      roots: () => ({
        ToolLetter: typeof ToolLetter === "undefined" ? void 0 : ToolLetter,
        PuzzleTools: typeof PuzzleTools === "undefined" ? void 0 : PuzzleTools,
        SvgRenderer: typeof SvgRenderer === "undefined" ? void 0 : SvgRenderer
      })
    });
  }

  // src/ui-tweaks/ui-tweaks.js
  var VERSION = "0.1.187";
  var pageSkips = {};
  var FEATURES = {
    saved: { label: "saved options", needs: { "Framework.getData": "function" } },
    letterKeys: { label: "letter key handling", needs: { "Framework.getApp": "function", "ToolLetter.tool.keyHandlers": "array", "ToolLetter.tool.setLetterMode": "function", "Framework.app.tools": "object" } },
    rightDrag: {
      label: "right drag limit",
      late: true,
      needs: {
        "Framework.features.largepuzzle.handleMousemove": "function",
        "Framework.features.largepuzzle.handleZoomInOut": "function",
        "Framework.features.largepuzzle.updateTransform": "function"
      }
    },
    minimap: {
      label: "minimap",
      late: true,
      onSkip: () => pageSkips.minimap?.(),
      needs: {
        "Framework.features.largepuzzle.updateTransform": "function",
        "Framework.getSetting": "function",
        "Framework.setSetting": "function",
        "Framework.app.svgRenderer.getElem": "function",
        "Framework.app.puzzle.cells": "array",
        "PuzzleTools.puzzleToSvg": "function",
        "SvgRenderer.CellSize": "number"
      }
    },
    colorPages: { label: "extra color pages", needs: { "Framework.app.tools": "object", "Framework.app.tools.colour.setPalette": "function", "Framework.app.tools.colour.savePalette": "function" } },
    wheel: { label: "mouse wheel", needs: { "Framework.app.tools": "object" } },
    welcomeBar: welcomeBarFeature(SCRIPT_ID),
    digitHalo: {
      label: "digit halo",
      needs: {},
      onSkip: () => pageSkips.digitHalo?.()
    },
    settings: {
      label: "settings",
      needs: {
        ...SETTINGS_DIALOG_NEEDS,
        "Framework.setData": "function",
        "Framework.removeData": "function"
      },
      onSkip() {
        Framework.closeDialog();
      }
    }
  };
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { version: VERSION, skips: pageSkips })));
  return __toCommonJS(ui_tweaks_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
