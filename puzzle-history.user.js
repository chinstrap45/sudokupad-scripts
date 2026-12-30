// ==UserScript==
// @name         SudokuPad Puzzle History
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.1.112
// @author       ChinStrap
// @description  A list of the puzzles you have played, with a picture of each board. It keeps a backup of your progress and can restore it when it is lost.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/puzzle-history.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @match        https://logic-masters.de/Raetselportal/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/puzzle-history.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/puzzle-history.user.js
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

  // src/puzzle-history/puzzle-history.js
  var puzzle_history_exports = {};
  __export(puzzle_history_exports, {
    FEATURES: () => FEATURES,
    LIMIT_BYTES: () => LIMIT_BYTES,
    PROBLEMS: () => PROBLEMS,
    READERS: () => READERS,
    VERSION: () => VERSION,
    WARN_BYTES: () => WARN_BYTES,
    createBudget: () => createBudget,
    fileName: () => fileName,
    fileText: () => fileText,
    filterRows: () => filterRows,
    isCopied: () => isCopied,
    isInTab: () => isInTab,
    mergePuzzle: () => mergePuzzle,
    nextCopy: () => nextCopy,
    puzzleCopies: () => puzzleCopies,
    puzzleRows: () => puzzleRows,
    readDifficulty: () => readDifficulty,
    readFile: () => readFile,
    readPuzzlePage: () => readPuzzlePage,
    relativeDate: () => relativeDate,
    restoreWrites: () => restoreWrites,
    rowState: () => rowState,
    savedMoves: () => savedMoves,
    sortRows: () => sortRows,
    storedSize: () => storedSize,
    tabCounts: () => tabCounts
  });

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var rem = (value) => Math.round(value * 100) / 100;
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
  function onDocumentReady(start) {
    inBrowser(() => {
      if (document.readyState !== "loading") return start();
      document.addEventListener("DOMContentLoaded", () => start(), { once: true });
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
  function setDialogStatus(dialog, message, { error = false } = {}) {
    const status = (
      /** @type {HTMLElement} */
      dialog.querySelector(STATUS_SELECTOR)
    );
    status.textContent = message;
    if (error) status.dataset.tone = "error";
    else delete status.dataset.tone;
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
  var OFF_NOTE_ATTRIBUTE = 'data-role="off-note"';
  function setOffNote(dialog, off) {
    dialog.querySelector(`[${OFF_NOTE_ATTRIBUTE}]`).textContent = off.length > 0 ? `Off because SudokuPad changed: ${off.join(", ")}` : "";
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
  function showActionBar({ feature, className, attribute, text, hideOnBoardPress = false, action, onAction, onDismiss }) {
    const { bar, line, dismiss } = newBar(className, attribute);
    line.textContent = text;
    const release = keepPressKeys(feature, bar);
    const takeAway = () => {
      bar.remove();
      release();
    };
    const stopWatching = hideOnBoardPress ? onBoardPress(feature, takeAway) : () => {
    };
    const close = () => {
      stopWatching();
      takeAway();
    };
    if (action) {
      const button = actionButton(action.act);
      button.textContent = action.label;
      bar.insertBefore(button, dismiss);
      button.addEventListener("click", feature.bind(() => {
        close();
        onAction();
      }));
    }
    dismiss.addEventListener("click", feature.bind(() => {
      close();
      onDismiss();
    }));
    return close;
  }

  // lib/saved-progress.js
  var PROGRESS_PREFIX = "progress_";
  var progressKey = (puzzleId) => PROGRESS_PREFIX + puzzleId;
  function readProgress(text) {
    try {
      const progress = JSON.parse(text);
      if (isPlainObject(progress)) return progress;
      console.warn("sudokupad-scripts: a saved progress is not an object:", text);
    } catch (error) {
      console.warn("sudokupad-scripts: a saved progress is not JSON:", error);
    }
    return null;
  }
  function savedTime(text) {
    const time = readProgress(text)?.time;
    return Number.isFinite(time) ? time : null;
  }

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
  function saveEnveloped(store, key, data) {
    const envelope = { v: STORE_VERSION, data };
    if (JSON.stringify(store.getData(key)) === JSON.stringify(envelope)) return;
    store.setData(key, envelope);
  }

  // src/puzzle-history/budget.js
  var WARN_BYTES = 40 * 1e3 * 1e3;
  var LIMIT_BYTES = 50 * 1e3 * 1e3;
  var bytesOf = (text) => new TextEncoder().encode(text).length;
  var storedSize = (key, value) => bytesOf(key) + bytesOf(JSON.stringify(JSON.stringify(value)));
  function createBudget(held, limit) {
    let total = null;
    const sizeOf = (key) => {
      const value = held.get(key);
      return value === null ? 0 : storedSize(key, value);
    };
    const sum = () => total ??= held.keys().reduce((bytes, key) => bytes + sizeOf(key), 0);
    return {
      total: sum,
      forget() {
        total = null;
      },
      // False, with nothing written, for a write that would take the total past `cap`. One that makes a value no bigger is always taken.
      /** @param {string} key @param {unknown} value */
      write(key, value, cap = limit) {
        const grows = storedSize(key, value) - sizeOf(key);
        if (grows > 0 && sum() + grows > cap) return false;
        held.set(key, value);
        if (total !== null) total += grows;
        return true;
      },
      // Whether every write together fits under `cap`, which is what `write` asks of each one, for a set of writes that is taken whole or not at all.
      /** @param {[string, unknown][]} writes @param {number} cap */
      fits(writes, cap) {
        const grows = writes.reduce((bytes, [key, value]) => bytes + storedSize(key, value) - sizeOf(key), 0);
        return grows <= 0 || sum() + grows <= cap;
      },
      /** @param {string} key */
      remove(key) {
        const bytes = sizeOf(key);
        held.remove(key);
        if (total !== null) total -= bytes;
      }
    };
  }

  // lib/color-math.js
  var clamp255 = (x) => Math.max(0, Math.min(255, x));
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

  // lib/pen-presets.js
  var SUDOKUPAD_PEN_COLORS = Object.freeze({
    1: "#1f8020",
    2: "#e87cf1",
    3: "#e49632",
    4: "#f53a37",
    5: "#d2be32",
    6: "#3d99f5",
    7: "#d6d6d6",
    8: "#7c7c7c",
    9: "#000000"
  });
  var PEN_COLOR_NUMBERS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  var SUDOKUPAD_PRESET = "sudokupad";
  var PALETTE_PRESET_LABELS = {
    "page-1": "Darker page 1",
    "page-2": "Darker page 2",
    "page-3": "Darker page 3",
    [SUDOKUPAD_PRESET]: "SudokuPad colors"
  };
  var SUDOKUPAD_SET = Object.freeze({ colors: SUDOKUPAD_PEN_COLORS, preset: SUDOKUPAD_PRESET, missing: Object.freeze([]) });

  // lib/color-set.js
  var CUSTOM = "custom";
  var hexColor = (text) => {
    const rgb = parseColor(text);
    return rgb ? toHex(rgb) : void 0;
  };
  function savedColorSet(data, presets) {
    if (!isPlainObject(data) || !PEN_COLOR_NUMBERS.some((n) => savedHex(data[n]))) return null;
    const colors = Object.fromEntries(PEN_COLOR_NUMBERS.map((n) => [n, savedHex(data[n]) ?? SUDOKUPAD_PEN_COLORS[n]]));
    return { colors, preset: presets.includes(data.preset) ? data.preset : CUSTOM, missing: [], fromPreset: null };
  }

  // lib/note-keys.js
  var KEY_PREFIX = "TextAnywhere_";
  var NOTES_PREFIX = KEY_PREFIX + "notes_";
  var INDEX_KEY = KEY_PREFIX + "index";
  var CHANGES_PREFIX = KEY_PREFIX + "changes_";
  var COLORS_KEY = KEY_PREFIX + "colors";
  var OUTLINE_KEY = KEY_PREFIX + "outline";
  var BOX_KEY = KEY_PREFIX + "box";
  var FRAME_KEY = KEY_PREFIX + "frame";
  var FONT_KEY = KEY_PREFIX + "font";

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

  // lib/note-record.js
  var UNDO_MARK = { pen: PEN_CLAIMS.textAnywhereUndoMark.values[0], row: PEN_CLAIMS.textAnywhereUndoMark.row, col: PEN_CLAIMS.textAnywhereUndoMark.col };
  var plainItem = (item) => JSON.parse(JSON.stringify(item));
  var sameItems = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  var placeOf = (items, { at, removed }) => {
    if (removed.length === 0) return Math.min(at, items.length);
    const here = (i) => i + removed.length <= items.length && removed.every((item, k) => sameItems(items[i + k], item));
    if (here(at)) return at;
    for (let i = 0; i < items.length; i++) if (here(i)) return i;
    return -1;
  };
  function applyChange(items, change) {
    const next = items.slice();
    for (const splice of change) {
      const place = placeOf(next, splice);
      if (place !== -1) next.splice(place, splice.removed.length, ...splice.added.map(plainItem));
    }
    return next;
  }
  var isUndoMark = (entry, pen) => typeof entry === "string" && entry.startsWith(`pe:${pen}`);
  function recordStates({ start, changes }) {
    const states = [start];
    for (const change of changes) states.push(applyChange(states[states.length - 1], change));
    return states;
  }
  var isSplice = (splice) => splice !== null && typeof splice === "object" && Number.isInteger(splice.at) && splice.at >= 0 && Array.isArray(splice.removed) && Array.isArray(splice.added);
  function readChanges(saved) {
    if (saved === null || saved === void 0) return null;
    if (typeof saved !== "object" || !Array.isArray(saved.start) || !Array.isArray(saved.changes) || !saved.changes.every((change) => Array.isArray(change) && change.every(isSplice))) {
      throw new Error(`the saved changes are not a starting set and a list of changes: ${JSON.stringify(saved).slice(0, 200)}`);
    }
    return saved;
  }

  // lib/page-style-watch.js
  var DARK_PAGE_COLOR_VAR = "--dark-page-color";

  // lib/note-markdown.js
  var CHAR_WIDTH = 0.6;
  var FLAGS = ["bold", "italic", "strike", "underline", "code"];
  var MARKERS = [["**", "bold"], ["__", "underline"], ["~~", "strike"], ["*", "italic"], ["_", "italic"]];
  var isWordChar = (char) => char !== void 0 && /[^\W_]/.test(char);
  var isSpace = (char) => char === void 0 || /\s/.test(char);
  function codeSpans(line) {
    const spans = [];
    let at = line.indexOf("`");
    while (at !== -1) {
      const end = line.indexOf("`", at + 1);
      if (end === -1) return { spans, open: at };
      if (end > at + 1) {
        spans.push([at, end + 1]);
        at = line.indexOf("`", end + 1);
      } else at = end;
    }
    return { spans, open: -1 };
  }
  function parseLine(line) {
    const memo = /* @__PURE__ */ new Map();
    const codeEnds = new Map(codeSpans(line).spans);
    const add = (runs, run) => {
      const last = runs[runs.length - 1];
      if (last && FLAGS.every((flag) => Boolean(last[flag]) === Boolean(run[flag]))) last.text += run.text;
      else runs.push({ ...run });
    };
    function read(at, stop) {
      const key = `${stop}@${at}`;
      const known = memo.get(key);
      if (known) return known;
      const runs = [];
      let i = at;
      let result = null;
      while (i < line.length && !result) {
        const codeEnd = codeEnds.get(i);
        const opener = !codeEnd && MARKERS.find(([mark]) => line.startsWith(mark, i) && !isSpace(line[i + mark.length]) && !(mark === "_" && (isWordChar(line[i - 1]) || line[i + 1] === "_")));
        const inner = opener && read(i + opener[0].length, opener[0]);
        if (codeEnd) {
          add(runs, { text: line.slice(i + 1, codeEnd - 1), code: true });
          i = codeEnd;
        } else if (inner && inner.closed) {
          for (const run of inner.runs) add(runs, { ...run, [opener[1]]: true });
          i = inner.end;
        } else if (stop && line.startsWith(stop, i) && i > at && !isSpace(line[i - 1]) && !(stop === "_" && isWordChar(line[i + 1]))) {
          result = { runs, end: i + stop.length, closed: true };
        } else {
          const mark = opener ? opener[0] : line[i];
          add(runs, { text: mark });
          i += mark.length;
        }
      }
      result ??= { runs, end: i, closed: false };
      memo.set(key, result);
      return result;
    }
    return read(0, "").runs;
  }
  var INDENT_SPACES = 2;
  var INDENT = `((?:${" ".repeat(INDENT_SPACES)})*)`;
  var BULLET_MARK = new RegExp(`^${INDENT}[-*] `);
  var NUMBER_MARK = new RegExp(`^${INDENT}(\\d+\\.) `);
  var CHECK_MARK = new RegExp(`^${INDENT}([-*] )?\\[([ xX]?)\\](?: |$)`);
  var HEADER_MARK = /^(#{1,3}) /;
  var SUBTEXT_MARK = "-# ";
  var isTicked = (state) => /x/i.test(state);
  var listMark = (indent, mark) => ({ ...mark, bullet: true, ...indent && { level: indent.length / INDENT_SPACES } });
  function parseBlock(line) {
    const check = CHECK_MARK.exec(line);
    if (check) {
      const checked = isTicked(check[3]);
      return [listMark(check[1], { text: checked ? "\u2611" : "\u2610", checked }), ...parseLine(line.slice(check[0].length))];
    }
    const bullet = BULLET_MARK.exec(line);
    if (bullet) return [listMark(bullet[1], { text: "\u2022" }), ...parseLine(line.slice(bullet[0].length))];
    const number = NUMBER_MARK.exec(line);
    if (number) return [listMark(number[1], { text: number[2], numbered: true }), ...parseLine(line.slice(number[0].length))];
    const header = HEADER_MARK.exec(line);
    if (header) return [{ text: "", header: header[1].length }, ...parseLine(line.slice(header[0].length))];
    return line.startsWith(SUBTEXT_MARK) ? [{ text: "", subtext: true }, ...parseLine(line.slice(SUBTEXT_MARK.length))] : parseLine(line);
  }
  var FENCE_OPEN = /^```[^\s`]*[ \t]*$/;
  var FENCE_CLOSE = /^```[ \t]*$/;
  function lineKinds(lines) {
    let fenced = false;
    return lines.map((line) => {
      if ((fenced ? FENCE_CLOSE : FENCE_OPEN).test(line)) {
        fenced = !fenced;
        return "fence";
      }
      return fenced ? "code" : "text";
    });
  }
  var isBullet = (runs) => Boolean(runs[0]?.bullet);
  var BULLET_INDENT_EM = 1.2;
  var NUMBER_DIGIT_EM = 0.5;
  var HEADER_SCALES = [1.5, 1.25, 1.1];
  var SUBTEXT_SCALE = 0.8;
  var SUBTEXT_OPACITY = 0.6;
  var levelIndentEm = (mark) => (mark.level ?? 0) * BULLET_INDENT_EM;
  var markerIndentEm = (mark) => BULLET_INDENT_EM + (mark.numbered ? Math.max(0, mark.text.length - 2) * NUMBER_DIGIT_EM : 0);
  var isSizedLine = (runs) => Boolean(runs[0]?.header || runs[0]?.subtext);
  var lineScale = (runs) => runs[0]?.header ? HEADER_SCALES[runs[0].header - 1] : runs[0]?.subtext ? SUBTEXT_SCALE : 1;
  function parseMarkdown(text) {
    const lines = text.split("\n");
    const kinds = lineKinds(lines);
    return lines.map((line, i) => kinds[i] === "fence" ? [{ text: "", fence: true }] : kinds[i] === "code" ? [{ text: line }] : parseBlock(line));
  }
  var parsedTexts = /* @__PURE__ */ new Map();
  function parsedText(text) {
    if (!parsedTexts.has(text)) parsedTexts.set(text, parseMarkdown(text));
    return (
      /** @type {Run[][]} */
      parsedTexts.get(text)
    );
  }
  var shownLength = (runs) => runs.reduce((sum, run) => sum + run.text.length, 0);
  function lineChars(runs) {
    const markerChars = isBullet(runs) ? (levelIndentEm(runs[0]) + markerIndentEm(runs[0])) / CHAR_WIDTH - runs[0].text.length : 0;
    return (shownLength(runs) + markerChars) * lineScale(runs);
  }
  var isFence = (runs) => Boolean(runs[0]?.fence);
  function pieceKinds(lines) {
    const pieces = [];
    for (let i = 0; i < lines.length; i++) {
      const runs = lines[i];
      if (isFence(runs)) {
        const body = [];
        for (i++; i < lines.length && !isFence(lines[i]); i++) body.push(lines[i][0].text);
        if (body.length) pieces.push({ kind: "code", block: true, empty: false, lines: body });
      } else if (isBullet(runs)) pieces.push({ kind: "bullet", block: true, empty: false, runs, index: i });
      else if (isSizedLine(runs)) pieces.push({ kind: "sized", block: true, empty: false, runs });
      else pieces.push({ kind: "plain", block: false, empty: runs.length === 0, runs });
    }
    return pieces;
  }

  // lib/note-render.js
  var CLASS_PREFIX = "text-anywhere-";
  var TEXT_CLASS = `${CLASS_PREFIX}text`;
  var TEXT_BACKGROUND_CLASS = `${CLASS_PREFIX}text-bg`;
  var CHECK_CLASS = `${CLASS_PREFIX}check`;
  var CHECK_DONE_CLASS = `${CLASS_PREFIX}check-done`;
  var CODE_CLASS = `${CLASS_PREFIX}code`;
  var STRIKE_CLASS = `${CLASS_PREFIX}strike`;
  var STRIKE_PIECE_CLASS = `${CLASS_PREFIX}strike-piece`;
  var CODE_BLOCK_CLASS = `${CLASS_PREFIX}code-block`;
  var SCROLLS_CLASS = `${CLASS_PREFIX}scrolls`;
  var DONE_OPACITY = 0.6;
  var LINE_HEIGHT = 1.15;
  var BOX_WIDTH_EM = 16;
  var BOX_LINES = 8;
  var BACKGROUND_PAD_X = 0.35;
  var BACKGROUND_PAD_Y = 0.15;
  var BACKGROUND_RADIUS = 0.3;
  var BOX_SHAPE_CSS = `padding: ${BACKGROUND_PAD_Y}em ${BACKGROUND_PAD_X}em; border-radius: ${BACKGROUND_RADIUS}em;`;
  var OUTLINE_EM = { none: 0, thin: 0.07, medium: 0.14 };
  var OUTLINES = Object.keys(OUTLINE_EM);
  var DEFAULT_OUTLINE = "medium";
  var readOutline = (saved) => OUTLINES.includes(saved) ? saved : DEFAULT_OUTLINE;
  var DEFAULT_OPACITY = 100;
  var NOTE_COLOR_COUNT = PEN_COLOR_NUMBERS.length;
  var colorVar = (n) => `--text-anywhere-color-${n}`;
  var PIXEL_VAR = "--text-anywhere-px";
  var NOTE_OPACITY_VAR = "--text-anywhere-note-opacity";
  var NOTE_COLOR_VAR = "--text-anywhere-note-color";
  var NOTE_OWN_COLOR_VAR = "--text-anywhere-own-color";
  var BODY_BG_VAR = "--body-bg";
  var PAGE_BACKGROUND = `var(${BODY_BG_VAR}, #fff)`;
  var MARGIN_COLOR = `var(${DARK_PAGE_COLOR_VAR}, ${PAGE_BACKGROUND})`;
  var TEXT_KIND = "text";
  var roundToTenth = (value) => Math.round(value * 10) / 10;
  var isNumber = (value) => typeof value === "number" && Number.isFinite(value);
  function savedColorNumber(value) {
    const n = typeof value === "string" && /^[0-9]$/.test(value) ? Number(value) : value;
    return Number.isInteger(n) && n >= 1 && n <= NOTE_COLOR_COUNT ? n : void 0;
  }
  var isStoredOpacity = (value) => value === void 0 || isNumber(value) && value > 0 && value <= 100;
  var isStoredSize = (value) => Number.isInteger(value) && value > 0;
  var isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(isNumber);
  var isBox = (box) => isPoint(box) && box.every((side) => side > 0);
  var isTextNote = (note) => isPlainObject(note) && note.kind === TEXT_KIND && savedColorNumber(note.color) !== void 0 && isStoredOpacity(note.opacity) && (note.bg === void 0 || note.bg === true) && (note.box === void 0 || isBox(note.box)) && isStoredSize(note.size) && typeof note.text === "string" && note.text.length > 0 && (isPoint(note.at) ? note.fixed === void 0 : note.at === void 0 && isPoint(note.fixed));
  function readNotes(saved) {
    if (saved === null || saved === void 0) return { notes: [], kept: [] };
    if (!Array.isArray(saved)) throw new Error(`the saved notes are not a list: ${JSON.stringify(saved).slice(0, 200)}`);
    const read = { notes: [], kept: [] };
    for (const entry of saved) (isTextNote(entry) ? read.notes : read.kept).push(entry);
    return read;
  }
  var DRAWN_SIZE = /* @__PURE__ */ Symbol("drawn size");
  function noteSize(note) {
    if (note.box) return note.box;
    if (note[DRAWN_SIZE]) return note[DRAWN_SIZE];
    const lines = parsedText(note.text);
    const widths = lines.map((runs) => Math.max(1, lineChars(runs)) * CHAR_WIDTH);
    const rows = widths.reduce((sum, width, i) => sum + Math.ceil(width / BOX_WIDTH_EM) * lineScale(lines[i]), 0);
    return [Math.min(BOX_WIDTH_EM, Math.max(...widths)) * note.size, Math.min(BOX_LINES, rows) * LINE_HEIGHT * note.size];
  }
  function textRect(note) {
    const [width, height] = noteSize(note);
    const [x, y] = note.at;
    return { left: x, right: x + width, top: y, bottom: y + height };
  }
  var backgroundPadding = (note) => [BACKGROUND_PAD_X, BACKGROUND_PAD_Y].map((share) => share * note.size);
  function notePadding(note, outline) {
    return note.bg ? backgroundPadding(note) : Array(2).fill(OUTLINE_EM[outline] * note.size);
  }
  var HALO_SHADOWS = 16;
  function haloShadow(outline, color) {
    const reach = OUTLINE_EM[outline];
    if (reach === 0) return "none";
    const em = (value) => Math.round(value * 1e3) / 1e3;
    return Array.from({ length: HALO_SHADOWS }, (_, k) => {
      const angle = 2 * Math.PI * k / HALO_SHADOWS;
      return `${em(reach * Math.cos(angle))}em ${em(reach * Math.sin(angle))}em 0 ${color}`;
    }).join(", ");
  }
  function tintGround({ ink, light }) {
    const [own, ground] = [ink, light].map(parseColor);
    if (!own || !ground) return null;
    return toHex(own.map((channel, i) => channel * BOX_TINT_PERCENT / 100 + ground[i] * (1 - BOX_TINT_PERCENT / 100)));
  }
  var BOX_WHITE = "#ffffff";
  var DEFAULT_BOX_COLOR = "page";
  var BOX_YELLOW = "#fff4b0";
  var BOX_TINT_PERCENT = 15;
  var BOXES = {
    page: { label: "Page", fill: (_noteColor, backdrop) => backdrop, ground: ({ page }) => page },
    white: { label: "White", fill: () => BOX_WHITE, ground: () => null },
    yellow: { label: "Yellow", fill: () => BOX_YELLOW, ground: () => null },
    tint: { label: "Tint", fill: (noteColor) => `color-mix(in srgb, ${noteColor} ${BOX_TINT_PERCENT}%, ${PAGE_BACKGROUND})`, ground: tintGround }
  };
  var BOX_PRESETS = Object.fromEntries(Object.entries(BOXES).map(([name, { label }]) => [name, label]));
  var readBoxColor = (saved) => Object.hasOwn(BOX_PRESETS, saved) ? saved : savedHex(saved) ?? DEFAULT_BOX_COLOR;
  var boxFill = (setting, noteColor, backdrop = PAGE_BACKGROUND) => Object.hasOwn(BOXES, setting) ? BOXES[setting].fill(noteColor, backdrop) : setting;
  var readFlag = (saved) => saved === true;
  var readFrame = readFlag;
  var FRAME_COLOR = "#c4c4c4";
  var frameShadow = (on) => on ? `0 0 0 var(${PIXEL_VAR}, 1px) ${FRAME_COLOR}` : "none";
  var FONT_PROPORTIONAL = "proportional";
  var FONT_FIXED = "fixed";
  var FONTS = { [FONT_PROPORTIONAL]: "Proportional", [FONT_FIXED]: "Fixed width" };
  var DEFAULT_FONT = FONT_PROPORTIONAL;
  var FIXED_FONT_STACK = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
  var readFont = (saved) => Object.hasOwn(FONTS, saved) ? saved : DEFAULT_FONT;
  var noteFontFamily = (font, boardFont) => font === FONT_FIXED ? FIXED_FONT_STACK : boardFont;
  var noteOpacityPercent = (note) => note.opacity ?? DEFAULT_OPACITY;
  var noteOpacity = (note) => noteOpacityPercent(note) / 100;
  var noteColorCss = (n) => `var(${colorVar(n)}, var(--puzzle-pencolor-${n}))`;
  function noteStyle(note, [x, y], scale, backdrop, look, ink = noteColorCss(note.color), own = noteColorCss(note.color)) {
    const px = (units) => `${roundToTenth(units * scale)}px`;
    const [width, height] = note.box ? note.box.map(px) : ["", ""];
    const limit = note.box ? "none" : "";
    const pad = notePadding(note, look.outline);
    const [padX, padY] = pad.map(px);
    return {
      left: `${rem(x - pad[0] * scale)}px`,
      top: `${rem(y - pad[1] * scale)}px`,
      caretColor: ink,
      fontSize: px(note.size),
      width,
      height,
      maxWidth: limit,
      maxHeight: limit,
      color: ink,
      opacity: String(noteOpacity(note)),
      [NOTE_OPACITY_VAR]: String(noteOpacity(note)),
      [NOTE_COLOR_VAR]: ink,
      [NOTE_OWN_COLOR_VAR]: own,
      backgroundColor: note.bg ? boxFill(look.boxColor, own, backdrop) : "transparent",
      boxShadow: note.bg ? frameShadow(look.frame) : "none",
      textShadow: note.bg ? "none" : haloShadow(look.outline, backdrop),
      padding: `${padY} ${padX}`,
      borderRadius: note.bg ? px(BACKGROUND_RADIUS * note.size) : "0"
    };
  }
  var flagStyle = (run) => ({ ...run.bold && { fontWeight: "bold" }, ...run.italic && { fontStyle: "italic" }, ...run.underline && { textDecoration: "underline" } });
  function applyNoteStyle(target, style) {
    for (const [name, value] of Object.entries(style)) {
      if (name.startsWith("--")) target.style.setProperty(name, value);
      else Object.assign(target.style, { [name]: value });
    }
  }
  var NOTE_TEXT_CSS = [
    // A line as tall as the hit box, so a note's background box is as tall as a digit and covers one under it.
    // SudokuPad sizes every box border-box; a note's sizes are its text's, as its hit box is, with the padding around them.
    `.${TEXT_CLASS} { position: absolute; box-sizing: content-box; line-height: ${LINE_HEIGHT}; white-space: pre-wrap; overflow-wrap: anywhere; width: max-content; max-width: ${BOX_WIDTH_EM}em; max-height: ${roundToTenth(BOX_LINES * LINE_HEIGHT)}em; overflow: hidden; }`,
    `.${CHECK_CLASS} { display: inline-block; box-sizing: border-box; width: 0.8em; height: 0.8em; border: 2px solid currentColor; border-radius: 3px; vertical-align: -0.05em; position: relative; }`,
    `.${CODE_CLASS} { font-family: ${FIXED_FONT_STACK}; font-size: 0.9em; background: color-mix(in srgb, currentColor 15%, transparent); border-radius: 0.25em; padding: 0.05em 0.25em; box-decoration-break: clone; -webkit-box-decoration-break: clone; }`,
    // A struck run is a stacking context of its own, so its lines paint with it: a note drawn later still covers them.
    `.${STRIKE_CLASS} { isolation: isolate; }`,
    `.${STRIKE_PIECE_CLASS} { position: relative; }`,
    `.${STRIKE_PIECE_CLASS}::after { content: ''; position: absolute; left: 0; right: 0; top: 52%; height: 0.07em; background: currentColor; }`,
    `.${CODE_BLOCK_CLASS} { display: block; ${BOX_SHAPE_CSS} }`,
    `.${CHECK_DONE_CLASS}::after { content: ''; position: absolute; left: 0.2em; top: -0.1em; width: 0.25em; height: 0.5em; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(45deg); }`
  ];
  function struckPieces(text) {
    return text.split(/(\s+)/).filter(Boolean).map((part) => {
      const piece = document.createElement("span");
      piece.className = STRIKE_PIECE_CLASS;
      piece.textContent = part;
      return piece;
    });
  }
  function runElement(run) {
    if (!FLAGS.some((flag) => run[flag])) return run.text;
    const span = document.createElement("span");
    if (run.strike) span.append(...struckPieces(run.text));
    else span.textContent = run.text;
    span.className = [run.code && CODE_CLASS, run.strike && STRIKE_CLASS].filter(Boolean).join(" ");
    Object.assign(span.style, flagStyle(run));
    return span;
  }
  function checkBox(checked, lineIndex) {
    const box = document.createElement("span");
    box.className = checked ? `${CHECK_CLASS} ${CHECK_DONE_CLASS}` : CHECK_CLASS;
    box.dataset.line = String(lineIndex);
    return box;
  }
  function bulletElement([mark, ...runs], lineIndex) {
    const line = document.createElement("div");
    const indent = markerIndentEm(mark);
    Object.assign(line.style, { marginLeft: `${levelIndentEm(mark)}em`, paddingLeft: `${indent}em`, textIndent: `-${indent}em` });
    const bullet = document.createElement("span");
    if (mark.checked === void 0) bullet.textContent = mark.text;
    else {
      bullet.append(checkBox(mark.checked, lineIndex));
      if (mark.checked) line.style.opacity = String(DONE_OPACITY);
    }
    Object.assign(bullet.style, { display: "inline-block", width: `${indent}em`, textIndent: "0" });
    line.append(bullet, ...runs.map((run) => runElement(mark.checked ? { ...run, strike: true } : run)));
    return line;
  }
  function sizedLineElement([mark, ...runs]) {
    const line = document.createElement("div");
    Object.assign(line.style, { fontSize: `${lineScale([mark])}em`, ...mark.header ? { fontWeight: "bold" } : { opacity: String(SUBTEXT_OPACITY) } });
    line.append(...runs.map(runElement));
    return line;
  }
  function codeBlockElement(lines) {
    const block = document.createElement("div");
    block.className = `${CODE_CLASS} ${CODE_BLOCK_CLASS}`;
    block.textContent = lines.join("\n") + (lines[lines.length - 1] === "" ? "\n" : "");
    return block;
  }
  var PIECE_BUILDERS = {
    code: (piece) => [codeBlockElement(piece.lines)],
    bullet: (piece) => [bulletElement(piece.runs, piece.index)],
    sized: (piece) => [sizedLineElement(piece.runs)],
    plain: (piece) => piece.runs.map(runElement)
  };
  var notePieces = (lines) => pieceKinds(lines).map((piece) => ({ block: piece.block, empty: piece.empty, content: PIECE_BUILDERS[piece.kind](piece) }));
  var breaksBefore = (piece, previous) => piece.block ? previous.empty : !previous.block;
  function noteContent(text) {
    const pieces = notePieces(parsedText(text));
    return pieces.flatMap((piece, i) => [...i && breaksBefore(piece, pieces[i - 1]) ? ["\n"] : [], ...piece.content]);
  }

  // lib/replay-entries.js
  var isSelectionEntry = (entry) => /^(sl|ds|hl|up)(?![a-z])/.test(entry);
  var isWaitEntry = (entry) => /^wt(?![a-z])/.test(entry);
  var isNoMove = (entry) => isSelectionEntry(entry) || isWaitEntry(entry) || /^(ud|rd)(?![a-z])/.test(entry);
  var kindOf = (entry) => entry.slice(0, 2);
  function undoStackOf(actions, onPlayed) {
    const stack = [];
    let redo = [];
    let selectionsSinceUndo = 0;
    let inGroup = false;
    const play = (entry) => {
      if (/^g[se]/.test(entry)) inGroup = kindOf(entry) === "gs";
    };
    const stepBack = () => {
      let first = true;
      while (stack.length > 0) {
        const entry = (
          /** @type {string} */
          stack.pop()
        );
        if (/^g[se]/.test(entry)) inGroup = kindOf(entry) === "ge";
        if (selectionsSinceUndo === 0) redo.push(entry);
        else if (--selectionsSinceUndo === 0) break;
        if (first && kindOf(entry) === "ds") break;
        first = false;
        if (!inGroup && !isSelectionEntry(entry)) break;
      }
    };
    const stepForward = () => {
      if (redo.length === 0) return;
      if (selectionsSinceUndo > 0) stepBack();
      while (redo.length > 0) {
        const entry = (
          /** @type {string} */
          redo.pop()
        );
        play(entry);
        stack.push(entry);
        if (!inGroup && !isSelectionEntry(entry)) return;
      }
    };
    for (const action of actions) {
      if (kindOf(action) === "ud") stepBack();
      else if (kindOf(action) === "rd") stepForward();
      else {
        play(action);
        if (redo.length > 0 && isSelectionEntry(action)) selectionsSinceUndo++;
        else {
          redo = [];
          selectionsSinceUndo = 0;
        }
        stack.push(action);
      }
      onPlayed?.(stack, action);
    }
    return stack;
  }

  // src/puzzle-history/copies.js
  var SAVED_NOTES = `svencodes_${NOTES_PREFIX}`;
  var SAVED_CHANGES = `svencodes_${CHANGES_PREFIX}`;
  var NOTES_INDEX_KEY = `svencodes_${INDEX_KEY}`;
  var NOTE_COLORS_KEY = `svencodes_${COLORS_KEY}`;
  var isCopied = (key) => key === NOTES_INDEX_KEY || key === NOTE_COLORS_KEY || [PROGRESS_PREFIX, SAVED_NOTES, SAVED_CHANGES].some((prefix) => key.startsWith(prefix)) && !isKeptSlot(key);
  var isProgress = (key) => key.startsWith(PROGRESS_PREFIX);
  function replayActions(replay) {
    if (Array.isArray(replay)) return replay.map(String);
    if (typeof replay !== "string" || typeof Replay === "undefined") return null;
    try {
      const { actions } = Replay.decode(replay);
      return Array.isArray(actions) ? actions.map(String) : null;
    } catch {
      return null;
    }
  }
  function moveActions(replay) {
    return replayActions(replay)?.filter((action) => !isSelectionEntry(action) && !isWaitEntry(action)) ?? null;
  }
  function savedMoves(text) {
    const progress = readProgress(text);
    if (!progress) return null;
    const { time, ...moves } = progress;
    const actions = moveActions(moves.replay);
    return JSON.stringify(actions ? { ...moves, replay: actions } : moves);
  }
  var hasNoMoves = (text) => replayActions(readProgress(text)?.replay)?.every(isNoMove) ?? false;
  function savedList(text) {
    if (text === null) return [];
    try {
      const notes = JSON.parse(text)?.data;
      return Array.isArray(notes) ? notes : null;
    } catch {
      return null;
    }
  }
  function recordStatesIfNoNotes(progress, changes) {
    const actions = replayActions(readProgress(progress)?.replay);
    let record;
    try {
      record = readSaved(JSON.parse(changes), readChanges);
    } catch {
      return null;
    }
    if (!actions || !record) return null;
    const states = recordStates(record);
    const marks = undoStackOf(actions).filter((entry) => isUndoMark(entry, UNDO_MARK.pen)).length;
    return states[marks]?.length === 0 ? states : null;
  }
  var notesAreDeleted = (progress, changes) => recordStatesIfNoNotes(progress, changes) !== null;
  function withoutDeletedNotes(copies) {
    const { progress, notes, changes } = copies;
    if (!progress || !notes || !changes) return copies;
    const list = savedList(notes.text);
    return recordStatesIfNoNotes(progress.text, changes.text)?.some((state) => sameItems(state, list)) ? { ...copies, notes: void 0 } : copies;
  }
  var noteCount = (text) => savedList(text)?.length ?? null;
  var drawableNotes = (text) => readNotes(savedList(text)).notes.filter((note) => note.at);
  function noteColorsOf(text) {
    if (text === null) return null;
    try {
      return savedColorSet(JSON.parse(text), []);
    } catch {
      return null;
    }
  }
  function hashOf(text) {
    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash, 31) + text.charCodeAt(i) | 0;
    return hash;
  }
  function movesMark(text) {
    if (text.startsWith(MARK_PREFIX)) return text;
    const moves = savedMoves(text);
    return moves === null ? null : `${MARK_PREFIX}${moves.length}.${hashOf(moves)}`;
  }
  var MARK_PREFIX = "m:";
  function keyList(text) {
    try {
      const keys = JSON.parse(text);
      if (Array.isArray(keys)) return keys;
      console.warn("puzzle-history: a notes index is not a list:", text);
    } catch (error) {
      console.warn("puzzle-history: a notes index is not JSON:", error);
    }
    return null;
  }
  function mergedIndex(older, newer) {
    const last = keyList(newer);
    return last && JSON.stringify([...(keyList(older) ?? []).filter((key) => !last.includes(key)), ...last]);
  }
  function nextCopy(key, text, held, now, removal, dismissed = 0) {
    if (isProgress(key)) {
      const time = savedTime(text);
      const removed = removal !== void 0 && (time === null || time <= removal.time || removal.moves != null && movesMark(text) === movesMark(removal.moves));
      const guarded = held !== void 0 && time !== null && time <= held.time && held.time > dismissed;
      return time === null || guarded || held?.text === text || removed || hasNoMoves(text) ? null : { text, time };
    }
    if (key === NOTE_COLORS_KEY && !noteColorsOf(text)) return null;
    if (removal !== void 0 && key !== NOTES_INDEX_KEY) return null;
    const next = key === NOTES_INDEX_KEY ? mergedIndex(held?.text ?? "[]", text) : text;
    return next === null || held?.text === next ? null : { text: next, time: now };
  }
  function restoreWrites(copies, read, keys) {
    const held = new Map(copies);
    const index = held.get(NOTES_INDEX_KEY);
    const merged = index && mergedIndex(index.text, read(NOTES_INDEX_KEY) ?? "[]");
    const writes = keys.map((key) => [key, held.get(key)?.text ?? null]);
    if (merged) writes.push([NOTES_INDEX_KEY, merged]);
    const colors = held.get(NOTE_COLORS_KEY);
    if (colors && !noteColorsOf(read(NOTE_COLORS_KEY))) writes.push([NOTE_COLORS_KEY, colors.text]);
    return writes;
  }
  function puzzleSavedKeys(puzzleId, href) {
    const notesKey = puzzleKey(puzzleId, href);
    return [PROGRESS_PREFIX + puzzleId, SAVED_NOTES + notesKey, SAVED_CHANGES + notesKey];
  }
  function puzzleCopies(lookUp, puzzleId, href) {
    const notesKey = puzzleKey(puzzleId, href);
    const keys = puzzleSavedKeys(puzzleId, href);
    const [progress, savedNotes, changes] = keys.map(lookUp);
    const held = [progress, withoutDeletedNotes({ progress, notes: savedNotes, changes }).notes, changes].flatMap((copy, i) => copy ? [
      /** @type {[string, Copy]} */
      [keys[i], copy]
    ] : []);
    const notes = held.find(([key]) => !isProgress(key));
    if (notes) held.push([NOTES_INDEX_KEY, { text: JSON.stringify([notesKey]), time: notes[1].time }]);
    const colors = lookUp(NOTE_COLORS_KEY);
    return colors ? [...held, [NOTE_COLORS_KEY, colors]] : held;
  }
  function ownerProgressKey(key) {
    const prefix = [SAVED_NOTES, SAVED_CHANGES].find((each) => key.startsWith(each));
    return prefix === void 0 ? null : PROGRESS_PREFIX + key.slice(prefix.length);
  }
  var shortidOf = (text) => readProgress(text)?.shortid;
  var puzzleIdOf = (key) => key.slice(PROGRESS_PREFIX.length);

  // src/puzzle-history/puzzle-list.js
  var SUDOKUPAD_HOST = /(^|\.)(sudokupad\.app|crackingthecryptic\.com)$/;
  var MAX_LEVEL = 5;
  var RECENT_DAYS = 90;
  var DAY_MS = 24 * 60 * 60 * 1e3;
  var TABS = (
    /** @type {const} */
    ["Recent", "In progress", "Solved", "Not known", "Older"]
  );
  var SORTS = (
    /** @type {const} */
    ["Last played", "Title", "Difficulty"]
  );
  function readDifficulty(saved) {
    const { level, estimated } = typeof saved === "number" ? { level: saved, estimated: false } : saved ?? {};
    if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL || typeof estimated !== "boolean") return void 0;
    return { level, estimated };
  }
  function rowState(record) {
    if (record?.solved) return "Solved";
    return typeof record?.title === "string" ? "In progress" : "Not known";
  }
  function puzzleRows(copies, lookUp, saved) {
    return copies.filter(([key]) => isProgress(key)).map(([key, copy]) => {
      const puzzleId = puzzleIdOf(key);
      const record = lookUp(puzzleId);
      const shortid = shortidOf(copy.text);
      const difficulty = shortid && saved(shortid) || saved(puzzleId);
      const lookup = shortid && record?.lookup?.shortid === shortid ? record.lookup : void 0;
      return {
        id: puzzleId,
        ...difficulty && { difficulty },
        ...lookup && { asked: true },
        title: record?.title || lookup?.title || "",
        setter: record?.setter || lookup?.setter || "",
        ...shortid && { shortid },
        href: record?.link ?? `https://sudokupad.app/${encodeURI(shortid || puzzleId)}`,
        state: rowState(record),
        time: copy.time
      };
    }).sort((a, b) => b.time - a.time);
  }
  function filterRows(rows, query) {
    const wanted = query.trim().toLowerCase();
    return rows.filter(({ title, setter }) => [title, setter].some((text) => text.toLowerCase().includes(wanted)));
  }
  var isOlder = (time, now) => now - time > RECENT_DAYS * DAY_MS;
  function isInTab({ state, time }, tab, now) {
    const older = isOlder(time, now);
    if (tab === "Older") return older;
    return !older && (tab === "Recent" || state === tab);
  }
  var tabCounts = (rows, now) => (
    /** @type {Record<typeof TABS[number], number>} */
    Object.fromEntries(TABS.map((tab) => [tab, rows.filter((row) => isInTab(row, tab, now)).length]))
  );
  var ORDERS = {
    "Last played": (a, b) => b.time - a.time,
    // An untitled row goes last.
    Title: (a, b) => Number(!a.title) - Number(!b.title) || a.title.localeCompare(b.title, void 0, { sensitivity: "base" }),
    // Hardest first, an unrated row last.
    Difficulty: (a, b) => (b.difficulty?.level ?? 0) - (a.difficulty?.level ?? 0)
  };
  var sortRows = (rows, by) => [...rows].sort((a, b) => ORDERS[by](a, b) || b.time - a.time);
  function relativeDate(time, now) {
    const startOfDay = (ms) => new Date(ms).setHours(0, 0, 0, 0);
    const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY_MS);
    if (days < 1) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days} days ago`;
    if (days < 30) return `${Math.floor(days / 7)} wk ago`;
    if (days < 365) return `${Math.max(1, Math.floor(days / 30))} mo ago`;
    return `${Math.floor(days / 365)} yr ago`;
  }

  // src/puzzle-history/file.js
  var FILE_APP = "puzzle-history";
  function fileName(now) {
    const day = new Date(now);
    const part = (number) => String(number).padStart(2, "0");
    return `puzzle-history-${day.getFullYear()}-${part(day.getMonth() + 1)}-${part(day.getDate())}.json`;
  }
  var fileText = (puzzles, now, noteColors) => JSON.stringify({ app: FILE_APP, v: STORE_VERSION, saved: new Date(now).toISOString(), puzzles, noteColors });
  function isPuzzleLink(link) {
    try {
      const { protocol, hostname } = new URL(link);
      return protocol === "https:" && SUDOKUPAD_HOST.test(hostname);
    } catch {
      return false;
    }
  }
  var isText = (value) => typeof value === "string";
  var compactRecord = ({ title, setter, link, solved, lookup }) => ({
    ...title !== void 0 && { title },
    ...setter !== void 0 && { setter },
    ...link !== void 0 && { link },
    ...solved && { solved: true },
    ...lookup && { lookup }
  });
  var filedCopy = (saved) => isPlainObject(saved) && isText(saved.text) && Number.isFinite(saved.time) ? { text: saved.text, time: saved.time } : void 0;
  function readRecord(saved) {
    if (!isPlainObject(saved)) return void 0;
    const { title, setter, link, solved, lookup } = saved;
    if ([title, setter, link].some((field) => field !== void 0 && !isText(field)) || solved !== void 0 && typeof solved !== "boolean") return void 0;
    const asked = lookup !== void 0 && (isPlainObject(lookup) && [lookup.shortid, lookup.title, lookup.setter].every(isText)) ? { shortid: lookup.shortid, title: lookup.title, setter: lookup.setter } : void 0;
    if (lookup !== void 0 && !asked) return void 0;
    return compactRecord({ title, setter, link: link !== void 0 && isPuzzleLink(link) ? link : void 0, solved, lookup: asked });
  }
  function readPuzzle(saved) {
    if (!isPlainObject(saved) || !isText(saved.id) || saved.id === "") return void 0;
    const progress = filedCopy(saved.progress);
    const record = readRecord(saved.record ?? {});
    const optional = ["notes", "changes"].map((name) => saved[name] === void 0 ? null : filedCopy(saved[name]));
    const difficulty = saved.difficulty === void 0 ? null : readDifficulty(saved.difficulty);
    if (!progress || savedTime(progress.text) !== progress.time || !record || optional.includes(void 0) || difficulty === void 0) return void 0;
    const [notes, changes] = optional;
    return { id: saved.id, progress, record, ...notes && { notes }, ...changes && { changes }, ...difficulty && { difficulty } };
  }
  function readFile(text) {
    let saved;
    try {
      saved = JSON.parse(text);
    } catch {
      return { problem: "not ours" };
    }
    if (!isPlainObject(saved) || saved.app !== FILE_APP || !Number.isInteger(saved.v) || !Array.isArray(saved.puzzles)) return { problem: "not ours" };
    if (saved.v > STORE_VERSION) return { problem: "later version" };
    const read = saved.puzzles.map(readPuzzle);
    const noteColors = filedCopy(saved.noteColors);
    if (read.includes(void 0) || saved.noteColors !== void 0 && !noteColorsOf(noteColors?.text ?? null)) return { problem: "damaged" };
    const byId = /* @__PURE__ */ new Map();
    for (
      const puzzle of
      /** @type {PuzzleEntry[]} */
      read
    ) {
      const had = byId.get(puzzle.id);
      if (!had || puzzle.progress.time > had.progress.time) byId.set(puzzle.id, puzzle);
    }
    return { puzzles: [...byId.values()], ...noteColors && { noteColors } };
  }
  var firstText = (...texts) => texts.find((text) => text) ?? texts.find(isText);
  function mergePuzzle(held, incoming) {
    if (!held) return incoming;
    const [winner, other] = incoming.progress.time > held.progress.time ? [incoming, held] : [held, incoming];
    const [a, b] = [winner.record, other.record];
    const title = firstText(a.title, b.title);
    const setter = firstText(a.setter, b.setter);
    const link = firstText(a.link, b.link);
    const lookup = a.lookup ?? b.lookup;
    const same = incoming.progress.time === held.progress.time ? incoming : void 0;
    const deleted = winner === incoming && incoming.changes !== void 0 && notesAreDeleted(incoming.progress.text, incoming.changes.text);
    const notes = winner.notes ?? (deleted ? void 0 : held.notes ?? same?.notes);
    const changes = winner.changes ?? held.changes ?? same?.changes;
    const difficulty = winner.difficulty ?? other.difficulty;
    return {
      id: held.id,
      progress: winner.progress,
      ...notes && { notes },
      ...changes && { changes },
      record: compactRecord({ title, setter, link, solved: a.solved || b.solved, lookup }),
      ...difficulty && { difficulty }
    };
  }
  var PROBLEMS = {
    "not ours": "That is not a Puzzle History file, or it was cut short. Nothing was loaded.",
    damaged: "That Puzzle History file is damaged. Nothing was loaded.",
    "later version": "That file was saved by a later version of Puzzle History. Update the script to load it. Nothing was loaded."
  };

  // src/puzzle-history/gm-store.js
  var tampermonkey = {
    get: (key) => GM_getValue(key, null),
    set: (key, value) => GM_setValue(key, value),
    remove: (key) => GM_deleteValue(key),
    keys: () => GM_listValues()
  };
  var budget = createBudget(tampermonkey, LIMIT_BYTES);
  var waitingWrites = /* @__PURE__ */ new Map();
  var gmStore = {
    keys: tampermonkey.keys,
    getData: tampermonkey.get,
    // False, with nothing kept for later, for a write that would take the total past `cap`.
    /** @param {string} key @param {unknown} value @param {number} [cap] */
    write(key, value, cap) {
      const taken = budget.write(key, value, cap);
      if (taken) waitingWrites.delete(key);
      return taken;
    },
    /** @param {string} key @param {unknown} value */
    setData(key, value) {
      if (!gmStore.write(key, value)) waitingWrites.set(key, value);
    },
    /** @param {string} key @returns {Taken} what it held, for `putBack` */
    remove(key) {
      const taken = { key, stored: tampermonkey.get(key), waiting: waitingWrites.get(key) };
      budget.remove(key);
      waitingWrites.delete(key);
      return taken;
    },
    // Puts back what `remove` took, except under a key saved again since. False, with nothing changed, when the limit will not take every stored
    // value; a waiting one goes back to waiting, unless a newer one does.
    /** @param {Taken[]} taken */
    putBack(taken) {
      const gone = taken.filter(({ key }) => tampermonkey.get(key) === null);
      const written = [];
      for (const { key, stored } of gone) {
        if (stored === null) continue;
        if (!budget.write(key, stored)) {
          written.forEach((each) => budget.remove(each));
          return false;
        }
        written.push(key);
      }
      for (const { key, waiting } of gone) if (waiting !== void 0 && !waitingWrites.has(key)) gmStore.setData(key, waiting);
      return true;
    },
    /** @param {string} key @param {Reader} read */
    load: (key, read) => loadEnveloped(gmStore, { key, read }).value,
    // What `key` holds once its waiting write is taken: what a new value is merged into.
    /** @param {string} key @param {Reader} read */
    loadLatest: (key, read) => waitingWrites.has(key) ? read(waitingWrites.get(key).data) : gmStore.load(key, read),
    // A value equal to the stored one is still written over a waiting one, which would replace it later.
    /** @param {string} key @param {unknown} data */
    save(key, data) {
      if (waitingWrites.has(key)) gmStore.setData(key, { v: STORE_VERSION, data });
      else saveEnveloped(gmStore, key, data);
    },
    hasWaiting: () => waitingWrites.size > 0,
    // Tries every waiting write again, dropping those of the keys in `gone`.
    /** @param {Set<string>} gone */
    retryWaiting(gone) {
      for (const [key, value] of [...waitingWrites]) {
        if (gone.has(key)) waitingWrites.delete(key);
        else gmStore.setData(key, value);
      }
    },
    fits: budget.fits,
    /** @returns {{ bytes: number, warn: boolean, full: boolean }} how much the script holds, for the list to say */
    state() {
      const bytes = budget.total();
      return { bytes, warn: bytes > WARN_BYTES, full: waitingWrites.size > 0 || bytes >= LIMIT_BYTES };
    },
    forgetTotal: budget.forget
  };

  // src/puzzle-history/backups.js
  var { hasWaiting: hasRefused, state: storageState, forgetTotal } = gmStore;
  var PICTURE_PREFIX = "picture_";
  var pictureOf = (puzzleId) => gmStore.load(PICTURE_PREFIX + puzzleId, (data) => isPlainObject(data) && typeof data.url === "string" && typeof data.of === "string" ? data : void 0);
  var savePicture = (puzzleId, picture) => gmStore.write(PICTURE_PREFIX + puzzleId, { v: STORE_VERSION, data: picture }, WARN_BYTES);
  var picturedIds = () => gmStore.keys().filter((key) => key.startsWith(PICTURE_PREFIX) && !isKeptSlot(key)).map((key) => key.slice(PICTURE_PREFIX.length));
  var removePicture = (puzzleId) => gmStore.remove(PICTURE_PREFIX + puzzleId);
  var readCopy = (data) => isPlainObject(data) && typeof data.text === "string" && Number.isFinite(data.time) ? data : void 0;
  var backupOf = (key) => gmStore.load(key, readCopy);
  var latestCopyOf = (key) => gmStore.loadLatest(key, readCopy);
  var allCopies = () => gmStore.keys().filter(isCopied).flatMap((key) => {
    const copy = backupOf(key);
    return copy ? [
      /** @type {[string, Copy]} */
      [key, copy]
    ] : [];
  });
  var ownKeys = (id) => [recordKey(id), PICTURE_PREFIX + id, pendingKey(id), blankKey(id)];
  var recordKey = (puzzleId) => `record_${puzzleId}`;
  var readSavedRecord = (data) => isPlainObject(data) ? data : void 0;
  var recordOf = (puzzleId) => gmStore.loadLatest(recordKey(puzzleId), readSavedRecord);
  var saveRecord = (puzzleId, seen) => gmStore.save(recordKey(puzzleId), { ...recordOf(puzzleId), ...seen });
  var difficultyKey = (id) => `difficulty_${id}`;
  var difficultyOf = (id) => gmStore.loadLatest(difficultyKey(id), readDifficulty);
  var saveDifficulty = (id, difficulty) => gmStore.save(difficultyKey(id), difficulty);
  var REMOVED_PREFIX = "removed_";
  var removedKey = (puzzleId) => REMOVED_PREFIX + puzzleId;
  function coveredKeys() {
    const covered = /* @__PURE__ */ new Map();
    for (const key of gmStore.keys()) {
      if (!key.startsWith(REMOVED_PREFIX) || isKeptSlot(key)) continue;
      const id = key.slice(REMOVED_PREFIX.length);
      const removal = gmStore.load(key, (data) => isPlainObject(data) && Number.isFinite(data.time) && Array.isArray(data.keys) ? data : void 0);
      if (!removal) continue;
      const moves = typeof removal.moves === "string" ? movesMark(removal.moves) : removal.moves;
      if (moves !== removal.moves && moves !== null) gmStore.save(key, { ...removal, moves });
      removal.keys.forEach((covers) => covered.set(covers, { id, time: removal.time, moves }));
    }
    return covered;
  }
  function removePuzzles(rows) {
    return rows.map(({ id, href, time }) => {
      const keys = puzzleSavedKeys(id, href);
      const current = savedText(progressKey(id));
      const currentTime = savedTimeOf(progressKey(id));
      const [text, covers] = current !== null && currentTime !== null && currentTime > time ? [current, currentTime] : [backupOf(progressKey(id))?.text, time];
      const saved = [...keys, ...ownKeys(id)].map(gmStore.remove);
      gmStore.save(removedKey(id), { time: covers, keys, moves: text == null ? null : movesMark(text) });
      return { id, saved };
    });
  }
  function undoRemoval(removed) {
    const failed = [];
    for (const { id, saved } of removed) {
      if (gmStore.putBack(saved)) gmStore.remove(removedKey(id));
      else failed.push(id);
    }
    return failed;
  }
  function entryOf(id) {
    const [progressName, notesName, changesName] = puzzleSavedKeys(id, "");
    const progress = latestCopyOf(progressName);
    if (!progress) return void 0;
    const notes = latestCopyOf(notesName);
    const changes = latestCopyOf(changesName);
    const shortid = shortidOf(progress.text);
    const difficulty = shortid && difficultyOf(shortid) || difficultyOf(id);
    return {
      id,
      progress,
      ...notes && { notes },
      ...changes && { changes },
      record: compactRecord(recordOf(id) ?? {}),
      ...difficulty && { difficulty }
    };
  }
  function loadPuzzles(puzzles, noteColors) {
    if (noteColors && !latestCopyOf(NOTE_COLORS_KEY)) gmStore.write(NOTE_COLORS_KEY, { v: STORE_VERSION, data: noteColors }, WARN_BYTES);
    let loaded = 0;
    for (const puzzle of [...puzzles].sort((a, b) => b.progress.time - a.progress.time)) {
      const copied = entryOf(puzzle.id);
      const held = copied && withoutDeletedNotes(copied);
      const merged = mergePuzzle(held, withoutDeletedNotes(puzzle));
      const writes = writesFor(puzzle.id, held, merged);
      if (!gmStore.fits(writes, WARN_BYTES)) break;
      if (copied?.notes && !merged.notes) gmStore.remove(puzzleSavedKeys(puzzle.id, "")[1]);
      writes.forEach(([key, value]) => gmStore.setData(key, value));
      gmStore.remove(removedKey(puzzle.id));
      loaded++;
    }
    copier()();
    return { loaded, total: puzzles.length };
  }
  function writesFor(id, held, merged) {
    const [progressName, notesName, changesName] = puzzleSavedKeys(id, "");
    const wanted = [[progressName, merged.progress, held?.progress], [notesName, merged.notes, held?.notes], [changesName, merged.changes, held?.changes]];
    const shortid = shortidOf(merged.progress.text);
    const saved = savedTimeOf(progressName);
    const newer = saved === null || merged.progress.time > saved || hasNoMoves(
      /** @type {string} */
      savedText(progressName)
    );
    if (newer && (merged.progress !== held?.progress || merged.progress.time <= dismissedTime(progressName))) wanted.push([pendingKey(id), merged.progress.time, void 0]);
    if (Object.keys(merged.record).length > 0) wanted.push([recordKey(id), { ...recordOf(id), ...merged.record }, recordOf(id)]);
    if (merged.difficulty) wanted.push([difficultyKey(shortid || id), merged.difficulty, held?.difficulty]);
    return wanted.flatMap(([key, value, had]) => value === void 0 || JSON.stringify(value) === JSON.stringify(had) ? [] : [
      /** @type {[string, unknown]} */
      [key, { v: STORE_VERSION, data: value }]
    ]);
  }
  var savedText = (key) => window.localStorage.getItem(key);
  var savedTimeOf = (key) => {
    const text = savedText(key);
    return text === null ? null : savedTime(text);
  };
  function awaitsAnswer(puzzleId) {
    const waiting = pendingTime(puzzleId);
    const key = progressKey(puzzleId);
    if (waiting === void 0 || waiting !== latestCopyOf(key)?.time) return false;
    const savedAt = savedTimeOf(key);
    return !(gmStore.load(blankKey(puzzleId), (data) => data === true) && savedAt !== null && savedAt > waiting && !hasNoMoves(
      /** @type {string} */
      savedText(key)
    ));
  }
  function copier() {
    const seen = /* @__PURE__ */ new Map();
    const isHeld = (key) => {
      const owner = isProgress(key) ? key : ownerProgressKey(key);
      return owner !== null && awaitsAnswer(puzzleIdOf(owner));
    };
    const pass = (covered = coveredKeys()) => {
      const storage = window.localStorage;
      const copied = new Set(gmStore.keys());
      let dropped = false;
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!isCopied(key)) continue;
        const text = storage.getItem(key);
        const removal = covered.get(key);
        if (!removal && seen.get(key) === text && (isProgress(key) || copied.has(key))) continue;
        if (isHeld(key)) continue;
        const dismissed = isProgress(key) ? dismissedTime(key) : 0;
        const next = nextCopy(key, text, latestCopyOf(key), Date.now(), removal, dismissed);
        if (next) gmStore.save(key, next);
        if (next && isProgress(key) && next.time <= dismissed) gmStore.remove(dismissedKey(key));
        if (removal && next && isProgress(key)) {
          gmStore.remove(removedKey(removal.id));
          dropped = true;
        }
        if (!removal || next) seen.set(key, text);
      }
      return dropped;
    };
    const dropDeletedNotes = () => {
      for (const key of gmStore.keys()) {
        if (!isProgress(key) || isKeptSlot(key)) continue;
        const [, notesKey, changesKey] = puzzleSavedKeys(puzzleIdOf(key), "");
        const [progress, changes] = [savedText(key), savedText(changesKey)];
        if (savedText(notesKey) !== null || progress === null || changes === null || !latestCopyOf(notesKey) || isHeld(key)) continue;
        if (progress !== latestCopyOf(key)?.text || !notesAreDeleted(progress, changes)) continue;
        gmStore.remove(notesKey);
      }
    };
    return () => {
      const covered = coveredKeys();
      gmStore.retryWaiting(/* @__PURE__ */ new Set([...covered.keys(), ...[...covered.values()].flatMap(({ id }) => ownKeys(id))]));
      if (pass(covered)) pass();
      dropDeletedNotes();
    };
  }
  function writeSaved(writes) {
    const before = writes.map(([key]) => (
      /** @type {[string, string | null]} */
      [key, savedText(key)]
    ));
    try {
      putAll(writes);
      return true;
    } catch (error) {
      if (!isRefusedWrite(error)) throw error;
      console.warn("puzzle-history: the browser has no room left:", error);
      putAll(writes.map(([key]) => (
        /** @type {[string, null]} */
        [key, null]
      )));
      putAll(before);
      return false;
    }
  }
  function putAll(writes) {
    for (const [key, text] of writes) {
      if (text === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, text);
    }
  }
  var pendingKey = (puzzleId) => `loaded_copy_${puzzleId}`;
  var pendingTime = (puzzleId) => gmStore.loadLatest(pendingKey(puzzleId), (data) => Number.isFinite(data) ? data : void 0);
  var blankKey = (puzzleId) => `loaded_copy_blank_${puzzleId}`;
  function markPending(puzzleId, time, blank = false) {
    gmStore.save(pendingKey(puzzleId), time);
    if (blank) gmStore.save(blankKey(puzzleId), true);
    else gmStore.remove(blankKey(puzzleId));
  }
  function answerPending(puzzleId) {
    gmStore.remove(pendingKey(puzzleId));
    gmStore.remove(blankKey(puzzleId));
  }
  var dismissedKey = (key) => `dismissed_copy_${key}`;
  var dismissedTime = (key) => gmStore.load(dismissedKey(key), (data) => Number.isFinite(data) ? data : void 0) ?? 0;
  var dismissNotes = (puzzleId, href) => puzzleSavedKeys(puzzleId, href).slice(1).filter((key) => savedText(key) === null).forEach((key) => gmStore.remove(key));
  var rememberDismissed = (key, time) => gmStore.save(dismissedKey(key), time);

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

  // src/puzzle-history/titles.js
  var needsTitle = ({ title, shortid, asked, failed }) => !title && Boolean(shortid) && !asked && !failed;
  async function lookUpTitles(rows, { stopped, listed, answered }) {
    for (const row of rows) {
      if (stopped()) return;
      if (!needsTitle(row)) continue;
      let text;
      try {
        text = await PuzzleLoader.fetchPuzzle(row.shortid);
      } catch (error) {
        console.warn(`puzzle-history: the title of ${row.shortid} could not be looked up:`, error);
      }
      const puzzle = text === void 0 ? void 0 : await PuzzleLoader.parsePuzzleData(text);
      if (!listed(row)) continue;
      if (typeof puzzle !== "object" || puzzle === null) {
        Object.assign(row, { failed: true });
        answered(row);
        continue;
      }
      const metadata = Framework.app.extractPuzzleMeta(puzzle);
      const found = { shortid: row.shortid, title: String(metadata.title ?? ""), setter: String(metadata.author ?? "") };
      saveRecord(row.id, { lookup: found });
      Object.assign(row, { title: found.title, setter: found.setter, asked: true });
      answered(row);
    }
  }

  // src/puzzle-history/dialog.js
  var PREFIX = "puzzle-history-";
  var historyClass = (name) => PREFIX + name;
  var BODY_ID = `${PREFIX}dialog`;
  var FIND_ROLE = `${PREFIX}find`;
  var FULL_LINE = "New progress is no longer being backed up: Puzzle History is full. Save older puzzles to a file, then remove them in Puzzle History.";
  var LAST_MOVE_LINE = "The browser has no room left, so your last move could not be saved and is not in this list.";
  var warnLine = (bytes) => `Puzzle History holds ${Math.round(bytes / 1e6)} MB. All your Tampermonkey scripts share about 64 MB in Chrome, and past it none of them runs: save older puzzles to a file, then remove them.`;
  var inBody = (selector) => `#${BODY_ID} ${selector}`;
  var STARS = { rated: ["#cc3333", "#cccccc"], estimated: ["#418aaf", "#b3d3e4"] };
  var CHIPS = { "In progress": ["#8a5200", "#fdf1dc"], Solved: ["#17663a", "#e3f4e9"], "Not known": ["#555", "#eee"] };
  var [NOTE_INK, NOTE_FACE] = CHIPS["In progress"];
  var SOLVED_INK = CHIPS.Solved[0];
  var OPEN_TAB_FACE = "#ecdff5";
  var LINK_BUTTON = `${BARE_BUTTON} font: inherit !important; font-size: .85rem !important; color: ${SUDOKUPAD_PURPLE} !important; line-height: ${MIN_TARGET_PX}px !important;`;
  var LIST_CSS = [
    // Wide enough for three-digit counts on every tab with the sort menu beside them.
    `#${BODY_ID} { width: 36rem; max-width: 100%; text-align: left; }`,
    `${inBody(`.${PREFIX}storage`)} { margin: 0 0 6px; padding: 6px 10px; border-radius: 8px; background: ${NOTE_FACE}; color: ${NOTE_INK}; font-size: .85rem; }`,
    `${inBody("input[type=search]")} { box-sizing: border-box; flex: 1; min-width: 0; margin: 0; padding: 6px 10px; font: inherit; border: 1px solid #ccc; border-radius: 8px; }`,
    `${inBody(`.${PREFIX}search-row`)} { display: flex; align-items: center; gap: 4px 8px; margin: 0 0 6px; }`,
    `${inBody(`.${PREFIX}search-row`)}[hidden] { display: none; }`,
    `${inBody(`.${PREFIX}search-row button`)} { ${LINK_BUTTON} padding: 0 4px !important; white-space: nowrap; }`,
    `${inBody(`.${PREFIX}line`)} { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; border-bottom: 1px solid ${DIALOG_RULE}; }`,
    `${inBody(`.${PREFIX}tabs`)} { display: flex; flex-wrap: wrap; padding: 4px 0; }`,
    `${inBody(`.${PREFIX}tabs button`)} { ${LINK_BUTTON} padding: 0 7px !important; border-radius: 8px !important; white-space: nowrap; }`,
    // Bold drawn by a shadow, not the font: bold letters are wider, and the other tabs would move at each switch.
    `${inBody(`.${PREFIX}tabs button[aria-pressed="true"]`)} { background: ${OPEN_TAB_FACE} !important; text-shadow: .3px 0 currentColor, -.3px 0 currentColor; }`,
    `${inBody(`.${PREFIX}tabs button span`)} { margin-left: 4px; font-size: .75rem; opacity: .6; }`,
    `${inBody(`.${PREFIX}tabs button[aria-pressed="true"] span`)} { opacity: .85; }`,
    `${inBody(`.${PREFIX}line select`)} { margin-left: auto; border-color: transparent; color: ${SUDOKUPAD_PURPLE}; font-size: .85rem; }`,
    `${inBody("button:focus-visible")}, ${inBody("select:focus-visible")}, ${inBody("input:focus-visible")} { outline: 2px solid ${SUDOKUPAD_PURPLE} !important; outline-offset: -2px; }`,
    `${inBody("ul")} { height: min(24rem, 42vh); overflow-y: auto; margin: 0; padding: 0; list-style: none; }`,
    `${inBody("li")} { display: flex; align-items: center; border-bottom: 1px solid ${DIALOG_RULE}; }`,
    `${inBody("li:hover")} { background: #f7f1fb; }`,
    `${inBody("li a")} { display: flex; flex: 1; min-width: 0; align-items: center; gap: 12px; padding: 7px 6px; color: inherit; text-decoration: none; }`,
    `${inBody(`.${PREFIX}pick`)} { flex: none; width: ${MIN_TARGET_PX}px; height: ${MIN_TARGET_PX}px; margin: 0; opacity: .35; accent-color: ${SUDOKUPAD_PURPLE}; cursor: pointer; }`,
    `${inBody(`li:hover .${PREFIX}pick`)}, ${inBody(`.${PREFIX}pick:checked`)}, ${inBody(`.${PREFIX}pick:focus-visible`)} { opacity: 1; }`,
    `${inBody(`.${PREFIX}bar`)} { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; box-sizing: border-box; margin: 0 0 6px; padding: 0 4px; }`,
    `${inBody(`.${PREFIX}bar`)}[hidden], ${inBody("input[type=search]")}[hidden] { display: none; }`,
    `${inBody(`.${PREFIX}bar button`)} { ${LINK_BUTTON} padding: 0 4px !important; }`,
    `${inBody(`.${PREFIX}bar .${PREFIX}remove`)} { display: inline-flex !important; align-items: center; gap: 5px; padding: 0 10px !important; border: 1px solid #c0392b !important; border-radius: 8px !important; color: #b02a1c !important; font-weight: 700 !important; }`,
    `${inBody(`.${PREFIX}bar .${PREFIX}remove svg`)} { width: 14px; height: 14px; }`,
    `${inBody(`.${PREFIX}count`)} { font-weight: 700; margin-right: auto; }`,
    `${inBody("li a:focus-visible")} { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: -2px; }`,
    `${inBody(`.${PREFIX}picture`)} { position: relative; flex: none; box-sizing: border-box; width: 56px; height: 56px; border: 1px solid #ddd; border-radius: 5px; background: #f6f6f6; }`,
    `${inBody(`.${PREFIX}picture img`)} { display: block; width: 100%; height: 100%; border-radius: 4px; }`,
    `${inBody(`.${PREFIX}tick`)} { position: absolute; right: -4px; bottom: -4px; width: 16px; height: 16px; border: 2px solid #fff; border-radius: 50%; background: ${SOLVED_INK}; color: #fff; font-size: 11px; line-height: 16px; text-align: center; }`,
    `${inBody(`.${PREFIX}about`)} { flex: 1; min-width: 0; }`,
    // A puzzle's link can run to thousands of characters.
    `${inBody(`.${PREFIX}about > span`)} { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }`,
    `${inBody(`.${PREFIX}title`)} { font-weight: 700; }`,
    `${inBody(`.${PREFIX}setter`)}, ${inBody(`.${PREFIX}date`)} { font-size: .8rem; color: ${TITLE_MUTED}; }`,
    `${inBody(`.${PREFIX}unknown :is(.${PREFIX}title, .${PREFIX}setter)`)} { font-style: italic; font-weight: 400; color: ${TITLE_MUTED}; }`,
    `${inBody(`.${PREFIX}chip`)} { display: inline-block; margin-right: 8px; padding: 1px 8px; border-radius: 9px; font-size: .75rem; font-weight: 700; }`,
    ...Object.entries(CHIPS).map(([state, [ink, face]]) => `${inBody(`.${PREFIX}chip[data-state="${state}"]`)} { color: ${ink}; background: ${face}; }`),
    ...Object.entries(STARS).flatMap(([kind, inks]) => inks.map((ink, i) => `${inBody(`.${PREFIX}difficulty[data-kind="${kind}"] :nth-child(${i + 1})`)} { color: ${ink}; }`)),
    `${inBody(`.${PREFIX}date`)} { flex: none; }`,
    `${inBody("li p")} { margin: 16px 6px; color: ${TITLE_MUTED}; }`,
    `${inBody("li p button")} { ${LINK_BUTTON} display: inline !important; padding: 0 !important; text-decoration: underline !important; }`,
    // The dialog shell styles every button of the options row, so the Undo button's rule is as specific.
    `.${PREFIX}help { display: flex; align-items: baseline; gap: 6px; margin-right: auto; font-size: .8rem; color: ${TITLE_MUTED}; }`,
    `.${PREFIX}help a { color: ${TITLE_MUTED} !important; line-height: ${MIN_TARGET_PX}px; }`,
    `.${PREFIX}help .${PREFIX}version { margin: 0; }`,
    `.${PREFIX}removed:empty { display: none; }`,
    `.dialog:has(#${BODY_ID}) .dialog-options .${PREFIX}help button { ${LINK_BUTTON} padding: 0 4px !important; text-decoration: underline !important; }`
  ].join("\n");
  function binIcon() {
    const path = element("path", { d: "M3 4h10M6 4V2.5h4V4M4.5 4l.6 9.5h5.8l.6-9.5M7 6.5v5M9 6.5v5", fill: "none", stroke: "currentColor", "stroke-width": "1.4", "stroke-linecap": "round" });
    return element("svg", { viewBox: "0 0 16 16", "aria-hidden": "true" }, path);
  }
  function starsElement({ level, estimated }) {
    const name = estimated ? `Setter's estimate: ${level} of ${MAX_LEVEL}` : `Logic Masters difficulty ${level} of ${MAX_LEVEL}`;
    const stars = element("span", { className: historyClass("difficulty"), "data-kind": estimated ? "estimated" : "rated", title: name, role: "img", "aria-label": name }, element("span", { textContent: "\u2605".repeat(level) }), element("span", { textContent: "\u2605".repeat(MAX_LEVEL - level) }));
    return stars;
  }
  function pickElement(row, ticked, onPick) {
    const box = (
      /** @type {HTMLInputElement} */
      element("input", { className: historyClass("pick"), type: "checkbox", checked: ticked, "aria-label": `Select ${row.title || "puzzle"}` })
    );
    box.addEventListener("click", (event) => onPick(row, box.checked, event.shiftKey));
    return box;
  }
  function rowElement(now, row, picked, onPick) {
    const { title, setter, href, shortid, difficulty, state, time } = row;
    const unknown = !title && state === "Not known";
    const frame = element("span", { className: historyClass("picture"), "aria-hidden": "true" });
    const picture = pictureOf(row.id);
    if (picture) frame.append(element("img", { alt: "", src: picture.url }));
    if (state === "Solved") frame.append(element("span", { className: historyClass("tick"), textContent: "\u2713" }));
    const chip = element("span", { className: historyClass("chip"), "data-state": state, textContent: state });
    const facts = element("span", { className: historyClass("facts") }, chip);
    if (difficulty) facts.append(starsElement(difficulty));
    const about = element("span", { className: historyClass("about") }, element("span", { className: historyClass("title"), textContent: unknown ? "Unknown puzzle" : title || href }));
    const where = shortid || href;
    if (unknown) about.append(element("span", { className: historyClass("setter"), textContent: row.failed ? `${where} (title not found)` : where }));
    else if (setter) about.append(element("span", { className: historyClass("setter"), textContent: `by ${setter}` }));
    about.append(facts);
    const date = element("span", { className: historyClass("date"), title: new Date(time).toLocaleDateString(), textContent: relativeDate(time, now) });
    const link = (
      /** @type {HTMLAnchorElement} */
      element("a", { className: unknown ? historyClass("unknown") : void 0, href }, frame, about, date)
    );
    return element("li", void 0, pickElement(row, picked.has(row), onPick), link);
  }
  var pressButton = (className, text, press) => {
    const each = element("button", { className: className ? historyClass(className) : void 0, textContent: text, type: "button" });
    each.addEventListener("click", press);
    return each;
  };
  function showList(body, now, { findButton, titles, undoSlot, readRows, guarded, tellPartial }) {
    const search = element("input", { className: historyClass("search"), type: "search", placeholder: "Search title or setter", "aria-label": "Search title or setter" });
    const sort = (
      /** @type {HTMLSelectElement} */
      element("select", { className: historyClass("sort"), "aria-label": "Sort by" }, ...SORTS.map((by) => element("option", { textContent: by })))
    );
    const failedIds = /* @__PURE__ */ new Set();
    const readRowsAndFailures = () => readRows().map((row) => failedIds.has(row.id) ? { ...row, failed: true } : row);
    let rows = readRowsAndFailures();
    const fileInput = (
      /** @type {HTMLInputElement} */
      element("input", { className: historyClass("file"), type: "file", accept: ".json,application/json", hidden: true, "aria-label": "Puzzle History file" })
    );
    const searchRow = element("div", { className: historyClass("search-row") }, search, pressButton("save-all", "Save all", () => saveFile(rows)), pressButton("load-file", "Load a file", () => fileInput.click()), fileInput);
    const list = element("ul");
    let open = TABS[0];
    const buttons = TABS.map((tab) => {
      const button = pressButton("tab", tab, () => show(tab));
      button.append(element("span"));
      return button;
    });
    let shown = [];
    const items = /* @__PURE__ */ new Map();
    const built = /* @__PURE__ */ new WeakMap();
    const picked = /* @__PURE__ */ new Set();
    let lastPicked;
    const count = element("span", { className: historyClass("count") });
    const selectAll = pressButton("all", "", () => {
      shown.forEach((row) => picked.add(row));
      paintPicks();
    });
    const remove = pressButton("remove", "", () => removeTicked());
    const removeText = document.createTextNode("");
    remove.append(binIcon(), removeText);
    const saveTicked = pressButton("save-picked", "", () => saveFile([...picked]));
    const bar = element("div", { className: historyClass("bar"), hidden: true, role: "group", "aria-label": "Selected puzzles" }, count, selectAll, saveTicked, remove, pressButton("cancel", "Cancel", () => {
      clearPicks();
      search.focus();
    }));
    const paintPicks = () => {
      for (const row of shown) {
        const box = items.get(row)?.querySelector("input");
        if (box) box.checked = picked.has(row);
      }
      const some = picked.size > 0;
      if (some && bar.hidden) bar.style.height = `${searchRow.offsetHeight}px`;
      bar.hidden = !some;
      searchRow.hidden = some;
      count.textContent = `${picked.size} selected`;
      selectAll.textContent = `Select all ${shown.length}`;
      saveTicked.textContent = `Save ${picked.size} to a file`;
      removeText.data = `Remove ${picked.size}`;
    };
    const clearPicks = () => {
      picked.clear();
      lastPicked = void 0;
      paintPicks();
    };
    const onPick = (row, on, shift) => {
      const from = shown.indexOf(lastPicked);
      const rangeEnd = shown.indexOf(row);
      const touched = shift && from >= 0 ? shown.slice(Math.min(from, rangeEnd), Math.max(from, rangeEnd) + 1) : [row];
      touched.forEach((each) => picked[on ? "add" : "delete"](each));
      lastPicked = row;
      paintPicks();
    };
    const reload = () => {
      rows = readRowsAndFailures();
      clearPicks();
      draw();
    };
    const removeTicked = () => {
      const removed = removePuzzles([...picked]);
      const said = `Removed ${removed.length} ${removed.length === 1 ? "puzzle" : "puzzles"}. `;
      const undo = pressButton("undo", "Undo", () => {
        const failed = undoRemoval(removed);
        undoSlot.replaceChildren(...failed.length > 0 ? [`${failed.length} could not come back: Puzzle History is full. `] : []);
        reload();
        search.focus();
      });
      undoSlot.replaceChildren(said, undo, " \xB7 ");
      reload();
      search.focus();
    };
    const say = (text) => undoSlot.replaceChildren(text, " \xB7 ");
    const saveFile = (saved) => {
      if (saved.length === 0) return say("No puzzle to save");
      const puzzles = saved.flatMap(
        /** @returns {PuzzleEntry | PuzzleEntry[]} */
        ({ id }) => entryOf(id) ?? []
      );
      const url = URL.createObjectURL(new Blob([fileText(puzzles, Date.now(), latestCopyOf(NOTE_COLORS_KEY))], { type: "application/json" }));
      const link = element("a", { href: url, download: fileName(Date.now()) });
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      say(`Saved ${puzzles.length} ${puzzles.length === 1 ? "puzzle" : "puzzles"}`);
    };
    fileInput.addEventListener("change", async () => {
      const [chosen] = fileInput.files;
      fileInput.value = "";
      if (!chosen) return;
      let text;
      try {
        text = await chosen.text();
      } catch {
        guarded(() => say(PROBLEMS.damaged));
        return;
      }
      guarded(() => {
        const read = readFile(text);
        if ("problem" in read) return say(PROBLEMS[read.problem]);
        const { loaded, total } = loadPuzzles(read.puzzles, read.noteColors);
        if (loaded < total) return tellPartial(loaded, total);
        reload();
        say(`Loaded ${total} ${total === 1 ? "puzzle" : "puzzles"}`);
      });
    });
    const offerFind = () => {
      const hidden = titles.off || !shown.some(needsTitle);
      if (hidden && document.activeElement === findButton) findButton.nextElementSibling.focus();
      findButton.hidden = hidden;
    };
    const draw = () => {
      const found = filterRows(
        rows,
        /** @type {HTMLInputElement} */
        search.value
      );
      const counts = tabCounts(found, now);
      TABS.forEach((tab, i) => {
        buttons[i].setAttribute("aria-pressed", String(tab === open));
        buttons[i].lastElementChild.textContent = String(counts[tab]);
      });
      shown = sortRows(
        found.filter((row) => isInTab(row, open, now)),
        /** @type {typeof SORTS[number]} */
        sort.value
      );
      items.clear();
      shown.forEach((row) => {
        if (!built.has(row)) built.set(row, rowElement(now, row, picked, onPick));
        items.set(row, built.get(row));
      });
      list.replaceChildren(...shown.length > 0 ? items.values() : [emptyElement(counts)]);
      for (const row of picked) if (!shown.includes(row)) picked.delete(row);
      paintPicks();
      offerFind();
    };
    const answered = (row) => {
      if (row.failed) failedIds.add(row.id);
      const item = items.get(row);
      if (item) {
        const focused = item.contains(document.activeElement);
        const next = rowElement(now, row, picked, onPick);
        item.replaceWith(next);
        items.set(row, next);
        built.set(row, next);
        if (focused) next.querySelector("a").focus();
      } else built.delete(row);
      offerFind();
    };
    const due = () => {
      const box = list.getBoundingClientRect();
      return shown.filter((row) => {
        const { top, bottom } = items.get(row).getBoundingClientRect();
        return needsTitle(row) && top < box.bottom - 1 && bottom > box.top + 1;
      });
    };
    const find = () => {
      const first = shown.find(needsTitle);
      if (first && due().length === 0) list.scrollTop += items.get(first).getBoundingClientRect().top - list.getBoundingClientRect().top;
      return lookUpTitles(due(), { stopped: () => !body.isConnected, listed: (row) => rows.some((each) => each.id === row.id), answered });
    };
    const show = (tab) => {
      open = tab;
      picked.clear();
      lastPicked = void 0;
      draw();
      list.scrollTop = 0;
    };
    const emptyElement = (counts) => {
      const searching = (
        /** @type {HTMLInputElement} */
        search.value.trim() !== ""
      );
      const note = element("p", { textContent: searching ? `No match in ${open}.` : `No puzzle in ${open}.` });
      const elsewhere = TABS.find((tab) => counts[tab] > 0);
      if (elsewhere) {
        const link = pressButton("", elsewhere, () => {
          show(elsewhere);
          buttons[TABS.indexOf(elsewhere)].focus();
        });
        note.append(` ${counts[elsewhere]} in `, link, ".");
      }
      return element("li", void 0, note);
    };
    for (const type of ["keydown", "keyup"]) {
      body.addEventListener(type, (event) => {
        if (event.key === "Enter" || event.key === " ") event.stopPropagation();
      });
    }
    search.addEventListener("input", draw);
    sort.addEventListener("change", draw);
    draw();
    const { bytes, warn, full } = storageState();
    if (full || warn) body.append(element("p", { className: historyClass("storage"), textContent: full ? FULL_LINE : warnLine(bytes) }));
    body.append(searchRow, bar, element("div", { className: historyClass("line") }, element("div", { className: historyClass("tabs") }, ...buttons), sort), list);
    const redraw = (id) => {
      const row = rows.find((each) => each.id === id);
      if (row) answered(row);
    };
    return { find, redraw };
  }
  function joinBottomRow(dialog, version) {
    const small = dialog.querySelector(`.${PREFIX}version`);
    small.textContent = `v${version}`;
    const undoSlot = element("span", { className: historyClass("removed"), role: "status" });
    dialog.querySelector(".dialog-options").prepend(element("span", { className: historyClass("help") }, undoSlot, dialog.querySelector(`.${PREFIX}bottom-row a`), " \xB7 ", small));
    return undoSlot;
  }
  function createDialog(guard, { name, version, saveLastMove, copy, dropOld }) {
    const entry = guard.features.settings;
    const dialogs = guard.dialogsFor(entry);
    const { titles } = guard.features;
    let asking = false;
    const tellPartial = (loaded, total) => {
      dialogs.closeDialog();
      window.setTimeout(() => entry.run(() => dialogs.showDialog({
        centerOverBoard: true,
        parts: [
          { tag: "text", innerHTML: "<strong>Not all puzzles were loaded</strong>" },
          { tag: "text", content: `Loaded ${loaded} of ${total} puzzles. There was no room for the other ${total - loaded}, the ones played longest ago. They are still in your file. To load them, remove some puzzles from the list, then load the file again.` },
          { tag: "options", options: [{ tag: "button", content: "OK", handler: (press) => {
            closeDialogKeepingGrid(dialogs, press, window);
            window.setTimeout(() => entry.run(openDialog), 0);
          } }] }
        ]
      })), 0);
    };
    function openDialog() {
      writeStyle(`settings-dialog-shell-${BODY_ID}`, dialogShellCss(BODY_ID, hasSwitchPicture(document)));
      writeStyle(`${PREFIX}list-style`, LIST_CSS);
      const lastMoveRefused = saveLastMove();
      const drawn = copy();
      guard.features.pictures.run(dropOld);
      let find = async () => {
      };
      const pressFind = () => titles.run(async () => {
        if (asking) return;
        asking = true;
        try {
          await find();
        } catch (error) {
          titles.skip(error);
        } finally {
          asking = false;
        }
      });
      const buttons = [
        { content: "Find missing titles", role: FIND_ROLE, handler: pressFind },
        { content: "Close", role: "save", handler: (press) => closeDialogKeepingGrid(dialogs, press, window) }
      ];
      dialogs.showDialog({
        centerOverBoard: true,
        parts: [
          { tag: "text", innerHTML: renderDialogTitle({ prefix: PREFIX, name, copyPaste: false }) },
          { tag: "text", innerHTML: `<div class="${PREFIX}off-note" ${OFF_NOTE_ATTRIBUTE}></div>` },
          { tag: "text", innerHTML: `<div id="${BODY_ID}"></div>` },
          { tag: "text", innerHTML: renderBottomRow({ prefix: PREFIX, name, version, detailsPage: "puzzle-history.html" }) },
          { tag: "options", options: buttons.map(({ content, handler }) => ({ tag: "button", content, handler })) }
        ]
      });
      const body = document.getElementById(BODY_ID);
      if (!body) return;
      const dialog = (
        /** @type {HTMLElement} */
        body.closest(".dialog")
      );
      const undoSlot = joinBottomRow(dialog, version);
      const readRows = () => puzzleRows(allCopies(), recordOf, difficultyOf);
      const list = showList(body, Date.now(), { findButton: (
        /** @type {HTMLButtonElement} */
        dialog.querySelector(".dialog-options button")
      ), titles, undoSlot, readRows, guarded: entry.run, tellPartial });
      if (lastMoveRefused) body.prepend(element("p", { className: historyClass("storage"), textContent: LAST_MOVE_LINE }));
      find = list.find;
      drawn.then(() => {
        if (body.isConnected) list.redraw(String(Framework.app.puzzle.puzzleId));
      });
      wireDialog(dialog, { buttons, off: guard.off, name, acts: { feature: entry } }, { doc: document, win: window });
    }
    return openDialog;
  }

  // src/puzzle-history/logic-masters.js
  var HOST = "logic-masters.de";
  var PUZZLE_PAGE = "/Raetsel/zeigen.php";
  var LONGEST_SHORTID = 200;
  function linkIdOf(href) {
    try {
      const url = new URL(href.replaceAll("&amp;", "&"));
      if (!SUDOKUPAD_HOST.test(url.hostname)) return null;
      const query = /[?&]puzzleid=([^&]+)/.exec(url.search);
      const id = decodeURIComponent(query ? query[1] : url.pathname.replace(/^\/(sudoku\/)?/, ""));
      return id && id.length <= LONGEST_SHORTID ? id : null;
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof URIError)) throw error;
      return null;
    }
  }
  function readPuzzlePage(html) {
    const start = html.indexOf('class="rp_html"');
    const end = html.indexOf("<!-- HTML-Code des Raetsels: Ende -->");
    if (start < 0 || end < start) return null;
    const level = /class="rightcolumn"[\s\S]*?bilder\/(u?)level([1-5])\.png/.exec(html.slice(end));
    if (!level) return null;
    const links = [...html.slice(start, end).matchAll(/<a\s[^>]*?href="([^"]*)"/g)];
    const ids = links.map((link) => linkIdOf(link[1])).filter((id) => id !== null);
    return { difficulty: { level: Number(level[2]), estimated: level[1] === "u" }, ids: [...new Set(ids)] };
  }
  function recordDifficulty() {
    if (window.location?.hostname !== HOST || !window.location.pathname.endsWith(PUZZLE_PAGE)) return;
    const found = readPuzzlePage(document.documentElement.outerHTML);
    found?.ids.forEach((id) => saveDifficulty(id, found.difficulty));
  }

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

  // src/puzzle-history/pictures.js
  var SIZE_PX = 96;
  var CELL_PX = 32;
  var SLOW_DRAW_MS = 100;
  var openId = () => String(Framework.app.puzzle.puzzleId);
  function canDraw() {
    const { puzzle } = Framework.app;
    if (puzzle.replayPlaying || puzzle.replayStack.length <= 1) return false;
    return fogReady();
  }
  async function rasterOf(text) {
    const { rows, cols } = Framework.app.puzzle;
    return scanBoard(text, { rows, cols, cell: SvgRenderer.CellSize, cellPx: CELL_PX }, ({ canvas: full, bounds: [left, top, right, bottom] }) => {
      const out = canvasOf(SIZE_PX, SIZE_PX);
      const small = out.getContext("2d");
      small.fillStyle = "#fff";
      small.fillRect(0, 0, SIZE_PX, SIZE_PX);
      small.imageSmoothingQuality = "high";
      const fit = SIZE_PX / Math.max(right - left, bottom - top);
      const [w, h] = [(right - left) * fit, (bottom - top) * fit];
      small.drawImage(full, left, top, right - left, bottom - top, (SIZE_PX - w) / 2, (SIZE_PX - h) / 2, w, h);
      return out.toDataURL("image/webp", 0.8);
    });
  }
  function markOf(text) {
    const progress = readProgress(text);
    const replay = progress ? String(progress.replay) : text;
    return `2:${replay.length}.${hashOf(replay)}.${hashOf(document.getElementById("cell-colors").innerHTML)}`;
  }
  function createPictures({ feature, clock = () => performance.now(), raster = rasterOf }) {
    let drawing = Promise.resolve();
    let lastDrawMs = 0;
    const draw = async () => {
      const id = openId();
      const key = progressKey(id);
      const copy = backupOf(key);
      if (!copy || awaitsAnswer(id) || storageState().warn || !canDraw()) return;
      const of = markOf(copy.text);
      if (pictureOf(id)?.of === of) return;
      const started = clock();
      const text = await PuzzleTools.puzzleToSvg({ width: SIZE_PX, height: SIZE_PX, background: "#fff", showselection: false });
      if (id !== openId() || !canDraw()) return;
      savePicture(id, { url: await raster(text), of });
      lastDrawMs = clock() - started;
    };
    const skipped = (error) => {
      if (error?.name === "EncodingError" && document.hidden) return;
      feature.skip(error);
    };
    return {
      // One draw at a time; a failed one turns the pictures off. The minute timer (`timer`) draws none after a slow drawing.
      draw({ timer = false } = {}) {
        if (timer && lastDrawMs > SLOW_DRAW_MS) return drawing;
        if (!feature.off) drawing = drawing.then(draw).catch(skipped);
        return drawing;
      },
      // A puzzle in Older keeps no picture. The open one is being played, or has just been opened to draw it.
      dropOld() {
        const now = Date.now();
        for (const id of picturedIds()) {
          const copy = backupOf(progressKey(id));
          if (id !== openId() && (!copy || isOlder(copy.time, now))) removePicture(id);
        }
      }
    };
  }

  // src/puzzle-history/record.js
  function recordPuzzles(guard) {
    const feature = guard.features.records;
    const { app } = Framework;
    const record = (seen) => saveRecord(String(app.puzzle.puzzleId), seen);
    const opened = () => {
      const puzzle = app.puzzle.currentPuzzle;
      if (!puzzle) return;
      const link = window.location.href;
      const recordedLink = recordOf(String(app.puzzle.puzzleId))?.link;
      const otherIdlessPuzzle = app.puzzle.puzzleId === void 0 && recordedLink !== void 0 && recordedLink !== link;
      record({ title: String(puzzle.title ?? ""), setter: String(puzzle.author ?? ""), link, ...otherIdlessPuzzle && { solved: false } });
    };
    app.on("dialognoerrors", feature.bind(() => {
      if (app.puzzle.hasSolution() || !app.puzzle.sudokuConflict) record({ solved: true });
    }));
    app.on("dialogsolved", feature.bind(() => record({ solved: true })));
    app.puzzle.on("loaded", feature.bind(opened));
    opened();
    if (app.puzzle.currentPuzzle && Framework.getSetting("hidesolved") && app.puzzle.isCompleted()) record({ solved: true });
    return feature.bind(() => {
      const id = String(app.puzzle.puzzleId);
      if (backupOf(progressKey(id)) && recordOf(id)?.link === void 0) opened();
    });
  }

  // lib/palette.js
  function readRootColor(name) {
    const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const probe = document.createElement("span");
    probe.style.color = value;
    if (!probe.style.color) return "";
    document.body.appendChild(probe);
    try {
      return window.getComputedStyle(probe).color;
    } finally {
      probe.remove();
    }
  }
  var readPenColor = (n) => readRootColor(`--puzzle-pencolor-${n}`);

  // src/puzzle-history/note-layer.js
  var SVG_NS = "http://www.w3.org/2000/svg";
  var BACKDROP = "#fff";
  var savedData = (key) => Framework.getData(key);
  var noteLooks = () => ({ outline: readOutline(savedData(OUTLINE_KEY)), boxColor: readBoxColor(savedData(BOX_KEY)), frame: readFrame(savedData(FRAME_KEY)), noteFont: readFont(savedData(FONT_KEY)) });
  function colorsOf(notes, keptColors) {
    const saved = savedColorSet(savedData(COLORS_KEY), []) ?? keptColors;
    return new Map([...new Set(notes.map(({ color }) => color))].map((n) => [n, saved?.colors[n] ?? hexColor(readPenColor(n)) ?? SUDOKUPAD_PEN_COLORS[n]]));
  }
  function noteLayer(notes, { rows, cols, cell, cellPx, hidden }, keptColors, svgDocument) {
    const shown = notes.filter((note) => !hidden(note));
    if (shown.length === 0) return null;
    const look = noteLooks();
    const colors = colorsOf(shown, keptColors);
    const wrap = document.createElement("div");
    wrap.style.cssText = `position: absolute; left: ${MARGIN_CELLS * cell}px; top: ${MARGIN_CELLS * cell}px; font-family: ${noteFontFamily(look.noteFont, window.getComputedStyle(Framework.app.svgRenderer.getElem()).fontFamily)};`;
    wrap.style.setProperty(PIXEL_VAR, `${cell / cellPx}px`);
    for (const note of shown) {
      const box = Object.assign(document.createElement("div"), { className: TEXT_CLASS });
      const ink = colors.get(note.color);
      applyNoteStyle(box, noteStyle(note, note.at, 1, BACKDROP, look, ink, ink));
      box.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg));
      box.append(...noteContent(note.text));
      wrap.append(box);
    }
    const style = svgDocument.createElementNS(SVG_NS, "style");
    style.textContent = NOTE_TEXT_CSS.join("\n");
    const layer = svgDocument.createElementNS(SVG_NS, "foreignObject");
    const margin = MARGIN_CELLS * cell;
    for (const [name, value] of Object.entries({ x: -margin, y: -margin, width: cols * cell + 2 * margin, height: rows * cell + 2 * margin })) layer.setAttribute(name, String(value));
    layer.append(style, svgDocument.importNode(wrap, true));
    return layer;
  }
  function cellUnder(note, cell, rows, cols) {
    const { left, right, top, bottom } = textRect(note);
    const [col, row] = [(left + right) / 2, (top + bottom) / 2].map((at) => Math.floor(at / cell));
    return row >= 0 && row < rows && col >= 0 && col < cols ? [row, col] : null;
  }

  // src/puzzle-history/board-drawing.js
  var MAX_SIDE_PX = 900;
  var MAX_CELL_PX = 64;
  var CELL_LAYERS = ["cell-colors", "cell-highlights", "cell-errors", "cell-givens", "cell-pen", "cell-pencilmarks", "cell-candidates", "cell-values"];
  var NO_BOX = { x: 0, y: 0, width: 0, height: 0 };
  async function boardSvgText() {
    const text = await PuzzleTools.puzzleToSvg({ width: MAX_SIDE_PX, height: MAX_SIDE_PX, background: "#fff", showselection: false });
    const root = parse(text);
    const sheets = [...document.styleSheets].map((sheet) => ({
      rules: [...sheet.cssRules].map((rule) => {
        const { selectorText, style } = (
          /** @type {CSSStyleRule} */
          rule
        );
        return { cssText: rule.cssText, style, selectorText: selectorText && selectorText !== ":root" ? "html" : selectorText };
      })
    }));
    root.querySelector("style").append(await PuzzleTools.getSvgCSS(sheets, {}));
    return serialize(root);
  }
  var parse = (text) => new window.DOMParser().parseFromString(text, "image/svg+xml").documentElement;
  var serialize = (root) => new window.XMLSerializer().serializeToString(root);
  function playBoard(progress) {
    const { app } = Framework;
    const { grid: { constructor: Grid }, puzzle: { constructor: Puzzle } } = (
      /** @type {any} */
      app
    );
    let penColor;
    const own = Object.assign(Object.create(app), {
      cellRendering: false,
      disableRendering() {
      },
      renderCells() {
      },
      preRestartSavedProgress: void 0,
      // The pen's color is kept with the saved states an Undo goes back to, as SudokuPad's pen tool keeps its own.
      tools: { pen: { setStateColor(color) {
        penColor = color;
      }, getStateColor: () => penColor } },
      handleToolEventForwarding(name, state) {
        if (name === "Createstate") state.pencolor = penColor;
        if (name === "Applystate") penColor = state.pencolor;
      }
    });
    const parent = document.createElement("div");
    parent.innerHTML = '<div class="cells"></div>';
    const { rows, cols, cells } = app.puzzle;
    own.grid = new Grid({ app: own, parent, rows, cols });
    own.puzzle = Object.assign(new Puzzle({ app: own }), { cells: own.grid.getCellList(), replayPlaying: true, saveProgress() {
    }, undoSelection: 0 });
    own.puzzle.cells.forEach((cell, i) => {
      const { given, givenCentremarks = [], givenCornermarks = [] } = cells[i];
      Object.assign(cell, { given, givenCentremarks, givenCornermarks, candidates: [...givenCentremarks], pencilmarks: [...givenCornermarks] });
    });
    const { foglink } = app.currentPuzzle ?? {};
    if (foglink) {
      const ownCells = (list = []) => list.map(({ row, col }) => own.grid.getCell(row, col));
      own.currentPuzzle = { ...app.currentPuzzle, foglink: foglink.map(([trigger, effect]) => [ownCells(trigger), ownCells(effect)]) };
    }
    if (hasFog(own)) {
      const lit = onBoard(own, () => Framework.features.fog.getLitCells());
      own.puzzle.cells.forEach((cell) => {
        cell.hideclue = !lit.includes(cell);
      });
    }
    const { replay } = progress !== null && readProgress(progress) || {};
    if (replay !== void 0) Replay.fixReplay(Replay.decode(replay)).actions.forEach((action) => own.puzzle.act(action));
    const marks = own.puzzle.cells.map((cell) => ({
      digit: cell.value !== void 0,
      marked: cell.candidates.some((mark) => !cell.givenCentremarks.includes(mark)) || cell.pencilmarks.some((mark) => !cell.givenCornermarks.includes(mark)),
      other: cell.colours.length > 0 || cell.pen.length > 0
    }));
    return {
      app: own,
      digits: marks.filter(({ digit }) => digit).length,
      marked: marks.filter(({ marked }) => marked).length,
      empty: !marks.some(({ digit, marked, other }) => digit || marked || other)
    };
  }
  var hasFog = (own) => own.currentPuzzle?.foglight !== void 0;
  function onBoard(own, call) {
    const { app } = Framework;
    Framework.app = own;
    try {
      return call();
    } finally {
      Framework.app = app;
    }
  }
  function liftFog(own, svg) {
    document.createElement("div").append(svg);
    const part = (id) => svg.querySelector(`#${id}`);
    const fog = Object.assign(Object.create(Framework.features.fog), {
      litCells: [],
      rafId: void 0,
      pathElem: part("fog-path"),
      fadeoutElem: part("fog-fadeout"),
      fadeinElem: part("fog-fadein"),
      renderFogPuffs() {
      }
    });
    const { puzzle: played } = own;
    played.replayPlaying = false;
    onBoard(own, () => fog.renderFog(true));
    played.replayPlaying = true;
  }
  function pictureOfBoard({ app: own }, svgText, notes, keptColors) {
    if (!fogReady()) throw new Error("the board's fog is not whole");
    const svg = parse(svgText);
    CELL_LAYERS.forEach((id) => svg.querySelector(`#${id}`)?.replaceChildren());
    const live = Framework.app.svgRenderer;
    own.svgRenderer = Object.assign(Object.create(live), {
      svgElem: svg,
      // SudokuPad measures each text it draws, and Firefox throws for one that is in no page.
      renderPart(options) {
        const part = live.renderPart.call(this, options);
        part.getBBox = () => NO_BOX;
        return part;
      },
      // Pen Tool Extras puts a mark in its layer of the page's board, from where it is brought back.
      renderPen(options) {
        const part = live.renderPen.call(this, options);
        svg.querySelector("#cell-pen").append(part);
        return part;
      }
    });
    if (hasFog(own)) liftFog(own, svg);
    own.cellRendering = true;
    own.puzzle.cells.forEach((cell) => {
      cell.highlighted = false;
      cell.renderContent(true);
    });
    const { rows, cols } = own.puzzle;
    const cellPx = Math.min(MAX_CELL_PX, MAX_SIDE_PX / Math.max(rows, cols));
    const cellSize = SvgRenderer.CellSize;
    const hidden = (note) => {
      const at = hasFog(own) ? cellUnder(note, cellSize, rows, cols) : null;
      return at !== null && own.grid.getCell(...at).hideclue === true;
    };
    const layer = noteLayer(notes, { rows, cols, cell: cellSize, cellPx, hidden }, keptColors, svg.ownerDocument);
    if (layer) svg.append(layer);
    return scanBoard(serialize(svg), { rows, cols, cell: cellSize, cellPx }, ({ canvas, bounds: [left, top, right, bottom] }) => {
      const out = canvasOf(right - left, bottom - top);
      out.getContext("2d").drawImage(canvas, -left, -top);
      return out;
    });
  }

  // src/puzzle-history/restore-dialog.js
  var OPEN_AFTER_MS = 300;
  var RESTORE_DIALOG_CLASS = "puzzle-history-restore";
  var ANSWERS_CHANNEL = "puzzle-history-answers";
  var NO_ROOM = "Not restored: the browser has no room. Free some space and try again.";
  var STOPPED_EVENTS = [
    "keydown",
    "keypress",
    "keyup",
    "pointerdown",
    "pointermove",
    "pointerup",
    "mousedown",
    "mousemove",
    "mouseup",
    "click",
    "dblclick",
    "auxclick",
    "contextmenu",
    "wheel",
    "touchstart",
    "touchmove",
    "touchend",
    "copy",
    "cut",
    "paste"
  ];
  var inDialog = (selector) => `dialog.${RESTORE_DIALOG_CLASS} ${selector}`;
  var RESTORE_CSS = [
    `dialog.${RESTORE_DIALOG_CLASS} { box-sizing: border-box; width: max-content; max-width: 98vw; max-height: 98vh; overflow: auto; margin: auto; padding: 14px 20px 18px; border: 0; border-radius: 12px; background: #fff; color: #222; font: 16px/1.35 Roboto, Arial, sans-serif; text-align: center; outline: none; }`,
    `dialog.${RESTORE_DIALOG_CLASS}::backdrop { background: rgb(40 40 40 / .75); }`,
    `${inDialog("h1")} { margin: 0 0 10px; font-size: 22px; line-height: 1.25; color: ${SUDOKUPAD_PURPLE}; }`,
    `${inDialog(`.${RESTORE_DIALOG_CLASS}-boards`)} { display: flex; justify-content: center; align-items: flex-end; gap: 28px; }`,
    // Both pictures and the text round them fit a window 520 px high.
    `${inDialog(`.${RESTORE_DIALOG_CLASS}-board`)} { width: min(440px, 44vw, 100vh - 250px); min-width: 180px; }`,
    `${inDialog("h2")} { margin: 0; font-size: 18px; line-height: 1.3; color: #222; }`,
    `${inDialog("p")} { margin: 0; padding: 0; font-size: 14px; color: ${TITLE_MUTED}; }`,
    `${inDialog(`.${RESTORE_DIALOG_CLASS}-counts`)} { min-height: 1.35em; color: #222; }`,
    `${inDialog(`.${RESTORE_DIALOG_CLASS}-picture`)} { display: flex; align-items: center; justify-content: center; box-sizing: border-box; aspect-ratio: 1; margin: 8px 0 12px; border: 1px solid #ccc; border-radius: 6px; background: #fff; color: ${TITLE_MUTED}; font-size: 14px; }`,
    `${inDialog("canvas")} { display: block; max-width: 100%; max-height: 100%; }`,
    `${inDialog(`.${RESTORE_DIALOG_CLASS}-problem`)} { color: ${STATUS_ERROR_COLOR}; font-weight: 700; }`,
    `${inDialog(".dialog")} { display: none !important; }`,
    `${inDialog("button")} { box-sizing: border-box; width: 100% !important; height: 44px !important; margin: 0; padding: 0 12px; border: 2px solid ${SUDOKUPAD_PURPLE} !important; border-radius: 8px; background: #fff; color: ${SUDOKUPAD_PURPLE}; font: 700 17px/1 Roboto, Arial, sans-serif; cursor: pointer; }`,
    `${inDialog('button[data-answer="restore"]')} { background: ${SUDOKUPAD_PURPLE}; color: #fff; }`,
    `${inDialog("button:focus-visible")} { outline: 3px solid #1a73e8; outline-offset: 2px; }`
  ].join("\n");
  function offerRestore(guard) {
    const { restore: feature, restoreCounts: counting, restorePictures: pictures } = guard.features;
    const { puzzle } = Framework.app;
    let offer = null;
    feature.onSkip(() => offer?.abort());
    const look = feature.bind(() => {
      const { puzzleId } = puzzle;
      offer?.abort();
      offer = puzzleId ? offerCopy({ feature, counting, pictures }, puzzleId) : null;
      if (offer) puzzle.throttledSaveProgress.stop();
    });
    feature.wrap(puzzle, "saveProgress", (stock, ...args) => offer && !offer.signal.aborted ? void 0 : stock(...args));
    look();
    puzzle.on("loaded", look);
  }
  function boardColumn(name, answer, label) {
    const date = element("p");
    const counts = element("p", { className: `${RESTORE_DIALOG_CLASS}-counts` });
    const picture = element("div", { className: `${RESTORE_DIALOG_CLASS}-picture`, textContent: "Drawing the board\u2026" });
    const button = element("button", { type: "button", textContent: label, "data-answer": answer });
    return { column: element("div", { className: `${RESTORE_DIALOG_CLASS}-board` }, element("h2", { textContent: name }), date, counts, picture, button), date, counts, picture, button };
  }
  var counted = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  var notesText = (notes) => notes === null ? "notes that cannot be read" : notes === 0 ? "" : counted(notes, "note", "notes");
  function countsText({ digits, marked, empty }, notes) {
    if (empty && notes === 0) return "Empty board";
    return [counted(digits, "digit", "digits"), marked > 0 && counted(marked, "cell with pencil marks", "cells with pencil marks"), notesText(notes)].filter(Boolean).join(" \xB7 ");
  }
  function offerCopy({ feature, counting, pictures }, puzzleId) {
    const key = progressKey(puzzleId);
    const copy = latestCopyOf(key);
    if (!copy) return null;
    const saved = savedText(key);
    if (!awaitsAnswer(puzzleId) && (saved !== null || copy.time <= dismissedTime(key))) return null;
    const href = window.location.href;
    const [, ...noteKeys] = puzzleSavedKeys(puzzleId, href);
    const [notesKey] = noteKeys;
    const copies = puzzleCopies(latestCopyOf, puzzleId, href);
    const now = boardColumn("Now", "keep", "Keep current");
    const backup = boardColumn("Backup", "restore", "Restore backup");
    const problem = element("p", { className: `${RESTORE_DIALOG_CLASS}-problem`, role: "alert" });
    const dialog = element(
      "dialog",
      { className: RESTORE_DIALOG_CLASS, tabindex: "-1", "aria-label": "Restore your progress?", "data-puzzle": puzzleId },
      element("h1", { textContent: "Restore your progress?" }),
      element("div", { className: `${RESTORE_DIALOG_CLASS}-boards` }, now.column, backup.column),
      problem,
      // SudokuPad's own dialogs have this class, and the other scripts leave their keys alone while one is on the page.
      element("div", { className: "dialog" })
    );
    const up = new AbortController();
    const { signal } = up;
    const channel = window.BroadcastChannel ? new window.BroadcastChannel(ANSWERS_CHANNEL) : null;
    const loadWhatIsSaved = () => window.location.reload();
    signal.addEventListener("abort", () => {
      channel?.close();
      dialog.remove();
    });
    const answered = () => {
      answerPending(puzzleId);
      channel?.postMessage(puzzleId);
    };
    const answers = {
      restore() {
        if (!writeSaved(restoreWrites(puzzleCopies(latestCopyOf, puzzleId, href), savedText, puzzleSavedKeys(puzzleId, href)))) {
          problem.textContent = NO_ROOM;
          return;
        }
        answered();
        loadWhatIsSaved();
      },
      keep() {
        rememberDismissed(key, copy.time);
        dismissNotes(puzzleId, href);
        answered();
        up.abort();
      }
    };
    const isAsShown = () => awaitsAnswer(puzzleId) && latestCopyOf(key)?.time === copy.time && savedText(key) === saved;
    const press = (answer) => {
      if (isAsShown()) answers[answer]();
      else loadWhatIsSaved();
    };
    if (channel) channel.onmessage = feature.bind(({ data }) => {
      if (data === puzzleId && document.hasFocus()) loadWhatIsSaved();
    });
    const lookAgain = feature.bind(() => {
      if (document.hidden || isAsShown()) return;
      const notes = noteKeys.map((each) => (
        /** @type {[string, string | null]} */
        [each, savedText(each)]
      ));
      window.addEventListener("pagehide", feature.bind(() => writeSaved(notes)), { capture: true, signal });
      loadWhatIsSaved();
    });
    window.addEventListener("focus", lookAgain, { signal });
    document.addEventListener("visibilitychange", lookAgain, { signal });
    const stop = feature.bind((event) => {
      if (!dialog.isConnected && event.target.closest?.(".dialog")) return;
      event.stopImmediatePropagation();
      if (event.key === "Escape" || event.key === "Tab") event.preventDefault();
      if (event.type === "keydown" && event.key === "Tab") (document.activeElement === backup.button ? now : backup).button.focus();
      const answer = event.type === "click" ? event.target.closest("[data-answer]")?.getAttribute("data-answer") : null;
      if (answer) press(answer);
    });
    for (const type of STOPPED_EVENTS) window.addEventListener(type, stop, { capture: true, passive: false, signal });
    const sides = [
      { side: now, text: saved, time: saved === null ? null : savedTime(saved), notesSaved: savedText(notesKey), keptColors: null },
      { side: backup, text: copy.text, time: copy.time, notesSaved: new Map(copies).get(notesKey)?.text ?? null, keptColors: noteColorsOf(latestCopyOf(NOTE_COLORS_KEY)?.text ?? null) }
    ];
    const show = feature.bind(() => {
      if (signal.aborted) return;
      writeStyle(`${RESTORE_DIALOG_CLASS}-style`, RESTORE_CSS);
      for (const { side, text, time, notesSaved: stored } of sides) {
        side.date.textContent = text === null ? "Nothing saved" : time === null ? "A save that cannot be read" : `Saved ${new Date(time).toLocaleString()}`;
        side.counts.textContent = notesText(noteCount(stored));
      }
      document.body.append(dialog);
      try {
        dialog.showModal();
      } catch (error) {
        answerPending(puzzleId);
        throw error;
      }
      dialog.focus();
      window.setTimeout(async () => {
        const boards = sides.filter(({ text, time }) => text === null || time !== null).flatMap((shown) => counting.run(() => [countBoard(shown)]) ?? []);
        if (boards.length > 0) await pictures.run(() => drawBoards(boards));
        for (const { picture } of [now, backup]) if (!picture.firstElementChild) picture.textContent = "No picture of this board";
      }, 50);
    });
    const countBoard = ({ side, text, notesSaved: stored, keptColors }) => {
      const board = playBoard(text);
      side.counts.textContent = countsText(board, noteCount(stored));
      return { side, board, notes: drawableNotes(stored), keptColors };
    };
    const drawBoards = async (boards) => {
      const svg = await boardSvgText();
      for (const { side: { picture, counts }, board, notes, keptColors } of boards) {
        const canvas = await pictureOfBoard(board, svg, notes, keptColors);
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", `The board: ${counts.textContent}`);
        picture.replaceChildren(canvas);
      }
    };
    markPending(puzzleId, copy.time, saved === null);
    window.setTimeout(show, OPEN_AFTER_MS);
    return up;
  }

  // src/puzzle-history/top-button.js
  var TOP_BUTTON_CLASS = "puzzle-history-top-button";
  var ICON_ONLY = "data-icon-only";
  var ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5.5h17M3 11.5h7M3 17.5h6"/><circle cx="17" cy="16" r="5.2"/><path d="M17 13.4V16l1.8 1.2"/></svg>';
  var BUTTON = `.topbar .${TOP_BUTTON_CLASS}`;
  var CSS = [
    `${BUTTON} { display: flex; flex: none; align-items: center; align-self: center; gap: 7px; box-sizing: border-box; width: auto; height: 30px; margin: 0 10px 0 auto; padding: 0 12px 0 9px; border: 0; border-radius: 8px; background: rgba(255, 255, 255, .16); color: #fff; font: 15px/20px Roboto, Arial, sans-serif; white-space: nowrap; cursor: pointer; }`,
    `${BUTTON}:hover { background: rgba(255, 255, 255, .28); }`,
    `${BUTTON}:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`,
    `${BUTTON} svg, ${BUTTON} svg * { fill: none !important; }`,
    `${BUTTON}[${ICON_ONLY}] { margin-right: 6px; padding: 0 5px; }`,
    `${BUTTON}[${ICON_ONLY}] span { display: none; }`,
    // The timer's own `margin-left: auto` would share the free space with the button's.
    `${BUTTON} + .game-clock { margin-left: 0; }`,
    `.setting-hidetimer ${BUTTON} { margin-right: 1rem; }`
  ].join("\n");
  function crowded(button) {
    const bar = button.parentElement.getBoundingClientRect();
    const { left } = button.getBoundingClientRect();
    let before = button.previousElementSibling;
    while (before) {
      const over = [before, ...before.querySelectorAll("*")].some((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && (box.right > left || box.bottom > bar.bottom);
      });
      if (over) return true;
      before = before.previousElementSibling;
    }
    return false;
  }
  function addTopButton({ feature, name, open }) {
    const clock = document.querySelector(".topbar .game-clock");
    if (!clock) throw new Error("SudokuPad has no timer in its top bar");
    const bar = clock.parentElement;
    writeStyle(`${TOP_BUTTON_CLASS}-style`, CSS);
    const button = document.createElement("button");
    button.type = "button";
    button.className = TOP_BUTTON_CLASS;
    button.setAttribute("aria-label", name);
    button.innerHTML = ICON;
    const words = document.createElement("span");
    words.textContent = name;
    button.append(words);
    button.addEventListener("click", feature.bind(open));
    keepPressKeys(feature, button);
    bar.insertBefore(button, clock);
    const fit = feature.bind(() => {
      button.removeAttribute(ICON_ONLY);
      button.removeAttribute("title");
      if (!crowded(button)) return;
      button.setAttribute(ICON_ONLY, "");
      button.title = name;
    });
    const sizes = new window.ResizeObserver(fit);
    for (const el of [bar, ...bar.children, ...bar.querySelectorAll("a")]) if (el !== button) sizes.observe(el);
    document.fonts.ready.then(fit);
    fit();
  }

  // src/puzzle-history/unsaved-move.js
  function saveUnsavedMove(guard) {
    const feature = guard.features.unsavedMove;
    const { puzzle } = Framework.app;
    let waiting = false;
    feature.wrap(puzzle, "saveProgress", (stock, ...args) => {
      if (!puzzle.replayPlaying) waiting = true;
      return stock(...args);
    });
    puzzle.on("progresssaved", feature.bind(() => {
      waiting = false;
    }));
    puzzle.on("loaded", feature.bind(() => {
      waiting = false;
    }));
    return feature.bind(() => {
      if (!waiting) return false;
      try {
        puzzle.saveProgress(true);
        return false;
      } catch (error) {
        if (!isRefusedWrite(error)) throw error;
        console.warn("puzzle-history: the browser has no room for the last move, so the list is without it:", error);
        return true;
      }
    }, () => false);
  }

  // src/puzzle-history/puzzle-history.js
  var VERSION = "0.1.112";
  var SCRIPT_ID = "puzzle-history";
  var SCRIPT_NAME = "Puzzle History";
  var COPY_EVERY_MS = 6e4;
  var FULL_BAR_CLASS = "puzzle-history-full-bar";
  var OPEN_LABEL = `Open ${SCRIPT_NAME}`;
  var WELCOME = { line: `The ${SCRIPT_NAME} button by the timer lists your puzzles.`, button: OPEN_LABEL };
  var READERS = {};
  var FEATURES = {
    backup: { label: "backup copies", needs: {} },
    restore: {
      label: "restore",
      needs: { "Framework.app.puzzle.on": "function", "Framework.app.puzzle.saveProgress": "function", "Framework.app.puzzle.throttledSaveProgress.stop": "function" }
    },
    restoreCounts: {
      label: "counts in the restore dialog",
      // `Replay` is no member of the window, so it cannot be named here.
      needs: { "Framework.app.grid": "object", "Framework.app.puzzle.cells": "array" }
    },
    restorePictures: {
      label: "pictures in the restore dialog",
      needs: { "PuzzleTools.puzzleToSvg": "function", "PuzzleTools.getSvgCSS": "function", "SvgRenderer.CellSize": "number", "Framework.app.svgRenderer.getElem": "function", "Framework.app.svgRenderer.renderPart": "function", "Framework.app.svgRenderer.renderPen": "function", "Framework.getData": "function" }
    },
    unsavedMove: {
      label: "last move in the list",
      needs: { "Framework.app.puzzle.on": "function", "Framework.app.puzzle.saveProgress": "function" }
    },
    records: {
      label: "puzzle records",
      needs: { "Framework.app.on": "function", "Framework.app.puzzle.on": "function", "Framework.getSetting": "function" }
    },
    topButton: {
      label: "top bar button",
      needs: {},
      onSkip: removeTopButton
    },
    welcomeBar: welcomeBarFeature(SCRIPT_ID),
    pictures: {
      label: "board pictures",
      needs: { "PuzzleTools.puzzleToSvg": "function", "SvgRenderer.CellSize": "number", "Framework.app.svgRenderer.getElem": "function", "Framework.app.puzzle.cells": "array" }
    },
    titles: { label: "missing titles", needs: { "PuzzleLoader.fetchPuzzle": "function", "PuzzleLoader.parsePuzzleData": "function", "Framework.app.extractPuzzleMeta": "function" } },
    settings: settingsFeature({ onSkip: removeTopButton })
  };
  function removeTopButton() {
    document.querySelectorAll(`.${TOP_BUTTON_CLASS}`).forEach((button) => button.remove());
  }
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  function startBackups() {
    const { backup, records, restore, settings, topButton, unsavedMove, welcomeBar } = scriptGuard.features;
    const dialogs = scriptGuard.dialogsFor(settings);
    const copy = backup.bind(copier());
    const pictures = createPictures({ feature: scriptGuard.features.pictures });
    let toldFull = false;
    let ensureRecord = () => {
    };
    const copyAndDraw = ({ timer = false } = {}) => {
      copy();
      ensureRecord();
      if (!toldFull && hasRefused()) {
        toldFull = true;
        tellFull();
      }
      return pictures.draw({ timer });
    };
    let saveLastMove = () => false;
    const open = createDialog(scriptGuard, { name: SCRIPT_NAME, version: VERSION, saveLastMove: () => saveLastMove(), copy: copyAndDraw, dropOld: pictures.dropOld });
    const tellFull = () => backup.run(() => {
      writeStyle(`${FULL_BAR_CLASS}-style`, actionBarCss(FULL_BAR_CLASS, "open-list"));
      const action = { act: "open-list", label: OPEN_LABEL };
      showActionBar({ feature: backup, className: FULL_BAR_CLASS, attribute: ["data-full-bar", ""], text: FULL_LINE, action, onAction: () => settings.run(open), onDismiss() {
      } });
    });
    addSettingsEntry(dialogs, settings, { name: "puzzlehistory", content: SCRIPT_NAME, open });
    if (!settings.off) topButton.run(() => addTopButton({ feature: topButton, name: SCRIPT_NAME, open: () => settings.run(open) }));
    if (!topButton.off) offerWelcomeBar({ script: SCRIPT_ID, name: SCRIPT_NAME, about: WELCOME, store: scriptGuard.storeFor(welcomeBar), feature: welcomeBar, settings, open });
    records.run(() => {
      ensureRecord = recordPuzzles(scriptGuard);
    });
    unsavedMove.run(() => {
      saveLastMove = saveUnsavedMove(scriptGuard);
    });
    restore.run(() => offerRestore(scriptGuard));
    scriptGuard.features.pictures.run(pictures.dropOld);
    copyAndDraw();
    window.addEventListener("focus", forgetTotal);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) copyAndDraw();
      else forgetTotal();
    });
    window.addEventListener("pagehide", copy);
    backup.run(() => window.setInterval(() => copyAndDraw({ timer: true }), COPY_EVERY_MS));
  }
  launch(SCRIPT_ID, () => {
    onSudokuPad(() => scriptGuard.start(startBackups, {
      roots: () => ({
        PuzzleLoader: typeof PuzzleLoader === "undefined" ? void 0 : PuzzleLoader,
        PuzzleTools: typeof PuzzleTools === "undefined" ? void 0 : PuzzleTools,
        SvgRenderer: typeof SvgRenderer === "undefined" ? void 0 : SvgRenderer
      })
    }));
    onDocumentReady(recordDifficulty);
  });
  return __toCommonJS(puzzle_history_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
