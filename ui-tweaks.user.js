// ==UserScript==
// @name         SudokuPad UI Tweaks
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.1.210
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
    OPTIONS: () => OPTIONS,
    OPTION_ROWS: () => OPTION_ROWS,
    READERS: () => READERS,
    SIZE_RANGES: () => SIZE_RANGES,
    VERSION: () => VERSION,
    WHEEL_NOTCH: () => WHEEL_NOTCH,
    accumulateWheel: () => accumulateWheel,
    addColorPage: () => addColorPage,
    addedPageCount: () => addedPageCount,
    buildBoardCss: () => buildBoardCss,
    buildCss: () => buildCss,
    buildHaloCss: () => buildHaloCss,
    centerMarkScale: () => centerMarkScale,
    colorPageCss: () => colorPageCss,
    copiedSettings: () => copiedSettings,
    ignoreKey: () => ignoreKey,
    isHeldTabToStop: () => isHeldTabToStop,
    leftOutNote: () => leftOutNote,
    letterKeyHandlers: () => letterKeyHandlers,
    opensOnDigits: () => opensOnDigits,
    paintablePalette: () => paintablePalette,
    pastedOptions: () => pastedOptions,
    readOptions: () => readOptions,
    removeColorPage: () => removeColorPage,
    samePalette: () => samePalette,
    sampleBoardSvg: () => sampleBoardSvg,
    setLetterModeUnder: () => setLetterModeUnder,
    sizeText: () => sizeText,
    steppedIndex: () => steppedIndex,
    wheelDelta: () => wheelDelta,
    withCopiedPages: () => withCopiedPages,
    withInertTab: () => withInertTab,
    withoutAddedPages: () => withoutAddedPages
  });

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var rem = (value) => Math.round(value * 100) / 100;
  var typedIntoField = (event) => Boolean(event.target && event.target.closest && event.target.closest("input, textarea, select, [contenteditable]"));
  var hasChord = (event) => Boolean(event.ctrlKey || event.altKey || event.metaKey);
  var RULES_RESIZER_CLASS_PREFIX = "rules-resizer-";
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
  var undoAll = (undos) => () => {
    const failures = [];
    for (const undo of undos) {
      try {
        undo();
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length > 0) throw failures[0];
  };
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

  // lib/bottom-row.js
  var BOTTOM_ROW = ".controls-aux";
  var BOTTOM_ROW_CSS = `${BOTTOM_ROW} { max-width: 21.6rem !important; }`;
  var rowIsCapped = (doc, ownStyleId) => [...doc.querySelectorAll("style")].some((style) => style.id !== ownStyleId && /\.controls-aux\s*\{\s*max-width:/.test(style.textContent));
  function installBottomRowButton(framework, app, { name, title, content, onClick = () => {
  } }) {
    framework.addControlButton({ parent: BOTTOM_ROW, name, title, content, onClick });
    app.refreshControls();
  }
  function removeBottomRowButton(framework, app, name) {
    framework.removeControlButton(name);
    app.refreshControls();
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

  // lib/ui-tweaks-halo.js
  var UI_TWEAKS_STYLE_ID = "ui-tweaks-style";
  var UI_TWEAKS_HALO_STYLE_ID = "ui-tweaks-halo-style";
  var HALO_LAYER_ID = "ui-tweaks-halo-layer";
  var MARK_GROUPS = ["cell-pencilmarks", "cell-candidates"];
  var HALO_GROUP_ORDER = [...MARK_GROUPS].reverse();

  // src/ui-tweaks/names.js
  var SCRIPT_ID = "ui-tweaks";
  var SCRIPT_NAME = "UI Tweaks";
  var CLASS_PREFIX = "ui-tweaks-";
  var SVG_NS = "http://www.w3.org/2000/svg";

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
  function removeColorPage(palette, keys) {
    const at = keys ? palette.pages.findLastIndex((page) => isAddedPage(page) && page.join() === keys.join()) : palette.pages.findLastIndex(isAddedPage);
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
  var lastAddedPage = (palette) => palette.pages.findLast(isAddedPage);
  var samePalette = (a, b) => JSON.stringify(a.pages) === JSON.stringify(b.pages) && Object.keys(a.colors).length === Object.keys(b.colors).length && Object.entries(a.colors).every(([key, color]) => b.colors[key] === color);
  var PALETTE_KEY = "ToolColor_palette";
  var savedPalette = (stored) => paintablePalette(stored) ?? (stored?.colors && Array.isArray(stored.pages) && stored.pages.every(Array.isArray) ? stored : null);
  var COLOR_PAGES_KEY = "UiTweaks_colorPages";
  var COLOR = /^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/a-z]+\))$/i;
  var isCopiedPage = (data) => isPlainObject(data) && Object.keys(data).length > 0 && Object.entries(data).every(([key, color]) => ADDED_COLOR_KEYS.includes(key) && typeof color === "string" && COLOR.test(color));
  var readCopiedPages = (data) => Array.isArray(data) && data.every(isCopiedPage) ? data : void 0;
  var copiedPages = (palette) => palette.pages.filter(isAddedPage).map((page) => Object.fromEntries(page.map((key) => [key, palette.colors[key]])));
  function pagesNotIn(palette, pages) {
    const colorsOf = (page) => Object.values(page).join("|");
    const there = copiedPages(palette).map(colorsOf);
    return pages.filter((page) => {
      const at = there.indexOf(colorsOf(page));
      if (at >= 0) there.splice(at, 1);
      return at < 0;
    });
  }
  function withCopiedPages(palette, pages) {
    let next = palette;
    const isFree = (key) => !Object.hasOwn(next.colors, key);
    const ownKeysFree = (page) => Object.keys(page).every(isFree);
    const missing = pagesNotIn(palette, pages);
    for (const page of [...missing.filter(ownKeysFree), ...missing.filter((one) => !ownKeysFree(one))]) {
      const colors = Object.values(page);
      const keys = ownKeysFree(page) ? Object.keys(page) : ADDED_COLOR_KEYS.filter(isFree).slice(0, colors.length);
      if (keys.length < colors.length) continue;
      next = { ...next, colors: { ...next.colors, ...Object.fromEntries(keys.map((key, at) => [key, colors[at]])) }, pages: [...next.pages, keys] };
    }
    return next;
  }
  function leftOutNote(palette, pages = []) {
    const count = (palette ? pagesNotIn(palette, pages) : pages).length;
    return count ? ` ${count} color page${count === 1 ? "" : "s"} could not be added.` : "";
  }

  // src/ui-tweaks/options.js
  var OPTIONS = [
    { id: "tab", key: "UiTweaks_tab", label: "Tab never switches to letters", hint: "The letter button and / still switch.", default: true },
    { id: "buttonOnly", key: "UiTweaks_buttonOnly", label: "Only the letter button switches to letters", hint: "Puzzles open on digits. / still turns letters off.", default: false },
    { id: "hideSelect", key: "UiTweaks_hideSelect", label: "Hide the Select button", hint: "", default: false },
    { id: "wrapButtons", key: "UiTweaks_wrapButtons", label: "Wrap buttons", hint: "Puts the buttons after the fifth on a second line.", default: false },
    { id: "screenshotButton", key: "UiTweaks_screenshotButton", label: "Screenshot button", hint: "Opens SudokuPad's Screenshot dialog.", default: false },
    { id: "rightDrag", key: "UiTweaks_rightDrag", label: "Right-drag pans only when zoomed in", hint: "Zooming back out centers the board.", default: true },
    { id: "wheelMode", key: "UiTweaks_wheelMode", label: "Mouse wheel changes mode", hint: "Scroll over the board or the tool buttons. Shift+wheel zooms a large puzzle.", default: false }
  ];
  var stepsOf = ({ min, max, step }) => Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step);
  var MARK_RANGE = { min: 100, max: 150, step: 5 };
  var SIZE_RANGES = {
    markHalo: { min: 0, max: 10, step: 1 },
    haloStrength: { min: 20, max: 100, step: 5 },
    digitSize: { min: 100, max: 130, step: 1 },
    centerMarkSize: MARK_RANGE,
    cornerMarkSize: MARK_RANGE,
    markWeight: { min: 0, max: 150, step: 5 }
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
    return `${value}%`;
  };
  var savedMarkHalo = oneOf(MARK_HALO_SIZES);
  var HALO_STRENGTH = "haloStrength";
  var HALO_STRENGTH_LABEL = "Halo strength";
  var HALO_STRENGTHS = stepsOf(SIZE_RANGES.haloStrength);
  var HALO_STRENGTH_KEY = "UiTweaks_haloStrength";
  var HALO_STRENGTH_DEFAULT = 70;
  var savedHaloStrength = oneOf(HALO_STRENGTHS);
  var DIGIT_SIZE = "digitSize";
  var DIGIT_SIZES = stepsOf(SIZE_RANGES.digitSize);
  var DIGIT_SIZE_DEFAULT = 100;
  var DIGIT_SIZE_KEY = "UiTweaks_digitSize";
  var savedDigitSize = oneOf(DIGIT_SIZES);
  var CENTER_MARK_SIZE = "centerMarkSize";
  var CORNER_MARK_SIZE = "cornerMarkSize";
  var MARK_SIZES = stepsOf(MARK_RANGE);
  var MARK_SIZE_DEFAULT = 100;
  var CENTER_MARK_SIZE_KEY = "UiTweaks_centerMarkSize";
  var CORNER_MARK_SIZE_KEY = "UiTweaks_cornerMarkSize";
  var savedMarkSize = oneOf(MARK_SIZES);
  var MARK_WEIGHT = "markWeight";
  var MARK_WEIGHT_LABEL = "Mark weight";
  var MARK_WEIGHTS = stepsOf(SIZE_RANGES.markWeight);
  var MARK_WEIGHT_DEFAULT = 0;
  var markWeightPx = (options) => options[MARK_WEIGHT] / 100;
  var MARK_WEIGHT_KEY = "UiTweaks_markWeight";
  var savedMarkWeight = oneOf(MARK_WEIGHTS);
  var TUCK_TOTALS = "tuckTotals";
  var TUCK_TOTALS_KEY = "UiTweaks_tuckTotals";
  var BOARD_TEXT_NAMES = [...SIZE_NAMES, TUCK_TOTALS];
  var OPTION_ROWS = [
    ...OPTIONS.map((option) => ({ name: option.id, key: option.key, fallback: option.default, read: savedBoolean })),
    { name: MARK_HALO, key: MARK_HALO_KEY, fallback: MARK_HALO_DEFAULT, read: savedMarkHalo },
    { name: HALO_STRENGTH, key: HALO_STRENGTH_KEY, fallback: HALO_STRENGTH_DEFAULT, read: savedHaloStrength },
    { name: DIGIT_SIZE, key: DIGIT_SIZE_KEY, fallback: DIGIT_SIZE_DEFAULT, read: savedDigitSize },
    { name: CENTER_MARK_SIZE, key: CENTER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
    { name: CORNER_MARK_SIZE, key: CORNER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
    { name: MARK_WEIGHT, key: MARK_WEIGHT_KEY, fallback: MARK_WEIGHT_DEFAULT, read: savedMarkWeight },
    { name: TUCK_TOTALS, key: TUCK_TOTALS_KEY, fallback: false, read: savedBoolean }
  ];
  var optionsTable = settingsOf(OPTION_ROWS);
  var DEFAULT_OPTIONS = optionsTable.defaults;
  var { read: readOptions, pasted: pastedOptions } = optionsTable;
  var READERS = { ...optionsTable.readers, [COLOR_PAGES_KEY]: readCopiedPages };
  function copiedSettings(store) {
    const palette = savedPalette(store.getData(PALETTE_KEY));
    const pages = palette ? copiedPages(palette) : [];
    return JSON.stringify({ ...copiedTable(OPTION_ROWS, store), ...pages.length > 0 && { [COLOR_PAGES_KEY]: pages } });
  }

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
  var boardIsLocked = (doc = document) => doc.documentElement.hasAttribute(LOCK_ATTRIBUTE);

  // lib/browser.js
  var isFirefox = () => globalThis.CSS?.supports("-moz-appearance", "none") === true;

  // src/ui-tweaks/board-css.js
  var HIDE_SELECT_CSS = `${BOTTOM_ROW} [data-control="select"] { display: none !important; }`;
  var HALO_CLASS = `${CLASS_PREFIX}halo`;
  var HALO_TOP_CLASS = `${CLASS_PREFIX}halo-top`;
  var HALO_CELL_GROUPS = ["cell-givens", "cell-values", ...HALO_GROUP_ORDER];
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
` + haloStrokeCss(`#${HALO_LAYER_ID} > .${HALO_CLASS}`, size, strength) + haloWeightCss(HALO_GROUP_ORDER.flatMap((id) => [`#${HALO_LAYER_ID} > .${HALO_CLASS} > .${id} text`, `#${HALO_LAYER_ID} > .${HALO_CLASS} > .${id} tspan`]), size, weight);
  }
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
    const half = Math.round(weight / 2 * 1e4) / 1e4;
    const look = (ink) => `stroke: none !important; text-shadow: ${[[half, 0], [-half, 0], [0, half], [0, -half]].map(([x, y]) => `${x}px ${y}px 0 ${ink}`).join(", ")} !important;`;
    return [
      `${center} { ${look(CENTER_INK)} }`,
      `${corner} { ${look(CORNER_INK)} }`,
      ...colors.map(([selectors, ink]) => `${selectors.join(", ")} { ${look(ink)} }`)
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
  var NO_PUZZLE_FONT = ':not(body[class*="puzzlefont-"] *)';
  var digitSizeCss = (percent, { classes = [`.cell-given${NO_PUZZLE_FONT}`, `.cell-value${NO_PUZZLE_FONT}`], scope = "", always = false } = {}) => (percent !== DIGIT_SIZE_DEFAULT || always) && `${classes.map((cls) => `${scope ? `${scope} ` : ""}${cls}`).join(", ")} { font-size: calc(3rem * ${percent / 100}) !important; }`;
  var tuckTotalsCss = (selectors = [".cage-label"]) => `${selectors.join(", ")} { transform: translate(-0.7px, -2px) scale(0.85); transform-box: fill-box; transform-origin: 0 0; }`;
  function buildCss(options) {
    return [options.hideSelect && HIDE_SELECT_CSS, options.wrapButtons && BOTTOM_ROW_CSS, haloCss(options[MARK_HALO], options[HALO_STRENGTH], markWeightPx(options)), markWeightCss(markWeightPx(options)), digitSizeCss(options[DIGIT_SIZE]), centerMarkCss(options[CENTER_MARK_SIZE], { weight: markWeightPx(options) }), cornerMarkCss(options[CORNER_MARK_SIZE]), options[TUCK_TOTALS] && tuckTotalsCss()].filter(Boolean).join("\n");
  }
  var buildHaloCss = (options) => haloCss(options[MARK_HALO], options[HALO_STRENGTH], markWeightPx(options)) || "";
  var buildBoardCss = (options) => buildCss({ ...options, [MARK_HALO]: 0 });

  // lib/box-around.js
  function boxAround(boxes) {
    const x = Math.min(...boxes.map((box) => box.x));
    const y = Math.min(...boxes.map((box) => box.y));
    return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y };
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

  // src/ui-tweaks/halo-changes.js
  var wholeBoard = () => new Map(HALO_GROUPS.map(
    /** @returns {[string, null]} */
    (id) => [id, null]
  ));
  function onlyPrefixedClasses(before, now, prefix) {
    const [was, is] = [before, now].map((value) => new Set((value ?? "").split(/\s+/).filter(Boolean)));
    return [...was, ...is].filter((name) => was.has(name) !== is.has(name)).every((name) => name.startsWith(prefix));
  }
  var wholeChange = (ids) => ({ kind: "whole", ids });
  var textChange = (id, text) => ({ kind: "text", id, text });
  function changesOf(facts) {
    if (facts.inLayer) return facts.layerNodeGone ? [{ kind: "board" }] : [];
    if (facts.ignored || facts.noChange) return [];
    if (facts.groupId !== null) {
      const id = facts.groupId;
      const mixed = HALO_MIXED_GROUPS.includes(id);
      const ids = mixed ? HALO_MIXED_GROUPS : [id];
      if (facts.inText) return [{ kind: "text", id, text: facts.inText }];
      if (!facts.childList) return [{ kind: "whole", ids }];
      return [
        ...facts.nodes.flatMap(({ isShape, texts }) => mixed && isShape ? [wholeChange(ids)] : texts.map((text) => textChange(id, text))),
        { kind: "group", id }
      ];
    }
    if (facts.boardArrival) return [{ kind: "board" }];
    return facts.restyling ? [{ kind: "style" }] : [];
  }
  function planOf(changes, lookChanged) {
    const plan = /* @__PURE__ */ new Map();
    let styled = false;
    for (const change of changes) {
      if (change.kind === "board") return wholeBoard();
      if (change.kind === "style") styled = true;
      else if (change.kind === "whole") change.ids.forEach((id) => plan.set(id, null));
      else if (plan.get(change.id) !== null) {
        if (!plan.has(change.id)) plan.set(change.id, /* @__PURE__ */ new Set());
        if (change.kind === "text") plan.get(change.id).add(change.text);
      }
    }
    return styled && lookChanged() ? wholeBoard() : plan;
  }

  // src/ui-tweaks/halo.js
  var PAINT_STYLES = ["display", "visibility", "opacity", "fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "paint-order"];
  var SHAPE_STYLES = ["font-family", "font-size", "font-style", "font-weight", "font-variant", "letter-spacing", "text-transform", "text-anchor", "dominant-baseline", "transform", "transform-origin"];
  var COVER_STYLES = ["x", "y", "width", "height", "rx", "ry", "cx", "cy", "r", "d", "transform", "transform-origin", "translate", "rotate", "scale"];
  var partsOf = (element) => [element, ...element.querySelectorAll("*")];
  function stylesOf(element, names) {
    const computed = window.getComputedStyle(element);
    return names.map((name) => computed.getPropertyValue(name));
  }
  var madeWith = /* @__PURE__ */ new Map();
  var kindOf = (part, group) => part === group ? "" : `${kindOf(
    /** @type {Element} */
    part.parentElement,
    group
  )}<${part.tagName}${part.getAttributeNames().map((name) => name === "x" || name === "y" ? "" : ` ${name}="${part.getAttribute(name)}"`).join("")}>`;
  var isShown = (text) => text.getClientRects().length > 0;
  function createReading() {
    const read = /* @__PURE__ */ new Map();
    const reading = {
      restyled: false,
      /**
       * @template T
       * @param {Element} group
       * @param {string} kind
       * @param {() => T} readLook
       * @returns {T}
       */
      note(group, kind, readLook) {
        const key = `${group.id} ${kind}`;
        if (read.has(key)) return read.get(key);
        const look = readLook();
        read.set(key, look);
        const made = madeWith.get(group.id) ?? /* @__PURE__ */ new Map();
        madeWith.set(group.id, made);
        const now = JSON.stringify(look);
        if (!made.has(kind)) made.set(kind, now);
        else if (made.get(kind) !== now) reading.restyled = true;
        return look;
      },
      /** @param {Element} group */
      opacity: (group) => reading.note(group, "opacity", () => window.getComputedStyle(group).opacity),
      /**
       * The looks of a text's parts, or null for one that is not shown, which gets no copy.
       * @param {Element} group
       * @param {Element} text
       * @param {boolean} [byKind] whether one text of each kind says whether its kind is shown, as a look over the page needs (#2145); a draw asks of each text
       * @returns {PartLook[] | null}
       */
      text(group, text, byKind = false) {
        const key = `${kindOf(text, group)} shown`;
        let shown;
        if (byKind) shown = reading.note(group, key, () => isShown(text));
        else {
          shown = isShown(text);
          reading.note(group, key, () => shown);
        }
        return shown ? partsOf(text).map((part) => reading.note(group, kindOf(part, group), () => ({ paint: stylesOf(part, PAINT_STYLES), shape: stylesOf(part, SHAPE_STYLES) }))) : null;
      },
      /**
       * The shapes of a mixed group that can hide a text under them.
       * @param {Element} group
       */
      opaqueShapes(group) {
        const shapes = (
          /** @type {SVGGeometryElement[]} */
          [...group.querySelectorAll(MIXED_SHAPE_SELECTOR)]
        );
        const looks = reading.note(group, "shapes", () => shapes.map((shape) => {
          const { fill, fillOpacity, opacity } = window.getComputedStyle(shape);
          const opaque = fill !== "none" && !fill.startsWith("rgba") && Number(fillOpacity) === 1 && Number(opacity) === 1 && isShown(shape);
          return opaque ? stylesOf(shape, COVER_STYLES) : null;
        }));
        return shapes.filter((_, i) => looks[i]);
      }
    };
    return reading;
  }
  function copyText(text, looks, copiedOver) {
    const under = (
      /** @type {Element} */
      text.cloneNode(true)
    );
    for (const [i, part] of partsOf(under).entries()) {
      part.removeAttribute("id");
      part.classList.remove("conflict");
      for (const [at, name] of PAINT_STYLES.entries()) part.style.setProperty(name, looks[i].paint[at]);
    }
    return { under, over: copiedOver ? (
      /** @type {Element} */
      under.cloneNode(true)
    ) : void 0, markup: text.outerHTML, looks };
  }
  function readMisses(copy, looks) {
    for (const [i, part] of partsOf(copy).entries()) {
      const { shape } = looks[i];
      looks[i].misses ??= stylesOf(part, SHAPE_STYLES).flatMap((value, at) => value === shape[at] ? [] : [[SHAPE_STYLES[at], shape[at]]]);
    }
  }
  function fitCopies(made) {
    for (const { under, looks } of made) readMisses(under, looks);
    for (const { under, over, looks } of made) {
      for (const copy of over ? [under, over] : [under]) {
        for (const [i, part] of partsOf(copy).entries()) for (const [name, value] of looks[i].misses ?? []) part.style.setProperty(name, value, "important");
      }
    }
  }
  function childGroup(parent, cls) {
    const found = [...parent.children].find((child) => child.getAttribute("class") === cls);
    if (found) return found;
    const made = parent.appendChild(document.createElementNS(SVG_NS, "g"));
    made.setAttribute("class", cls);
    return made;
  }
  function boxed(shape) {
    const { left, top, right, bottom } = shape.getBoundingClientRect();
    return { shape, left, top, right, bottom };
  }
  var BOX_SLACK_PX = 1;
  function isCovered(text, shapes) {
    const onScreen = text.getBoundingClientRect();
    const x = onScreen.left + onScreen.width / 2;
    const y = onScreen.top + onScreen.height / 2;
    const near = shapes.filter(({ left, top, right, bottom }) => x >= left - BOX_SLACK_PX && x <= right + BOX_SLACK_PX && y >= top - BOX_SLACK_PX && y <= bottom + BOX_SLACK_PX);
    if (near.length === 0) return false;
    const box = text.getBBox();
    const middle = new window.DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(text.getCTM() ?? void 0);
    return near.some(({ shape }) => Boolean(text.compareDocumentPosition(shape) & window.Node.DOCUMENT_POSITION_FOLLOWING) && shape.isPointInFill(middle.matrixTransform(shape.getCTM()?.inverse())));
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
  var PAST_COPIES = 64;
  function boxOfCopies(halo) {
    const boxes = (
      /** @type {SVGGraphicsElement[]} */
      [...halo.querySelectorAll(":scope > g")].map((group) => group.getBBox()).filter(({ width }) => width > 0)
    );
    return boxes.length === 0 ? null : boxAround(boxes);
  }
  var haloCopies = /* @__PURE__ */ new Map();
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
    for (const [id, only] of plan) if (!only) madeWith.delete(id);
    const reading = createReading();
    const shapes = [...plan].some(([id, only]) => HALO_MIXED_GROUPS.includes(id) && (!only || only.size > 0)) ? [...board.querySelectorAll(HALO_MIXED_GROUPS.map((id) => `#${id}`).join(", "))].flatMap((group) => reading.opaqueShapes(group)).map(boxed) : [];
    const reads = [];
    for (const [id, only] of plan) {
      const source = board.querySelector(`#${id}`);
      if (!source) continue;
      const texts = only ? [...only].filter((text) => source.contains(text)) : [...source.querySelectorAll("text")];
      const gone = only ? [...only].filter((text) => !texts.includes(text)) : [];
      const mixed = HALO_MIXED_GROUPS.includes(id);
      const copiedOver = HALO_UNDER_GROUPS.includes(id);
      const kept = only && !mixed ? haloCopies.get(id) : void 0;
      const copies = [];
      for (const text of texts) {
        const looks = reading.text(source, text);
        if (kept?.get(text)?.markup === text.outerHTML) continue;
        copies.push([text, looks && !(mixed && isCovered(
          /** @type {SVGGraphicsElement} */
          text,
          shapes
        )) ? copyText(text, looks, copiedOver) : null]);
      }
      reads.push({ id, source, copiedOver, gone, whole: !only, opacity: reading.opacity(source), copies });
    }
    if (reading.restyled) return drawHaloCopies(wholeBoard());
    if (rebuilt) {
      layer?.remove();
      haloCopies.clear();
      layer = document.createElementNS(SVG_NS, "g");
      layer.id = HALO_LAYER_ID;
      layer.setAttribute("pointer-events", "none");
      layer.setAttribute("aria-hidden", "true");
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
        for (const [text, copy] of copies) if (copy) entries.set(text, copy);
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
        for (const [text, entry] of [...copies].reverse()) {
          const old = entries.get(text);
          if (!entry) {
            dropCopies(entries, text);
            continue;
          }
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
    const box = isFirefox() ? null : boxOfCopies(halo);
    if (box) keepInOneLayer(halo, box, PAST_COPIES);
  }
  var OWN_STYLE = `style[id^="${CLASS_PREFIX}"]:not(#${UI_TWEAKS_STYLE_ID})`;
  var holdsHaloGroup = (node) => node instanceof window.Element && (HALO_GROUPS.includes(node.id) || node.querySelector(HALO_GROUP_IDS) !== null);
  var HALO_GROUP_IDS = HALO_GROUPS.map((id) => `#${id}`).join(", ");
  var HALO_GROUP_SELECTOR = HALO_GROUPS.map((id) => `#svgrenderer #${id}`).join(", ");
  function pictureWork(records) {
    const wasIn = /* @__PURE__ */ new Map();
    const attributeBefore = /* @__PURE__ */ new Map();
    for (const record of records) {
      const { type, target } = record;
      if (type === "attributes") {
        const { attributeName, oldValue } = record;
        let before = attributeBefore.get(target);
        if (!before && watchedBoard?.contains(target)) attributeBefore.set(target, before = /* @__PURE__ */ new Map());
        const seen = before?.get(attributeName);
        if (seen) seen.count++;
        else before?.set(attributeName, { old: oldValue, count: 1 });
        continue;
      }
      const { addedNodes, removedNodes } = record;
      for (const node of removedNodes) if (!wasIn.has(node)) wasIn.set(node, true);
      for (const node of addedNodes) if (!wasIn.has(node)) wasIn.set(node, false);
    }
    return {
      /** @param {Node} node */
      wasThere: (node) => wasIn.get(node) === true,
      /** @param {Node} node */
      passingStyle: (node) => node instanceof window.Element && node.matches("style, link") && !node.isConnected && wasIn.get(node) === false,
      /** @param {MutationRecord} record */
      putBack: ({ type, target, attributeName }) => {
        const seen = type === "attributes" ? attributeBefore.get(target)?.get(attributeName) : void 0;
        return seen !== void 0 && seen.count > 1 && seen.old === /** @type {Element} */
        target.getAttribute(String(attributeName));
      }
    };
  }
  function isRestyled() {
    const reading = createReading();
    for (const id of HALO_GROUPS) {
      const group = document.querySelector(`#svgrenderer #${id}`);
      if (!group) continue;
      reading.opacity(group);
      if (HALO_MIXED_GROUPS.includes(id)) reading.opaqueShapes(group);
      for (const text of group.querySelectorAll("text")) {
        const looks = reading.text(group, text, true);
        if (reading.restyled) return true;
        const entry = haloCopies.get(id)?.get(text);
        if (!looks || looks.every(({ misses }) => misses) || entry?.markup !== text.outerHTML) continue;
        readMisses(entry.under, looks);
        if (looks.some(({ misses }) => misses?.length)) return true;
      }
    }
    return reading.restyled;
  }
  function factsOf(record, { wasThere, passingStyle }) {
    const { type, target, attributeName, addedNodes, removedNodes } = record;
    const element = target instanceof window.Element ? target : target.parentElement;
    const facts = { inLayer: false, layerNodeGone: false, ignored: false, noChange: false, groupId: null, inText: null, childList: type === "childList", nodes: [], boardArrival: false, restyling: false };
    if (element?.closest(`#${HALO_LAYER_ID}`)) {
      facts.inLayer = true;
      facts.layerNodeGone = [...removedNodes].some(wasThere);
      return facts;
    }
    if (!element || element.closest(OWN_STYLE) || attributeName === PRESS_CLAIM_ATTRIBUTE) return { ...facts, ignored: true };
    if (attributeName === "class" && (element === document.body || element === document.documentElement) && onlyPrefixedClasses(record.oldValue, element.getAttribute("class"), RULES_RESIZER_CLASS_PREFIX)) return { ...facts, ignored: true };
    if (attributeName === "viewBox" && element.id === "svgrenderer") return { ...facts, ignored: true };
    const changed = [...addedNodes, ...removedNodes].filter((node) => !(node instanceof window.Element && node.matches(OWN_STYLE)) && !passingStyle(node));
    if (type === "childList" && changed.length === 0) return { ...facts, noChange: true };
    const group = element.closest(HALO_GROUP_SELECTOR);
    if (group) {
      facts.groupId = group.id;
      facts.inText = element.closest("text");
      if (!facts.inText && type === "childList") {
        facts.nodes = [...addedNodes, ...removedNodes].filter((node) => node instanceof window.Element).map((node) => {
          const el = (
            /** @type {Element} */
            node
          );
          return { isShape: HALO_MIXED_GROUPS.includes(group.id) && (el.matches(MIXED_SHAPE_SELECTOR) || el.querySelector(MIXED_SHAPE_SELECTOR) !== null), texts: el.matches("text") ? [el] : [...el.querySelectorAll("text")] };
        });
      }
    } else {
      facts.boardArrival = changed.some((node) => element.id === "svgrenderer" && holdsHaloGroup(node) || node instanceof window.Element && (node.id === "svgrenderer" || node.querySelector("#svgrenderer")));
      facts.restyling = element.closest("head") !== null || type !== "childList" && (element.id === "svgrenderer" || element === document.body || element === document.documentElement) || changed.some((node) => node instanceof window.Element && node.matches("style, link"));
    }
    return facts;
  }
  function* changesOfRecords(records) {
    const picture = pictureWork(records);
    for (const record of records) {
      if (!picture.putBack(record)) yield* changesOf(factsOf(record, picture));
    }
  }
  var haloPlanOf = (records) => planOf(changesOfRecords(records), isRestyled);
  var haloWatches = [];
  var watchedBoard = null;
  var isWatchingHalo = () => haloWatches.length > 0;
  var stopHaloWatches = () => {
    for (const watch of haloWatches) watch.disconnect();
    haloWatches = [];
    watchedBoard = null;
  };
  function showHalo(options, digitHalo) {
    const wanted = digitHalo.off ? { ...options, [MARK_HALO]: 0 } : options;
    writeStyle(UI_TWEAKS_HALO_STYLE_ID, buildHaloCss(wanted));
    const on = Boolean(wanted[MARK_HALO]);
    if (on !== isWatchingHalo() || digitHalo.off) watchHaloCopies(on, digitHalo);
  }
  function watchHaloCopies(on, digitHalo) {
    stopHaloWatches();
    haloCopies.clear();
    madeWith.clear();
    document.getElementById(HALO_LAYER_ID)?.remove();
    if (!on) return;
    const keepInStep = (records) => digitHalo.run(() => {
      const all = [...records, ...haloWatches.flatMap((watch) => watch.takeRecords())];
      const plan = haloPlanOf(all);
      if (plan.size > 0) drawHaloCopies(plan);
      watchBoard();
      for (const watch of haloWatches) watch.takeRecords();
    });
    const board = new window.MutationObserver(keepInStep);
    const page = new window.MutationObserver(keepInStep);
    const roots = new window.MutationObserver(keepInStep);
    haloWatches = [board, page, roots];
    roots.observe(document.documentElement, { attributes: true, attributeOldValue: true });
    if (document.body) roots.observe(document.body, { attributes: true, attributeOldValue: true });
    page.observe(document.documentElement, { subtree: true, childList: true });
    page.observe(document.head, { subtree: true, childList: true, attributes: true, characterData: true });
    const watchBoard = () => {
      const now = document.querySelector("#svgrenderer");
      if (now === watchedBoard) return;
      board.disconnect();
      watchedBoard = now;
      if (now) board.observe(now, { subtree: true, childList: true, attributes: true, attributeOldValue: true, characterData: true });
    };
    watchBoard();
    digitHalo.run(() => drawHaloCopies(wholeBoard()));
    for (const watch of haloWatches) watch.takeRecords();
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

  // src/ui-tweaks/screenshot-button.js
  var BUTTON_NAME = "uitweaksscreenshot";
  var BUTTON_LABEL = "Screenshot";
  var ICON = '<div class="icon"><svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="M9 4.5h6l1.5 2.3H20a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.8a2 2 0 0 1 2-2h3.5ZM12 8.7a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9ZM12 10.7a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5Z"/></svg></div>';
  function createScreenshotButton(guard) {
    const { screenshotButton: feature } = guard.features;
    let wanted = false;
    let present = false;
    let wired = false;
    const drawn = () => (
      /** @type {HTMLElement | null} */
      document.querySelector(`#control-${BUTTON_NAME}`)
    );
    function nameButton() {
      const button = drawn();
      if (button) nameToolButton(button, BUTTON_LABEL, guard.offNote([feature]));
    }
    const open = feature.bind(() => {
      const opening = Framework.features.screenshot.handleOpenDialog();
      if (!document.querySelector(".dialog")) return opening;
    });
    const draw = () => feature.run(() => {
      if (!present || wanted === (drawn() !== null)) return;
      if (!wanted) return removeBottomRowButton(Framework, Framework.app, BUTTON_NAME);
      installBottomRowButton(Framework, Framework.app, { name: BUTTON_NAME, title: BUTTON_LABEL, content: ICON, onClick: open });
      wired = true;
      nameButton();
    });
    feature.onSkip(() => {
      if (wired) nameButton();
      else drawn()?.remove();
    });
    feature.whenPresent(() => {
      present = true;
      draw();
    });
    return (on) => {
      wanted = on;
      draw();
    };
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
      options[TUCK_TOTALS] && tuckTotalsCss([`${scope} .sample-label`, `${scope} .${CAGE_LABEL_BOX_CLASS}`]),
      halo && `${scope} text { stroke: none !important; }
${haloStrokeCss(`${scope} .${HALO_CLASS}`, halo, options[HALO_STRENGTH])}${haloWeightCss([`${scope} .${HALO_CLASS} .sample-candidate`, `${scope} .${HALO_CLASS} .sample-pencilmark`], halo, markWeightPx(options))}`
    ].filter(Boolean).join("\n");
  }
  function sampleBoardSvg(options, { compactMarks = false } = {}) {
    const size = SAMPLE_CELL;
    const cells = SAMPLE_COLORS.map((key, i) => `<rect x="${i * size}" y="0" width="${size}" height="${size}" fill="var(--cell-color-${key}, #ccc)" fill-opacity="var(--cell-color-opacity, 0.6)" stroke="#888" stroke-width="1"/>`);
    const text = (cls, x, y, content, extra = "") => `<text class="${cls}" x="${x}" y="${y}"${extra}>${content}</text>`;
    const centered = (cls, cell, content, extra = "") => text(cls, rem(cell * size + size / 2), rem(SAMPLE_TEXT_Y), content, extra);
    const corners = (cell, digits) => digits.map((digit, i) => centered(`sample-pencilmark cell-pencilmark pm-${i}`, cell, digit, ` data-val="${digit}"`));
    const left = 4 * size + CAGE_INSET;
    const right = 5 * size - CAGE_INSET;
    const nine = compactMarks ? "1-9" : "123456789";
    const texts = [
      centered("sample-given", 0, "5"),
      centered("sample-value", 1, "7"),
      centered("sample-candidate", 2, nine, ` data-count="${nine.length}"`),
      ...corners(3, ["1", "2", "3"]),
      centered("sample-candidate", 3, "4567", ' data-count="4"'),
      text("sample-label", rem(4 * size + CAGE_LABEL_X), rem(CAGE_LABEL_Y), "15"),
      ...corners(4, ["1", "2"])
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

  // lib/dialog-rows.js
  var small = (hint) => hint ? `<small>${hint}</small>` : "";
  var switchRow = (prefix, { id, label, hint }) => `<label class="${prefix}option"><input type="checkbox" class="${SWITCH_CLASS}" data-option="${id}"><span>${label}${small(hint)}</span></label>`;
  var rangeRow = (prefix, { name, label, hint, range: { min, max, step } }) => `<div class="${prefix}option"><label class="${prefix}choice"><span>${label}</span><input type="range" class="${prefix}range" data-option="${name}" min="${min}" max="${max}" step="${step}"><output data-readout="${name}"></output></label>${small(hint)}</div>`;
  var hiddenRowClass = (prefix) => `${prefix}row-hidden`;
  var hiddenRowRule = (editor, prefix) => `${editor} .${hiddenRowClass(prefix)} { visibility: hidden; }`;
  var rowRules = (editor, prefix) => [
    `${editor} .${prefix}option { margin: 6px 0; }`,
    `${editor} .${prefix}choice { display: grid; grid-template-columns: 10em 1fr 4em; align-items: center; gap: 12px; }`,
    `${editor} .${prefix}range { min-width: 0; }`,
    `${editor} .${prefix}choice select { min-width: 0; align-self: center; }`,
    `${editor} .${prefix}choice output { text-align: right; }`
  ];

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
  var DIALOG_ID = `${CLASS_PREFIX}dialog`;
  var DIALOG_STYLE_ID = `${DIALOG_ID}-style`;
  var COLUMNS = "minmax(0, 400px) minmax(0, 450px)";
  var ROW_HIDDEN = hiddenRowClass(CLASS_PREFIX);
  var DIALOG_CSS = [
    twoColumnCss({ editor: `#${DIALOG_ID}`, prefix: CLASS_PREFIX, columns: COLUMNS, width: "max-content" }),
    `#${DIALOG_ID} input[data-option]:disabled { opacity: 0.5; cursor: default; }`,
    ...rowRules(`#${DIALOG_ID}`, CLASS_PREFIX),
    hiddenRowRule(`#${DIALOG_ID}`, CLASS_PREFIX),
    `#${DIALOG_ID} .${CLASS_PREFIX}sample-holder { margin: 6px 0 10px; }`,
    `#${DIALOG_ID} [data-color-page] { font: inherit; min-height: ${MIN_TARGET_PX}px; margin: 4px 8px 4px 0; padding: 4px 12px; }`,
    `#${DIALOG_ID} [data-color-page]:disabled { opacity: 0.5; }`,
    // The notice bars sit at the foot of the page, where this dialog's buttons reach on a laptop's height, so they go to the top while it is open.
    `${hostWithDialog(`#${DIALOG_ID}`)} { top: 8px !important; bottom: auto !important; }`
  ].join("\n");
  var optionRow = (option) => switchRow(CLASS_PREFIX, option);
  var sliderRow = (name, label, hint) => rangeRow(CLASS_PREFIX, { name, label, hint, range: SIZE_RANGES[name] });
  var { layout, sectionTitle, divider } = twoColumnHtml(CLASS_PREFIX);
  var SWITCH_ROWS_TITLE = sectionTitle("Keys and buttons");
  var BOARD_TEXT_ROWS = sectionTitle("Board text") + `<div class="${CLASS_PREFIX}sample-holder"></div>` + sliderRow(MARK_HALO, MARK_HALO_LABEL, "An outline behind every number, so it reads on colored cells. Large sizes can slow big puzzles.") + sliderRow(HALO_STRENGTH, HALO_STRENGTH_LABEL, "Lower is fainter.") + sliderRow(DIGIT_SIZE, "Digit size", "Custom puzzle fonts keep their own size.") + sliderRow(CENTER_MARK_SIZE, "Center mark size", "Marks stop growing at the edge of their cell.") + sliderRow(CORNER_MARK_SIZE, "Corner mark size", "Large marks may overlap.") + sliderRow(MARK_WEIGHT, MARK_WEIGHT_LABEL, "Thickens center and corner marks.") + optionRow({ id: TUCK_TOTALS, label: "Tuck killer totals into the corner", hint: "" });
  var COLOR_PAGE_ROWS = sectionTitle("Color pages") + `<div class="${CLASS_PREFIX}option"><button type="button" data-color-page="add">Add color page</button> <button type="button" data-color-page="remove">Remove last added page</button><small>Each page adds nine cell colors. Removing one turns its cells gray.</small></div>`;
  var dialogBody = () => layout(
    SWITCH_ROWS_TITLE + OPTIONS.map(optionRow).join(""),
    BOARD_TEXT_ROWS + divider + COLOR_PAGE_ROWS
  );

  // src/ui-tweaks/page.js
  function runPage(guard, { version: scriptVersion }) {
    const { saved, letterKeys, rightDrag, screenshotButton, colorPages, wheel, welcomeBar, digitHalo, settings: settingsEntry } = guard.features;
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
    const storedPalette = () => savedPalette(Framework.getData(PALETTE_KEY)) ?? currentPalette();
    function savePalette(steps) {
      colorPages.runInDialog(() => {
        const tool = Framework.app.tools.colour;
        const stored = storedPalette();
        const next = steps.reduce((palette, step) => step(palette) ?? palette, stored);
        if (samePalette(next, stored) && samePalette(next, tool.palette)) return;
        writeOrRestore(() => {
          const was = tool.palette;
          return () => tool.setPalette(was);
        }, () => {
          tool.setPalette(next);
          tool.savePalette(next);
        });
      });
    }
    const snapshotPalette = () => snapshotStore(savedOptionsStore, [PALETTE_KEY], () => {
      const was = currentPalette();
      return () => colorPages.run(() => {
        if (was) Framework.app.tools.colour.setPalette(was);
      });
    });
    let recentreBoard = () => {
    };
    function showBoard(shown = options) {
      writeStyle(UI_TWEAKS_STYLE_ID, buildBoardCss(shown));
      showHalo(shown, digitHalo);
    }
    function previewBoardText(draft) {
      const shown = { ...options };
      for (const name of BOARD_TEXT_NAMES) shown[name] = draft[name];
      showBoard(shown);
    }
    let showScreenshotButton = () => {
    };
    function applyOptions(next) {
      const rightDragTurnedOn = next.rightDrag && !options.rightDrag;
      options = next;
      if (rightDragTurnedOn) recentreBoard();
      showBoard();
      applyLetterKeys(next);
      showScreenshotButton(next.screenshotButton);
    }
    digitHalo.onSkip(() => showBoard());
    const dialogs = guard.dialogsFor(settingsEntry);
    const savedOptionsStore = guard.storeFor(saved);
    function openDialog() {
      const { draft, changed, snapshot, save, restore, paste } = settingsDraft({ table: optionsTable, store: savedOptionsStore, current: () => options, apply: applyOptions, show: (name) => showDraft(name), runInDialog: (read) => saved.runInDialog(read), canRestore: (name) => !field(name).disabled });
      let pages = null;
      let pageSteps = [];
      const draftPalette = () => pages ?? currentPalette();
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX,
        name: SCRIPT_NAME,
        version: scriptVersion,
        detailsPage: "ui-tweaks.html",
        off: guard.off,
        bodyId: DIALOG_ID,
        styleId: DIALOG_STYLE_ID,
        css: DIALOG_CSS,
        changed: () => changed() || pageSteps.length > 0,
        centerOverBoard: false,
        snapshot,
        feature: settingsEntry,
        save: () => {
          save();
          if (pageSteps.length > 0) savePalette(pageSteps);
        },
        copyPaste: {
          copied: () => saved.runInDialog(() => copiedSettings(savedOptionsStore)),
          readers: READERS,
          report: (values, skipped, from) => pasteReport(Object.keys(values).length, skipped, from) + leftOutNote(storedPalette(), values[COLOR_PAGES_KEY]),
          snapshot: () => undoAll([snapshot(), snapshotPalette()]),
          apply: (values) => {
            const copied = values[COLOR_PAGES_KEY];
            if (copied && !colorPages.off) savePalette([(palette) => withCopiedPages(palette, copied)]);
            paste(values);
            if (copied) redraftAdds();
            drawSample();
          }
        },
        restore: () => restoreDefaults(),
        // A Board text row has shown its change on the board; closing without Save puts the saved ones back (a Save has made them the saved ones).
        onClosed: () => previewBoardText(options)
      });
      if (!body) return;
      const field = (name) => (
        /** @type {HTMLInputElement} */
        body.querySelector(`[data-option="${name}"]`)
      );
      const drawSample = () => {
        previewBoardText(draft);
        const holder = body.querySelector(`.${CLASS_PREFIX}sample-holder`);
        if (!holder) return;
        holder.innerHTML = sampleBoardSvg(draft, { compactMarks: Boolean(Framework.getSetting("compactmarks")) });
        fitCageLabelBox(holder);
      };
      const showDraft = (name) => {
        if (SIZE_NAMES.includes(name)) {
          field(name).value = String(draft[name]);
          body.querySelector(`output[data-readout="${name}"]`).textContent = sizeText(name, draft[name]);
          if (name === MARK_HALO) field(HALO_STRENGTH).closest(`.${CLASS_PREFIX}option`).classList.toggle(ROW_HIDDEN, draft[MARK_HALO] === 0);
        } else field(name).checked = draft[name];
      };
      const redraftAdds = () => {
        const adds = pageSteps.filter((step) => step === addColorPage);
        pages = null;
        pageSteps = [];
        colorPages.run(() => adds.forEach((add) => {
          const more = add(draftPalette());
          if (!more) return;
          pages = more;
          pageSteps.push(add);
        }));
        showPageButtons();
      };
      const restoreDefaults = () => {
        restore();
        drawSample();
        colorPages.run(() => {
          const palette = draftPalette();
          if (!palette) return;
          pages = withoutAddedPages(palette) ?? pages;
          pageSteps = [withoutAddedPages];
        });
        showPageButtons();
      };
      body.innerHTML = dialogBody();
      const disable = (name, why) => {
        field(name).disabled = true;
        field(name).parentElement.querySelector("small").textContent = why;
      };
      if (rowIsCapped(document, UI_TWEAKS_STYLE_ID)) disable("wrapButtons", "Auto Color Cells or Adjustable Grid Labels already wraps this row, so this has no effect.");
      if (screenshotButton.off) disable("screenshotButton", "Off because SudokuPad changed.");
      if (boardIsLocked()) disable("rightDrag", "Large Puzzle Tools always does this, so this has no effect.");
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
            const current = draftPalette();
            pages = change(current) ?? pages;
            if (change === addColorPage) return pageSteps.push(addColorPage);
            if (pageSteps.at(-1) === addColorPage) return pageSteps.pop();
            const keys = lastAddedPage(current);
            pageSteps.push((palette) => removeColorPage(palette, keys));
          });
          showPageButtons();
        }));
      }
      showPageButtons();
      OPTION_ROWS.forEach((row) => {
        showDraft(row.name);
        const sized = SIZE_NAMES.includes(row.name);
        field(row.name).addEventListener(sized ? "input" : "change", settingsEntry.bind((event) => {
          draft[row.name] = sized ? Number(event.target.value) : event.target.checked;
          showDraft(row.name);
          if (BOARD_TEXT_NAMES.includes(row.name)) drawSample();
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
      button.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: left + width / 2, clientY: top + height / 2 }));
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
        if (overBoard && wheelClaimed(event, Framework.features?.largepuzzle)) return;
        const delta = wheelDelta(event);
        if (delta === 0) return;
        if (event.shiftKey) {
          if (!overBoard) return;
          event.preventDefault();
          event.stopPropagation();
          const { clientX, clientY, deltaMode } = event;
          document.querySelector(BOARD_SELECTOR).dispatchEvent(new window.WheelEvent("wheel", { bubbles: true, cancelable: true, clientX, clientY, deltaMode, deltaY: delta }));
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        const next = accumulateWheel(state, delta, performance.now());
        state = next.state;
        if (next.steps !== 0) stepTool(next.steps);
      }), { capture: true, passive: false });
    }
    const start = () => {
      listenForWheel();
      showColorPages();
      wrapSetLetterMode();
      showScreenshotButton = createScreenshotButton(guard);
      applyOptions(saved.run(() => readOptions(Framework), () => DEFAULT_OPTIONS));
      openOnDigits(savedOptionsStore);
      rightDrag.whenPresent(() => {
        recentreBoard = limitRightDrag(rightDrag, Framework.features.largepuzzle, () => options.rightDrag);
      });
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
  var VERSION = "0.1.210";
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
    screenshotButton: {
      label: "screenshot button",
      late: true,
      needs: {
        "Framework.features.screenshot.handleOpenDialog": "function",
        "Framework.addControlButton": "function",
        "Framework.removeControlButton": "function",
        "Framework.app.refreshControls": "function"
      }
    },
    colorPages: { label: "extra color pages", needs: { "Framework.app.tools": "object", "Framework.app.tools.colour.setPalette": "function", "Framework.app.tools.colour.savePalette": "function" } },
    wheel: { label: "mouse wheel", needs: { "Framework.app.tools": "object" } },
    welcomeBar: welcomeBarFeature(SCRIPT_ID),
    digitHalo: {
      label: "digit halo",
      needs: {}
    },
    settings: settingsFeature({ saves: true })
  };
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { version: VERSION })));
  return __toCommonJS(ui_tweaks_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
