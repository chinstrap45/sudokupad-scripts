// ==UserScript==
// @name         SudokuPad Auto Rules Resizer
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.7.165
// @author       ChinStrap
// @description  Makes room for a puzzle's rules in landscape before it shrinks their text. You can also resize them by hand.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/auto-rules-resizer.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/auto-rules-resizer.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/auto-rules-resizer.user.js
// ==/UserScript==

// Credit: Auto Rules Resizer grew from Nell Gwyn's SudokuPad-ResizeRules 0.1.5. It takes from that script:
//   - the two drag corners and the way each grows the pane (top-right grows it right and up, bottom-left left and down);
//   - the cyan corner;
//   - the font + and - buttons;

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

  // src/auto-rules-resizer/auto-rules-resizer.js
  var auto_rules_resizer_exports = {};
  __export(auto_rules_resizer_exports, {
    CLASS_PREFIX: () => CLASS_PREFIX,
    FEATURES: () => FEATURES,
    FONT_BAR_ID: () => FONT_BAR_ID,
    HOVER_CLASS: () => HOVER_CLASS,
    LIMITS: () => LIMITS,
    READERS: () => READERS,
    SIZING_INDEX_KEY: () => SIZING_INDEX_KEY,
    SIZING_KEY_PREFIX: () => SIZING_KEY_PREFIX,
    VERSION: () => VERSION,
    adoptSizings: () => adoptSizings,
    autoFontPx: () => autoFontPx,
    autoPaneFit: () => autoPaneFit,
    clampDrag: () => clampDrag,
    clearFit: () => clearFit,
    copiedSettings: () => copiedSettings,
    dragRulesBox: () => dragRulesBox,
    draggedPane: () => draggedPane,
    fitRulesPane: () => fitRulesPane,
    isLandscape: () => isLandscape,
    largestSize: () => largestSize,
    limitFromBox: () => limitFromBox,
    loadSizing: () => loadSizing,
    madeFor: () => madeFor,
    makeTrailing: () => makeTrailing,
    noLimits: () => noLimits,
    noRulesDrag: () => noRulesDrag,
    noSizing: () => noSizing,
    offsetFontPx: () => offsetFontPx,
    openSizing: () => openSizing,
    readLimits: () => readLimits,
    resetSizeIn: () => resetSizeIn,
    ruleSets: () => ruleSets,
    rulesContainer: () => rulesContainer,
    rulesRoom: () => rulesRoom,
    rulesWidth: () => rulesWidth,
    saveBase: () => saveBase,
    savePart: () => savePart,
    saveSizing: () => saveSizing,
    stepSizing: () => stepSizing,
    watchCornerDrag: () => watchCornerDrag,
    watchFontHold: () => watchFontHold,
    watchHover: () => watchHover
  });

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var rem = (value) => Math.round(value * 100) / 100;
  var RULES_RESIZER_CLASS_PREFIX = "rules-resizer-";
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
  var refusalSlot = (fieldId, style) => `<div id="${refusalId(fieldId)}" ${REFUSAL_ATTRIBUTE} role="alert" style="${style}"></div>`;
  var refusedValues = (refusals) => Object.assign(new Error(refusals.map(({ message }) => message).join("; ")), { refusals });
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

  // src/auto-rules-resizer/ids.js
  var CLASS_PREFIX = RULES_RESIZER_CLASS_PREFIX;
  var ID = "auto-rules-resizer";
  var FONT_BAR_ID = `${ID}-font`;

  // lib/store.js
  var STORE_VERSION = 0;
  var UNREADABLE_SUFFIX = "_unreadable";
  var isEnvelope = (raw) => isPlainObject(raw) && Number.isInteger(raw.v) && Object.hasOwn(raw, "data") && Object.keys(raw).length === 2;
  var slotName = (key, n) => key + UNREADABLE_SUFFIX + (n === 1 ? "" : n);
  var KEPT_SLOT = new RegExp(`${UNREADABLE_SUFFIX}\\d*$`);
  var isKeptSlot = (key) => KEPT_SLOT.test(key);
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

  // lib/settings-table.js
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

  // src/auto-rules-resizer/fit-math.js
  var EDGE_PX = 8;
  var MIN_FONT_RATIO = 0.7;
  var MAX_FONT_RATIO = 1.5;
  var REM_PX = 16;
  var RULES_MIN = { width: 15 * REM_PX, height: 7 * REM_PX };
  var RULES_CORNERS = ["ur", "dl"];
  function largestSize(fits, min, max) {
    let lo = min;
    let hi = max;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (fits(mid)) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  function rulesRoom({ rulesTop, containerBottom, viewportBottom, paddingBottom }) {
    return Math.max(0, Math.min(containerBottom, viewportBottom) - paddingBottom - rulesTop);
  }
  function rulesWidth({ natural, rulesLeft, scale, viewportWidth, maxWidth = null }) {
    if (!(scale > 0)) return natural;
    const edge = Math.floor((viewportWidth - rulesLeft - EDGE_PX) / scale);
    return Math.max(natural, maxWidth === null ? edge : Math.min(edge, maxWidth));
  }
  function autoFontPx(fits, ownPx) {
    const floor = ownPx * MIN_FONT_RATIO;
    if (fits(ownPx)) {
      const larger = largestSize(fits, Math.ceil(ownPx), Math.floor(ownPx * MAX_FONT_RATIO));
      return larger > ownPx && fits(larger) ? larger : ownPx;
    }
    const px = largestSize(fits, Math.ceil(floor), Math.floor(ownPx));
    return px < ownPx && fits(px) ? px : floor;
  }
  function offsetFontPx(autoPx, fontOffsetPx, ownPx) {
    return Math.min(ownPx * MAX_FONT_RATIO, Math.max(ownPx * MIN_FONT_RATIO, autoPx + fontOffsetPx));
  }
  var FONT_END_SLACK_PX = 0.01;
  var fontEndsAt = (fontPx, ownPx) => ({ smaller: fontPx - ownPx * MIN_FONT_RATIO < FONT_END_SLACK_PX, larger: ownPx * MAX_FONT_RATIO - fontPx < FONT_END_SLACK_PX });
  function autoPaneFit({ natural, widthLimit: limit, ownPx, fits, readable = () => Infinity }) {
    if (!fits(limit, ownPx)) {
      const fontPx = autoFontPx((n) => fits(limit, n), ownPx);
      return { width: fits(limit, fontPx) ? limit : Math.max(natural, Math.min(limit, readable(fontPx))), fontPx };
    }
    const width = fits(natural, ownPx) ? natural : limit - largestSize((slack) => fits(limit - slack, ownPx), 0, limit - natural);
    return { width, fontPx: autoFontPx((n) => fits(width, n), ownPx) };
  }
  var COLUMN_SLACK_PX = 2;
  var sameColumn = (was, is) => (
    /** @type {const} */
    ["left", "top", "width", "height"].every((k) => Math.abs(was[k] - is[k]) <= COLUMN_SLACK_PX)
  );
  var madeFor = (base, viewport, limits) => base.window.width === viewport.width && base.window.height === viewport.height && base.limits.maxWidth === limits.maxWidth && base.limits.maxHeight === limits.maxHeight;
  var noRulesDrag = () => ({ w: 0, h: 0, x: 0, y: 0 });
  function dragRulesBox(box, corner, dx, dy, paneSize, minSize) {
    if (!RULES_CORNERS.includes(corner)) throw new Error(`the rules pane has no corner "${corner}"`);
    const ur = corner === "ur";
    const growW = Math.max(ur ? dx : -dx, Math.min(0, minSize.width - paneSize.width));
    const growH = Math.max(ur ? -dy : dy, Math.min(0, minSize.height - paneSize.height));
    return {
      w: box.w + growW,
      h: box.h + growH,
      x: ur ? box.x : box.x - growW,
      y: ur ? box.y - growH : box.y
    };
  }
  function clampDrag(box, { pane, column, boardRight, viewport }) {
    const x = Math.max(box.x, boardRight - pane.left);
    const y = Math.max(box.y, -column.top);
    return {
      w: Math.min(box.w, Math.max(0, viewport.width - EDGE_PX - pane.right) - x),
      // Room below the column, less its downward move (`y`, from a shrink): negative when the column has no room for that move, and the pane gives that much up.
      h: Math.min(box.h, viewport.height - column.bottom - y),
      x,
      y
    };
  }
  var changesHeight = (box) => box.h < 0 || box.h >= 1;
  function draggedPane({ width, room, box, scale }) {
    return {
      width: box.w ? Math.max(Math.min(RULES_MIN.width, width), width + box.w / scale) : width,
      room: changesHeight(box) ? Math.max(Math.min(RULES_MIN.height, room), room + box.h / scale) : room
    };
  }
  var isLandscape = (gameRect) => gameRect.width > gameRect.height;

  // src/auto-rules-resizer/limits.js
  var isLimit = ({ floor }, px) => Number.isInteger(px) && px >= floor;
  function limitFromBox(text, limit) {
    if (text.trim() === "") return null;
    const px = Number(text);
    if (!isLimit(limit, px)) throw new Error(`${limit.label} must be a whole number of pixels, ${limit.floor} or more`);
    return px;
  }
  var savedLimit = (floor) => (data) => data === null ? null : Number.isInteger(data) ? Math.max(data, floor) : void 0;
  var pastedLimit = (limit) => (data) => data === null || isLimit(limit, data) ? data : void 0;
  var LIMITS = [
    { name: "maxWidth", key: "AutoRulesResizer_maxWidth", floor: RULES_MIN.width, label: "Max auto width", hint: `The widest the automatic fit makes the rules, ${RULES_MIN.width} px or more.`, inputId: `${ID}-max-width` },
    { name: "maxHeight", key: "AutoRulesResizer_maxHeight", floor: RULES_MIN.height, label: "Max auto height", hint: `The tallest the automatic fit makes the rules, ${RULES_MIN.height} px or more.`, inputId: `${ID}-max-height` }
  ].map((limit) => ({ ...limit, fallback: (
    /** @type {number | null} */
    null
  ), read: savedLimit(limit.floor), envelope: { load: loadEnveloped, save: saveEnveloped } }));
  var table = settingsOf(LIMITS, LIMITS.map((limit) => ({ ...limit, read: pastedLimit(limit) })));
  var noLimits = () => (
    /** @type {SizeLimits} */
    { ...table.defaults }
  );
  var readLimits = (...args) => (
    /** @type {SizeLimits} */
    table.read(...args)
  );
  var { saveChanged: saveChangedLimits, readers: READERS, copied: copiedSettings } = table;

  // src/auto-rules-resizer/fit-pane.js
  function rulesContainer(rules, getStyle) {
    for (let el = rules.parentElement; el && el.tagName !== "BODY"; el = el.parentElement) {
      if (/auto|scroll|hidden|clip/.test(getStyle(el).overflowY)) return el;
    }
    return rules.parentElement;
  }
  var fontInPane = (rules, ownPx) => autoFontPx((n) => {
    rules.style.fontSize = `${n}px`;
    return rules.scrollHeight <= rules.clientHeight;
  }, ownPx);
  var NARROW_PANE_PX = 360;
  function setPaneWidth(rules, width) {
    Object.assign(rules.style, { hyphens: width < NARROW_PANE_PX ? "auto" : "manual", boxSizing: "border-box", maxWidth: "none", width: `${width}px` });
  }
  var FIT_STYLES = ["overflowWrap", "width", "maxWidth", "boxSizing", "fontSize", "height", "maxHeight", "overflowY", "hyphens", "paddingTop", "paddingBottom", "borderTop", "borderBottom"];
  function holdPadding(rules, padding) {
    for (
      const side of
      /** @type {('Top' | 'Bottom')[]} */
      ["Top", "Bottom"]
    ) {
      if (!(padding[side] > 0)) continue;
      rules.style[`border${side}`] = `${padding[side]}px solid transparent`;
      rules.style[`padding${side}`] = "0px";
    }
  }
  function clearFit(rules, controls) {
    for (const k of FIT_STYLES) rules.style[k] = "";
    controls.style.translate = "";
  }
  var cssSizeOf = (rules, getStyle) => ({ width: parseFloat(getStyle(rules).width) || 0, height: parseFloat(getStyle(rules).height) || 0 });
  function holdOwnSize(rules, own) {
    Object.assign(rules.style, { boxSizing: "border-box", width: `${own.width}px`, maxWidth: "none", height: `${own.height}px`, maxHeight: "none" });
  }
  function fitBase({ rules, container, controls, getStyle, viewport, pageTop, useSpare, boardRight, own, limits, readable }, { home, column, scale, ownPx, ownMaxHeight }) {
    const visualRoom = rulesRoom({
      rulesTop: home.top,
      containerBottom: container.getBoundingClientRect().bottom,
      viewportBottom: viewport.height,
      paddingBottom: parseFloat(getStyle(container).paddingBottom) || 0
    });
    if (!(visualRoom > 0)) return null;
    const spare = useSpare ? Math.max(0, column.top - pageTop + viewport.height - column.bottom - Math.max(0, visualRoom - home.height)) : 0;
    const room = (visualRoom + spare) / scale;
    const autoRoom = limits.maxHeight === null ? room : Math.min(room, limits.maxHeight);
    const paneMax = Math.max(room, ownMaxHeight);
    rules.style.height = "";
    rules.style.maxHeight = `${limits.maxHeight === null ? paneMax : Math.min(paneMax, limits.maxHeight)}px`;
    const fitsAt = (paneWidth, font) => {
      setPaneWidth(rules, paneWidth);
      rules.style.fontSize = `${font}px`;
      return rules.scrollHeight <= Math.min(autoRoom, rules.clientHeight);
    };
    const { width, fontPx } = autoPaneFit({
      natural: own.width,
      widthLimit: rulesWidth({ natural: own.width, rulesLeft: home.left, scale, viewportWidth: viewport.width, maxWidth: limits.maxWidth }),
      ownPx,
      fits: fitsAt,
      readable
    });
    fitsAt(width, fontPx);
    const lift = Math.max(0, Math.ceil(controls.getBoundingClientRect().bottom - viewport.height));
    return {
      left: home.left,
      top: home.top - lift,
      width,
      height: cssSizeOf(rules, getStyle).height,
      boardRight,
      own,
      column: { left: column.left, top: column.top, width: column.width, height: column.height },
      window: { width: viewport.width, height: viewport.height },
      limits: { maxWidth: limits.maxWidth, maxHeight: limits.maxHeight }
    };
  }
  function fitRulesPane({ base, topClear, bottomClear, fontOffsetPx, box, readable, withAllSets, ...page }) {
    const { rules, controls, getStyle, viewport, own } = page;
    const before = FIT_STYLES.map((k) => rules.style[k]);
    const movedBefore = controls.style.translate;
    clearFit(rules, controls);
    if (!(rules.offsetWidth > 0)) return null;
    const ownMaxHeight = parseFloat(getStyle(rules).maxHeight) || 0;
    holdOwnSize(rules, own);
    rules.style.overflowWrap = "anywhere";
    const home = rules.getBoundingClientRect();
    const column = controls.getBoundingClientRect();
    const scale = home.width / own.width;
    const ownPx = parseFloat(getStyle(rules).fontSize);
    const padding = { Top: Math.max(parseFloat(getStyle(rules).paddingTop), Math.ceil(topClear / scale)), Bottom: Math.max(parseFloat(getStyle(rules).paddingBottom), Math.ceil(bottomClear / scale)) };
    rules.style.paddingTop = `${padding.Top}px`;
    rules.style.paddingBottom = `${padding.Bottom}px`;
    const held = base && sameColumn(base.column, column) ? base : withAllSets((text) => fitBase({ ...page, readable: (fontPx2) => readable(fontPx2, text()) }, { home, column, scale, ownPx, ownMaxHeight }));
    if (!held) {
      FIT_STYLES.forEach((k, n) => {
        rules.style[k] = before[n];
      });
      controls.style.translate = movedBefore;
      return null;
    }
    const moveColumn = ({ x, y } = { x: 0, y: 0 }) => {
      const [right, down] = [held.left - home.left + x, held.top - home.top + y].map((px) => Math.round(px * 100) / 100);
      controls.style.translate = right || down ? `${right}px ${down}px` : "";
    };
    rules.style.maxHeight = "none";
    rules.style.height = `${held.height}px`;
    setPaneWidth(rules, held.width);
    moveColumn();
    let applied = clampDrag(box, {
      pane: { left: held.left, right: held.left + held.width * scale },
      column: controls.getBoundingClientRect(),
      boardRight: held.boardRight,
      viewport
    });
    const sizeWith = (drag) => draggedPane({ width: held.width, room: held.height, box: drag, scale });
    if (applied.x > 0) {
      setPaneWidth(rules, sizeWith(applied).width);
      moveColumn({ x: applied.x, y: 0 });
      const back = Math.min(applied.x, Math.max(0, Math.ceil(controls.getBoundingClientRect().right - Math.max(viewport.width - EDGE_PX, column.right))));
      applied = { ...applied, w: applied.w + back, x: applied.x - back };
      setPaneWidth(rules, held.width);
    }
    const undraggedFontPx = fontInPane(rules, ownPx);
    const sized = sizeWith(applied);
    const unshrunk = Math.max(0, Math.round((sized.room - held.height) * scale - applied.h));
    if (applied.h < 0 && unshrunk) applied = { ...applied, h: applied.h + unshrunk, y: applied.y - Math.min(unshrunk, Math.max(0, applied.y)) };
    setPaneWidth(rules, sized.width);
    rules.style.height = `${sized.room}px`;
    moveColumn(applied);
    const heightDragged = changesHeight(applied);
    const draggedFontPx = applied.w || heightDragged ? fontInPane(rules, ownPx) : undraggedFontPx;
    const autoPx = heightDragged ? draggedFontPx : Math.min(undraggedFontPx, draggedFontPx);
    const fontPx = offsetFontPx(autoPx, fontOffsetPx, ownPx);
    rules.style.fontSize = `${fontPx}px`;
    if (rules.scrollHeight <= rules.clientHeight) rules.style.overflowY = "auto";
    holdPadding(rules, padding);
    return { fontOffsetPx: fontPx - autoPx, box: { ...applied, base: held }, fontEnds: fontEndsAt(fontPx, ownPx) };
  }

  // src/auto-rules-resizer/rule-sets.js
  var SECTION = ".gridrulessection";
  function ruleSets(puzzle) {
    const grids = puzzle.currentPuzzle?.metadata?.grids;
    return Array.isArray(grids) ? grids.filter(isPlainObject) : [];
  }
  function setElement(puzzle, set) {
    const el = document.createElement("div");
    el.className = "gridrules";
    const [inSet, inTitle] = ["\n			", "\n				"];
    el.innerHTML = `${inSet}<div class="titleandauthor">${inTitle}<span class="title"></span>${inTitle}<span class="author"></span>${inSet}</div>${inSet}${puzzle.getRules(true, set)}
		`;
    el.querySelector(".title").textContent = set.title;
    el.querySelector(".author").textContent = `by ${set.author || "Unknown"}`;
    return el;
  }
  function showAllSets(rules, puzzle) {
    const sets = ruleSets(puzzle).map((set) => setElement(puzzle, set));
    if (sets.length === 0) return null;
    const section = (
      /** @type {HTMLElement | null} */
      rules.querySelector(SECTION)
    );
    const common = [...rules.childNodes].filter((node) => node !== section).map((node) => node.textContent).join("");
    const all = document.createElement("div");
    all.append(...sets);
    const styled = section?.getAttribute("style");
    if (section) {
      section.style.display = "none";
      section.after(all);
    } else rules.append(all);
    const { marginTop, marginBottom } = window.getComputedStyle(sets[0]);
    Object.assign(all.style, { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", alignItems: "start", marginTop, marginBottom });
    for (const el of sets) Object.assign(el.style, { gridArea: "1 / 1", margin: "0" });
    return {
      text: () => common + sets.reduce((tallest, el) => el.offsetHeight > tallest.offsetHeight ? el : tallest).textContent,
      remove() {
        all.remove();
        if (styled) section.setAttribute("style", styled);
        else section?.removeAttribute("style");
      }
    };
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

  // src/auto-rules-resizer/sizing.js
  var SIZING_KEY_PREFIX = "AutoRulesResizer_sizing_";
  var noSizing = () => ({ fontOffsetPx: 0, box: noRulesDrag() });
  var isDragged = ({ w, h, x, y }) => [w, h, x, y].some((n) => n !== 0);
  var isDefaultSizing = ({ fontOffsetPx, box }) => fontOffsetPx === 0 && !isDragged(box);
  var numbersOf = (data, keys) => {
    if (!isPlainObject(data) || !keys.every((k) => Number.isFinite(data[k]))) return void 0;
    return Object.fromEntries(keys.map((k) => [k, data[k]]));
  };
  var SIZE = ["width", "height"];
  var BOX = ["left", "top", ...SIZE];
  var DRAG = (
    /** @type {const} */
    ["w", "h", "x", "y"]
  );
  function savedBase(data) {
    const spot = numbersOf(data, [...BOX, "boardRight"]);
    if (!spot || !isPlainObject(data.limits)) return void 0;
    const [own, column, windowSize] = [numbersOf(data.own, SIZE), numbersOf(data.column, BOX), numbersOf(data.window, SIZE)];
    if (!own || !column || !windowSize || !(own.width > 0)) return void 0;
    const { maxWidth, maxHeight } = data.limits;
    if (![maxWidth, maxHeight].every((limit) => limit === null || Number.isFinite(limit))) return void 0;
    return (
      /** @type {Base} */
      { ...spot, own, column, window: windowSize, limits: { maxWidth, maxHeight } }
    );
  }
  function savedPuzzleSizing(data) {
    if (!isPlainObject(data) || !Number.isFinite(data.nudgePx)) return void 0;
    const drag = (
      /** @type {Drag | undefined} */
      numbersOf(data.box, DRAG)
    );
    if (!drag) return void 0;
    const base = savedBase(data.box.base);
    return { fontOffsetPx: data.nudgePx, box: base ? { ...drag, base } : drag };
  }
  var SIZING_INDEX_KEY = "AutoRulesResizer_index";
  var SIZING_KIND = { prefix: SIZING_KEY_PREFIX, indexKey: SIZING_INDEX_KEY, read: savedPuzzleSizing };
  var loadSizing = (store, puzzle) => loadIndexed(store, SIZING_KIND, puzzle) ?? noSizing();
  function openSizing(store, puzzle) {
    const sizing = loadSizing(store, puzzle);
    if (!isDefaultSizing(sizing)) writeSizing(store, puzzle, sizing);
    return sizing;
  }
  function adoptSizings(store, storageKeys) {
    if (store.getData(SIZING_INDEX_KEY) !== null) return;
    const puzzles = storageKeys.filter((key) => !isKeptSlot(key)).map((key) => key.includes(SIZING_KEY_PREFIX) ? key.slice(key.indexOf(SIZING_KEY_PREFIX) + SIZING_KEY_PREFIX.length) : "").filter((puzzle) => puzzle !== "" && store.getData(SIZING_KEY_PREFIX + puzzle) !== null);
    if (puzzles.length > 0) store.setData(SIZING_INDEX_KEY, [...new Set(puzzles)]);
  }
  function writeSizing(store, puzzle, sizing) {
    saveIndexed(store, SIZING_KIND, puzzle, { nudgePx: sizing.fontOffsetPx, box: sizing.box });
  }
  var saveSizing = (store, puzzle, sizing) => isDefaultSizing(sizing) ? forgetIndexed(store, SIZING_KIND, puzzle) : writeSizing(store, puzzle, sizing);
  var savePart = (store, puzzle, part, wanted) => saveSizing(store, puzzle, { ...loadSizing(store, puzzle), [part]: wanted[part] });
  function saveBase(store, now) {
    const { base } = now.applied.box;
    if (!base || base === now.wanted.box.base || !isDragged(now.wanted.box)) return;
    const stored = loadSizing(store, now.puzzle);
    if (!DRAG.every((k) => stored.box[k] === now.wanted.box[k])) return;
    now.wanted = { ...now.wanted, box: { ...now.wanted.box, base } };
    saveSizing(store, now.puzzle, { ...stored, box: now.wanted.box });
  }
  function stepSizing(store, now, part, change, fit, save = true) {
    const before = now.wanted;
    now.wanted = { ...before, [part]: change(now.applied[part]) };
    const applied = fit();
    if (!applied) {
      now.wanted = before;
      return;
    }
    now.wanted = { ...now.wanted, [part]: applied[part] };
    if (save) savePart(store, now.puzzle, part, now.wanted);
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

  // lib/slider-row.js
  var SLIDER_TRACK_REM = 0.8;
  var SLIDER_THUMB_REM = 1.1;
  var SLIDER_THUMB_RING_REM = 0.2;
  var WEDGE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 10' preserveAspectRatio='none'><polygon points='0,4.5 100,1.5 100,8.5 0,5.5' fill='${SUDOKUPAD_PURPLE}'/></svg>`;
  var WEDGE_PICTURE = `url("data:image/svg+xml,${encodeURIComponent(WEDGE_SVG)}") center / 100% 100% no-repeat`;
  var FADE_PICTURE = `linear-gradient(to right, color-mix(in srgb, ${SUDOKUPAD_PURPLE} 8%, transparent), ${SUDOKUPAD_PURPLE})`;
  var TRACK_SHAPE = `height: ${SLIDER_TRACK_REM}rem; border: none; border-radius: ${SLIDER_TRACK_REM / 2}rem;`;
  var THUMB_SHAPE = `box-sizing: border-box; width: ${SLIDER_THUMB_REM}rem; height: ${SLIDER_THUMB_REM}rem; border-radius: 50%; background: #fff; border: ${SLIDER_THUMB_RING_REM}rem solid ${SUDOKUPAD_PURPLE};`;

  // lib/panel.js
  var PANEL_BUTTON_REM = 4;
  var COLOR_BUTTON_REM = 2.5;
  var PANEL_BUTTON_MARGIN_REM = 0.15;
  var PANEL_CELL_REM = rem(PANEL_BUTTON_REM + 2 * PANEL_BUTTON_MARGIN_REM);
  var COLOR_CELL_REM = rem(COLOR_BUTTON_REM + 2 * PANEL_BUTTON_MARGIN_REM);
  var PANEL_HEIGHT_REM = 4 * PANEL_CELL_REM;
  var COLOR_ROWS = 3;
  var CONTROLS_ROW = COLOR_ROWS + 1;
  var SLIDERS_ROW = CONTROLS_ROW + 1;
  var CONTROLS_GAP_REM = 0.75;
  var TRAY_PADDING_REM = 0.4;
  var TRAY_TOP_REM = rem(CONTROLS_GAP_REM + PANEL_BUTTON_MARGIN_REM - TRAY_PADDING_REM);
  var SETTINGS_ICON_VIEWBOX = "-1.51 -2.63 27.882 27.882";
  var SETTINGS_ICON = '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>';
  var SETTINGS_ICON_SVG = `<svg viewBox="${SETTINGS_ICON_VIEWBOX}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SETTINGS_ICON}</svg>`;
  var HELD_REPEAT_MS = 300;

  // src/auto-rules-resizer/pointer-drag.js
  var VERTICAL_DEAD_PX = 4;
  function watchCornerDrag(corner, win, onMove, onActive, onEnd = () => {
  }) {
    let dragging = false;
    corner.addEventListener("pointerdown", (e) => {
      if (e.button !== PRIMARY_BUTTON || dragging) return;
      dragging = true;
      e.preventDefault();
      let x = e.clientX;
      let y = e.clientY;
      let inDeadZone = true;
      let moved = false;
      trackDrag(win, {
        move: (m) => {
          const dx = m.clientX - x;
          x = m.clientX;
          if (Math.abs(m.clientY - e.clientY) >= VERTICAL_DEAD_PX) inDeadZone = false;
          const dy = inDeadZone ? 0 : m.clientY - y;
          if (!inDeadZone) y = m.clientY;
          if (dx || dy) {
            moved = true;
            onMove(dx, dy);
          }
        },
        end: (released) => {
          dragging = false;
          onActive(false);
          onEnd(moved && released);
        }
      });
      onActive(true);
    });
  }
  var REPEAT_EVERY_MS = 100;
  var DRIFT_PX = 8;
  function watchFontHold(button, win, onStep, onEnd, atEnd) {
    let holding = false;
    let wait = null;
    let every = null;
    button.addEventListener("pointerdown", (e) => {
      if (e.button !== PRIMARY_BUTTON || holding || atEnd()) return;
      holding = true;
      const finish = () => {
        holding = false;
        clearTimeout(wait);
        clearInterval(every);
        stop();
        win.removeEventListener("blur", finish);
        onEnd();
      };
      const step = () => {
        if (atEnd()) return finish();
        onStep();
      };
      const { clientX: x0, clientY: y0 } = e;
      let { clientX: x, clientY: y } = e;
      const stop = trackPointer(win, {
        move: (m) => {
          if (m.clientX === x && m.clientY === y) return;
          x = m.clientX;
          y = m.clientY;
          const box = button.getBoundingClientRect();
          const off = x < box.left || x > box.right || y < box.top || y > box.bottom;
          if (off && Math.hypot(x - x0, y - y0) > DRIFT_PX) finish();
        },
        end: finish
      });
      win.addEventListener("blur", finish);
      step();
      wait = setTimeout(() => {
        step();
        if (holding) every = setInterval(step, REPEAT_EVERY_MS);
      }, HELD_REPEAT_MS);
    });
  }

  // src/auto-rules-resizer/controls.js
  var CORNER_CLASS = `${CLASS_PREFIX}corner`;
  var SHOWN_CLASS = `${CLASS_PREFIX}shown`;
  var DRAG_CLASS = `${CLASS_PREFIX}dragging`;
  var HOVER_CLASS = `${CLASS_PREFIX}hovered`;
  var PANE_PADDING_PX = 16;
  var FONT_BAR_GAP_PX = 1;
  var CORNER_PX = PANE_PADDING_PX;
  var CORNER_CURSOR = { ur: "ne-resize", dl: "sw-resize" };
  var cornerId = (corner) => `${ID}-drag-${corner}`;
  var COPY_ICON = ".rules-copy";
  var TEXT_CLASS = `${CLASS_PREFIX}text`;
  var SHOW_WHEN = `body.${SHOWN_CLASS}:is(.${DRAG_CLASS}, .${HOVER_CLASS})`;
  var HOVER_TARGETS = `.puzzle-rules, .${CORNER_CLASS}, #${FONT_BAR_ID}`;
  var STYLE = `
  #${FONT_BAR_ID} { position: fixed; z-index: 99999; display: none; visibility: hidden; gap: 4px; height: ${MIN_TARGET_PX}px; }
  #${FONT_BAR_ID} button { all: unset; box-sizing: border-box; height: 100%; min-width: ${MIN_TARGET_PX}px; padding: 0 4px; text-align: center;
    border: 1px solid #ccc; border-radius: 4px; cursor: pointer; background: #eee; color: ${SUDOKUPAD_PURPLE};
    font: 500 12px/${MIN_TARGET_PX - 2}px Roboto, Arial, sans-serif; }
  #${FONT_BAR_ID} button[data-step="1"] { font-size: 19px; }
  #${FONT_BAR_ID} button:hover:not([aria-disabled="true"]) { background: ${CONTROL_HOVER}; }
  #${FONT_BAR_ID} button[aria-disabled="true"] { opacity: .45; cursor: default; }
  .${CORNER_CLASS} { position: fixed; z-index: 99999; display: none; width: ${CORNER_PX}px; height: ${CORNER_PX}px;
    box-sizing: border-box; border-radius: 8px; background: rgba(85, 255, 255, .4); border: 1px dotted rgba(85, 255, 255, .8);
    touch-action: none; }
  .${CORNER_CLASS}::after { content: ''; position: absolute; width: ${MIN_TARGET_PX}px; height: ${MIN_TARGET_PX}px; }
  #${cornerId("ur")}::after { top: -1px; left: -1px; }
  #${cornerId("dl")}::after { bottom: -1px; right: -1px; }
  body.${SHOWN_CLASS} #${FONT_BAR_ID} { display: flex; }
  ${SHOW_WHEN} #${FONT_BAR_ID} { visibility: visible; }
  ${SHOW_WHEN} .${CORNER_CLASS} { display: block; }
  .puzzle-rules.${TEXT_CLASS} { line-height: 1.3; text-wrap: pretty; }
`;
  var rulesPane = () => (
    /** @type {HTMLElement} */
    document.querySelector(".puzzle-rules")
  );
  var controlsColumn = () => (
    /** @type {HTMLElement | null} */
    document.querySelector(CONTROLS_SELECTOR)
  );
  function place(el, left, top, width, height) {
    el.style.left = `${Math.max(0, Math.min(left, window.innerWidth - width))}px`;
    el.style.top = `${Math.max(0, Math.min(top, window.innerHeight - height))}px`;
  }
  function placeControls(rules) {
    const r = rules.getBoundingClientRect();
    const bar = (
      /** @type {HTMLElement} */
      document.getElementById(FONT_BAR_ID)
    );
    const copyIcon = document.querySelector(COPY_ICON);
    place(bar, r.left + (copyIcon ? copyIcon.getBoundingClientRect().width : 0), r.top, bar.offsetWidth, bar.offsetHeight);
    place(
      /** @type {HTMLElement} */
      document.getElementById(cornerId("ur")),
      r.right - CORNER_PX,
      r.top,
      CORNER_PX,
      CORNER_PX
    );
    place(
      /** @type {HTMLElement} */
      document.getElementById(cornerId("dl")),
      r.left,
      r.bottom - CORNER_PX,
      CORNER_PX,
      CORNER_PX
    );
  }
  function showControls(on) {
    document.body.classList.toggle(SHOWN_CLASS, on);
  }
  function watchHover(doc) {
    doc.addEventListener("mouseover", (event) => {
      const target = (
        /** @type {Element} */
        event.target
      );
      doc.body.classList.toggle(HOVER_CLASS, Boolean(target.closest?.(HOVER_TARGETS)));
    });
    doc.addEventListener("mouseout", (event) => {
      if (!event.relatedTarget) doc.body.classList.toggle(HOVER_CLASS, false);
    });
  }
  function takeOffFit(rules, controls) {
    clearFit(rules, controls);
    rules.classList.remove(TEXT_CLASS);
  }
  function installFontBar(onStep, onEnd, onKeyStep) {
    const bar = document.createElement("div");
    bar.id = FONT_BAR_ID;
    for (const step of [-1, 1]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "A";
      button.setAttribute("data-step", String(step));
      button.title = step > 0 ? "Larger rules font" : "Smaller rules font";
      button.setAttribute("aria-label", button.title);
      const atEnd = () => button.getAttribute("aria-disabled") === "true";
      watchFontHold(button, window, () => onStep(step), onEnd, atEnd);
      button.addEventListener("click", (event) => {
        if (event.detail === 0 && !atEnd()) onKeyStep(step);
      });
      bar.appendChild(button);
    }
    bar.addEventListener("mousedown", (event) => event.stopPropagation());
    document.body.appendChild(bar);
  }
  function grayFontButtons(ends) {
    for (
      const button of
      /** @type {HTMLCollectionOf<HTMLElement>} */
      document.getElementById(FONT_BAR_ID).children
    ) {
      button.setAttribute("aria-disabled", String(button.getAttribute("data-step") === "1" ? ends.larger : ends.smaller));
    }
  }
  function installCorner(corner, { onMove, onPress, onEnd, onReset }) {
    const el = document.createElement("div");
    el.id = cornerId(corner);
    el.className = CORNER_CLASS;
    el.style.cursor = CORNER_CURSOR[corner];
    watchCornerDrag(el, window, onMove, (on) => {
      document.body.classList.toggle(DRAG_CLASS, on);
      if (on) onPress();
    }, onEnd);
    el.addEventListener("dblclick", onReset);
    document.body.appendChild(el);
  }

  // src/auto-rules-resizer/limits-dialog.js
  function resetSizeIn(dialog, { rulesFit, savedSizing, guard, restoreSizing }) {
    const reset = rulesFit.run(() => {
      restoreSizing();
      return !rulesFit.off && !savedSizing.off;
    }, () => false);
    if (reset) setDialogStatus(dialog, "This puzzle's size was reset.");
    else {
      setOffNote(dialog, guard.off);
      setDialogStatus(dialog, "Could not reset this puzzle's size.", { error: true });
    }
  }
  function createLimitsDialog({ guard, state, rulesFit, savedSizing, savedMaxSize, settingsEntry, name: scriptName, version: scriptVersion, fitAgain, restoreSizing }) {
    const DIALOG_ID = `${CLASS_PREFIX}dialog`;
    const dialogs = guard.dialogsFor(settingsEntry);
    const limitStore = guard.storeFor(savedMaxSize);
    const snapshotSave = () => snapshotStore(limitStore, tableKeys(LIMITS), () => {
      const was = state.limits;
      return () => {
        state.limits = was;
      };
    });
    function openDialog() {
      const row = ({ name, label, hint, floor, inputId }) => `<label for="${inputId}">${label}</label><input type="number" id="${inputId}" min="${floor}" step="1" placeholder="no limit" value="${state.limits[name] ?? ""}" style="width:7em"><span>px</span>${refusalSlot(inputId, "grid-column:2/-1;margin-top:-2px")}<small style="grid-column:1/-1;margin:-4px 0 6px">${hint}</small>`;
      const boxText = ({ inputId }) => {
        const box = (
          /** @type {HTMLInputElement} */
          document.getElementById(inputId)
        );
        return box.validity.badInput ? "not a number" : box.value;
      };
      const typedLimits = () => {
        const refusals = [];
        const typed = Object.fromEntries(LIMITS.map((limit) => {
          const text = boxText(limit);
          try {
            return [limit.name, limitFromBox(text, limit)];
          } catch (error) {
            refusals.push({ fieldId: limit.inputId, message: errorText(error) });
            return [limit.name, null];
          }
        }));
        if (refusals.length > 0) throw refusedValues(refusals);
        return typed;
      };
      const show = ({ inputId }, px) => {
        const box = (
          /** @type {HTMLInputElement} */
          document.getElementById(inputId)
        );
        box.value = String(px ?? "");
        clearRefusal(box);
      };
      const restored = /* @__PURE__ */ new Set();
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX,
        name: scriptName,
        detailsPage: "auto-rules-resizer.html",
        version: scriptVersion,
        off: guard.off,
        bodyId: DIALOG_ID,
        changed: () => changedRows(LIMITS, typedLimits(), state.limits).length > 0 || restored.size > 0,
        snapshot: snapshotSave,
        feature: settingsEntry,
        // Restore defaults edits the draft like the other scripts'; resetting this puzzle's size is its own button, and acts at once.
        restore: () => LIMITS.forEach((limit) => {
          restored.add(limit.name);
          show(limit, limit.fallback);
        }),
        extraButtons: [{ content: "Reset puzzle size", role: "reset-size", handler: () => resetPuzzleSize() }],
        save: () => {
          const typed = typedLimits();
          saveChangedLimits(limitStore, typed, state.limits, restored);
          state.limits = typed;
          fitAgain();
        },
        copyPaste: {
          copied: () => savedMaxSize.runInDialog(() => copiedSettings(limitStore)),
          readers: READERS,
          apply: (values) => {
            const pasted = withPasted(LIMITS, state.limits, values);
            saveChangedLimits(limitStore, pasted, state.limits, pastedNames(LIMITS, values));
            state.limits = pasted;
            LIMITS.filter((limit) => limit.key in values).forEach((limit) => show(limit, state.limits[limit.name]));
            fitAgain();
          }
        }
      });
      if (!body) return;
      const dialog = body.closest(".dialog");
      const resetPuzzleSize = () => resetSizeIn(dialog, { rulesFit, savedSizing, guard, restoreSizing });
      body.innerHTML = '<div style="margin:6px 0;display:grid;grid-template-columns:auto auto 1fr;gap:6px 8px;align-items:center">' + LIMITS.map(row).join("") + "</div><small>Empty means no limit. A corner drag can go past both.</small>";
    }
    return { dialogs, openDialog };
  }

  // src/auto-rules-resizer/reading-place.js
  var computedStyle = (el) => window.getComputedStyle(el);
  var READABLE_CHARS = 90;
  function readingPlace(rules) {
    if (rules.scrollTop === 0) return null;
    const r = rules.getBoundingClientRect();
    const style = computedStyle(rules);
    const caret = document.caretPositionFromPoint?.(r.left + (parseFloat(style.paddingLeft) || 0) + 2, contentTop(rules) + 2);
    const at = caret && rules.contains(caret.offsetNode) ? { node: caret.offsetNode, offset: caret.offset } : null;
    const line = at ? lineTop(at) : null;
    return line === null ? { scrollTop: rules.scrollTop } : { ...at, above: contentTop(rules) - line };
  }
  function contentTop(rules) {
    return rules.getBoundingClientRect().top + rules.clientTop + (parseFloat(computedStyle(rules).paddingTop) || 0);
  }
  function lineTop({ node, offset }) {
    let box;
    if (node.nodeType === window.Node.TEXT_NODE) {
      const range = document.createRange();
      range.setStart(node, offset);
      range.setEnd(node, offset < /** @type {Text} */
      node.length ? offset + 1 : offset);
      box = range.getBoundingClientRect();
    } else {
      const child = node.childNodes[offset];
      if (child?.nodeType !== window.Node.ELEMENT_NODE) return null;
      box = /** @type {Element} */
      child.getBoundingClientRect();
    }
    return box.height > 0 ? box.top : null;
  }
  function keepReadingPlace(rules, kept) {
    if (!kept) return;
    if ("scrollTop" in kept) {
      rules.scrollTop = kept.scrollTop;
      return;
    }
    const line = lineTop(kept);
    if (line === null) return;
    rules.scrollTop += (line - (contentTop(rules) - kept.above)) / paneScale(rules);
  }
  var paneScale = (rules) => rules.offsetWidth > 0 ? rules.getBoundingClientRect().width / rules.offsetWidth : 1;
  function readableWidth(rules, fontPx, text) {
    const style = computedStyle(rules);
    const context = document.createElement("canvas").getContext("2d");
    context.font = `${style.fontStyle} ${style.fontWeight} ${fontPx}px ${style.fontFamily}`;
    const average = text.length > 0 ? context.measureText(text).width / text.length : 0;
    const sides = ["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"];
    return Math.ceil(READABLE_CHARS * average + sides.reduce((sum, k) => sum + (parseFloat(style[k]) || 0), 0));
  }

  // src/auto-rules-resizer/session.js
  var RESIZE_MS = 100;
  var ROUNDING_PX = 1;
  function makeTrailing(fn, ms, schedule = setTimeout, cancel = clearTimeout) {
    let timer = null;
    return () => {
      cancel(timer);
      timer = schedule(() => {
        timer = null;
        fn();
      }, ms);
    };
  }
  var viewportSize = () => ({ width: window.innerWidth, height: window.innerHeight });
  function boardEdge() {
    const board = document.getElementById("board");
    if (!board) return 0;
    const large = Framework.features?.largepuzzle;
    if (!large?.featureEnabled || !Number.isFinite(large.baseScale)) return board.getBoundingClientRect().right;
    return board.offsetParent.getBoundingClientRect().left + board.offsetLeft + board.offsetWidth * large.baseScale / 2;
  }
  function runPage(guard, script) {
    const { features } = guard;
    const { fit: rulesFit, refit: rulesRefit, sets: rulesSets, sizing: savedSizing, savedMaxSize, welcomeBar, settings: settingsEntry } = features;
    const state = { limits: noLimits() };
    const sizingStore = guard.storeFor(savedSizing);
    const { dialogs, openDialog } = createLimitsDialog({ guard, state, rulesFit, savedSizing, savedMaxSize, settingsEntry, name: script.name, version: script.version, fitAgain: () => fitAgain(), restoreSizing: () => restoreSizing() });
    let textWatch = null;
    let watchedPane = null;
    let belowWatch = null;
    let below = [];
    let fittedBelow = 0;
    let laidOut;
    let baseDropped = false;
    let sizing = { puzzle: null, wanted: noSizing(), applied: noSizing(), opening: true };
    let adopted = false;
    function currentSizing() {
      const puzzle = currentPuzzleKey();
      if (sizing.puzzle !== puzzle) {
        if (!adopted) {
          adopted = true;
          adoptSizings(sizingStore, Object.keys(window.localStorage));
        }
        const wanted = openSizing(sizingStore, puzzle);
        sizing = { puzzle, wanted, applied: wanted, opening: true };
      }
      return sizing;
    }
    function basesHere() {
      const { wanted, applied, opening } = currentSizing();
      const viewport = viewportSize();
      const here = (base) => base && madeFor(base, viewport, state.limits) ? base : void 0;
      return { held: opening || baseDropped ? void 0 : here(applied.box.base), saved: isDragged(wanted.box) ? here(wanted.box.base) : void 0 };
    }
    function changeSizing(part, change, save = true) {
      const now = currentSizing();
      stepSizing(sizingStore, now, part, change, fitPage, save);
    }
    function saveCurrent(part) {
      const now = currentSizing();
      if (part) savePart(sizingStore, now.puzzle, part, now.wanted);
      else saveSizing(sizingStore, now.puzzle, now.wanted);
    }
    function restoreSizing(restore = noSizing, part) {
      const now = currentSizing();
      now.wanted = restore(now.wanted);
      fitAgain(true);
      saveCurrent(part);
    }
    const withoutBox = (wanted) => ({ ...wanted, box: noRulesDrag() });
    function watchText(rules) {
      if (!textWatch || rules === watchedPane) return;
      textWatch.disconnect();
      textWatch.observe(rules, { childList: true, subtree: true, characterData: true });
      watchedPane = rules;
    }
    function withAllSets(rules, measure) {
      const allSets = rulesSets.run(() => showAllSets(rules, Framework.app.puzzle), () => null);
      if (!allSets) return measure(() => rules.textContent);
      try {
        return measure(allSets.text);
      } finally {
        allSets.remove();
        textWatch?.takeRecords();
      }
    }
    const belowHeight = () => below.reduce((sum, el) => sum + /** @type {HTMLElement} */
    el.offsetHeight, 0);
    function watchBelow(rules, controls) {
      if (!belowWatch) return;
      below = [...controls.children].filter((el) => !el.contains(rules));
      fittedBelow = belowHeight();
      belowWatch.disconnect();
      for (const el of below) belowWatch.observe(el);
    }
    const saveBaseSoon = makeTrailing(() => rulesFit.run(() => saveBase(sizingStore, currentSizing())), RESIZE_MS);
    function fitAgain(dropBase = false) {
      if (rulesRefit.off || !rulesSets.run(() => ruleSets(Framework.app.puzzle).length > 0, () => false)) return fitPage({ again: dropBase });
      baseDropped = dropBase;
      try {
        Framework.app.resize();
      } finally {
        baseDropped = false;
      }
    }
    function fitPage({ given, again = false } = {}) {
      let fitted = null;
      rulesFit.run(() => {
        const rules = rulesPane();
        const controls = controlsColumn();
        if (!rules || !controls) return;
        const game = document.querySelector(".game");
        if (!game || !isLandscape(game.getBoundingClientRect())) {
          belowWatch?.disconnect();
          takeOffFit(rules, controls);
          showControls(false);
          return;
        }
        const now = currentSizing();
        const kept = given === void 0 ? readingPlace(rules) : given;
        const { held, saved } = basesHere();
        let own = laidOut;
        if (!own || rulesRefit.off) {
          takeOffFit(rules, controls);
          own = withAllSets(rules, () => cssSizeOf(rules, computedStyle));
        }
        rules.classList.add(TEXT_CLASS);
        const applied = fitRulesPane({
          rules,
          container: rulesContainer(rules, computedStyle),
          controls,
          getStyle: computedStyle,
          viewport: viewportSize(),
          pageTop: game.getBoundingClientRect().top,
          useSpare: !rulesRefit.off,
          boardRight: boardEdge(),
          own,
          base: (again ? void 0 : held) ?? saved,
          topClear: MIN_TARGET_PX + FONT_BAR_GAP_PX,
          bottomClear: CORNER_PX,
          fontOffsetPx: now.wanted.fontOffsetPx,
          box: now.wanted.box,
          limits: state.limits,
          readable: (fontPx, text) => readableWidth(rules, fontPx, text),
          withAllSets: (fit) => withAllSets(rules, fit)
        });
        if (applied) {
          fitted = now.applied = applied;
          if (!now.opening) saveBaseSoon();
          grayFontButtons(applied.fontEnds);
        }
        keepReadingPlace(rules, kept);
        rulesRefit.run(() => {
          watchText(rules);
          watchBelow(rules, controls);
        });
        showControls(Boolean(applied));
        if (applied) placeControls(rules);
      });
      return fitted;
    }
    function cornerHandlers(corner) {
      let pressed = null;
      return {
        onMove: (dx, dy) => dragRules(corner, dx, dy),
        onPress: () => rulesFit.run(() => {
          pressed = { now: currentSizing(), box: currentSizing().wanted.box };
        }),
        onEnd: (committed) => rulesFit.run(() => {
          const { now, box } = pressed;
          if (committed) savePart(sizingStore, now.puzzle, "box", now.wanted);
          else if (now.wanted.box !== box) {
            now.wanted = { ...now.wanted, box };
            fitPage();
          }
        }),
        onReset: () => rulesFit.run(() => restoreSizing(withoutBox, "box"))
      };
    }
    function dragRules(corner, dx, dy) {
      rulesFit.run(() => {
        const rules = rulesPane();
        if (!rules) return;
        const paneSize = rules.getBoundingClientRect();
        const scale = paneScale(rules);
        const minSize = { width: RULES_MIN.width * scale, height: RULES_MIN.height * scale };
        changeSizing("box", (box) => dragRulesBox(box, corner, dx, dy, paneSize, minSize), false);
      });
    }
    const start = (app) => {
      state.limits = savedMaxSize.run(() => readLimits(Framework), noLimits);
      addSettingsEntry(dialogs, settingsEntry, { name: "rulesresizer", content: script.name, open: openDialog });
      offerWelcomeBar({ script: script.id, name: script.name, store: guard.storeFor(welcomeBar), feature: welcomeBar, settings: settingsEntry, open: openDialog });
      writeStyle(`${ID}-style`, STYLE);
      installFontBar(
        (step) => rulesFit.run(() => changeSizing("fontOffsetPx", (px) => px + step, false)),
        () => rulesFit.run(() => saveCurrent("fontOffsetPx")),
        (step) => rulesFit.run(() => changeSizing("fontOffsetPx", (px) => px + step))
      );
      for (const corner of RULES_CORNERS) installCorner(corner, cornerHandlers(corner));
      watchHover(document);
      for (const type of ["pointerdown", "keydown"]) {
        window.addEventListener(type, () => {
          if (sizing.opening && !document.querySelector(".dialog")) sizing.opening = false;
        }, { capture: true });
      }
      rulesRefit.run(() => rulesRefit.wrap(app, "resize", (stock, ...args) => {
        const rules = rulesPane();
        const controls = controlsColumn();
        const kept = rules ? readingPlace(rules) : null;
        let base;
        const measureOwn = () => {
          takeOffFit(rules, controls);
          if (base) holdOwnSize(rules, base.own);
          const own = cssSizeOf(rules, computedStyle);
          laidOut = own.width > 0 ? own : void 0;
        };
        if (rules && controls) {
          takeOffFit(rules, controls);
          rulesFit.run(() => {
            const { held, saved } = basesHere();
            base = held ?? saved;
          });
        }
        const layOut = () => {
          rulesFit.run(measureOwn);
          return stock(...args);
        };
        let again = false;
        try {
          if (!rules || !controls) return stock(...args);
          const result = base || rulesFit.off ? layOut() : withAllSets(rules, layOut);
          again = Boolean(base && !sameColumn(base.column, controls.getBoundingClientRect()));
          if (again) {
            base = void 0;
            rulesRefit.run(() => withAllSets(rules, layOut));
          }
          return result;
        } finally {
          fitPage({ given: kept, again });
        }
      }));
      const refitSoon = makeTrailing(fitPage, RESIZE_MS);
      window.addEventListener("resize", refitSoon);
      rulesRefit.run(() => {
        textWatch = new window.MutationObserver(refitSoon);
        const layoutSoon = makeTrailing(() => app.resize(), RESIZE_MS);
        belowWatch = new window.ResizeObserver(rulesRefit.bind(() => {
          if (Math.abs(belowHeight() - fittedBelow) > ROUNDING_PX) layoutSoon();
        }));
      });
      if (rulesRefit.off) fitPage();
      else app.resize();
    };
    guard.start(start);
  }

  // src/auto-rules-resizer/auto-rules-resizer.js
  var VERSION = "0.7.165";
  var SCRIPT_ID = "auto-rules-resizer";
  var SCRIPT_NAME = "Auto Rules Resizer";
  var FEATURES = {
    fit: {
      label: "rules fit",
      needs: { "Framework.getApp": "function", "Framework.app.puzzle": "object" },
      onSkip() {
        const rules = rulesPane();
        const controls = controlsColumn();
        if (rules && controls) takeOffFit(rules, controls);
        showControls(false);
      }
    },
    refit: { label: "rules refit", needs: { "Framework.getApp": "function", "Framework.app.resize": "function" } },
    sets: { label: "fit to every set of rules", needs: { "Framework.getApp": "function", "Framework.app.puzzle.getRules": "function" } },
    sizing: {
      label: "saved sizing",
      needs: { "Framework.getData": "function", "Framework.setData": "function", "Framework.removeData": "function" }
    },
    savedMaxSize: { label: "saved max size", needs: { "Framework.getData": "function" } },
    welcomeBar: welcomeBarFeature(SCRIPT_ID),
    settings: settingsFeature({ saves: true })
  };
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { id: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION })));
  return __toCommonJS(auto_rules_resizer_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
