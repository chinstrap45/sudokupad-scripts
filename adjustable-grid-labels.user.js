// ==UserScript==
// @name         SudokuPad Adjustable Grid Labels
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.8.128
// @author       ChinStrap
// @description  Row and column numbers around the grid. You pick which cell is row 1, column 1, which helps when a puzzle has an outer ring.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/adjustable-grid-labels.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/adjustable-grid-labels.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/adjustable-grid-labels.user.js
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

  // src/adjustable-grid-labels/adjustable-grid-labels.js
  var adjustable_grid_labels_exports = {};
  __export(adjustable_grid_labels_exports, {
    DEFAULT_SETTINGS: () => DEFAULT_SETTINGS,
    EARLIER_LOOK: () => EARLIER_LOOK,
    FEATURES: () => FEATURES,
    FRAMED_CLASS: () => FRAMED_CLASS,
    FRAME_ID: () => FRAME_ID,
    GROUP_ID: () => GROUP_ID,
    ICON_INK_ON_DARK: () => ICON_INK_ON_DARK,
    LOOK_KEY: () => LOOK_KEY,
    NUMBERS_ID: () => NUMBERS_ID,
    OPTION_NAMES: () => OPTION_NAMES,
    PICK_INDEX_KEY: () => PICK_INDEX_KEY,
    PICK_PREFIX: () => PICK_PREFIX,
    R1C1_COL_ATTR: () => R1C1_COL_ATTR,
    R1C1_ROW_ATTR: () => R1C1_ROW_ATTR,
    RANGE_INDEX_KEY: () => RANGE_INDEX_KEY,
    RANGE_PREFIX: () => RANGE_PREFIX,
    READERS: () => READERS,
    ROW_BUTTON_RULES: () => ROW_BUTTON_RULES,
    SETTING_KEYS: () => SETTING_KEYS,
    SETTING_ROWS: () => SETTING_ROWS,
    SIZE_RANGE: () => SIZE_RANGE,
    VERSION: () => VERSION,
    bandRects: () => bandRects,
    bandRuns: () => bandRuns,
    buildCss: () => buildCss,
    cellAtPoint: () => cellAtPoint,
    cellMiddle: () => cellMiddle,
    cellsName: () => cellsName,
    cellsTouching: () => cellsTouching,
    copiedSettings: () => copiedSettings,
    cornerBox: () => cornerBox,
    cornerName: () => cornerName,
    drawnBoxes: () => drawnBoxes,
    fitDecision: () => fitDecision,
    forgetLabelledRange: () => forgetLabelledRange,
    forgetPick: () => forgetPick,
    frameHole: () => frameHole,
    highlightFill: () => highlightFill,
    iconHtml: () => iconHtml,
    labelPlacements: () => labelPlacements,
    labelledRangeIn: () => labelledRangeIn,
    lightArea: () => lightArea,
    loadLabelledRange: () => loadLabelledRange,
    loadPick: () => loadPick,
    numberingOf: () => numberingOf,
    pairedReach: () => pairedReach,
    penSpot: () => penSpot,
    r1c1For: () => r1c1For,
    r1c1OfRange: () => r1c1OfRange,
    rangeOfCells: () => rangeOfCells,
    readSettings: () => readSettings,
    renderMenu: () => renderMenu,
    saveLabelledRange: () => saveLabelledRange,
    savePick: () => savePick,
    savedLabelledRange: () => savedLabelledRange,
    savedPick: () => savedPick,
    selectionBands: () => selectionBands,
    shownHighlight: () => shownHighlight,
    sideLabels: () => sideLabels,
    sidesOn: () => sidesOn,
    upgradeSaved: () => upgradeSaved,
    upgradedSides: () => upgradedSides
  });

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var rem = (value) => Math.round(value * 100) / 100;
  var PRIMARY_BUTTON = 0;
  var SECONDARY_BUTTON = 2;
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
  var namedMegapack = null;
  var megapackInfo = () => namedMegapack;
  function launch(id, start, { alone = false } = {}) {
    if (keptStarts !== null) keptStarts.set(id, start);
    else if (inMegapack || alone || typeof document === "undefined") start();
    else startUnlessMegapack(id, start);
  }

  // lib/sudokupad.js
  var NOTICE_HOST_ID = "sudokupad-scripts-notices";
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
  var pressIsClaimed = () => document.documentElement.getAttribute(PRESS_CLAIM_ATTRIBUTE) !== null;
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

  // lib/arrow-menu.js
  var ARROW_BOX_PX = 14;
  function arrowBoxHtml(label, title) {
    return '<span data-role="menu" role="button" tabindex="0" aria-haspopup="menu" aria-label="' + label + '" title="' + title + '" style="pointer-events:auto;position:absolute;right:-4px;bottom:-4px;box-sizing:border-box;width:' + ARROW_BOX_PX + "px;height:" + ARROW_BOX_PX + `px;border:1.5px solid ${SUDOKUPAD_PURPLE};border-radius:3px;background:#fff;color:${SUDOKUPAD_PURPLE};font:700 7px/11px sans-serif;text-align:center">&#9660;</span>`;
  }
  var arrowMenuCss = (arrow, menu) => [
    `${arrow}::after { content: ''; position: absolute; inset: -${(MIN_TARGET_PX - ARROW_BOX_PX) / 2}px; }`,
    `${arrow}:focus-visible, ${menu} [data-act]:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 1px; }`,
    `${arrow}:focus-visible { box-shadow: 0 0 0 5px #fff; }`
  ].join("\n");
  var MENU_ROW_CSS = "display:flex;align-items:center;gap:8px;height:26px;padding:0 8px 0 6px;border-radius:6px";
  var MENU_MUTED = "#8a8496";
  var MENU_ACTIVE_FILL = "#f1ebfb";
  var MENU_ACTIVE_INK = "#5b2a9a";
  var MENU_HOVER_FILL = "#f6f3f9";
  var MENU_DIVIDER_HTML = '<div style="height:1px;background:#ece8f2;margin:4px"></div>';
  var MENU_FOOT_CSS = "padding:4px 6px;border-radius:6px;cursor:pointer;font-size:13px;color:#5d5868";
  var MENU_BOX_CSS = "position:fixed;z-index:10000;width:max-content;max-width:calc(100vw - 8px);max-height:calc(100vh - 8px);overflow-y:auto;box-sizing:border-box;padding:6px;border-radius:10px;background:#fff;color:#1d1b26;box-shadow:0 10px 30px rgba(30,20,60,.28),0 0 0 1px rgba(0,0,0,.08);font:14px/1.2 sans-serif;text-align:left;user-select:none";
  var MENU_HOLD_MS = 500;
  var MENU_HOLD_SLOP_PX = 10;
  var MENU_EDGE_PX = 4;
  var MENU_GAP_PX = 12;
  var MENU_OVERHANG_PX = 8;
  var MENU_ACTION_EVENTS = ["click", "input", "change", "keydown"];
  var MENU_FIELD = "input:not([type=checkbox])";
  var ARROW_STEP = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
  var ACTIVATE_KEYS = ["Enter", " "];
  function arrowMenu({ feature, button, arrow, menu: menuSelector, pressedClass, press, draw, act, beforeOpen = () => {
  }, closed = () => {
  } }) {
    let menu = null;
    let releaseClaim = null;
    let held = false;
    let ownAction = false;
    const within = (event, selector) => event.target.closest && event.target.closest(selector);
    const onArrow = (event) => within(event, arrow);
    const onButtonProper = (event) => within(event, button) && !onArrow(event);
    const items = () => [...menu.querySelectorAll("[data-act]")];
    const focusedItem = () => menu ? items().indexOf(document.activeElement) : -1;
    const focusedByKeyboard = () => focusedItem() >= 0 || Boolean(menu?.contains(document.activeElement) && document.activeElement.matches(":focus-visible"));
    function release() {
      const leaving = menu;
      const fromKeyboard = focusedByKeyboard();
      releaseClaim?.();
      releaseClaim = null;
      menu = null;
      held = false;
      if (fromKeyboard) document.querySelector(button)?.focus();
      if (leaving) feature.run(closed);
      return leaving;
    }
    const close = () => release()?.remove();
    function place() {
      const element = document.querySelector(button);
      if (!menu || !element) return;
      const rect = element.getBoundingClientRect();
      const columnLeft = document.querySelector(CONTROLS_SELECTOR)?.getBoundingClientRect().left ?? 0;
      const left = Math.min(Math.max(rect.right - menu.offsetWidth + MENU_OVERHANG_PX, columnLeft, MENU_EDGE_PX), window.innerWidth - menu.offsetWidth - MENU_EDGE_PX);
      menu.style.left = `${Math.max(left, 0)}px`;
      menu.style.top = `${Math.max(rect.top - menu.offsetHeight - MENU_GAP_PX, MENU_EDGE_PX)}px`;
    }
    function open() {
      close();
      beforeOpen();
      if (!document.querySelector(button)) return;
      menu = document.createElement("div");
      menu.id = menuSelector.slice(1);
      menu.setAttribute("role", "menu");
      menu.style.cssText = MENU_BOX_CSS;
      document.body.appendChild(menu);
      draw(menu);
      releaseClaim = claimPress();
      menu.addEventListener("pointerdown", feature.bind((event) => {
        held = Boolean(event.target.closest(MENU_FIELD));
      }));
      for (const type of ["mousedown", "pointerdown"]) menu.addEventListener(type, feature.bind((event) => event.stopPropagation()));
      place();
    }
    const focusFirst = () => {
      if (menu) items()[0]?.focus();
    };
    function onItemKey(event) {
      const item = within(event, "[data-act]");
      if (!item) return;
      if (ARROW_STEP[event.key]) {
        event.preventDefault();
        const usable = items().filter((each) => !each.disabled);
        usable[wrapIndex(usable.indexOf(item), ARROW_STEP[event.key], usable.length)].focus();
      } else if (ACTIVATE_KEYS.includes(event.key) && (event.repeat || !item.matches("button"))) {
        event.preventDefault();
        if (!event.repeat) act(item);
      }
    }
    function listen() {
      const toggle = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (menu) close();
        else open();
      };
      document.addEventListener("mousedown", feature.bind((event) => {
        if (onButtonProper(event)) event.stopPropagation();
        if (onArrow(event) || onButtonProper(event) || within(event, menuSelector) && !within(event, MENU_FIELD)) event.preventDefault();
      }), true);
      document.addEventListener("click", feature.bind((event) => {
        if (onArrow(event)) return toggle(event);
        const item = within(event, `${menuSelector} [data-act]`);
        if (!item) return;
        event.preventDefault();
        event.stopPropagation();
        act(item);
      }), true);
      document.addEventListener("touchstart", feature.bind((event) => {
        if (onArrow(event)) toggle(event);
        else if (onButtonProper(event)) {
          event.preventDefault();
          event.stopPropagation();
        }
      }), { capture: true, passive: false });
      document.addEventListener("contextmenu", feature.bind((event) => {
        if (!within(event, button)) return;
        event.preventDefault();
        if (menu) return;
        const fromKeyboard = event.button !== SECONDARY_BUTTON && document.querySelector(button).contains(document.activeElement);
        open();
        if (fromKeyboard) focusFirst();
      }), true);
      let hold = null;
      const endHold = () => {
        clearTimeout(hold);
        hold = null;
      };
      const setPressed = (on) => document.querySelector(button)?.classList.toggle(pressedClass, on);
      document.addEventListener("pointerdown", feature.bind((event) => {
        if (menu && !within(event, menuSelector) && !onArrow(event)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          if (event.button === PRIMARY_BUTTON) dropUntilPressEnds(["click"], document);
          close();
          return;
        }
        endHold();
        if (!onButtonProper(event) || event.pointerType === "mouse" && event.button !== PRIMARY_BUTTON) return;
        const { clientX, clientY } = event;
        const moved = (e) => Math.hypot(e.clientX - clientX, e.clientY - clientY) > MENU_HOLD_SLOP_PX;
        setPressed(true);
        hold = setTimeout(() => {
          hold = null;
          feature.run(open);
        }, MENU_HOLD_MS);
        trackPointer(document, {
          move: (e) => {
            if (moved(e)) {
              endHold();
              setPressed(false);
            }
          },
          end: (e) => {
            setPressed(false);
            feature.run(() => {
              if (hold !== null && e.type === "pointerup") press();
            });
            endHold();
          }
        });
      }), true);
      window.addEventListener("keydown", feature.bind((event) => {
        if (ACTIVATE_KEYS.includes(event.key) && onArrow(event)) {
          if (event.repeat) return;
          toggle(event);
          focusFirst();
          return;
        }
        if (!menu) return;
        if (event.key !== "Escape") {
          if (!menu.contains(event.target)) return;
          event.stopPropagation();
          onItemKey(event);
          return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
      }), true);
      MENU_ACTION_EVENTS.forEach((type) => window.addEventListener(type, feature.bind((event) => {
        if (!menu?.contains(event.target)) return;
        ownAction = true;
        setTimeout(() => {
          ownAction = false;
        }, 0);
      }), true));
      window.addEventListener("resize", feature.bind(() => {
        if (!menu) return;
        if (!ownAction) close();
        else if (!held) place();
      }));
      PRESS_END_EVENTS.forEach((type) => window.addEventListener(type, feature.bind(() => {
        if (!held) return;
        held = false;
        place();
      }), true));
      window.addEventListener("blur", feature.bind(() => {
        if (!menu) return;
        const focused = (
          /** @type {HTMLInputElement | null} */
          document.activeElement
        );
        if (focused?.type !== "color" || !menu.contains(focused)) close();
      }));
    }
    return {
      listen,
      close,
      release,
      isOpen: () => menu !== null,
      // The redraw replaces the items, so a focused one hands the focus to its successor.
      redraw() {
        if (!menu) return;
        const focused = focusedItem();
        draw(menu);
        if (focused >= 0) items()[focused]?.focus();
      }
    };
  }

  // lib/bottom-row.js
  var BOTTOM_ROW = ".controls-aux";
  var BOTTOM_ROW_CSS = `${BOTTOM_ROW} { max-width: 21.6rem !important; }`;
  function installBottomRowButton(framework, app, { name, title, content, onClick = () => {
  } }) {
    framework.addControlButton({ parent: BOTTOM_ROW, name, title, content, onClick });
    app.refreshControls();
  }

  // lib/button-switch.js
  function buttonSwitchHtml(on) {
    const picture = on ? '<path fill="currentColor" fill-rule="evenodd" d="M5.5 0h9a5.5 5.5 0 0 1 0 11h-9a5.5 5.5 0 0 1 0-11ZM14.5 2a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z"/>' : '<rect x=".75" y=".75" width="18.5" height="9.5" rx="4.75" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5.5" cy="5.5" r="3" fill="currentColor"/>';
    return `<span data-role="switch" data-on="${on}" aria-hidden="true" style="pointer-events:none;position:absolute;left:-4px;top:-5px;line-height:0"><svg viewBox="0 0 20 11" style="display:block;width:20px;height:11px">${picture}</svg></span>`;
  }
  function showButtonSwitch(button, on) {
    const drawn = button.querySelector('[data-role="switch"]');
    if (!drawn) return;
    drawn.parentElement?.setAttribute("data-on", String(on));
    drawn.outerHTML = buttonSwitchHtml(on);
  }

  // src/adjustable-grid-labels/ink.js
  var INK_KEYS = ["left", "right", "ascent", "descent"];
  function inkReader(element, weight) {
    const style = window.getComputedStyle(element);
    const context = document.createElement("canvas").getContext("2d");
    context.font = `${style.fontStyle} ${weight ?? style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return (text) => {
      const metrics = context.measureText(text);
      const ink = { left: metrics.actualBoundingBoxLeft, right: metrics.actualBoundingBoxRight, ascent: metrics.actualBoundingBoxAscent, descent: metrics.actualBoundingBoxDescent, fontAscent: metrics.fontBoundingBoxAscent };
      for (const key of INK_KEYS) {
        if (!Number.isFinite(ink[key])) throw new Error(`the browser gave no ${key} measure for the ink of "${text}"`);
      }
      return ink;
    };
  }

  // lib/color-math.js
  var clamp255 = (x) => Math.max(0, Math.min(255, x));
  var LIGHT_TEXT = "#dddddd";
  var DARK_TEXT = "#222222";
  var COLOR_FUNCTION = /^(rgb|hsl)a?\(([^)]*)\)$/;
  var HEX_DIGITS = /^#([0-9a-f]{3}|[0-9a-f]{6})$/;
  var HEX_ALPHA = /^#[0-9a-f]{3}([0-9a-f])$|^#[0-9a-f]{6}([0-9a-f]{2})$/;
  var SAVED_HEX = /^#[0-9a-f]{6}$/i;
  var savedHex = (value) => typeof value === "string" && SAVED_HEX.test(value) ? value.toLowerCase() : void 0;
  var alphaOf = (text) => text.endsWith("%") ? Number(text.slice(0, -1)) / 100 : Number(text);
  function colorFunction(value) {
    const fn = COLOR_FUNCTION.exec(value);
    if (!fn) return null;
    const parts = fn[2].split(/[,/\s]+/).filter(Boolean);
    return { kind: fn[1], args: parts.slice(0, 3), alpha: parts.length > 3 ? alphaOf(parts[3]) : void 0 };
  }
  function isTransparent(text) {
    if (typeof text !== "string") return false;
    const value = text.trim().toLowerCase();
    if (value === "transparent") return true;
    const hex = HEX_ALPHA.exec(value);
    if (hex) return parseInt(hex[1] ?? hex[2], 16) === 0;
    const fn = colorFunction(value);
    return Boolean(fn && fn.alpha <= 0);
  }
  function parseColor(text) {
    if (typeof text !== "string" || isTransparent(text)) return null;
    const value = text.trim().toLowerCase();
    const hex = HEX_DIGITS.exec(value);
    if (hex) {
      const digits = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
      return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16));
    }
    const fn = colorFunction(value);
    if (!fn || fn.kind !== "rgb" || fn.args.length < 3) return null;
    const channels = fn.args.map(Number);
    return channels.some(Number.isNaN) ? null : channels.map((x) => Math.round(clamp255(x)));
  }
  var toHex = (rgb) => "#" + rgb.map((x) => Math.round(clamp255(x)).toString(16).padStart(2, "0")).join("");
  function wcagLuminance(rgb) {
    const [r, g, b] = rgb.map((c) => {
      const x = c / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrastRatio(one, other) {
    const a = wcagLuminance(one) + 0.05;
    const b = wcagLuminance(other) + 0.05;
    return Math.max(a, b) / Math.min(a, b);
  }
  function textColorFor(background, light = LIGHT_TEXT, dark = DARK_TEXT) {
    const rgb = parseColor(background);
    if (!rgb) throw new RangeError(`color-math: ${background} is not a color`);
    return contrastRatio(rgb, parseColor(light)) >= contrastRatio(rgb, parseColor(dark)) ? light : dark;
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

  // lib/page-style-watch.js
  var DARK_PAGE_COLOR_VAR = "--dark-page-color";
  var darkPageColor = () => window.getComputedStyle(document.body).getPropertyValue(DARK_PAGE_COLOR_VAR).trim();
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

  // lib/box-around.js
  function boxAround(boxes) {
    const x = Math.min(...boxes.map((box) => box.x));
    const y = Math.min(...boxes.map((box) => box.y));
    return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y };
  }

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
  var PEN_EDGE_MARKS = {
    3: { midpoint: [0.5, 1], added: PEN_CLAIMS.edgeRight.values },
    4: { midpoint: [1, 0.5], added: PEN_CLAIMS.edgeBottom.values },
    b: { midpoint: [0.5, 0], added: PEN_CLAIMS.edgeLeft.values },
    c: { midpoint: [0, 0.5], added: PEN_CLAIMS.edgeTop.values }
  };
  var PEN_CORNER_VALUES = { tl: PEN_CLAIMS.cornerTopLeft.values, br: PEN_CLAIMS.cornerBottomRight.values, far: PEN_CLAIMS.cornerFar.values };
  function penCornerPoint(kind, row, col, cols) {
    switch (kind) {
      case "br":
        return [row + 1, col + 1];
      case "tl":
        return [row, col];
      default:
        return row === 0 && col === cols - 1 ? [row, col + 1] : [row + 1, col];
    }
  }
  function penMarkPoint(value, row, col, cols) {
    for (const [edge, { midpoint: [dr, dc], added }] of Object.entries(PEN_EDGE_MARKS)) {
      if (value === edge || added.includes(value)) return [row + dr, col + dc];
    }
    for (const [kind, values] of Object.entries(PEN_CORNER_VALUES)) {
      if (values.includes(value)) return penCornerPoint(kind, row, col, cols);
    }
    return null;
  }

  // lib/grid-labels-marks.js
  var GRID_LABELS_GROUP_ID = "adjustable-grid-labels";
  var GRID_LABELS_NUMBERS_ID = `${GRID_LABELS_GROUP_ID}-numbers`;
  var GRID_LABELS_FRAME_ID = `${GRID_LABELS_GROUP_ID}-frame`;
  var GRID_LABELS_CLASS_PREFIX = `${GRID_LABELS_GROUP_ID}-`;
  var GRID_LABELS_BAND_CLASS = `${GRID_LABELS_CLASS_PREFIX}band`;
  var GRID_LABELS_NAME_CLASS = `${GRID_LABELS_CLASS_PREFIX}name`;

  // src/adjustable-grid-labels/labels.js
  var labelOf = (index, first) => index - first + 1;
  var isCell = (pair) => Array.isArray(pair) && pair.length === 2 && pair.every(Number.isInteger);
  function r1c1OfRange(range) {
    if (!Array.isArray(range) || range.length !== 2 || !range.every(isCell)) throw new Error(`SudokuPad's label range is not two cells: ${JSON.stringify(range)}`);
    const [[row, col]] = range;
    return { row, col };
  }
  function letterName(number) {
    let rest = number;
    let name = "";
    while (rest >= 0) {
      name = String.fromCharCode(65 + rest % 26) + name;
      rest = Math.floor(rest / 26) - 1;
    }
    return name;
  }
  function axisLabels(count, first, letters) {
    const lowest = labelOf(0, first);
    return Array.from({ length: count }, (_, index) => {
      const label = labelOf(index, first);
      return letters && lowest < 0 && label < 1 ? letterName(label - lowest) : String(label);
    });
  }
  function sideLabels({ rows, cols }, r1c1, { letters = false, range = null } = {}) {
    const within = (labels, from, to) => labels.map((label, index) => !range || index >= from && index <= to ? label : "");
    return {
      rows: within(axisLabels(rows, r1c1.row, letters), range?.row1, range?.row2),
      cols: within(axisLabels(cols, r1c1.col, letters), range?.col1, range?.col2)
    };
  }
  var SIDES = ["top", "bottom", "left", "right"];
  var BAND_PER_FONT = 30 / 19;
  var reachOf = (reach, side) => Math.max(0, reach[side] || 0);
  function labelPlacements(labels, cellSize, bands, inkOf) {
    const centre = (index) => (index + 0.5) * cellSize;
    const across = (text, middle) => {
      const ink = inkOf(text);
      return middle - (ink.right - ink.left) / 2;
    };
    const down = (text, middle) => {
      const ink = inkOf(text);
      return middle + (ink.ascent - ink.descent) / 2;
    };
    return bands.flatMap(({ side, x, y, width, height }) => {
      const flat = side === "top" || side === "bottom";
      return (flat ? labels.cols : labels.rows).flatMap((text, index) => text === "" ? [] : [{ side, text, x: across(text, flat ? centre(index) : x + width / 2), y: down(text, flat ? y + height / 2 : centre(index)) }]);
    });
  }
  function bandRects({ rows, cols }, cellSize, sides, band, reach = {}, border = 0, toReach = false) {
    const [width, height] = [cols * cellSize, rows * cellSize];
    const from = (side) => Math.max(reachOf(reach, side), border);
    const into = (side) => sides[side] ? from(side) + band : toReach ? reachOf(reach, side) : 0;
    const [left, right, top, bottom] = [into("left"), into("right"), into("top"), into("bottom")];
    const rects = {
      top: { x: 0 - left, y: -from("top") - band, width: left + width + right, height: band },
      bottom: { x: 0 - left, y: height + from("bottom"), width: left + width + right, height: band },
      left: { x: -from("left") - band, y: 0 - top, width: band, height: top + height + bottom },
      right: { x: width + from("right"), y: 0 - top, width: band, height: top + height + bottom }
    };
    return SIDES.filter((side) => sides[side]).map((side) => ({ side, ...rects[side] }));
  }
  function fitDecision(before, extent, view) {
    if (before && /** @type {(keyof Rect)[]} */
    Object.keys(extent).every((key) => Math.abs(extent[key] - before[key]) < 1)) return { changed: false, refit: false };
    const pastEdge = (inner, outer) => inner.x < outer.x || inner.y < outer.y || inner.x + inner.width > outer.x + outer.width || inner.y + inner.height > outer.y + outer.height;
    const shrunk = Boolean(before) && (extent.x > before.x || extent.y > before.y || extent.x + extent.width < before.x + before.width || extent.y + extent.height < before.y + before.height);
    return { changed: true, refit: extent.width > 0 && (pastEdge(extent, view) || shrunk) };
  }
  var RUN_SLACK = 64;
  function bandRuns(bands) {
    if (bands.length === SIDES.length) return [];
    const reach = Math.max(...bands.map((rect) => Math.max(rect.width, rect.height))) + RUN_SLACK;
    return bands.map(({ side, x, y, width: w, height: h }) => side === "top" || side === "bottom" ? { side, x1: x + w, y1: y, x2: x + w, y2: y + h, flood: { x: x + w - 1, y, width: reach + 1, height: h } } : { side, x1: x, y1: y + h, x2: x + w, y2: y + h, flood: { x, y: y + h - 1, width: w, height: reach + 1 } });
  }
  var BOARD_SELECTOR = "#svgrenderer";
  var FRAME_ID = GRID_LABELS_FRAME_ID;
  function frameHole({ rows, cols }, cellSize, reach = {}) {
    const from = (side) => reachOf(reach, side);
    return { x: 0 - from("left"), y: 0 - from("top"), width: from("left") + cols * cellSize + from("right"), height: from("top") + rows * cellSize + from("bottom") };
  }
  var lightArea = (grid, cellSize, bands, reach) => boxAround([frameHole(grid, cellSize, reach), ...bands]);
  var hasLabel = (labels, side, index) => Boolean(labels[side][index]);
  function selectionBands(cells, cellSize, bands, labels) {
    const labelled = (side) => (index) => hasLabel(labels, side, index);
    const rows = [...new Set(cells.map((cell) => cell.row))].filter(labelled("rows"));
    const cols = [...new Set(cells.map((cell) => cell.col))].filter(labelled("cols"));
    return bands.flatMap(({ side, x, y, width, height }) => side === "top" || side === "bottom" ? cols.map((col) => ({ side, x: col * cellSize, y, width: cellSize, height })) : rows.map((row) => ({ side, x, y: row * cellSize, width, height: cellSize })));
  }
  function cellsName(cells, labels) {
    const named = cells.filter((cell) => hasLabel(labels, "rows", cell.row) && hasLabel(labels, "cols", cell.col));
    const along = (key, side) => [...new Set(named.map((cell) => cell[key]))].sort((a, b) => a - b).map((index) => labels[side][index]);
    const [rows, cols] = [along("row", "rows"), along("col", "cols")];
    const join = (names) => names.join(names.every((label) => label.length === 1) ? "" : ",");
    if (named.length === 0) return "";
    if (rows.length === 1 || cols.length === 1) return `r${join(rows)}c${join(cols)}`;
    return `${named.length} cells`;
  }
  function cornerBox(bands) {
    const top = bands.find((band) => band.side === "top");
    const left = bands.find((band) => band.side === "left");
    return top && left ? { x: left.x, y: top.y, width: left.width, height: top.height } : null;
  }
  var CORNER_NAME_PER_LABEL = 0.62;
  var CORNER_NAME_FILL = 0.9;
  function cornerName(text, box, fontSize, inkOf) {
    if (text === "") return null;
    const ink = inkOf(text);
    const [wide, high] = [ink.left + ink.right, ink.ascent + ink.descent];
    const fit = Math.min(...[[wide, box.width], [high, box.height]].filter(([need]) => need > 0).map(([need, room]) => fontSize * CORNER_NAME_FILL * room / need));
    const size = Math.min(fontSize * CORNER_NAME_PER_LABEL, fit);
    const scale = size / fontSize;
    return {
      text,
      size,
      x: box.x + box.width / 2 - (ink.right - ink.left) * scale / 2,
      y: box.y + box.height / 2 + (ink.ascent - ink.descent) * scale / 2
    };
  }
  var cellMiddle = ({ row, col }) => ({ r: row + 0.5, c: col + 0.5 });
  function penSpot({ row, col }, value, cols) {
    const point = penMarkPoint(value, row, col, cols);
    return point && { r: point[0], c: point[1] };
  }
  function cellsTouching({ r, c }, { rows, cols }) {
    const touching = (at, count) => {
      const whole = Math.round(at);
      return (Math.abs(at - whole) < 1e-6 ? [whole - 1, whole] : [Math.floor(at)]).filter((index) => index >= 0 && index < count);
    };
    return touching(r, rows).flatMap((row) => touching(c, cols).map((col) => ({ row, col })));
  }
  function pairedReach(boxes, { rows, cols }, cellSize) {
    const drawn = boxes.filter((box) => box.width > 0 || box.height > 0);
    if (drawn.length === 0) return { top: 0, bottom: 0, left: 0, right: 0 };
    const past = (at, size, length) => Math.max(-Math.min(...drawn.map((box) => box[at])), Math.max(...drawn.map((box) => box[at] + box[size])) - length);
    const upDown = past("y", "height", rows * cellSize);
    const across = past("x", "width", cols * cellSize);
    return { top: upDown, bottom: upDown, left: across, right: across };
  }
  var r1c1For = (range, pick, { rows, cols }) => pick && pick.row < rows && pick.col < cols ? { row: pick.row, col: pick.col } : r1c1OfRange(range);
  var labelledRangeIn = (range, { rows, cols }) => range && range.row2 < rows && range.col2 < cols ? range : null;
  var rangeOfCells = (one, other) => ({ row1: Math.min(one.row, other.row), col1: Math.min(one.col, other.col), row2: Math.max(one.row, other.row), col2: Math.max(one.col, other.col) });
  function numberingOf(grid, minMax, { picked, range, letters = false } = {}) {
    const rule = r1c1OfRange(minMax);
    const cell = r1c1For(minMax, picked, grid);
    const inGrid = labelledRangeIn(range, grid);
    const rangeChanged = Boolean(inGrid) && !(inGrid.row1 === 0 && inGrid.col1 === 0 && inGrid.row2 === grid.rows - 1 && inGrid.col2 === grid.cols - 1);
    const { rows, cols } = sideLabels(grid, cell, { letters });
    return {
      r1c1: cell.row === 0 && cell.col === 0 ? "top left" : `r${cell.row + 1}c${cell.col + 1}`,
      r1c1Changed: cell.row !== rule.row || cell.col !== rule.col,
      range: rangeChanged ? `r${rows[inGrid.row1]}c${cols[inGrid.col1]} \u2013 r${rows[inGrid.row2]}c${cols[inGrid.col2]}` : "all",
      rangeChanged
    };
  }
  function cellAtPoint({ x, y }, { rows, cols }, cellSize) {
    const row = Math.floor(y / cellSize);
    const col = Math.floor(x / cellSize);
    return row >= 0 && row < rows && col >= 0 && col < cols ? { row, col } : null;
  }

  // lib/ui-tweaks-halo.js
  var HALO_LAYER_ID = "ui-tweaks-halo-layer";
  var MARK_GROUPS = ["cell-pencilmarks", "cell-candidates"];
  var HALO_GROUP_ORDER = [...MARK_GROUPS].reverse();

  // src/adjustable-grid-labels/names.js
  var SCRIPT_NAME = "Adjustable Grid Labels";
  var CLASS_PREFIX = GRID_LABELS_CLASS_PREFIX;
  var STYLE_ID = `${CLASS_PREFIX}style`;
  var GROUP_ID = GRID_LABELS_GROUP_ID;
  var NUMBERS_ID = GRID_LABELS_NUMBERS_ID;
  var R1C1_ROW_ATTR = "data-r1c1-row";
  var R1C1_COL_ATTR = "data-r1c1-col";
  var SUDOKUPAD_LABELS_ID = "labels-rowcol";
  var PEN_LAYER_ID = "cell-pen";
  var GIVENS_LAYER_ID = "cell-givens";
  var GRID_LAYER_ID = "cell-grids";
  var SVG_NS = "http://www.w3.org/2000/svg";

  // src/adjustable-grid-labels/board.js
  function darkPage() {
    const color = darkPageColor();
    return color !== "" && parseColor(color) !== null && textColorFor(color) === LIGHT_TEXT;
  }
  function ownGroup(svg, id, before) {
    let group = document.getElementById(id);
    if (!group || group.parentNode !== svg) {
      group?.remove();
      group = document.createElementNS(SVG_NS, "g");
      group.id = id;
      svg.insertBefore(group, before);
    }
    return (
      /** @type {SVGGraphicsElement} */
      group
    );
  }
  var labelGroup = (svg) => ownGroup(svg, GROUP_ID, svg.querySelector(`#${PEN_LAYER_ID}`));
  var numberGroup = (svg) => ownGroup(svg, NUMBERS_ID, null);
  var STROKED_TAGS = ["rect", "circle", "ellipse", "path", "polygon", "polyline", "line"];
  var PAINTED_TAGS = [...STROKED_TAGS, "text"];
  var written = (at, name) => (
    /** @type {SVGElement} */
    at.style.getPropertyValue(name) || at.getAttribute(name)
  );
  var isZero = (at, name) => Number.parseFloat(written(at, name) ?? "") === 0;
  var paintOf = (at, name) => written(at, name) || window.getComputedStyle(at).getPropertyValue(name);
  var shows = (at, paint) => paintOf(at, paint) !== "none" && !isTransparent(paintOf(at, paint)) && !isZero(at, paint + "-opacity");
  var shownStroke = (at) => shows(at, "stroke") ? Number.parseFloat(paintOf(at, "stroke-width")) || 0 : 0;
  function drawnToBeSeen(element, topmost) {
    for (let at = (
      /** @type {Element | null} */
      element
    ); at; at = at === topmost ? null : at.parentElement) {
      if (written(at, "display") === "none" || written(at, "visibility") === "hidden" || isZero(at, "opacity")) return false;
    }
    if (!PAINTED_TAGS.includes(element.tagName)) return true;
    return shows(element, "fill") || shownStroke(element) !== 0;
  }
  function membersOf(elements, hidden = "") {
    return (
      /** @type {SVGGraphicsElement[]} */
      elements.filter((member) => !["g", "svg", "a", "switch"].includes(member.tagName) && !member.parentElement?.closest("text" + hidden) && typeof member.getBBox === "function")
    );
  }
  function drawnBoxes(svg, { rows, cols }, cellSize) {
    const toBoard = svg.getScreenCTM()?.inverse();
    if (!toBoard) return [];
    const skipped = [GROUP_ID, NUMBERS_ID, FRAME_ID, SUDOKUPAD_LABELS_ID, HALO_LAYER_ID, ...SOLVER_LAYER_IDS];
    const boxOf = (element, half = 0) => {
      const bare = element.getBBox();
      const [x, y, width, height] = [bare.x - half, bare.y - half, bare.width + 2 * half, bare.height + 2 * half];
      const own = element.getScreenCTM();
      if (!own) return [];
      const matrix = toBoard.multiply(own);
      const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([cx, cy]) => new window.DOMPoint(cx, cy).matrixTransform(matrix));
      const xs = corners.map((c) => c.x);
      const ys = corners.map((c) => c.y);
      return [{ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }];
    };
    const inGrid = (box) => box.x + box.width / 2 >= 0 && box.x + box.width / 2 <= cols * cellSize && box.y + box.height / 2 >= 0 && box.y + box.height / 2 <= rows * cellSize;
    const gapOf = (box) => Math.min(box.x, box.y, cols * cellSize - box.x - box.width, rows * cellSize - box.y - box.height);
    const strokedBox = (shape) => boxOf(shape, STROKED_TAGS.includes(shape.tagName) ? shownStroke(shape) / 2 : 0);
    const shapesOf = (layer) => {
      const [whole] = boxOf(layer);
      if (!whole) return [];
      const gap = gapOf(whole);
      const isGrid = layer.id === GRID_LAYER_ID;
      if (gap >= 0 && isGrid) return [whole];
      const stroked = strokedIn(layer);
      const elements = gap < 0 ? allIn(layer) : stroked.filter((element) => writtenHalf(element) > gap).flatMap((element) => [element, ...allIn(element)]);
      const members = membersOf(elements, ", defs, clipPath, mask, pattern, symbol, marker");
      const widest = widestHalf(stroked);
      const boxes = (gap < 0 && members.length === 0 ? [layer] : members).flatMap((member) => {
        const bare = boxOf(member);
        if (bare.every((box) => gapOf(box) >= widest)) return bare;
        if (!drawnToBeSeen(member, layer)) return [];
        return isGrid ? bare : strokedBox(member);
      });
      return gap < 0 ? boxes : [whole, ...boxes];
    };
    return (
      /** @type {SVGGraphicsElement[]} */
      [...svg.children].filter((child) => !skipped.includes(child.id) && typeof child.getBBox === "function").flatMap((child) => {
        if (child.id !== GIVENS_LAYER_ID) return shapesOf(child);
        return membersOf(allIn(child)).flatMap((member) => strokedBox(member).filter((box) => member.tagName !== "text" || !inGrid(box)));
      })
    );
  }
  var allIn = (root) => [...root.querySelectorAll("*")];
  var strokedIn = (root) => [...root.querySelectorAll("[stroke-width]")];
  var writtenHalf = (element) => (Number.parseFloat(element.getAttribute("stroke-width") ?? "") || 0) / 2;
  var widestHalf = (elements) => elements.reduce((widest, element) => Math.max(widest, writtenHalf(element)), 0);
  function halfOuterBorder(svg) {
    const layer = svg.querySelector(`#${GRID_LAYER_ID}`);
    return layer ? widestHalf(strokedIn(layer)) : 0;
  }
  var OWN_IDS = [GROUP_ID, NUMBERS_ID, FRAME_ID];
  var SCREENSHOT_CSS = `${OWN_IDS.map((id) => `svg:not(${BOARD_SELECTOR}) #${id}`).join(", ")} { display: none; }`;
  function screenshotRule() {
    const style = document.createElementNS(SVG_NS, "style");
    style.textContent = SCREENSHOT_CSS;
    return style;
  }
  var isHidden = (element) => window.getComputedStyle(element).display === "none";
  function measuredWithoutHiddenLabels(svg, measure) {
    const hidden = (ids) => ids.flatMap((id) => [...svg.querySelectorAll(`#${id}`)]).filter(isHidden);
    const own = hidden(OWN_IDS);
    if (own.length === 0) return measure();
    const unmeasured = [...own, ...hidden([SUDOKUPAD_LABELS_ID])].flatMap((element) => [element, ...allIn(element)]);
    unmeasured.forEach((element) => Object.assign(element, { getBBox: void 0 }));
    try {
      return measure();
    } finally {
      unmeasured.forEach((element) => Reflect.deleteProperty(element, "getBBox"));
    }
  }
  function withLabelsHidden(measure) {
    const sheet = new window.CSSStyleSheet();
    sheet.replaceSync(`${OWN_IDS.map((id) => `#${id}`).join(", ")} { display: none !important; }`);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    try {
      return measure();
    } finally {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((adopted) => adopted !== sheet);
    }
  }
  function trimWithoutLabels(feature, renderer, screenshot) {
    feature.wrap(renderer, "getContentBounds", (stock, ...args) => measuredWithoutHiddenLabels(renderer.getElem(), () => stock(...args)));
    feature.wrap(screenshot, "setOption", (stock, ...args) => {
      const [key, value] = args;
      const setAll = () => {
        stock(...args);
        if (key === "trim") stock("width", screenshot.options.width);
      };
      return (key === "trim" ? value : screenshot.options.trim) ? withLabelsHidden(setAll) : setAll();
    });
  }

  // lib/slider-row.js
  var SLIDER_TRACK_REM = 0.8;
  var SLIDER_THUMB_REM = 1.1;
  var SLIDER_THUMB_RING_REM = 0.2;
  var SLIDER_ROW_HEIGHT_REM = 1.4;
  var WEDGE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 10' preserveAspectRatio='none'><polygon points='0,4.5 100,1.5 100,8.5 0,5.5' fill='${SUDOKUPAD_PURPLE}'/></svg>`;
  var WEDGE_PICTURE = `url("data:image/svg+xml,${encodeURIComponent(WEDGE_SVG)}") center / 100% 100% no-repeat`;
  var FADE_PICTURE = `linear-gradient(to right, color-mix(in srgb, ${SUDOKUPAD_PURPLE} 8%, transparent), ${SUDOKUPAD_PURPLE})`;
  var TRACK_SHAPE = `height: ${SLIDER_TRACK_REM}rem; border: none; border-radius: ${SLIDER_TRACK_REM / 2}rem;`;
  var THUMB_SHAPE = `box-sizing: border-box; width: ${SLIDER_THUMB_REM}rem; height: ${SLIDER_THUMB_REM}rem; border-radius: 50%; background: #fff; border: ${SLIDER_THUMB_RING_REM}rem solid ${SUDOKUPAD_PURPLE};`;
  function sliderRowMarkup(sliderRow, shown, { id, label, range, value }) {
    return shown ? `<div class="${sliderRow}" title="${label}"><input type="range" id="${id}" aria-label="${label}" tabindex="-1" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}"></div>` : `<div class="${sliderRow}" data-empty></div>`;
  }
  function sliderCss({ sliderRow, wedgeSlider, fadeSlider }) {
    return [
      `.${sliderRow} { display: flex; align-items: center; gap: 0.4rem; height: ${SLIDER_ROW_HEIGHT_REM}rem; }`,
      `.${sliderRow} input { flex: 1; min-width: 0; margin: 0; height: ${SLIDER_ROW_HEIGHT_REM}rem; background: transparent; outline: none; -webkit-appearance: none; appearance: none; }`,
      `.${sliderRow} input::-webkit-slider-runnable-track { ${TRACK_SHAPE} }`,
      `.${sliderRow} input::-moz-range-track { ${TRACK_SHAPE} }`,
      `#${wedgeSlider}::-webkit-slider-runnable-track { background: ${WEDGE_PICTURE}; }`,
      `#${wedgeSlider}::-moz-range-track { background: ${WEDGE_PICTURE}; }`,
      ...fadeSlider ? [`#${fadeSlider}::-webkit-slider-runnable-track { background: ${FADE_PICTURE}; }`, `#${fadeSlider}::-moz-range-track { background: ${FADE_PICTURE}; }`] : [],
      `.${sliderRow} input::-webkit-slider-thumb { -webkit-appearance: none; margin-top: ${rem((SLIDER_TRACK_REM - SLIDER_THUMB_REM) / 2)}rem; ${THUMB_SHAPE} }`,
      `.${sliderRow} input::-moz-range-thumb { ${THUMB_SHAPE} }`
    ];
  }
  function installSliderGuards(sliders, doc = document, win = window) {
    doc.addEventListener("mousemove", (event) => {
      if (
        /** @type {Element} */
        event.target.closest(sliders)
      ) event.stopPropagation();
    }, true);
    doc.addEventListener("mousedown", (event) => {
      if (
        /** @type {Element} */
        event.target.closest(sliders)
      ) event.stopPropagation();
    });
    win.addEventListener("pointerup", () => {
      const focused = (
        /** @type {HTMLElement | null} */
        doc.activeElement
      );
      if (focused && focused.matches(`${sliders} input`)) focused.blur();
    }, true);
  }

  // lib/store.js
  var STORE_VERSION = 0;
  var UNREADABLE_SUFFIX = "_unreadable";
  var isEnvelope = (raw) => isPlainObject(raw) && Number.isInteger(raw.v) && Object.hasOwn(raw, "data") && Object.keys(raw).length === 2;
  var slotName = (key, n) => key + UNREADABLE_SUFFIX + (n === 1 ? "" : n);
  var KEPT_SLOT = new RegExp(`${UNREADABLE_SUFFIX}\\d*$`);
  function keptSlot(store, key, raw) {
    const same = JSON.stringify(raw);
    for (let n = 1; ; n++) {
      const slot = slotName(key, n);
      const held = store.getData(slot);
      if (held === null || JSON.stringify(held) === same) return { slot, copied: held === null };
    }
  }
  function readSaved(raw, read) {
    if (isEnvelope(raw) && raw.v > STORE_VERSION) throw new Error(`it was saved by a later version (version ${raw.v})`);
    const value = read(isEnvelope(raw) ? raw.data : raw);
    if (value === void 0) throw new Error("its reader refused it");
    return value;
  }
  function loadEnveloped(store, { key, read }) {
    const raw = store.getData(key);
    if (raw === null) return { value: void 0 };
    try {
      return { value: readSaved(raw, read) };
    } catch (error) {
      const unreadable = error.message || String(error) || "its reader threw";
      const { slot, copied } = keptSlot(store, key, raw);
      if (copied) {
        if (store.keep) store.keep(slot, raw);
        else store.setData(slot, raw);
        if (store.getData(slot) === null) return { value: void 0, unreadable };
        console.warn(`${key}: the saved value could not be read (${unreadable}); it is kept under ${slot}`);
      }
      return { value: void 0, unreadable, slot };
    }
  }
  var puzzleKey = (puzzleId, href) => String(puzzleId || href);
  var currentPuzzleKey = () => puzzleKey(Framework.app.puzzle.puzzleId, window.location.href);
  function saveEnveloped(store, key, data) {
    const envelope = { v: STORE_VERSION, data };
    if (JSON.stringify(store.getData(key)) === JSON.stringify(envelope)) return;
    store.setData(key, envelope);
  }

  // lib/puzzle-index.js
  var KEPT_PUZZLES = 50;
  function readIndex(saved) {
    if (saved === null || saved === void 0) return [];
    if (!Array.isArray(saved) || !saved.every((key) => typeof key === "string")) throw new Error(`the saved index is not a list of puzzle keys: ${JSON.stringify(saved).slice(0, 200)}`);
    return saved;
  }
  function touchIndex(index, key) {
    const next = index.filter((k) => k !== key).concat(key);
    return { index: next.slice(-KEPT_PUZZLES), dropped: next.slice(0, Math.max(0, next.length - KEPT_PUZZLES)) };
  }
  var landed = (store, key, value) => {
    const saved = store.getData(key);
    return saved !== null && JSON.stringify(readSaved(saved, (data) => data)) === JSON.stringify(value);
  };
  var dataKeyOf = (kind, puzzle) => kind.prefix + puzzle;
  var readKeptIndex = (store, kind) => loadEnveloped(store, { key: kind.indexKey, read: readIndex }).value ?? [];
  var forgetData = (store, kind, puzzle) => kind.forget ? kind.forget(store, puzzle) : store.removeData(dataKeyOf(kind, puzzle));
  function moveIndexed(store, kind, index, key) {
    const touched = touchIndex(index, key);
    if (JSON.stringify(touched.index) !== JSON.stringify(index)) store.setData(kind.indexKey, touched.index);
    if (!landed(store, kind.indexKey, touched.index)) return;
    for (const dropped of touched.dropped) forgetData(store, kind, dropped);
  }
  function writeAt(store, kind, index, key, dataKey, value, write) {
    write(dataKey, value);
    if (!landed(store, dataKey, value)) return;
    moveIndexed(store, kind, index, key);
  }
  var loadIndexed = (store, kind, puzzle) => loadEnveloped(store, { key: dataKeyOf(kind, puzzle), read: kind.read }).value;
  var saveIndexed = (store, kind, puzzle, value) => writeAt(store, kind, readKeptIndex(store, kind), puzzle, dataKeyOf(kind, puzzle), value, (key, data) => saveEnveloped(store, key, data));
  function forgetIndexed(store, kind, puzzle) {
    if (store.getData(dataKeyOf(kind, puzzle)) !== null) forgetData(store, kind, puzzle);
    const index = readKeptIndex(store, kind);
    const rest = index.filter((key) => key !== puzzle);
    if (rest.length === index.length) return;
    if (rest.length > 0) store.setData(kind.indexKey, rest);
    else store.removeData(kind.indexKey);
  }

  // src/adjustable-grid-labels/saved.js
  var KEY_PREFIX = "AdjustableGridLabels_";
  var PICK_PREFIX = `${KEY_PREFIX}pick_`;
  var PICK_INDEX_KEY = `${KEY_PREFIX}pickIndex`;
  var RANGE_PREFIX = `${KEY_PREFIX}range_`;
  var RANGE_INDEX_KEY = `${KEY_PREFIX}rangeIndex`;
  var isGridIndex = (n) => Number.isInteger(n) && n >= 0;
  var savedPick = (data) => isPlainObject(data) && Object.keys(data).length === 2 && isGridIndex(data.row) && isGridIndex(data.col) ? { row: data.row, col: data.col } : void 0;
  var RANGE_KEYS = ["row1", "col1", "row2", "col2"];
  var savedLabelledRange = (data) => isPlainObject(data) && Object.keys(data).length === 4 && RANGE_KEYS.every((key) => isGridIndex(data[key])) && data.row1 <= data.row2 && data.col1 <= data.col2 ? Object.fromEntries(RANGE_KEYS.map((key) => [key, data[key]])) : void 0;
  var PICK_KIND = { prefix: PICK_PREFIX, indexKey: PICK_INDEX_KEY, read: savedPick };
  var LABELLED_KIND = { prefix: RANGE_PREFIX, indexKey: RANGE_INDEX_KEY, read: savedLabelledRange };
  var loadPick = (store, puzzle) => loadIndexed(store, PICK_KIND, puzzle);
  var savePick = (store, puzzle, pick) => saveIndexed(store, PICK_KIND, puzzle, pick);
  var forgetPick = (store, puzzle) => forgetIndexed(store, PICK_KIND, puzzle);
  var loadLabelledRange = (store, puzzle) => loadIndexed(store, LABELLED_KIND, puzzle);
  var saveLabelledRange = (store, puzzle, range) => saveIndexed(store, LABELLED_KIND, puzzle, range);
  var forgetLabelledRange = (store, puzzle) => forgetIndexed(store, LABELLED_KIND, puzzle);
  var PENPA_LABEL_REM = 2;
  var SIZE_RANGE = { min: 20, max: 120, step: 5 };
  var DEFAULT_SIZE = 60;
  var OLD_MAX_SIZE = 200;
  var savedOldSize = (data) => Number.isInteger(data) && data > SIZE_RANGE.max && data <= OLD_MAX_SIZE && data % 10 === 0;
  var savedInRange = (data) => Number.isInteger(data) && data >= SIZE_RANGE.min && data <= SIZE_RANGE.max && (data - SIZE_RANGE.min) % SIZE_RANGE.step === 0;
  var savedSize = (data) => savedOldSize(data) ? SIZE_RANGE.max : savedInRange(data) ? data : void 0;
  var savedColor = (data) => data === "" ? "" : savedHex(data);
  var QUIET_COLOR = "quiet";
  var QUIET_GRAY = "#8a8a8a";
  var savedLabelColor = (data) => data === QUIET_COLOR ? QUIET_COLOR : savedColor(data);
  var ENVELOPE = { load: loadEnveloped, save: saveEnveloped };
  var SIDE_CHOICES = [2, 4];
  var savedSides = oneOf(SIDE_CHOICES);
  var sidesOn = (count) => ({ top: true, left: true, bottom: count === 4, right: count === 4 });
  var SIDES_KEY = `${KEY_PREFIX}sides`;
  var FRAME_CHOICES = ["dark", "light"];
  var savedFrame = oneOf(FRAME_CHOICES);
  var BAND_BLENDED = "#ffffff";
  var SETTING_ROWS = [
    { name: "show", key: `${KEY_PREFIX}show`, read: savedBoolean, fallback: true },
    { name: "sides", key: SIDES_KEY, read: savedSides, fallback: 2 },
    { name: "size", key: `${KEY_PREFIX}fontSize`, read: savedSize, fallback: DEFAULT_SIZE },
    { name: "color", key: `${KEY_PREFIX}color`, read: savedLabelColor, fallback: QUIET_COLOR },
    { name: "bold", key: `${KEY_PREFIX}bold`, read: savedBoolean, fallback: false },
    // Highlight on hover's old key, so a saved choice carries over.
    { name: "highlight", key: `${KEY_PREFIX}highlight`, read: savedBoolean, fallback: true },
    { name: "nameSelected", key: `${KEY_PREFIX}nameSelected`, read: savedBoolean, fallback: false },
    { name: "letters", key: `${KEY_PREFIX}letters`, read: savedBoolean, fallback: false },
    { name: "frame", key: `${KEY_PREFIX}frame`, read: savedFrame, fallback: "dark" },
    { name: "band", key: `${KEY_PREFIX}bandColor`, read: savedHex, fallback: BAND_BLENDED },
    { name: "highlightColor", key: `${KEY_PREFIX}highlightColor`, read: savedColor, fallback: "" }
  ].map((row) => ({ ...row, envelope: ENVELOPE }));
  var OPTION_NAMES = { bold: "Bold", highlight: "Highlight selected rows and columns", nameSelected: "Name selected cells in the top-left corner", letters: "Letters for the labels before 1" };
  var settingsTable = settingsOf(SETTING_ROWS);
  var DEFAULT_SETTINGS = settingsTable.defaults;
  var { read: readSettings, saveChanged: saveChangedSettings, readers: READERS, copied: copiedSettings } = settingsTable;
  var OLD_SIDE_KEYS = SIDES.map((side) => KEY_PREFIX + side);
  var sidesFromOld = (isOn) => SIDES.every(isOn) ? 4 : 2;
  function moveSides(store) {
    if (!OLD_SIDE_KEYS.some((key) => store.getData(key) != null)) return false;
    if (store.getData(SIDES_KEY) != null) return true;
    const row = SETTING_ROWS.find((one) => one.key === SIDES_KEY);
    const on = Object.fromEntries(SIDES.map((side) => [side, loadEnveloped(store, { key: KEY_PREFIX + side, read: savedBoolean }).value ?? true]));
    const chosen = sidesFromOld((side) => on[side]);
    saveRow(store, row, chosen);
    return chosen === row.fallback || loadEnveloped(store, row).value === chosen;
  }
  var dropOldSides = (store) => OLD_SIDE_KEYS.forEach((key) => store.removeData(key));
  var LOOK_KEY = `${KEY_PREFIX}quietDefaults`;
  var EARLIER_LOOK = { sides: 4, size: 100, color: "", bold: true, band: "#e4e1d8" };
  var EARLIER_KEYS = [...tableKeys(SETTING_ROWS).flatMap((key) => [key, `${key}_unreadable`]), ...OLD_SIDE_KEYS, PICK_INDEX_KEY, RANGE_INDEX_KEY];
  function neverChosen(store, row) {
    const { value, unreadable, slot } = loadEnveloped(store, row);
    return value === void 0 && (unreadable === void 0 || slot !== void 0);
  }
  function upgradeSaved(store) {
    const holds = (key) => store.getData(key) != null;
    const earlier = !holds(LOOK_KEY) && EARLIER_KEYS.some(holds);
    const hadOldSides = OLD_SIDE_KEYS.some(holds);
    const sidesSaved = moveSides(store);
    if (earlier) {
      const rows = SETTING_ROWS.filter((row) => row.name in EARLIER_LOOK && !(hadOldSides && row.name === "sides"));
      rows.filter((row) => neverChosen(store, row)).forEach((row) => saveRow(store, row, EARLIER_LOOK[row.name]));
      if (!rows.every((row) => loadEnveloped(store, row).value !== void 0)) return;
    }
    saveEnveloped(store, LOOK_KEY, true);
    if (sidesSaved && loadEnveloped(store, { key: LOOK_KEY, read: Boolean }).value === true) dropOldSides(store);
  }
  function upgradedSides(data) {
    if (!OLD_SIDE_KEYS.some((key) => key in data)) return data;
    const rest = Object.fromEntries(Object.entries(data).filter(([key]) => !OLD_SIDE_KEYS.includes(key)));
    if (SIDES_KEY in rest) return rest;
    const malformed = OLD_SIDE_KEYS.find((key) => key in data && typeof data[key] !== "boolean");
    return { ...rest, [SIDES_KEY]: malformed ? data[malformed] ?? null : sidesFromOld((side) => data[KEY_PREFIX + side] !== false) };
  }

  // src/adjustable-grid-labels/look.js
  var RUN_CLASS = `${CLASS_PREFIX}run`;
  var FRAMED_CLASS = `${CLASS_PREFIX}framed`;
  var PAGE_COLOR = `var(${DARK_PAGE_COLOR_VAR})`;
  var NUMBERS_ON_DARK = "#f3f4f6";
  var darkFrame = ({ frame }, darkPageOn) => darkPageOn && frame === "dark";
  var NUMBERS_ON_LIGHT_FRAME = "#222222";
  var fixedNumbers = (settings, darkPageOn) => darkFrame(settings, darkPageOn) ? NUMBERS_ON_DARK : settings.color === QUIET_COLOR ? QUIET_GRAY : darkPageOn ? NUMBERS_ON_LIGHT_FRAME : null;
  var SELECTION_TINT = { ink: [17, 24, 39], alpha: 0.08 };
  var SELECTION_TINT_DARK_PAGE = { ink: [255, 255, 255], alpha: 0.15 };
  var tintFill = ({ ink, alpha }) => `rgba(${ink.join(", ")}, ${alpha})`;
  var SELECTION_FILL = tintFill(SELECTION_TINT);
  var SELECTION_FILL_DARK_PAGE = tintFill(SELECTION_TINT_DARK_PAGE);
  var highlightFill = (settings, darkPageOn) => settings.highlightColor || (darkFrame(settings, darkPageOn) ? SELECTION_FILL_DARK_PAGE : SELECTION_FILL);
  function shownHighlight(settings, darkPageOn, pageColor = "") {
    if (settings.highlightColor) return settings.highlightColor;
    const onDarkFrame = darkFrame(settings, darkPageOn);
    const under = parseColor(onDarkFrame ? pageColor : settings.band);
    const { ink, alpha } = onDarkFrame ? SELECTION_TINT_DARK_PAGE : SELECTION_TINT;
    return toHex(under.map((channel, i) => channel + (ink[i] - channel) * alpha));
  }
  var buildCss = (settings, darkPageOn = false) => {
    const { size, color, bold, band } = settings;
    const onDarkFrame = darkFrame(settings, darkPageOn);
    return [
      `#${NUMBERS_ID} text { font-size: ${rem(PENPA_LABEL_REM * size / 100)}rem; font-weight: ${bold ? "bold" : "normal"}; font-variant-numeric: tabular-nums; fill: ${savedHex(color) || fixedNumbers(settings, darkPageOn) || "currentColor"}; stroke: none !important; stroke-width: 0 !important; paint-order: normal !important; }`,
      `#${GROUP_ID} rect { fill: ${onDarkFrame ? PAGE_COLOR : band}; }`,
      `#${GROUP_ID} feFlood { flood-color: ${onDarkFrame ? PAGE_COLOR : band}; }`,
      // More specific than Dark Page's own rule for the box (the `:not` adds an id for that alone), whichever script's style comes last; no `:has()`, which made the browser
      // restyle the page for every mark (#2085). The box sits at a fraction of a pixel, and the light area's fill showed
      // through its partly covered last pixel column and row: a page-colored outline round the box covers it.
      // Not a `box-shadow`: Chromium reads no opaque area from a box drawn with one, and on a screen that smooths text it then splits the board into layers (#2362, docs/research/large-puzzle-speed.md § Dark Page with the grid labels).
      ...darkPageOn ? [`#${FRAME_ID} { fill: var(--body-bg); pointer-events: none; }`, `html body ${BOARD_SELECTOR}.${FRAMED_CLASS}:not(#${GROUP_ID}) { background-color: ${PAGE_COLOR} !important; outline: 2px solid ${PAGE_COLOR}; }`] : [],
      `#${SUDOKUPAD_LABELS_ID} { display: none !important; }`
    ].join("\n");
  };
  var BUTTON_NAME = "adjustablegridlabels";
  var BUTTON = `#control-${BUTTON_NAME}`;
  var MENU_ID = `${CLASS_PREFIX}menu`;
  var MENU = `#${MENU_ID}`;
  var ARROW = `${BUTTON} [data-role="menu"]`;
  var MENU_SIZE_ID = `${CLASS_PREFIX}menu-size`;
  var MENU_COLOR_ID = `${CLASS_PREFIX}menu-color`;
  var ROW_CLASS = `${CLASS_PREFIX}row`;
  var sizeRow = (id, name) => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">${name}</label><input type="range" id="${id}" data-setting="size" min="${SIZE_RANGE.min}" max="${SIZE_RANGE.max}" step="${SIZE_RANGE.step}"><output data-readout="size"></output></div>`;
  var MENU_SLIDER_ROW = `${CLASS_PREFIX}menu-slider`;
  var menuLookRows = (more) => `<label class="${ROW_CLASS}"><input type="color" id="${MENU_COLOR_ID}" data-setting="color" aria-label="Number color" title="Number color${more ? ". The default color is set in Settings." : ""}"><span>Number color</span></label><div class="${ROW_CLASS}"><span>Size</span>${sliderRowMarkup(MENU_SLIDER_ROW, true, { id: MENU_SIZE_ID, label: "Size", range: SIZE_RANGE, value: DEFAULT_SIZE }).replace("<input ", '<input data-setting="size" ')}<output data-readout="size"></output></div>`;
  var colorRow = (id, name, label, hint = "") => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">${label}</label><input type="color" id="${id}" data-setting="${name}"><output data-readout="${name}"></output><button type="button" data-act="default-${name}">Default color</button></div>${hint && `<small>${hint}</small>`}`;
  var FRAME_NAMES = { dark: "Dark", light: "Light" };
  var frameRow = (id) => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">Frame under Dark Page</label><select id="${id}" data-setting="frame">${FRAME_CHOICES.map((choice) => `<option value="${choice}">${FRAME_NAMES[choice]}</option>`).join("")}</select></div><small>Dark puts white numbers on the page's dark color. Light keeps the look of a normal page.</small>`;
  var numberingRow = ({ act, name, value, resetAct, resetName, changed, off }) => `<div class="${CLASS_PREFIX}line${off && ` ${CLASS_PREFIX}line-off`}"><button type="button" data-act="${act}"${off}><span>${name}</span><span class="${CLASS_PREFIX}value">${value}</span></button>` + (changed ? `<button type="button" class="${CLASS_PREFIX}reset" data-act="${resetAct}" aria-label="${resetName}" title="${resetName}"${off}>\u21BA</button>` : `<span class="${CLASS_PREFIX}reset"></span>`) + "</div>";
  function renderMenu({ show, sides }, { pickOff = false, more = true, numbering = {} } = {}) {
    const title = (text) => `<div class="${CLASS_PREFIX}menu-title">${text}</div>`;
    const radio = (count) => `<button type="button" role="menuitemradio" data-act="sides" data-sides="${count}" aria-checked="${sides === count}">${count} sides</button>`;
    const off = show && !pickOff ? "" : " disabled";
    const { r1c1 = "", r1c1Changed = false, range = "", rangeChanged = false } = numbering;
    return title("Sides") + SIDE_CHOICES.map(radio).join("") + title("Look") + menuLookRows(more) + title("Numbering") + numberingRow({ act: "pick", name: "Choose r1c1\u2026", value: r1c1, resetAct: "reset", resetName: "Reset r1c1", changed: r1c1Changed, off }) + numberingRow({ act: "pick-range", name: "Choose labelled cells\u2026", value: range, resetAct: "reset-range", resetName: "Reset labelled cells", changed: rangeChanged, off }) + (more ? `${MENU_DIVIDER_HTML}<button type="button" class="${CLASS_PREFIX}more" data-act="more">\u2699 Settings\u2026</button>` : "");
  }
  var buttonLabel = (show) => `${SCRIPT_NAME}: ${show ? "on" : "off"}`;
  var ICON_INK_VAR = "--agl-icon-ink";
  var ICON_INK = "#fff";
  var ICON_INK_ON_DARK = "#2a2a2a";
  var iconHtml = () => {
    const band = '<path data-id="band" d="M11 8H53a3 3 0 0 1 3 3V23H23V53a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3Z"/>';
    const cells = [0, 1].map((r) => [0, 1].map((c) => `<rect data-id="cell" x="${26 + c * 15}" y="${26 + r * 15}" width="15" height="15"/>`).join("")).join("");
    const across = [0, 1].map((i) => `<text x="${33.5 + i * 15}" y="20">${i + 1}</text>`).join("");
    const down = [0, 1].map((i) => `<text x="15.5" y="${37.5 + i * 15}">${i + 1}</text>`).join("");
    return `<div class="icon" style="position:relative"><svg viewBox="0 0 64 64" overflow="visible" xmlns="http://www.w3.org/2000/svg"><g fill="currentColor">${band}</g><g fill="none" stroke="currentColor" stroke-width="2" opacity=".55">${cells}</g><g style="fill:var(${ICON_INK_VAR},${ICON_INK});font:900 12px sans-serif" text-anchor="middle">${across}${down}</g></svg>` + buttonSwitchHtml(false) + arrowBoxHtml(`${SCRIPT_NAME} menu`, "Sides and row 1, column 1") + "</div>";
  };
  var ROW_HIDDEN = `${CLASS_PREFIX}row-hidden`;
  var DIALOG_ID = `${CLASS_PREFIX}dialog`;
  var FOOTER_BUTTON = `.dialog:has(#${DIALOG_ID}) .dialog-options button`;
  var ROW_BUTTON = `#${DIALOG_ID} .${ROW_CLASS} button`;
  var ROW_BUTTON_RULES = dialogShellCss(DIALOG_ID).split("\n").filter((rule) => rule.startsWith(FOOTER_BUTTON) && !rule.startsWith(`${FOOTER_BUTTON}[`)).map((rule) => ROW_BUTTON + rule.slice(FOOTER_BUTTON.length));
  var DIALOG_CSS = [
    // Close rows: the labels behind the dialog follow the draft, and a taller dialog would cover them.
    `#${DIALOG_ID} .${CLASS_PREFIX}option { margin: 2px 0; }`,
    `#${DIALOG_ID} .${ROW_CLASS} { display: flex; align-items: center; gap: 18px; margin: 2px 0; }`,
    `#${DIALOG_ID} .${ROW_CLASS} + small { margin: -2px 0 4px; }`,
    `#${DIALOG_ID} .${ROW_HIDDEN}, #${DIALOG_ID} .${ROW_HIDDEN} + small { visibility: hidden; }`,
    // One width for the rows' names, so the slider and the color input start in one column.
    `#${DIALOG_ID} .${CLASS_PREFIX}row-name { flex: none; width: 11em; }`,
    `#${DIALOG_ID} .${ROW_CLASS} input[type=range] { flex: none; width: 180px; }`,
    ...ROW_BUTTON_RULES,
    `${ROW_BUTTON} { padding: 0 18px !important; height: 30px !important; line-height: 28px !important; }`,
    `${ROW_BUTTON}:disabled { opacity: .45; cursor: default; background: ${DIALOG_BUTTON_FACE} !important; box-shadow: none !important; }`
  ].join("\n");

  // src/adjustable-grid-labels/dialog.js
  var DIALOG_STYLE_ID = `${DIALOG_ID}-style`;
  var SIZE_ID = `${CLASS_PREFIX}size`;
  var COLOR_ID = `${CLASS_PREFIX}color`;
  var FRAME_SELECT_ID = `${CLASS_PREFIX}frame-select`;
  var BAND_COLOR_ID = `${CLASS_PREFIX}band-color`;
  var HIGHLIGHT_COLOR_ID = `${CLASS_PREFIX}highlight-color`;
  var checkbox = (name, text, hint = "") => `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-setting="${name}"><span>${text}${hint && `<small>${hint}</small>`}</span></label>`;
  var dialogBody = (hasDarkPage) => sizeRow(SIZE_ID, "Size") + colorRow(COLOR_ID, "color", "Number color") + checkbox("bold", OPTION_NAMES.bold) + (hasDarkPage ? frameRow(FRAME_SELECT_ID) : "") + colorRow(BAND_COLOR_ID, "band", "Band color") + checkbox("highlight", OPTION_NAMES.highlight) + colorRow(HIGHLIGHT_COLOR_ID, "highlightColor", "Highlight color", "Band tint shades the strip behind the numbers.") + checkbox("nameSelected", OPTION_NAMES.nameSelected) + checkbox("letters", OPTION_NAMES.letters, "Rows and columns before 1 read A, B instead of -1, 0. A lone 0 stays 0.");
  var unchosenColor = (values) => {
    const fixed = fixedNumbers(values, darkPage());
    if (fixed) return fixed;
    const rgb = parseColor(window.getComputedStyle(document.body).color);
    return rgb ? toHex(rgb) : "#000000";
  };
  var COLOR_SHOWN = {
    color: (values) => ({ value: savedHex(values.color) || unchosenColor(values), readout: savedHex(values.color) || (values.color === QUIET_COLOR ? "default" : "page text color"), unset: values.color === DEFAULT_SETTINGS.color }),
    band: (values) => ({ value: values.band, readout: values.band === DEFAULT_SETTINGS.band ? "default" : values.band, unset: values.band === DEFAULT_SETTINGS.band }),
    highlightColor: (values) => ({ value: shownHighlight(values, darkPage(), darkPageColor()), readout: values.highlightColor || "band tint", unset: !values.highlightColor })
  };
  function drawControl(root, name, values) {
    const field = (
      /** @type {HTMLInputElement} */
      root.querySelector(`[data-setting="${name}"]`)
    );
    const readout = root.querySelector(`[data-readout="${name}"]`);
    if (name === "size") {
      field.value = String(values.size);
      readout.textContent = `${values.size}%`;
    } else {
      const shown = COLOR_SHOWN[name](values);
      field.value = shown.value;
      if (readout) readout.textContent = shown.readout;
      const unset = (
        /** @type {HTMLButtonElement | null} */
        root.querySelector(`[data-act="default-${name}"]`)
      );
      if (unset) unset.disabled = shown.unset;
    }
  }
  var controlValue = (target) => target.dataset.setting === "size" ? Number(target.value) : target.type === "checkbox" ? target.checked : target.value;
  function createDialog({ guard, version, settingsEntry, saved, store, current, apply, preview, restoreSaved }) {
    const dialogs = guard.dialogsFor(settingsEntry);
    function open() {
      const { draft, changed, snapshot, save, restore, paste, copyPaste } = settingsDraft({ table: settingsTable, store, current, apply, show: (name) => drawDraft[name]?.(), runInDialog: (read) => saved.runInDialog(read) });
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX,
        name: SCRIPT_NAME,
        version,
        detailsPage: "adjustable-grid-labels.html",
        off: guard.off,
        bodyId: DIALOG_ID,
        styleId: DIALOG_STYLE_ID,
        css: DIALOG_CSS,
        changed,
        onClosed: restoreSaved,
        snapshot,
        feature: settingsEntry,
        save,
        copyPaste: { ...copyPaste, upgrade: upgradedSides, apply: (values) => {
          paste(values);
          previewDraft();
        } },
        restore: () => {
          restore();
          previewDraft();
        }
      });
      if (!body) return;
      body.innerHTML = dialogBody(darkPageColor() !== "");
      const previewDraft = () => preview({ ...draft });
      const drawBox = (name, get) => {
        const box = (
          /** @type {HTMLInputElement} */
          body.querySelector(`[data-setting="${name}"]`)
        );
        box.checked = get();
      };
      const drawDraft = {
        size: () => drawControl(body, "size", draft),
        color: () => drawControl(body, "color", draft),
        // The unset highlight's swatch is its tint over the band.
        band: () => {
          drawControl(body, "band", draft);
          drawDraft.highlightColor();
        },
        highlightColor: () => drawControl(body, "highlightColor", draft),
        // The frame sets what the unset color and the unset highlight color show.
        frame: () => {
          const choice = (
            /** @type {HTMLSelectElement | null} */
            body.querySelector('[data-setting="frame"]')
          );
          if (choice) choice.value = draft.frame;
          drawDraft.color();
          drawDraft.highlightColor();
        }
      };
      for (const name of ["bold", "nameSelected", "letters"]) drawDraft[name] = () => drawBox(name, () => draft[name]);
      drawDraft.highlight = () => {
        drawBox("highlight", () => draft.highlight);
        body.querySelector('[data-setting="highlightColor"]').closest(`.${ROW_CLASS}`).classList.toggle(ROW_HIDDEN, !draft.highlight);
      };
      SETTING_ROWS.forEach((row) => drawDraft[row.name]?.());
      body.addEventListener("click", settingsEntry.bind((event) => {
        const name = event.target.closest('[data-act^="default-"]')?.dataset.act.slice("default-".length);
        if (!name) return;
        draft[name] = DEFAULT_SETTINGS[name];
        drawDraft[name]();
        previewDraft();
      }));
      body.addEventListener("input", settingsEntry.bind((event) => {
        const name = event.target.dataset.setting;
        if (!name) return;
        draft[name] = controlValue(event.target);
        drawDraft[name]?.();
        previewDraft();
      }));
    }
    return { open, dialogs };
  }

  // src/adjustable-grid-labels/pick.js
  var PICK_CLASS = `${CLASS_PREFIX}picking`;
  var PICK_LINE_ID = `${CLASS_PREFIX}pick-line`;
  var PICK_STYLE_ID = `${CLASS_PREFIX}pick-style`;
  var SHADE_CLASS = `${CLASS_PREFIX}shade`;
  var INK = "#1d1b26";
  var CANCEL_NOTE = "Esc or a click elsewhere cancels.";
  var PICK_CSS = [
    `html.${PICK_CLASS} ${BOARD_SELECTOR}, html.${PICK_CLASS} ${BOARD_SELECTOR} * { cursor: crosshair !important; }`,
    `#${PICK_LINE_ID} { ${NOTICE_BAR_CSS} background: #fff3bf; color: ${INK}; position: fixed; top: 8px; left: 50%; transform: translateX(-50%); width: max-content; max-width: 100vw; box-sizing: border-box; z-index: 10000; pointer-events: none; padding: 6px 14px; }`,
    // The group's id outranks the bands' fill, a rule on every rect in it.
    `#${GROUP_ID} .${SHADE_CLASS} { fill: ${SUDOKUPAD_PURPLE}; fill-opacity: .3; stroke: ${SUDOKUPAD_PURPLE}; stroke-width: 3px; pointer-events: none; }`
  ].join("\n");
  function createPickMode({ feature, store, cellUnder, redraw }) {
    const PICKS = {
      pick: { renumbers: true, asks: [`Click the cell that is row 1, column 1. ${CANCEL_NOTE}`], save: ([cell]) => savePick(store, currentPuzzleKey(), cell) },
      "pick-range": {
        asks: [`Click the first labelled cell. ${CANCEL_NOTE}`, `Click the last labelled cell. ${CANCEL_NOTE}`],
        save: ([one, other]) => saveLabelledRange(store, currentPuzzleKey(), rangeOfCells(one, other))
      }
    };
    let endPick = null;
    let picking = null;
    function placeLine() {
      const labelBox = document.getElementById(GROUP_ID)?.getBoundingClientRect();
      if (!picking || !labelBox) return;
      const { line } = picking;
      line.style.left = `${Math.max(line.offsetWidth / 2, labelBox.left + labelBox.width / 2)}px`;
      line.style.top = `${Math.max(0, labelBox.top - line.offsetHeight)}px`;
    }
    function paint() {
      const group = document.getElementById(GROUP_ID);
      if (!picking || !group) return;
      group.querySelector(`.${SHADE_CLASS}`)?.remove();
      const { cells: [first], hover } = picking;
      const from = first ?? hover;
      if (from) {
        const size = Framework.app.svgRenderer.constructor.CellSize;
        const { row1, col1, row2, col2 } = rangeOfCells(from, hover ?? from);
        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("class", SHADE_CLASS);
        for (const [name, value] of Object.entries({ x: col1 * size, y: row1 * size, width: (col2 - col1 + 1) * size, height: (row2 - row1 + 1) * size })) rect.setAttribute(name, String(value));
        group.append(rect);
      }
    }
    const countFrom = () => picking?.renumbers && picking.hover ? picking.hover : null;
    function start(act) {
      if (endPick) return;
      const { asks, renumbers, save } = PICKS[act];
      const cells = [];
      const releaseClaim = claimPress();
      document.documentElement.classList.add(PICK_CLASS);
      writeStyle(PICK_STYLE_ID, PICK_CSS);
      const line = document.createElement("div");
      line.id = PICK_LINE_ID;
      line.textContent = asks[0];
      document.body.appendChild(line);
      picking = { renumbers, cells, hover: null, line };
      let frame = 0;
      const follow = feature.bind(() => {
        placeLine();
        frame = window.requestAnimationFrame(follow);
      }, () => finish());
      const finish = () => {
        if (!picking) return;
        picking = null;
        window.cancelAnimationFrame(frame);
        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerdown", onPickPress, true);
        window.removeEventListener("keydown", onKey, true);
        document.documentElement.classList.remove(PICK_CLASS);
        document.getElementById(PICK_STYLE_ID)?.remove();
        line.remove();
        releaseClaim();
        endPick = null;
        redraw();
      };
      const onMove = feature.bind((event) => {
        const cell = cellUnder(event);
        if (!picking || cell?.row === picking.hover?.row && cell?.col === picking.hover?.col) return;
        picking.hover = cell;
        if (picking.renumbers) redraw();
        else paint();
      }, () => finish());
      const onPickPress = feature.bind((event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        let over = true;
        try {
          const cell = event.button === PRIMARY_BUTTON ? cellUnder(event) : null;
          if (!cell) return;
          cells.push(cell);
          over = cells.length === asks.length;
          if (over) save(cells);
          else line.textContent = asks[cells.length];
        } finally {
          if (over) finish();
          dropUntilPressEnds(["click"]);
        }
      }, () => {
        finish();
      });
      const onKey = (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopImmediatePropagation();
        finish();
      };
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerdown", onPickPress, true);
      window.addEventListener("keydown", onKey, true);
      endPick = finish;
      follow();
    }
    return { start, end: () => endPick?.(), paint, countFrom };
  }

  // src/adjustable-grid-labels/selection.js
  var SELECTION_ACTS = ["select", "deselect", "undo", "redo"];
  var PEN_TOOL = "pen";
  var NO_PRESS = { pressed: null, tool: null };
  var followsAct = (pen, type) => pen && type === "pen" || SELECTION_ACTS.includes(
    /** @type {string} */
    type
  );
  function nextPress(last, event) {
    switch (event.kind) {
      case "press":
        return { pressed: event.spot, tool: event.tool };
      case "forget":
        return { ...last, pressed: null };
      case "tool":
        return event.held || event.tool === last.tool ? last : { ...last, pressed: null };
      case "act":
        if (event.pen && event.type === "pen") return event.spot ? { ...last, pressed: event.spot } : last;
        if (SELECTION_ACTS.includes(
          /** @type {string} */
          event.type
        )) return event.type === "select" && event.inGroup !== true || !event.pen ? { ...last, pressed: null } : last;
        return last;
      default:
        return last;
    }
  }
  function createSelection({ feature, app, settings, bands, drawnLabels, isDark, cellUnder }) {
    let following = false;
    let last = NO_PRESS;
    const PRESS_OPTIONS = { capture: true, passive: true };
    function highlightedCells() {
      const { selectedCells } = app().puzzle;
      if (selectedCells.length > 0) return selectedCells;
      return last.pressed ? cellsTouching(last.pressed, app().puzzle) : [];
    }
    function paintName(numbers, cells, label) {
      const box = cornerBox(bands());
      if (!box) return;
      const fontSize = Number.parseFloat(window.getComputedStyle(label).fontSize);
      const placed = cornerName(cellsName(cells, drawnLabels()), box, fontSize, inkReader(label, "bold"));
      if (!placed) return;
      const name = document.createElementNS(SVG_NS, "text");
      name.setAttribute("class", GRID_LABELS_NAME_CLASS);
      name.setAttribute("x", String(placed.x));
      name.setAttribute(
        "y",
        /** @type {any} */
        placed.y
      );
      name.style.textAnchor = "start";
      name.style.dominantBaseline = "alphabetic";
      name.style.fontSize = `${placed.size}px`;
      name.style.fontWeight = "bold";
      name.style.pointerEvents = "none";
      name.textContent = placed.text;
      numbers.append(name);
    }
    function paint() {
      const group = document.getElementById(GROUP_ID);
      const numbers = document.getElementById(NUMBERS_ID);
      if (!group || !numbers) return;
      for (const painted of [...group.querySelectorAll(`.${GRID_LABELS_BAND_CLASS}`), ...numbers.querySelectorAll(`.${GRID_LABELS_NAME_CLASS}`)]) painted.remove();
      const firstNumber = numbers.querySelector("text");
      if (!following || !firstNumber) return;
      const cells = highlightedCells();
      const shown = settings();
      if (shown.highlight) {
        const fill = highlightFill(shown, isDark());
        group.append(...selectionBands(cells, Framework.app.svgRenderer.constructor.CellSize, bands(), drawnLabels()).map(({ x, y, width, height }) => {
          const band = document.createElementNS(SVG_NS, "rect");
          band.setAttribute("class", GRID_LABELS_BAND_CLASS);
          for (const [name, value] of Object.entries({ x, y, width, height })) band.setAttribute(
            name,
            /** @type {any} */
            value
          );
          band.style.fill = fill;
          band.style.pointerEvents = "none";
          return band;
        }));
      }
      if (shown.nameSelected) paintName(numbers, cells, firstNumber);
    }
    const ownTool = () => app().prevTool ?? app().tool;
    function step(event) {
      last = nextPress(last, event);
      paint();
    }
    function onAct(_, action) {
      const pen = ownTool() === PEN_TOOL;
      if (!followsAct(pen, action?.type)) return;
      const puzzle = app().puzzle;
      let spot;
      if (pen && action?.type === "pen") {
        const penStart = app().tools?.[PEN_TOOL]?.currentPath?.[0];
        const [cell] = puzzle.selectedCells;
        spot = penStart ? { r: penStart.r, c: penStart.c } : cell && penSpot(cell, action.arg, puzzle.cols);
      }
      step({ kind: "act", type: action?.type, pen, inGroup: puzzle.inGroup, spot });
    }
    function onPress(event) {
      if (pressIsClaimed() || !Framework.app.svgRenderer.getElem().contains(
        /** @type {Node} */
        event.target
      )) return;
      const cell = cellUnder(event);
      step({ kind: "press", spot: cell ? cellMiddle(cell) : null, tool: ownTool() });
    }
    function onToolChange() {
      const event = (
        /** @type {PressEvent} */
        { kind: "tool", held: app().prevTool !== void 0, tool: ownTool() }
      );
      if (nextPress(last, event) !== last) step(event);
    }
    const onPuzzleLoaded = () => step({ kind: "forget" });
    const onSelectionAct = feature.bind(onAct, () => stop());
    const onBoardPress = feature.bind(onPress, () => stop());
    const onToolEnter = feature.bind(onToolChange, () => stop());
    const onLoaded = feature.bind(onPuzzleLoaded, () => stop());
    function start() {
      if (!following) {
        app().puzzle.on("act", onSelectionAct);
        app().puzzle.on("progressloaded", onLoaded);
        app().on("tool-handleToolEnter", onToolEnter);
        window.addEventListener("pointerdown", onBoardPress, PRESS_OPTIONS);
        following = true;
      }
      paint();
    }
    function stop() {
      if (following) {
        app().puzzle.off("act", onSelectionAct);
        app().puzzle.off("progressloaded", onLoaded);
        app().off("tool-handleToolEnter", onToolEnter);
        window.removeEventListener("pointerdown", onBoardPress, PRESS_OPTIONS);
        following = false;
      }
      last = NO_PRESS;
      paint();
    }
    return { paint, start, stop };
  }

  // lib/off-button.js
  var OFF_BUTTON_CLASS = "sudokupad-scripts-off";
  var OFF_BUTTON_STYLE_ID = "sudokupad-scripts-off-button";
  var OFF_BUTTON = `.${OFF_BUTTON_CLASS}[aria-disabled]:not(#sudokupad-scripts-none)`;
  var OFF_BUTTON_GRAY = "filter: grayscale(1); opacity: .35;";
  var OFF_BUTTON_CSS = [
    `${OFF_BUTTON} { color: #8a8a8a !important; cursor: default !important; box-shadow: none !important; }`,
    `${OFF_BUTTON} .icon > :not([data-role="menu"]) { ${OFF_BUTTON_GRAY} }`,
    // A button with no `.icon` holds its picture directly.
    `${OFF_BUTTON} > svg { ${OFF_BUTTON_GRAY} }`
  ].join("\n");
  function nameToolButton(button, label, offNote) {
    const off = offNote !== null;
    if (off) writeStyle(OFF_BUTTON_STYLE_ID, OFF_BUTTON_CSS, button.ownerDocument);
    const name = off ? offNote : label;
    button.title = name;
    button.setAttribute("aria-label", name);
    button.classList.toggle(OFF_BUTTON_CLASS, off);
    if (off) button.setAttribute("aria-disabled", "true");
    else button.removeAttribute("aria-disabled");
    const arrow = button.querySelector('[data-role="menu"]');
    if (off) arrow?.setAttribute("aria-disabled", "false");
    else arrow?.removeAttribute("aria-disabled");
  }

  // src/adjustable-grid-labels/page.js
  function runPage(guard, { version: scriptVersion }) {
    const { saved, labels, trim, settings: settingsEntry, pick, button, highlight } = guard.features;
    let darkNow = null;
    const isDark = () => darkNow ??= darkPage();
    let frameBreak;
    const removeFrame = () => {
      frameBreak?.remove();
      document.getElementById(FRAME_ID)?.remove();
    };
    const removeLabels = () => {
      for (const id of [GROUP_ID, NUMBERS_ID]) document.getElementById(id)?.remove();
      removeFrame();
      document.querySelector(BOARD_SELECTOR)?.classList.remove(FRAMED_CLASS);
      document.getElementById(STYLE_ID)?.remove();
      drawnExtent = void 0;
      bareView = void 0;
    };
    let settings = DEFAULT_SETTINGS;
    let savedSettings = DEFAULT_SETTINGS;
    let app;
    let labelBands = [];
    let drawnLabels = { rows: [], cols: [] };
    function drawFrame(svg, light) {
      removeFrame();
      svg.classList.toggle(FRAMED_CLASS, light !== null);
      if (light === null) return;
      const frame = document.createElementNS(SVG_NS, "rect");
      frame.id = FRAME_ID;
      for (const [name, value] of Object.entries(light)) frame.setAttribute(name, String(value));
      frameBreak ??= document.createTextNode("\n");
      svg.prepend(frameBreak, frame);
    }
    function draw() {
      if (!settings.show) return;
      const { rows, cols } = app.puzzle;
      if (!Number.isInteger(rows) || !Number.isInteger(cols)) throw new Error(`SudokuPad's puzzle has no grid size: ${rows} by ${cols}`);
      const renderer = Framework.app.svgRenderer;
      const picked = pick.run(() => loadPick(pickStore, currentPuzzleKey()));
      const r1c1 = r1c1For(app.puzzle.getMinMaxRC(), picked, { rows, cols });
      const counted = pickMode.countFrom() ?? r1c1;
      const labelling = { letters: settings.letters, range: labelledRangeIn(pick.run(() => loadLabelledRange(pickStore, currentPuzzleKey())), { rows, cols }) };
      drawnLabels = sideLabels({ rows, cols }, counted, labelling);
      const svg = renderer.getElem();
      watchForPicture();
      const group = labelGroup(svg);
      const numbers = numberGroup(svg);
      if (group.childElementCount === 0) {
        drawnExtent = void 0;
        const { x, y, width, height } = svg.viewBox.baseVal;
        bareView = { x, y, width, height };
      }
      const reach = pairedReach(drawnBoxes(svg, { rows, cols }, renderer.constructor.CellSize), { rows, cols }, renderer.constructor.CellSize);
      const probe = document.createElementNS(SVG_NS, "text");
      numbers.replaceChildren(probe);
      const inkOf = inkReader(probe);
      const cellSize = renderer.constructor.CellSize;
      const band = BAND_PER_FONT * Number.parseFloat(window.getComputedStyle(probe).fontSize);
      const sides = sidesOn(settings.sides);
      const onDarkPage = darkPage();
      const onLightFrame = onDarkPage && !darkFrame(settings, onDarkPage);
      labelBands = bandRects({ rows, cols }, cellSize, sides, band, reach, halfOuterBorder(svg), onLightFrame);
      const bands = labelBands.map(({ side, ...box }) => {
        const rect = document.createElementNS(SVG_NS, "rect");
        Object.entries(box).forEach(([name, value]) => rect.setAttribute(name, String(value)));
        return rect;
      });
      const runs = (onLightFrame ? [] : bandRuns(labelBands)).map(({ side, flood, ...ends }) => {
        const id = `${RUN_CLASS}-${side}`;
        const filter = document.createElementNS(SVG_NS, "filter");
        filter.id = id;
        filter.setAttribute("filterUnits", "userSpaceOnUse");
        filter.setAttribute("color-interpolation-filters", "sRGB");
        Object.entries(flood).forEach(([name, value]) => filter.setAttribute(
          name,
          /** @type {any} */
          value
        ));
        filter.append(document.createElementNS(SVG_NS, "feFlood"));
        const run = document.createElementNS(SVG_NS, "line");
        run.setAttribute("filter", `url(#${id})`);
        Object.entries(ends).forEach(([name, value]) => run.setAttribute(
          name,
          /** @type {any} */
          value
        ));
        return { filter, run };
      });
      const defs = runs.length > 0 ? [document.createElementNS(SVG_NS, "defs")] : [];
      defs.forEach((element) => element.append(...runs.map(({ filter }) => filter)));
      group.replaceChildren(screenshotRule(), ...defs, ...runs.map(({ run }) => run), ...bands);
      numbers.replaceChildren(...labelPlacements(drawnLabels, cellSize, labelBands, inkOf).map(({ text, x, y }) => {
        const label = document.createElementNS(SVG_NS, "text");
        label.setAttribute(
          "x",
          /** @type {any} */
          x
        );
        label.setAttribute("y", String(y));
        label.style.textAnchor = "start";
        label.style.dominantBaseline = "alphabetic";
        label.textContent = text;
        return label;
      }));
      const light = onLightFrame ? lightArea({ rows, cols }, cellSize, labelBands, reach) : frameHole({ rows, cols }, cellSize, reach);
      drawFrame(svg, onDarkPage ? light : null);
      group.setAttribute(R1C1_ROW_ATTR, r1c1.row);
      group.setAttribute(R1C1_COL_ATTR, r1c1.col);
      fitIfReaching(svg, [group, numbers]);
      highlight.run(selection.paint);
      pick.run(pickMode.paint);
    }
    const isPicture = (node) => node.nodeName === "image";
    const pictures = new window.MutationObserver(labels.bind((records) => {
      const changed = records.flatMap(({ addedNodes, removedNodes }) => [...addedNodes, ...removedNodes]).filter(isPicture);
      if (changed.length === 0) return;
      changed.forEach(framePicture);
      draw();
    }));
    function framePicture(picture) {
      const [x, y, width, height] = ["x", "y", "width", "height"].map((name) => Number(picture.getAttribute(name)));
      if (bareView && (x < bareView.x || y < bareView.y || x + width > bareView.x + bareView.width || y + height > bareView.y + bareView.height)) {
        for (const [name, value] of Object.entries(bareView)) picture.setAttribute(name, String(value));
      }
    }
    function watchForPicture() {
      const layer = document.getElementById(app.puzzle.currentPuzzle?.metadata?.bgimagetarget || "background");
      if (layer) pictures.observe(layer, { childList: true });
    }
    let bareView;
    let drawnExtent;
    function fitIfReaching(svg, groups) {
      const box = boxAround(groups.filter((group) => group.childElementCount > 0).map((group) => group.getBBox()));
      const extent = { x: rem(box.x), y: rem(box.y), width: rem(box.width), height: rem(box.height) };
      const { changed, refit } = fitDecision(drawnExtent, extent, svg.viewBox.baseVal);
      if (changed) drawnExtent = extent;
      if (refit) refitBoard();
    }
    function paintLabels() {
      const wasDrawn = Boolean(document.getElementById(GROUP_ID));
      labels.run(() => {
        if (!settings.show) return removeLabels();
        writeStyle(STYLE_ID, buildCss(settings, darkPage()));
        if (app.puzzle.currentPuzzle) draw();
      });
      if (wasDrawn && !settings.show) refitBoard();
    }
    function restoreSaved() {
      if (settings !== savedSettings) previewSettings(savedSettings);
    }
    function previewSettings(next) {
      settings = next;
      paintLabels();
      syncSelection();
    }
    const syncSelection = () => highlight.run(() => settings.show && (settings.highlight || settings.nameSelected) && !labels.off ? selection.start() : selection.stop());
    function applySettings(next) {
      settings = next;
      savedSettings = next;
      paintLabels();
      syncSelection();
      button.run(() => {
        showButtonState();
        buttonMenu.redraw();
      });
    }
    const refitBoard = () => window.dispatchEvent(new window.Event("resize"));
    function cellUnder(event) {
      const svg = Framework.app.svgRenderer.getElem();
      const toBoard = svg.getScreenCTM()?.inverse();
      if (!toBoard) return null;
      const at = new window.DOMPoint(event.clientX, event.clientY).matrixTransform(toBoard);
      return cellAtPoint(at, app.puzzle, Framework.app.svgRenderer.constructor.CellSize);
    }
    const savedStore = guard.storeFor(saved);
    const pickStore = guard.storeFor(pick);
    const selection = createSelection({ feature: highlight, app: () => app, settings: () => settings, bands: () => labelBands, drawnLabels: () => drawnLabels, isDark, cellUnder });
    const pickMode = createPickMode({ feature: pick, store: pickStore, cellUnder, redraw: () => labels.run(draw) });
    const { open: openDialog, dialogs } = createDialog({ guard, version: scriptVersion, settingsEntry, saved, store: savedStore, current: () => savedSettings, apply: applySettings, preview: previewSettings, restoreSaved });
    function saveAndApply(next, forced) {
      saveChangedSettings(savedStore, next, savedSettings, forced);
      applySettings(next);
    }
    function resetSaved(forget) {
      pick.run(() => forget(pickStore, currentPuzzleKey()));
      labels.run(() => {
        if (app.puzzle.currentPuzzle) draw();
      });
    }
    const PRESSED_CLASS = `${CLASS_PREFIX}pressed`;
    const BUTTON_STYLE_ID = `${CLASS_PREFIX}button-style`;
    const BOTTOM_ROW_STYLE_ID = `${CLASS_PREFIX}row`;
    const BUTTON_CSS = [
      `${BUTTON}.${PRESSED_CLASS} { ${PRESS_LAYER} !important; }`,
      arrowMenuCss(ARROW, MENU),
      `${MENU} { min-width: 240px; }`,
      `${MENU} .${CLASS_PREFIX}menu-title { padding: 8px 8px 4px 6px; font: 600 12px/1 sans-serif; color: ${MENU_MUTED}; }`,
      `${MENU} .${CLASS_PREFIX}menu-title:first-child { padding-top: 2px; }`,
      `${MENU} button { ${MENU_ROW_CSS}; box-sizing: border-box; width: 100%; min-width: 0; margin: 0; border: none; background: none; box-shadow: none; color: inherit; font: inherit; justify-content: flex-start; text-align: left; white-space: nowrap; cursor: pointer; }`,
      `${MENU} button:not(:disabled):hover, ${MENU} .${CLASS_PREFIX}line:not(.${CLASS_PREFIX}line-off):hover { background: ${MENU_HOVER_FILL}; }`,
      `${MENU} button:disabled { opacity: .45; cursor: default; }`,
      `${MENU} [role="menuitemradio"]::before { content: ''; flex: none; box-sizing: border-box; width: 12px; height: 12px; border: 2px solid ${SUDOKUPAD_PURPLE}; border-radius: 50%; }`,
      `${MENU} [role="menuitemradio"][aria-checked="true"] { background: ${MENU_ACTIVE_FILL}; color: ${MENU_ACTIVE_INK}; font-weight: 600; }`,
      `${MENU} [role="menuitemradio"][aria-checked="true"]::before { background: radial-gradient(${SUDOKUPAD_PURPLE} 40%, #fff 45%); }`,
      // The line takes the tint under the pointer, so a row and its reset read as one row. Only its buttons take the pointer, so the empty box of a row with no reset gives no tint.
      // No `:has()` on the line: beside another script's it made the browser restyle much of the page for every mark a big board drew.
      `${MENU} .${CLASS_PREFIX}line { display: flex; border-radius: 6px; pointer-events: none; }`,
      `${MENU} .${CLASS_PREFIX}line button { pointer-events: auto; }`,
      `${MENU} .${CLASS_PREFIX}line button:hover { background: none; }`,
      `${MENU} .${CLASS_PREFIX}line button:first-child { flex: 1; width: auto; padding-right: 0; }`,
      `${MENU} .${CLASS_PREFIX}value { margin-left: auto; padding-left: 8px; font-size: 13px; color: ${MENU_MUTED}; }`,
      `${MENU} .${CLASS_PREFIX}line .${CLASS_PREFIX}reset { flex: none; width: ${MIN_TARGET_PX}px; padding: 0; justify-content: center; color: ${SUDOKUPAD_PURPLE}; }`,
      `${MENU} .${ROW_CLASS} { ${MENU_ROW_CSS}; height: 30px; margin: 0; font: inherit; color: inherit; }`,
      `${MENU} label.${ROW_CLASS} { cursor: pointer; }`,
      ...sliderCss({ sliderRow: MENU_SLIDER_ROW, wedgeSlider: MENU_SIZE_ID }),
      `${MENU} .${MENU_SLIDER_ROW} { flex: 1; min-width: 110px; }`,
      `${MENU} .${ROW_CLASS} output { flex: none; min-width: 2.8em; font-size: 12px; color: ${MENU_MUTED}; white-space: nowrap; }`,
      `${MENU} .${ROW_CLASS} input[type=color] { flex: none; width: 18px; height: 18px; margin: 0; padding: 0; cursor: pointer; }`,
      `${MENU} button.${CLASS_PREFIX}more { ${MENU_FOOT_CSS}; height: auto; }`
    ].join("\n");
    const buttonOffNote = () => guard.offNote([labels]);
    const showButtonState = () => {
      const element = (
        /** @type {HTMLElement | null} */
        document.querySelector(BUTTON)
      );
      if (!element) return;
      const offNote = buttonOffNote();
      showButtonSwitch(element, offNote === null && Boolean(settings.show));
      if (offNote === null) element.setAttribute("aria-pressed", String(settings.show));
      else element.removeAttribute("aria-pressed");
      nameToolButton(element, buttonLabel(settings.show), offNote);
      element.style.setProperty(ICON_INK_VAR, darkPage() ? ICON_INK_ON_DARK : ICON_INK);
    };
    const menuNumbering = () => labels.run(() => {
      if (!app.puzzle.currentPuzzle) return;
      const picked = pick.run(() => loadPick(pickStore, currentPuzzleKey()));
      const range = pick.run(() => loadLabelledRange(pickStore, currentPuzzleKey()));
      return numberingOf(app.puzzle, app.puzzle.getMinMaxRC(), { picked, range, letters: savedSettings.letters });
    });
    const menuMarkup = () => renderMenu(savedSettings, { numbering: menuNumbering(), pickOff: pick.off || labels.off, more: !settingsEntry.off });
    function drawMenu(menu) {
      const focused = (
        /** @type {HTMLElement | null} */
        menu.querySelector(":focus")?.dataset.setting
      );
      menu.innerHTML = menuMarkup();
      for (const name of ["size", "color"]) drawControl(menu, name, savedSettings);
      if (focused) menu.querySelector(`[data-setting="${focused}"]`)?.focus();
    }
    const changeSettings = (changes) => saveAndApply({ ...savedSettings, ...changes });
    const RESETS = { reset: { forget: forgetPick, row: "pick" }, "reset-range": { forget: forgetLabelledRange, row: "pick-range" } };
    function resetFromMenu(item, { forget, row }) {
      const focused = document.activeElement === item;
      resetSaved(forget);
      buttonMenu.redraw();
      if (focused) document.querySelector(`${MENU} [data-act="${row}"]`)?.focus();
    }
    function menuAct(item) {
      const { act, sides } = item.dataset;
      if (act === "sides") changeSettings({ sides: Number(sides) });
      else if (RESETS[act]) resetFromMenu(item, RESETS[act]);
      else if (act === "pick" || act === "pick-range") {
        buttonMenu.close();
        pick.run(() => pickMode.start(act));
      } else {
        buttonMenu.close();
        settingsEntry.run(openDialog);
      }
    }
    const buttonMenu = arrowMenu({
      feature: button,
      button: BUTTON,
      arrow: ARROW,
      menu: MENU,
      pressedClass: PRESSED_CLASS,
      press: () => {
        if (buttonOffNote() === null) changeSettings({ show: !savedSettings.show });
      },
      draw: drawMenu,
      act: menuAct,
      // A close with no `change` puts the board back as saved.
      closed: restoreSaved
    });
    function listenForMenuControls() {
      const nameOf = (event) => event.target.closest?.(MENU) && event.target.dataset.setting;
      document.addEventListener("input", button.bind((event) => {
        const name = nameOf(event);
        if (!name) return;
        previewSettings({ ...settings, [name]: controlValue(event.target) });
        drawControl(document.querySelector(MENU), name, settings);
      }));
      document.addEventListener("change", button.bind((event) => {
        const name = nameOf(event);
        if (name) changeSettings({ [name]: controlValue(event.target) });
      }));
    }
    function installButton() {
      writeStyle(BOTTOM_ROW_STYLE_ID, BOTTOM_ROW_CSS);
      writeStyle(BUTTON_STYLE_ID, BUTTON_CSS);
      installSliderGuards(`.${MENU_SLIDER_ROW}`);
      installBottomRowButton(Framework, app, { name: BUTTON_NAME, title: buttonLabel(settings.show), content: iconHtml() });
      showButtonState();
    }
    const start = (startedApp) => {
      app = startedApp;
      const read = saved.run(() => {
        if (typeof Framework.setData === "function" && typeof Framework.removeData === "function") upgradeSaved(savedStore);
        return readSettings(savedStore);
      }, () => DEFAULT_SETTINGS);
      labels.run(() => {
        app.puzzle.on("progressloaded", labels.bind(draw));
        app.puzzle.on("start", labels.bind(() => queueMicrotask(labels.bind(draw))));
      });
      trim.whenPresent(() => trimWithoutLabels(trim, app.svgRenderer, Framework.features.screenshot));
      pick.run(() => app.puzzle.on("progressloaded", pick.bind(() => {
        const picked = loadPick(pickStore, currentPuzzleKey());
        if (picked) savePick(pickStore, currentPuzzleKey(), picked);
        const range = loadLabelledRange(pickStore, currentPuzzleKey());
        if (range) saveLabelledRange(pickStore, currentPuzzleKey(), range);
      })));
      applySettings(read);
      addSettingsEntry(dialogs, settingsEntry, { name: "adjustablegridlabels", content: SCRIPT_NAME, open: openDialog });
      button.run(() => {
        installButton();
        buttonMenu.listen();
        listenForMenuControls();
        guard.onOff(button, () => {
          showButtonState();
          buttonMenu.redraw();
        });
      });
      const followDarkPage = () => {
        darkNow = darkPage();
        watchPageStyles(() => {
          const dark = (labels.off ? button : labels).run(darkPage, () => darkNow);
          if (dark === darkNow) return;
          darkNow = dark;
          paintLabels();
          button.run(showButtonState);
        }, { attributes: true });
      };
      labels.run(followDarkPage);
      if (labels.off) button.run(followDarkPage);
    };
    labels.onSkip(() => {
      removeLabels();
      selection.stop();
    });
    pick.onSkip(pickMode.end);
    button.onSkip(() => buttonMenu.close());
    highlight.onSkip(selection.stop);
    guard.start(start);
  }

  // src/adjustable-grid-labels/adjustable-grid-labels.js
  var VERSION = "0.8.128";
  var SCRIPT_ID = "adjustable-grid-labels";
  var FEATURES = {
    saved: { label: "saved settings", needs: { "Framework.getData": "function" } },
    labels: {
      label: "labels",
      needs: {
        "Framework.app.svgRenderer.getElem": "function",
        "Framework.app.svgRenderer.constructor.CellSize": "number",
        "app.puzzle.getMinMaxRC": "function",
        "app.puzzle.on": "function"
      }
    },
    // A failure leaves a strip in a trimmed screenshot, and the labels go on.
    trim: {
      label: "screenshot trim",
      late: true,
      needs: {
        "Framework.app.svgRenderer.getElem": "function",
        "Framework.app.svgRenderer.getContentBounds": "function",
        "Framework.features.screenshot.setOption": "function"
      }
    },
    settings: settingsFeature({ saves: true }),
    // The menu's numbering rows and their resets, pick mode and the saved picks and ranges: a failure in any of them costs them only, and the labels go on from SudokuPad's rule and every row and column.
    pick: {
      label: "pick",
      needs: {
        "Framework.getData": "function",
        "Framework.setData": "function",
        "Framework.removeData": "function",
        "Framework.app.svgRenderer.getElem": "function",
        "Framework.app.svgRenderer.constructor.CellSize": "number",
        "app.puzzle.on": "function"
      }
    },
    // The bottom-row button and its menu: a failure in either costs the button only, and the labels go on.
    button: {
      label: "button",
      needs: {
        "Framework.addControlButton": "function",
        "Framework.setData": "function",
        "Framework.removeData": "function",
        "app.refreshControls": "function"
      },
      onSkip: () => document.querySelector(BUTTON)?.remove()
    },
    // The band behind the selected cells' row and column labels: a failure in it costs the highlight and the corner name only, and the labels go on.
    highlight: {
      label: "selection highlight",
      needs: {
        "Framework.app.svgRenderer.getElem": "function",
        "Framework.app.svgRenderer.constructor.CellSize": "number",
        "app.puzzle.on": "function",
        "app.puzzle.off": "function",
        "app.puzzle.selectedCells": "array",
        "app.on": "function",
        "app.off": "function"
      }
    }
  };
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  var SETTING_KEYS = tableKeys(SETTING_ROWS);
  launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { version: VERSION })));
  return __toCommonJS(adjustable_grid_labels_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
