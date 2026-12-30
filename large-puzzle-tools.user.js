// ==UserScript==
// @name         SudokuPad Large Puzzle Tools
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.1.50
// @author       ChinStrap
// @description  Makes SudokuPad quick on very large puzzles, and shows a small map of the board while you are zoomed in. It turns on SudokuPad's Test Large Puzzle UI for you.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/large-puzzle-tools.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/large-puzzle-tools.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/large-puzzle-tools.user.js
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

  // src/large-puzzle-tools/large-puzzle-tools.js
  var large_puzzle_tools_exports = {};
  __export(large_puzzle_tools_exports, {
    DEFAULT_OPTIONS: () => DEFAULT_OPTIONS,
    FEATURES: () => FEATURES,
    LARGE_PUZZLE: () => LARGE_PUZZLE,
    MINIMAP_CORNERS: () => MINIMAP_CORNERS,
    MINIMAP_SIZES: () => MINIMAP_SIZES,
    OPTION_ROWS: () => OPTION_ROWS,
    READERS: () => READERS,
    REDRAW_WAIT_MS: () => REDRAW_WAIT_MS,
    SPEED_FIXES: () => SPEED_FIXES,
    TILE_CELLS: () => TILE_CELLS,
    TURNED_ON_KEY: () => TURNED_ON_KEY,
    VERSION: () => VERSION,
    boxOf: () => boxOf,
    cellLinesShow: () => cellLinesShow,
    cellsOf: () => cellsOf,
    copiedSettings: () => copiedSettings,
    cornerStyle: () => cornerStyle,
    coveredBy: () => coveredBy,
    createQuickChecks: () => createQuickChecks,
    croppedFrame: () => croppedFrame,
    filledCells: () => filledCells,
    frameOfPixels: () => frameOfPixels,
    gridFrame: () => gridFrame,
    isPerAction: () => isPerAction,
    kindOf: () => kindOf,
    largePuzzleNote: () => largePuzzleNote,
    mapSize: () => mapSize,
    mapToScreen: () => mapToScreen,
    needsTiles: () => needsTiles,
    panToCentre: () => panToCentre,
    pastedOptions: () => pastedOptions,
    reachPastGrid: () => reachPastGrid,
    readOptions: () => readOptions,
    roomOf: () => roomOf,
    scanMargins: () => scanMargins,
    screenToMap: () => screenToMap,
    skipsCheck: () => skipsCheck,
    snapToGrid: () => snapToGrid,
    tileKey: () => tileKey,
    tileOf: () => tileOf,
    tileRect: () => tileRect,
    turnsOnNow: () => turnsOnNow,
    wheelPixels: () => wheelPixels,
    zoomFactor: () => zoomFactor,
    zoomSteps: () => zoomSteps
  });

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var PRIMARY_BUTTON = 0;
  var PRIMARY_HELD = 1;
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
  var NO_SNOW_STYLE_ID = "sudokupad-scripts-no-snow";
  function turnSnowOff() {
    try {
      writeStyle(NO_SNOW_STYLE_ID, "#seasonal-snowtoggle { display: none !important; }");
      Framework.features?.seasonal?.removeSnow();
    } catch (error) {
      console.warn("sudokupad-scripts: snow not turned off because SudokuPad changed:", error);
    }
  }
  function onSudokuPad(start, { keepSnow = false } = {}) {
    const begin = () => {
      if (!keepSnow) turnSnowOff();
      return start();
    };
    inBrowser(() => {
      if (typeof Framework !== "undefined") return begin();
      document.addEventListener("DOMContentLoaded", () => {
        if (typeof Framework !== "undefined") begin();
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
  var hostWithDialog = (holding = "") => `:is(.dialog-overlay${holding && `:has(${holding})`} ~ #${NOTICE_HOST_ID}, #${NOTICE_HOST_ID}:has(~ .dialog-overlay ${holding}))`;
  var BOARD_SELECTOR = "#board";
  var SOLVER_LAYER_IDS = ["cell-highlights", "cell-errors", "cell-pen", "cell-pencilmarks", "cell-candidates", "cell-values"];
  var CONTROLS_SELECTOR = "#controls";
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
  function reportAddress(owner, parts, sudokupad, alone) {
    const shownVersion = sudokupad || "unknown";
    const labelsOf = (off) => off.map((feature) => feature.label).join(", ");
    const body = [
      `Script: ${owner.name} ${owner.version}`,
      `SudokuPad version: ${shownVersion}`,
      "",
      ...parts.flatMap(({ name, version, off }) => [
        ...alone ? [] : [`Part: ${name} ${version}`],
        ...off.map(({ label, why }) => `- ${label}: ${typeof why === "string" ? `SudokuPad has no ${why}` : withStack(String(why), why && why.stack).slice(0, REPORT_STACK_LIMIT)}`)
      ])
    ].join("\n");
    const title = `${owner.name}: ${parts.map(({ name, off }) => alone ? labelsOf(off) : `${name} ${labelsOf(off)}`).join("; ")} off on SudokuPad ${shownVersion}`;
    return `${REPORT_URL}?${new URLSearchParams({ title, body })}`;
  }
  function reportUrl({ name, version, sudokupad, off }) {
    return reportAddress({ name, version }, [{ name, version, off }], sudokupad, true);
  }
  var megapackParts = /* @__PURE__ */ new Map();
  var megapackBar = null;
  function showMegapackBar(doc, megapack) {
    if (megapackBar) megapackBar.remove();
    megapackBar = null;
    const parts = [...megapackParts.values()].filter(({ shown }) => shown.length > 0);
    if (parts.length === 0 || !doc.body) return;
    megapackBar = drawBar(
      doc,
      megapack.script,
      `${megapack.name}: ${parts.map(({ name, shown }) => `${name} (${shown.map((reason) => reason.label).join(", ")})`).join(", ")} ${parts.length === 1 && parts[0].shown.length === 1 ? "is" : "are"} off because SudokuPad changed.`,
      () => {
        parts.forEach((part) => part.dismiss());
        showMegapackBar(doc, megapack);
      },
      reportAddress(megapack, parts.map(({ name, version, shown }) => ({ name, version, off: shown })), parts[0].sudokupad, false)
    );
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
  function drawBar(doc, script, text, onDismiss, report) {
    const host = noticeHost(doc);
    const bar = doc.createElement("div");
    bar.setAttribute("data-script", script);
    bar.style.cssText = NOTICE_BAR_CSS;
    const span = doc.createElement("span");
    span.textContent = text;
    const dismiss = dismissButton(doc);
    dismiss.addEventListener("click", onDismiss);
    bar.append(span, ...report === void 0 ? [] : [noticeLink(doc, "Check for an update", installUrl(script)), noticeLink(doc, "Report", report)], dismiss);
    host.append(bar);
    return bar;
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
    const dismissShown = (shown) => {
      dismissedHere.push(...shown.map((reason) => (
        /** @type {OffReason & { name: string }} */
        reason.name
      )));
      if (savesDismissals()) useStore(() => page.store.setData(dismissKey, { version: page.sudokupad, features: dismissed() }));
    };
    let bar = null;
    function showNotice() {
      if (bar) bar.remove();
      bar = null;
      const gone = dismissed();
      const shown = reasons.filter((reason) => !gone.includes(reason.name));
      const megapack = megapackInfo();
      if (megapack && megapack.script !== script) {
        if (shown.length === 0) megapackParts.delete(script);
        else {
          megapackParts.set(script, {
            name,
            version,
            shown,
            sudokupad: page.sudokupad,
            dismiss: () => {
              dismissShown(shown);
              megapackParts.delete(script);
            }
          });
        }
        showMegapackBar(page.doc, megapack);
        return;
      }
      if (shown.length === 0 || !page.doc.body) return;
      bar = drawBar(page.doc, script, offSentence(name, shown.map((reason) => reason.label)), () => {
        dismissShown(shown);
        showNotice();
      }, reportUrl({ name, version, sudokupad: page.sudokupad, off: shown }));
    }
    const told = /* @__PURE__ */ new Set();
    function tell(text) {
      if (told.has(text) || !page || !page.doc.body) return;
      told.add(text);
      const message = drawBar(page.doc, script, text, () => message.remove());
    }
    const offListeners = [];
    let dialogActions = 0;
    const storeFailures = /* @__PURE__ */ new WeakSet();
    const turnedOff = (label) => new Error(`${name} turned off its ${label}`);
    function createFeature(featureName, declared) {
      const { label, onSkip } = declared;
      const undos = onSkip ? [onSkip] : [];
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
            for (const undo of undos) {
              try {
                undo();
              } catch (error) {
                console.warn(`${script}: could not undo ${label}:`, error);
              }
            }
          }
          if (page) showNotice();
          offListeners.forEach((listener) => listener());
        },
        // The page code hands over what a failure of this feature undoes, where it installs the thing to undo; they run after the declared `onSkip`.
        onSkip(undo) {
          undos.push(undo);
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
          const failed = (error) => {
            if (storeFailures.has(error)) throw error;
            feature.skip(error);
            return fallback();
          };
          try {
            const result = fn();
            return typeof result?.then === "function" ? result.then(void 0, failed) : result;
          } catch (error) {
            return failed(error);
          }
        },
        bind(handler, fallback) {
          return (...args) => feature.run(() => handler(...args), fallback);
        },
        // An action the user asked for in a dialog: its throw goes on to the caller and leaves the feature on, so the caller can write the
        // earlier values back and say why; one with the feature off throws saying so. A store read or write that fails in it throws on too.
        runInDialog(fn) {
          if (feature.off) throw turnedOff(label);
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
        if (feature.off) {
          if (dialogActions > 0) throwMarked(turnedOff(feature.label));
          return;
        }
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
        if (feature.off) throwMarked(turnedOff(feature.label));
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
  var settingsFeature = ({ saves = false, onSkip = () => {
  } } = {}) => ({
    label: "settings",
    needs: saves ? { ...SETTINGS_DIALOG_NEEDS, "Framework.setData": "function", "Framework.removeData": "function" } : SETTINGS_DIALOG_NEEDS,
    onSkip() {
      onSkip();
      Framework.closeDialog();
    }
  });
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
  function renderBottomRow({ prefix, name, version, detailsPage, helpLabel = "Help" }) {
    const help = `<a href="${HOMEPAGE_URL}${detailsPage ?? ""}" target="_blank" rel="noopener">${helpLabel}${detailsPage ? `: the ${name} page` : ""}</a>`;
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
    LargePuzzleTools_: "Large Puzzle Tools",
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
  function wireActs(root, { copied, copiedMessage = "Settings copied.", readers, upgrade, apply, report = (values, skipped, from) => pasteReport(Object.keys(values).length, skipped, from), snapshot, feature }, win) {
    const say = (message, options) => setDialogStatus(root, message, options);
    const acts = {
      "copy-settings": {
        verb: "copy",
        run: async () => {
          await win.navigator.clipboard.writeText(copied());
          say(copiedMessage);
        }
      },
      "paste-settings": {
        verb: "paste",
        run: async () => {
          const { values, skipped, from } = pastedSettings(await win.navigator.clipboard.readText(), readers, upgrade);
          if (Object.keys(values).length > 0) feature.runInDialog(() => writeOrRestore(snapshot, () => apply(values)));
          say(report(values, skipped, from));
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
      // No attribute in the `:has()`: one on the page, once a dialog has been open, makes a digit restyle some 200 more elements beside a `body:has()` rule (#2107). Every dialog's checkbox is its label's first child.
      `${at("label:where(:has(> input:first-child))")} { box-sizing: border-box; display: flex; align-items: flex-start; gap: ${CHECKBOX_GAP_PX}px; min-height: ${MIN_TARGET_PX}px; padding: 2px 0; cursor: pointer; }`,
      `${at("input:where([type=checkbox])")} { flex: none; width: ${CHECKBOX_PX}px; height: ${CHECKBOX_PX}px; margin: 1px 0 0; cursor: pointer; }`,
      `${at("input:where([type=range])")} { height: ${MIN_TARGET_PX}px; margin: 0; }`,
      `${at("input:where([type=color])")} { flex: none; width: 44px; height: 30px; margin: 0; padding: 0; cursor: pointer; }`,
      `${at("input:where([type=number])")} { box-sizing: border-box; margin: 0; padding: 4px 10px; ${FIELD_FACE} }`,
      `${at("select")} { box-sizing: border-box; flex: none; margin: 0; padding: 4px 28px 4px 10px; ${SELECT_FACE} appearance: none; background: #fff ${DROPDOWN_ARROW} no-repeat right 10px center; cursor: pointer; }`,
      // A click goes through it: under a row it can lie over the control's lowest pixel (#2083).
      `${at("small")} { display: block; line-height: 1.125; opacity: .65; pointer-events: none; }`,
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
  function showSettingsDialog(framework, { prefix, name, version, detailsPage, helpLabel, bodyId, styleId, css, centerOverBoard = true, off, changed, save, snapshot, feature, copyPaste, restore, extraButtons = [], onClosed }, { doc = document, win = window } = {}) {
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
        { tag: "text", innerHTML: renderBottomRow({ prefix, name, version, detailsPage, helpLabel }) }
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
    wireDialog(dialog, { buttons, off, name, acts: { snapshot, ...copyPaste, feature } }, { doc, win });
    return body;
  }

  // lib/welcome-bar.js
  var WELCOME_BAR_CLASS = "sudokupad-scripts-welcome-bar";
  var WELCOME_BAR_STYLE_ID = "sudokupad-scripts-welcome-bar-style";
  var actionBarCss = (bar, act) => [
    // The host is as wide as half the window, which would wrap the text.
    `.${bar} { ${NOTICE_BAR_CSS} width: max-content; max-width: 96vw; box-sizing: border-box; }`,
    // It would cover the foot of a SudokuPad dialog, where the settings dialog has the scripts' own entries.
    `${hostWithDialog()} .${bar} { display: none; }`,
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
    const options = alone && buttons[0].getAttribute(LABEL) === null ? [`Its options: ${optionsPath(names[0])}`] : [];
    bar.querySelector(`[${TEXT}]`).textContent = [state, ...lines, ...options].join(" ");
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
        if (about.button) button.setAttribute(LABEL, about.button);
      }
      const next = [...bar.querySelectorAll(`[${SCRIPT}]`)].find((other) => other.getAttribute(NAME) > name);
      const dismiss = bar.querySelector(`[${DISMISS}]`);
      bar.insertBefore(button, next ?? dismiss);
      drawWelcomeBar(bar);
      const release = keepPressKeys(feature, bar);
      const stopWatching = onBoardPress(feature, () => {
        release();
        bar.remove();
      });
      const answer = () => {
        stopWatching();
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
  function onBoardPress(feature, hide) {
    const onPress = feature.bind((event) => {
      if (!event.target.closest?.(BOARD_SELECTOR)) return;
      noticeHost(document).setAttribute(HIDDEN, "");
      stop();
      hide();
    });
    const stop = () => window.removeEventListener("pointerdown", onPress, true);
    window.addEventListener("pointerdown", onPress, true);
    return stop;
  }

  // lib/right-drag.js
  function limitRightDrag(guarded, feature, isOn) {
    const atZoom1 = () => isOn() && feature.zoomLevel <= 1;
    const centre = () => {
      if (!atZoom1() || !feature.panPos) return;
      feature.panPos = [0, 0];
      feature.updateTransform();
    };
    guarded.wrap(feature, "handleMousemove", (stock, ...args) => {
      if (!atZoom1()) return stock(...args);
    });
    guarded.wrap(feature, "handleZoomInOut", (stock, ...args) => {
      const result = stock(...args);
      centre();
      return result;
    });
    return () => guarded.run(centre);
  }
  var LOCK_ATTRIBUTE = "data-sudokupad-scripts-board-lock";
  function lockBoard(guarded, feature, doc = document) {
    limitRightDrag(guarded, feature, () => true);
    doc.documentElement.setAttribute(LOCK_ATTRIBUTE, "");
    guarded.onSkip(() => doc.documentElement.removeAttribute(LOCK_ATTRIBUTE));
  }

  // lib/settings-table.js
  var savedBoolean = (data) => typeof data === "boolean" ? data : void 0;
  var oneOf = (values) => (data) => values.includes(
    /** @type {T} */
    data
  ) ? (
    /** @type {T} */
    data
  ) : void 0;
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
  var pastedNames = (rows, values) => new Set(rows.filter((row) => row.key in values).map((row) => row.name));
  function saveChangedTable(store, rows, draft, current, forced = /* @__PURE__ */ new Set()) {
    const changed = rows.filter((row) => forced.has(row.name) || changedRows([row], draft, current).length > 0);
    const toSave = (row) => {
      const [value, held] = [draft[row.name], current[row.name]];
      if (forced.has(row.name) || !isPlainObject(value) || !isPlainObject(held)) return value;
      return { ...readRow(row, store), ...Object.fromEntries(Object.entries(value).filter(([entry, now]) => now !== held[entry])) };
    };
    for (const row of changed) saveRow(store, row, toSave(row));
    return changed;
  }
  function settingsOf(rows, pasteRows = rows) {
    return {
      rows,
      defaults: tableDefaults(rows),
      /** @param {Store} store */
      read: (store) => readTable(rows, store),
      /**
       * @param {Store} store
       * @param {Record<string, unknown>} draft
       * @param {Record<string, unknown>} current
       * @param {Set<string>} [forced]
       */
      saveChanged: (store, draft, current, forced) => saveChangedTable(store, rows, draft, current, forced),
      readers: pasteReaders(pasteRows),
      /** @param {Store} store */
      copied: (store) => JSON.stringify(copiedTable(rows, store)),
      /**
       * @param {Record<string, unknown>} current
       * @param {Record<string, unknown>} values
       */
      pasted: (current, values) => withPasted(rows, current, values)
    };
  }

  // lib/settings-draft.js
  function settingsDraft({ table, store, current, apply, show, runInDialog, canRestore = () => true }) {
    const { rows } = table;
    const draft = { ...current() };
    const restored = /* @__PURE__ */ new Set();
    function paste(values) {
      const next = table.pasted(current(), values);
      table.saveChanged(store, next, current(), pastedNames(rows, values));
      apply(next);
      rows.filter((row) => row.key in values).forEach((row) => {
        draft[row.name] = next[row.name];
        show(row.name);
      });
    }
    return {
      draft,
      changed: () => changedRows(rows, draft, current()).length > 0 || restored.size > 0,
      snapshot: () => snapshotStore(store, tableKeys(rows), () => {
        const was = current();
        return () => apply(was);
      }),
      save: () => {
        table.saveChanged(store, draft, current(), restored);
        apply({ ...draft });
      },
      restore: () => rows.filter((row) => canRestore(row.name)).forEach((row) => {
        draft[row.name] = table.defaults[row.name];
        restored.add(row.name);
        show(row.name);
      }),
      paste,
      copyPaste: { copied: () => runInDialog(() => table.copied(store)), readers: table.readers, apply: paste }
    };
  }

  // lib/dialog-rows.js
  var small = (hint) => hint ? `<small>${hint}</small>` : "";
  var switchRow = (prefix, { id, label, hint }) => `<label class="${prefix}option"><input type="checkbox" class="${SWITCH_CLASS}" data-option="${id}"><span>${label}${small(hint)}</span></label>`;
  var rangeRow = (prefix, { name, label, hint, range: { min, max, step } }) => `<div class="${prefix}option"><label class="${prefix}choice"><span>${label}</span><input type="range" class="${prefix}range" data-option="${name}" min="${min}" max="${max}" step="${step}"><output data-readout="${name}"></output></label>${small(hint)}</div>`;
  var choiceRow = (prefix, name, label, choices) => `<div class="${prefix}option"><label class="${prefix}choice"><span>${label}</span><select data-option="${name}">${choices.map(([value, text]) => `<option value="${value}">${text}</option>`).join("")}</select><span></span></label></div>`;
  var hiddenRowClass = (prefix) => `${prefix}row-hidden`;
  var hiddenRowRule = (editor, prefix) => `${editor} .${hiddenRowClass(prefix)} { visibility: hidden; }`;
  var rowRules = (editor, prefix) => [
    `${editor} .${prefix}option { margin: 6px 0; }`,
    `${editor} .${prefix}choice { display: grid; grid-template-columns: 10em 1fr 4em; align-items: center; gap: 12px; }`,
    `${editor} .${prefix}range { min-width: 0; }`,
    `${editor} .${prefix}choice select { min-width: 0; align-self: center; }`,
    `${editor} .${prefix}choice output { text-align: right; }`
  ];

  // src/large-puzzle-tools/names.js
  var SCRIPT_ID = "large-puzzle-tools";
  var SCRIPT_NAME = "Large Puzzle Tools";
  var CLASS_PREFIX = "large-puzzle-tools-";
  var TILED_ATTR = "data-large-puzzle-tools-tiled";
  var TILES_ID = `${CLASS_PREFIX}tiles`;

  // src/large-puzzle-tools/first-run.js
  var LARGE_PUZZLE = "largepuzzle";
  var TURNED_ON_KEY = "LargePuzzleTools_turnedOn";
  var turnsOnNow = (marker) => marker === null || marker === void 0;
  var WELCOME_LINE = "SudokuPad's Test Large Puzzle UI setting is now on, for its minimap.";
  var largePuzzleNote = (on) => on ? "SudokuPad's Test Large Puzzle UI is on." : "SudokuPad's Test Large Puzzle UI is off, so the board is not kept in place and no map shows. Turn it on in SudokuPad's settings.";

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
  async function withBoardImage(text, { viewBox, width, height, omit }, use) {
    const root = new window.DOMParser().parseFromString(text, "image/svg+xml").documentElement;
    root.setAttribute("viewBox", viewBox.join(" "));
    root.setAttribute("width", String(width));
    root.setAttribute("height", String(height));
    if (omit) root.querySelectorAll(omit).forEach((part) => part.remove());
    const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new window.XMLSerializer().serializeToString(root))}`;
    const image = Object.assign(new window.Image(), { src });
    await image.decode();
    return use(image);
  }
  function scanBoard(text, { rows, cols, cell, cellPx, margins = Array(4).fill(MARGIN_CELLS), omit, atLeastGrid = true }, use) {
    const [left, top, right, bottom] = margins.map((cells) => cells * cell);
    const view = { x: -left, y: -top, width: left + cols * cell + right, height: top + rows * cell + bottom };
    const scale = cellPx / cell;
    const [width, height] = [view.width * scale, view.height * scale];
    return withBoardImage(text, { viewBox: [view.x, view.y, view.width, view.height], width, height, omit }, (image) => {
      const canvas = canvasOf(width, height);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(image, 0, 0, width, height);
      const least = atLeastGrid ? [left * scale, top * scale, width - right * scale, height - bottom * scale] : [Infinity, Infinity, -Infinity, -Infinity];
      const bounds = drawnBounds(context.getImageData(0, 0, width, height), least);
      return use({ canvas, bounds, view, scale });
    });
  }

  // src/large-puzzle-tools/minimap-geometry.js
  var MINIMAP_CORNERS = ["bottom-left", "bottom-right", "top-left", "top-right"];
  var EDGE_PX = 8;
  var BORDER_PX = 1;
  var CLEAR_PX = 4;
  var EDGE_SLACK = 0.1;
  var SCAN_CELL_PX = 8;
  var FAR_CELLS = 50;
  var gridFrame = ({ rows, cols, cell }) => ({ x: 0, y: 0, width: cols * cell, height: rows * cell });
  function reachPastGrid(bounds, { rows, cols, cell }) {
    const past = [-bounds.x, -bounds.y, bounds.x + bounds.width - cols * cell, bounds.y + bounds.height - rows * cell];
    const reach = past.map((value) => Math.min(FAR_CELLS, Math.max(0, Math.ceil(value / cell - EDGE_SLACK))));
    return reach.some(Boolean) ? reach : null;
  }
  var scanMargins = (reach) => reach.map((cells) => Math.max(MARGIN_CELLS, cells + 1));
  function snapToGrid(frame, grid) {
    const own = gridFrame(grid);
    const snap = (value, edge) => Math.abs(value - edge) <= grid.cell / SCAN_CELL_PX ? edge : value;
    const [left, top] = [snap(frame.x, own.x), snap(frame.y, own.y)];
    const [right, bottom] = [snap(frame.x + frame.width, own.width), snap(frame.y + frame.height, own.height)];
    return { x: left, y: top, width: right - left, height: bottom - top };
  }
  var frameOfPixels = ([left, top, right, bottom], view, scale) => ({ x: view.x + left / scale, y: view.y + top / scale, width: (right - left) / scale, height: (bottom - top) / scale });
  function cellsOf({ x, y, width, height }, cell) {
    const slack = 1 / SCAN_CELL_PX;
    return { left: Math.floor(x / cell + slack), top: Math.floor(y / cell + slack), right: Math.ceil((x + width) / cell - slack), bottom: Math.ceil((y + height) / cell - slack) };
  }
  function filledCells({ rows, cols }, areas) {
    const hull = { left: cols, top: rows, right: 0, bottom: 0 };
    for (const { left, top, right, bottom } of areas) {
      hull.left = Math.min(hull.left, Math.max(0, left));
      hull.top = Math.min(hull.top, Math.max(0, top));
      hull.right = Math.max(hull.right, Math.min(cols, right));
      hull.bottom = Math.max(hull.bottom, Math.min(rows, bottom));
    }
    return hull.left < hull.right && hull.top < hull.bottom ? hull : null;
  }
  function croppedFrame(frame, grid, filled) {
    if (!filled) return frame;
    const { width, height } = gridFrame(grid);
    const [farX, farY] = [frame.x + frame.width, frame.y + frame.height];
    const [left, top] = [frame.x < 0 ? frame.x : filled.left * grid.cell, frame.y < 0 ? frame.y : filled.top * grid.cell];
    const [right, bottom] = [farX > width ? farX : filled.right * grid.cell, farY > height ? farY : filled.bottom * grid.cell];
    return { x: left, y: top, width: right - left, height: bottom - top };
  }
  function mapSize(frame, long, room) {
    const fit = Math.min(long / Math.max(frame.width, frame.height), room.width / frame.width, room.height / frame.height);
    return { width: Math.max(1, Math.floor(frame.width * fit)), height: Math.max(1, Math.floor(frame.height * fit)) };
  }
  var MIN_LINED_CELL_PX = 4;
  var cellLinesShow = (frame, size, cell) => size.width / frame.width * cell >= MIN_LINED_CELL_PX;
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
  var boardToScreen = ({ svgRect, viewBox }, u, v) => [svgRect.left + (u - viewBox.x) / viewBox.width * (svgRect.right - svgRect.left), svgRect.top + (v - viewBox.y) / viewBox.height * (svgRect.bottom - svgRect.top)];
  function mapToScreen(geometry, mx, my) {
    const { frame, size } = geometry;
    return boardToScreen(geometry, frame.x + mx / size.width * frame.width, frame.y + my / size.height * frame.height);
  }
  function boxOf(geometry, area) {
    const [left, top] = screenToMap(geometry, area.left, area.top);
    const [right, bottom] = screenToMap(geometry, area.right, area.bottom);
    const { width, height } = geometry.size;
    const within = (value, limit) => Math.min(limit, Math.max(0, value));
    const [x0, x1] = [within(left, width), within(right, width)];
    const [y0, y1] = [within(top, height), within(bottom, height)];
    const empty = x1 <= x0 || y1 <= y0;
    return { left: x0, top: y0, width: empty ? 0 : x1 - x0, height: empty ? 0 : y1 - y0 };
  }
  function roomOf(area, controls) {
    if (!controls) return area;
    const cuts = [{ ...area, right: Math.min(area.right, controls.left) }, { ...area, bottom: Math.min(area.bottom, controls.top) }, { ...area, left: Math.max(area.left, controls.right) }];
    const sizeOf = (cut) => Math.max(0, cut.right - cut.left) * Math.max(0, cut.bottom - cut.top);
    return cuts.reduce((best, cut) => sizeOf(cut) > sizeOf(best) ? cut : best);
  }
  function coveredBy(room, rect) {
    if (rect.left >= room.right || rect.right <= room.left || rect.top >= room.bottom || rect.bottom <= room.top) return { left: 0, right: 0, top: 0, bottom: 0 };
    const [atLeft, atTop] = [rect.left + rect.right < room.left + room.right, rect.top + rect.bottom < room.top + room.bottom];
    return {
      left: atLeft ? rect.right - room.left : 0,
      right: atLeft ? 0 : room.right - rect.left,
      top: atTop ? rect.bottom - room.top : 0,
      bottom: atTop ? 0 : room.bottom - rect.top
    };
  }
  function axisOf(spot, [low, high], [start, end], [pastStart, pastEnd], step) {
    if (pastEnd) {
      const mirrored = axisOf(-spot, [-high, -low], [-end, -start], [pastEnd, 0], step);
      return { shift: -mirrored.shift, covered: mirrored.covered, clear: -mirrored.clear };
    }
    const middle = (start + end) / 2;
    const want = middle - spot;
    const shift = high - low <= end - start ? middle - (low + high) / 2 : Math.min(start - low, Math.max(end - high, want));
    const mapEdge = start + pastStart;
    const uncovered = middle < mapEdge ? mapEdge + CLEAR_PX * step - spot : want;
    return { shift, covered: pastStart > 0 && spot + shift < mapEdge - step, clear: Math.max(shift, Math.min(mapEdge - low, uncovered)) };
  }
  function panToCentre(geometry, room, pan, mx, my, past, edges) {
    const [sx, sy] = mapToScreen(geometry, mx, my);
    const [left, top] = boardToScreen(geometry, edges.x, edges.y);
    const [right, bottom] = boardToScreen(geometry, edges.x + edges.width, edges.y + edges.height);
    const [mapLeft, mapTop] = mapToScreen(geometry, 0, 0);
    const [nextX, nextY] = mapToScreen(geometry, 1, 1);
    const x = axisOf(sx, [left, right], [room.left, room.right], [past.left, past.right], nextX - mapLeft);
    const y = axisOf(sy, [top, bottom], [room.top, room.bottom], [past.top, past.bottom], nextY - mapTop);
    const move = x.covered && y.covered ? [x.clear, y.clear] : [x.shift, y.shift];
    return [pan[0] - move[0], pan[1] - move[1]];
  }

  // src/large-puzzle-tools/options.js
  var SPEED_FIXES = "speedFixes";
  var SPEED_FIXES_DEFAULT = true;
  var MINIMAP = "minimap";
  var MINIMAP_CORNER = "minimapCorner";
  var MINIMAP_SIZE = "minimapSize";
  var MINIMAP_SIZE_RANGE = { min: 120, max: 400, step: 10 };
  var MINIMAP_SIZES = Array.from({ length: (MINIMAP_SIZE_RANGE.max - MINIMAP_SIZE_RANGE.min) / MINIMAP_SIZE_RANGE.step + 1 }, (_, i) => MINIMAP_SIZE_RANGE.min + i * MINIMAP_SIZE_RANGE.step);
  var WHEEL_MOVES = "wheelMoves";
  var WHEEL_MOVES_DEFAULT = false;
  var MINIMAP_DEFAULT = true;
  var MINIMAP_CORNER_DEFAULT = "bottom-left";
  var MINIMAP_SIZE_DEFAULT = 200;
  var savedMinimapSize = oneOf(MINIMAP_SIZES);
  var savedMinimapCorner = oneOf(MINIMAP_CORNERS);
  var sizeText = (value) => `${value} px`;
  var OPTION_ROWS = [
    { name: SPEED_FIXES, key: "LargePuzzleTools_speedFixes", fallback: SPEED_FIXES_DEFAULT, read: savedBoolean },
    { name: WHEEL_MOVES, key: "LargePuzzleTools_wheelMoves", fallback: WHEEL_MOVES_DEFAULT, read: savedBoolean },
    { name: MINIMAP, key: "LargePuzzleTools_minimap", fallback: MINIMAP_DEFAULT, read: savedBoolean },
    { name: MINIMAP_CORNER, key: "LargePuzzleTools_minimapCorner", fallback: MINIMAP_CORNER_DEFAULT, read: savedMinimapCorner },
    { name: MINIMAP_SIZE, key: "LargePuzzleTools_minimapSize", fallback: MINIMAP_SIZE_DEFAULT, read: savedMinimapSize }
  ];
  var optionsTable = settingsOf(OPTION_ROWS);
  var DEFAULT_OPTIONS = optionsTable.defaults;
  var { read: readOptions, readers: READERS, copied: copiedSettings, pasted: pastedOptions } = optionsTable;

  // src/large-puzzle-tools/dialog.js
  var DIALOG_ID = `${CLASS_PREFIX}dialog`;
  var DIALOG_STYLE_ID = `${DIALOG_ID}-style`;
  var NOTE_ATTRIBUTE = "data-large-puzzle-note";
  var MINIMAP_ROWS = [MINIMAP_CORNER, MINIMAP_SIZE];
  var DIALOG_CSS = [`#${DIALOG_ID} p { margin: 6px 0; }`, hiddenRowRule(`#${DIALOG_ID}`, CLASS_PREFIX), ...rowRules(`#${DIALOG_ID}`, CLASS_PREFIX)].join("\n");
  var CORNER_LABELS = { "bottom-left": "Bottom left", "bottom-right": "Bottom right", "top-left": "Top left", "top-right": "Top right" };
  var SWITCHES = [SPEED_FIXES, WHEEL_MOVES, MINIMAP];
  var BODY = `<p ${NOTE_ATTRIBUTE}></p>` + switchRow(CLASS_PREFIX, { id: SPEED_FIXES, label: "Speed fixes", hint: "Very large puzzles open and check faster." }) + switchRow(CLASS_PREFIX, { id: WHEEL_MOVES, label: "Two-finger scroll moves the board", hint: "When zoomed in, a touchpad scroll or a mouse wheel moves the board, and a pinch or Ctrl+wheel zooms it." }) + switchRow(CLASS_PREFIX, { id: MINIMAP, label: "Minimap when zoomed in", hint: "Shows a small copy of the board. Press it to move there." }) + choiceRow(CLASS_PREFIX, MINIMAP_CORNER, "Corner", MINIMAP_CORNERS.map((corner) => [corner, CORNER_LABELS[corner]])) + rangeRow(CLASS_PREFIX, { name: MINIMAP_SIZE, label: "Minimap size", hint: "It shrinks to fit a small window.", range: MINIMAP_SIZE_RANGE });
  function createDialog({ guard, script, dialogs, entry, saved, store, setting, largePuzzleOn, options, applyOptions }) {
    return function openDialog() {
      const { draft, changed, snapshot, save, restore, copyPaste } = settingsDraft({ table: optionsTable, store, current: options, apply: applyOptions, show: (name) => showDraft(name), runInDialog: (read) => saved.runInDialog(read) });
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX,
        name: script.name,
        detailsPage: "large-puzzle-tools.html",
        version: script.version,
        off: guard.off,
        bodyId: DIALOG_ID,
        styleId: DIALOG_STYLE_ID,
        css: DIALOG_CSS,
        changed,
        snapshot,
        feature: entry,
        save,
        copyPaste,
        restore
      });
      if (!body) return;
      const field = (name) => (
        /** @type {HTMLInputElement} */
        body.querySelector(`[data-option="${name}"]`)
      );
      const showDraft = (name) => {
        if (SWITCHES.includes(name)) field(name).checked = draft[name];
        else field(name).value = String(draft[name]);
        if (name === MINIMAP) MINIMAP_ROWS.forEach((row) => field(row).closest(`.${CLASS_PREFIX}option`).classList.toggle(hiddenRowClass(CLASS_PREFIX), !draft[MINIMAP]));
        if (name === MINIMAP_SIZE) body.querySelector(`output[data-readout="${name}"]`).textContent = sizeText(draft[name]);
      };
      body.innerHTML = BODY;
      body.querySelector(`[${NOTE_ATTRIBUTE}]`).textContent = largePuzzleNote(setting.run(largePuzzleOn, () => false));
      OPTION_ROWS.forEach((row) => {
        showDraft(row.name);
        field(row.name).addEventListener(row.name === MINIMAP_SIZE ? "input" : "change", entry.bind((event) => {
          draft[row.name] = SWITCHES.includes(row.name) ? event.target.checked : row.name === MINIMAP_SIZE ? Number(event.target.value) : event.target.value;
          showDraft(row.name);
        }));
      });
    };
  }

  // src/large-puzzle-tools/fast-reopen.js
  var skipsCheck = ({ replayPlaying, cellRendering }) => replayPlaying === true && cellRendering === false;
  function skipReplayChecks(guarded, checker, app, isOn) {
    const skips = () => isOn() && skipsCheck({ replayPlaying: app.puzzle.replayPlaying, cellRendering: app.cellRendering });
    let skipped = false;
    guarded.wrap(checker, "checkConflicts", (stock) => {
      if (!skips()) return stock();
      skipped = true;
    });
    guarded.wrap(app.puzzle, "execUndo", (stock) => {
      const hidden = skips();
      const undone = stock();
      if (hidden) app.disableRendering();
      return undone;
    });
    app.puzzle.on("replaydone", guarded.bind(() => {
      if (!skipped) return;
      skipped = false;
      checker.checkConflicts();
    }));
  }

  // src/large-puzzle-tools/quick-checks.js
  var PER_ACTION = ["pencilmarks", "cellconflicts"];
  var isPerAction = (features) => Array.isArray(features) && features.length > 0 && features.every((feature) => PER_ACTION.includes(feature));
  var inPlayRange = ({ row, col }, minRC, maxRC) => row >= minRC[0] && row <= maxRC[0] && col >= minRC[1] && col <= maxRC[1];
  function createQuickChecks(source) {
    let held = null;
    const holds = (puzzle, current, mode, checker) => {
      if (held === null || held.puzzle !== puzzle || held.current !== current || held.mode !== mode) return false;
      if (checker.PuzzleInfo_currentPuzzle !== current || checker.PuzzleInfo_currentPuzzleInfo !== held.info) return false;
      const { cells } = puzzle;
      if (cells.length !== held.cells.length) return false;
      for (let i = 0; i < cells.length; i++) {
        if (cells[i] !== held.cells[i] || Boolean(cells[i].hideclue) !== held.fog[i]) return false;
      }
      return true;
    };
    const listsFor = (puzzle, current, mode, checker) => {
      if (holds(puzzle, current, mode, checker)) return (
        /** @type {any} */
        held.lists
      );
      const info = checker.getPuzzleInfo();
      if (mode === "simple") {
        info.cages = checker.GetCellGroups((current.cages || []).filter(({ type }) => ["region", "rowcol"].includes(type)));
        delete info.antiknight;
        delete info.antiking;
      }
      const seenCageCells = source.seenCageCells();
      const cells = puzzle.cells.slice();
      const lists = cells.map((cell) => seenCageCells(cell, info, true));
      held = { puzzle, current, mode, info, cells, fog: cells.map((cell) => Boolean(cell.hideclue)), lists };
      return lists;
    };
    const covers = (puzzle) => {
      const app = source.app();
      return puzzle !== void 0 && puzzle === app.puzzle && Boolean(puzzle.currentPuzzle) && Array.isArray(puzzle.cells);
    };
    return {
      /**
       * `Checker.check(puzzle, features)` for the checks made after an action.
       * @param {any} puzzle
       * @param {unknown} features
       * @returns {any[] | undefined}
       */
      check(puzzle, features) {
        if (!isPerAction(features) || !covers(puzzle)) return void 0;
        const checker = source.checker();
        const wanted = (
          /** @type {string[]} */
          features
        );
        const lists = listsFor(puzzle, puzzle.currentPuzzle, source.setting(), checker);
        const [minRC, maxRC] = puzzle.getMinMaxRC();
        const marks = wanted.includes("pencilmarks");
        const values = wanted.includes("cellconflicts");
        const errors = [];
        const { cells } = puzzle;
        for (let i = 0, len = cells.length; i < len; i++) {
          const cell = cells[i];
          if (!inPlayRange(cell, minRC, maxRC)) continue;
          if (marks) checker.checkPencilmarks(errors, cell, lists[i]);
          if (values) checker.checkCellConflicts(errors, cell, lists[i]);
        }
        return errors;
      },
      /**
       * `puzzle.isCompleted()` for a puzzle with a solution: the digits against the solution, for the cells SudokuPad's check goes over, with its test of one cell.
       * @param {any} puzzle
       * @returns {boolean | undefined}
       */
      completed(puzzle) {
        if (!covers(puzzle) || !puzzle.hasSolution()) return void 0;
        const { solution } = puzzle.currentPuzzle;
        if (!solution) return true;
        const [minRC, maxRC] = puzzle.getMinMaxRC();
        const { cells } = puzzle;
        for (let i = 0, len = cells.length; i < len; i++) {
          const cell = cells[i];
          if (!inPlayRange(cell, minRC, maxRC)) continue;
          const expected = solution[i];
          if (expected !== "?" && (cell.getVal() || ".") !== expected) return false;
        }
        return true;
      }
    };
  }
  function wrapChecks(guarded, checker, puzzle, quick, isOn) {
    guarded.wrap(checker, "check", (stock, ...args) => {
      const quickErrors = isOn() ? quick.check(args[0], args[1]) : void 0;
      return quickErrors === void 0 ? stock(...args) : quickErrors;
    });
    guarded.wrap(puzzle, "isCompleted", (stock) => {
      const answer = isOn() ? quick.completed(puzzle) : void 0;
      return answer === void 0 ? stock() : answer;
    });
  }

  // src/large-puzzle-tools/quick-text.js
  var usesMeasurement = (options) => Boolean(options?.maxWidth || options?.backgroundColor);
  var emptyBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
  function skipMeasurements(guarded, renderer, isOn) {
    let skipping = false;
    let text = null;
    guarded.wrap(renderer, "renderPart", (stock, options, ...rest) => {
      const part = stock(options, ...rest);
      if (skipping && options.type === "text") {
        part.getBBox = emptyBox;
        text = part;
      }
      return part;
    });
    guarded.wrap(renderer, "renderText", (stock, options, ...rest) => {
      if (!isOn() || usesMeasurement(options)) return stock(options, ...rest);
      skipping = true;
      try {
        return stock(options, ...rest);
      } finally {
        skipping = false;
        if (text) delete text.getBBox;
        text = null;
      }
    });
  }

  // src/large-puzzle-tools/quick-drag.js
  var PRESS_MEMBERS = ["specialInputPos", "longInputTimoutId", "waitingForDoubleInput"];
  function endPressOnPan(guarded, feature, app, isOn) {
    guarded.wrap(feature, "handleMousemove", (stock, ...args) => {
      const panned = feature.hasPanned;
      stock(...args);
      if (typeof feature.hasPanned !== "boolean") throw new Error("the Large Puzzle feature has no hasPanned");
      if (panned || !feature.hasPanned || !isOn()) return;
      const missing = PRESS_MEMBERS.filter((member) => app[member] === void 0);
      if (missing.length === PRESS_MEMBERS.length) return;
      if (missing.length > 0) throw new Error(`the app has no ${missing.join(" or ")} after a press`);
      clearTimeout(app.longInputTimoutId);
      app.waitingForDoubleInput = false;
    });
  }

  // lib/box-around.js
  function boxAround(boxes) {
    const x = Math.min(...boxes.map((box) => box.x));
    const y = Math.min(...boxes.map((box) => box.y));
    return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y };
  }

  // lib/grid-labels-marks.js
  var GRID_LABELS_GROUP_ID = "adjustable-grid-labels";
  var GRID_LABELS_NUMBERS_ID = `${GRID_LABELS_GROUP_ID}-numbers`;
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
  function trackDrag(win, { move, end }) {
    const finish = (released, event) => {
      stop();
      win.removeEventListener("keydown", escape, CAPTURE);
      win.removeEventListener("blur", lost);
      end(released, event);
    };
    const escape = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      finish(false);
    };
    const lost = () => finish(false);
    const stop = trackPointer(win, {
      move: (event) => event.buttons & PRIMARY_HELD ? move(event) : finish(false),
      end: (event) => finish(event.type === "pointerup", event)
    });
    win.addEventListener("keydown", escape, CAPTURE);
    win.addEventListener("blur", lost);
  }

  // lib/ui-tweaks-halo.js
  var UI_TWEAKS_STYLE_ID = "ui-tweaks-style";
  var UI_TWEAKS_HALO_STYLE_ID = "ui-tweaks-halo-style";
  var UI_TWEAKS_STYLE_IDS = [UI_TWEAKS_STYLE_ID, UI_TWEAKS_HALO_STYLE_ID];
  var HALO_LAYER_ID = "ui-tweaks-halo-layer";
  var MARK_GROUPS = ["cell-pencilmarks", "cell-candidates"];
  var HALO_GROUP_ORDER = [...MARK_GROUPS].reverse();

  // lib/pen-claims.js
  var PEN_CLAIMS = {
    // SudokuPad's own lines, edge X marks and cell circle and cross.
    sudokuPad: { values: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "a", "b", "c", "d", "e", "f", "g"] },
    // Pen Tool Extras: the marks it adds on a cell's right, bottom, left and top edge, on a grid corner (lib/pen-marks.js says what each position means) and in a cell's middle.
    edgeRight: { values: ["h", "i", "j"] },
    edgeBottom: { values: ["k", "l", "m"] },
    edgeLeft: { values: ["n", "o", "p"] },
    edgeTop: { values: ["q", "r", "s"] },
    cornerTopLeft: { values: ["t", "w"] },
    cornerBottomRight: { values: ["u", "x"] },
    cornerFar: { values: ["v", "y"] },
    cellDot: { values: ["z"] },
    // Text Anywhere's undo mark (`UNDO_MARK` in lib/note-record.js), always on r1c1. SudokuPad stores it and draws nothing.
    textAnywhereUndoMark: { values: ["\xDF"], row: 0, col: 0 }
  };

  // lib/pen-marks.js
  var PEN_HINT_LAYER_ID = "pen-tool-extras-hint";
  var PEN_EDGE_MARKS = {
    3: { midpoint: [0.5, 1], added: PEN_CLAIMS.edgeRight.values },
    4: { midpoint: [1, 0.5], added: PEN_CLAIMS.edgeBottom.values },
    b: { midpoint: [0.5, 0], added: PEN_CLAIMS.edgeLeft.values },
    c: { midpoint: [0, 0.5], added: PEN_CLAIMS.edgeTop.values }
  };
  var PEN_CORNER_VALUES = { tl: PEN_CLAIMS.cornerTopLeft.values, br: PEN_CLAIMS.cornerBottomRight.values, far: PEN_CLAIMS.cornerFar.values };

  // src/large-puzzle-tools/minimap-frame.js
  var CELL_LINES = ".cell-grid";
  var PLAY_LAYERS = ["cell-colors", ...SOLVER_LAYER_IDS, PEN_HINT_LAYER_ID].map((id) => `#${id}`).join(", ");
  var PLAY_PROPS = ["normal", "centre", "corner", "colour"];
  var SCANLESS_LAYERS = `${PLAY_LAYERS}, #cell-givens, #fog-fogcover`;
  var NO_MARGINS = [0, 0, 0, 0];
  var gridOfPuzzle = () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols, cell: SvgRenderer.CellSize });
  var boardSvg = () => Framework.app.svgRenderer.getElem();
  var areaOfCell = ({ row, col }) => ({ left: col, top: row, right: col + 1, bottom: row + 1 });
  var areaOfElement = (element) => cellsOf(
    /** @type {SVGGraphicsElement} */
    element.getBBox(),
    SvgRenderer.CellSize
  );
  var regionAreas = () => (Framework.app.puzzle.currentPuzzle?.cages ?? []).flatMap((cage) => cage.type === "region" ? cage.parsedCells ?? [] : []).map(areaOfCell);
  function areasOfPlay(cell) {
    const lines = Object.entries(cell.childElems).filter(([name]) => name.startsWith("cell-pen ")).map(([, element]) => element).filter((element) => {
      const { width, height } = element.getBBox();
      return width || height;
    });
    return lines.length || PLAY_PROPS.some((prop) => cell.hasProp(prop)) ? [areaOfCell(cell), ...lines.map(areaOfElement)] : [];
  }
  var litCells = () => {
    const { cells } = Framework.app.puzzle;
    return cells[0]?.hideclue === void 0 ? "" : cells.flatMap((cell, i) => cell.hideclue ? [] : [i]).join(",");
  };
  function kept() {
    let last = null;
    return async (from, find) => {
      if (!last || last.from.some((value, i) => value !== from[i])) last = { from, value: await find() };
      return last.value;
    };
  }
  function createMapFrame() {
    let frame = null;
    let changes = 0;
    const past = kept();
    const drawn = kept();
    const current = () => frame ?? gridFrame(gridOfPuzzle());
    function drawingsChanged(records) {
      if (!records || records.some(({ target }) => target.isConnected && !(target.closest ? target : target.parentElement)?.closest?.(SCANLESS_LAYERS))) changes++;
    }
    function framePastGrid(text, reach) {
      const grid = gridOfPuzzle();
      return scanBoard(text, { ...grid, cellPx: SCAN_CELL_PX, margins: scanMargins(reach) }, ({ bounds, view, scale }) => snapToGrid(frameOfPixels(bounds, view, scale), grid));
    }
    async function findDrawn(text, reach) {
      const grid = gridOfPuzzle();
      const covered = filledCells(grid, regionAreas());
      const regions = covered ? [covered] : [];
      if (covered && !covered.left && !covered.top && covered.right === grid.cols && covered.bottom === grid.rows) return { areas: regions, rim: [] };
      const margins = reach ? scanMargins(reach) : NO_MARGINS;
      const seen = await scanBoard(
        text,
        { ...grid, cellPx: SCAN_CELL_PX, margins, omit: `${CELL_LINES}, ${PLAY_LAYERS}`, atLeastGrid: false },
        ({ bounds, view, scale }) => Number.isFinite(bounds[0]) ? [cellsOf(frameOfPixels(bounds, view, scale), grid.cell)] : []
      );
      const pictures = [...boardSvg().querySelectorAll("image")].filter((image) => !image.closest("defs"));
      const areas = [...regions, ...seen, ...pictures.map(areaOfElement)];
      const inner = filledCells(grid, areas);
      const rim = Framework.app.puzzle.cells.filter(({ row, col }) => !inner || row <= inner.top || row >= inner.bottom - 1 || col <= inner.left || col >= inner.right - 1);
      return { areas, rim };
    }
    async function find(text) {
      const grid = gridOfPuzzle();
      const [changesNow, lit] = [changes, litCells()];
      const { x, y, width, height } = boardSvg().getBBox();
      const reach = reachPastGrid({ x, y, width, height }, grid);
      const outer = reach ? await past([...[x, y, x + width, y + height].map(Math.round), lit], () => framePastGrid(text, reach)) : gridFrame(grid);
      const { areas, rim } = await drawn([changesNow, lit], () => findDrawn(text, reach));
      frame = croppedFrame(outer, grid, filledCells(grid, [...areas, ...rim.flatMap(areasOfPlay)]));
      return frame;
    }
    return { current, find, drawingsChanged };
  }

  // src/large-puzzle-tools/minimap.js
  var MINIMAP_ID = `${CLASS_PREFIX}minimap`;
  var MINIMAP_STYLE_ID = `${MINIMAP_ID}-style`;
  var REDRAW_WAIT_MS = 500;
  var SVG_REQUEST_PX = 96;
  var MAP_Z_INDEX = 20;
  var KEPT_EVENTS = ["pointermove", "pointerup", "mousedown", "touchstart", "touchend", "click", "dblclick", "contextmenu", "wheel"];
  var CSS = `
#${MINIMAP_ID} { position: fixed; z-index: ${MAP_Z_INDEX}; box-sizing: content-box; background: #fff; border: ${BORDER_PX}px solid #555; box-shadow: 0 1px 6px rgba(0, 0, 0, 0.35); cursor: crosshair; touch-action: none; user-select: none; overflow: hidden; }
#${MINIMAP_ID}[hidden] { display: none; }
#${MINIMAP_ID} canvas { display: block; }
#${MINIMAP_ID} .${CLASS_PREFIX}minimap-box { position: absolute; box-sizing: border-box; border: 2px solid #d02020; background: rgba(208, 32, 32, 0.12); pointer-events: none; }`;
  var windowArea = () => ({ left: 0, top: Math.max(0, document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0), right: window.innerWidth, bottom: window.innerHeight });
  var styleKey = () => `${UI_TWEAKS_STYLE_IDS.map((id) => document.getElementById(id)?.textContent ?? "").join("|")}|${document.getElementById(HALO_LAYER_ID) ? "halo" : ""}`;
  var boardView = () => {
    const view = boardSvg().viewBox.baseVal;
    return { svgRect: rectOf(boardSvg()), viewBox: { x: view.x, y: view.y, width: view.width, height: view.height } };
  };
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
    const mapFrame = createMapFrame();
    let size = { width: 1, height: 1 };
    let drawnSize = "";
    let timer = null;
    let running = false;
    let again = false;
    let atOnce = false;
    let pictured = false;
    let looked = false;
    let stale = true;
    let held = null;
    let warned = false;
    let watched = null;
    let pictureStyle = "";
    const wanted = () => options().minimap && Framework.getSetting(LARGE_PUZZLE) && largePuzzle().zoomLevel > 1;
    async function drawPicture() {
      if (!fogReady()) return false;
      pictureStyle = styleKey();
      const text = await PuzzleTools.puzzleToSvg({ width: SVG_REQUEST_PX, height: SVG_REQUEST_PX, background: "#fff", showselection: false });
      if (!fogReady()) return false;
      const frame = await mapFrame.find(text);
      placeMap();
      const omit = cellLinesShow(frame, size, SvgRenderer.CellSize) ? void 0 : CELL_LINES;
      await withBoardImage(text, { viewBox: [frame.x, frame.y, frame.width, frame.height], width: size.width, height: size.height, omit }, (image) => {
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.fillStyle = "#fff";
        context.fillRect(0, 0, size.width, size.height);
        context.drawImage(image, 0, 0, size.width, size.height);
      });
      return true;
    }
    function placeMap() {
      const area = windowArea();
      const gap = 2 * (EDGE_PX + BORDER_PX);
      size = mapSize(mapFrame.current(), options().minimapSize, { width: area.right - area.left - gap, height: area.bottom - area.top - gap });
      const sizeKey = `${size.width}x${size.height}`;
      Object.assign(root.style, { left: "", right: "", top: "", bottom: "", width: `${size.width}px`, height: `${size.height}px` }, cornerStyle(options().minimapCorner, area.top));
      if (sizeKey === drawnSize) return false;
      drawnSize = sizeKey;
      canvas.width = size.width;
      canvas.height = size.height;
      return true;
    }
    async function redraw() {
      timer = null;
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        if (!shown) return;
        atOnce = false;
        stale = false;
        let drawn = false;
        try {
          drawn = await drawPicture();
        } catch (error) {
          if (!warned) console.warn(`${feature.label}: the picture could not be drawn, so the map shows the board's outline:`, error);
          warned = true;
        }
        looked = true;
        if (!drawn) stale = true;
        canvas.style.display = drawn ? "block" : "none";
        if (drawn && shown) pictured = true;
        moveBox();
      } finally {
        running = false;
        if (again && timer === null) {
          atOnce = true;
          schedule();
        }
        again = false;
      }
    }
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(feature.bind(redraw), atOnce ? 0 : REDRAW_WAIT_MS);
    }
    function moveBox() {
      if (placeMap() && pictured) {
        atOnce = true;
        schedule();
      }
      const geometry = { ...boardView(), frame: mapFrame.current(), size };
      held = { geometry, pan: [...largePuzzle().panPos] };
      const place = boxOf(geometry, viewRoom());
      box.hidden = !place.width;
      Object.assign(box.style, { left: `${place.left}px`, top: `${place.top}px`, width: `${place.width}px`, height: `${place.height}px` });
    }
    const isSelectionMark = (node) => GRID_LABELS_SELECTION_CLASSES.some((name) => node.classList?.contains(name));
    const selectionMarksOnly = (record) => record.type === "childList" && [GRID_LABELS_GROUP_ID, GRID_LABELS_NUMBERS_ID].includes(record.target.id) && [...record.addedNodes, ...record.removedNodes].every(isSelectionMark);
    const inHaloLayer = (record) => record.target.closest?.(`#${HALO_LAYER_ID}`);
    const tilingOnly = (record) => record.type === "attributes" && record.attributeName === TILED_ATTR;
    const matters = (record) => record.target !== boardSvg() && !tilingOnly(record) && !record.target.closest?.("defs, #cell-highlights") && !selectionMarksOnly(record) && !inHaloLayer(record);
    const styleChanged = () => styleKey() !== pictureStyle;
    const markStale = () => {
      stale = true;
      if (shown) schedule();
    };
    const watcher = new window.MutationObserver(feature.bind((records) => {
      if (!shown && stale) return;
      const changes = records.filter(matters);
      mapFrame.drawingsChanged(changes);
      if (changes.length || styleChanged()) markStale();
    }));
    const headWatcher = new window.MutationObserver(feature.bind(() => {
      if (styleChanged()) markStale();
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
            clearTimeout(timer);
            root.hidden = true;
          }
          return;
        }
        if (!root) build();
        if (!shown) {
          shown = true;
          root.hidden = false;
          const board = boardSvg();
          if (watched !== board) {
            watcher.disconnect();
            watched = board;
            watcher.observe(board, { subtree: true, attributes: true, childList: true, characterData: true });
            stale = true;
          }
          if (!pictured || stale || styleChanged()) {
            mapFrame.drawingsChanged();
            schedule();
          }
        } else if (!pictured && !running) {
          schedule();
        }
        moveBox();
      });
    }
    function boardEdges() {
      const parts = looked ? [GRID_LABELS_GROUP_ID, GRID_LABELS_NUMBERS_ID].map((id) => (
        /** @type {SVGGraphicsElement | null} */
        /** @type {unknown} */
        document.getElementById(id)
      )) : [boardSvg()];
      return boxAround([gridFrame(gridOfPuzzle()), mapFrame.current(), ...parts.map((part) => part?.getBBox()).filter((bounds) => bounds?.width)]);
    }
    function viewRoom() {
      const controls = document.querySelector(CONTROLS_SELECTOR);
      return roomOf(windowArea(), controls ? rectOf(controls) : null);
    }
    function panBy(dx, dy) {
      const lp = largePuzzle();
      lp.rawUpdateTransform();
      const { svgRect, viewBox } = boardView();
      const geometry = { svgRect, viewBox, frame: viewBox, size: { width: svgRect.right - svgRect.left, height: svgRect.bottom - svgRect.top } };
      const room = viewRoom();
      const spot = [(room.left + room.right) / 2 + dx - svgRect.left, (room.top + room.bottom) / 2 + dy - svgRect.top];
      lp.panPos = panToCentre(geometry, room, [...lp.panPos], spot[0], spot[1], { left: 0, right: 0, top: 0, bottom: 0 }, boardEdges());
      lp.updateTransform();
    }
    function press(event) {
      if (event.button !== PRIMARY_BUTTON) return;
      largePuzzle().rawUpdateTransform();
      moveBox();
      const edges = boardEdges();
      const centre = (at) => {
        const inner = root.getBoundingClientRect();
        const lp = largePuzzle();
        const room = viewRoom();
        lp.panPos = panToCentre(held.geometry, room, held.pan, at.clientX - inner.left - root.clientLeft, at.clientY - inner.top - root.clientTop, coveredBy(room, rectOf(root)), edges);
        lp.updateTransform();
      };
      centre(event);
      trackDrag(window, {
        move: feature.bind((at) => {
          at.stopPropagation();
          centre(at);
        }),
        end: feature.bind((_released, at) => at?.stopPropagation())
      });
    }
    function watchColumn() {
      const column = document.querySelector(CONTROLS_SELECTOR);
      if (!column) return;
      const follow = feature.bind(() => {
        if (shown) moveBox();
      });
      new window.MutationObserver(follow).observe(column, { attributes: true, attributeFilter: ["style"] });
      new window.ResizeObserver(follow).observe(column);
    }
    let started = false;
    function start() {
      if (started) return;
      started = true;
      new window.MutationObserver(feature.bind(refresh)).observe(document.querySelector(BOARD_SELECTOR), { attributes: true, attributeFilter: ["style"] });
      headWatcher.observe(document.head, { childList: true, subtree: true, characterData: true });
      watchColumn();
      window.addEventListener("resize", feature.bind(refresh));
      window.addEventListener("scroll", feature.bind(refresh));
      refresh();
    }
    function remove() {
      watcher.disconnect();
      watched = null;
      headWatcher.disconnect();
      clearTimeout(timer);
      root?.remove();
    }
    return { start, optionsChanged: refresh, remove, panBy };
  }

  // lib/board-wheel.js
  var BOARD_WHEEL_ATTRIBUTE = "data-sudokupad-scripts-board-wheel";
  function scrollsUnder(target, boundary) {
    for (let element = target; element && element !== boundary; element = element.parentElement) {
      const { overflowY } = window.getComputedStyle(element);
      if ((overflowY === "auto" || overflowY === "scroll") && element.scrollHeight > element.clientHeight) return true;
    }
    return false;
  }
  function wheelClaimed(event, largePuzzle, doc = document) {
    if (!doc.documentElement.hasAttribute(BOARD_WHEEL_ATTRIBUTE) || !largePuzzle?.featureEnabled || event.altKey || event.metaKey) return false;
    const target = (
      /** @type {Element} */
      event.target
    );
    const board = target.closest?.(BOARD_SELECTOR);
    if (!board || scrollsUnder(target, board)) return false;
    return Boolean(event.shiftKey || event.ctrlKey || (largePuzzle.zoomLevel ?? 1) > 1);
  }

  // src/large-puzzle-tools/board-wheel.js
  var LINE_PX = 16;
  var ZOOM_PER_PX = 35e-4;
  var wheelPixels = (delta, mode, page) => mode === 1 ? delta * LINE_PX : mode === 2 ? delta * page : delta;
  var zoomFactor = (deltaPx) => Math.exp(-deltaPx * ZOOM_PER_PX);
  var zoomSteps = (factor, zoomStep) => (factor - 1) / zoomStep;
  function createBoardWheel(guard, { options, panBy }) {
    const { boardWheel: feature } = guard.features;
    const largePuzzle = () => Framework.features[LARGE_PUZZLE];
    const sign = () => {
      if (options()[WHEEL_MOVES]) document.documentElement.setAttribute(BOARD_WHEEL_ATTRIBUTE, "");
      else document.documentElement.removeAttribute(BOARD_WHEEL_ATTRIBUTE);
    };
    const onWheel = (event) => {
      if (!options()[WHEEL_MOVES] || !event.isTrusted || !wheelClaimed(event, largePuzzle())) return;
      event.preventDefault();
      event.stopPropagation();
      const page = window.innerHeight;
      if (event.shiftKey || event.ctrlKey) {
        const delta = wheelPixels(event.deltaY || event.deltaX, event.deltaMode, page);
        const lp = largePuzzle();
        if (!Number.isFinite(lp.zoomStep)) throw new Error("SudokuPad's Large Puzzle feature has no zoom step");
        lp.handleZoomInOut(zoomSteps(zoomFactor(delta), lp.zoomStep), [event.clientX, event.clientY]);
      } else {
        panBy(wheelPixels(event.deltaX, event.deltaMode, page), wheelPixels(event.deltaY, event.deltaMode, page));
      }
    };
    let started = false;
    function start() {
      sign();
      if (started) return;
      started = true;
      window.addEventListener("wheel", feature.bind(onWheel), { capture: true, passive: false });
    }
    const remove = () => document.documentElement.removeAttribute(BOARD_WHEEL_ATTRIBUTE);
    return { start, optionsChanged: sign, remove };
  }

  // lib/element.js
  var SVG_NAMESPACE = "http://www.w3.org/2000/svg";

  // lib/one-layer.js
  function keepInOneLayer(group, { x, y, width, height }, reach = 0) {
    let rect = group.firstElementChild;
    if (rect?.tagName !== "rect") {
      rect = document.createElementNS(SVG_NAMESPACE, "rect");
      rect.setAttribute("fill", "transparent");
      rect.setAttribute("stroke", "transparent");
      rect.setAttribute("stroke-width", String(2 * reach));
      group.prepend(rect);
    }
    for (const [name, value] of Object.entries({ x, y, width, height })) if (rect.getAttribute(name) !== String(value)) rect.setAttribute(name, String(value));
  }

  // lib/page-style-watch.js
  function watchPageStyles(onChange, { attributes = false } = {}) {
    const root = document.documentElement;
    const mutations = new window.MutationObserver((records) => {
      for (const { addedNodes } of records) for (const node of addedNodes) if (node.nodeName === "STYLE" && node.parentNode === root) mutations.observe(node, { childList: true });
      onChange();
    });
    mutations.observe(document.head, { childList: true, subtree: true, characterData: true });
    mutations.observe(root, { childList: true, attributes });
    for (const node of root.children) if (node.nodeName === "STYLE") mutations.observe(node, { childList: true });
  }

  // src/large-puzzle-tools/mark-tiles.js
  var SVG_NS = "http://www.w3.org/2000/svg";
  var TILE_CELLS = 14;
  var STYLE_ID = `${TILES_ID}-style`;
  var MARK_CLASS = `${CLASS_PREFIX}mark`;
  var HALO_CLASS = `${CLASS_PREFIX}mark-halo`;
  var HALO_PAINT = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-linejoin", "stroke-linecap", "paint-order", "text-shadow"];
  var COPIED_STYLES = [
    "display",
    "visibility",
    "opacity",
    "transform",
    "transform-origin",
    "transform-box",
    "fill",
    "fill-opacity",
    "stroke",
    "stroke-width",
    "stroke-opacity",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-miterlimit",
    "paint-order",
    "text-shadow",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "font-variant",
    "font-stretch",
    "letter-spacing",
    "word-spacing",
    "text-transform",
    "text-anchor",
    "text-rendering",
    "white-space",
    "dominant-baseline",
    "alignment-baseline",
    "baseline-shift"
  ];
  var TILES_CSS = `#board #svgrenderer [${TILED_ATTR}] { display: none !important; }
#${TILES_ID} { position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: visible; pointer-events: none; user-select: none; }
#${TILES_ID} svg { position: absolute; overflow: visible; pointer-events: none; }`;
  var needsTiles = ({ rows, cols }) => rows > TILE_CELLS || cols > TILE_CELLS;
  var tileOf = (x, y, cell) => ({ row: Math.floor(y / cell / TILE_CELLS), col: Math.floor(x / cell / TILE_CELLS) });
  var tileKey = ({ row, col }) => `${row},${col}`;
  var tileRect = ({ row, col }, cell, { rows, cols }) => ({
    x: col * TILE_CELLS * cell,
    y: row * TILE_CELLS * cell,
    width: Math.min(TILE_CELLS, cols - col * TILE_CELLS) * cell,
    height: Math.min(TILE_CELLS, rows - row * TILE_CELLS) * cell
  });
  var kindOf = (element) => {
    const own = `${element.tagName}|${element.getAttribute("class") ?? ""}|${element.getAttribute("data-count") ?? ""}|${element.getAttribute("data-val") ?? ""}`;
    const mark = element.parentElement;
    return mark?.tagName === "text" ? `${own}|${mark.getAttribute("data-count") ?? ""}` : own;
  };
  var signatureOf = (mark) => `${mark.getAttribute("x")}|${mark.getAttribute("y")}|${mark.getAttribute("class")}|${mark.getAttribute("style")}|${mark.getAttribute("data-count")}|${mark.getAttribute("data-val")}|${mark.innerHTML}`;
  var styleText = (element) => {
    const computed = window.getComputedStyle(element);
    return COPIED_STYLES.map((name) => `${name}:${computed.getPropertyValue(name)}`).join(";");
  };
  function createMarkTiles(guard, source) {
    const { markTiles: feature } = guard.features;
    let active = false;
    let layer = null;
    let groups = [];
    let copies = /* @__PURE__ */ new Map();
    let tiles = /* @__PURE__ */ new Map();
    let styles = /* @__PURE__ */ new Map();
    let samples = /* @__PURE__ */ new Map();
    let origin = { left: 0, top: 0, unit: 1 };
    let haloLook = null;
    let haloKey = "";
    let watchers = [];
    let timer = 0;
    const groupsOf = () => MARK_GROUPS.map((id) => source.board().querySelector(`#${id}`));
    const isMark = (node) => node.nodeType === 1 && groups.includes(node.parentNode);
    const markOf = (node) => {
      let at = node;
      while (at && !isMark(at)) at = at.parentNode;
      return at;
    };
    const wanted = () => Boolean(source.isOn()) && needsTiles(source.grid());
    function readStyle(element) {
      const off = element.closest(`[${TILED_ATTR}]`);
      off?.removeAttribute(TILED_ATTR);
      const read = styleText(element);
      off?.setAttribute(TILED_ATTR, "");
      return read;
    }
    function styleOf(element) {
      const key = kindOf(element);
      const known = styles.get(key);
      if (known !== void 0) return known;
      const read = readStyle(element);
      styles.set(key, read);
      samples.set(key, element);
      return read;
    }
    function copyOf(mark) {
      const copy = (
        /** @type {Element} */
        mark.cloneNode(true)
      );
      const from = [mark, ...mark.querySelectorAll("*")];
      const to = [copy, ...copy.querySelectorAll("*")];
      to.forEach((part, i) => {
        for (const { name } of [...part.attributes]) if (name === "class" || name.startsWith("data-") || name === "style") part.removeAttribute(name);
        part.setAttribute("style", styleOf(from[i]));
      });
      copy.setAttribute("class", MARK_CLASS);
      return copy;
    }
    function readHalo() {
      const haloLayer = source.halo();
      if (!haloLayer) return null;
      const looks = {};
      let layerOpacity = 1;
      for (const id of MARK_GROUPS) {
        const group = haloLayer.querySelector(`.${id}`);
        if (!group) continue;
        const probe = group.appendChild(document.createElementNS(SVG_NS, "text"));
        const computed = window.getComputedStyle(probe);
        const paint = HALO_PAINT.map((name) => `${name}:${computed.getPropertyValue(name)}`).join(";");
        probe.remove();
        layerOpacity = 1;
        for (let at = group.parentElement; at; at = at.parentElement) {
          layerOpacity *= Number(window.getComputedStyle(at).opacity);
          if (at === haloLayer) break;
        }
        looks[id] = { paint, opacity: Number(window.getComputedStyle(group).opacity) };
      }
      return { opacity: layerOpacity, groups: looks };
    }
    function restyleHalo() {
      const look = readHalo();
      const key = JSON.stringify(look);
      if (key === haloKey) return false;
      haloKey = key;
      haloLook = look;
      for (const tile of tiles.values()) setHaloOpacity(tile);
      return true;
    }
    function setHaloOpacity(tile) {
      tile.querySelector("[data-halo-layer]").style.opacity = String(haloLook?.opacity ?? 1);
      for (const id of MARK_GROUPS) tile.querySelector(`[data-halo="${id}"]`).style.opacity = String(haloLook?.groups[id]?.opacity ?? 1);
    }
    function placeLayer() {
      const svg = source.board();
      const box = svg.getBoundingClientRect();
      const base = (
        /** @type {HTMLElement} */
        layer.getBoundingClientRect()
      );
      const view = svg.viewBox.baseVal;
      const width = Number.parseFloat(window.getComputedStyle(svg).width);
      if (!(width > 0) || !(view.width > 0)) return;
      const unit = width / view.width;
      const scale = box.width / width;
      origin = { left: (box.left - base.left) / scale - view.x * unit, top: (box.top - base.top) / scale - view.y * unit, unit };
      for (const [key, tile] of tiles) placeTile(key, tile);
    }
    function placeTile(key, tile) {
      const [row, col] = key.split(",").map(Number);
      const grid = source.grid();
      if (row * TILE_CELLS >= grid.rows || col * TILE_CELLS >= grid.cols) {
        tile.remove();
        tiles.delete(key);
        return;
      }
      const { x, y, width, height } = tileRect({ row, col }, source.cell(), grid);
      const viewBox = `${x} ${y} ${width} ${height}`;
      if (tile.getAttribute("viewBox") !== viewBox) tile.setAttribute("viewBox", viewBox);
      keepInOneLayer(
        /** @type {Element} */
        tile.querySelector("[data-halo-layer]"),
        { x, y, width, height }
      );
      Object.assign(tile.style, { left: `${origin.left + x * origin.unit}px`, top: `${origin.top + y * origin.unit}px`, width: `${width * origin.unit}px`, height: `${height * origin.unit}px` });
    }
    function tileFor(key) {
      let tile = tiles.get(key);
      if (tile) return tile;
      tile = /** @type {SVGSVGElement} */
      document.createElementNS(SVG_NS, "svg");
      tile.setAttribute("class", `${CLASS_PREFIX}tile`);
      const halo = tile.appendChild(document.createElementNS(SVG_NS, "g"));
      halo.setAttribute("data-halo-layer", "");
      halo.setAttribute("aria-hidden", "true");
      for (
        const [parent, attribute, ids] of
        /** @type {[Element, string, string[]][]} */
        [[halo, "data-halo", HALO_GROUP_ORDER], [tile, "data-group", MARK_GROUPS]]
      ) {
        for (const id of ids) {
          const group = parent.appendChild(document.createElementNS(SVG_NS, "g"));
          group.setAttribute(attribute, id);
        }
      }
      setHaloOpacity(tile);
      tiles.set(key, tile);
      placeTile(key, tile);
      layer.append(tile);
      return tile;
    }
    const groupIn = (tile, mark) => (
      /** @type {Element} */
      tile.querySelector(`[data-group="${/** @type {Element} */
      mark.parentNode.id}"]`)
    );
    const haloGroupIn = (tile, mark) => (
      /** @type {Element} */
      tile.querySelector(`[data-halo="${/** @type {Element} */
      mark.parentNode.id}"]`)
    );
    function haloOf(mark, copy) {
      const paint = haloLook?.groups[
        /** @type {Element} */
        mark.parentNode.id
      ]?.paint;
      if (paint === void 0) return null;
      const halo = (
        /** @type {Element} */
        copy.cloneNode(true)
      );
      for (const part of [halo, ...halo.querySelectorAll("*")]) part.setAttribute("style", `${part.getAttribute("style")};${paint}`);
      halo.setAttribute("class", HALO_CLASS);
      return halo;
    }
    function copyMarks(marks) {
      const placed = marks.filter((mark) => Number.isFinite(parseFloat(mark.getAttribute("x"))) && Number.isFinite(parseFloat(mark.getAttribute("y"))));
      const made = placed.map((mark) => {
        const at = tileOf(parseFloat(mark.getAttribute("x")), parseFloat(mark.getAttribute("y")), source.cell());
        const copy = copyOf(mark);
        return { mark, key: tileKey(at), copy, halo: haloOf(mark, copy), signature: signatureOf(mark) };
      });
      for (const { mark, key, copy, halo, signature } of made) {
        const held = copies.get(mark);
        const tile = tileFor(key);
        if (held && held.tile === key) {
          held.copy.replaceWith(copy);
          if (held.halo && halo) held.halo.replaceWith(halo);
          else {
            held.halo?.remove();
            if (halo) haloGroupIn(tile, mark).append(halo);
          }
        } else {
          held?.copy.remove();
          held?.halo?.remove();
          groupIn(tile, mark).append(copy);
          if (halo) haloGroupIn(tile, mark).append(halo);
        }
        copies.set(mark, { copy, halo, tile: key, signature });
        mark.setAttribute(TILED_ATTR, "");
      }
    }
    function dropMark(mark) {
      copies.get(mark)?.copy.remove();
      copies.get(mark)?.halo?.remove();
      copies.delete(mark);
    }
    function changed(records) {
      const dirty = /* @__PURE__ */ new Set();
      for (const record of records) {
        if (record.type === "attributes") {
          if (record.attributeName === TILED_ATTR) continue;
          const mark = markOf(record.target);
          if (mark) dirty.add(mark);
        } else if (record.type === "characterData") {
          const mark = markOf(record.target);
          if (mark) dirty.add(mark);
        } else {
          for (const node of record.removedNodes) if (copies.has(node)) dropMark(node);
          for (const node of record.addedNodes) if (isMark(node)) dirty.add(node);
          if (!groups.includes(record.target)) {
            const mark = markOf(record.target);
            if (mark) dirty.add(mark);
          }
        }
      }
      const marks = [...dirty].filter((mark) => mark.isConnected && isMark(mark) && copies.get(mark)?.signature !== signatureOf(mark));
      for (const mark of copies.keys()) if (!mark.isConnected) dropMark(mark);
      if (marks.length > 0) copyMarks(marks);
    }
    function activate() {
      groups = /** @type {Element[]} */
      groupsOf();
      if (groups.some((group) => !group)) {
        groups = [];
        return;
      }
      writeStyle(STYLE_ID, TILES_CSS);
      layer = document.createElement("div");
      layer.id = TILES_ID;
      source.board().after(layer);
      active = true;
      placeLayer();
      haloKey = "";
      restyleHalo();
      copyMarks(groups.flatMap((group) => [...group.children]));
      const watcher = new window.MutationObserver(feature.bind(changed));
      for (const group of groups) watcher.observe(group, { subtree: true, childList: true, attributes: true, characterData: true });
      watchers.push(watcher);
    }
    function deactivate() {
      for (const watcher of watchers) watcher.disconnect();
      watchers = [];
      for (const mark of copies.keys()) mark.removeAttribute(TILED_ATTR);
      for (const group of groups) for (const mark of group.querySelectorAll(`[${TILED_ATTR}]`)) mark.removeAttribute(TILED_ATTR);
      layer?.remove();
      layer = null;
      copies = /* @__PURE__ */ new Map();
      tiles = /* @__PURE__ */ new Map();
      styles = /* @__PURE__ */ new Map();
      samples = /* @__PURE__ */ new Map();
      groups = [];
      haloLook = null;
      haloKey = "";
      active = false;
    }
    function refresh() {
      feature.run(() => {
        const board = source.board();
        const current = MARK_GROUPS.map((id) => board.querySelector(`#${id}`));
        if (active && (!wanted() || current.some((group, i) => group !== groups[i]) || layer?.previousElementSibling !== board)) deactivate();
        if (!active && wanted()) activate();
        else if (active && restyleHalo()) copyMarks([...copies.keys()].filter((mark) => mark.isConnected));
      });
    }
    function haloPicture() {
      if (!active || !haloLook) return null;
      const all = document.createElementNS(SVG_NS, "g");
      all.setAttribute("opacity", String(haloLook.opacity));
      for (const id of HALO_GROUP_ORDER) {
        if (!haloLook.groups[id]) continue;
        const group = all.appendChild(document.createElementNS(SVG_NS, "g"));
        group.setAttribute("opacity", String(haloLook.groups[id].opacity));
        for (const tile of tiles.values()) for (const halo of tile.querySelectorAll(`[data-halo="${id}"] > *`)) group.append(halo.cloneNode(true));
      }
      return all;
    }
    const elementsByKind = () => {
      const found = /* @__PURE__ */ new Map();
      for (const group of groups) for (const element of group.querySelectorAll("*")) if (!found.has(kindOf(element))) found.set(kindOf(element), element);
      return found;
    };
    function pageStyleChanged() {
      clearTimeout(timer);
      timer = window.setTimeout(feature.bind(() => {
        if (!active) return;
        const haloChanged = restyleHalo();
        let differs = false;
        let onBoard = null;
        for (const [key, held] of [...samples]) {
          const sample = held.isConnected && kindOf(held) === key ? held : (onBoard ??= elementsByKind()).get(key);
          if (!sample) {
            samples.delete(key);
            styles.delete(key);
            continue;
          }
          samples.set(key, sample);
          if (readStyle(sample) !== styles.get(key)) {
            differs = true;
            break;
          }
        }
        if (!differs && !haloChanged) return;
        if (differs) {
          styles = /* @__PURE__ */ new Map();
          samples = /* @__PURE__ */ new Map();
        }
        copyMarks([...copies.keys()].filter((mark) => mark.isConnected));
      }), 0);
    }
    let started = false;
    function start() {
      if (started) return;
      started = true;
      const place = feature.bind(() => {
        if (active && wanted()) placeLayer();
        else refresh();
      });
      new window.MutationObserver(place).observe(source.board(), { attributes: true, attributeFilter: ["style", "viewBox"] });
      new window.MutationObserver(feature.bind(refresh)).observe(source.board(), { childList: true });
      new window.MutationObserver(feature.bind(pageStyleChanged)).observe(document.body, { attributes: true, attributeFilter: ["class"] });
      watchPageStyles(feature.bind(() => {
        if (active && !document.getElementById(STYLE_ID)) writeStyle(STYLE_ID, TILES_CSS);
        pageStyleChanged();
      }));
      window.addEventListener("resize", place);
      let inBoard = null;
      feature.wrap(source.puzzleTools(), "injectSvgStyles", (stock, ...args) => {
        inBoard?.remove();
        const halo = inBoard = haloPicture();
        if (halo) {
          queueMicrotask(() => halo.remove());
          source.halo()?.before(halo);
        }
        return stock(...args);
      });
      refresh();
    }
    return { start, refresh, remove: deactivate };
  }

  // src/large-puzzle-tools/page.js
  var SETTINGS_POLL_MS = 100;
  var SETTINGS_WAIT_MS = 1e4;
  function runPage(guard, script) {
    const { firstRun, boardLock, fastReopen, quickChecks, quickText, quickDrag, markTiles, minimap, boardWheel, saved, welcomeBar, settings: settingsEntry } = guard.features;
    const marker = guard.storeFor(firstRun);
    const savedStore = guard.storeFor(saved);
    const dialogs = guard.dialogsFor(settingsEntry);
    const largePuzzleOn = () => Boolean(Framework.getSetting(LARGE_PUZZLE));
    let options = DEFAULT_OPTIONS;
    const minimapOf = createMinimap(guard, { options: () => options });
    let updateMinimap = () => {
    };
    const wheelOf = createBoardWheel(guard, { options: () => options, panBy: minimapOf.panBy });
    let updateWheel = () => {
    };
    let updateTiles = () => {
    };
    const applyOptions = (next) => {
      options = next;
      updateMinimap();
      updateTiles();
      updateWheel();
    };
    minimap.onSkip(minimapOf.remove);
    boardWheel.onSkip(wheelOf.remove);
    const tiles = createMarkTiles(guard, {
      grid: () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols }),
      cell: () => SvgRenderer.CellSize,
      board: () => Framework.app.svgRenderer.getElem(),
      halo: () => document.getElementById(HALO_LAYER_ID),
      puzzleTools: () => PuzzleTools,
      isOn: () => options[SPEED_FIXES]
    });
    markTiles.onSkip(tiles.remove);
    const openDialog = createDialog({ guard, script, dialogs, entry: settingsEntry, saved, store: savedStore, setting: firstRun, largePuzzleOn, options: () => options, applyOptions });
    const turnOnOnce = () => firstRun.run(() => {
      if (!turnsOnNow(marker.getData(TURNED_ON_KEY))) return;
      Framework.setSetting(LARGE_PUZZLE, true);
      Framework.saveSettings();
      marker.setData(TURNED_ON_KEY, true);
    });
    const offerBar = () => offerWelcomeBar({
      script: SCRIPT_ID,
      name: script.name,
      // A solver who turned the setting off before answering the bar is not told that it is on.
      about: firstRun.run(largePuzzleOn, () => false) ? { line: WELCOME_LINE } : void 0,
      store: guard.storeFor(welcomeBar),
      feature: welcomeBar,
      settings: settingsEntry,
      open: openDialog
    });
    const onceSettingsRead = (waited = 0) => {
      if (typeof Framework === "undefined") return;
      if (Framework.settingsInitialized) turnOnOnce();
      else if (waited < SETTINGS_WAIT_MS) return setTimeout(() => onceSettingsRead(waited + SETTINGS_POLL_MS), SETTINGS_POLL_MS);
      offerBar();
    };
    const start = () => {
      options = saved.run(() => readOptions(Framework), () => DEFAULT_OPTIONS);
      boardLock.whenPresent(() => lockBoard(boardLock, Framework.features.largepuzzle));
      fastReopen.whenPresent(() => skipReplayChecks(fastReopen, Framework.features.conflictchecker, Framework.app, () => options[SPEED_FIXES]));
      quickChecks.whenPresent(() => {
        const quick = createQuickChecks({
          checker: () => Checker,
          seenCageCells: () => PuzzleTools.seenCageCells,
          app: () => Framework.app,
          setting: () => Framework.getSetting("conflictchecker")
        });
        wrapChecks(quickChecks, Checker, Framework.app.puzzle, quick, () => options[SPEED_FIXES]);
      });
      quickText.whenPresent(() => skipMeasurements(quickText, SvgRenderer.prototype, () => options[SPEED_FIXES]));
      quickDrag.whenPresent(() => endPressOnPan(quickDrag, Framework.features.largepuzzle, Framework.app, () => options[SPEED_FIXES]));
      markTiles.whenPresent(() => {
        updateTiles = tiles.refresh;
        tiles.start();
      });
      minimap.whenPresent(() => {
        updateMinimap = minimapOf.optionsChanged;
        minimapOf.start();
      });
      boardWheel.whenPresent(() => {
        updateWheel = wheelOf.optionsChanged;
        wheelOf.start();
      });
      addSettingsEntry(dialogs, settingsEntry, { name: "largepuzzletools", content: script.name, open: openDialog });
      onceSettingsRead();
    };
    guard.start(start, {
      roots: () => ({
        Checker: typeof Checker === "undefined" ? void 0 : Checker,
        PuzzleTools: typeof PuzzleTools === "undefined" ? void 0 : PuzzleTools,
        SvgRenderer: typeof SvgRenderer === "undefined" ? void 0 : SvgRenderer
      })
    });
  }

  // src/large-puzzle-tools/large-puzzle-tools.js
  var VERSION = "0.1.50";
  var FEATURES = {
    saved: { label: "saved options", needs: { "Framework.getData": "function", "Framework.setData": "function", "Framework.removeData": "function" } },
    firstRun: {
      label: "large puzzle setting",
      needs: { "Framework.getData": "function", "Framework.setData": "function", "Framework.getSetting": "function", "Framework.setSetting": "function", "Framework.saveSettings": "function" }
    },
    boardLock: {
      label: "board lock",
      late: true,
      needs: {
        "Framework.features.largepuzzle.handleMousemove": "function",
        "Framework.features.largepuzzle.handleZoomInOut": "function",
        "Framework.features.largepuzzle.updateTransform": "function"
      }
    },
    fastReopen: {
      label: "fast reopening",
      late: true,
      needs: {
        "Framework.features.conflictchecker.checkConflicts": "function",
        "Framework.app.disableRendering": "function",
        "Framework.app.puzzle.execUndo": "function",
        "Framework.app.puzzle.on": "function"
      }
    },
    quickChecks: {
      label: "quick checks",
      late: true,
      needs: {
        "Checker.check": "function",
        "Checker.checkPencilmarks": "function",
        "Checker.checkCellConflicts": "function",
        "Checker.getPuzzleInfo": "function",
        "Checker.GetCellGroups": "function",
        "PuzzleTools.seenCageCells": "function",
        "Framework.getSetting": "function",
        "Framework.app.puzzle.isCompleted": "function",
        "Framework.app.puzzle.hasSolution": "function",
        "Framework.app.puzzle.getMinMaxRC": "function"
      }
    },
    quickText: {
      label: "quick text",
      late: true,
      needs: { "SvgRenderer.prototype.renderText": "function", "SvgRenderer.prototype.renderPart": "function" }
    },
    quickDrag: {
      label: "quick drag",
      late: true,
      needs: {
        "Framework.features.largepuzzle.handleMousemove": "function",
        "Framework.app.handleInputdown": "function",
        "Framework.app.handleSpecialInput": "function"
      }
    },
    markTiles: {
      label: "mark tiles",
      late: true,
      needs: {
        "Framework.app.svgRenderer.getElem": "function",
        "Framework.app.puzzle.rows": "integer",
        "Framework.app.puzzle.cols": "integer",
        "PuzzleTools.injectSvgStyles": "function",
        "SvgRenderer.CellSize": "number"
      }
    },
    minimap: {
      label: "minimap",
      late: true,
      needs: {
        "Framework.features.largepuzzle.rawUpdateTransform": "function",
        "Framework.features.largepuzzle.updateTransform": "function",
        "Framework.getSetting": "function",
        "Framework.app.svgRenderer.getElem": "function",
        "Framework.app.puzzle.cells": "array",
        "PuzzleTools.puzzleToSvg": "function",
        "SvgRenderer.CellSize": "number"
      }
    },
    boardWheel: {
      label: "two finger scroll",
      late: true,
      needs: {
        "Framework.features.largepuzzle.handleZoomInOut": "function",
        "Framework.features.largepuzzle.rawUpdateTransform": "function",
        "Framework.features.largepuzzle.updateTransform": "function",
        "Framework.app.svgRenderer.getElem": "function",
        "Framework.app.puzzle.rows": "integer",
        "Framework.app.puzzle.cols": "integer",
        "SvgRenderer.CellSize": "number"
      }
    },
    welcomeBar: welcomeBarFeature(SCRIPT_ID),
    settings: settingsFeature()
  };
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { name: SCRIPT_NAME, version: VERSION })));
  return __toCommonJS(large_puzzle_tools_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
