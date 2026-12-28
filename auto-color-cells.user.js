// ==UserScript==
// @name         SudokuPad Auto Color Cells
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.30.74
// @author       ChinStrap
// @description  Colors cells by digit as you solve. You choose the groups of digits and their colors.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/auto-color-cells.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/auto-color-cells.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/auto-color-cells.user.js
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

  // src/auto-color-cells/auto-color-cells.js
  var auto_color_cells_exports = {};
  __export(auto_color_cells_exports, {
    BUTTON: () => BUTTON,
    FEATURES: () => FEATURES,
    MAX_NAME_LENGTH: () => MAX_NAME_LENGTH,
    MAX_PROFILES: () => MAX_PROFILES,
    PAGE_COLUMNS: () => PAGE_COLUMNS,
    PRELOADS: () => PRELOADS,
    READERS: () => READERS,
    STYLE_CSS: () => STYLE_CSS,
    VERSION: () => VERSION,
    activeGroups: () => activeGroups,
    asideOf: () => asideOf,
    buttonLabel: () => buttonLabel,
    canonicalGroups: () => canonicalGroups,
    cellChips: () => cellChips,
    changedIndices: () => changedIndices,
    colorSteps: () => colorSteps,
    copiedSettings: () => copiedSettings,
    copyProfile: () => copyProfile,
    createColorSpans: () => createColorSpans,
    createModeHistory: () => createModeHistory,
    deleteProfile: () => deleteProfile,
    dropIndex: () => dropIndex,
    enteredIndices: () => enteredIndices,
    entrySignature: () => entrySignature,
    gridTarget: () => gridTarget,
    groupKeys: () => groupKeys,
    iconHtml: () => iconHtml,
    indexAfterDelete: () => indexAfterDelete,
    indexAfterMove: () => indexAfterMove,
    initialPage: () => initialPage,
    installButton: () => installButton,
    isEntryAction: () => isEntryAction,
    isVisibleColor: () => isVisibleColor,
    layoutColors: () => layoutColors,
    layoutPages: () => layoutPages,
    mergeProfiles: () => mergeProfiles,
    modeWord: () => modeWord,
    moveProfile: () => moveProfile,
    normalizeGroups: () => normalizeGroups,
    openingDraft: () => openingDraft,
    paintDigit: () => paintDigit,
    planCellColors: () => planCellColors,
    planSwitch: () => planSwitch,
    pressedMode: () => pressedMode,
    profileOfBoard: () => profileOfBoard,
    readCentreMarks: () => readCentreMarks,
    readPalette: () => readPalette,
    readSavedColors: () => readSavedColors,
    reduceDraft: () => reduceDraft,
    renameProfile: () => renameProfile,
    renderChips: () => renderChips,
    renderEditor: () => renderEditor,
    renderMenu: () => renderMenu,
    renderProfiles: () => renderProfiles,
    renderPulldowns: () => renderPulldowns,
    replayFromOpening: () => replayFromOpening,
    restoredColoring: () => restoredColoring,
    rowAfterKey: () => rowAfterKey,
    setActive: () => setActive,
    setDigitGroup: () => setDigitGroup,
    setProfileGroups: () => setProfileGroups,
    startingBrush: () => startingBrush,
    startingMode: () => startingMode,
    stateFromStored: () => stateFromStored,
    storedMode: () => storedMode,
    strippedGivens: () => strippedGivens,
    strokeKey: () => strokeKey,
    swatchWithKey: () => swatchWithKey,
    toPlanCell: () => toPlanCell,
    unreadableSlots: () => unreadableSlots,
    withAddedPreloads: () => withAddedPreloads,
    withCellProfile: () => withCellProfile
  });

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var hasChord = (event) => Boolean(event.ctrlKey || event.altKey || event.metaKey);
  var escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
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

  // lib/bottom-row.js
  var BOTTOM_ROW = ".controls-aux";
  var BOTTOM_ROW_CSS = `${BOTTOM_ROW} { max-width: 21.6rem !important; }`;
  function installBottomRowButton(framework, app, { name, title, content }) {
    framework.addControlButton({ parent: BOTTOM_ROW, name, title, content, onClick() {
    } });
    app.refreshControls();
  }

  // lib/sudokupad.js
  var NOTICE_HOST_ID = "sudokupad-scripts-notices";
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
  function redrawKeepingFocus(body, draw, doc = document) {
    const focused = body.contains(doc.activeElement) ? doc.activeElement : null;
    draw();
    if (!focused) return;
    const name = (el) => JSON.stringify([el.tagName, { ...el.dataset }]);
    const successor = [...body.querySelectorAll(TAB_STOPS)].find((el) => !/** @type {HTMLButtonElement} */
    el.disabled && name(el) === name(focused));
    (successor ?? body.closest(".dialog")).focus({ preventScroll: true });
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

  // src/auto-color-cells/restart-undo.js
  function trackRestartUndo(app, wrap) {
    let restartLength = 0;
    const atRestart = () => app.puzzle.undoStack.length <= restartLength;
    let keptBoard = app.preRestartSavedProgress;
    let sameBoard = true;
    app.on("restarted", wrap(() => {
      sameBoard = app.preRestartSavedProgress === keptBoard;
      keptBoard = app.preRestartSavedProgress;
      queueMicrotask(wrap(() => {
        restartLength = app.puzzle.undoStack.length;
      }));
    }));
    const forgetRestart = wrap(() => {
      restartLength = 0;
    });
    for (const event of ["reset", "progressloaded"]) app.puzzle.on(event, forgetRestart);
    return { loadsBoard: () => atRestart() && app.preRestartSavedProgress !== void 0, sameBoard: () => sameBoard };
  }

  // src/auto-color-cells/groups.js
  var NUMPAD_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
  var DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  var cloneGroups = (groups) => groups.map((g) => ({ key: g.key, digits: [...g.digits] }));
  function sharedKey(marks, keyOfDigit) {
    const keys = new Set(marks.map((m) => keyOfDigit[String(m)]));
    return keys.size === 1 ? [...keys][0] : void 0;
  }
  var keyOfDigitMap = (groups) => {
    const keyOfDigit = /* @__PURE__ */ Object.create(null);
    groups.forEach((g) => g.digits.filter((d) => DIGITS.includes(d)).forEach((d) => {
      keyOfDigit[d] = g.key;
    }));
    return keyOfDigit;
  };
  var groupKeys = (groups) => [...new Set(groups.map((g) => g.key))];
  var digitRank = (digit) => digit === "0" ? 10 : Number(digit);
  var lowestRank = (group) => Math.min(...group.digits.map(digitRank));
  function canonicalGroups(groups) {
    const digitsOfKey = /* @__PURE__ */ new Map();
    groups.forEach((g) => digitsOfKey.set(g.key, [...digitsOfKey.get(g.key) || [], ...g.digits]));
    return [...digitsOfKey].map(([key, digits]) => ({ key, digits: [...new Set(digits)].sort() })).filter((g) => g.digits.length > 0).sort((a, b) => lowestRank(a) - lowestRank(b));
  }
  function setDigitGroup(groups, digit, key) {
    const rest = groups.map((g) => ({ key: g.key, digits: g.digits.filter((d) => d !== digit) }));
    if (key === null) return canonicalGroups(rest);
    return canonicalGroups(rest.some((g) => g.key === key) ? rest.map((g) => g.key === key ? { key, digits: [...g.digits, digit] } : g) : [...rest, { key, digits: [digit] }]);
  }
  var strokeKey = (groups, digit, brush) => keyOfDigitMap(groups)[digit] === brush ? null : brush;
  var paintDigit = (groups, digit, brush) => setDigitGroup(groups, digit, strokeKey(groups, digit, brush));
  function normalizeGroups(data) {
    if (!Array.isArray(data)) return null;
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    for (const g of data) {
      if (!g || typeof g.key !== "string" || !Array.isArray(g.digits)) return null;
      const digits = [...new Set(g.digits.filter((d) => DIGITS.includes(d) && !seen.has(d)))].sort();
      digits.forEach((d) => seen.add(d));
      out.push({ key: g.key, digits });
    }
    return canonicalGroups(out);
  }
  var sameGroups = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  var CHIP_MAX_GROUPS = 3;
  function shownDigit(digits) {
    const sorted = [...digits].sort();
    const nonZero = sorted.filter((d) => d !== "0");
    if (nonZero.length === 0) return sorted[0] || "";
    if (nonZero.every((d) => d < "5")) return nonZero[0];
    if (nonZero.every((d) => d > "5")) return nonZero[nonZero.length - 1];
    return nonZero[Math.ceil(nonZero.length / 2) - 1];
  }
  var cellChips = (groups) => groups.slice(0, CHIP_MAX_GROUPS).map((g) => ({ digit: shownDigit(g.digits), cellKey: g.key }));

  // src/auto-color-cells/color-plan.js
  var placedDigit = (cell) => cell.given || cell.value;
  function pureKey(cell, keyOfDigit) {
    const placed = placedDigit(cell);
    return placed === "" ? sharedKey(cell.centre, keyOfDigit) : keyOfDigit[placed];
  }
  var allCells = (app) => [].concat(app.puzzle.cells).flat(Infinity);
  var everyIndex = (cells) => cells.map((_, i) => i);
  var enteredIndices = (cells) => cells.flatMap((cell, index) => !cell.fogged && placedDigit(cell) === "" && cell.centre.length === 0 ? [] : [index]);
  function isEntryAction(action) {
    if (!action) return false;
    if (action.type === "value" || action.type === "candidates") return true;
    return action.type === "clear" && action.arg !== "colour" && action.arg !== "pen";
  }
  var entrySignature = (cell) => JSON.stringify([cell.value, [...cell.centre].sort()]);
  var changedIndices = (before, after) => before.flatMap((sig, i) => sig === after[i] ? [] : [i]);
  var isUndoOrRedoEntry = (entry) => /^(ud|rd)(?![a-z])/.test(entry);
  var isPause = (entry) => /^(up|wt)(?![a-z])/.test(entry);
  var elapsedOf = (entry) => Number(entry.split("/")[1]);
  function replayFromOpening(coloring, replay, undoStack) {
    if (coloring.length === 0 || !replay.some(isUndoOrRedoEntry)) return [...coloring, ...replay];
    const [first, ...rest] = coloring;
    const time = [first, ...replay.filter((entry) => !isPause(entry))].reduce((sum, entry) => sum + elapsedOf(entry), 0);
    const standing = undoStack.map(String).filter((act) => !isPause(act)).map((act) => `${act}/0`);
    return [`${first.split("/")[0]}/${time}`, ...rest, ...replay.filter(isPause), ...standing];
  }
  function planCellColors(cells, groups, indices, managedKeys = groupKeys(groups), alsoAt = () => []) {
    const keyOfDigit = keyOfDigitMap(groups);
    const removals = /* @__PURE__ */ new Map();
    const additions = /* @__PURE__ */ new Map();
    const push = (map, key, index) => map.set(key, [...map.get(key) || [], index]);
    indices.forEach((index) => {
      const cell = cells[index];
      const want = pureKey(cell, keyOfDigit);
      const held = cell.colours;
      new Set([...managedKeys, ...alsoAt(index)].filter((key) => key !== want && held.includes(key))).forEach((key) => push(removals, key, index));
      if (want !== void 0 && !held.includes(want)) push(additions, want, index);
    });
    return [
      ...[...removals].map(([key, list]) => ({ action: "remove", key, indices: list })),
      ...[...additions].map(([key, list]) => ({ action: "add", key, indices: list }))
    ];
  }
  function colorSteps(cells, ops) {
    const removed = /* @__PURE__ */ new Map();
    ops.filter((op) => op.action === "remove").forEach(({ key, indices }) => indices.forEach((i) => removed.set(i, [...removed.get(i) || [], key])));
    const cleared = [...removed.keys()];
    const putBack = /* @__PURE__ */ new Map();
    cleared.forEach((i) => cells[i].colours.filter((key) => !removed.get(i).includes(key)).forEach((key) => putBack.set(key, [...putBack.get(key) || [], i])));
    return [
      ...cleared.length > 0 ? [{ type: "clear", arg: "colour", indices: cleared }] : [],
      ...[...putBack].map(([key, indices]) => ({ type: "colour", arg: key, indices })),
      ...ops.filter((op) => op.action === "add").map(({ key, indices }) => ({ type: "colour", arg: key, indices }))
    ];
  }
  function readCentreMarks(cell) {
    return cell.propVisible("centre") ? cell.propGet("centre") : [];
  }
  var isFogged = (cell) => cell.hideclue === true;
  function toPlanCell(cell) {
    const fogged = isFogged(cell);
    return { fogged, given: fogged ? "" : String(cell.given || ""), value: String(cell.value || ""), colours: cell.colours || [], centre: readCentreMarks(cell) };
  }
  function planSwitch(cells, oldGroups, newGroups, alsoAt) {
    return planCellColors(cells, newGroups, everyIndex(cells), [.../* @__PURE__ */ new Set([...groupKeys(oldGroups), ...groupKeys(newGroups)])], alsoAt);
  }
  function profileOfBoard(profiles, active, cells) {
    const entered = enteredIndices(cells);
    const margin = (groups) => {
      const keyOfDigit = keyOfDigitMap(groups);
      let total = 0;
      for (const index of entered) {
        const want = pureKey(cells[index], keyOfDigit);
        if (want !== void 0) total += cells[index].colours.includes(want) ? 1 : -1;
      }
      return total;
    };
    let found = -1;
    let best = 0;
    [active, ...profiles.map((_, i) => i).filter((i) => i !== active)].forEach((index) => {
      const score = profiles[index] ? margin(profiles[index].groups) : 0;
      if (score > best) {
        best = score;
        found = index;
      }
    });
    return found;
  }

  // lib/replay-entries.js
  var isSelectionEntry = (entry) => /^(sl|ds|hl|up)(?![a-z])/.test(entry);
  var isWaitEntry = (entry) => /^wt(?![a-z])/.test(entry);
  var isNoMove = (entry) => isSelectionEntry(entry) || isWaitEntry(entry) || /^(ud|rd)(?![a-z])/.test(entry);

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

  // src/auto-color-cells/undo-history.js
  function restoredColoring(before, after, groups) {
    const keys = groupKeys(groups);
    const givens = after.flatMap((cell, index) => cell.given === "" || cell.fogged ? [] : [{ index, digit: cell.given, was: before[index].colours, now: cell.colours }]);
    if (!givens.some(({ was, now }) => was.some((key) => keys.includes(key) && !now.includes(key)))) return [];
    const looks = /* @__PURE__ */ new Map();
    const alike = givens.every(({ digit, now }) => {
      const look = [...now].sort().join();
      if (!looks.has(digit)) looks.set(digit, look);
      return looks.get(digit) === look;
    });
    if (!alike) return [];
    return givens.flatMap(({ index, was, now }) => {
      const putOn = now.filter((key) => !was.includes(key));
      return putOn.length > 0 ? [{ index, keys: putOn }] : [];
    });
  }
  function strippedGivens(before, after, groups) {
    const keyOfDigit = keyOfDigitMap(groups);
    const wanted = after.flatMap((cell, index) => cell.given !== "" && keyOfDigit[cell.given] !== void 0 ? [{ index, key: keyOfDigit[cell.given] }] : []);
    const colored = (cells) => wanted.filter(({ index, key }) => cells[index].colours.includes(key)).length;
    return colored(before) > 0 && colored(after) === 0;
  }
  var UNKNOWN_COLORS = "unknown";
  function createColorSpans() {
    let spans = [];
    let beforeRestart = null;
    const at = (depth) => spans.findLast((span) => span.from <= depth)?.colors ?? null;
    return {
      at,
      all: () => spans,
      /** @param {ColorSpan[]} saved */
      load(saved) {
        spans = saved;
        beforeRestart = null;
      },
      /**
       * @param {number} from
       * @param {SpanColors} colors
       */
      set(from, colors) {
        spans = [...spans.filter((span) => span.from < from), { from, colors }, ...spans.filter((span) => span.from > from)];
      },
      // Names the colors of the board at `depth` alone: the steps above it, still there to redo, keep theirs.
      /**
       * @param {number} depth
       * @param {SpanColors} colors
       */
      setBelowRedo(depth, colors) {
        const above = { from: depth + 1, colors: at(depth + 1) };
        spans = [...spans.filter((span) => span.from < depth), { from: depth, colors }, above, ...spans.filter((span) => span.from > depth + 1)];
      },
      // A new move at `depth` ends the steps that could have been redone.
      /** @param {number} depth */
      forgetAbove(depth) {
        spans = spans.filter((span) => span.from <= depth);
      },
      /** @param {SpanColors} colors */
      open(colors) {
        spans = [{ from: 0, colors }];
        beforeRestart = null;
      },
      // `sameBoard` as in the mode history's `restart`.
      /**
       * @param {boolean} sameBoard
       * @param {SpanColors} colors
       */
      restart(sameBoard, colors) {
        if (!sameBoard || beforeRestart === null) beforeRestart = spans;
        spans = [{ from: 0, colors }];
      },
      restoreBeforeRestart() {
        if (beforeRestart === null) return;
        spans = beforeRestart;
        beforeRestart = null;
      }
    };
  }
  var OFF = { on: false };
  var movesProfile = ({ profiles: { from, to } }) => from.name !== to.name || from.groups !== void 0 || to.groups !== void 0;
  var withModeOff = (steps) => steps.filter(movesProfile).map((step) => ({ ...step, from: OFF, to: OFF }));
  function createModeHistory() {
    const done = [];
    let undone = [];
    let beforeRestart = null;
    return {
      /**
       * @param {number} at
       * @param {Mode} from
       * @param {Mode} to
       * @param {StepProfiles} profiles
       */
      record(at, from, to, profiles) {
        done.push({ at, from, to, profiles });
        undone = [];
      },
      // The mode and the cell profile before the earliest step an Undo down to `stackLength` took back.
      // `now` is the cell profile in force: a pick that left no undo step since the latest step taken back is the one a Redo of that step puts back.
      // A step's own profile, groups and all, stays when `now` bears its name, so a Redo of a Save still puts the saved groups back.
      /**
       * @param {number} stackLength
       * @param {CellProfile} [now]
       */
      undo(stackLength, now) {
        const first = done.findIndex((step) => step.at > stackLength);
        if (first < 0) return void 0;
        const taken = done.splice(first).reverse();
        if (now && now.name !== taken[0].profiles.to.name) taken[0].profiles = { ...taken[0].profiles, to: now };
        undone.push(...taken);
        const earliest = taken[taken.length - 1];
        return { mode: earliest.from, profile: earliest.profiles.from, pageOnly: earliest.pageOnly === true };
      },
      /** @param {number} stackLength */
      redo(stackLength) {
        const put = [];
        while (undone.length > 0 && undone[undone.length - 1].at <= stackLength) put.push(undone.pop());
        if (put.length === 0) return void 0;
        done.push(...put);
        const latest = put[put.length - 1];
        return { mode: latest.to, profile: latest.profiles.to, pageOnly: latest.pageOnly === true };
      },
      forgetRedo() {
        undone = [];
      },
      // Turning coloring off is no step (Chris, 2026-12-27): no step from before it, taken back or put back, turns coloring on, and one that only did that is dropped.
      turnOff() {
        done.splice(0, done.length, ...withModeOff(done));
        undone = withModeOff(undone);
        if (beforeRestart) beforeRestart = withModeOff(beforeRestart);
      },
      forget() {
        done.length = 0;
        undone = [];
        beforeRestart = null;
      },
      // A step this history never recorded (the load's or the opening's coloring, or one from before a reload) that an Undo took back: a Redo that brings the stack to `at` puts it back, and it and the Undo after it move this page only.
      /**
       * @param {number} at
       * @param {Mode} from
       * @param {Mode} to
       * @param {StepProfiles} profiles
       */
      tookBack(at, from, to, profiles) {
        undone.push({ at, from, to, profiles, pageOnly: true });
      },
      // A Restart empties the undo stack, but SudokuPad's next Undo on the empty stack brings back the board from before it, stack included.
      // `sameBoard`: SudokuPad kept the board from before the earlier Restart, because nothing was entered since; when something was, the board it keeps is the later one's,
      // which holds none of the steps set aside before, and they are dropped.
      /** @param {boolean} sameBoard */
      restart(sameBoard) {
        if (!sameBoard) beforeRestart = null;
        if (done.length > 0) beforeRestart = [...done];
        done.length = 0;
        undone = [];
      },
      // `length`: how many undo entries that board has. The moves undone since the Restart are on its redo stack, and only they: the Restart's own clears emptied the one from before it.
      /** @param {number} length */
      restoreBeforeRestart(length) {
        done.splice(0, done.length, ...beforeRestart ?? []);
        undone = undone.map((step) => ({ ...step, at: step.at + length }));
        beforeRestart = null;
      }
    };
  }
  function outsideGroups(entries) {
    let inside = false;
    return entries.filter((entry) => {
      const act = entry.split("/")[0];
      if (act === "gs") inside = true;
      const keep = !inside && act !== "ge";
      if (act === "ge") inside = false;
      return keep;
    });
  }

  // src/auto-color-cells/saved-colors.js
  var isSpanColors = (colors) => colors === null || colors === UNKNOWN_COLORS || Array.isArray(colors) && colors.every((key) => typeof key === "string");
  var readSavedColors = (data) => isPlainObject(data) && Number.isInteger(data.depth) && Array.isArray(data.spans) && data.spans.every((span) => isPlainObject(span) && Number.isInteger(span.from) && isSpanColors(span.colors)) ? { depth: data.depth, spans: data.spans } : void 0;
  var COLORS_KIND = { prefix: "ColorByDigit_hidden_", indexKey: "ColorByDigit_hiddenIndex", read: readSavedColors };
  function savedColors(store, app) {
    const currentKey = () => puzzleKey(app.puzzle.puzzleId, window.location.href);
    let opened = null;
    const isOpen = () => opened !== null && opened === currentKey();
    return {
      open() {
        opened = currentKey();
      },
      /** @returns {SavedColors | undefined} */
      read: () => loadIndexed(store, COLORS_KIND, currentKey()),
      /** @param {SavedColors} colors */
      write(colors) {
        if (isOpen()) saveIndexed(store, COLORS_KIND, currentKey(), colors);
      },
      forget() {
        if (isOpen()) forgetIndexed(store, COLORS_KIND, currentKey());
      }
    };
  }

  // src/auto-color-cells/hidden-colors.js
  function createHiddenColors(session, app, { heldSteps, runPlan }) {
    const { loadState, restoredAt } = session;
    const spans = createColorSpans();
    const record = savedColors(session.savedData, app);
    const hidden = /* @__PURE__ */ new Map();
    const toRender = /* @__PURE__ */ new Set();
    const setColors = (cell, colors) => {
      cell.colours.splice(0, Infinity, ...colors);
    };
    const stackDepth = () => app.puzzle.undoStack.filter((entry) => !isPause(String(entry))).length + heldSteps();
    const boardDepth = () => stackDepth() - (app.puzzle.undoSelection || 0);
    const keysToHide = (plans) => {
      const colors = spans.at(boardDepth());
      if (colors === null) return () => [];
      if (colors !== UNKNOWN_COLORS) return (index) => [...colors, ...restoredAt(index)];
      const { profiles, active } = loadState();
      const found = profileOfBoard(profiles, active, plans);
      if (found < 0) return restoredAt;
      const keys = groupKeys(profiles[found].groups);
      const entered = new Set(enteredIndices(plans));
      return (index) => entered.has(index) ? [...keys, ...restoredAt(index)] : [];
    };
    const putBack = () => {
      hidden.forEach((colors, cell) => {
        setColors(cell, colors);
        toRender.add(cell);
      });
      hidden.clear();
    };
    const nameBoard = (colors) => (app.puzzle.redoStack.length > 0 ? spans.setBelowRedo : spans.set)(boardDepth(), colors);
    const activeKeys = () => groupKeys(session.loadGroups());
    const forget = () => {
      hidden.clear();
      toRender.clear();
    };
    const refresh = () => {
      putBack();
      if (!session.chosenMode.on) {
        const cells = allCells(app);
        const toHide = keysToHide(cells.map(toPlanCell));
        cells.forEach((cell, index) => {
          if (cell.colours.length === 0) return;
          const keys = toHide(index);
          const shown = cell.colours.filter((key) => !keys.includes(key));
          if (shown.length === cell.colours.length) return;
          hidden.set(cell, [...cell.colours]);
          setColors(cell, shown);
          toRender.add(cell);
        });
      }
      toRender.forEach((cell) => cell.renderContent());
      toRender.clear();
    };
    return {
      // A puzzle opened: whose colors its saved board and its undo steps hold is not known, but on a puzzle not played yet, and on one last saved with coloring off here.
      /** @param {{ unplayed: boolean }} puzzle */
      openPuzzle({ unplayed }) {
        record.open();
        const saved = session.chosenMode.on ? null : record.read();
        if (unplayed) spans.open(null);
        else if (saved?.depth === stackDepth()) spans.load(saved.spans);
        else spans.open(UNKNOWN_COLORS);
        if (session.chosenMode.on) record.forget();
      },
      // The whole undo stack is the opening coloring's.
      openColored: () => spans.open(activeKeys()),
      // Whose color is whose, saved beside SudokuPad's own save of the progress: kept only while coloring is off, when the saved board still holds the hidden colors.
      save: () => session.chosenMode.on ? record.forget() : record.write({ depth: stackDepth(), spans: spans.all() }),
      // Runs a step that colors the board, and notes from which length of the undo stack its colors are on it.
      /** @param {() => void} step */
      noting(step) {
        const before = stackDepth();
        step();
        if (stackDepth() > before) spans.set(before + 1, activeKeys());
        else nameBoard(activeKeys());
      },
      // Coloring is off from here. `unplayed`: nothing on the undo stack holds a coloring any more.
      /** @param {{ unplayed: boolean }} puzzle */
      turnOff({ unplayed }) {
        nameBoard(activeKeys());
        refresh();
        if (unplayed) {
          forget();
          spans.open(null);
          return;
        }
        record.write({ depth: stackDepth(), spans: spans.all() });
      },
      boardHoldsColors: () => spans.at(boardDepth()) !== null,
      // Runs a move that takes the hidden colors off, so from its undo step on the stack holds none.
      /**
       * @template T
       * @param {() => T} move
       */
      withoutColorsFrom(move) {
        const before = stackDepth();
        const result = move();
        if (stackDepth() > before) spans.set(before + 1, null);
        return result;
      },
      // Runs an action, which can empty SudokuPad's redo stack: the steps that could have been redone go with it.
      /**
       * @template T
       * @param {() => T} action
       */
      forgettingRedo(action) {
        const hadRedo = app.puzzle.redoStack.length > 0;
        const depth = hadRedo ? boardDepth() : 0;
        const result = action();
        if (hadRedo && app.puzzle.redoStack.length === 0) {
          session.modeHistory.forgetRedo();
          spans.forgetAbove(depth);
        }
        return result;
      },
      /** @param {boolean} sameBoard */
      restart: (sameBoard) => spans.restart(sameBoard, session.mode.on ? activeKeys() : null),
      // The board from before a Restart is in place, with the moves undone since the Restart behind its stack to redo.
      loadedBeforeRestart() {
        spans.restoreBeforeRestart();
        spans.set(stackDepth() + 1, UNKNOWN_COLORS);
        refresh();
      },
      any: () => hidden.size > 0,
      putBack,
      forget,
      refresh,
      /**
       * @template T
       * @param {() => T} fn
       */
      withStackColors(fn) {
        const shown = [...hidden.keys()].map((cell) => ({ cell, colors: [...cell.colours] }));
        hidden.forEach((colors, cell) => setColors(cell, colors));
        try {
          return fn();
        } finally {
          shown.forEach(({ cell, colors }) => setColors(cell, colors));
        }
      },
      // Called inside an undo group.
      takeOff() {
        if (hidden.size === 0) return;
        const cellsOf = /* @__PURE__ */ new Map();
        allCells(app).forEach((cell, index) => {
          hidden.get(cell)?.filter((key) => !cell.colours.includes(key)).forEach((key) => cellsOf.set(key, (cellsOf.get(key) ?? /* @__PURE__ */ new Set()).add(index)));
        });
        putBack();
        runPlan((plans) => [...cellsOf].map(([key, indices]) => ({ action: "remove", key, indices: [...indices].filter((i) => plans[i].colours.includes(key)) })).filter(({ indices }) => indices.length > 0));
      }
    };
  }

  // src/auto-color-cells/profiles.js
  var LEGACY_GROUPS_KEY = "ColorByDigit_groups";
  var PROFILES_KEY = "ColorByDigit_profiles";
  var MAX_PROFILES = 20;
  var MAX_NAME_LENGTH = 24;
  var CUSTOM_NAME = "Custom";
  var ADDED_PRELOADS = [
    { key: "ColorByDigit_addedPreloads", names: ["Entropic", "Modular"] },
    { key: "ColorByDigit_addedEachDigit", names: ["Each digit"] }
  ];
  var PRELOADS = {
    "Low/5/High": [
      { key: "6", digits: ["0", "1", "2", "3", "4"] },
      { key: "5", digits: ["5"] },
      { key: "q", digits: ["6", "7", "8", "9"] }
    ],
    "Odd/Even": [
      { key: "1", digits: ["1", "3", "5", "7", "9"] },
      { key: "2", digits: ["0", "2", "4", "6", "8"] }
    ],
    Entropic: [
      { key: "7", digits: ["0", "1", "2", "3"] },
      { key: "4", digits: ["4", "5", "6"] },
      { key: "9", digits: ["7", "8", "9"] }
    ],
    Modular: [
      { key: "6", digits: ["1", "4", "7"] },
      { key: "5", digits: ["2", "5", "8"] },
      { key: "8", digits: ["0", "3", "6", "9"] }
    ],
    // Nine distinct colors, none black or gray: 5 to 9 on their own keys of SudokuPad's first palette page, and 1 to 4 (whose
    // first-page keys are gray, black and a green near 8's yellow) on purple, pink and brown from page 2 and green from page 3.
    "Each digit": [["1", "j"], ["2", "e"], ["3", "h"], ["4", "m"], ["5", "5"], ["6", "6"], ["7", "7"], ["8", "8"], ["9", "9"]].map(([d, key]) => ({ key, digits: [d] }))
  };
  var cleanName = (name) => String(name).trim().slice(0, MAX_NAME_LENGTH);
  function normalizeProfile(data) {
    if (!data || typeof data.name !== "string" || data.name.trim() === "") return null;
    const groups = normalizeGroups(data.groups);
    return groups && { name: cleanName(data.name), groups };
  }
  function savedProfiles(data) {
    if (!data || !Array.isArray(data.profiles) || data.profiles.length === 0 || data.profiles.length > MAX_PROFILES) return void 0;
    const profiles = data.profiles.map(normalizeProfile);
    if (profiles.includes(null)) return void 0;
    const isIndex = (index) => Number.isInteger(index) && index >= 0 && index < profiles.length;
    return makeState(profiles, isIndex(data.active) ? data.active : 0);
  }
  var cloneProfile = (profile) => ({ name: profile.name, groups: cloneGroups(profile.groups) });
  var makeState = (profiles, active) => ({ profiles, active });
  var LEGACY_LOW_5_HIGH = [
    { key: "1", digits: ["0", "1", "2", "3", "4"] },
    { key: "5", digits: ["5"] },
    { key: "9", digits: ["6", "7", "8", "9"] }
  ];
  function editState(state, changes) {
    const next = { active: state.active, ...changes };
    return makeState(next.profiles ?? state.profiles.map(cloneProfile), next.active);
  }
  var preloadProfiles = () => Object.keys(PRELOADS).map((name) => ({ name, groups: cloneGroups(PRELOADS[name]) }));
  var preloadedState = () => makeState(preloadProfiles(), 0);
  var stateFromStored = (store) => loadEnveloped(store, { key: PROFILES_KEY, read: savedProfiles }).value ?? stateFromLegacy(store.getData(LEGACY_GROUPS_KEY));
  function stateFromLegacy(legacyGroups) {
    const preloads = preloadProfiles();
    const legacy = normalizeGroups(legacyGroups);
    if (!legacy) return preloadedState();
    const equal = sameGroups(LEGACY_LOW_5_HIGH, legacy) ? 0 : preloads.findIndex((profile) => sameGroups(profile.groups, legacy));
    if (equal >= 0) return { profiles: preloads, active: equal };
    return { profiles: [{ name: CUSTOM_NAME, groups: legacy }, ...preloads], active: 0 };
  }
  function withAddedPreloads(state, names) {
    const profiles = state.profiles.map(cloneProfile);
    for (const name of names) {
      const groups = PRELOADS[name];
      if (profiles.length < MAX_PROFILES && !profiles.some((p) => sameGroups(p.groups, groups))) profiles.push({ name, groups: cloneGroups(groups) });
    }
    return editState(state, { profiles });
  }
  var activeGroups = (state) => state.profiles[state.active].groups;
  var NEW_PROFILE_SUFFIX = " copy";
  function copyProfile(state, index) {
    const source = state.profiles[index];
    if (!source || state.profiles.length >= MAX_PROFILES) return state;
    const copy = { name: cleanName(source.name + NEW_PROFILE_SUFFIX), groups: cloneGroups(source.groups) };
    return editState(state, { profiles: [...state.profiles.map(cloneProfile), copy] });
  }
  function renameProfile(state, index, name) {
    const trimmed = cleanName(name);
    if (!state.profiles[index] || trimmed === "") return state;
    return editState(state, { profiles: state.profiles.map((p, i) => i === index ? { name: trimmed, groups: cloneGroups(p.groups) } : cloneProfile(p)) });
  }
  var indexAfterDelete = (index, deleted, count) => deleted < index ? index - 1 : Math.min(index, count - 2);
  function indexAfterMove(index, from, to) {
    if (index === from) return to;
    if (from < index && index <= to) return index - 1;
    if (to <= index && index < from) return index + 1;
    return index;
  }
  function deleteProfile(state, index) {
    if (state.profiles.length <= 1 || !state.profiles[index]) return state;
    const profiles = state.profiles.filter((_, i) => i !== index).map(cloneProfile);
    return editState(state, { profiles, active: indexAfterDelete(state.active, index, state.profiles.length) });
  }
  function movedItem(list, from, to) {
    const order = [...list];
    order.splice(to, 0, ...order.splice(from, 1));
    return order;
  }
  function moveProfile(state, from, to) {
    if (from === to) return state;
    const order = movedItem(state.profiles.map((_, i) => i), from, to);
    return editState(state, { profiles: order.map((i) => cloneProfile(state.profiles[i])), active: order.indexOf(state.active) });
  }
  function setActive(state, index) {
    return state.profiles[index] ? editState(state, { active: index }) : state;
  }
  function setProfileGroups(state, index, groups) {
    return editState(state, { profiles: state.profiles.map((p, i) => i === index ? { name: p.name, groups: cloneGroups(groups) } : cloneProfile(p)) });
  }
  var cellProfile = (state, withGroups) => ({ name: state.profiles[state.active].name, ...withGroups && { groups: activeGroups(state) } });
  function withCellProfile(state, { name, groups }) {
    const named = state.profiles.map((p, i) => i).filter((i) => state.profiles[i].name === name);
    if (named.length === 0) return state;
    const index = (groups && named.find((i) => sameGroups(state.profiles[i].groups, groups))) ?? named[0];
    const active = setActive(state, index);
    return groups ? setProfileGroups(active, index, groups) : active;
  }

  // src/auto-color-cells/cell-coloring.js
  var checksHeld = /* @__PURE__ */ new WeakSet();
  var savesHeld = /* @__PURE__ */ new WeakSet();
  var SELECTIONS = ["select", "deselect", "highlight"];
  function inOneUndoStep(app, fn) {
    app.act({ type: "groupstart" });
    checksHeld.add(app);
    try {
      return fn();
    } finally {
      checksHeld.delete(app);
      app.act({ type: "groupend" });
    }
  }
  function runColorOps(app, cells, ops) {
    const savedSelection = [...app.puzzle.selectedCells];
    try {
      colorSteps(cells, ops).forEach(({ type, arg, indices }) => {
        app.deselect();
        app.select(indices.map((i) => cells[i]));
        app.act({ type, arg });
      });
    } finally {
      app.deselect();
      if (savedSelection.length > 0) app.select(savedSelection);
    }
  }
  function recolor(session, app, makeOps) {
    const { coloring } = session;
    return coloring.run(() => {
      const first = allCells(app);
      const ops = makeOps(first.map(toPlanCell));
      if (ops.length === 0) return false;
      const run = () => {
        runColorOps(app, first, ops);
        const second = allCells(app);
        runColorOps(app, second, makeOps(second.map(toPlanCell)));
      };
      if (app.puzzle.inGroup) run();
      else inOneUndoStep(app, run);
      return true;
    }, () => false);
  }
  var colorEnteredCells = (session, app) => recolor(session, app, (plans) => planCellColors(plans, session.loadGroups(), enteredIndices(plans)));
  function colorOpenedBoard(session, app) {
    const { loadState, restoredAt } = session;
    let boardKeys;
    return recolor(session, app, (plans) => {
      const state = loadState();
      const found = profileOfBoard(state.profiles, state.active, plans);
      boardKeys ??= found < 0 ? [] : groupKeys(state.profiles[found].groups);
      const groups = activeGroups(state);
      return planCellColors(plans, groups, enteredIndices(plans), [.../* @__PURE__ */ new Set([...groupKeys(groups), ...boardKeys])], restoredAt);
    });
  }
  function whenProgressLoaded(session, app, fn) {
    const { loading } = session;
    if (loading.run(() => allCells(app).length > 0, () => true)) return fn();
    loading.run(() => {
      const handler = loading.bind(() => {
        app.puzzle.removeEventListener("progressloaded", handler);
        fn();
      });
      app.puzzle.addEventListener("progressloaded", handler);
    }, fn);
  }
  var hiddenColors = /* @__PURE__ */ new WeakMap();
  var hiddenIn = (app) => (
    /** @type {NonNullable<ReturnType<typeof hiddenColors.get>>} */
    hiddenColors.get(app)
  );
  function recordingModeStep(session, app, from, to, step, profiles) {
    const { coloring, loadState, modeHistory } = session;
    const inForce = cellProfile(loadState());
    profiles ??= { from: inForce, to: inForce };
    coloring.run(() => {
      const before = app.puzzle.undoStack.length;
      step();
      const after = app.puzzle.undoStack.length;
      if (after > before) modeHistory.record(after, from, to, profiles);
    });
  }
  function recolorProfileChange(session, app, oldGroups, groups, profiles) {
    const { mode, restoredAt } = session;
    if (!mode.on || sameGroups(oldGroups, groups)) return;
    recordingModeStep(session, app, mode, mode, () => hiddenIn(app).noting(() => {
      recolor(session, app, (plans) => planSwitch(plans, oldGroups, groups, restoredAt));
    }), profiles);
  }
  function setMode(session, app, next) {
    const { showMode, coloring } = session;
    const was = session.mode;
    showMode(next);
    if (next.on === was.on) return;
    if (!next.on) {
      coloring.run(() => turnOff(session, app));
      return;
    }
    recordingModeStep(session, app, was, next, () => hiddenIn(app).noting(() => {
      const hidden = hiddenIn(app);
      if (!hidden.any()) return colorEnteredCells(session, app);
      inOneUndoStep(app, () => {
        hidden.takeOff();
        colorEnteredCells(session, app);
      });
    }));
  }
  function turnOff(session, app) {
    const hidden = hiddenIn(app);
    const unplayed = hidden.dropOpening();
    session.modeHistory.turnOff();
    hidden.turnOff({ unplayed });
  }
  function followUndo(session, app, type) {
    const { modeHistory, loadState, saveState, showMode, showModeOnPage, holdProfile } = session;
    const stackLength = app.puzzle.undoStack.length;
    const inForce = cellProfile(loadState());
    const target = type === "undo" ? modeHistory.undo(stackLength, inForce) : modeHistory.redo(stackLength);
    if (target === void 0) return false;
    if (target.profile && (target.profile.groups || target.profile.name !== inForce.name)) {
      const state = withCellProfile(loadState(), target.profile);
      if (target.pageOnly) holdProfile(state.active);
      else saveState(state);
    }
    if (target.pageOnly) showModeOnPage(target.mode);
    else showMode(target.mode);
    return true;
  }
  function followBoardProfile(session, app, before) {
    const { loadState, holdProfile, showModeOnPage, mode } = session;
    const state = loadState();
    const after = allCells(app).map(toPlanCell);
    const found = profileOfBoard(state.profiles, state.active, after);
    if (found < 0 && before && mode.on && strippedGivens(before, after, activeGroups(state))) showModeOnPage({ on: false });
    if (found >= 0 && (found !== state.active || !mode.on)) {
      holdProfile(found);
      showModeOnPage({ on: true });
    }
    return found >= 0;
  }
  function followOpenedBoard(session, app) {
    if (followBoardProfile(session, app, null)) return;
    const plans = allCells(app).map(toPlanCell);
    if (planCellColors(plans, session.loadGroups(), enteredIndices(plans)).length > 0) session.showModeOnPage({ on: false });
  }
  function colorAfterRestart(session, app) {
    const { mode } = session;
    if (mode.on) recordingModeStep(session, app, { on: false }, mode, () => {
      colorEnteredCells(session, app);
    });
  }
  function followStrippedGivens(session, app, before) {
    const { loadGroups, loadState, restoredOn, restoredAt, modeHistory, showModeOnPage } = session;
    const { mode } = session;
    const after = allCells(app).map(toPlanCell);
    const groups = loadGroups();
    const restored = restoredColoring(before, after, groups);
    restored.forEach(({ index, keys }) => restoredOn.set(index, /* @__PURE__ */ new Set([...restoredAt(index), ...keys])));
    if (restored.length > 0 || !mode.on || !strippedGivens(before, after, groups)) return;
    const inForce = cellProfile(loadState());
    modeHistory.tookBack(app.puzzle.undoStack.length + 1, { on: false }, mode, { from: inForce, to: inForce });
    showModeOnPage({ on: false });
  }
  function createOpening(session, app) {
    const { opening } = session;
    let held = null;
    const putBack = () => {
      if (!held) return;
      const { puzzle } = app;
      const { undo, replay } = held;
      held = null;
      puzzle.replayStack.splice(0, Infinity, ...replayFromOpening(replay, puzzle.replayStack, puzzle.undoStack));
      puzzle.undoStack.unshift(...undo);
      puzzle.stateStack.length = 0;
    };
    opening.run(() => {
      const { puzzle } = app;
      opening.wrap(puzzle, "logReplayAct", function(stock, act, elapsed) {
        if (!isNoMove(String(act))) putBack();
        return stock(act, elapsed);
      });
      opening.wrap(puzzle, "replayPlay", function(stock, ...args) {
        putBack();
        return stock(...args);
      });
      puzzle.on("loaded", opening.bind(() => {
        if (!held) return;
        held = null;
        puzzle.stateStack.length = 0;
      }));
    });
    const drop = () => {
      if (!held) return false;
      const { undo, replay } = held;
      held = null;
      app.puzzle.undoStack.unshift(...outsideGroups(undo.map(String)));
      app.puzzle.replayStack.unshift(...outsideGroups(replay));
      app.puzzle.stateStack.length = 0;
      return true;
    };
    const colorOpening = (hidden) => {
      hidden.putBack();
      session.openPuzzle();
      hidden.openPuzzle({ unplayed: app.puzzle.replayStack.every(isNoMove) });
      if (!session.mode.on) return hidden.refresh();
      if (!app.puzzle.redoStack.map(String).every(isNoMove)) return followOpenedBoard(session, app);
      const unplayed = opening.run(() => app.puzzle.replayStack.every(isNoMove) && app.puzzle.redoStack.map(String).every(isSelectionEntry), () => false);
      savesHeld.add(app);
      try {
        hidden.noting(() => {
          colorOpenedBoard(session, app);
        });
      } finally {
        savesHeld.delete(app);
      }
      if (!unplayed) return;
      hidden.openColored();
      opening.run(() => {
        const { puzzle } = app;
        held = { undo: [...held?.undo ?? [], ...puzzle.undoStack.splice(0)], replay: [...held?.replay ?? [], ...puzzle.replayStack.splice(0)] };
        puzzle.stateStack.splice(0, Infinity, puzzle.createState());
      });
    };
    return { colorOpening, drop, heldSteps: () => held?.undo.length ?? 0 };
  }
  function colorLoadedBoard(session, app) {
    const { coloring } = session;
    const { mode } = session;
    if (!mode.on) return;
    coloring.run(() => {
      const { undoStack, replayStack } = app.puzzle;
      const undoEnd = undoStack.pop();
      const replayEnd = replayStack.pop();
      app.puzzle.inGroup = true;
      try {
        colorEnteredCells(session, app);
      } finally {
        app.puzzle.inGroup = false;
        undoStack.push(undoEnd);
        if (replayEnd !== void 0) replayStack.push(replayEnd);
      }
    });
  }
  function mayChange(action, cell) {
    if (action.type === "value") return cell.propVisible("normal");
    if (action.type === "candidates") return cell.propVisible("centre");
    const plan = toPlanCell(cell);
    return plan.value !== "" || plan.centre.length > 0;
  }
  function installCellColoring(session, app) {
    const opening = createOpening(session, app);
    const hidden = createHiddenColors(session, app, { heldSteps: opening.heldSteps, runPlan: (makeOps) => recolor(session, app, makeOps) });
    const colorOpening = () => opening.colorOpening(hidden);
    const { coloring, modeHistory, loadGroups } = session;
    coloring.run(() => {
      hiddenColors.set(app, { ...hidden, dropOpening: opening.drop });
      const restartUndo = trackRestartUndo(app, coloring.bind);
      coloring.wrap(app, "check", (stock, opts) => checksHeld.has(app) && opts?.checkConflicts && !app.puzzle.isCompleted() ? void 0 : stock(opts));
      let restartColoring = { start: 0, length: 0 };
      let loadedReplay = null;
      coloring.wrap(app.puzzle, "saveProgress", function(stock, force) {
        if (savesHeld.has(app)) return void 0;
        if (force && loadedReplay !== null) {
          this.replayStack.splice(loadedReplay + restartColoring.start, restartColoring.length);
          loadedReplay = null;
        }
        return stock(force);
      });
      coloring.wrap(app.puzzle, "logUndoAct", (stock, act) => hidden.withStackColors(() => stock(act)));
      let restartBoardDue = false;
      app.puzzle.on("loaded", coloring.bind(() => {
        restartBoardDue = false;
      }));
      app.puzzle.on("reset", coloring.bind(hidden.forget));
      app.puzzle.on("progresssaved", coloring.bind(hidden.save));
      app.puzzle.on("progressloaded", coloring.bind(() => {
        if (!restartBoardDue) return colorOpening();
        restartBoardDue = false;
        colorLoadedBoard(session, app);
        modeHistory.restoreBeforeRestart(app.puzzle.undoStack.length);
        loadedReplay = app.puzzle.replayStack.length;
        setTimeout(() => {
          loadedReplay = null;
        });
        hidden.loadedBeforeRestart();
      }));
      const coloredEntry = (stock, action) => {
        if (!isEntryAction(action)) return stock(action);
        const touched = [...app.puzzle.selectedCells];
        if (!touched.some((cell) => mayChange(action, cell))) return stock(action);
        const all = allCells(app);
        const indices = touched.map((cell) => all.indexOf(cell));
        const before = touched.map((cell) => entrySignature(toPlanCell(cell)));
        const foggedBefore = all.map(isFogged);
        const enter = () => {
          const result = stock(action);
          const entryChanged = changedIndices(before, touched.map((cell) => entrySignature(toPlanCell(cell)))).map((i) => indices[i]);
          const fogChanged = changedIndices(foggedBefore, allCells(app).map(isFogged));
          const changed = [.../* @__PURE__ */ new Set([...entryChanged, ...fogChanged])];
          recolor(session, app, (plans) => planCellColors(plans, loadGroups(), changed));
          return result;
        };
        return app.puzzle.inGroup ? enter() : inOneUndoStep(app, enter);
      };
      const moveWhileOff = (stock, action) => {
        const { puzzle } = app;
        const changesNothing = !action || SELECTIONS.includes(action.type) || action.type === "clear" && puzzle.findHighestCellProp(puzzle.selectedCells, action.arg) === void 0;
        if (changesNothing || !hidden.boardHoldsColors()) return stock(action);
        const startsGroup = action.type === "groupstart";
        if (hidden.any() && !startsGroup && !puzzle.inGroup) return inOneUndoStep(app, () => stock(action));
        return hidden.withoutColorsFrom(() => {
          if (!startsGroup) hidden.takeOff();
          const result = stock(action);
          if (startsGroup) hidden.takeOff();
          return result;
        });
      };
      coloring.wrap(app, "act", function(stock, action) {
        if (action?.type === "undo" || action?.type === "redo") {
          const loadsBeforeRestart = action.type === "undo" && restartUndo.loadsBoard();
          if (loadsBeforeRestart) {
            restartBoardDue = true;
            coloring.run(() => {
              app.puzzle.undoStack.length = 0;
            });
          }
          const wasOn = session.chosenMode.on;
          hidden.putBack();
          const before = wasOn && !loadsBeforeRestart ? allCells(app).map(toPlanCell).map((cell) => ({ ...cell, colours: [...cell.colours] })) : null;
          const undone = stock(action);
          if (loadsBeforeRestart) return undone;
          const known = followUndo(session, app, action.type);
          if (before && action.type === "undo") followStrippedGivens(session, app, before);
          if (!known && wasOn) followBoardProfile(session, app, action.type === "redo" ? before : null);
          hidden.refresh();
          return undone;
        }
        return (session.mode.on ? coloredEntry : moveWhileOff)((moved) => hidden.forgettingRedo(() => stock(moved)), action);
      });
      app.on("restarted", coloring.bind(() => {
        const sameBoard = restartUndo.sameBoard();
        const start = app.puzzle.replayStack.length;
        modeHistory.restart(sameBoard);
        hidden.restart(sameBoard);
        colorAfterRestart(session, app);
        restartColoring = { start, length: app.puzzle.replayStack.length - start };
      }));
      if (allCells(app).length > 0) colorOpening();
    });
  }

  // lib/color-math.js
  var clamp255 = (x) => Math.max(0, Math.min(255, x));
  var COLOR_FUNCTION = /^(rgb|hsl)a?\(([^)]*)\)$/;
  var HEX_DIGITS = /^#([0-9a-f]{3}|[0-9a-f]{6})$/;
  var HEX_ALPHA = /^#[0-9a-f]{3}([0-9a-f])$|^#[0-9a-f]{6}([0-9a-f]{2})$/;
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

  // lib/oklab.js
  var GAMUT_EDGE = 1e-6;
  var toLinear = (c) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  var fromLinear = (x) => 255 * (x <= 31308e-7 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  function toOklab([r, g, b]) {
    const [lr, lg, lb] = [r, g, b].map(toLinear);
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ];
  }
  function fromOklabLinear([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    ];
  }
  var inGamut = (linear) => linear.every((x) => x >= -GAMUT_EDGE && x <= 1 + GAMUT_EDGE);
  function atLightness([, a, b], target) {
    let low = 1;
    if (!inGamut(fromOklabLinear([target, a, b]))) {
      low = 0;
      let high = 1;
      for (let i = 0; i < 30; i++) {
        const mid = (low + high) / 2;
        if (inGamut(fromOklabLinear([target, a * mid, b * mid]))) low = mid;
        else high = mid;
      }
    }
    const out = fromOklabLinear([target, a * low, b * low]);
    return toHex(out.map((x) => fromLinear(Math.max(0, Math.min(1, x)))));
  }
  var SHADE_STEPS = 30;
  function shadeToContrast(rgb, ground, minContrast, preferDarker) {
    const reads = (hex) => contrastRatio(parseColor(hex), ground) >= minContrast;
    if (contrastRatio(rgb, ground) >= minContrast) return toHex(rgb);
    const lab = toOklab(rgb);
    const lighterFirst = !preferDarker && contrastRatio([255, 255, 255], ground) >= contrastRatio([0, 0, 0], ground);
    for (const end of lighterFirst ? [1, 0] : [0, 1]) {
      const shade = (share) => atLightness(lab, lab[0] + (end - lab[0]) * share);
      if (!reads(shade(1))) continue;
      let [short, enough] = [0, 1];
      for (let i = 0; i < SHADE_STEPS; i++) {
        const middle = (short + enough) / 2;
        if (reads(shade(middle))) enough = middle;
        else short = middle;
      }
      return shade(enough);
    }
    throw new RangeError(`oklab: no shade of ${toHex(rgb)} reads on rgb(${ground.join(", ")})`);
  }

  // src/auto-color-cells/identity.js
  var SCRIPT_ID = "color-by-digit";
  var SCRIPT_NAME = "Auto Color Cells";

  // lib/settings-table.js
  var savedBoolean = (data) => typeof data === "boolean" ? data : void 0;
  function sameValue(a, b) {
    return a === b || isPlainObject(a) && isPlainObject(b) && Object.keys(a).every((name) => a[name] === b[name]);
  }
  var tableKeys = (rows) => rows.map((row) => row.key);
  var readRow = (row, store) => (row.envelope ? row.envelope.load(store, row).value : row.read(store.getData(row.key))) ?? row.fallback;
  var readByField = (rows, store, by) => Object.fromEntries(rows.map((row) => [row[by], readRow(row, store)]));
  var copiedTable = (rows, store) => readByField(rows, store, "key");
  var pasteReaders = (rows) => Object.fromEntries(rows.map(({ key, read }) => [key, read]));
  function saveRow(store, row, value) {
    if (sameValue(value, row.fallback)) store.removeData(row.key);
    else if (row.envelope) row.envelope.save(store, row.key, value);
    else store.setData(row.key, value);
  }
  var saveTable = (store, rows, values) => rows.forEach((row) => saveRow(store, row, values[row.name]));

  // src/auto-color-cells/saved-settings.js
  var MODE_KEY = "ColorByDigit_ticks";
  var MODE_WORD_KEY = "ColorByDigit_mode";
  var AUTO_KEY = "ColorByDigit_auto";
  var DEFAULT_MODE = { on: false };
  var MODE_FROM_WORD = { cell: { on: true }, both: { on: true }, digit: { on: false }, off: { on: false } };
  var MODE_NAMES = { on: "On", off: "Off" };
  var modeWord = (current) => current.on ? "on" : "off";
  var pressedMode = (current) => ({ on: !current.on });
  var isOldTicks = (data) => [data.on, data.cell, data.digit].every((b) => typeof b === "boolean") && (data.cell || data.digit);
  var savedMode = (data) => {
    if (!isPlainObject(data) || typeof data.on !== "boolean") return void 0;
    if (!Object.hasOwn(data, "cell") && !Object.hasOwn(data, "digit")) return { on: data.on };
    return isOldTicks(data) ? { on: data.on && data.cell } : void 0;
  };
  var isOnOffMode = (data) => isPlainObject(data) && typeof data.on === "boolean" && Object.keys(data).length === 1;
  var modeFromAuto = (auto) => typeof auto === "boolean" ? auto ? "cell" : "off" : void 0;
  function startingMode(saved, savedWord, savedAuto, { hasProfilesOrGroups = false } = {}) {
    const found = savedMode(saved);
    if (found) return found;
    const word = (typeof savedWord === "string" && Object.hasOwn(MODE_FROM_WORD, savedWord) ? savedWord : modeFromAuto(savedAuto)) ?? (hasProfilesOrGroups ? "cell" : void 0);
    return { ...word === void 0 ? DEFAULT_MODE : MODE_FROM_WORD[word] };
  }
  function unreadableSlots(store, key) {
    const slots = [];
    while (store.getData(slotName(key, slots.length + 1)) !== null) slots.push(slotName(key, slots.length + 1));
    return slots;
  }
  var MODE_ROW = { name: "mode", key: MODE_KEY, fallback: DEFAULT_MODE, read: savedMode };
  var PRELOAD_ROWS = ADDED_PRELOADS.map(({ key }) => ({ name: key, key, fallback: false, read: savedBoolean }));
  var SETTING_ROWS = [MODE_ROW, ...PRELOAD_ROWS];
  var READERS = { [PROFILES_KEY]: savedProfiles, ...pasteReaders(PRELOAD_ROWS) };
  function savesOldMode(store) {
    const saved = store.getData(MODE_KEY);
    if (savedMode(saved) !== void 0) return !isOnOffMode(saved);
    return store.getData(MODE_WORD_KEY) != null || store.getData(AUTO_KEY) != null;
  }
  var hasSavedProfilesOrGroups = (store) => store.getData(PROFILES_KEY) != null || store.getData(LEGACY_GROUPS_KEY) != null;
  var storedMode = (store) => startingMode(store.getData(MODE_KEY), store.getData(MODE_WORD_KEY), store.getData(AUTO_KEY), { hasProfilesOrGroups: hasSavedProfilesOrGroups(store) });
  var withLegacyMode = (store) => (
    /** @type {Store} */
    { getData: (key) => key === MODE_KEY ? storedMode(store) : store.getData(key) }
  );
  var copiedSettings = (store) => {
    const copied = copiedTable(SETTING_ROWS, withLegacyMode(store));
    for (const { key } of PRELOAD_ROWS) if (copied[key] !== true) delete copied[key];
    return JSON.stringify({ [PROFILES_KEY]: stateFromStored(store), ...copied });
  };

  // src/auto-color-cells/chips.js
  var overWhite = (rgb, opacity) => rgb.map((c) => opacity * c + (1 - opacity) * 255);
  var UNREADABLE_FILL = "#ccc";
  var CELL_COLOR_OPACITY = 0.6;
  var ICON_CELL = 38;
  function iconRun(word, chips, colorOf) {
    return renderChips(chips, colorOf, { size: ICON_CELL, style: word, x: 50 - (chips.length || CHIP_MAX_GROUPS) * ICON_CELL / 2, y: 50 - ICON_CELL / 2 });
  }
  var iconHtml = (word, chips, colorOf) => `<div class="icon" data-on="${word !== "off"}" style="position:relative"><svg viewBox="0 0 100 100" overflow="visible" xmlns="http://www.w3.org/2000/svg">` + iconRun(word, chips, colorOf) + "</svg>" + buttonSwitchHtml(word !== "off") + arrowBoxHtml("Auto Color Cells profiles", "Profiles") + "</div>";
  var buttonLabel = (word) => `${SCRIPT_NAME}: ${MODE_NAMES[word]}`;
  var ENTERED_DIGIT_BLUE = "rgb(29, 106, 229)";
  var DIM_LINE = "#aaa";
  var CHIP_LOOKS = {
    on: { tints: true, ink: ENTERED_DIGIT_BLUE, line: "#000" },
    off: { tints: false, ink: "#888", line: DIM_LINE }
  };
  var RUN_CELL = 10;
  var CHIP_INK_CONTRAST = 3;
  function chipInk(ink, fill, opacity) {
    const under = parseColor(fill);
    const rgb = parseColor(ink);
    if (!under || !rgb) return ink;
    const shown = overWhite(under, opacity);
    if (contrastRatio(shown, rgb) >= CHIP_INK_CONTRAST) return ink;
    return shadeToContrast(rgb, shown, CHIP_INK_CONTRAST, true);
  }
  var STROKE = 'stroke-width="1" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"';
  function chipRun(count, size, x, y, inner, outline) {
    const width = count * RUN_CELL;
    const place = x === void 0 ? "" : ` x="${x}" y="${y}"`;
    return `<svg data-role="chips" width="${count * size}" height="${size}"${place} viewBox="0 0 ${width} ${RUN_CELL}" overflow="visible" aria-hidden="true">${inner}<rect x="0" y="0" width="${width}" height="${RUN_CELL}" fill="none" ${outline} ${STROKE}/></svg>`;
  }
  var verticalLine = (i, attrs) => `<line x1="${i * RUN_CELL}" y1="0" x2="${i * RUN_CELL}" y2="${RUN_CELL}" ${attrs} ${STROKE}/>`;
  function renderBlankChips(size, x, y) {
    const dash = `stroke="${DIM_LINE}" stroke-dasharray="2 2"`;
    const cells = Array.from({ length: CHIP_MAX_GROUPS }, (_, i) => `<rect data-role="blank-chip" x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="#fff"/>`).join("");
    const dividers = Array.from({ length: CHIP_MAX_GROUPS - 1 }, (_, i) => verticalLine(i + 1, dash)).join("");
    return chipRun(CHIP_MAX_GROUPS, size, x, y, cells + dividers, dash);
  }
  function renderChips(chips, colorOf, { size, style = "on", x, y }) {
    if (chips.length === 0) return renderBlankChips(size, x, y);
    const { tints, ink: inkOn, line } = CHIP_LOOKS[style];
    const cells = chips.map(({ digit, cellKey: key }, i) => {
      const tinted = tints && key !== void 0;
      const fill = tinted ? colorOf(key) || UNREADABLE_FILL : "#fff";
      const tint = tinted ? ` fill-opacity="${CELL_COLOR_OPACITY}"` : "";
      const ink = chipInk(inkOn, fill, tinted ? CELL_COLOR_OPACITY : 1);
      const base = tint ? `<rect data-role="chip-base" x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="#fff"/>` : "";
      return `<g data-role="chip" data-key="${escapeHtml(key ?? "")}">${base}<rect x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="${escapeHtml(fill)}"${tint}/><text x="${i * RUN_CELL + RUN_CELL / 2}" y="${RUN_CELL * 0.74}" font-family="sans-serif" font-weight="800" font-size="${RUN_CELL * 0.68}" text-anchor="middle" fill="${escapeHtml(ink)}">${escapeHtml(digit)}</text></g>`;
    }).join("");
    const stroke = `stroke="${line}"`;
    const dividers = chips.slice(1).map((_, i) => verticalLine(i + 1, stroke)).join("");
    return chipRun(chips.length, size, x, y, cells + dividers, stroke);
  }

  // lib/color-block.js
  var SWATCH_PX = 34;
  var SWATCH_GAP_PX = 4;
  var PICKER_COLUMNS = 3;
  var fillWithOpacity = (color, opacity) => opacity < 1 ? `color-mix(in srgb, ${color} ${opacity * 100}%, transparent)` : color;
  function renderColorBlock({ prefix, label, options, swatches, picked, beside = "", fillOpacity = 1 }) {
    const palette = picked !== void 0;
    const option = ({ value, label: text, selected, disabled }) => `<option value="${escapeHtml(value)}"${selected ? " selected" : ""}${disabled ? " disabled" : ""}>${escapeHtml(text)}</option>`;
    const named = (item) => `aria-label="${escapeHtml(item.label)}" title="${escapeHtml(item.label)}"`;
    const swatch = (s) => {
      const head = `class="${prefix}swatch" data-role="swatch"`;
      if (!s) return `<span ${head} data-empty="slot"></span>`;
      if (!palette) return `<input type="color" ${head} data-key="${escapeHtml(s.key)}" value="${escapeHtml(s.value)}" ${named(s)}>`;
      return `<button type="button" ${head} data-key="${escapeHtml(s.key)}" aria-pressed="${s.key === picked}" ${named(s)} style="background:${fillWithOpacity(escapeHtml(s.value), fillOpacity)}"></button>`;
    };
    return `<div class="${prefix}color-block"><select class="${prefix}color-choice" data-role="color-choice" aria-label="${escapeHtml(label)}">${options.map(option).join("")}</select><div class="${prefix}color-row"><div class="${prefix}swatches">${swatches.map(swatch).join("")}</div>${beside}</div></div>`;
  }
  function colorBlockCss(prefix, scope) {
    const at = (selector) => `${scope} .${prefix}${selector}`;
    return [
      `${at("color-block")} { display: grid; justify-items: start; gap: 6px; margin: 6px 0; }`,
      // As wide as the block, whatever its longest option: a select is otherwise as wide as that, and would widen the dialog's column.
      `${at("color-choice")} { width: 0; min-width: 100%; }`,
      `${at("color-row")} { display: flex; align-items: flex-start; gap: 12px; }`,
      `${at("swatches")} { display: grid; grid-template-columns: repeat(${PICKER_COLUMNS}, ${SWATCH_PX}px); gap: ${SWATCH_GAP_PX}px; }`,
      // With nothing beside it the grid takes the block's width, so its edges line up with the pulldown's; a block with `beside` content keeps SWATCH_PX swatches, which that content's rows line up with.
      `${at("color-row")}:has(> .${prefix}swatches:only-child) { width: 0; min-width: 100%; }`,
      `${at("swatches")}:only-child { width: 100%; grid-template-columns: repeat(${PICKER_COLUMNS}, minmax(${SWATCH_PX}px, 1fr)); }`,
      `${at("swatches")}:only-child .${prefix}swatch { width: auto; height: auto; aspect-ratio: 1; }`,
      `${at("swatch")} { box-sizing: border-box; display: block; width: ${SWATCH_PX}px; height: ${SWATCH_PX}px; margin: 0; padding: 0; border: 1px solid rgb(0 0 0 / .25); border-radius: 6px; background: none; cursor: pointer; -webkit-appearance: none; appearance: none; }`,
      `${at("swatch")}[data-empty] { border: none; cursor: default; }`,
      `${at("swatch")}[aria-pressed="true"] { border: 2px solid #fff; outline: 3px solid #000; }`,
      `${at("swatch")}::-webkit-color-swatch-wrapper { padding: 0; }`,
      `${at("swatch")}::-webkit-color-swatch { border: none; border-radius: 5px; }`,
      `${at("swatch")}::-moz-color-swatch { border: none; border-radius: 5px; }`
    ].join("\n");
  }

  // lib/palette.js
  var colorTool = () => Framework.app?.tools?.colour;
  var BAD_PALETTE = "SudokuPad's color palette has no pages of color keys";
  function palettePages() {
    const palette = colorTool()?.palette;
    if (!palette) return [];
    if (!Array.isArray(palette.pages) || !palette.pages.every(Array.isArray)) throw new Error(BAD_PALETTE);
    return palette.pages;
  }
  function readPalettePages(scriptId) {
    try {
      return { pages: palettePages(), note: "" };
    } catch (error) {
      console.warn(`${scriptId}: ${error.message}`);
      return { pages: [], note: error.message };
    }
  }
  var paletteNoteHtml = (note, outcome, className = "") => note ? `<div${className ? ` class="${className}"` : ""} data-role="palette-note">${note}, so ${outcome}.</div>` : "";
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
  var readCellColor = (key) => readRootColor(`--cell-color-${key}`);

  // src/auto-color-cells/palette-layout.js
  function isVisibleColor(value) {
    const text = String(value);
    return text.trim() !== "" && !isTransparent(text);
  }
  var PAGE_COLUMNS = PICKER_COLUMNS;
  var PAGE_BUTTONS = 10;
  function layoutPages(pages, currentPage, colorOf) {
    return pages.map((keys, page) => {
      const slots = Array.from({ length: PAGE_BUTTONS }, (_, index) => {
        if (keys[index] === void 0) return null;
        const key = String(keys[index]);
        const value = String(colorOf(key)).trim();
        return isVisibleColor(value) ? { key, value } : null;
      });
      return { page, current: page === currentPage, slots };
    });
  }
  function readPalette(colorOf) {
    const { pages, note } = readPalettePages(SCRIPT_ID);
    return { pages: layoutPages(pages, colorTool()?.currentPage, colorOf), note };
  }
  function layoutColors(pages) {
    return pages.flatMap((p) => p.slots).filter(Boolean);
  }
  var zeroLast = ([zero, ...rest]) => zero ? [...rest, zero] : rest;
  function initialPage(pages, key) {
    const holds = (p) => p.slots.some((slot) => slot && slot.key === key);
    const found = pages.find((p) => p.current && holds(p)) || pages.find(holds) || pages.find((p) => p.current);
    return found ? found.page : 0;
  }
  function startingBrush(groups, pages) {
    if (groups.length > 0 && layoutColors(pages).some((c) => c.key === groups[0].key)) return groups[0].key;
    const page = pages.find((p) => p.current) || pages[0];
    const first = page && zeroLast(page.slots).find(Boolean);
    return first ? first.key : null;
  }
  function paletteKeyColor(key) {
    const resolved = readCellColor(key);
    return isVisibleColor(resolved) ? resolved : "";
  }

  // src/auto-color-cells/editor-css.js
  var KEY_SIZE = `${SWATCH_PX}px`;
  var CLASS_PREFIX = "cbd-";
  var COLUMN_MIN = 270;
  var PULLDOWN_LABEL_WIDTH = 64;
  var DIALOG_WIDTH = 640;
  var DIALOG_ID = "color-by-digit-editor";
  var MENU = "#color-by-digit-menu";
  var STYLE_ID = "color-by-digit-style";
  var DIALOG_STYLE_ID = STYLE_ID;
  var CHIP_PX = 16;
  var CHIP_COLUMN_PX = CHIP_MAX_GROUPS * CHIP_PX + 1;
  var ACTIVE_RING = "#b79be0";
  var NAME_PAD = 6;
  var ROW_PX = 30;
  var ROW_GAP_PX = 2;
  var LIST_ROWS = 6;
  var RING_PX = 4;
  var EDITOR = `#${DIALOG_ID}`;
  var DIALOG = `.dialog:has(${EDITOR})`;
  var MENU_FADE_MS = 100;
  var ROW_SLIDE_MS = 80;
  var MOTION_CSS = [
    `${MENU}.${CLASS_PREFIX}closing { pointer-events: none; }`,
    "@media (prefers-reduced-motion: no-preference) {",
    // Material's standard-accelerate easing, for something leaving.
    `  ${MENU}.${CLASS_PREFIX}closing { opacity: 0; transition: opacity ${MENU_FADE_MS}ms cubic-bezier(0.3, 0, 1, 1); }`,
    `  ${EDITOR} .${CLASS_PREFIX}profile { transition: transform ${ROW_SLIDE_MS}ms ease-out; }`,
    "}"
  ].join("\n");
  var STYLE_CSS = [
    [`${EDITOR} .${CLASS_PREFIX}heading`, "display: flex; align-items: center; justify-content: space-between; font-weight: 600; margin: 0 0 6px; height: 34px"],
    [DIALOG, `width: ${DIALOG_WIDTH}px; max-width: calc(100vw - 16px); box-sizing: border-box`],
    [`${EDITOR} .${CLASS_PREFIX}divider`, `border-top: 1px solid ${DIALOG_RULE}; margin: 12px 0 0; padding-top: 10px`],
    [`${EDITOR} .${CLASS_PREFIX}note`, "margin: 6px 0"],
    [`${EDITOR} .${CLASS_PREFIX}confirm`, `background: ${MENU_ACTIVE_FILL}; border: 1px solid ${ACTIVE_RING}; border-radius: 8px; padding: 8px 10px; margin: 0 0 10px`],
    [`${EDITOR} .${CLASS_PREFIX}confirm-buttons`, "display: flex; gap: 8px; margin-top: 8px"],
    [`${EDITOR} .${CLASS_PREFIX}pulldowns`, "display: grid; gap: 8px; margin: 0 0 10px"],
    [`${EDITOR} .${CLASS_PREFIX}pulldown`, `display: grid; grid-template-columns: ${PULLDOWN_LABEL_WIDTH}px minmax(0, 1fr); align-items: center; gap: 12px; min-width: 0; margin: 0; padding: 0; font-weight: 600; text-align: left`],
    [`${EDITOR} .${CLASS_PREFIX}in-use`, `flex: none; color: ${MENU_MUTED}; border: 1px solid ${DIALOG_RULE}; border-radius: 8px; padding: 0 6px; font-size: .7rem; line-height: 1.5; white-space: nowrap`],
    [`${EDITOR} .${CLASS_PREFIX}columns`, `display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(${COLUMN_MIN}px, 1fr))`],
    [`${EDITOR} .${CLASS_PREFIX}column`, "min-width: 0"],
    [`${EDITOR} .${CLASS_PREFIX}button`, `background: ${DIALOG_BUTTON_FACE}; color: ${DIALOG_BUTTON_INK}; border: 1px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; font-size: .9rem; font-weight: 500; padding: 0 14px; height: 34px; line-height: 32px; margin: 0; cursor: pointer`],
    [EDITOR, "user-select: none; -webkit-user-select: none"],
    [`${EDITOR} [data-role="paint"]`, `display: grid; gap: ${SWATCH_GAP_PX}px; grid-template-columns: repeat(${PAGE_COLUMNS}, ${KEY_SIZE}); touch-action: none`],
    [`${EDITOR} [data-act="digit"]`, `box-sizing: border-box; display: block; width: ${KEY_SIZE}; height: ${KEY_SIZE}; margin: 0; padding: 0; border-radius: 0; border: 1px solid #000; background: #fff; color: #999; font-size: 1rem; font-weight: 700; cursor: pointer`],
    [`${EDITOR} [data-act="digit"]:not([data-key=""])`, `color: ${ENTERED_DIGIT_BLUE}`],
    [`${EDITOR} .${CLASS_PREFIX}unset`, "border-style: dashed"],
    [`${EDITOR} .${CLASS_PREFIX}list`, `display: flex; flex-direction: column; gap: ${ROW_GAP_PX}px; overflow-y: auto; overscroll-behavior: contain; max-height: ${LIST_ROWS * ROW_PX + (LIST_ROWS - 1) * ROW_GAP_PX + 2 * RING_PX}px; padding: ${RING_PX}px; margin: -${RING_PX}px`],
    [`${EDITOR} .${CLASS_PREFIX}profile`, `cursor: pointer; display: flex; flex: none; align-items: center; gap: 6px; height: ${ROW_PX}px; padding: 0 4px; border-radius: 6px`],
    [`${EDITOR} .${CLASS_PREFIX}profile:hover`, `background: ${MENU_HOVER_FILL}`],
    [`${EDITOR} .${CLASS_PREFIX}profile[aria-checked="true"]`, `background: ${MENU_ACTIVE_FILL}`],
    // Hidden, not removed, so every row keeps its layout.
    [`${EDITOR} .${CLASS_PREFIX}profile [data-role="handle"], ${EDITOR} .${CLASS_PREFIX}profile [data-act="delete"]`, "visibility: hidden"],
    [`${EDITOR} .${CLASS_PREFIX}profile:hover [data-role="handle"], ${EDITOR} .${CLASS_PREFIX}profile:hover [data-act="delete"], ${EDITOR} .${CLASS_PREFIX}profile[aria-checked="true"] [data-role="handle"], ${EDITOR} .${CLASS_PREFIX}profile[aria-checked="true"] [data-act="delete"]`, "visibility: visible"],
    [`${EDITOR} [data-role="handle"]`, `cursor: grab; touch-action: none; user-select: none; color: ${MENU_MUTED}; font-size: 18px; line-height: 1`],
    // One width for every run, so the names line up.
    [`${EDITOR} .${CLASS_PREFIX}chips`, `display: flex; flex: none; width: ${CHIP_COLUMN_PX}px`],
    // Its left padding is the name field's padding and border, so a name starts where the selected row's does.
    [`${EDITOR} .${CLASS_PREFIX}name`, `flex: 1; min-width: 0; padding-left: ${NAME_PAD + 1}px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; font-size: .9rem; font-weight: 400`],
    [`${EDITOR} .${CLASS_PREFIX}text-button`, `background: none; border: none; box-shadow: none; color: ${MENU_MUTED}; font-size: .9rem; font-weight: 500; padding: 2px 6px; margin: 0; width: auto; min-width: 0; height: auto; line-height: 1.4; border-radius: 6px; cursor: pointer`],
    [`${EDITOR} .${CLASS_PREFIX}text-button:hover:not(:disabled)`, `background: ${MENU_HOVER_FILL}; color: #222`],
    [`${EDITOR} .${CLASS_PREFIX}text-button:disabled`, "opacity: .4; cursor: default"],
    [`${EDITOR} [data-act="delete"]`, "flex: none; font-size: 1.1rem; line-height: 1"],
    [`${EDITOR} .${CLASS_PREFIX}list-buttons`, "display: flex; flex-wrap: wrap; justify-content: space-between; margin: 4px 0"],
    [`${EDITOR} [data-role="profile-name"]`, `box-sizing: border-box; flex: 1; width: auto; min-width: 0; padding: 4px ${NAME_PAD}px; margin: 0; font-size: .9rem; font-weight: 600; background: transparent; border: 1px solid transparent; border-radius: 6px; box-shadow: none; color: inherit; user-select: text; -webkit-user-select: text`],
    [`${EDITOR} [data-role="profile-name"]:focus`, `background: #fff; border-color: ${ACTIVE_RING}; outline: none`],
    [`${EDITOR} .${CLASS_PREFIX}profile [data-role="handle"]`, "flex: none; margin-right: -2px"],
    // SudokuPad's `button:focus { outline: none }` hides the browser's ring, so the dialog draws its own, for the keyboard only.
    [`${EDITOR} button:focus-visible, ${EDITOR} [data-role="swatch"]:focus-visible, ${EDITOR} .${CLASS_PREFIX}profile:focus-visible`, `outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px`],
    // The pressed swatch's own outline takes the property, so its focus ring is drawn beside it.
    [`${EDITOR} [data-role="swatch"][aria-pressed="true"]`, "position: relative"],
    [`${EDITOR} [data-role="swatch"][aria-pressed="true"]:focus-visible`, "outline: 3px solid #000; outline-offset: 0"],
    [`${EDITOR} [data-role="swatch"][aria-pressed="true"]:focus-visible::after`, `content: ''; position: absolute; inset: -7px; border: 2px solid ${SUDOKUPAD_PURPLE}; border-radius: 9px; pointer-events: none`],
    [`${EDITOR} .${CLASS_PREFIX}button:hover`, `background: ${CONTROL_HOVER}`],
    [`${EDITOR} [data-act="digit"]:not([style]):hover`, `background: ${CONTROL_HOVER}`],
    [`${EDITOR} [data-act="digit"]:hover`, `box-shadow: inset 0 0 0 2px ${SUDOKUPAD_PURPLE}`],
    [`${EDITOR} [data-role="swatch"]:not([data-empty]):hover`, `box-shadow: 0 0 0 2px ${SUDOKUPAD_PURPLE}`],
    [`${EDITOR} .${CLASS_PREFIX}button:active, ${EDITOR} [data-act="digit"]:active, ${EDITOR} [data-role="swatch"]:not([data-empty]):active`, PRESS_LAYER],
    [`${EDITOR} [data-act="delete"], ${EDITOR} [data-role="handle"]`, `display: inline-flex; align-items: center; justify-content: center; min-width: ${MIN_TARGET_PX}px; min-height: ${MIN_TARGET_PX}px; box-sizing: border-box`],
    // The handle holds the pointer capture, so its cursor shows wherever the pointer goes; forced, since every element has its own.
    [`${EDITOR}.${CLASS_PREFIX}dragging *`, "cursor: grabbing !important"]
  ].map(([selector, declarations]) => `${selector} {
  ${declarations.split("; ").join(";\n  ")};
}`).join("\n") + "\n" + colorBlockCss(CLASS_PREFIX, EDITOR) + "\n" + MOTION_CSS;

  // src/auto-color-cells/editor-view.js
  var pageLabel = (page) => `Page ${page.page + 1}${page.current ? " (current)" : ""}`;
  function renderDigitKey(digit, key, colors) {
    const color = colors.find((c) => c.key === key);
    const look = !key ? "" : color ? ` style="background:${fillWithOpacity(escapeHtml(color.value), CELL_COLOR_OPACITY)}"` : ` class="${CLASS_PREFIX}unset"`;
    return `<button type="button" data-act="digit" data-digit="${digit}" data-key="${escapeHtml(key || "")}"${look}>${digit}</button>`;
  }
  function renderPad(groups, colors) {
    const keyOfDigit = keyOfDigitMap(groups);
    const digitKey = (d) => renderDigitKey(d, keyOfDigit[d], colors);
    const pad = '<span data-empty="pad"></span>';
    const rows = Math.floor(NUMPAD_DIGITS.length / PAGE_COLUMNS);
    const zero = NUMPAD_DIGITS[NUMPAD_DIGITS.length - 1];
    const lines = Array.from({ length: rows }, (_, r) => NUMPAD_DIGITS.slice(r * PAGE_COLUMNS, (r + 1) * PAGE_COLUMNS).map(digitKey).join(""));
    lines.push(digitKey(zero) + pad.repeat(PAGE_COLUMNS - 1));
    return `<div data-role="paint">${lines.join("")}</div>`;
  }
  function renderPaint(groups, pages, shown, brush, colors) {
    return renderColorBlock({
      prefix: CLASS_PREFIX,
      label: "Cell color page",
      options: pages.map((p) => ({ value: String(p.page), label: pageLabel(p), selected: p === shown })),
      swatches: zeroLast(shown.slots).map((slot) => slot && { ...slot, label: slot.key }),
      picked: brush,
      fillOpacity: CELL_COLOR_OPACITY,
      beside: renderPad(groups, colors)
    });
  }
  var heading = (text, extra = "") => `<div class="${CLASS_PREFIX}heading">${text}${extra}</div>`;
  var FULL_NOTE = `${MAX_PROFILES} profiles is the most. Delete one to add another.`;
  function renderProfiles(state, colorOf, selected) {
    const only = state.profiles.length <= 1;
    const rows = state.profiles.map((profile, i) => {
      const chosen = i === selected;
      const inUse = i === state.active;
      return `<div class="${CLASS_PREFIX}profile" data-role="profile-row" data-act="select" data-index="${i}" role="radio" aria-checked="${chosen}" tabindex="${chosen ? 0 : -1}" aria-label="${escapeHtml(profile.name)}"${inUse ? ' aria-description="in use"' : ""}><span data-role="handle" data-index="${i}" title="Drag to reorder">&#8942;&#8942;</span><span class="${CLASS_PREFIX}chips">${renderChips(cellChips(profile.groups), colorOf, { size: CHIP_PX })}</span>` + (chosen ? `<input type="text" data-role="profile-name" maxlength="${MAX_NAME_LENGTH}" value="${escapeHtml(profile.name)}" aria-label="Profile name">` : `<span class="${CLASS_PREFIX}name" title="${escapeHtml(profile.name)}">${escapeHtml(profile.name)}</span>`) + (inUse ? `<span class="${CLASS_PREFIX}in-use">in use</span>` : "") + `<button type="button" class="${CLASS_PREFIX}text-button" data-act="delete" data-index="${i}" aria-label="Delete profile ${escapeHtml(profile.name)}"${only ? " disabled" : ""}>&#215;</button></div>`;
    }).join("");
    const full = state.profiles.length >= MAX_PROFILES;
    const move = (way, step, atEnd) => `<button type="button" class="${CLASS_PREFIX}text-button" data-act="move" data-step="${step}"${atEnd ? " disabled" : ""}>Move ${way}</button>`;
    return heading("Profiles") + `<div class="${CLASS_PREFIX}list" data-role="profile-list" role="radiogroup" aria-label="Profile to edit">${rows}</div><div class="${CLASS_PREFIX}list-buttons"><button type="button" class="${CLASS_PREFIX}text-button" data-act="new-profile"${full ? ` disabled title="${FULL_NOTE}"` : ""}>+ New profile</button><span>${move("up", -1, selected === 0)}${move("down", 1, selected === state.profiles.length - 1)}</span></div>` + (full ? `<div class="${CLASS_PREFIX}note" data-role="full-note">${FULL_NOTE}</div>` : "");
  }
  var MENU_NAME_EM = 10;
  var MENU_RING_PX = 3;
  var MENU_ROWS_ROLE = "menu-rows";
  var MENU_ROWS = `[data-role="${MENU_ROWS_ROLE}"]`;
  var chipColumn = (chips, colorOf) => `<span data-role="chip-column" style="display:flex;flex:none;width:${CHIP_COLUMN_PX}px">${renderChips(chips, colorOf, { size: CHIP_PX })}</span>`;
  var menuName = (name) => `<span data-role="name" title="${escapeHtml(name)}" style="flex:0 1 auto;width:${MENU_NAME_EM}em;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(name)}</span>`;
  function renderMenu(state, colorOf, { edit = true } = {}) {
    const rows = state.profiles.map((profile, i) => {
      const cells = chipColumn(cellChips(profile.groups), colorOf) + menuName(profile.name);
      const active = i === state.active;
      return `<div data-role="menu-row" data-act="pick" data-target="cells" data-index="${i}" aria-checked="${active}" style="${MENU_ROW_CSS};cursor:pointer${active ? `;background:${MENU_ACTIVE_FILL};color:${MENU_ACTIVE_INK};font-weight:600` : ""}" role="menuitemradio" tabindex="0">${cells}</div>`;
    }).join("");
    const foot = `<div data-role="menu-foot">${MENU_DIVIDER_HTML}<div role="menuitem" tabindex="0" data-act="edit" style="${MENU_FOOT_CSS}">&#9881; Edit profiles\u2026</div></div>`;
    return `<div data-role="${MENU_ROWS_ROLE}" style="min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:${MENU_RING_PX}px;margin:-${MENU_RING_PX}px">${rows}</div>` + (edit ? foot : "");
  }
  function drawMenu(element, html) {
    const scrolled = element.querySelector(MENU_ROWS)?.scrollTop ?? 0;
    Object.assign(element.style, { display: "flex", flexDirection: "column" });
    element.innerHTML = html;
    const rows = (
      /** @type {HTMLElement} */
      element.querySelector(MENU_ROWS)
    );
    rows.scrollTop = scrolled;
  }
  var optionHtml = (value, label, selected, index) => `<option value="${value}"${index === void 0 ? "" : ` data-index="${index}"`}${selected ? " selected" : ""}>${escapeHtml(label)}</option>`;
  function renderPulldowns(state) {
    const profiles = state.profiles.map((p, i) => optionHtml(i, p.name, i === state.active, i)).join("");
    return `<div class="${CLASS_PREFIX}pulldowns"><label class="${CLASS_PREFIX}pulldown"><span>Profile</span><select class="${CLASS_PREFIX}color-choice" data-role="cell-profile">${profiles}</select></label></div>`;
  }
  var RESTORE_ASK = "Restore the preloaded profiles? Your own profiles and edits are removed when you Save.";
  var renderRestoreConfirm = () => `<div class="${CLASS_PREFIX}note ${CLASS_PREFIX}confirm" role="alertdialog" aria-label="Restore defaults" data-role="restore-confirm"><div>${RESTORE_ASK}</div><div class="${CLASS_PREFIX}confirm-buttons"><button type="button" class="${CLASS_PREFIX}button" data-act="restore-keep">Keep my profiles</button><button type="button" class="${CLASS_PREFIX}button" data-act="restore-go">Restore defaults</button></div></div>`;
  var swatchWithKey = (root, key) => (
    /** @type {HTMLButtonElement[]} */
    [...root.querySelectorAll('button[data-role="swatch"]')].find((swatch) => swatch.dataset.key === key)
  );
  function renderEditor({ groups, pages, page, brush, paletteNote = "", pulldownsHtml = "", profilesHtml = "", unreadableSlots: unreadable = [], confirmHtml = "" }) {
    const colors = layoutColors(pages);
    const shown = pages[page] || pages[0];
    const clear = `<button type="button" class="${CLASS_PREFIX}button" data-act="clear">Clear all</button>`;
    const noColors = paletteNoteHtml(paletteNote, "digits cannot be painted", `${CLASS_PREFIX}note`) || `<div class="${CLASS_PREFIX}note">No palette colors found: digits cannot be painted.</div>`;
    const paint = colors.length === 0 ? noColors + renderPad(groups, colors) : renderPaint(groups, pages, shown, brush, colors);
    const kept = unreadable.length ? `<div class="${CLASS_PREFIX}note" data-role="unreadable">Profiles saved earlier could not be read; they are kept under ${unreadable.join(" and ")}.</div>` : "";
    return `${kept}${confirmHtml}${pulldownsHtml}<div class="${CLASS_PREFIX}columns ${CLASS_PREFIX}divider"><div class="${CLASS_PREFIX}column">${profilesHtml}</div><div class="${CLASS_PREFIX}column">${heading("Colors", clear)}${paint}</div></div>`;
  }

  // src/auto-color-cells/button.js
  var BOTTOM_ROW_STYLE_ID = "color-by-digit-row";
  var installButton = (framework, app, word, chips, colorOf) => installBottomRowButton(framework, app, { name: "colorbydigit", title: buttonLabel(word), content: iconHtml(word, chips, colorOf) });
  var BUTTON = "#control-colorbydigit";
  var ARROW = `${BUTTON} [data-role="menu"]`;
  var PRESSED_CLASS = `${CLASS_PREFIX}pressed`;
  var BUTTON_CSS = [
    `${BUTTON}.${PRESSED_CLASS} { ${PRESS_LAYER} !important; }`,
    arrowMenuCss(ARROW, MENU)
  ].join("\n");
  var BUTTON_STYLE_ID = "color-by-digit-button";
  var buttonOffNote = ({ guard, coloring }) => guard.offNote([coloring]);
  function labelButton(session) {
    const button = (
      /** @type {HTMLElement | null} */
      document.querySelector(BUTTON)
    );
    if (!button) return;
    const offNote = buttonOffNote(session);
    showButtonSwitch(button, offNote === null && session.mode.on);
    if (offNote === null) button.setAttribute("aria-pressed", String(session.mode.on));
    else button.removeAttribute("aria-pressed");
    nameToolButton(button, buttonLabel(modeWord(session.mode)), offNote);
  }
  function redraw(session) {
    session.modeButton.run(() => {
      const icon = document.querySelector(`${BUTTON} .icon`);
      if (icon) icon.outerHTML = iconHtml(modeWord(session.mode), cellChips(session.loadGroups()), paletteKeyColor);
      labelButton(session);
    });
  }
  var leavingMenu = null;
  var menuTimer = null;
  var buttonMenu = null;
  var redrawMenu = () => buttonMenu?.redraw();
  function followMode(session) {
    session.onModeShown(() => {
      redraw(session);
      buttonMenu?.redraw();
    });
  }
  var dropLeavingMenu = () => {
    clearTimeout(menuTimer);
    menuTimer = null;
    leavingMenu?.remove();
    leavingMenu = null;
  };
  var closeMenu = () => {
    dropLeavingMenu();
    buttonMenu?.close();
  };
  var MENU_BLINK_MS = 60;
  function fadeMenu(pickedRow) {
    if (!buttonMenu?.isOpen() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return closeMenu();
    dropLeavingMenu();
    leavingMenu = buttonMenu.release();
    const leaving = leavingMenu;
    pickedRow.style.background = MENU_ACTIVE_FILL;
    menuTimer = setTimeout(() => {
      leaving.classList.add(`${CLASS_PREFIX}closing`);
      menuTimer = setTimeout(dropLeavingMenu, MENU_FADE_MS);
    }, MENU_BLINK_MS);
  }
  function switchProfile(session, app, index, pickedRow) {
    const { loadState, saveState } = session;
    const state = loadState();
    fadeMenu(pickedRow);
    if (index === state.active) return;
    const next = setActive(state, index);
    saveState(next);
    recolorProfileChange(session, app, activeGroups(state), activeGroups(next), { from: cellProfile(state), to: cellProfile(next) });
    redraw(session);
  }
  function listenForButton(session, app, openEditor) {
    const { modeButton, editor, loadState } = session;
    buttonMenu = arrowMenu({
      feature: modeButton,
      button: BUTTON,
      arrow: ARROW,
      menu: MENU,
      pressedClass: PRESSED_CLASS,
      press: () => {
        if (buttonOffNote(session) === null) setMode(session, app, pressedMode(session.mode));
      },
      beforeOpen() {
        dropLeavingMenu();
        redraw(session);
        writeStyle(STYLE_ID, STYLE_CSS);
      },
      draw: (element) => drawMenu(element, renderMenu(loadState(), paletteKeyColor, { edit: !editor.off })),
      act(row) {
        if (row.dataset.act === "edit") {
          closeMenu();
          openEditor();
        } else {
          switchProfile(session, app, Number(row.dataset.index), row);
        }
      }
    });
    buttonMenu.listen();
  }

  // src/auto-color-cells/editor-draft.js
  function rowAfterKey(key, index, count) {
    if (ACTIVATE_KEYS.includes(key)) return index;
    if (ARROW_STEP[key]) return wrapIndex(index, ARROW_STEP[key], count);
    return null;
  }
  var GRID_STEP = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
  function gridTarget(key, index, usable, columns) {
    const step = GRID_STEP[key];
    if (!step) return null;
    const rows = Math.ceil(usable.length / columns);
    let column = index % columns + step[0];
    let row = Math.floor(index / columns) + step[1];
    while (column >= 0 && column < columns && row >= 0 && row < rows) {
      const next = row * columns + column;
      if (usable[next]) return next;
      column += step[0];
      row += step[1];
    }
    return null;
  }
  var dropIndex = (mids, from, y) => mids.filter((mid, i) => i !== from && mid < y).length;
  var asideOf = (from, to, step, i) => from < to && i > from && i <= to ? -step : from > to && i < from && i >= to ? step : 0;
  function showingProfile(draft, state, selected) {
    const groups = state.profiles[selected].groups;
    const brush = startingBrush(groups, draft.pages);
    return { ...draft, state, selected, keptName: state.profiles[selected].name, brush, page: initialPage(draft.pages, brush) };
  }
  var openingDraft = (state, pages) => showingProfile({ pages, paintKey: void 0, origins: openedOn(state) }, state, state.active);
  var openedOn = (state) => state.profiles.map((_, i) => i);
  var madeHere = (state) => (
    /** @type {Array<null>} */
    new Array(state.profiles.length).fill(null)
  );
  function reduceDraft(draft, event) {
    const { state, selected, brush } = draft;
    const groups = state.profiles[selected].groups;
    const withGroups = (next) => sameGroups(next, groups) ? draft : { ...draft, state: setProfileGroups(state, selected, next) };
    const showing = (next, nextSelected, origins = draft.origins) => next === state ? draft : showingProfile({ ...draft, origins }, next, nextSelected);
    switch (event.type) {
      case "select":
        return showingProfile(draft, state, event.index);
      case "rename":
        return { ...draft, state: renameProfile(state, selected, event.name.trim() === "" ? draft.keptName : event.name) };
      case "brush":
        return { ...draft, brush: event.key };
      case "page":
        return { ...draft, page: event.page };
      case "clear":
        return withGroups([]);
      case "restore": {
        const preloaded = preloadedState();
        return JSON.stringify(state) === JSON.stringify(preloaded) ? draft : showingProfile({ ...draft, origins: madeHere(preloaded) }, preloaded, 0);
      }
      case "press":
        return draft.paintKey === void 0 ? draft : { ...draft, paintKey: void 0 };
      case "paint": {
        if (brush === null) return draft;
        const paintKey = draft.paintKey === void 0 ? strokeKey(groups, event.digit, brush) : draft.paintKey;
        const painted = withGroups(setDigitGroup(groups, event.digit, paintKey));
        return paintKey === draft.paintKey ? painted : { ...painted, paintKey };
      }
      case "key-paint":
        return brush === null ? draft : withGroups(paintDigit(groups, event.digit, brush));
      case "choose":
        if (event.role === "cell-profile") return { ...draft, state: setActive(state, Number(event.value)) };
        throw new Error(`reduceDraft: no pulldown ${event.role}`);
      case "new-profile": {
        const next = copyProfile(state, selected);
        return showing(next, next.profiles.length - 1, [...draft.origins, null]);
      }
      case "delete":
        return showing(deleteProfile(state, event.index), indexAfterDelete(selected, event.index, state.profiles.length), draft.origins.filter((_, i) => i !== event.index));
      case "move":
        return event.from === event.to ? draft : showing(moveProfile(state, event.from, event.to), indexAfterMove(selected, event.from, event.to), movedItem(draft.origins, event.from, event.to));
      case "paste":
        return event.state ? showingProfile({ ...draft, origins: openedOn(event.state) }, event.state, event.state.active) : draft;
    }
    throw new Error(`reduceDraft: no edit ${event.type}`);
  }

  // src/auto-color-cells/merge-profiles.js
  var sameProfile = (a, b) => a.name === b.name && sameGroups(a.groups, b.groups);
  function matchInLatest(base, latest) {
    const found = (
      /** @type {Array<number | null>} */
      new Array(base.length).fill(null)
    );
    const taken = /* @__PURE__ */ new Set();
    const pass = (fits) => base.forEach((profile, o) => {
      if (found[o] !== null) return;
      const at = latest.findIndex((p, i) => !taken.has(i) && p.name === profile.name && fits(p, o));
      if (at >= 0) {
        found[o] = at;
        taken.add(at);
      }
    });
    pass((p, o) => sameGroups(p.groups, base[o].groups));
    pass(() => true);
    return found;
  }
  function mergeProfiles(base, draft, origins, latest, openedPick) {
    const found = matchInLatest(base.profiles, latest.profiles);
    const baseOf = new Map(found.flatMap((at, o) => at === null ? [] : [[at, o]]));
    const pickChanged = origins[draft.active] !== base.active;
    const otherPicked = baseOf.get(latest.active) !== openedPick;
    if (JSON.stringify(base.profiles) === JSON.stringify(latest.profiles)) return !pickChanged && otherPicked ? { profiles: draft.profiles, active: latest.active } : draft;
    const draftOf = new Map(origins.flatMap((o, d) => o === null ? [] : [[o, d]]));
    const items = [];
    latest.profiles.forEach((profile, at) => {
      const o = baseOf.get(at);
      if (o === void 0) {
        items.push({ profile, draftIndex: null, latestIndex: at });
        return;
      }
      const d = draftOf.get(o);
      if (d === void 0) return;
      items.push({ profile: sameProfile(base.profiles[o], draft.profiles[d]) ? profile : draft.profiles[d], draftIndex: d, latestIndex: at });
    });
    const kept = (
      /** @type {number[]} */
      origins.filter((o) => o !== null)
    );
    if (kept.some((o, i) => i > 0 && o < kept[i - 1])) {
      const slots = items.flatMap((item, i) => item.draftIndex === null ? [] : [i]);
      const ordered = slots.map((i) => items[i]).sort((a, b) => (
        /** @type {number} */
        a.draftIndex - /** @type {number} */
        b.draftIndex
      ));
      slots.forEach((slot, i) => {
        items[slot] = ordered[i];
      });
    }
    draft.profiles.forEach((profile, d) => {
      if (items.some((item) => item.draftIndex === d) || items.length >= MAX_PROFILES) return;
      const o = origins[d];
      if (o !== null && sameProfile(base.profiles[o], profile)) return;
      const earlier = items.filter((item) => item.draftIndex !== null && item.draftIndex < d);
      const nearest = earlier.reduce((best, item) => (
        /** @type {number} */
        item.draftIndex > /** @type {number} */
        best.draftIndex ? item : best
      ), earlier[0]);
      items.splice(nearest ? items.indexOf(nearest) + 1 : 0, 0, { profile, draftIndex: d, latestIndex: null });
    });
    if (items.length === 0) return latest;
    const wanted = !pickChanged && otherPicked ? items.findIndex((item) => item.latestIndex === latest.active) : items.findIndex((item) => item.draftIndex === draft.active);
    return { profiles: items.map((item) => item.profile), active: wanted >= 0 ? wanted : Math.min(latest.active, items.length - 1) };
  }

  // src/auto-color-cells/editor.js
  var DRAGGING_CLASS = `${CLASS_PREFIX}dragging`;
  var PAINT_GRIDS = `[data-role="paint"], .${CLASS_PREFIX}swatches`;
  var PROFILE_LIST = '[data-role="profile-list"]';
  var EDGE_SCROLL_ZONE_PX = 10;
  var EDGE_SCROLL_PX = 6;
  var edgeScroll = (y, rect) => {
    if (y < rect.top + EDGE_SCROLL_ZONE_PX) return -EDGE_SCROLL_PX;
    return y > rect.bottom - EDGE_SCROLL_ZONE_PX ? EDGE_SCROLL_PX : 0;
  };
  var FOCUSABLE_SLOT = "button";
  function saveDialog(session, app, oldState, draft) {
    const { saveState } = session;
    saveState(draft);
    const oldGroups = activeGroups(oldState);
    const groups = activeGroups(draft);
    const profiles = { from: cellProfile(oldState, true), to: cellProfile(draft, true) };
    recolorProfileChange(session, app, oldGroups, groups, profiles);
    redraw(session);
  }
  var snapshotSave = (session) => snapshotStore(session.savedData, [PROFILES_KEY, ...tableKeys(SETTING_ROWS)], () => () => redraw(session));
  function openDialog(session, app) {
    const { guard, editor, storage, savedData, dialogs, scriptVersion, paletteStep, loadState } = session;
    let savedState = loadState();
    let openedPick = stateFromStored(savedData).active;
    const keptSlots = unreadableSlots(savedData, PROFILES_KEY);
    const palette = paletteStep.run(() => readPalette(paletteKeyColor), () => ({ pages: [], note: "" }));
    let draft = openingDraft(savedState, palette.pages);
    const box = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: scriptVersion,
      detailsPage: "auto-color-cells.html",
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: STYLE_CSS,
      changed: () => JSON.stringify(draft.state) !== JSON.stringify(savedState),
      snapshot: () => snapshotSave(session),
      feature: editor,
      // A Save puts only this dialog's changes on the profiles saved now, so a profile another tab saved since the dialog opened stays (#2101).
      save: () => saveDialog(session, app, savedState, mergeProfiles(savedState, draft.state, draft.origins, stateFromStored(savedData), openedPick)),
      copyPaste: {
        // A copy with the saved settings off says so, not the defaults as if saved.
        copied: () => storage.runInDialog(() => copiedSettings(savedData)),
        readers: READERS,
        apply: (values) => {
          saveTable(savedData, PRELOAD_ROWS.filter((row) => row.key in values), values);
          if (PROFILES_KEY in values) {
            saveDialog(session, app, savedState, mergeProfiles(savedState, values[PROFILES_KEY], madeHere(values[PROFILES_KEY]), stateFromStored(savedData), openedPick));
            savedState = loadState();
            openedPick = stateFromStored(savedData).active;
            edit({ type: "paste", state: savedState });
          } else edit({ type: "paste" });
          drawAtSelected();
        }
      },
      restore: () => restoreDefaults()
    });
    if (!box) return;
    let confirming = false;
    const restoreDefaults = () => {
      if (JSON.stringify(draft.state.profiles) !== JSON.stringify(preloadedState().profiles)) {
        confirming = true;
        draw();
        box.querySelector('[data-act="restore-keep"]').focus();
        return;
      }
      edit({ type: "restore" });
      drawAtSelected();
    };
    const setStop = (grid, stop) => grid.querySelectorAll("button").forEach((button) => {
      button.tabIndex = button === stop ? 0 : -1;
    });
    const draw = () => {
      const { state, selected, pages, page, brush } = draft;
      const scrolled = box.querySelector(PROFILE_LIST)?.scrollTop ?? 0;
      redrawKeepingFocus(box, () => {
        box.innerHTML = renderEditor({ groups: state.profiles[selected].groups, pages, page, brush, paletteNote: palette.note, pulldownsHtml: renderPulldowns(state), profilesHtml: renderProfiles(state, paletteKeyColor, selected), unreadableSlots: keptSlots, confirmHtml: confirming ? renderRestoreConfirm() : "" });
      });
      box.querySelector(PROFILE_LIST).scrollTop = scrolled;
      box.querySelectorAll(PAINT_GRIDS).forEach((grid) => setStop(grid, grid.querySelector('[aria-pressed="true"]') || grid.querySelector("button")));
    };
    const revealRow = (index) => {
      const list = box.querySelector(PROFILE_LIST);
      const outer = list.getBoundingClientRect();
      const row = box.querySelectorAll('[data-role="profile-row"]')[index].getBoundingClientRect();
      list.scrollTop += Math.min(0, row.top - outer.top - RING_PX) + Math.max(0, row.bottom - outer.bottom + RING_PX);
    };
    const drawAtSelected = () => {
      draw();
      revealRow(draft.selected);
    };
    box.addEventListener("focusin", editor.bind((event) => {
      const grid = event.target.closest(PAINT_GRIDS);
      if (grid && event.target.matches("button")) setStop(grid, event.target);
    }));
    const edit = (event) => {
      const before = draft;
      draft = reduceDraft(draft, event);
      return draft !== before;
    };
    const paint = (digit) => {
      const groups = draft.state.profiles[draft.selected].groups;
      edit({ type: "paint", digit });
      if (draft.state.profiles[draft.selected].groups !== groups) draw();
    };
    drawAtSelected();
    box.addEventListener("input", editor.bind((event) => {
      if (!event.target.matches('[data-role="profile-name"]')) return;
      edit({ type: "rename", name: event.target.value });
      const { state, selected } = draft;
      const name = state.profiles[selected].name;
      box.querySelector(`[data-role="profile-row"][data-index="${selected}"]`).setAttribute("aria-label", name);
      box.querySelectorAll(`.${CLASS_PREFIX}pulldown option[data-index="${selected}"]`).forEach((option) => {
        option.textContent = name;
      });
    }));
    const settleName = (nameBox) => {
      nameBox.value = draft.state.profiles[draft.selected].name;
    };
    box.addEventListener("keydown", editor.bind((event) => {
      if (event.key !== "Enter" || !event.target.matches('[data-role="profile-name"]')) return;
      event.preventDefault();
      event.stopPropagation();
      settleName(event.target);
    }));
    box.addEventListener("change", editor.bind((event) => {
      if (event.target.matches('[data-role="profile-name"]')) {
        settleName(event.target);
        return;
      }
      const pulldown = event.target.closest("select[data-role]");
      if (!pulldown) return;
      const role = pulldown.dataset.role;
      edit(role === "color-choice" ? { type: "page", page: Number(pulldown.value) } : { type: "choose", role, value: pulldown.value });
      draw();
      box.querySelector(`select[data-role="${role}"]`).focus();
    }));
    box.addEventListener("pointerdown", editor.bind((event) => {
      const target = event.target;
      if (target.closest('select, input, [data-role="handle"]') || event.pointerType === "mouse" && event.button !== PRIMARY_BUTTON) return;
      event.preventDefault();
      if (target.hasPointerCapture && target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
      const pressed = target.closest('[data-act="digit"]');
      if (!pressed && target.closest('[data-act], [data-role="swatch"]')) return;
      edit({ type: "press" });
      if (pressed) paint(pressed.dataset.digit);
      const stop = trackPointer(document, {
        move: editor.bind((e) => {
          if (e.buttons === 0) {
            stop();
            return;
          }
          const under = document.elementFromPoint(e.clientX, e.clientY);
          const digit = under && box.contains(under) && under.closest('[data-act="digit"]');
          if (digit) paint(
            /** @type {HTMLElement} */
            digit.dataset.digit
          );
        })
      });
    }));
    box.addEventListener("pointerdown", editor.bind((event) => {
      const handle = event.target.closest('[data-role="handle"]');
      if (!handle || event.pointerType === "mouse" && event.button !== PRIMARY_BUTTON) return;
      event.preventDefault();
      const from = Number(handle.dataset.index);
      const list = (
        /** @type {HTMLElement} */
        box.querySelector(PROFILE_LIST)
      );
      const rows = (
        /** @type {HTMLElement[]} */
        [...box.querySelectorAll('[data-role="profile-row"]')]
      );
      const mids = rows.map((row) => {
        const r = row.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      const startScroll = list.scrollTop;
      let to = from;
      let pointerY = event.clientY;
      let frame = null;
      const step = rows.length > 1 ? mids[1] - mids[0] : 0;
      Object.assign(rows[from].style, { opacity: "0.5", transition: "none", position: "relative", zIndex: "1" });
      box.classList.add(DRAGGING_CLASS);
      handle.setPointerCapture(event.pointerId);
      const follow = editor.bind(() => {
        const moved = pointerY - event.clientY + list.scrollTop - startScroll;
        to = dropIndex(mids, from, event.clientY + moved);
        const held = Math.min(Math.max(moved, mids[0] - mids[from]), mids[mids.length - 1] - mids[from]);
        rows.forEach((row, i) => {
          const shift = i === from ? held : asideOf(from, to, step, i);
          row.style.transform = shift ? `translateY(${shift}px)` : "";
        });
      });
      const scrollAtEdge = editor.bind(() => {
        if (!list.isConnected) return;
        list.scrollTop += edgeScroll(pointerY, list.getBoundingClientRect());
        frame = window.requestAnimationFrame(scrollAtEdge);
      });
      list.addEventListener("scroll", follow);
      trackPointer(handle, {
        move: editor.bind((e) => {
          pointerY = e.clientY;
          follow();
          frame ??= window.requestAnimationFrame(scrollAtEdge);
        }),
        end: editor.bind((e) => {
          window.cancelAnimationFrame(frame);
          box.classList.remove(DRAGGING_CLASS);
          const dropped = e.type === "pointerup";
          if (dropped) edit({ type: "move", from, to });
          draw();
          revealRow(dropped ? to : from);
        })
      });
    }));
    const selectRow = (index, refocus) => {
      edit({ type: "select", index });
      drawAtSelected();
      if (refocus) box.querySelector(`[data-act="select"][data-index="${index}"]`).focus();
    };
    const focusDigitKey = (digit) => (
      /** @type {HTMLElement | null} */
      box.querySelector(`[data-act="digit"][data-digit="${digit}"]`)?.focus()
    );
    box.addEventListener("keydown", editor.bind((event) => {
      const grid = event.target.closest(PAINT_GRIDS);
      if (!grid || hasChord(event)) return;
      const slots = [...grid.children];
      const index = slots.indexOf(event.target);
      const to = index < 0 ? null : gridTarget(event.key, index, slots.map((slot) => slot.matches(FOCUSABLE_SLOT)), PAGE_COLUMNS);
      if (to !== null) {
        event.preventDefault();
        event.stopPropagation();
        slots[to].focus();
      } else if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) return;
        edit({ type: "key-paint", digit: event.key });
        draw();
        focusDigitKey(event.key);
      }
    }));
    box.addEventListener("keydown", editor.bind((event) => {
      if (!event.target.matches('[data-act="select"]')) return;
      const target = rowAfterKey(event.key, Number(event.target.dataset.index), draft.state.profiles.length);
      if (target === null) return;
      event.preventDefault();
      event.stopPropagation();
      selectRow(target, true);
    }));
    box.addEventListener("click", editor.bind((event) => {
      const row = event.target.closest('[data-act="select"]');
      if (row && !event.target.closest('[data-role="handle"], [data-role="profile-name"], button')) {
        event.preventDefault();
        event.stopPropagation();
        selectRow(Number(row.dataset.index), false);
        return;
      }
      const swatch = event.target.closest('button[data-role="swatch"]');
      if (swatch) {
        event.preventDefault();
        event.stopPropagation();
        edit({ type: "brush", key: swatch.dataset.key });
        draw();
        if (event.detail === 0) swatchWithKey(box, draft.brush)?.focus();
        return;
      }
      const el = event.target.closest("button[data-act]");
      if (!el) return;
      event.preventDefault();
      event.stopPropagation();
      const act = el.dataset.act;
      if (act === "restore-keep" || act === "restore-go") {
        confirming = false;
        if (act === "restore-go") {
          edit({ type: "restore" });
          drawAtSelected();
        } else draw();
        box.closest(".dialog").querySelector('[data-role="restore"]').focus();
        return;
      }
      if (act === "new-profile") {
        if (!edit({ type: "new-profile" })) return;
        drawAtSelected();
        const nameBox = (
          /** @type {HTMLInputElement} */
          box.querySelector('[data-role="profile-name"]')
        );
        nameBox.focus();
        nameBox.select();
        return;
      }
      if (act === "delete") {
        if (!edit({ type: "delete", index: Number(el.dataset.index) })) return;
      } else if (act === "move") {
        edit({ type: "move", from: draft.selected, to: draft.selected + Number(el.dataset.step) });
      } else if (act === "clear") {
        edit({ type: "clear" });
      } else if (act === "digit" && event.detail === 0) {
        edit({ type: "key-paint", digit: el.dataset.digit });
      }
      if (act === "move") drawAtSelected();
      else draw();
      if (event.detail !== 0) return;
      if (act === "digit") focusDigitKey(el.dataset.digit);
      if (act === "delete") box.querySelector('[data-role="profile-row"][aria-checked="true"]').focus();
      if (act === "move") (box.querySelector(`[data-act="move"][data-step="${el.dataset.step}"]:enabled`) ?? box.querySelector('[data-act="move"]:enabled')).focus();
    }));
  }

  // src/auto-color-cells/session.js
  function createSession(guard, { version }) {
    const { saved: storage, cells: coloring, opening, button: modeButton, editor, palette: paletteStep, loading } = guard.features;
    const savedData = guard.storeFor(storage);
    const dialogs = guard.dialogsFor(editor);
    const modeListeners = [];
    const restoredOn = /* @__PURE__ */ new Map();
    let pageProfile = null;
    const holdActive = (state) => {
      pageProfile = state.profiles[state.active];
    };
    const made = {
      guard,
      scriptVersion: version,
      storage,
      coloring,
      opening,
      modeButton,
      editor,
      paletteStep,
      loading,
      savedData,
      dialogs,
      mode: { ...DEFAULT_MODE },
      // The mode the player set, by the button or by an Undo or Redo of a press: `mode` parts from it where an Undo past the opening coloring moves this page's button only.
      chosenMode: { ...DEFAULT_MODE },
      modeHistory: createModeHistory(),
      restoredOn,
      /** @param {number} index */
      restoredAt: (index) => [...restoredOn.get(index) ?? []],
      /** @param {() => void} listener Called each time the mode is shown, after it is in force. */
      onModeShown: (listener) => {
        modeListeners.push(listener);
      },
      // Saved profiles with no usable saved mode read as on, so saving the profiles first saves the mode in force.
      /** @param {ProfileState} state */
      saveState(state) {
        holdActive(state);
        if (savedMode(savedData.getData(MODE_KEY)) === void 0) savedData.setData(MODE_KEY, made.mode);
        saveEnveloped(savedData, PROFILES_KEY, state);
      },
      // The saved profiles, with the page's profile in force: found by name and groups, else by name alone (another tab edited its groups). One no longer saved (deleted, renamed) leaves the saved pick.
      loadState() {
        const state = stateFromStored(savedData);
        if (pageProfile === null) return state;
        const { name, groups } = pageProfile;
        const same = state.profiles.findIndex((p) => p.name === name && sameGroups(p.groups, groups));
        const index = same >= 0 ? same : state.profiles.findIndex((p) => p.name === name);
        return index < 0 ? state : setActive(state, index);
      },
      // The profile at `index` of the saved profiles (the saved pick when none is given) is this page's, and saved nowhere: the saved pick as a puzzle opens, or the one the board is colored with.
      /** @param {number} [index] */
      holdProfile(index) {
        const state = stateFromStored(savedData);
        holdActive(setActive(state, index ?? state.active));
      },
      // A puzzle opens with the saved pick and mode, whatever an Undo moved this page to in the puzzle before it, and with none of that one's steps.
      openPuzzle() {
        restoredOn.clear();
        made.modeHistory.forget();
        made.holdProfile();
        made.chosenMode = storedMode(savedData);
        made.showModeOnPage(made.chosenMode);
      },
      addPreloadsOnce() {
        for (const { key, names } of ADDED_PRELOADS) {
          if (savedData.getData(key) === true) continue;
          const state = made.loadState();
          const added = withAddedPreloads(state, names);
          if (added.profiles.length !== state.profiles.length) {
            made.saveState(added);
            if (made.loadState().profiles.length !== added.profiles.length) continue;
          }
          savedData.setData(key, true);
        }
      },
      loadGroups: () => activeGroups(made.loadState()),
      /** @param {Mode} next */
      showMode(next) {
        savedData.setData(MODE_KEY, next);
        made.chosenMode = next;
        made.showModeOnPage(next);
      },
      /** @param {Mode} next */
      showModeOnPage(next) {
        made.mode = next;
        modeListeners.forEach((listener) => listener());
      }
    };
    return made;
  }

  // src/auto-color-cells/auto-color-cells.js
  var VERSION = "0.30.74";
  var FEATURES = {
    // Without these nothing is kept: the script starts from its preloads, mode steps last until the next puzzle opens, and the editor is off.
    saved: { label: "saved settings", needs: { "Framework.getData": "function", "Framework.setData": "function", "Framework.removeData": "function" } },
    cells: {
      label: "cell coloring",
      needs: {
        "Framework.getApp": "function",
        "app.act": "function",
        "app.check": "function",
        "app.select": "function",
        "app.deselect": "function",
        "app.on": "function",
        "app.puzzle.cells": "array",
        "app.puzzle.selectedCells": "array",
        "app.puzzle.undoStack": "array",
        "app.puzzle.redoStack": "array",
        "app.puzzle.replayStack": "array",
        "app.puzzle.on": "function",
        "app.puzzle.saveProgress": "function",
        "app.puzzle.logUndoAct": "function",
        "app.puzzle.findHighestCellProp": "function",
        "app.puzzle.isCompleted": "function"
      }
    },
    // Without these an unplayed puzzle's coloring is an undo step at once, saved with the progress.
    opening: {
      label: "opening coloring outside undo",
      needs: {
        "Framework.getApp": "function",
        "app.puzzle.undoStack": "array",
        "app.puzzle.redoStack": "array",
        "app.puzzle.replayStack": "array",
        "app.puzzle.stateStack": "array",
        "app.puzzle.createState": "function",
        "app.puzzle.logReplayAct": "function",
        "app.puzzle.replayPlay": "function",
        "app.puzzle.on": "function"
      }
    },
    button: {
      label: "mode button",
      needs: { "Framework.getApp": "function", "Framework.addControlButton": "function", "app.refreshControls": "function" },
      onSkip() {
        closeMenu();
        const button = document.querySelector(BUTTON);
        button?.remove();
      }
    },
    editor: {
      label: "settings",
      needs: { "Framework.getData": "function", "Framework.setData": "function", ...SETTINGS_DIALOG_NEEDS },
      onSkip() {
        Framework.closeDialog();
      }
    },
    // Without the color tool the dialog still opens, says there are no palette colors, and paints no digits.
    palette: { label: "palette", needs: { "Framework.app.tools.colour": "object" } },
    // Without these the icon is drawn at once, before the puzzle's progress load puts its own palette in force.
    loading: {
      label: "colors after loading",
      needs: { "Framework.getApp": "function", "app.puzzle.cells": "array", "app.puzzle.addEventListener": "function", "app.puzzle.removeEventListener": "function" }
    }
  };
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  var pageSession = createSession(scriptGuard, { version: VERSION });
  var startOnApp = (app) => {
    const { editor, dialogs, savedData, modeButton, loadGroups } = pageSession;
    followMode(pageSession);
    const openEditor = () => editor.run(() => {
      Framework.closeDialog();
      setTimeout(() => editor.run(() => openDialog(pageSession, app)), 0);
    });
    addSettingsEntry(dialogs, editor, { name: "colorbydigit", content: SCRIPT_NAME, open: () => openDialog(pageSession, app) });
    pageSession.mode = pageSession.chosenMode = storedMode(savedData);
    if (savesOldMode(savedData)) savedData.setData(MODE_KEY, pageSession.mode);
    pageSession.addPreloadsOnce();
    pageSession.holdProfile();
    writeStyle(BOTTOM_ROW_STYLE_ID, BOTTOM_ROW_CSS);
    writeStyle(BUTTON_STYLE_ID, BUTTON_CSS);
    modeButton.run(() => {
      installButton(Framework, app, modeWord(pageSession.mode), cellChips(loadGroups()), paletteKeyColor);
      labelButton(pageSession);
      scriptGuard.onOff(modeButton, () => {
        labelButton(pageSession);
        redrawMenu();
      });
    });
    modeButton.run(() => listenForButton(pageSession, app, openEditor));
    whenProgressLoaded(pageSession, app, () => redraw(pageSession));
    installCellColoring(pageSession, app);
  };
  launch(SCRIPT_ID, () => onSudokuPad(() => scriptGuard.start(startOnApp)));
  return __toCommonJS(auto_color_cells_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
