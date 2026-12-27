// ==UserScript==
// @name         SudokuPad Text Anywhere
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.46.238
// @author       ChinStrap
// @description  Type notes on the board or beside it, such as cage sums. Each puzzle keeps its own notes.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/text-anywhere.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/text-anywhere.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/text-anywhere.user.js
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

  // src/text-anywhere/text-anywhere.js
  var text_anywhere_exports = {};
  __export(text_anywhere_exports, {
    BACKGROUND_KEY: () => BACKGROUND_KEY,
    BOX_KEY: () => BOX_KEY,
    BOX_LINES: () => BOX_LINES,
    BOX_PRESETS: () => BOX_PRESETS,
    BOX_WIDTH_EM: () => BOX_WIDTH_EM,
    BOX_YELLOW: () => BOX_YELLOW,
    CLICK_SLOP: () => CLICK_SLOP,
    COLORS_KEY: () => COLORS_KEY,
    COLOR_KEY: () => COLOR_KEY,
    CORNERS: () => CORNERS,
    DEFAULT_BOX_COLOR: () => DEFAULT_BOX_COLOR,
    DEFAULT_COLOR: () => DEFAULT_COLOR,
    DEFAULT_FONT: () => DEFAULT_FONT,
    DEFAULT_OPACITY: () => DEFAULT_OPACITY,
    DEFAULT_OUTLINE: () => DEFAULT_OUTLINE,
    DEFAULT_WIDTH: () => DEFAULT_WIDTH,
    DRAWN_SIZE: () => DRAWN_SIZE,
    FEATURES: () => FEATURES,
    FIXED_FONT_STACK: () => FIXED_FONT_STACK,
    FONTS: () => FONTS,
    FONT_KEY: () => FONT_KEY,
    FRAME_COLOR: () => FRAME_COLOR,
    FRAME_KEY: () => FRAME_KEY,
    HIT_MARGIN_PX: () => HIT_MARGIN_PX,
    LINE_HEIGHT: () => LINE_HEIGHT,
    LOOKS: () => LOOKS,
    MAX_OPACITY: () => MAX_OPACITY,
    MAX_WIDTH: () => MAX_WIDTH,
    MIN_BOX_EM: () => MIN_BOX_EM,
    MIN_OPACITY: () => MIN_OPACITY,
    MIN_WIDTH: () => MIN_WIDTH,
    NOTE_OWN_COLOR_VAR: () => NOTE_OWN_COLOR_VAR,
    NUDGE_MAX_PX: () => NUDGE_MAX_PX,
    NUDGE_PX: () => NUDGE_PX,
    NUDGE_SHIFT_MAX_PX: () => NUDGE_SHIFT_MAX_PX,
    NUDGE_SHIFT_PX: () => NUDGE_SHIFT_PX,
    OPACITY_KEY: () => OPACITY_KEY,
    OPACITY_SHOWN_KEY: () => OPACITY_SHOWN_KEY,
    OUTLINES: () => OUTLINES,
    OUTLINE_EM: () => OUTLINE_EM,
    OUTLINE_KEY: () => OUTLINE_KEY,
    OUTLINE_LABELS: () => OUTLINE_LABELS,
    PRESET_LABELS: () => PRESET_LABELS,
    READERS: () => READERS,
    RECTANGLE_CLICK_PX: () => RECTANGLE_CLICK_PX,
    REFERENCE_GRID: () => REFERENCE_GRID,
    RESTARTED_PREFIX: () => RESTARTED_PREFIX,
    SHOWN_AT: () => SHOWN_AT,
    SIZE_SHOWN_KEY: () => SIZE_SHOWN_KEY,
    SNAP_MAX_SPEED: () => SNAP_MAX_SPEED,
    SNAP_PX: () => SNAP_PX,
    SPEED_WINDOW_MS: () => SPEED_WINDOW_MS,
    TOOL_NAME: () => TOOL_NAME,
    TRAY_CLASS: () => TRAY_CLASS,
    VERSION: () => VERSION,
    WIDTH_KEY: () => WIDTH_KEY,
    WINDOW_PAD_PX: () => WINDOW_PAD_PX,
    autoSized: () => autoSized,
    axisLocked: () => axisLocked,
    boardView: () => boardView,
    boxChoice: () => boxChoice,
    boxFill: () => boxFill,
    clearAsk: () => clearAsk,
    closedSymbols: () => closedSymbols,
    closedText: () => closedText,
    copiedPenColors: () => copiedPenColors,
    copiedSettings: () => copiedSettings,
    copyOldKeys: () => copyOldKeys,
    dialogDefaults: () => dialogDefaults,
    dialogPalette: () => dialogPalette,
    diffItems: () => diffItems,
    flagStyle: () => flagStyle,
    followKept: () => followKept,
    frameShadow: () => frameShadow,
    gridLines: () => gridLines,
    grownBox: () => grownBox,
    haloShadow: () => haloShadow,
    hasSavedData: () => hasSavedData,
    indexAfterKeep: () => indexAfterKeep,
    isClick: () => isClick,
    isPlacing: () => isPlacing,
    isSmallRectangle: () => isSmallRectangle,
    loadNotes: () => loadNotes,
    lockedAxis: () => lockedAxis,
    lookTarget: () => lookTarget,
    newNoteWidth: () => newNoteWidth,
    nextNoteStep: () => nextNoteStep,
    nextNoteWidth: () => nextNoteWidth,
    nextWidthRange: () => nextWidthRange,
    noteAtPoint: () => noteAtPoint,
    noteBackdrop: () => noteBackdrop,
    noteBox: () => noteBox,
    noteChanged: () => noteChanged,
    noteColorSet: () => noteColorSet,
    noteFontFamily: () => noteFontFamily,
    noteHold: () => noteHold,
    noteOpacityPercent: () => noteOpacityPercent,
    noteScreenBox: () => noteScreenBox,
    noteSession: () => noteSession,
    noteStyle: () => noteStyle,
    notesAfterClose: () => notesAfterClose,
    notesTouched: () => notesTouched,
    nudgeStep: () => nudgeStep,
    offBoardInk: () => offBoardInk,
    panelLooks: () => panelLooks,
    parseMarkdown: () => parseMarkdown,
    penColorSet: () => penColorSet,
    pieceKinds: () => pieceKinds,
    placedNote: () => placedNote,
    pointerSpeed: () => pointerSpeed,
    presetOptions: () => presetOptions,
    pressCancelledByDelete: () => pressCancelledByDelete,
    rawOffset: () => rawOffset,
    reachablePoint: () => reachablePoint,
    readBackground: () => readBackground,
    readBoxColor: () => readBoxColor,
    readColor: () => readColor,
    readFont: () => readFont,
    readFrame: () => readFrame,
    readLooks: () => readLooks,
    readNoteColorSet: () => readNoteColorSet,
    readNotes: () => readNotes,
    readOpacity: () => readOpacity,
    readOutline: () => readOutline,
    readWidth: () => readWidth,
    readableShade: () => readableShade,
    renderFontChoice: () => renderFontChoice,
    renderSamplePicks: () => renderSamplePicks,
    resizedNote: () => resizedNote,
    saveChangesTo: () => saveChangesTo,
    saveLook: () => saveLook,
    saveNotesTo: () => saveNotesTo,
    savedColorNumber: () => savedColorNumber,
    screenPoint: () => screenPoint,
    shadedAgainst: () => shadedAgainst,
    sizeStep: () => sizeStep,
    snapAxis: () => snapAxis,
    startColorSet: () => startColorSet,
    steppedNote: () => steppedNote,
    symbolJustTyped: () => symbolJustTyped,
    textNote: () => textNote,
    textRect: () => textRect,
    textSizeFor: () => textSizeFor,
    toggledCheck: () => toggledCheck,
    toolNamesFor: () => toolNamesFor,
    touchesBox: () => touchesBox,
    unapplyChange: () => unapplyChange,
    viewShift: () => viewShift,
    wantsTextTool: () => wantsTextTool,
    widthRange: () => widthRange,
    withNewKeys: () => withNewKeys
  });

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var rem = (value) => Math.round(value * 100) / 100;
  var typedIntoField = (event) => Boolean(event.target && event.target.closest && event.target.closest("input, textarea, select, [contenteditable]"));
  var hasChord = (event) => Boolean(event.ctrlKey || event.altKey || event.metaKey);
  var escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  var PRIMARY_BUTTON = 0;
  var SECONDARY_BUTTON = 2;
  var PRIMARY_HELD = 1;
  var SECONDARY_HELD = 2;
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
  var namedMegapack = null;
  var megapackInfo = () => namedMegapack;
  function launch(id, start, { alone = false } = {}) {
    if (keptStarts !== null) keptStarts.set(id, start);
    else if (inMegapack || alone || typeof document === "undefined") start();
    else startUnlessMegapack(id, start);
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
  var FIELD_INDENT_COLOR = "#444";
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

  // lib/color-math.js
  var clamp255 = (x) => Math.max(0, Math.min(255, x));
  var LIGHT_TEXT = "#dddddd";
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

  // lib/oklab.js
  var LIGHTNESS_FACTOR = 0.75;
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
  function darkenColor(rgb) {
    const lab = toOklab(rgb.map(clamp255));
    return atLightness(lab, lab[0] * LIGHTNESS_FACTOR);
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
  var GREY_CHROMA = 0.04;
  var PAGE_PRESETS = ["page-1", "page-2", "page-3"];
  var SUDOKUPAD_PRESET = "sudokupad";
  var PALETTE_PRESET_LABELS = {
    "page-1": "Darker page 1",
    "page-2": "Darker page 2",
    "page-3": "Darker page 3",
    [SUDOKUPAD_PRESET]: "SudokuPad colors"
  };
  var SUDOKUPAD_SET = Object.freeze({ colors: SUDOKUPAD_PEN_COLORS, preset: SUDOKUPAD_PRESET, missing: Object.freeze([]) });
  function darkerPageColors(keys, readCell) {
    const colors = {};
    const missing = [];
    const derived = [];
    PEN_COLOR_NUMBERS.forEach((n) => {
      const rgb = n < keys.length ? parseColor(readCell(keys[n])) : null;
      if (rgb) {
        colors[n] = darkenColor(rgb);
        derived.push(n);
      } else {
        colors[n] = SUDOKUPAD_PEN_COLORS[n];
        missing.push(n);
      }
    });
    let darkest = null;
    let darkestLightness = Infinity;
    for (const n of derived) {
      const [lightness, a, b] = toOklab(parseColor(colors[n]));
      if (Math.hypot(a, b) < GREY_CHROMA && lightness < darkestLightness) {
        darkest = n;
        darkestLightness = lightness;
      }
    }
    if (darkest) colors[darkest] = "#000000";
    return { colors, missing };
  }
  function missingColorsText(missing, fromPreset) {
    const page = PAGE_PRESETS.indexOf(fromPreset) + 1;
    const list = (missing.length === 1 ? "pen color " : "pen colors ") + missing.join(", ");
    return `Cell color page ${page} has no usable color at the matching button, so ${list} keep${missing.length === 1 ? "s" : ""} SudokuPad's own.`;
  }
  function paletteOptions(pageCount) {
    return [...PAGE_PRESETS.slice(0, pageCount), SUDOKUPAD_PRESET];
  }
  function paletteColors(preset, pages, readCell) {
    if (preset === SUDOKUPAD_PRESET) return SUDOKUPAD_SET;
    const page = paletteOptions(pages.length).indexOf(preset);
    if (page === -1) throw new RangeError(`palette: ${preset} is not a preset of this palette`);
    return { ...darkerPageColors(pages[page], readCell), preset };
  }
  var PRESETS_LEFT_OUT = "the Darker page presets are left out";

  // src/text-anywhere/constants.js
  var SCRIPT_ID = "text-anywhere";
  var SCRIPT_NAME = "Text Anywhere";
  var TOOL_NAME = "textanywhere";
  var CLASS_PREFIX = "text-anywhere-";
  var LAYER_ID = `${CLASS_PREFIX}layer`;
  var DIALOG_BLUR_PX = 8;
  var MIN_WIDTH = 1;
  var MAX_WIDTH = 16;
  var WIDTH_STEP = 0.5;
  var DEFAULT_WIDTH = 6;
  var MIN_OPACITY = 20;
  var MAX_OPACITY = 100;
  var OPACITY_STEP = 5;
  var WIDTH_RANGE = { min: MIN_WIDTH, max: MAX_WIDTH, step: WIDTH_STEP };
  var OPACITY_RANGE = { min: MIN_OPACITY, max: MAX_OPACITY, step: OPACITY_STEP, unit: "%" };
  var DEFAULT_OPACITY = 100;
  var NOTE_COLOR_COUNT = PEN_COLOR_NUMBERS.length;
  var DEFAULT_COLOR = 2;
  var DEFAULT_INK = "#525252";
  var colorVar = (n) => `--text-anywhere-color-${n}`;
  var BODY_BG_VAR = "--body-bg";
  var PAGE_BACKGROUND = `var(${BODY_BG_VAR}, #fff)`;
  var MARGIN_COLOR = `var(${DARK_PAGE_COLOR_VAR}, ${PAGE_BACKGROUND})`;
  var PEN_PRESET = "pen";
  var START_PRESET = PAGE_PRESETS[0];
  var CHAR_WIDTH = 0.6;
  var LINE_HEIGHT = 1.15;
  var SELECTION_TINT_PERCENT = 25;
  var BOX_WIDTH_EM = 16;
  var BOX_LINES = 8;
  var MIN_BOX_EM = [3, LINE_HEIGHT];
  var GRABBABLE_EM = 0.25;
  var CLICK_SLOP = 4;
  var RECTANGLE_CLICK_PX = 8;
  var TEXT_BOX_CLASS = `${CLASS_PREFIX}textbox`;
  var CLEAR_CLASS = `${CLASS_PREFIX}clear`;
  var SETTINGS_CLASS = `${CLASS_PREFIX}settings`;
  var BACKGROUND_CLASS = `${CLASS_PREFIX}background`;
  var BACKGROUND_FILL_CLASS = `${CLASS_PREFIX}background-fill`;
  var TEXT_CLASS = `${CLASS_PREFIX}text`;
  var TEXT_BACKGROUND_CLASS = `${CLASS_PREFIX}text-bg`;
  var SELECTED_CLASS = `${CLASS_PREFIX}selected`;
  var CHECK_CLASS = `${CLASS_PREFIX}check`;
  var CHECK_DONE_CLASS = `${CLASS_PREFIX}check-done`;
  var CODE_CLASS = `${CLASS_PREFIX}code`;
  var STRIKE_CLASS = `${CLASS_PREFIX}strike`;
  var STRIKE_PIECE_CLASS = `${CLASS_PREFIX}strike-piece`;
  var CODE_BLOCK_CLASS = `${CLASS_PREFIX}code-block`;
  var DONE_OPACITY = 0.6;
  var MOVING_OPACITY = 0.6;
  var FADE_IN_MS = 80;
  var FADE_IN_EASE = "cubic-bezier(0, 0, 0, 1)";
  var MOTION_OK = "(prefers-reduced-motion: no-preference)";
  var EMPTY_CLASS = `${CLASS_PREFIX}empty`;
  var ENTERING_CLASS = `${CLASS_PREFIX}entering`;
  var HELD_CURSOR_CLASS = `${CLASS_PREFIX}holding-cursor`;
  var HELD_CURSOR_VAR = "--text-anywhere-held-cursor";
  var BOARD_NOTES_CLASS = `${CLASS_PREFIX}board`;
  var SCREEN_NOTES_CLASS = `${CLASS_PREFIX}screen`;
  var PIXEL_VAR = "--text-anywhere-px";
  var SCROLLS_CLASS = `${CLASS_PREFIX}scrolls`;
  var ACTIVE_CLASS = `${CLASS_PREFIX}active`;
  var HANDLE_CLASS = `${CLASS_PREFIX}resize`;
  var SELECTION_CLASS = `${CLASS_PREFIX}selection`;
  var NUDGING_CLASS = `${CLASS_PREFIX}nudging`;
  var HOVERED_CLASS = `${CLASS_PREFIX}hovered`;
  var GUIDE_CLASS = `${CLASS_PREFIX}snap-guide`;
  var GUIDE_PX = 1;
  var SELECTION_OUTLINE_PX = 2;
  var SELECTION_OFFSET_PX = 2;
  var OPEN_OUTLINE_CLASS = `${CLASS_PREFIX}open-outline`;
  var HANDLE_PX = 11;
  var NOTE_OPACITY_VAR = "--text-anywhere-note-opacity";
  var NOTE_COLOR_VAR = "--text-anywhere-note-color";
  var NOTE_OWN_COLOR_VAR = "--text-anywhere-own-color";
  var RECTANGLE_CLASS = `${CLASS_PREFIX}selection-rectangle`;
  var TRAY_CLASS = `${CLASS_PREFIX}tray`;
  var SLIDERS_CLASS = `${CLASS_PREFIX}sliders`;
  var SLIDER_ROW_CLASS = `${CLASS_PREFIX}slider`;
  var SLIDER_ROWS_CLASS = `${CLASS_PREFIX}slider-rows`;
  var HIDE_ALL_CLASS = `${CLASS_PREFIX}hide-all`;
  var HIDDEN_CLASS = `${CLASS_PREFIX}hidden`;
  var SIZE_SLIDER = `${CLASS_PREFIX}size`;
  var OPACITY_SLIDER = `${CLASS_PREFIX}opacity`;
  var SIZE_LABEL = "Size";
  var OPACITY_LABEL = "Opacity";
  var COLORS_STYLE_ID = `${CLASS_PREFIX}colors`;
  var PANEL_STYLE_ID = `${CLASS_PREFIX}style`;
  var TOOL_BUTTON_STYLE_ID = `${CLASS_PREFIX}button-style`;
  var OK_LABEL = "OK";
  var HIT_MARGIN_PX = 4;
  var TEXT_KIND = "text";
  var OLD_KINDS = ["stroke", "shape"];
  var TEXT_GLYPH = '<path d="M8 16.5l4-8 4 8M9.5 14h5"/>';
  var STICKY_NOTE = '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/><path d="M8 9h8M8 13h5"/>';
  var BUTTON_ICON = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${STICKY_NOTE}</svg>`;
  var BACKGROUND_PAD_X = 0.35;
  var BACKGROUND_PAD_Y = 0.15;
  var BACKGROUND_RADIUS = 0.3;
  var BOX_SHAPE_CSS = `padding: ${BACKGROUND_PAD_Y}em ${BACKGROUND_PAD_X}em; border-radius: ${BACKGROUND_RADIUS}em;`;
  var OUTLINE_EM = { none: 0, thin: 0.07, medium: 0.14 };
  var OUTLINES = Object.keys(OUTLINE_EM);
  var DEFAULT_OUTLINE = "medium";
  var OUTLINE_LABELS = { none: "None", thin: "Thin", medium: "Thick" };
  var readOutline = (saved) => OUTLINES.includes(saved) ? saved : DEFAULT_OUTLINE;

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

  // src/text-anywhere/features.js
  var toolNamesFor = (names, event) => event && event.type === "keydown" && event.eventPhase !== 0 ? names.filter((name) => name !== TOOL_NAME) : names;
  var LETTER_MODE_CLASS = "input-letter";
  var TEXT_KEY = "t";
  var wantsTextTool = (event, { tool, letterMode, dialogOpen, inField }) => typeof event.key === "string" && event.key.toLowerCase() === TEXT_KEY && !hasChord(event) && !event.isComposing && tool !== TOOL_NAME && !letterMode && !dialogOpen && !inField;

  // lib/note-keys.js
  var KEY_PREFIX = "TextAnywhere_";
  var NOTES_PREFIX = KEY_PREFIX + "notes_";
  var INDEX_KEY = KEY_PREFIX + "index";
  var CHANGES_PREFIX = KEY_PREFIX + "changes_";

  // src/text-anywhere/keys.js
  var OLD_KEY_PREFIX = "DrawTool_";
  var COLOR_KEY = KEY_PREFIX + "color";
  var COLORS_KEY = KEY_PREFIX + "colors";
  var WIDTH_KEY = KEY_PREFIX + "width";
  var OUTLINE_KEY = KEY_PREFIX + "outline";
  var OPACITY_KEY = KEY_PREFIX + "opacity";
  var SIZE_SHOWN_KEY = KEY_PREFIX + "sizeShown";
  var OPACITY_SHOWN_KEY = KEY_PREFIX + "opacityShown";
  var BACKGROUND_KEY = KEY_PREFIX + "background";
  var BOX_KEY = KEY_PREFIX + "box";
  var FRAME_KEY = KEY_PREFIX + "frame";
  var FONT_KEY = KEY_PREFIX + "font";
  var OLD_NOTES_PREFIX = OLD_KEY_PREFIX + "drawing_";
  var RESTARTED_PREFIX = KEY_PREFIX + "restarted_";
  var notesKey = (key) => NOTES_PREFIX + key;
  var restartedKey = (key) => RESTARTED_PREFIX + key;
  var changesKey = (key) => CHANGES_PREFIX + key;
  var oldKey = (key) => {
    if (key.startsWith(NOTES_PREFIX)) return OLD_NOTES_PREFIX + key.slice(NOTES_PREFIX.length);
    return OLD_KEY_PREFIX + key.slice(KEY_PREFIX.length);
  };
  var newKey = (key) => key.startsWith(OLD_KEY_PREFIX) ? KEY_PREFIX + key.slice(OLD_KEY_PREFIX.length) : key;
  var withNewKeys = (data) => Object.fromEntries(Object.entries(data).filter(([key]) => newKey(key) === key || !Object.hasOwn(data, newKey(key))).map(([key, value]) => [newKey(key), value]));

  // lib/panel.js
  var TRAY_COLOR = "#efeaf4";
  var PANEL_BUTTON_REM = 4;
  var COLOR_BUTTON_REM = 2.5;
  var PANEL_BUTTON_MARGIN_REM = 0.15;
  var PANEL_CELL_REM = rem(PANEL_BUTTON_REM + 2 * PANEL_BUTTON_MARGIN_REM);
  var COLOR_CELL_REM = rem(COLOR_BUTTON_REM + 2 * PANEL_BUTTON_MARGIN_REM);
  var PANEL_HEIGHT_REM = 4 * PANEL_CELL_REM;
  var PANEL_COLUMNS = 3;
  var COLOR_ROWS = 3;
  var CONTROLS_ROW = COLOR_ROWS + 1;
  var SLIDERS_ROW = CONTROLS_ROW + 1;
  var CONTROLS_GAP_REM = 0.75;
  var TRAY_RADIUS_PX = 14;
  var SELECTED_RING_PX = 3;
  var PICKER_INSET_PX = 4;
  var PRESS_SCALE = 0.97;
  var PRESS_MS = 120;
  var TRAY_REACH_REM = 0.25;
  var TRAY_PADDING_REM = 0.4;
  var TRAY_TOP_REM = rem(CONTROLS_GAP_REM + PANEL_BUTTON_MARGIN_REM - TRAY_PADDING_REM);
  function panelCss({ panel, colorButton, controlButtons, pressButtons, tray, sliders, sliderRow, picker, wedgeSlider, fadeSlider }) {
    const rows = [[1, 2, 3, COLOR_ROWS], [7, 8, 9, 1]];
    const pressable = [`${panel} ${colorButton}`, controlButtons, ...pressButtons ? [pressButtons] : []].join(", ");
    const pressed = `:is(${pressable}):active`;
    return [
      `${panel} { display: grid !important; grid-template-columns: repeat(${PANEL_COLUMNS}, ${PANEL_CELL_REM}rem); grid-template-rows: repeat(${COLOR_ROWS}, ${COLOR_CELL_REM}rem) ${rem(CONTROLS_GAP_REM + PANEL_CELL_REM)}rem 1fr; height: ${PANEL_HEIGHT_REM}rem !important; padding: 0 !important; box-sizing: border-box; justify-items: center; align-items: center; position: relative; }`,
      `${panel} > .button-row { display: contents !important; }`,
      `${panel} button[data-key="0"], ${panel} button[data-control="delete"] { display: none !important; }`,
      // Each color button keeps `position: relative`, since its color line is its `::after`.
      `${panel} ${colorButton} { position: relative; width: ${PANEL_BUTTON_REM}rem !important; height: ${COLOR_BUTTON_REM}rem !important; min-width: 0 !important; margin: ${PANEL_BUTTON_MARGIN_REM}rem !important; }`,
      // The selected color keeps a white face and takes a ring, since a dark color vanishes on SudokuPad's purple fill. An inset shadow takes no room, so no button moves.
      `${panel} ${colorButton}.current { background-color: #fff; box-shadow: inset 0 0 0 ${SELECTED_RING_PX}px ${SUDOKUPAD_PURPLE}; }`,
      `${panel} .${picker} input { width: calc(${PANEL_BUTTON_REM}rem - ${2 * PICKER_INSET_PX}px); height: calc(${COLOR_BUTTON_REM}rem - ${2 * PICKER_INSET_PX}px); }`,
      `${controlButtons} { grid-row: ${CONTROLS_ROW}; align-self: end; position: relative; z-index: 1; display: flex; align-items: center; justify-content: center; width: ${PANEL_BUTTON_REM}rem; height: ${PANEL_BUTTON_REM}rem; min-height: 0; margin: ${PANEL_BUTTON_MARGIN_REM}rem; padding: 0; background-color: var(--body-bg); color: ${SUDOKUPAD_PURPLE}; }`,
      `.${tray} { grid-row: ${CONTROLS_ROW} / ${SLIDERS_ROW + 1}; grid-column: 1 / ${PANEL_COLUMNS + 1}; position: absolute; inset: 0; z-index: 0; margin: ${TRAY_TOP_REM}rem -${TRAY_REACH_REM}rem 0; background: ${TRAY_COLOR}; border-radius: ${TRAY_RADIUS_PX}px; }`,
      // Firefox's hit test misses a pixel along the left and top edges the tray is drawn on, and one or two inside its corners, so a press there would land behind it. The tray's own area reaches a pixel further.
      `.${tray}::before { content: ''; position: absolute; inset: -1px 0 0 -1px; border-radius: inherit; }`,
      // With no sliders the tray ends under the controls, as far past their margin as the other sides: an absolutely placed box needs its end line, or it runs to the panel's edge.
      `${panel}:not(:has(.${sliders})) .${tray} { grid-row: ${CONTROLS_ROW} / ${SLIDERS_ROW}; margin-bottom: -${rem(TRAY_PADDING_REM - PANEL_BUTTON_MARGIN_REM)}rem; }`,
      // SudokuPad's Keypad Flipped swaps the first and third rows of colors with a transform on each `.button-row`, which has no box here, so the rows are swapped by grid row.
      ...rows.flatMap(([a, b, c, row]) => [a, b, c].map((key) => `.setting-flipkeypad ${panel} button[data-key="${key}"] { grid-row: ${row} / span 1; }`)),
      `.${sliders} { grid-row: ${SLIDERS_ROW}; grid-column: 1 / ${PANEL_COLUMNS + 1}; justify-self: stretch; align-self: stretch; position: relative; z-index: 1; box-sizing: border-box; margin: ${PANEL_BUTTON_MARGIN_REM}rem ${PANEL_BUTTON_MARGIN_REM}rem ${TRAY_PADDING_REM}rem; }`,
      `${pressable} { transition: transform ${PRESS_MS}ms ease-out; }`,
      `${pressed} { transform: scale(${PRESS_SCALE}); }`,
      `@media (prefers-reduced-motion: reduce) { ${pressable} { transition: none; } ${pressed} { transform: none; } }`,
      `.${sliders} { padding: 0 0.8rem; display: flex; flex-direction: column; justify-content: space-evenly; color: ${SUDOKUPAD_PURPLE}; }`,
      ...sliderCss({ sliderRow, wedgeSlider, fadeSlider })
    ];
  }
  var SETTINGS_ICON_VIEWBOX = "-1.51 -2.63 27.882 27.882";
  var SETTINGS_ICON = '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>';
  var SETTINGS_ICON_SVG = `<svg viewBox="${SETTINGS_ICON_VIEWBOX}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SETTINGS_ICON}</svg>`;
  var SLIDER_STEP_KEYS = { "+": 1, "=": 1, "-": -1 };
  var steppedSlider = ({ min, max, step }, value, direction) => Math.min(max, Math.max(min, value + direction * step));
  var onSliderStep = ({ min, max, step }, value) => typeof value === "number" && value >= min && value <= max && Number.isInteger((value - min) / step);
  var savedSliderValue = (range, data) => onSliderStep(range, data) ? data : void 0;
  var sliderReadout = ({ unit = "" }, value) => `${value}${unit}`;
  var HELD_REPEAT_MS = 300;
  var HELD_RAMP_MS = 1500;
  var HELD_TICK_MS = 50;
  var HELD_SLIDER_MAX_STEPS = 4;
  function heldRamp(heldMs, from, to) {
    if (heldMs < HELD_REPEAT_MS) return 0;
    return Math.round(from + (to - from) * Math.min(1, (heldMs - HELD_REPEAT_MS) / HELD_RAMP_MS));
  }
  var heldSliderSteps = (heldMs) => heldRamp(heldMs, 1, HELD_SLIDER_MAX_STEPS);
  function sliderKeyHold(onTick) {
    let hold = null;
    const stop = () => {
      clearInterval(hold?.timer);
      hold = null;
    };
    return {
      stop,
      press(code, direction) {
        stop();
        hold = { code, direction, start: Date.now(), timer: setInterval(() => onTick(hold), HELD_TICK_MS) };
      },
      release(code) {
        if (hold?.code === code) stop();
      }
    };
  }

  // src/text-anywhere/markdown.js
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
  function inCode(text, at, typing) {
    const lineStart = at === 0 ? 0 : text.lastIndexOf("\n", at - 1) + 1;
    const lines = text.slice(0, at).split("\n");
    if (lineKinds(lines).pop() === "code") return true;
    const lineEnd = text.indexOf("\n", lineStart);
    const { spans, open } = codeSpans(text.slice(lineStart, lineEnd === -1 ? text.length : lineEnd));
    const index = at - lineStart;
    return typing && open !== -1 && index > open || spans.some(([start, end]) => index > start && index < end);
  }
  function toggledCheck(text, index) {
    return text.split("\n").map((line, i) => i === index ? line.replace(CHECK_MARK, (mark, indent, dash = "", state) => `${indent}${dash}[${isTicked(state) ? " " : "x"}]${mark.endsWith(" ") ? " " : ""}`) : line).join("\n");
  }
  var SYMBOLS = { "->": "\u2192", "<-": "\u2190", "!=": "\u2260", "<=": "\u2264", ">=": "\u2265", sum: "\u03A3" };
  var SYMBOL_PATTERN = /->|<-|!=|<=|>=|\bsum\b/g;
  var closedSymbols = (text) => inCode(text, text.length - 1, false) ? text : text.replace(/\bsum$/, SYMBOLS.sum);
  var closedText = (typed) => typed.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").replace(/^\n+|\n+$/g, "");
  function symbolJustTyped(text, caret) {
    for (const found of text.slice(0, caret).matchAll(SYMBOL_PATTERN)) {
      const end = found.index + found[0].length;
      if (inCode(text, end - 1, true)) continue;
      if (end === caret && found[0] !== "sum") return { start: found.index, end, symbol: SYMBOLS[found[0]] };
      if (end === caret - 1 && found[0] === "sum") return { start: found.index, end, symbol: SYMBOLS.sum };
    }
    return null;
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
  function rawOffset(raw, shown, index) {
    let cursor = 0;
    for (let i = 0; i < Math.min(index, shown.length); i++) {
      const found = raw.indexOf(shown[i], cursor);
      if (found !== -1) cursor = found + 1;
    }
    if (index >= shown.length) return raw.length;
    const next = raw.indexOf(shown[index], cursor);
    return next === -1 ? cursor : next;
  }

  // src/text-anywhere/geometry.js
  var roundToTenth = (value) => Math.round(value * 10) / 10;
  var cross = ([ax, ay], [bx, by], [cx, cy]) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  var segmentsCross = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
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
  function noteBox(note, outline) {
    const box = textRect(note);
    const [padX, padY] = notePadding(note, outline);
    return { left: box.left - padX, right: box.right + padX, top: box.top - padY, bottom: box.bottom + padY };
  }
  var inBox = ([x, y], box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  var grownBox = (box, margin) => ({ left: box.left - margin, right: box.right + margin, top: box.top - margin, bottom: box.bottom + margin });
  var noteAtPoint = (boxes, point, margin) => boxes.findLastIndex((box) => inBox(point, grownBox(box, margin)));
  function notesTouched(notes, [ax, ay], [bx, by], outline) {
    const [left, right, top, bottom] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)];
    return notes.flatMap((note, i) => {
      const box = noteBox(note, outline);
      return box.left <= right && box.right >= left && box.top <= bottom && box.bottom >= top ? [i] : [];
    });
  }
  function touchesBox(box, from, to) {
    if (inBox(from, box) || inBox(to, box)) return true;
    const corners = [[box.left, box.top], [box.right, box.top], [box.right, box.bottom], [box.left, box.bottom]];
    return corners.some((corner, i) => segmentsCross(from, to, corner, corners[(i + 1) % 4]));
  }
  var roundPoint = ([x, y]) => [rem(x), rem(y)];
  function placedNote(note, point, board) {
    const { at, fixed, ...rest } = note;
    return { ...rest, at: roundPoint(board.toBoard(point)) };
  }
  var SHOWN_AT = /* @__PURE__ */ Symbol("shown at");
  var storedPoint = (note) => note.fixed ?? note.at;
  var drawnPoint = (note) => {
    const stored = storedPoint(note);
    return note[SHOWN_AT]?.from === stored ? note[SHOWN_AT].point : stored;
  };
  function boardView(note, toBoard) {
    if (note.fixed) return { ...note, at: toBoard(drawnPoint(note)) };
    return drawnPoint(note) === note.at ? note : { ...note, at: drawnPoint(note) };
  }
  var screenPoint = (note, toScreen) => note.fixed ? drawnPoint(note) : toScreen(drawnPoint(note));
  function noteScreenBox(note, map, outline) {
    const box = noteBox(boardView(note, map.toBoard), outline);
    const [left, top] = map.toScreen([box.left, box.top]);
    const [right, bottom] = map.toScreen([box.right, box.bottom]);
    return { left, right, top, bottom };
  }
  function noteMiddle(note, map, outline) {
    const { left, right, top, bottom } = noteScreenBox(note, map, outline);
    return [(left + right) / 2, (top + bottom) / 2];
  }
  var REACH_MARGIN_PX = 1;
  var PIXEL_SNAP_EPSILON_PX = 5e-3;
  function reachablePoint([x, y], [width, height], win) {
    if (win.right <= win.left || win.bottom <= win.top) return [x, y];
    const clamp = (value, low, high) => low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value));
    const [spanX, spanY] = [width / 2 + REACH_MARGIN_PX, height / 2 + REACH_MARGIN_PX];
    return [clamp(x, win.left + spanX, win.right - spanX), clamp(y, win.top + spanY, win.bottom - spanY)];
  }
  var CORNERS = { topLeft: [-1, -1], topRight: [1, -1], bottomLeft: [-1, 1], bottomRight: [1, 1] };
  function resizedNote(note, anchor, point, board, corner, autoSize) {
    const box = [0, 1].map((i) => roundToTenth(Math.max(GRABBABLE_EM * note.size, Math.min(MIN_BOX_EM[i] * note.size, autoSize[i]), corner[i] * (point[i] - anchor[i]) / board.scale)));
    const topLeft = [0, 1].map((i) => corner[i] < 0 ? anchor[i] - box[i] * board.scale : anchor[i]);
    const { at, fixed, ...rest } = note;
    return { ...rest, box, at: roundPoint(board.toBoard(topLeft)) };
  }
  function autoSized(note) {
    const { box, ...rest } = note;
    return rest;
  }
  var isClick = (points) => points.every(([x, y]) => Math.hypot(x - points[0][0], y - points[0][1]) <= CLICK_SLOP);
  var isSmallRectangle = (points) => {
    const [[ax, ay], [bx, by]] = [points[0], points[points.length - 1]];
    return Math.abs(bx - ax) < RECTANGLE_CLICK_PX && Math.abs(by - ay) < RECTANGLE_CLICK_PX;
  };
  var isNumber = (value) => typeof value === "number" && Number.isFinite(value);

  // src/text-anywhere/note-look.js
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
  var noteBackdrop = (middle, lit) => inBox(middle, lit) ? PAGE_BACKGROUND : MARGIN_COLOR;
  var MIN_CONTRAST = 4.5;
  function readableShade(own, behind) {
    const [ink, ground] = [own, behind].map(parseColor);
    if (!ink || !ground || contrastRatio(ink, ground) >= MIN_CONTRAST) return null;
    return shadeToContrast(ink, ground, MIN_CONTRAST, false);
  }
  function offBoardInk(own, behind, isDefaultColor = false) {
    const [ink, light, ground] = [own, LIGHT_TEXT, behind].map(parseColor);
    const isDefault = isDefaultColor && ink && toHex(ink) === DEFAULT_INK;
    if (isDefault && ground && contrastRatio(light, ground) >= MIN_CONTRAST) return LIGHT_TEXT;
    return readableShade(own, behind);
  }
  function shadedAgainst({ bg }, boxColor, { ink, page, light }) {
    if (!page) return null;
    if (!bg) return page;
    return Object.hasOwn(BOXES, boxColor) ? BOXES[boxColor].ground({ ink, page, light }) : boxColor;
  }
  function tintGround({ ink, light }) {
    const [own, ground] = [ink, light].map(parseColor);
    if (!own || !ground) return null;
    return toHex(own.map((channel, i) => channel * BOX_TINT_PERCENT / 100 + ground[i] * (1 - BOX_TINT_PERCENT / 100)));
  }
  function savedColorNumber(value) {
    const n = typeof value === "string" && /^[0-9]$/.test(value) ? Number(value) : value;
    return Number.isInteger(n) && n >= 1 && n <= NOTE_COLOR_COUNT ? n : void 0;
  }
  var readColor = (saved) => savedColorNumber(saved) ?? DEFAULT_COLOR;
  var readWidth = (saved) => savedSliderValue(WIDTH_RANGE, saved) ?? DEFAULT_WIDTH;
  var readFlag = (saved) => saved === true;
  var readBackground = readFlag;
  var BOXES = {
    page: { label: "Page", fill: (_noteColor, backdrop) => backdrop, ground: ({ page }) => page },
    white: { label: "White", fill: () => BOX_WHITE, ground: () => null },
    yellow: { label: "Yellow", fill: () => BOX_YELLOW, ground: () => null },
    tint: { label: "Tint", fill: (noteColor) => `color-mix(in srgb, ${noteColor} ${BOX_TINT_PERCENT}%, ${PAGE_BACKGROUND})`, ground: tintGround }
  };
  var BOX_PRESETS = Object.fromEntries(Object.entries(BOXES).map(([name, { label }]) => [name, label]));
  var BOX_CUSTOM = "custom";
  var BOX_CUSTOM_LABEL = "Own";
  var BOX_WHITE = "#ffffff";
  var DEFAULT_BOX_COLOR = "page";
  var BOX_YELLOW = "#fff4b0";
  var BOX_TINT_PERCENT = 15;
  var readBoxColor = (saved) => Object.hasOwn(BOX_PRESETS, saved) ? saved : savedHex(saved) ?? DEFAULT_BOX_COLOR;
  var boxChoice = (setting) => Object.hasOwn(BOX_PRESETS, setting) ? setting : BOX_CUSTOM;
  var boxFill = (setting, noteColor, backdrop = PAGE_BACKGROUND) => Object.hasOwn(BOXES, setting) ? BOXES[setting].fill(noteColor, backdrop) : setting;
  var FRAME_COLOR = "#c4c4c4";
  var readFrame = readFlag;
  var frameShadow = (on) => on ? `0 0 0 var(${PIXEL_VAR}, 1px) ${FRAME_COLOR}` : "none";
  var FONT_PROPORTIONAL = "proportional";
  var FONT_FIXED = "fixed";
  var FONTS = { [FONT_PROPORTIONAL]: "Proportional", [FONT_FIXED]: "Fixed width" };
  var DEFAULT_FONT = FONT_PROPORTIONAL;
  var FIXED_FONT_STACK = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
  var readFont = (saved) => Object.hasOwn(FONTS, saved) ? saved : DEFAULT_FONT;
  var noteFontFamily = (font, boardFont) => font === FONT_FIXED ? FIXED_FONT_STACK : boardFont;
  var renderFontChoice = (font) => `<select data-role="font-choice" aria-label="Font">${Object.entries(FONTS).map(([value, label]) => `<option value="${value}"${value === font ? " selected" : ""}>${label}</option>`).join("")}</select>`;
  var HALO_CELL_COLOR = "#8fb8e8";
  var SAMPLE_BOX_STYLE = `display:inline-block;${BOX_SHAPE_CSS}`;
  var FRAME_CHOICES = [["off", "None"], ["on", "Thin gray"]];
  function renderSamplePicks({ outline, box, custom, frame, textColor }) {
    const pickButton = (role, value, label, pressed, sample) => `<button type="button" class="${CLASS_PREFIX}pick" data-role="${role}" data-value="${value}" aria-label="${escapeHtml(label)}" aria-pressed="${pressed}">${sample}<span class="${CLASS_PREFIX}pick-label">${escapeHtml(label)}</span></button>`;
    const row = (title, note, buttons, after = "") => `<div class="${CLASS_PREFIX}section-title">${title}<span class="${CLASS_PREFIX}pick-note">${note}</span></div><div class="${CLASS_PREFIX}pick-row">${buttons.join("")}</div>${after}`;
    const halo = (name) => `<span class="${CLASS_PREFIX}sample" data-cell style="background:${HALO_CELL_COLOR};color:${escapeHtml(textColor)};font-size:20px;text-shadow:${escapeHtml(haloShadow(name, PAGE_BACKGROUND))}">A</span>`;
    const boxed = (fill, framed) => `<span class="${CLASS_PREFIX}sample" style="color:${escapeHtml(textColor)};font-size:18px"><span style="${SAMPLE_BOX_STYLE};background:${escapeHtml(fill)};box-shadow:${frameShadow(framed)}">A=B</span></span>`;
    const choice = boxChoice(box);
    const fillFor = (id) => id === BOX_CUSTOM ? custom : boxFill(id, textColor);
    return row("Halo round the letters", "for notes without a box", OUTLINES.map((name) => pickButton("outline-pick", name, OUTLINE_LABELS[name], outline === name, halo(name)))) + row(
      "Box color",
      "for notes with Background on",
      [...Object.keys(BOX_PRESETS), BOX_CUSTOM].map((id) => pickButton("box-pick", id, BOX_PRESETS[id] ?? BOX_CUSTOM_LABEL, choice === id, boxed(fillFor(id), frame))),
      choice === BOX_CUSTOM ? `<input type="color" class="${CLASS_PREFIX}swatch" data-role="box-custom" value="${escapeHtml(custom)}" aria-label="Own box color" title="Own box color">` : ""
    ) + row(
      "Box border",
      "the line round a note with a box",
      FRAME_CHOICES.map(([value, label]) => pickButton("frame-pick", value, label, frame === (value === "on"), boxed(fillFor(choice), value === "on")))
    );
  }
  var TEXT_SIZE_PER_WIDTH = 2;
  var TEXT_SIZE_BASE = 8;
  var textSizeFor = (width) => TEXT_SIZE_PER_WIDTH * width + TEXT_SIZE_BASE;
  var REFERENCE_GRID = 9;
  var gridRatio = (gridSize) => (gridSize > 0 ? gridSize : REFERENCE_GRID) / REFERENCE_GRID;
  function widthRange(gridSize) {
    const ratio = gridRatio(gridSize);
    const wholeSize = (size) => Math.floor(size * ratio + 1e-9);
    return {
      min: ratio < 1 ? widthFor(wholeSize(textSizeFor(MIN_WIDTH))) : MIN_WIDTH,
      max: ratio > 1 ? widthFor(wholeSize(textSizeFor(MAX_WIDTH))) : MAX_WIDTH,
      step: WIDTH_STEP
    };
  }
  var sizeStep = (width, direction, gridSize = REFERENCE_GRID) => steppedSlider(widthRange(gridSize), width, direction);
  var snapped = ({ min, max, step }, width) => Math.min(max, Math.max(min, min + Math.round((width - min) / step) * step));
  var gridScaledWidth = (width, ratio, gridSize) => snapped(widthRange(gridSize), widthFor(textSizeFor(width) * ratio));
  var newNoteWidth = (width, gridSize) => gridScaledWidth(width, gridRatio(gridSize), gridSize);
  var nextNoteWidth = (noteWidth, gridSize) => gridScaledWidth(noteWidth, 1 / gridRatio(gridSize), REFERENCE_GRID);
  function nextWidthRange(gridSize) {
    const { min, max, step } = widthRange(gridSize);
    return { min: Math.max(min, newNoteWidth(MIN_WIDTH, gridSize)), max: Math.min(max, newNoteWidth(MAX_WIDTH, gridSize)), step };
  }
  function nextNoteStep(width, direction, gridSize) {
    const range = nextWidthRange(gridSize);
    const shown = (value) => Math.min(range.max, Math.max(range.min, newNoteWidth(nextNoteWidth(value, gridSize), gridSize)));
    const from = shown(width);
    for (let next = width + direction * range.step; next >= range.min - range.step && next <= range.max + range.step; next += direction * range.step) {
      if (shown(next) !== from) return shown(next);
    }
    return from;
  }
  var steppedNote = (note, direction, gridSize) => ({ ...note, size: textSizeFor(sizeStep(widthFor(note.size), direction, gridSize)) });
  var widthFor = (size) => (size - TEXT_SIZE_BASE) / TEXT_SIZE_PER_WIDTH;
  var noteOpacityPercent = (note) => note.opacity ?? DEFAULT_OPACITY;
  var noteOpacity = (note) => noteOpacityPercent(note) / 100;
  var readOpacity = (saved) => savedSliderValue(OPACITY_RANGE, saved) ?? DEFAULT_OPACITY;
  var noteColorCss = (n) => `var(${colorVar(n)}, var(--puzzle-pencolor-${n}))`;
  function noteStyle(note, [x, y], scale, backdrop, look, ink = noteColorCss(note.color)) {
    const px = (units) => `${roundToTenth(units * scale)}px`;
    const [width, height] = note.box ? note.box.map(px) : ["", ""];
    const limit = note.box ? "none" : "";
    const pad = notePadding(note, look.outline);
    const [padX, padY] = pad.map(px);
    const own = noteColorCss(note.color);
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
  var saveIndexed = (store, kind, puzzle, value) => writeAt(store, kind, readKeptIndex(store, kind), puzzle, dataKeyOf(kind, puzzle), value, (key, data) => saveEnveloped(store, key, data));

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
  var storedColorSet = ({ colors, preset }) => preset === CUSTOM ? { ...colors } : { ...colors, preset };
  var storedColorPicks = (set, pens, saved) => storedColorSet({
    colors: { ...(saved ?? set).colors, ...Object.fromEntries([...pens].map((n) => [n, set.colors[Number(n)]])) },
    preset: set.preset
  });
  function editedColorSet(set, pen, value) {
    if (!PEN_COLOR_NUMBERS.map(String).includes(String(pen))) throw new RangeError(`color-set: ${pen} is not a color number`);
    const hex = hexColor(value);
    if (!hex) throw new RangeError(`color-set: ${value} is not a color`);
    return { colors: { ...set.colors, [pen]: hex }, preset: CUSTOM, missing: set.missing.filter((n) => String(n) !== String(pen)), fromPreset: set.fromPreset };
  }
  function pastedColorSet(data, presets) {
    const set = savedColorSet(data, presets);
    return set && PEN_COLOR_NUMBERS.every((n) => !(n in data) || savedHex(data[n])) ? storedColorSet(set) : void 0;
  }
  function copiedColorSet(data, presets) {
    const set = savedColorSet(data, presets);
    return set ? storedColorSet(set) : void 0;
  }
  function presetColorSet(preset, pages, readCell) {
    const { colors, missing } = paletteColors(preset, pages, readCell);
    return { colors: { ...colors }, preset, missing, fromPreset: preset };
  }
  function copiedSettingsWithColors(rows, store, colorsKey, presets) {
    const copied = copiedTable(rows, store);
    const colors = copiedColorSet(store.getData(colorsKey), presets);
    if (colors) copied[colorsKey] = colors;
    return JSON.stringify(copied);
  }
  var colorSetCss = (colors, varOf) => [":root:root {", ...PEN_COLOR_NUMBERS.map((n) => `  ${varOf(n)}: ${colors[n]};`), "}"].join("\n");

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
  var readPenColor = (n) => readRootColor(`--puzzle-pencolor-${n}`);
  var readCellColor = (key) => readRootColor(`--cell-color-${key}`);

  // src/text-anywhere/saved-looks.js
  var PRESET_LABELS = {
    [CUSTOM]: "Custom",
    [PEN_PRESET]: "Pen colors",
    ...PALETTE_PRESET_LABELS
  };
  var NOTE_PRESETS = [PEN_PRESET, ...PAGE_PRESETS, SUDOKUPAD_PRESET];
  var copiedPenColors = (readPen) => Object.fromEntries(PEN_COLOR_NUMBERS.map((n) => [n, hexColor(readPen(n)) ?? SUDOKUPAD_PEN_COLORS[n]]));
  var penColorSet = (readPen) => ({ colors: copiedPenColors(readPen), preset: PEN_PRESET, missing: (
    /** @type {number[]} */
    []
  ), fromPreset: (
    /** @type {string | null} */
    null
  ) });
  var readNoteColorSet = (saved) => savedColorSet(saved, NOTE_PRESETS);
  var dialogPalette = (presetsOff) => presetsOff ? { pages: [], note: "" } : readPalettePages(SCRIPT_ID);
  var presetOptions = (pageCount) => [PEN_PRESET, ...paletteOptions(pageCount)];
  var noteColorSet = (preset, pages, readCell, readPen) => preset === PEN_PRESET ? { ...penColorSet(readPen), fromPreset: PEN_PRESET } : presetColorSet(preset, pages, readCell);
  var startColorSet = (pages, readCell, readPen) => noteColorSet(pages.length ? START_PRESET : PEN_PRESET, pages, readCell, readPen);
  var lookRowOf = (name, key, read, extra) => ({ name, key, read, fallback: read(void 0), ...extra });
  var LOOKS = [
    lookRowOf("width", WIDTH_KEY, (data) => savedSliderValue(WIDTH_RANGE, data), { fallback: DEFAULT_WIDTH }),
    lookRowOf("opacity", OPACITY_KEY, (data) => savedSliderValue(OPACITY_RANGE, data), { fallback: DEFAULT_OPACITY }),
    lookRowOf("sizeShown", SIZE_SHOWN_KEY, savedBoolean, { fallback: true, shows: true }),
    lookRowOf("opacityShown", OPACITY_SHOWN_KEY, savedBoolean, { fallback: true, shows: true }),
    lookRowOf("outline", OUTLINE_KEY, readOutline, { redraws: true }),
    lookRowOf("boxColor", BOX_KEY, readBoxColor, { redraws: true }),
    lookRowOf("frame", FRAME_KEY, readFrame, { redraws: true }),
    lookRowOf("noteFont", FONT_KEY, readFont, { redraws: true })
  ];
  var lookRow = (name) => LOOKS.find((row) => row.name === name);
  function saveLook(store, row, value) {
    if (sameValue(value, row.fallback) && store.getData(oldKey(row.key)) !== null) store.setData(row.key, value);
    else saveRow(store, row, value);
  }
  var readLooks = (store, looks = LOOKS) => (
    /** @type {import('./types.js').NoteLooks} */
    readTable(looks, store)
  );
  var dialogDefaults = () => (
    /** @type {import('./types.js').NoteLooks} */
    tableDefaults(LOOKS)
  );
  var READERS = { [COLORS_KEY]: (data) => pastedColorSet(data, NOTE_PRESETS), ...pasteReaders(LOOKS) };
  var copiedSettings = (store, looks = LOOKS) => copiedSettingsWithColors(looks, store, COLORS_KEY, NOTE_PRESETS);

  // src/text-anywhere/old-keys.js
  function copyOldKey(store, key) {
    if (store.getData(key) !== null) return true;
    const saved = store.getData(oldKey(key));
    if (saved === null) return true;
    store.setData(key, saved);
    return store.getData(key) !== null;
  }
  function copyOldKeys(store) {
    for (const key of [COLOR_KEY, BACKGROUND_KEY, COLORS_KEY, ...tableKeys(LOOKS)]) copyOldKey(store, key);
    if (store.getData(INDEX_KEY) !== null) return;
    let puzzles = [];
    try {
      puzzles = readIndex(store.getData(oldKey(INDEX_KEY)));
    } catch (error) {
      console.warn(`text-anywhere: ${error.message}; the notes it lists stay under ${OLD_KEY_PREFIX} keys only`);
    }
    const copied = puzzles.map((puzzle) => copyOldKey(store, notesKey(puzzle)));
    if (copied.every(Boolean)) copyOldKey(store, INDEX_KEY);
  }
  function hasSavedData(store) {
    const saved = (key) => [key, oldKey(key)].map((name) => store.getData(name)).filter((value) => value !== null);
    if ([COLOR_KEY, BACKGROUND_KEY, COLORS_KEY, ...tableKeys(LOOKS)].some((key) => saved(key).length > 0)) return true;
    return saved(INDEX_KEY).some((value) => {
      try {
        return readIndex(value).length > 0;
      } catch {
        return true;
      }
    });
  }

  // lib/grid-labels-marks.js
  var GRID_LABELS_GROUP_ID = "adjustable-grid-labels";
  var GRID_LABELS_NUMBERS_ID = `${GRID_LABELS_GROUP_ID}-numbers`;
  var GRID_LABELS_FRAME_ID = `${GRID_LABELS_GROUP_ID}-frame`;
  var GRID_LABELS_CLASS_PREFIX = `${GRID_LABELS_GROUP_ID}-`;
  var GRID_LABELS_BAND_CLASS = `${GRID_LABELS_CLASS_PREFIX}band`;
  var GRID_LABELS_NAME_CLASS = `${GRID_LABELS_CLASS_PREFIX}name`;

  // src/text-anywhere/page.js
  var boardSvg = () => Framework.app.svgRenderer.getElem();
  var ABOVE_NOTES = `.dialog-overlay, #appmenu, [role="menu"], #${NOTICE_HOST_ID}`;
  var CONTROLS = `.topbar, ${ABOVE_NOTES}, button, a, input, select, textarea`;
  var isLayoutOnly = (element) => {
    if (element.tagName !== "DIV") return false;
    const style = window.getComputedStyle(element);
    const ownText = [...element.childNodes].some((node) => node.nodeType === window.Node.TEXT_NODE && node.textContent.trim() !== "");
    return !ownText && style.backgroundColor === "rgba(0, 0, 0, 0)" && style.backgroundImage === "none";
  };
  var overControl = (event) => {
    if (!(event.target instanceof window.Element)) return false;
    if (event.target.closest(CONTROLS) !== null) return true;
    const box = event.target.closest(CONTROLS_SELECTOR);
    if (box === null) return false;
    return document.elementsFromPoint(event.clientX, event.clientY).some((element) => box.contains(element) && !isLayoutOnly(element));
  };
  function notesLayer() {
    let layer = document.getElementById(LAYER_ID);
    if (!layer) {
      layer = document.createElement("div");
      layer.id = LAYER_ID;
      document.body.appendChild(layer);
    }
    return layer;
  }
  var eventPoint = (event) => [event.clientX, event.clientY];
  var boardSize = () => Math.max(Framework.app.puzzle.rows, Framework.app.puzzle.cols);
  function boardMap() {
    const svg = boardSvg();
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const through = (matrix) => ([x, y]) => {
      const p = new window.DOMPoint(x, y).matrixTransform(matrix);
      return [p.x, p.y];
    };
    const { left, top, right, bottom } = svg.getBoundingClientRect();
    return { box: { left, top, right, bottom }, lit: litBox() ?? { left, top, right, bottom }, toBoard: through(ctm.inverse()), toScreen: through(ctm), scale: ctm.a, matrix: [ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f] };
  }
  function litBox() {
    const frame = document.getElementById(GRID_LABELS_FRAME_ID);
    if (!frame) return null;
    const { left, top, right, bottom } = frame.getBoundingClientRect();
    return { left, top, right, bottom };
  }
  function applyNoteStyle(element, style) {
    for (const [name, value] of Object.entries(style)) {
      if (name.startsWith("--")) element.style.setProperty(name, value);
      else Object.assign(element.style, { [name]: value });
    }
  }
  var NOTE_ELEMENT = /* @__PURE__ */ Symbol("note element");
  var SCROLL = /* @__PURE__ */ Symbol("scroll");
  var cornerPoint = (box, corner, opposite = false) => [0, 1].map((i) => corner[i] < 0 !== opposite ? [box.left, box.top][i] : [box.right, box.bottom][i]);
  function placeOver(element, { left, top, right, bottom }, offset = [0, 0]) {
    Object.assign(element.style, { left: `${roundToTenth(left + offset[0])}px`, top: `${roundToTenth(top + offset[1])}px`, width: `${roundToTenth(right - left)}px`, height: `${roundToTenth(bottom - top)}px` });
  }
  var cornerCursor = (corner) => corner[0] * corner[1] > 0 ? "nwse-resize" : "nesw-resize";
  function holdCursor(cursor) {
    const root = document.documentElement;
    root.classList.toggle(HELD_CURSOR_CLASS, cursor !== null);
    if (cursor === null) root.style.removeProperty(HELD_CURSOR_VAR);
    else root.style.setProperty(HELD_CURSOR_VAR, cursor);
  }
  function contentBox(element, unit = 1) {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    const pad = (side) => parseFloat(style[`padding${side}`]) * unit;
    return { left: left + pad("Left"), top: top + pad("Top"), right: right - pad("Right"), bottom: bottom - pad("Bottom") };
  }
  var scrollRoom = (element) => element.scrollHeight - element.clientHeight;
  function markScrolling(element) {
    element.classList.toggle(SCROLLS_CLASS, scrollRoom(element) > 1);
  }
  var noteOf = (event) => event.target instanceof window.Element ? event.target.closest(`#${LAYER_ID} .${TEXT_CLASS}`) : null;
  var dialogIsOpen = () => document.querySelector(".dialog") !== null;

  // lib/color-block.js
  var SWATCH_PX = 34;
  var SWATCH_GAP_PX = 4;
  var PICKER_COLUMNS = 3;
  function presetChoices(preset, presets, labels) {
    const option = (id, disabled) => ({ value: id, label: labels[id], selected: id === preset, disabled });
    return [...presets.includes(preset) ? [] : [option(preset, true)], ...presets.map((id) => option(id, false))];
  }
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

  // lib/hold-to-edit.js
  var HOLD_TO_EDIT_MS = 1e3;
  var HOLD_TO_EDIT_SLOP_PX = 10;
  var PICKER_INPUT_REM = 2.4;
  var PICKER_ENTRY_SCALE = 0.95;
  var PICKER_ENTRY_MS = 150;
  function pickerCss(prefix, tool) {
    const panel = `.tool-${tool} .controls-input`;
    const picker = (n) => `${panel} .${prefix}picker[data-key="${n}"]`;
    const rows = PEN_COLOR_NUMBERS.length / PICKER_COLUMNS;
    return [
      `.${prefix}editing .controls-input button[data-key]::after { opacity: 0; }`,
      // The button held to open edit mode is still pressed, and the panel's press shrink (lib/panel.js) would leave it a different size from the rest.
      `.tool-${tool}.${prefix}editing .controls-input button[data-key]:active { transform: none; transition: none; }`,
      `.${prefix}editing .${prefix}picker { position: absolute; inset: 0; z-index: 10; animation: ${prefix}picker-in ${PICKER_ENTRY_MS}ms ease-out; }`,
      `@keyframes ${prefix}picker-in { from { opacity: 0; transform: scale(${PICKER_ENTRY_SCALE}); } }`,
      `@media (prefers-reduced-motion: reduce) { .${prefix}editing .${prefix}picker { animation: none; } }`,
      `.${prefix}editing .${prefix}picker input { position: absolute; inset: 0; margin: auto; width: ${PICKER_INPUT_REM}rem; height: ${PICKER_INPUT_REM}rem; padding: 0; pointer-events: all; }`,
      ...PEN_COLOR_NUMBERS.map((n) => `${picker(n)} { grid-row: ${Math.ceil(n / PICKER_COLUMNS)} / span 1; grid-column: ${(n - 1) % PICKER_COLUMNS + 1} / span 1; }`),
      // SudokuPad's Keypad Flipped swaps the first and third rows of buttons, so each picker follows its button.
      .../** @type {[number[], number][]} */
      [[[1, 2, 3], rows], [[7, 8, 9], 1]].flatMap(([keys, row]) => keys.map((n) => `.setting-flipkeypad ${picker(n)} { grid-row: ${row} / span 1; }`))
    ].join("\n");
  }
  function refreshPickers(prefix, colorOf) {
    document.querySelectorAll(`.${prefix}picker input`).forEach((input) => {
      input.value = colorOf(input.dataset.key);
    });
  }
  function installHoldToEdit({ prefix, tool, label, colorOf, save, guard: runGuarded }) {
    const toolClass = `tool-${tool}`;
    const editing = `${prefix}editing`;
    const pickerClass = `${prefix}picker`;
    const targets = `.${toolClass} .controls-input button[data-key], .${toolClass} .${pickerClass} input`;
    let leaveWatch = null;
    let editPanel = null;
    let releasePress = null;
    function exit() {
      releasePress?.();
      releasePress = null;
      if (leaveWatch) leaveWatch.disconnect();
      leaveWatch = null;
      editPanel.classList.remove(editing);
      editPanel.querySelectorAll(`.${pickerClass}`).forEach((el) => el.remove());
      editPanel = null;
    }
    const endEditMode = () => {
      if (editPanel) exit();
    };
    function enter(panel) {
      const buttons = PEN_COLOR_NUMBERS.map((n) => {
        const button = panel.querySelector(`.controls-input button[data-key="${n}"]`);
        if (!button) throw new Error(`${prefix}hold-to-edit: the ${tool} tool has no button for color ${n}`);
        return button;
      });
      panel.classList.add(editing);
      editPanel = panel;
      releasePress = claimPress();
      buttons.forEach((button, i) => {
        const n = PEN_COLOR_NUMBERS[i];
        button.insertAdjacentHTML("beforebegin", `<div class="${pickerClass}" data-key="${n}"><input type="color" data-key="${n}" value="${escapeHtml(colorOf(String(n)))}" aria-label="${escapeHtml(label)} ${n}"></div>`);
      });
      leaveWatch = new window.MutationObserver(() => {
        if (!panel.classList.contains(toolClass)) exit();
      });
      leaveWatch.observe(panel, { attributes: true, attributeFilter: ["class"] });
    }
    let timer;
    let holdDone = false;
    let pressAt = null;
    const cancel = () => {
      clearTimeout(timer);
      timer = void 0;
      pressAt = null;
    };
    document.addEventListener("pointerdown", (event) => {
      cancel();
      holdDone = false;
      if (editPanel && !editPanel.contains(event.target)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.button === PRIMARY_BUTTON) dropUntilPressEnds(["click"], document);
        endEditMode();
        return;
      }
      const target = (
        /** @type {Element} */
        event.target.closest(targets)
      );
      if (!target) return;
      const panel = target.closest(`.${toolClass}`);
      pressAt = { x: event.clientX, y: event.clientY };
      timer = setTimeout(() => {
        timer = void 0;
        holdDone = true;
        if (!panel.classList.contains(toolClass)) return;
        runGuarded(() => panel.classList.contains(editing) ? exit() : enter(panel));
      }, HOLD_TO_EDIT_MS);
    }, true);
    window.addEventListener("pointermove", (event) => {
      if (pressAt && Math.hypot(event.clientX - pressAt.x, event.clientY - pressAt.y) > HOLD_TO_EDIT_SLOP_PX) cancel();
    }, true);
    window.addEventListener("pointerup", cancel, true);
    window.addEventListener("pointercancel", cancel, true);
    document.addEventListener("contextmenu", (event) => {
      if ((timer !== void 0 || holdDone) && /** @type {Element} */
      event.target.closest(targets)) event.preventDefault();
    }, true);
    window.addEventListener("keydown", (event) => runGuarded(() => {
      if (!editPanel || event.code !== "Escape" && event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      endEditMode();
    }), true);
    window.addEventListener("blur", () => runGuarded(endEditMode));
    document.addEventListener("input", (event) => runGuarded(() => {
      const input = (
        /** @type {HTMLInputElement} */
        event.target
      );
      if (input.matches(`.${pickerClass} input`)) save(input.dataset.key, input.value);
    }));
    return { endEditMode };
  }

  // src/text-anywhere/styles.js
  var LAYER_Z = 20;
  var COLOR_LABEL_REM = 1.7;
  var HIDE_BUTTON_REM = 2.8;
  var HIDE_ICON_REM = 2.2;
  var CONTROL_COLUMNS = { [CLEAR_CLASS]: 1, [BACKGROUND_CLASS]: 2, [SETTINGS_CLASS]: 3 };
  var PANEL = ".tool-textanywhere .controls-input";
  var HIDE_ALL = `${PANEL} button.${HIDE_ALL_CLASS}`;
  var CONTROL_BUTTONS = Object.keys(CONTROL_COLUMNS).map((name) => `${PANEL} button.${name}`).join(", ");
  var hoverShare = (percent) => `color-mix(in srgb, ${SUDOKUPAD_PURPLE} min(100%, calc(${percent}% / var(${NOTE_OPACITY_VAR}))), transparent)`;
  var hoverLook = (outlinePercent, fillPercent) => `outline: 1px solid ${hoverShare(outlinePercent)}; outline-offset: 2px; background-image: linear-gradient(${hoverShare(fillPercent)}, ${hoverShare(fillPercent)});`;
  var IDLE_NOTE = `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}, .${SELECTED_CLASS})`;
  var TOOL_BUTTON_CSS = [
    // SudokuPad's CSS fills the paths in a tool button's icon, which would turn the note into a solid square.
    `#control-${TOOL_NAME} :is(path, circle, rect, ellipse) { fill: none !important; }`,
    // The tool bar is a grid and stock buttons have order 0, so Text Anywhere's stays last whenever another is added.
    `.controls-tool #control-${TOOL_NAME} { order: 1; }`
  ].join("\n");
  var PANEL_CSS = [
    ...panelCss({ panel: PANEL, colorButton: "button.digit", controlButtons: CONTROL_BUTTONS, pressButtons: HIDE_ALL, tray: TRAY_CLASS, sliders: SLIDERS_CLASS, sliderRow: SLIDER_ROW_CLASS, picker: `${CLASS_PREFIX}picker`, wedgeSlider: SIZE_SLIDER, fadeSlider: OPACITY_SLIDER }),
    `${PANEL} button.digit { text-indent: -999em; overflow: hidden; color: transparent; }`,
    `${PANEL} button.digit:not(.current) { background-color: var(--body-bg); }`,
    `${PANEL} button.digit::after { content: "Aa"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-indent: 0; font-size: ${COLOR_LABEL_REM}rem; font-weight: 600; line-height: 1; }`,
    ...PEN_COLOR_NUMBERS.map((n) => `${PANEL} button[data-key="${n}"]::after { color: var(${colorVar(n)}); }`),
    ...Object.entries(CONTROL_COLUMNS).map(([name, column]) => `${PANEL} button.${name} { grid-column: ${column}; }`),
    `:is(.${CLEAR_CLASS}, .${SETTINGS_CLASS}, .${BACKGROUND_CLASS}) svg { width: 2.6rem; height: 2.6rem; }`,
    // SudokuPad's CSS fills every `button svg`, which would turn the icons' lines into blobs.
    `:is(.${CLEAR_CLASS}, .${SETTINGS_CLASS}, ${HIDE_ALL}) :is(path, circle, rect, ellipse), .${BACKGROUND_CLASS} :is(path, circle, rect, ellipse):not(.${BACKGROUND_FILL_CLASS}) { fill: none !important; }`,
    `:is(.${BACKGROUND_CLASS}, ${HIDE_ALL})[aria-pressed="true"] { background-color: ${TRAY_COLOR}; outline: 2px solid ${SUDOKUPAD_PURPLE}; }`,
    `.${SLIDERS_CLASS} { flex-direction: row; align-items: center; gap: 0.4rem; }`,
    `.${SLIDER_ROWS_CLASS} { flex: 1; min-width: 0; align-self: stretch; display: flex; flex-direction: column; justify-content: space-evenly; }`,
    `${HIDE_ALL} { flex: none; display: flex; align-items: center; justify-content: center; width: ${HIDE_BUTTON_REM}rem; height: ${HIDE_BUTTON_REM}rem; min-height: 0; margin: 0; padding: 0; background-color: var(--body-bg); color: ${SUDOKUPAD_PURPLE}; }`,
    `${HIDE_ALL} svg { width: ${HIDE_ICON_REM}rem; height: ${HIDE_ICON_REM}rem; }`,
    // Hidden notes keep their layout, so they measure and come back in place; a hidden element takes no pointer, so none can be hit.
    `#${LAYER_ID}.${HIDDEN_CLASS} { visibility: hidden; }`,
    `.${BACKGROUND_CLASS}[aria-pressed="mixed"] { outline: 2px dashed ${SUDOKUPAD_PURPLE}; }`,
    ...PEN_COLOR_NUMBERS.map((n) => `${PANEL} button[data-key="${n}"] { grid-row: ${Math.ceil(n / PANEL_COLUMNS)} / span 1; grid-column: ${(n - 1) % PANEL_COLUMNS + 1} / span 1; }`),
    pickerCss(CLASS_PREFIX, TOOL_NAME),
    `#${LAYER_ID} { position: fixed; inset: 0; z-index: ${LAYER_Z}; pointer-events: none; overflow: hidden; }`,
    // SudokuPad blurs the board under a dialog opened with `overlayBlur` (`body.overlay-visible .boardsvg > *`), to hide the grid while paused. The notes would give the solve
    // away, so they blur with it and take no pointer.
    `body.overlay-visible #${LAYER_ID} { filter: blur(${DIALOG_BLUR_PX}px); }`,
    `body.overlay-visible #${LAYER_ID} * { pointer-events: none !important; }`,
    // A line as tall as the hit box, so a note's background box is as tall as a digit and covers one under it.
    // SudokuPad sizes every box border-box; a note's sizes are its text's, as its hit box is, with the padding around them.
    `.${TEXT_CLASS} { position: absolute; box-sizing: content-box; line-height: ${LINE_HEIGHT}; white-space: pre-wrap; overflow-wrap: anywhere; width: max-content; max-width: ${BOX_WIDTH_EM}em; max-height: ${roundToTenth(BOX_LINES * LINE_HEIGHT)}em; overflow: hidden; }`,
    // A thin bar whose room is kept whether it shows or not, so the text does not wrap again as it appears.
    // A closed note that scrolls always shows it, in the note's own color, so a solver sees there is more text; it fades with the note.
    // The open box's bar stays out of the way until the pointer is over it.
    `.${TEXT_CLASS}.${SCROLLS_CLASS} { overflow-y: auto; scrollbar-width: thin; scrollbar-color: currentColor transparent; }`,
    `.${TEXT_CLASS}.${TEXT_BOX_CLASS}.${SCROLLS_CLASS} { scrollbar-color: transparent transparent; }`,
    `.${TEXT_CLASS}.${TEXT_BOX_CLASS}.${SCROLLS_CLASS}:hover { scrollbar-color: currentColor transparent; }`,
    // Under every other tool a press or move over a note goes to what lies under it. Under this one an idle note shows a faint outline and fill on hover, so a click reads as
    // selecting it, not starting a new note. Each share is divided by the note's opacity (capped at all of it), so a faded note's cue stays as visible as the note.
    // The fill is a background image because the note's inline background color, empty or its box, wins over any stylesheet color.
    `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}) { pointer-events: auto; cursor: move; }`,
    // The outline is there and clear until the pointer comes, so its color is what fades in.
    `${IDLE_NOTE} { outline: 1px solid transparent; outline-offset: 2px; }`,
    `${IDLE_NOTE}:is(:hover, .${HOVERED_CLASS}) { ${hoverLook(35, 4)} }`,
    `.${TEXT_BOX_CLASS}.${EMPTY_CLASS} { min-width: 1em; outline: 1px solid color-mix(in srgb, currentColor 30%, transparent); }`,
    `html.${HELD_CURSOR_CLASS}, html.${HELD_CURSOR_CLASS} * { cursor: var(${HELD_CURSOR_VAR}) !important; }`,
    `@media ${MOTION_OK} {`,
    `  ${IDLE_NOTE}:is(:hover, .${HOVERED_CLASS}) { transition: outline-color ${FADE_IN_MS}ms ${FADE_IN_EASE}; }`,
    `  .${HANDLE_CLASS} { transition: opacity ${FADE_IN_MS}ms ${FADE_IN_EASE}; }`,
    "}",
    `.${HANDLE_CLASS}.${ENTERING_CLASS} { opacity: 0; }`,
    `.${CHECK_CLASS} { display: inline-block; box-sizing: border-box; width: 0.8em; height: 0.8em; border: 2px solid currentColor; border-radius: 3px; vertical-align: -0.05em; position: relative; }`,
    `.${CODE_CLASS} { font-family: ${FIXED_FONT_STACK}; font-size: 0.9em; background: color-mix(in srgb, currentColor 15%, transparent); border-radius: 0.25em; padding: 0.05em 0.25em; box-decoration-break: clone; -webkit-box-decoration-break: clone; }`,
    // A struck run is a stacking context of its own, so its lines paint with it: a note drawn later still covers them.
    `.${STRIKE_CLASS} { isolation: isolate; }`,
    `.${STRIKE_PIECE_CLASS} { position: relative; }`,
    `.${STRIKE_PIECE_CLASS}::after { content: ''; position: absolute; left: 0; right: 0; top: 52%; height: 0.07em; background: currentColor; }`,
    `.${CODE_BLOCK_CLASS} { display: block; ${BOX_SHAPE_CSS} }`,
    `.${CHECK_DONE_CLASS}::after { content: ''; position: absolute; left: 0.2em; top: -0.1em; width: 0.25em; height: 0.5em; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(45deg); }`,
    `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}) .${CHECK_CLASS} { cursor: pointer; }`,
    `:is(.${BOARD_NOTES_CLASS}, .${SCREEN_NOTES_CLASS}) { position: absolute; left: 0; top: 0; transform-origin: 0 0; }`,
    // The outline is a box of its own in the layer, since a note's opacity would fade an outline drawn on the note itself.
    `.${SELECTION_CLASS} { position: absolute; box-sizing: border-box; pointer-events: none; outline: ${SELECTION_OUTLINE_PX}px solid ${SUDOKUPAD_PURPLE}; outline-offset: ${SELECTION_OFFSET_PX}px; }`,
    `.${GUIDE_CLASS} { position: absolute; background: color-mix(in srgb, ${SUDOKUPAD_PURPLE} 35%, transparent); pointer-events: none; }`,
    `.${SELECTION_CLASS}.${OPEN_OUTLINE_CLASS} { outline-width: 1px; outline-offset: 1px; }`,
    `.${NUDGING_CLASS} :is(.${SELECTION_CLASS}, .${HANDLE_CLASS}) { visibility: hidden; }`,
    `.${RECTANGLE_CLASS} { position: absolute; box-sizing: border-box; border: 1px solid ${SUDOKUPAD_PURPLE}; background: color-mix(in srgb, ${SUDOKUPAD_PURPLE} 6%, transparent); }`,
    `.${HANDLE_CLASS} { position: absolute; box-sizing: border-box; width: ${HANDLE_PX}px; height: ${HANDLE_PX}px; background: ${SUDOKUPAD_PURPLE}; border: 2px solid #fff; border-radius: 2px; box-shadow: 0 0 0 1px ${SUDOKUPAD_PURPLE}, 0 1px 3px rgb(0 0 0 / .3); pointer-events: auto; }`,
    `.${TEXT_BOX_CLASS} { pointer-events: auto; min-width: 0.3em; cursor: text; }`,
    // The note's color is a property of its own because a selection's `currentColor` stays the color before a recolor. The browser's blue would hide the text, so a selection is the note's color at low opacity, with no halo.
    `.${TEXT_BOX_CLASS}::selection { background: color-mix(in srgb, var(${NOTE_COLOR_VAR}) ${SELECTION_TINT_PERCENT}%, transparent); text-shadow: none; }`,
    TOOL_BUTTON_CSS
  ].join("\n");

  // src/text-anywhere/note-view.js
  function createNoteView({ state }) {
    const penColors = /* @__PURE__ */ new Map();
    const penColor = (n) => {
      if (penColors.has(n)) return penColors.get(n);
      const color = readPenColor(n);
      if (color) penColors.set(n, color);
      return color;
    };
    const forgetPenColors = () => penColors.clear();
    const backdropOf = (note, map, offset = [0, 0]) => noteBackdrop(noteMiddle(note, map, state.look.outline).map((v, i) => v + offset[i]), map.lit);
    function noteInk(note, backdrop) {
      const css = noteColorCss(note.color);
      if (backdrop !== MARGIN_COLOR) return css;
      const page = darkPageColor();
      if (!page) return css;
      const ink = state.colorSet ? state.colorSet.colors[note.color] : penColor(note.color);
      const light = window.getComputedStyle(document.body).getPropertyValue(BODY_BG_VAR).trim() || BOX_WHITE;
      const behind = shadedAgainst(note, state.look.boxColor, { ink, page, light });
      if (!behind) return css;
      return offBoardInk(ink, behind, note.color === DEFAULT_COLOR) || css;
    }
    function shadeKey() {
      const page = darkPageColor();
      if (!page) return "";
      return JSON.stringify([page, litBox(), state.colorSet?.colors ?? PEN_COLOR_NUMBERS.map(penColor)]);
    }
    function styleNote(element, note, map) {
      const backdrop = backdropOf(note, map);
      applyNoteStyle(element, noteStyle(note, screenPoint(note, map.toScreen), map.scale, backdrop, state.look, noteInk(note, backdrop)));
      element.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg));
    }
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
      const element = document.createElement("span");
      if (run.strike) element.append(...struckPieces(run.text));
      else element.textContent = run.text;
      element.className = [run.code && CODE_CLASS, run.strike && STRIKE_CLASS].filter(Boolean).join(" ");
      Object.assign(element.style, flagStyle(run));
      return element;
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
    const PIECE_BUILDERS = {
      code: (piece) => [codeBlockElement(piece.lines)],
      bullet: (piece) => [bulletElement(piece.runs, piece.index)],
      sized: (piece) => [sizedLineElement(piece.runs)],
      plain: (piece) => piece.runs.map(runElement)
    };
    const notePieces = (lines) => pieceKinds(lines).map((piece) => ({ block: piece.block, empty: piece.empty, content: PIECE_BUILDERS[piece.kind](piece) }));
    const breaksBefore = (piece, previous) => piece.block ? previous.empty : !previous.block;
    function noteContent(text) {
      const pieces = notePieces(parsedText(text));
      return pieces.flatMap((piece, i) => [...i && breaksBefore(piece, pieces[i - 1]) ? ["\n"] : [], ...piece.content]);
    }
    function newTextBox(note, map) {
      const element = document.createElement("div");
      element.className = `${TEXT_CLASS} ${TEXT_BOX_CLASS}`;
      element.textContent = note.text;
      styleNote(element, note, map);
      return element;
    }
    return { noteInk, noteContent, backdropOf, shadeKey, forgetPenColors, styleNote, newTextBox };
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

  // src/text-anywhere/tool-button.js
  var TOOL_BUTTON_CONTENT = `<div class="icon">${BUTTON_ICON}</div>Text`;
  function createToolButton({ guard, textTool }) {
    const PRESS_TYPES = ["mousedown", "touchstart"];
    function toolButtonOrNew() {
      const existing = document.getElementById(`control-${TOOL_NAME}`);
      if (existing) return existing;
      const bar = document.querySelector(".controls-tool");
      if (!bar) return null;
      const made = document.createElement("button");
      made.id = `control-${TOOL_NAME}`;
      made.dataset.control = TOOL_NAME;
      made.innerHTML = TOOL_BUTTON_CONTENT;
      bar.append(made);
      return made;
    }
    let toolButtonGrayed = false;
    function grayToolButton() {
      if (toolButtonGrayed) return;
      const button = toolButtonOrNew();
      if (!button) return;
      toolButtonGrayed = true;
      writeStyle(TOOL_BUTTON_STYLE_ID, TOOL_BUTTON_CSS);
      nameToolButton(button, SCRIPT_NAME, guard.offNote([textTool]));
      for (const type of PRESS_TYPES) {
        window.addEventListener(type, (event) => {
          if (!button.contains(
            /** @type {Node} */
            event.target
          )) return;
          event.preventDefault();
          event.stopImmediatePropagation();
        }, { capture: true, passive: false });
      }
    }
    return { grayToolButton };
  }

  // src/text-anywhere/note-changes.js
  var clearAsk = (count, undoable) => {
    if (count === 0) return null;
    const after = undoable ? `Undo brings ${count === 1 ? "it" : "them"} back.` : "This cannot be undone.";
    return count === 1 ? { question: `Delete the note? ${after}`, button: "Delete" } : { question: `Delete all ${count} notes? ${after}`, button: "Delete all" };
  };
  function panelLooks(notes) {
    const shared = (values) => values.every((v) => v === values[0]) ? values[0] : null;
    return { color: shared(notes.map((note) => note.color)), width: widthFor(notes[0].size), opacity: noteOpacityPercent(notes[0]), bg: shared(notes.map((note) => Boolean(note.bg))) };
  }
  var noteChanged = (note, text, before) => text !== (before?.text ?? "") || before !== null && (note.color !== before.color || note.size !== before.size || noteOpacityPercent(note) !== noteOpacityPercent(before) || Boolean(note.bg) !== Boolean(before.bg) || String(note.box) !== String(before.box));
  function noteHold() {
    let held = null;
    return {
      /** @param {TextNote[]} notes */
      start(notes) {
        held ??= notes.slice();
      },
      end() {
        const before = held;
        held = null;
        return before;
      },
      drop() {
        held = null;
      },
      active: () => held !== null
    };
  }
  var notesAfterClose = (notes, index, note, text) => {
    if (text === "") return { notes: notes.filter((_, i) => i !== index), index: -1 };
    if (index === -1) return { notes: [...notes, { ...note, text }], index: notes.length };
    return { notes: notes.map((other, i) => i === index ? { ...note, text } : other), index };
  };
  var indexAfterKeep = (index, keep) => index < 0 || !keep[index] ? -1 : keep.slice(0, index).filter(Boolean).length;
  function followKept({ textBoxIndex, resizing }, marks) {
    const index = resizing && indexAfterKeep(resizing.index, marks);
    return {
      textBoxIndex: textBoxIndex === null ? null : indexAfterKeep(textBoxIndex, marks),
      resizing: resizing && { ...resizing, index, cancelled: resizing.cancelled || textBoxIndex === null && index === -1 }
    };
  }
  var pressCancelledByDelete = (drag) => drag !== null && !drag.cancelled;
  var lookTarget = (textBox, selected) => textBox ? "open" : selected.length ? "selected" : "next";

  // src/text-anywhere/looks.js
  var SLIDER_LOOKS = {
    [SIZE_SLIDER]: { name: "width", shown: "sizeShown", label: SIZE_LABEL, range: WIDTH_RANGE, read: readWidth, fromPanel: (value) => sizeStep(value, 0, boardSize()), next: (value) => readWidth(nextNoteWidth(value, boardSize())), panelRange: (hasTarget) => hasTarget ? widthRange(boardSize()) : nextWidthRange(boardSize()), change: (value) => (note) => ({ ...note, size: textSizeFor(value) }) },
    [OPACITY_SLIDER]: { name: "opacity", shown: "opacityShown", label: OPACITY_LABEL, range: OPACITY_RANGE, read: readOpacity, panelRange: () => OPACITY_RANGE, change: (value) => (note) => ({ ...note, opacity: value }) }
  };
  function createLooks({ boardNotes, presets, savedData, state, parts }) {
    function changeOpen(change) {
      parts.noteList.writeNote(state.textBox.index, change(state.textBox.note));
      parts.panel.showPanelValues();
    }
    function setColor(next) {
      state.color = next;
      savedData.setData(COLOR_KEY, state.color);
    }
    function applyLook(change, setNext, continuing) {
      setNext();
      const target = lookTarget(state.textBox, state.selected);
      if (target === "open") changeOpen(change);
      else if (target === "selected") parts.noteList.changeSelected(change, continuing);
      else parts.panel.showPanelValues();
    }
    function targetNotes() {
      const target = lookTarget(state.textBox, state.selected);
      return target === "open" ? [state.textBox.note] : target === "selected" ? parts.noteList.selectedNotes() : null;
    }
    const pickColor = (next) => applyLook((note) => ({ ...note, color: next }), () => setColor(next));
    function showColors() {
      writeStyle(COLORS_STYLE_ID, state.colorSet ? colorSetCss(state.colorSet.colors, colorVar) : "");
    }
    function adoptColors(next) {
      state.colorSet = next;
      showColors();
      refreshPickers(CLASS_PREFIX, (n) => state.colorSet.colors[n]);
    }
    function saveColors(next, picked = PEN_COLOR_NUMBERS) {
      savedData.setData(COLORS_KEY, storedColorPicks(next, picked, readNoteColorSet(savedData.getData(COLORS_KEY))));
      adoptColors(next);
    }
    function showBoxes() {
      boardNotes.run(() => {
        if (Framework.app.puzzle.currentPuzzle) parts.noteList.redraw();
      });
    }
    function writeLook(row, value) {
      Object.assign(state.look, { [row.name]: value });
      saveLook(savedData, row, value);
    }
    function showLooks(rows) {
      if (rows.some((row) => row.shows)) parts.panel.showSliderRows();
      if (rows.some((row) => row.redraws)) showBoxes();
    }
    function setLook(name, value) {
      const row = lookRow(name);
      writeLook(row, value);
      showLooks([row]);
    }
    const startingColors = (pages = dialogPalette(presets.off).pages) => startColorSet(pages, readCellColor, readPenColor);
    const firstColors = (pages) => state.freshInstall ? startingColors(pages) : penColorSet(readPenColor);
    function saveFirstColors() {
      if (state.colorSet) return;
      const saved = readNoteColorSet(savedData.getData(COLORS_KEY));
      if (saved) adoptColors(saved);
      else saveColors(firstColors());
    }
    const keepStartingColors = () => {
      if (state.freshInstall) saveFirstColors();
    };
    function saveChoices(colors, rows, looks, picked) {
      if (colors) saveColors(colors, picked);
      else if (rows.length) keepStartingColors();
      for (const row of rows) writeLook(row, looks[row.name]);
      showLooks(rows);
      parts.panel.showPanelValues();
    }
    function applyPasted(values) {
      const rows = LOOKS.filter(({ key }) => key in values);
      saveChoices(COLORS_KEY in values ? readNoteColorSet(values[COLORS_KEY]) : null, rows, Object.fromEntries(rows.map(({ name, key }) => [name, values[key]])));
    }
    const backgroundShown = () => {
      const notes = targetNotes();
      return notes ? panelLooks(notes).bg : state.background;
    };
    function setBackground(on) {
      state.background = on;
      savedData.setData(BACKGROUND_KEY, on);
    }
    function pressBackground() {
      const on = backgroundShown() !== true;
      applyLook(({ bg, ...rest }) => on ? { ...rest, bg: true } : rest, () => setBackground(on));
    }
    const panelValues = () => {
      const notes = targetNotes();
      return notes ? panelLooks(notes) : { color: state.color, width: newNoteWidth(state.look.width, boardSize()), opacity: state.look.opacity };
    };
    const setNextLook = ({ name, next = (v) => v }, value) => setLook(name, next(value));
    function slideLook(input) {
      const row = SLIDER_LOOKS[input.id];
      const value = (row.fromPanel ?? row.read)(Number(input.value));
      applyLook(row.change(value), () => setNextLook(row, value), true);
    }
    const panelRange = (id) => SLIDER_LOOKS[id].panelRange(Boolean(targetNotes()));
    function stepSize(direction, steps = 1) {
      let next = panelValues().width;
      for (let i = 0; i < steps; i++) next = targetNotes() ? sizeStep(next, direction, boardSize()) : nextNoteStep(next, direction, boardSize());
      const stepped = (note) => {
        for (let i = 0; i < steps; i++) note = steppedNote(note, direction, boardSize());
        return note;
      };
      applyLook(stepped, () => setNextLook(SLIDER_LOOKS[SIZE_SLIDER], next), true);
      parts.panel.showPanelValues();
    }
    return { showBoxes, showColors, startingColors, applyPasted, saveChoices, keepStartingColors, saveColors, saveFirstColors, firstColors, backgroundShown, slideLook, pressBackground, panelValues, panelRange, stepSize, pickColor };
  }

  // src/text-anywhere/dialog.js
  function createDialog({ version, guard, storage, settingsUi, presets, savedData, dialogs, state, parts }) {
    const snapshotSave = () => snapshotStore(savedData, [COLORS_KEY, ...tableKeys(LOOKS)], () => {
      const wasColorSet = state.colorSet;
      const wasLooks = { ...state.look };
      return () => {
        state.colorSet = wasColorSet;
        Object.assign(state.look, wasLooks);
        parts.panel.showSliderRows();
        parts.panel.showPanelValues();
        parts.looks.showColors();
        if (state.colorSet) refreshPickers(CLASS_PREFIX, (n) => state.colorSet.colors[n]);
        parts.looks.showBoxes();
      };
    });
    const DIALOG_ID = `${CLASS_PREFIX}dialog`;
    const DIALOG_STYLE_ID = `${DIALOG_ID}-style`;
    const DIALOG_CSS = [
      // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
      `#${DIALOG_ID} .${CLASS_PREFIX}section-title { font-weight: 600; margin: 4px 0 0; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}pick-note { display: inline; margin: 0 0 0 8px; font-weight: 400; font-size: 0.85em; opacity: 0.8; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}slider-setting { display: grid; grid-template-columns: 4.5em 110px 2.5em; column-gap: 8px; align-items: center; margin: 0; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}colors-row { display: flex; align-items: flex-start; gap: 28px; margin: 4px 0; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}colors-row .${CLASS_PREFIX}color-block { margin: 0; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}slider-column { margin-top: 4px; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}slider-setting input { width: 100%; min-width: 0; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}under { margin: 0 0 10px ${FIELD_INDENT_PX}px; color: ${FIELD_INDENT_COLOR}; white-space: nowrap; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}font-row { display: flex; align-items: center; gap: 10px; margin: 6px 0 0; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}font-row .${CLASS_PREFIX}section-title { margin: 0; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}pick-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 2px 0; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}pick { box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 4px; width: auto; height: auto; min-width: 0; margin: 0; padding: 4px 4px 6px; line-height: 1.2; border: 2px solid transparent; border-radius: 8px; background: none; color: inherit; font: inherit; cursor: pointer; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}pick[aria-pressed="true"] { border-color: #000; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}sample { box-sizing: border-box; display: flex; align-items: center; justify-content: center; width: 64px; height: 22px; border-radius: 6px; font-weight: 600; line-height: 1; }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}sample[data-cell] { border: 1px solid rgb(0 0 0 / .25); }`,
      `#${DIALOG_ID} .${CLASS_PREFIX}pick-label { font-size: 0.85em; }`,
      `#${DIALOG_ID} input.${CLASS_PREFIX}swatch[data-role="box-custom"] { display: block; margin: 0 0 6px; }`,
      colorBlockCss(CLASS_PREFIX, `#${DIALOG_ID}`),
      // The pulldowns are as wide as their longest option, not as the dialog's column (after colorBlockCss, whose rule they override).
      `#${DIALOG_ID} .${CLASS_PREFIX}color-choice { width: auto; min-width: 0; }`,
      // The block is as wide as its pulldown, so the swatch grid, which takes the block's width, ends where the pulldown does.
      `#${DIALOG_ID} .${CLASS_PREFIX}color-block { justify-content: start; gap: 4px; margin: 4px 0; }`
    ].join("\n");
    function openDialog() {
      const { pages, note: paletteNote } = dialogPalette(presets.off);
      let draft = state.colorSet ?? parts.looks.firstColors(pages);
      let chosenColors = /* @__PURE__ */ new Set();
      const chooseEveryColor = () => {
        chosenColors = new Set(PEN_COLOR_NUMBERS.map(String));
      };
      const looksNow = state.look;
      let draftLooks = Object.fromEntries(LOOKS.map(({ name }) => [name, looksNow[name]]));
      let draftCustom = savedHex(state.look.boxColor) ?? BOX_WHITE;
      let restored = false;
      const looksToSave = () => restored ? LOOKS : changedRows(LOOKS, draftLooks, state.look);
      const box = settingsUi.run(() => showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX,
        name: SCRIPT_NAME,
        version,
        detailsPage: "text-anywhere.html",
        off: guard.off,
        bodyId: DIALOG_ID,
        styleId: DIALOG_STYLE_ID,
        css: DIALOG_CSS,
        changed: () => chosenColors.size > 0 || looksToSave().length > 0,
        snapshot: snapshotSave,
        feature: settingsUi,
        save: () => {
          parts.looks.saveChoices(chosenColors.size ? draft : null, looksToSave(), draftLooks, chosenColors);
        },
        copyPaste: {
          // A copy with the saved settings off says so, not the defaults as if saved.
          copied: () => storage.runInDialog(() => copiedSettings(savedData)),
          readers: READERS,
          upgrade: withNewKeys,
          apply: (values) => {
            parts.looks.applyPasted(values);
            draftLooks = withPasted(LOOKS, draftLooks, values);
            if (BOX_KEY in values) draftCustom = savedHex(state.look.boxColor) ?? draftCustom;
            if (COLORS_KEY in values) {
              draft = state.colorSet;
              chosenColors = /* @__PURE__ */ new Set();
            }
            draw();
          }
        },
        restore: () => restoreDefaults()
      }), () => null);
      if (!box) return;
      const restoreDefaults = () => {
        draftLooks = { ...draftLooks, ...dialogDefaults() };
        restored = true;
        draft = parts.looks.startingColors(pages);
        chooseEveryColor();
        draw();
      };
      const sliderRowHtml = ({ name, shown, label, range }) => `<div class="${CLASS_PREFIX}slider-setting"><label for="${CLASS_PREFIX}setting-${name}">${label}</label><input type="range" id="${CLASS_PREFIX}setting-${name}" data-role="slider" data-look="${name}" min="${range.min}" max="${range.max}" step="${range.step}" value="${draftLooks[name]}"><output data-readout="${name}">${sliderReadout(range, draftLooks[name])}</output></div><label class="${CLASS_PREFIX}under"><input type="checkbox" class="${SWITCH_CLASS}" data-role="shown" data-look="${shown}"${draftLooks[shown] ? " checked" : ""}>Slider in panel</label>`;
      const draw = () => {
        const options = presetChoices(draft.preset, presetOptions(pages.length), PRESET_LABELS);
        const html = `<div class="${CLASS_PREFIX}section-title">Colors</div><div class="${CLASS_PREFIX}colors-row">` + renderColorBlock({ prefix: CLASS_PREFIX, label: "Text color preset", options, swatches: PEN_COLOR_NUMBERS.map((n) => ({ key: String(n), value: draft.colors[n], label: `Text color ${n}` })) }) + `<div class="${CLASS_PREFIX}slider-column">${Object.values(SLIDER_LOOKS).map(sliderRowHtml).join("")}</div></div>` + paletteNoteHtml(paletteNote, PRESETS_LEFT_OUT) + (draft.missing.length ? `<div data-role="missing-note">${missingColorsText(draft.missing, draft.fromPreset)}</div>` : "") + `<div class="${CLASS_PREFIX}font-row"><span class="${CLASS_PREFIX}section-title">Font</span>${renderFontChoice(draftLooks.noteFont)}</div>` + renderSamplePicks({ outline: draftLooks.outline, box: draftLooks.boxColor, custom: draftCustom, frame: draftLooks.frame, textColor: draft.colors[state.color] });
        redrawKeepingFocus(box, () => {
          box.innerHTML = html;
        });
      };
      draw();
      box.addEventListener("input", settingsUi.bind((event) => {
        const target = event.target;
        if (!target.matches('input[data-role="slider"]')) return;
        const name = target.dataset.look;
        const { read, range } = Object.values(SLIDER_LOOKS).find((slider) => slider.name === name);
        draftLooks[name] = read(Number(target.value));
        box.querySelector(`output[data-readout="${name}"]`).textContent = sliderReadout(range, draftLooks[name]);
      }));
      box.addEventListener("change", settingsUi.bind((event) => {
        const target = event.target;
        if (target.matches('input[data-role="shown"]')) draftLooks[target.dataset.look] = target.checked;
        else if (target.matches('[data-role="color-choice"]')) {
          draft = noteColorSet(target.value, pages, readCellColor, readPenColor);
          chooseEveryColor();
          draw();
        } else if (target.matches('[data-role="font-choice"]')) {
          draftLooks.noteFont = readFont(target.value);
          draw();
        } else if (target.matches('[data-role="box-custom"]')) {
          draftCustom = draftLooks.boxColor = hexColor(target.value);
          draw();
        } else if (target.matches('input[data-role="swatch"]')) {
          draft = editedColorSet(draft, Number(target.dataset.key), target.value);
          chosenColors.add(target.dataset.key);
          draw();
        }
      }));
      box.addEventListener("click", settingsUi.bind((event) => {
        const button = event.target.closest('button[data-role$="-pick"]');
        if (!button) return;
        const { role, value } = button.dataset;
        if (role === "outline-pick") draftLooks.outline = readOutline(value);
        else if (role === "box-pick") draftLooks.boxColor = value === BOX_CUSTOM ? draftCustom : value;
        else if (role === "frame-pick") draftLooks.frame = value === "on";
        else return;
        draw();
      }));
    }
    return { openDialog };
  }

  // src/text-anywhere/panel.js
  function createPanel({ textTool, settingsUi, state, parts }) {
    const SETTINGS_LABEL = "Text Anywhere settings";
    const controlIcon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
    const CLEAR_LABEL = "Clear all";
    const DELETE_SELECTED_LABEL = "Delete the selected notes";
    const HIDE_LABEL = "Hide all notes";
    const SHOW_LABEL = "Show all notes";
    const EYE_OPEN_ICON = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
    const EYE_SHUT_ICON = '<path d="M2 9C6 17 18 17 22 9"/><path d="M4.3 12.1L3.2 14.5M8.5 14.5L7.8 17M15.5 14.5L16.2 17M19.7 12.1L20.8 14.5"/>';
    const CLEAR_ICON = '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>';
    let panelParts = [];
    const keypad = () => document.querySelector(".controls-input");
    const unmarkColor = () => {
      for (const button of keypad().querySelectorAll("button.digit.current")) button.classList.remove("current");
    };
    const BACKGROUND_ON_LABEL = "Background: on. Click to turn off";
    const BACKGROUND_OFF_LABEL = "Background: off. Click to turn on";
    const BACKGROUND_MIXED_LABEL = "Background: on for some selected notes. Click to turn on for all";
    const BACKGROUND_ICON = `<rect class="${BACKGROUND_FILL_CLASS}" x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fill-opacity=".22"/><rect x="3" y="5" width="18" height="14" rx="3" stroke-dasharray="3 3"/>${TEXT_GLYPH}`;
    function showBackground() {
      const button = (
        /** @type {HTMLElement | null} */
        document.querySelector(`.${BACKGROUND_CLASS}`)
      );
      if (!button) return;
      const shown = parts.looks.backgroundShown();
      const label = shown === null ? BACKGROUND_MIXED_LABEL : shown ? BACKGROUND_ON_LABEL : BACKGROUND_OFF_LABEL;
      button.title = label;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", shown === null ? "mixed" : String(shown));
    }
    const sliderRowsMarkup = () => Object.entries(SLIDER_LOOKS).map(([id, { name, shown, label }]) => sliderRowMarkup(SLIDER_ROW_CLASS, state.look[shown], { id, label, range: parts.looks.panelRange(id), value: parts.looks.panelValues()[name] })).join("");
    function showSliderRows() {
      const sliderRows = document.querySelector(`.${SLIDER_ROWS_CLASS}`);
      if (sliderRows) sliderRows.innerHTML = sliderRowsMarkup();
    }
    function showPanel() {
      const tray = document.createElement("div");
      tray.className = TRAY_CLASS;
      const clear = document.createElement("button");
      clear.className = CLEAR_CLASS;
      clear.innerHTML = controlIcon(CLEAR_ICON);
      clear.addEventListener("click", textTool.bind(() => {
        parts.noteList.setNotesHidden(false);
        if (state.selected.length) parts.noteList.deleteSelected();
        else parts.noteList.confirmClear();
      }));
      const settings = document.createElement("button");
      settings.className = SETTINGS_CLASS;
      settings.title = SETTINGS_LABEL;
      settings.setAttribute("aria-label", SETTINGS_LABEL);
      settings.innerHTML = SETTINGS_ICON_SVG;
      settings.addEventListener("click", settingsUi.bind(parts.dialog.openDialog));
      const backgroundButton = document.createElement("button");
      backgroundButton.className = BACKGROUND_CLASS;
      backgroundButton.innerHTML = controlIcon(BACKGROUND_ICON);
      backgroundButton.addEventListener("click", textTool.bind(parts.looks.pressBackground));
      const hideAll = document.createElement("button");
      hideAll.className = HIDE_ALL_CLASS;
      hideAll.addEventListener("click", textTool.bind(() => parts.noteList.setNotesHidden(!state.notesHidden)));
      const sliderRows = document.createElement("div");
      sliderRows.className = SLIDER_ROWS_CLASS;
      sliderRows.innerHTML = sliderRowsMarkup();
      const sliders = document.createElement("div");
      sliders.className = SLIDERS_CLASS;
      sliders.append(sliderRows, hideAll);
      sliders.addEventListener("change", textTool.bind(() => {
        parts.saving.releaseHeld();
        parts.textBox.returnFocusToNote();
      }));
      sliders.addEventListener("input", textTool.bind((event) => {
        if (event.target.isConnected) parts.looks.slideLook(event.target);
      }));
      panelParts = [tray, clear, backgroundButton, ...settingsUi.off ? [] : [settings], sliders];
      keypad().append(...panelParts);
      showHideAllLook();
      showPanelValues();
    }
    function showPanelValues() {
      if (!panelParts[0]?.isConnected) return;
      const looks = parts.looks.panelValues();
      unmarkColor();
      if (looks.color !== null) keypad().querySelector(`button[data-key="${looks.color}"]`).classList.add("current");
      for (const [id, row] of Object.entries(SLIDER_LOOKS)) {
        if (!state.look[row.shown]) continue;
        const slider = (
          /** @type {HTMLInputElement} */
          document.getElementById(id)
        );
        const { min, max, step } = parts.looks.panelRange(id);
        Object.assign(slider, { min: String(min), max: String(max), step: String(step) });
        slider.value = String(looks[row.name]);
      }
      showBackground();
      const clear = (
        /** @type {HTMLElement} */
        document.querySelector(`.${CLEAR_CLASS}`)
      );
      const label = state.selected.length ? DELETE_SELECTED_LABEL : CLEAR_LABEL;
      clear.title = label;
      clear.setAttribute("aria-label", label);
    }
    function hidePanel() {
      const shown = panelParts;
      panelParts = [];
      for (const part of shown) part.remove();
    }
    function installColorPickers() {
      installHoldToEdit({ prefix: CLASS_PREFIX, tool: TOOL_NAME, label: "Text color", colorOf: (n) => state.colorSet.colors[n], save: (n, value) => parts.looks.saveColors(editedColorSet(state.colorSet, Number(n), value), [n]), guard: (toggle) => textTool.run(toggle) });
    }
    function showHideAllLook() {
      const button = (
        /** @type {HTMLElement | null} */
        document.querySelector(`.${HIDE_ALL_CLASS}`)
      );
      if (!button) return;
      const label = state.notesHidden ? SHOW_LABEL : HIDE_LABEL;
      button.title = label;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(state.notesHidden));
      button.innerHTML = controlIcon(state.notesHidden ? EYE_SHUT_ICON : EYE_OPEN_ICON);
    }
    return { showPanelValues, showSliderRows, showHideAllLook, unmarkColor, hidePanel, showPanel, installColorPickers };
  }

  // src/text-anywhere/state.js
  var gestureOf = (state, kind) => (
    /** @type {any} */
    state.gesture?.kind === kind ? state.gesture : null
  );
  var pressOf = (state) => state.gesture?.kind === "hold" ? null : state.gesture;
  function startGesture(state, record) {
    state.gesture = record;
    return record;
  }
  function dropGesture(state, record) {
    if (record && state.gesture === record) state.gesture = null;
  }
  function createState() {
    return {
      // Width and opacity are the next note's; outline and font are every note's, and box color and frame every boxed note's.
      look: dialogDefaults(),
      shadedFor: "",
      color: DEFAULT_COLOR,
      background: false,
      // Text Anywhere's color set, or null until its first colors are saved.
      /** @type {ColorSet | null} */
      colorSet: null,
      // Nothing was saved when the page loaded, so the first colors are the starting ones, not the pen colors this install has been showing.
      freshInstall: false,
      // The one gesture in progress, or null: a left press that drags or selects (`drag`), a right-drag that erases (`erase`), a drag of a resize handle (`resize`) or an arrow or size key held (`hold`).
      // Each kind's own data is its record's (types.js); `startGesture` and `dropGesture` are the only writers.
      /** @type {import('./types.js').Gesture | null} */
      gesture: null,
      // A press Text Anywhere took (a drag, a resize or an erase) is still down: until its pointerup or pointercancel, or an endGesture that is not a tool switch (a blur, a release the page never saw).
      pressHeld: false,
      // The note open for typing: the index of the text it reopened (-1 for a new one), the note and its element.
      /** @type {import('./types.js').OpenText | null} */
      textBox: null,
      // True from a press that only finished a text box until its release, so the press does nothing else on the page.
      pressFinishedText: false,
      /** @type {import('./types.js').TextNote[]} */
      puzzleNotes: [],
      /** @type {number[]} */
      selected: [],
      // The selection a rectangle being dragged would leave at its release, outlined in place of the selection; null with no rectangle.
      /** @type {number[] | null} */
      previewed: null,
      // Hidden by the eye. Not saved, so a reload shows them, and not an undo step.
      notesHidden: false,
      // A note within the hit margin of the pointer but not under it shows its hover look from a class, since :hover needs the pointer on the element.
      // Whether the pointer is over a control is a costly question, so the move is kept and the question asked only where the answer is used.
      /** @type {MouseEvent | null} */
      lastMove: null,
      // Set when an Undo or Redo of a mark, or a load of the stack, changed the notes the marks describe. A held Undo key or a replay acts many times a frame, so each act only
      // steps the timeline and a load only asks for a read: the stack is read, and the notes saved and drawn, once in the next frame.
      /** @type {{ rebuilt: boolean } | null} */
      markShow: null,
      // What the last load read: the notes saved, and the record (starting set and changes) they came with, kept until a gesture or Restart.
      /** @type {{ saved: import('./types.js').TextNote[], record: import('./types.js').MarkRecord } | null} */
      loadedMarks: null,
      // The tool a double click on a note switched from, which the box's closing goes back to; null when the solver is in the tool on their own.
      /** @type {string | null} */
      returnTool: null,
      /** @type {HTMLElement | null} */
      edgeNote: null,
      holdShift: false
    };
  }

  // src/text-anywhere/board.js
  function createBoard({ boardNotes, textTool, state, parts }) {
    let handles = [];
    const shownNotes = /* @__PURE__ */ new WeakMap();
    let groups = null;
    let layerFont = "";
    let lastLayout = "";
    const frameWork = /* @__PURE__ */ new Map();
    let frameRequest = 0;
    function runFrame() {
      window.cancelAnimationFrame(frameRequest);
      frameRequest = 0;
      const work = [...frameWork.values()];
      frameWork.clear();
      for (const run of work) run();
    }
    function inFrame(kind, run, feature = textTool) {
      frameWork.set(kind, () => feature.run(run));
      if (!frameRequest) frameRequest = window.requestAnimationFrame(runFrame);
    }
    function flushFrame() {
      if (frameRequest) runFrame();
    }
    const layoutKey = (map) => JSON.stringify([map.matrix, map.box, window.innerWidth, window.innerHeight]);
    const watchedBoards = /* @__PURE__ */ new WeakSet();
    const placeIfMoved = () => {
      const map = boardMap();
      if (map && layoutKey(map) !== lastLayout) renderNotes();
    };
    const placeSoon = () => inFrame("place", placeIfMoved, boardNotes);
    function watchBoard(svg) {
      if (watchedBoards.has(svg)) return;
      watchedBoards.add(svg);
      const mutations = new window.MutationObserver(placeSoon);
      for (let box = svg; box && box !== document.body; box = box.parentElement) mutations.observe(box, { attributes: true, attributeFilter: ["style", "class", "viewBox", "width", "height", "transform"] });
      window.addEventListener("scroll", placeSoon, { passive: true });
    }
    function noteGroups(layer) {
      if (groups?.board.parentNode !== layer) {
        const [board, screen] = [BOARD_NOTES_CLASS, SCREEN_NOTES_CLASS].map((name) => Object.assign(document.createElement("div"), { className: name }));
        layer.prepend(board, screen);
        groups = { board, screen, css: "" };
      }
      return groups;
    }
    function placeBoardGroup(map) {
      const css = `transform: matrix(${map.matrix.join(", ")}); ${PIXEL_VAR}: ${1 / map.scale}px;`;
      if (css === groups.css) return;
      groups.board.style.cssText = css;
      groups.css = css;
    }
    function showNote(element, note, map, backdrop = parts.noteView.backdropOf(note, map)) {
      const shown = shownNotes.get(element) ?? {};
      if (shown.text !== note.text) element.replaceChildren(...parts.noteView.noteContent(note.text));
      const ink = parts.noteView.noteInk(note, backdrop);
      const style = note.fixed ? noteStyle(note, drawnPoint(note), map.scale, backdrop, state.look, ink) : noteStyle(note, drawnPoint(note), 1, backdrop, state.look, ink);
      const drawn = JSON.stringify(style);
      if (drawn !== shown.drawn) {
        applyNoteStyle(element, style);
        element.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg));
      }
      shownNotes.set(element, { ...shown, note, text: note.text, drawn });
    }
    function orderNotes(notes) {
      const kept = new Set(notes.map(({ element }) => element));
      for (const group of [groups.board, groups.screen]) for (const child of [...group.children]) if (!kept.has(child)) child.remove();
      const inserted = [];
      for (const group of [groups.board, groups.screen]) {
        let next = group.firstChild;
        for (const { element, note } of notes) {
          if ((note.fixed ? groups.screen : groups.board) !== group) continue;
          if (element === next) {
            next = next.nextSibling;
            continue;
          }
          group.insertBefore(element, next);
          inserted.push(element);
        }
      }
      return inserted;
    }
    const measuredFor = (note, map) => JSON.stringify([note.text, note.size, note.box, Boolean(note.bg), state.look.outline, layerFont, note.fixed ? map.scale : null]);
    function measureNotes(notes, map) {
      const stale = notes.filter(({ element, note }) => shownNotes.get(element).measured !== measuredFor(note, map));
      const rooms = stale.map(({ element }) => scrollRoom(element));
      stale.forEach(({ element }, i) => element.classList.toggle(SCROLLS_CLASS, rooms[i] > 1));
      const boxes = stale.map(({ element, note }) => contentBox(element, note.fixed ? 1 : map.scale));
      stale.forEach(({ element, note }, i) => {
        note[DRAWN_SIZE] = [boxes[i].right - boxes[i].left, boxes[i].bottom - boxes[i].top].map((side) => side / map.scale);
        shownNotes.get(element).measured = measuredFor(note, map);
      });
      return stale;
    }
    function renderNotes() {
      const layer = notesLayer();
      const svg = boardSvg();
      watchBoard(svg);
      const map = boardMap();
      if (!map) return;
      lastLayout = layoutKey(map);
      state.shadedFor = parts.noteView.shadeKey();
      const font = noteFontFamily(state.look.noteFont, window.getComputedStyle(svg).fontFamily);
      if (font !== layerFont) layer.style.fontFamily = layerFont = font;
      noteGroups(layer);
      placeBoardGroup(map);
      const claimed = /* @__PURE__ */ new Set();
      const notes = state.puzzleNotes.flatMap((note, index) => {
        if (state.textBox && state.textBox.index === index) return [];
        if (!note[NOTE_ELEMENT] || claimed.has(note[NOTE_ELEMENT])) note[NOTE_ELEMENT] = Object.assign(document.createElement("div"), { className: TEXT_CLASS });
        const element = note[NOTE_ELEMENT];
        claimed.add(element);
        showNote(element, note, map);
        element.classList.toggle(SELECTED_CLASS, state.selected.includes(index));
        return [{ element, note, index }];
      });
      const inserted = orderNotes(notes);
      for (const { element, note } of measureNotes(notes, map)) showNote(element, note, map);
      for (const element of inserted) element.scrollTop = shownNotes.get(element).note[SCROLL] ?? 0;
      const drag = gestureOf(state, "drag");
      const moving = drag?.move ? drag : null;
      if (!moving && !gestureOf(state, "resize")) showReachable(notes, map);
      if (moving) parts.gestures.showMove(moving, map);
      if (state.textBox) parts.textBox.showTextBox(map);
      else showHandles(moving ? null : selectedBox(map));
      if (!moving) showSelection(map);
      if (state.lastMove) showHover();
    }
    function showReachable(notes, map) {
      for (const { element, note } of notes) {
        const stored = storedPoint(note);
        const point = reachOf(note, map);
        if (point.every((v, i) => Math.abs(v - stored[i]) <= PIXEL_SNAP_EPSILON_PX)) delete note[SHOWN_AT];
        else note[SHOWN_AT] = { from: stored, point };
        showNote(element, note, map);
      }
    }
    function reachOf(note, map) {
      const { left, right, top, bottom } = noteScreenBox(note, map, state.look.outline);
      const win = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const drawn = screenPoint(note, map.toScreen);
      const toMiddle = noteMiddle(note, map, state.look.outline).map((v, i) => v - drawn[i]);
      const storedAt = note.fixed ?? map.toScreen(note.at);
      const reached = reachablePoint(storedAt.map((v, i) => v + toMiddle[i]), [right - left, bottom - top], win).map((v, i) => v - toMiddle[i]);
      if (note.fixed) return roundPoint(reached);
      return reached.every((v, i) => Math.abs(v - storedAt[i]) <= PIXEL_SNAP_EPSILON_PX) ? note.at : roundPoint(map.toBoard(reached));
    }
    const selectedBox = (map) => state.selected.length === 1 ? noteScreenBox(state.puzzleNotes[state.selected[0]], map, state.look.outline) : null;
    function showSelection(map, offset = [0, 0]) {
      if (!map) return;
      const outlines = state.textBox ? [{ box: state.textBox.box, color: parts.noteView.noteInk(state.textBox.note, parts.noteView.backdropOf(state.textBox.note, map)) }] : (state.previewed ?? state.selected).map((index) => ({ box: noteScreenBox(state.puzzleNotes[index], map, state.look.outline) }));
      const layer = notesLayer();
      const shown = [...layer.querySelectorAll(`.${SELECTION_CLASS}`)];
      for (const element of shown.slice(outlines.length)) element.remove();
      outlines.forEach(({ box, color: outline }, i) => {
        const element = (
          /** @type {HTMLElement} */
          shown[i] ?? layer.appendChild(Object.assign(document.createElement("div"), { className: SELECTION_CLASS }))
        );
        element.classList.toggle(OPEN_OUTLINE_CLASS, Boolean(outline));
        element.style.outlineColor = outline ?? "";
        placeOver(element, box, offset);
      });
    }
    function showHandles(box) {
      if (!box) {
        for (const { element } of handles) element.remove();
        handles = [];
        return;
      }
      if (handles.length === 0) {
        handles = Object.values(CORNERS).map((corner) => {
          const element = document.createElement("div");
          element.className = `${HANDLE_CLASS} ${ENTERING_CLASS}`;
          element.style.cursor = cornerCursor(corner);
          element.addEventListener("mousedown", textTool.bind((event) => parts.resize.startResize(event, corner)));
          element.addEventListener("dblclick", textTool.bind(parts.resize.resetSize));
          element.addEventListener("touchstart", (event) => event.stopPropagation());
          notesLayer().append(element);
          return { element, corner };
        });
        window.getComputedStyle(handles[0].element).getPropertyValue("opacity");
        for (const { element } of handles) element.classList.remove(ENTERING_CLASS);
      }
      for (const { element, corner } of handles) {
        const [x, y] = cornerPoint(box, corner);
        element.style.left = `${roundToTenth(x - HANDLE_PX / 2)}px`;
        element.style.top = `${roundToTenth(y - HANDLE_PX / 2)}px`;
      }
    }
    function wheelNote(event) {
      if (notesLayer().classList.contains(ACTIVE_CLASS)) return noteOf(event);
      if (!(event.target instanceof window.Element) || event.target.closest(ABOVE_NOTES)) return null;
      return noteAt(eventPoint(event), 0);
    }
    function noteAt(point, margin) {
      if (state.notesHidden) return null;
      const map = boardMap();
      if (!map) return null;
      const drawn = state.puzzleNotes.filter((note) => note[NOTE_ELEMENT]?.isConnected);
      const onTop = [...drawn.filter((note) => !note.fixed), ...drawn.filter((note) => note.fixed)];
      return onTop[noteAtPoint(onTop.map((note) => noteScreenBox(note, map, state.look.outline)), point, margin)]?.[NOTE_ELEMENT] ?? null;
    }
    const indexOfNote = (element) => element ? state.puzzleNotes.findIndex((note) => note[NOTE_ELEMENT] === element) : -1;
    const pressedNote = (event) => noteOf(event) ?? noteAt(eventPoint(event), HIT_MARGIN_PX);
    function showHover() {
      const layer = notesLayer();
      const { lastMove } = state;
      const beside = lastMove && layer.classList.contains(ACTIVE_CLASS) && !pressOf(state) ? noteAt(eventPoint(lastMove), HIT_MARGIN_PX) : null;
      const near = beside && !overControl(lastMove) ? beside : null;
      for (const element of layer.querySelectorAll(`.${HOVERED_CLASS}`)) if (element !== near) element.classList.remove(HOVERED_CLASS);
      near?.classList.add(HOVERED_CLASS);
    }
    const WHEEL_UNITS = { [window.WheelEvent.DOM_DELTA_LINE]: (element) => parseFloat(window.getComputedStyle(element).fontSize) * LINE_HEIGHT, [window.WheelEvent.DOM_DELTA_PAGE]: (element) => element.clientHeight };
    function scrollNote(event) {
      if (event.ctrlKey || event.deltaY === 0) return;
      const element = wheelNote(event);
      if (!element || !element.classList.contains(SCROLLS_CLASS)) return;
      const room = event.deltaY < 0 ? element.scrollTop : scrollRoom(element) - element.scrollTop;
      if (room < 1) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      element.scrollTop += event.deltaY * (WHEEL_UNITS[event.deltaMode]?.(element) ?? 1);
      const note = shownNotes.get(element)?.note;
      if (note) note[SCROLL] = element.scrollTop;
    }
    const isHandle = (target) => handles.some(({ element }) => element === target);
    const movedBy = (moves, [dx, dy], map) => moves.map(({ index, note }) => {
      const [x, y] = screenPoint(note, map.toScreen);
      const [middleX, middleY] = noteMiddle(note, map, state.look.outline);
      return { index, note, point: [x + dx, y + dy], middle: [middleX + dx, middleY + dy] };
    });
    function place(moved, map) {
      for (const { index, note, point } of moved) state.puzzleNotes[index] = placedNote(note, point, map);
    }
    function snapToPixels(indices) {
      const ratio = window.devicePixelRatio;
      const map = boardMap();
      if (!map) return;
      const shifts = indices.flatMap((index) => {
        const element = state.puzzleNotes[index][NOTE_ELEMENT];
        if (!element?.isConnected) return [];
        const { left, top } = element.getBoundingClientRect();
        return [{ index, shift: [left, top].map((side) => Math.round(side * ratio) / ratio - side) }];
      });
      const moving = shifts.filter(({ shift }) => shift.some((side) => Math.abs(side) > PIXEL_SNAP_EPSILON_PX));
      if (moving.length === 0) return;
      for (const { index, shift } of moving) {
        const [x, y] = screenPoint(state.puzzleNotes[index], map.toScreen);
        state.puzzleNotes[index] = placedNote(state.puzzleNotes[index], [x + shift[0], y + shift[1]], map);
      }
      renderNotes();
    }
    const reachable = (point) => inBox(point, { left: 0, top: 0, right: window.innerWidth - 1, bottom: window.innerHeight - 1 });
    function keepDrawnPoints(indices, map) {
      for (const i of indices) state.puzzleNotes[i] = { ...state.puzzleNotes[i], at: reachOf(state.puzzleNotes[i], map) };
    }
    return { showSelection, showHandles, renderNotes, inFrame, snapToPixels, keepDrawnPoints, flushFrame, noteAt, indexOfNote, pressedNote, isHandle, showNote, reachable, movedBy, place, showHover, scrollNote };
  }

  // src/text-anywhere/note-list.js
  function createNoteList({ textTool, state, parts }) {
    const selectedNotes = () => state.selected.map((i) => state.puzzleNotes[i]);
    const readNote = (index) => state.textBox ? state.textBox.note : state.puzzleNotes[index];
    function writeNote(index, note) {
      if (state.textBox) {
        state.textBox.note = note;
        parts.textBox.showTextBox(boardMap());
      } else {
        state.puzzleNotes[index] = note;
        parts.board.renderNotes();
      }
    }
    function setNotesHidden(hide) {
      if (hide === state.notesHidden) return;
      if (hide && state.textBox) parts.textBox.finishText();
      state.notesHidden = hide;
      notesLayer().classList.toggle(HIDDEN_CLASS, hide);
      if (hide) select([]);
      else redraw();
      parts.panel.showHideAllLook();
    }
    function redraw() {
      parts.board.renderNotes();
      parts.panel.showPanelValues();
    }
    function select(indices) {
      state.selected = [...new Set(indices)].sort((a, b) => a - b);
      if (state.selected.length === 0) parts.keyHolds.stopHold();
      redraw();
    }
    function changeSelected(change, continuing) {
      parts.saving.startHold();
      for (const i of state.selected) state.puzzleNotes[i] = change(state.puzzleNotes[i]);
      if (continuing) parts.saving.writeNotes();
      else parts.saving.releaseHeld();
      redraw();
    }
    function keepNotes(keep) {
      const kept = [];
      const stillSelected = [];
      const keptFlags = state.puzzleNotes.map((note, i) => keep(note, i));
      state.puzzleNotes.forEach((note, i) => {
        if (!keptFlags[i]) return;
        if (state.selected.includes(i)) stillSelected.push(kept.length);
        kept.push(note);
      });
      const removed = kept.length !== state.puzzleNotes.length;
      state.puzzleNotes = kept;
      state.selected = stillSelected;
      if (removed) keepMarked(keptFlags);
      return removed;
    }
    function keepMarked(flags) {
      const resizing = gestureOf(state, "resize");
      const next = followKept({ textBoxIndex: state.textBox ? state.textBox.index : null, resizing }, flags);
      if (state.textBox) state.textBox.index = next.textBoxIndex;
      if (resizing) Object.assign(resizing, next.resizing);
    }
    function deleteSelected() {
      parts.keyHolds.endHolds();
      if (pressCancelledByDelete(gestureOf(state, "drag"))) parts.gestures.cancelDrag();
      const resize = gestureOf(state, "resize");
      if (resize && !resize.cancelled) parts.resize.cancelResize();
      const gone = state.selected;
      const before = state.puzzleNotes.slice();
      keepNotes((_, i) => !gone.includes(i));
      parts.saving.saveNotes(before);
      redraw();
    }
    function tickCheck(element, box) {
      parts.keyHolds.endHolds();
      const index = parts.board.indexOfNote(element);
      if (index === -1) return;
      const before = state.puzzleNotes.slice();
      state.puzzleNotes[index] = { ...state.puzzleNotes[index], text: toggledCheck(state.puzzleNotes[index].text, Number(box.dataset.line)) };
      parts.saving.saveNotes(before);
      redraw();
    }
    function cancelInput() {
      parts.keyHolds.stopHold();
      parts.keyHolds.stopSizeHold();
      parts.saving.dropHold();
      const drag = gestureOf(state, "drag");
      if (drag?.move) parts.gestures.clearMove(drag);
      if (drag) parts.gestures.clearDrag(drag);
      dropGesture(state, state.gesture);
      parts.keyHolds.showChrome();
      state.returnTool = null;
      holdCursor(null);
      state.selected = [];
      if (state.textBox) parts.textBox.closeTextBox();
    }
    function showSavedNotes() {
      state.markShow = null;
      cancelInput();
      state.puzzleNotes = [];
      setNotesHidden(false);
      state.puzzleNotes = parts.saving.loadSaved(currentPuzzleKey());
      parts.saving.loadMarks();
      parts.saving.forgetParsedTexts();
      redraw();
    }
    function clearNotes() {
      state.puzzleNotes = [];
      cancelInput();
      parts.saving.replaceUnreadable();
    }
    function clearAll() {
      const before = state.puzzleNotes.slice();
      clearNotes();
      parts.saving.saveNotes(before);
      redraw();
    }
    function restartNotes() {
      state.markShow = null;
      clearNotes();
      parts.saving.writeNotes();
      state.loadedMarks = null;
      parts.saving.restartMarks();
      redraw();
    }
    function confirmClear() {
      const ask = clearAsk(state.puzzleNotes.length, parts.saving.marking());
      if (!ask) return;
      textTool.run(() => Framework.showDialog({
        parts: [
          { tag: "text", content: ask.question },
          { tag: "options", options: [{ tag: "button", content: ask.button }, { tag: "button", content: CANCEL_LABEL }] }
        ],
        onButton: textTool.bind((label) => {
          if (label === ask.button) clearAll();
        }),
        centerOverBoard: true
      }));
    }
    return { writeNote, changeSelected, selectedNotes, redraw, setNotesHidden, confirmClear, deleteSelected, readNote, select, keepNotes, tickCheck, showSavedNotes, restartNotes };
  }

  // lib/restore-offer.js
  var RESTORE_DIALOG_CLASS = "puzzle-history-restore";
  var RESTORE_ANSWERED = "data-answered";
  var restoreAnswered = () => document.querySelector(`dialog.${RESTORE_DIALOG_CLASS}[${RESTORE_ANSWERED}]`) !== null;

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
    // Text Anywhere's undo mark (src/text-anywhere/undo-marks.js), always on r1c1. SudokuPad stores it and draws nothing.
    textAnywhereUndoMark: { values: ["\xDF"], row: 0, col: 0 }
  };

  // src/text-anywhere/undo-marks.js
  var UNDO_MARK = { pen: PEN_CLAIMS.textAnywhereUndoMark.values[0], row: PEN_CLAIMS.textAnywhereUndoMark.row, col: PEN_CLAIMS.textAnywhereUndoMark.col };
  var plainItem = (item) => JSON.parse(JSON.stringify(item));
  var sameItems = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function diffItems(before, after) {
    if (before.length === after.length) {
      return before.flatMap((item, at) => sameItems(item, after[at]) ? [] : [{ at, removed: [plainItem(item)], added: [plainItem(after[at])] }]);
    }
    let head = 0;
    while (head < before.length && head < after.length && sameItems(before[head], after[head])) head++;
    let tail = 0;
    while (tail < before.length - head && tail < after.length - head && sameItems(before[before.length - 1 - tail], after[after.length - 1 - tail])) tail++;
    return [{ at: head, removed: before.slice(head, before.length - tail).map(plainItem), added: after.slice(head, after.length - tail).map(plainItem) }];
  }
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
  var unapplyChange = (items, change) => applyChange(items, change.map(({ at, removed, added }) => ({ at, removed: added, added: removed })).reverse());
  var isUndoMark = (entry, pen) => typeof entry === "string" && entry.startsWith(`pe:${pen}`);
  var markEntries = ({ pen, cell, selected }) => [
    { type: "groupstart" },
    { type: "deselect" },
    { type: "select", arg: [cell] },
    { type: "pen", arg: `${pen}1` },
    { type: "deselect" },
    ...selected.length > 0 ? [{ type: "select", arg: selected }] : [],
    { type: "groupend" }
  ];
  function sendUndoMark(app, { pen, row, col }) {
    const entries = markEntries({ pen, cell: app.grid.getCell(row, col), selected: [...app.puzzle.selectedCells] });
    const inside = app.puzzle.inGroup ? entries.slice(1, -1) : entries;
    app.act(inside[0]);
    try {
      for (const entry of inside.slice(1, -1)) app.act(entry);
    } finally {
      app.act(inside[inside.length - 1]);
    }
  }
  function createMarkTimeline({ pen, start = [], changes = [] }) {
    let startSet = start.slice();
    let markChanges = changes.slice();
    let positions = [];
    let applied = 0;
    let length = 0;
    let items = start.slice();
    let expected = null;
    let rebuildDue = false;
    let beforeRestart = null;
    let changesStale = false;
    const withApplied = () => {
      let shown = startSet;
      for (let k = 0; k < applied; k++) shown = applyChange(shown, markChanges[k]);
      return shown;
    };
    const endRestart = () => {
      if (beforeRestart) changesStale = true;
      beforeRestart = null;
    };
    function rebuild(stack) {
      rebuildDue = false;
      positions = [];
      for (let i = 0; i < stack.length; i++) if (isUndoMark(stack[i], pen)) positions.push(i);
      length = stack.length;
      if (changesStale) markChanges = positions.map(() => (
        /** @type {UndoChange} */
        []
      ));
      changesStale = false;
      applied = Math.min(positions.length, markChanges.length);
      const restored = stack.length > 0 ? beforeRestart : null;
      if (restored) {
        beforeRestart = null;
        startSet = restored.start;
      }
      items = restored && restored.applied === applied ? restored.items : withApplied();
      return { save: restored !== null };
    }
    function step(stack) {
      const result = { changed: false, save: false, rebuild: rebuildDue };
      if (rebuildDue) return result;
      const n = stack.length;
      if (n < length) {
        while (positions.length > 0 && positions[positions.length - 1] >= n) positions.pop();
        while (applied > positions.length) {
          applied--;
          items = unapplyChange(items, markChanges[applied]);
          result.changed = true;
        }
      } else {
        for (let i = length; i < n; i++) {
          if (!isUndoMark(stack[i], pen)) continue;
          const k = positions.length;
          positions.push(i);
          if (expected) {
            markChanges = markChanges.slice(0, k);
            while (markChanges.length < k) markChanges.push([]);
            markChanges.push(expected);
            expected = null;
            endRestart();
            applied = k + 1;
            result.save = true;
          } else if (applied === k && markChanges[k]) {
            items = applyChange(items, markChanges[k]);
            applied = k + 1;
            result.changed = true;
          }
        }
      }
      length = n;
      const top = positions[positions.length - 1];
      if (top !== void 0 && !isUndoMark(stack[top], pen)) {
        rebuildDue = true;
        result.rebuild = true;
      }
      return result;
    }
    function load({ start: loaded = [], changes: kept = [] } = {}) {
      beforeRestart = null;
      changesStale = false;
      rebuildDue = false;
      startSet = loaded.slice();
      markChanges = kept.slice();
      positions = [];
      applied = 0;
      length = 0;
      items = loaded.slice();
      expected = null;
    }
    const someState = (test) => {
      let shown = startSet;
      for (let j = 0; ; j++) {
        if (test(shown)) return true;
        if (j >= markChanges.length) return false;
        shown = applyChange(shown, markChanges[j]);
      }
    };
    return {
      shown: () => items,
      rebuild,
      step,
      load,
      // SudokuPad loaded a whole stack (`progressloaded`): it is read by the next `rebuild`.
      stackLoaded() {
        rebuildDue = true;
      },
      rebuildDue: () => rebuildDue,
      // The change the next mark on the stack carries, and the notes it leaves: `notes` already hold it.
      /**
       * @param {Entry[]} notes
       * @param {UndoChange} change
       */
      expectMark(notes, change) {
        expected = change;
        items = notes.slice();
      },
      // An edit with no mark: what is shown becomes `notes`, and the starting set is what they were before every mark applied.
      /** @param {Entry[]} notes */
      unmarkedEdit(notes) {
        endRestart();
        items = notes.slice();
        let before = items;
        for (let k = applied - 1; k >= 0; k--) before = unapplyChange(before, markChanges[k]);
        startSet = before;
      },
      // Whether `notes` are the starting set with the first j changes applied, for some j. Notes something else saved (an older Text Anywhere, a planted value) are not.
      /** @param {Entry[]} notes */
      describes: (notes) => someState((shown) => sameItems(shown, notes)),
      // Whether `notes` are one of those states with one note added, removed or changed: the open note saved while it is typed in (`saveOpenNote`), which no mark describes yet.
      /** @param {Entry[]} notes */
      describesWithOneNoteEdit: (notes) => someState((shown) => oneNoteApart(shown, notes)),
      // The same, against the notes shown now, which `rebuild` has made the state the stack is at.
      /** @param {Entry[]} notes */
      shownWithOneNoteEdit: (notes) => oneNoteApart(items, notes),
      // Restart empties SudokuPad's stack and the starting set. The changes stay, and what was shown waits for the Undo after Restart, which loads the old stack back.
      // A second Restart with no mark or edit since the first keeps what the first set aside: SudokuPad still holds the board from before the first, and the starting set
      // now is the empty one the first left.
      restart() {
        const before = beforeRestart ?? { start: startSet, items, applied };
        load({ changes: markChanges });
        beforeRestart = before;
      },
      snapshot: () => ({ start: startSet.map(plainItem), changes: markChanges })
    };
  }
  var oneNoteApart = (a, b) => {
    const change = diffItems(a, b);
    return change.length === 1 && change[0].removed.length <= 1 && change[0].added.length <= 1;
  };
  var isSplice = (splice) => splice !== null && typeof splice === "object" && Number.isInteger(splice.at) && splice.at >= 0 && Array.isArray(splice.removed) && Array.isArray(splice.added);
  function readChanges(saved) {
    if (saved === null || saved === void 0) return null;
    if (typeof saved !== "object" || !Array.isArray(saved.start) || !Array.isArray(saved.changes) || !saved.changes.every((change) => Array.isArray(change) && change.every(isSplice))) {
      throw new Error(`the saved changes are not a starting set and a list of changes: ${JSON.stringify(saved).slice(0, 200)}`);
    }
    return saved;
  }

  // src/text-anywhere/notes-store.js
  var textNote = ([x, y], text, color, size, background, opacity = DEFAULT_OPACITY) => ({ kind: TEXT_KIND, color, size, opacity, ...background ? { bg: true } : {}, text, at: [roundToTenth(x), roundToTenth(y)] });
  var isStoredOpacity = (value) => value === void 0 || isNumber(value) && value > 0 && value <= 100;
  var isStoredSize = (value) => Number.isInteger(value) && value > 0;
  var isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(isNumber);
  var isBox = (box) => isPoint(box) && box.every((side) => side > 0);
  var isText = (note) => isPlainObject(note) && note.kind === TEXT_KIND && savedColorNumber(note.color) !== void 0 && isStoredOpacity(note.opacity) && (note.bg === void 0 || note.bg === true) && (note.box === void 0 || isBox(note.box)) && isStoredSize(note.size) && typeof note.text === "string" && note.text.length > 0 && (isPoint(note.at) ? note.fixed === void 0 : note.at === void 0 && isPoint(note.fixed));
  var isOldEntry = (entry) => isPlainObject(entry) && OLD_KINDS.includes(entry.kind);
  function readNotes(saved) {
    if (saved === null || saved === void 0) return { notes: [], kept: [] };
    if (!Array.isArray(saved)) throw new Error(`the saved notes are not a list: ${JSON.stringify(saved).slice(0, 200)}`);
    const read = { notes: [], kept: [] };
    for (const entry of saved) (isText(entry) ? read.notes : read.kept).push(entry);
    return read;
  }
  function loadNotes(store, key) {
    const { value, unreadable } = loadEnveloped(store, { key: notesKey(key), read: readNotes });
    return { ...value ?? { notes: [], kept: [] }, unreadable };
  }
  function forgetPuzzle(store, key) {
    store.removeData(notesKey(key));
    store.removeData(restartedKey(key));
    store.removeData(changesKey(key));
  }
  var NOTES_INDEX = { prefix: NOTES_PREFIX, indexKey: INDEX_KEY, forget: forgetPuzzle };
  function leaveIndexWhenBare(store, key) {
    if (store.getData(notesKey(key)) == null && store.getData(changesKey(key)) == null) store.setData(INDEX_KEY, readKeptIndex(store, NOTES_INDEX).filter((k) => k !== key));
  }
  function saveNotesTo(store, key, notes, kept = []) {
    const entries = [...notes, ...kept];
    if (entries.length > 0) {
      saveIndexed(store, NOTES_INDEX, key, entries);
      return;
    }
    store.removeData(notesKey(key));
    leaveIndexWhenBare(store, key);
  }
  function saveChangesTo(store, key, record) {
    if (record.changes.length === 0) {
      store.removeData(changesKey(key));
      leaveIndexWhenBare(store, key);
      return;
    }
    writeAt(store, NOTES_INDEX, readKeptIndex(store, NOTES_INDEX), key, changesKey(key), record, (k, v) => saveEnveloped(store, k, v));
  }
  var UNREADABLE_CHANGES_MESSAGE = "This puzzle's note history cannot be read, so Text Anywhere sets it aside: the notes stay as they are, but Undo does not bring back the note changes made before now.";
  var UNSAVABLE_MESSAGE = "This puzzle's saved notes cannot be read, so Text Anywhere leaves them as they are and does not save notes on this puzzle. Clear all or Restart replaces them.";
  function noteSession({ store, report }) {
    let key = null;
    let kept = [];
    let savable = true;
    const reportKept = () => {
      const unread = kept.filter((entry) => !isOldEntry(entry)).length;
      if (unread > 0) report(`${unread} of this puzzle's saved notes could not be read, so Text Anywhere does not show them and keeps them as they are.`, `kept ${key}`);
    };
    function dropLeftoverRestarted() {
      if (key === null) return;
      try {
        store.removeData(restartedKey(key));
      } catch (err) {
        report(`Text Anywhere could not remove the notes an earlier version kept for Restart: ${err.message}`);
      }
    }
    function touchOpened(loaded, puzzle) {
      if (loaded.notes.length + loaded.kept.length === 0) return;
      try {
        if (store.getData(INDEX_KEY) !== null) moveIndexed(store, NOTES_INDEX, readKeptIndex(store, NOTES_INDEX), puzzle);
      } catch (err) {
        report(`Text Anywhere could not keep this puzzle's notes among the ${KEPT_PUZZLES} kept: ${err.message}`);
      }
    }
    return {
      /** @param {string} puzzle */
      load(puzzle) {
        key = puzzle;
        dropLeftoverRestarted();
        const loaded = loadNotes(store, key);
        kept = loaded.kept;
        savable = loaded.unreadable === void 0;
        if (!savable) report(UNSAVABLE_MESSAGE, `unsavable ${key}`);
        reportKept();
        touchOpened(loaded, puzzle);
        return loaded.notes;
      },
      /** @param {TextNote[]} notes */
      save(notes) {
        if (key === null) return;
        reportKept();
        if (!savable) {
          report(UNSAVABLE_MESSAGE, `unsavable ${key}`);
          return;
        }
        try {
          saveNotesTo(store, key, notes, kept);
        } catch (err) {
          report(`Text Anywhere could not save this puzzle's notes: ${err.message}`);
        }
      },
      // A record that cannot be read is copied aside by `loadEnveloped` and reads as none, and the solver is told, as for notes that cannot be read.
      loadChanges() {
        if (key === null) return null;
        try {
          const { value, unreadable } = loadEnveloped(store, { key: changesKey(key), read: readChanges });
          if (unreadable !== void 0) report(UNREADABLE_CHANGES_MESSAGE, `unreadable changes ${key}`);
          return value ?? null;
        } catch (err) {
          report(`Text Anywhere cannot read this puzzle's note history, so Undo does not bring back its note changes: ${err.message}`);
          return null;
        }
      },
      /** @param {{ start: unknown[], changes: UndoChange[] }} record */
      saveChanges(record) {
        if (key === null) return;
        try {
          saveChangesTo(store, key, record);
        } catch (err) {
          report(`Text Anywhere could not save this puzzle's note history: ${err.message}`);
        }
      },
      // An explicit wipe (Clear all, Restart) may write over saved notes that could not be read.
      replaceUnreadable() {
        savable = true;
      }
    };
  }

  // src/text-anywhere/saving.js
  function createSaving({ textTool, undoMarks, savedData, state, parts }) {
    const reported = /* @__PURE__ */ new Set();
    function report(message, id = message) {
      console.warn(`text-anywhere: ${message}`);
      if (reported.has(id) || document.querySelector(".dialog-overlay")) return;
      reported.add(id);
      textTool.run(() => Framework.showDialog({
        parts: [{ tag: "text", content: message }, { tag: "options", options: [{ tag: "button", content: OK_LABEL }] }],
        centerOverBoard: true
      }));
    }
    function forgetParsedTexts() {
      const texts = new Set(state.puzzleNotes.map((note) => note.text));
      for (const text of parsedTexts.keys()) if (!texts.has(text)) parsedTexts.delete(text);
    }
    const session = noteSession({ store: savedData, report });
    const savedNotes = {
      ...session,
      save(notes) {
        if (!restoreAnswered()) session.save(notes);
      },
      saveChanges(record) {
        if (!restoreAnswered()) session.saveChanges(record);
      }
    };
    function writeNotes(notes = state.puzzleNotes) {
      forgetParsedTexts();
      savedNotes.save(notes);
    }
    const marks = createMarkTimeline({ pen: UNDO_MARK.pen });
    const marking = () => !undoMarks.off;
    function saveNotes(before) {
      if (!marking()) {
        writeNotes();
        return;
      }
      sendMark(before);
    }
    function sendMark(before) {
      const change = diffItems(before, state.puzzleNotes);
      if (state.markShow && change.length > 0) {
        catchUpMarks();
        state.puzzleNotes = applyChange(marks.shown(), change);
      }
      writeNotes();
      if (change.length === 0) return;
      state.loadedMarks = null;
      marks.expectMark(state.puzzleNotes, change);
      undoMarks.run(() => sendUndoMark(Framework.app, UNDO_MARK));
    }
    const gestureHold = noteHold();
    function releaseHeld() {
      const before = gestureHold.end();
      if (before) saveNotes(before);
    }
    function showMarkedNotes() {
      state.markShow ??= { rebuilt: false };
      parts.board.inFrame("undoMarks", applyMarkedNotes, undoMarks);
    }
    function stepMarks() {
      const { changed, save, rebuild } = marks.step(Framework.app.puzzle.undoStack);
      if (save) savedNotes.saveChanges(marks.snapshot());
      if (changed || rebuild) showMarkedNotes();
    }
    function marksLoaded() {
      marks.stackLoaded();
      showMarkedNotes();
    }
    function catchUpMarks() {
      if (!marks.rebuildDue()) return;
      if (state.markShow) state.markShow.rebuilt = true;
      if (state.loadedMarks) {
        reconcileMarks(state.loadedMarks);
        return;
      }
      if (marks.rebuild(Framework.app.puzzle.undoStack).save) savedNotes.saveChanges(marks.snapshot());
    }
    function applyMarkedNotes() {
      if (!state.markShow) return;
      if (state.textBox) parts.textBox.finishText();
      catchUpMarks();
      const { rebuilt } = state.markShow;
      state.markShow = null;
      gestureHold.drop();
      parts.gestures.endGesture();
      const chosen = parts.noteList.selectedNotes();
      if (rebuilt) parts.noteList.setNotesHidden(false);
      state.puzzleNotes = marks.shown().slice();
      state.selected = chosen.map((note) => state.puzzleNotes.indexOf(note)).filter((i) => i !== -1);
      writeNotes();
      saveWithProgress();
      parts.noteList.redraw();
    }
    function reconcileMarks({ saved, record }) {
      marks.load(record);
      marks.rebuild(Framework.app.puzzle.undoStack);
      if (!sameItems(marks.shown(), saved)) {
        marks.unmarkedEdit(saved);
        savedNotes.saveChanges(marks.snapshot());
      }
    }
    function oneNoteEdit(saved) {
      const stack = Framework.app.puzzle.undoStack;
      if (stack.length === 0) return marks.describesWithOneNoteEdit(saved);
      marks.rebuild(stack);
      return marks.shownWithOneNoteEdit(saved);
    }
    function loadMarks() {
      if (!marking()) return;
      undoMarks.run(() => {
        const saved = state.puzzleNotes;
        const record = savedNotes.loadChanges();
        marks.load(record ? { start: readNotes(record.start).notes, changes: record.changes } : { start: saved });
        if (record && !marks.describes(saved) && !oneNoteEdit(saved)) {
          marks.load({ start: saved });
          savedNotes.saveChanges(marks.snapshot());
        }
        state.loadedMarks = { saved, record: marks.snapshot() };
        reconcileMarks(state.loadedMarks);
        state.puzzleNotes = marks.shown().slice();
      });
    }
    function saveWithProgress() {
      if (state.markShow) parts.board.flushFrame();
      if (state.markShow || gestureHold.active() || pressOf(state)) return;
      if (!state.textBox) writeNotes();
      undoMarks.run(() => {
        if (!marks.rebuildDue()) savedNotes.saveChanges(marks.snapshot());
      });
    }
    const startHold = () => gestureHold.start(state.puzzleNotes);
    const dropHold = () => gestureHold.drop();
    const loadSaved = (key) => savedNotes.load(key);
    const replaceUnreadable = () => savedNotes.replaceUnreadable();
    function restartMarks() {
      if (!marking()) return;
      marks.restart();
      savedNotes.saveChanges(marks.snapshot());
    }
    return { releaseHeld, saveNotes, writeNotes, startHold, dropHold, forgetParsedTexts, loadMarks, loadSaved, replaceUnreadable, restartMarks, marking, marksLoaded, stepMarks, saveWithProgress };
  }

  // lib/browser.js
  var isFirefox = () => globalThis.CSS?.supports("-moz-appearance", "none") === true;

  // src/text-anywhere/drag.js
  var NUDGE_PX = 1;
  var NUDGE_SHIFT_PX = 10;
  var NUDGE_MAX_PX = 8;
  var NUDGE_SHIFT_MAX_PX = 40;
  var SNAP_PX = 4;
  var CELL_UNITS = 64;
  function gridLines(cells, lineAt) {
    return Array.from({ length: cells + 3 }, (_, i) => lineAt(i - 1));
  }
  function snapAxis(lo, hi, { lines, others = [], reach = 0 }) {
    const middle = (lo + hi) / 2;
    let best = null;
    const consider = (from, to, guide) => {
      const shift = to - from;
      if (Math.abs(shift) <= SNAP_PX && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, guide };
    };
    if (hi + reach >= lines[0] && lo - reach <= lines[lines.length - 1]) {
      lines.forEach((line, i) => {
        consider(lo - reach, line, line);
        consider(hi + reach, line, line);
        if (i < lines.length - 1) consider(middle, (line + lines[i + 1]) / 2, (line + lines[i + 1]) / 2);
      });
    }
    for (const other of others) {
      consider(lo, other.lo, other.lo - reach);
      consider(hi, other.hi, other.hi + reach);
      consider(middle, (other.lo + other.hi) / 2, (other.lo + other.hi) / 2);
    }
    return best;
  }
  var SNAP_MAX_SPEED = 0.5;
  var SPEED_WINDOW_MS = 100;
  var SETTLE_SLACK_MS = 20;
  function pointerSpeed(samples, now) {
    const recent = samples.filter(([, , sampled]) => sampled >= now - SPEED_WINDOW_MS);
    if (recent.length < 2) return 0;
    const [x, y, sampledAt] = recent[0];
    const [lastX, lastY] = recent[recent.length - 1];
    return Math.hypot(lastX - x, lastY - y) / Math.max(now - sampledAt, 1);
  }
  var isPlacing = (samples, now) => pointerSpeed(samples, now) < SNAP_MAX_SPEED;
  var lockedAxis = ([dx, dy]) => Math.abs(dx) >= Math.abs(dy) ? 1 : 0;
  var axisLocked = (delta, locked) => locked ? delta.map((v, axis) => axis === lockedAxis(delta) ? 0 : v) : delta;
  var WINDOW_PAD_PX = 20;
  function viewShift(box, win) {
    const room = { left: win.left + WINDOW_PAD_PX - REACH_MARGIN_PX, top: win.top + WINDOW_PAD_PX - REACH_MARGIN_PX, right: win.right - WINDOW_PAD_PX + REACH_MARGIN_PX, bottom: win.bottom - WINDOW_PAD_PX + REACH_MARGIN_PX };
    const middle = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
    const [x, y] = reachablePoint(middle, [box.right - box.left, box.bottom - box.top], room);
    return [x - middle[0], y - middle[1]];
  }
  var nudgeStep = (heldMs, shift) => shift ? heldRamp(heldMs, NUDGE_SHIFT_PX, NUDGE_SHIFT_MAX_PX) : heldRamp(heldMs, NUDGE_PX, NUDGE_MAX_PX);

  // src/text-anywhere/text-box.js
  function createTextBox({ textTool, state, parts }) {
    let endedByEnter = false;
    function showTextBox(map) {
      if (!map) return;
      const { element, note } = state.textBox;
      element.style.translate = "";
      parts.noteView.styleNote(element, note, map);
      element.classList.toggle(EMPTY_CLASS, typedText(element) === "");
      markScrolling(element);
      const { left, top, right, bottom } = element.getBoundingClientRect();
      const shift = viewShift({ left, top, right, bottom }, { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight });
      element.style.translate = `${shift[0]}px ${shift[1]}px`;
      state.textBox.shift = shift;
      state.textBox.box = { left: left + shift[0], top: top + shift[1], right: right + shift[0], bottom: bottom + shift[1] };
      parts.board.showHandles(state.textBox.box);
      parts.board.showSelection(map);
      showEdgeCursor(state.lastMove);
    }
    function newNote(point, map) {
      const size = textSizeFor(newNoteWidth(state.look.width, boardSize()));
      const placed = placedNote(textNote(map.toBoard(point), "", state.color, size, state.background, state.look.opacity), point, map);
      const halfLine = LINE_HEIGHT * size / 2;
      return { ...placed, at: roundPoint([placed.at[0], placed.at[1] - halfLine]) };
    }
    function caretAt([x, y]) {
      const position = document.caretPositionFromPoint?.(x, y);
      if (position) return { node: position.offsetNode, offset: position.offset };
      const range = document.caretRangeFromPoint?.(x, y);
      return range ? { node: range.startContainer, offset: range.startOffset } : null;
    }
    function shownCaretIndex(element, point) {
      const caret = caretAt(point);
      if (!caret || !(element === caret.node || element.contains(caret.node))) return null;
      const range = document.createRange();
      range.setStart(element, 0);
      range.setEnd(caret.node, caret.offset);
      return range.toString().length;
    }
    function openText(index, point) {
      parts.keyHolds.endHolds();
      const map = boardMap();
      if (!map) return;
      parts.noteList.setNotesHidden(false);
      state.selected = [];
      const note = index === -1 ? newNote(point, map) : { ...state.puzzleNotes[index] };
      const closed = index === -1 ? null : note[NOTE_ELEMENT];
      const shownIndex = closed && point ? shownCaretIndex(closed, point) : null;
      const shownText = closed?.textContent;
      const element = parts.noteView.newTextBox(note, map);
      element.contentEditable = "plaintext-only";
      element.spellcheck = false;
      for (const type of ["mousedown", "touchstart"]) element.addEventListener(type, (event) => event.stopPropagation());
      element.addEventListener("blur", textTool.bind((event) => {
        if (!state.textBox || state.textBox.element !== element) return;
        if (isPanelControl(event.relatedTarget)) state.textBox.caret = window.getSelection().rangeCount ? window.getSelection().getRangeAt(0).cloneRange() : null;
        else finishText();
      }));
      element.addEventListener("beforeinput", textTool.bind(typeByCommand));
      let lastEditType = "";
      let insertingByCommand = false;
      element.addEventListener("input", textTool.bind((event) => {
        if (!state.textBox || state.textBox.element !== element) return;
        lastEditType = event.inputType;
        if (event.inputType === "insertText" && !insertingByCommand) afterTypedCharacter();
        showTextBox(boardMap());
        clearTimeout(openNoteSaveTimer);
        openNoteSaveTimer = setTimeout(textTool.bind(saveOpenNote), OPEN_NOTE_SAVE_MS);
      }));
      state.textBox = { index, note, element, before: state.puzzleNotes.slice() };
      notesLayer().append(element);
      parts.noteList.redraw();
      element.focus();
      window.getSelection().selectAllChildren(element);
      window.getSelection().collapseToEnd();
      if (shownIndex !== null && element.firstChild) window.getSelection().collapse(element.firstChild, rawOffset(note.text, shownText, shownIndex));
      function typeByCommand(event) {
        if (!isFirefox() || event.inputType !== "insertText" || event.isComposing || lastEditType === "insertLineBreak" || lastEditType === "insertParagraph") return;
        event.preventDefault();
        insertingByCommand = true;
        document.execCommand("insertText", false, event.data);
        insertingByCommand = false;
        afterTypedCharacter();
      }
    }
    function afterTypedCharacter() {
      state.textBox.swapCaret = replaceTypedSymbol();
      splitTypingUndo();
    }
    function replaceTypedSymbol() {
      const selection = window.getSelection();
      const { anchorNode, anchorOffset } = selection;
      if (!selection.isCollapsed || anchorNode?.nodeType !== window.Node.TEXT_NODE || !state.textBox.element.contains(anchorNode)) return null;
      const toCaret = document.createRange();
      toCaret.setStart(state.textBox.element, 0);
      toCaret.setEnd(anchorNode, anchorOffset);
      const nodeStart = toCaret.toString().length - anchorOffset;
      const found = symbolJustTyped(state.textBox.element.textContent, nodeStart + anchorOffset);
      if (!found || found.start < nodeStart) return null;
      const range = document.createRange();
      range.setStart(anchorNode, found.start - nodeStart);
      range.setEnd(anchorNode, found.end - nodeStart);
      selection.removeAllRanges();
      selection.addRange(range);
      document.execCommand("insertText", false, found.symbol);
      if (found.end - nodeStart !== anchorOffset) selection.modify("move", "forward", "character");
      return { node: selection.anchorNode, offset: selection.anchorOffset };
    }
    function caretIsAt(spot) {
      const { isCollapsed, anchorNode, anchorOffset } = window.getSelection();
      return Boolean(spot) && isCollapsed && anchorNode === spot.node && anchorOffset === spot.offset;
    }
    function splitTypingUndo() {
      const selection = window.getSelection();
      if (!selection.rangeCount) return;
      const range = selection.getRangeAt(0);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    function returnFocusToNote() {
      if (!state.textBox || !("caret" in state.textBox)) return;
      const { element, caret } = state.textBox;
      delete state.textBox.caret;
      element.focus();
      if (!caret) return;
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(caret);
    }
    const isPanelControl = (target) => Boolean(target?.closest?.(`${PANEL} button.digit[data-key], ${PANEL} .${SLIDERS_CLASS}, ${PANEL} .${BACKGROUND_CLASS}`));
    const typedText = (element) => element.textContent.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
    const OPEN_NOTE_SAVE_MS = 500;
    let openNoteSaveTimer;
    function closingText({ index, element }) {
      const typed = typedText(element);
      return typed === (index === -1 ? "" : state.puzzleNotes[index].text) ? typed : closedText(closedSymbols(typed));
    }
    function saveOpenNote() {
      clearTimeout(openNoteSaveTimer);
      if (!state.textBox) return;
      const text = closingText(state.textBox);
      if (text === "" && !state.textBox.saved) return;
      const { index, note } = state.textBox;
      state.textBox.saved = true;
      parts.saving.writeNotes(notesAfterClose(state.puzzleNotes, index, note, text).notes);
    }
    function closeTextBox() {
      clearTimeout(openNoteSaveTimer);
      const open = state.textBox;
      state.textBox = null;
      dropGesture(state, gestureOf(state, "resize"));
      holdCursor(null);
      open.element.remove();
      parts.board.showHandles(null);
      return open;
    }
    function finishText() {
      const open = closeTextBox();
      const back = state.returnTool;
      state.returnTool = null;
      const { index, note, saved } = open;
      const text = closingText(open);
      const resized = index !== -1 && String(note.box) !== String(state.puzzleNotes[index].box);
      let left = index;
      const changed = noteChanged(note, text, index === -1 ? null : state.puzzleNotes[index]);
      if (changed) ({ notes: state.puzzleNotes, index: left } = notesAfterClose(state.puzzleNotes, index, note, text));
      parts.board.renderNotes();
      if (changed && resized && text !== "") parts.board.snapToPixels([index]);
      if (changed) parts.saving.saveNotes(open.before);
      else if (saved) parts.saving.writeNotes();
      parts.panel.showPanelValues();
      if (back && Framework.app.tool === TOOL_NAME) Framework.app.changeTool(back);
      return left;
    }
    function openNoteOnDoubleClick(event) {
      if (event.button !== PRIMARY_BUTTON || event.detail < 2 || state.textBox || Framework.app.tool === TOOL_NAME || !notesLayer() || overControl(event)) return;
      if (!(event.target instanceof window.Element) || event.target.closest(ABOVE_NOTES)) return;
      const point = eventPoint(event);
      const index = parts.board.indexOfNote(parts.board.noteAt(point, 0));
      if (index === -1) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const before = Framework.app.prevTool || Framework.app.tool;
      Framework.app.changeTool(TOOL_NAME);
      openText(index, point);
      state.returnTool = before;
    }
    function keepBoxKeys(event) {
      if (event.type === "keydown") endedByEnter = false;
      if (event.type === "keyup" && event.key === "Enter" && endedByEnter) {
        endedByEnter = false;
        event.stopImmediatePropagation();
        return;
      }
      if (!state.textBox || event.target !== state.textBox.element) return;
      event.stopImmediatePropagation();
      if (event.type !== "keydown" || event.isComposing) return;
      if (event.key === "Tab") event.preventDefault();
      if (event.key === "Backspace" && caretIsAt(state.textBox.swapCaret)) {
        event.preventDefault();
        document.execCommand("undo");
        window.getSelection().collapseToEnd();
      }
      state.textBox.swapCaret = null;
      if (event.key === "Escape" || event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        const resize = gestureOf(state, "resize");
        if (resize && !resize.cancelled) return parts.resize.cancelResize();
        endedByEnter = event.key === "Enter";
        const left = finishText();
        if (left !== -1 && Framework.app.tool === TOOL_NAME) parts.noteList.select([left]);
      }
    }
    function finishTextOnPress(event) {
      forgetPress();
      if (pressIsClaimed() || !state.textBox || state.textBox.element.contains(event.target) || parts.board.isHandle(event.target) || isPanelControl(event.target)) return;
      const left = event.button === PRIMARY_BUTTON;
      const onEdge = left && onOpenEdge(eventPoint(event));
      const onOther = left && !onEdge && parts.board.pressedNote(event);
      if (onEdge || onOther) state.returnTool = null;
      const closed = finishText();
      state.edgeNote = onEdge && closed !== -1 ? state.puzzleNotes[closed][NOTE_ELEMENT] : null;
      state.pressFinishedText = !(onOther || state.edgeNote);
    }
    function forgetPress() {
      state.pressFinishedText = false;
      state.edgeNote = null;
    }
    const onOpenEdge = (point) => Boolean(state.textBox) && inBox(point, grownBox(state.textBox.box, HIT_MARGIN_PX)) && !inBox(point, state.textBox.box);
    let edgeCursor = false;
    function showEdgeCursor(move) {
      const over = Boolean(move) && !pressOf(state) && onOpenEdge(eventPoint(move)) && !overControl(move);
      if (over !== edgeCursor) holdCursor(over ? "move" : null);
      edgeCursor = over;
    }
    function keepNoteFocus(event) {
      if (state.textBox && isPanelControl(event.target) && !event.target.closest(`.${SLIDERS_CLASS} input`)) event.preventDefault();
    }
    return { returnFocusToNote, showTextBox, finishText, openText, closeTextBox, saveOpenNote, keepBoxKeys, showEdgeCursor, forgetPress, keepNoteFocus, openNoteOnDoubleClick, finishTextOnPress };
  }

  // src/text-anywhere/resize.js
  function createResize({ state, parts }) {
    const resizedIndex = () => state.textBox ? state.textBox.index : state.selected.length === 1 ? state.selected[0] : null;
    function startResize(event, corner) {
      event.preventDefault();
      event.stopPropagation();
      const index = resizedIndex();
      if (event.button !== PRIMARY_BUTTON || index === null || pressOf(state)) return;
      const map = boardMap();
      if (!map) return;
      const note = parts.noteList.readNote(index);
      const element = state.textBox ? state.textBox.element : note[NOTE_ELEMENT];
      const unit = state.textBox || note.fixed ? 1 : map.scale;
      const box = contentBox(element, unit);
      const [x, y] = eventPoint(event);
      const shift = state.textBox?.shift ?? [0, 0];
      const grabbed = cornerPoint(box, corner);
      const anchor = cornerPoint(box, corner, true).map((v, i) => v - shift[i]);
      const autoSize = unresizedSize(element, unit, map.scale);
      parts.gestures.begin({ kind: "resize", index, note, corner, anchor, offset: [grabbed[0] - x, grabbed[1] - y], autoSize, to: null });
      holdCursor(cornerCursor(corner));
    }
    function unresizedSize(element, unit, scale) {
      const { style } = element;
      const names = ["width", "height", "maxWidth", "maxHeight"];
      const kept = names.map((name) => (
        /** @type {const} */
        [name, style[name]]
      ));
      const { scrollTop } = element;
      kept.forEach(([name]) => {
        style[name] = "";
      });
      const box = contentBox(element, unit);
      kept.forEach(([name, value]) => {
        style[name] = value;
      });
      element.scrollTop = scrollTop;
      return [box.right - box.left, box.bottom - box.top].map((side) => side / scale);
    }
    function resizeMove(event) {
      const resize = gestureOf(state, "resize");
      if (!resize) return;
      event.stopImmediatePropagation();
      const released = !(event.buttons & PRIMARY_HELD);
      if (released || resizedIndex() === null) {
        if (released) state.pressHeld = false;
        loseResize(event);
        return;
      }
      if (resize.cancelled) return;
      resize.to = eventPoint(event);
      parts.board.inFrame("resize", showResize);
    }
    function showResize() {
      const resize = gestureOf(state, "resize");
      if (!resize?.to || resize.cancelled) return;
      const { index, note, corner, anchor, offset, autoSize, to } = resize;
      const map = boardMap();
      if (!map) return;
      const shift = state.textBox?.shift ?? [0, 0];
      const resized = resizedNote(note, anchor, [to[0] + offset[0] - shift[0], to[1] + offset[1] - shift[1]], map, corner, autoSize);
      parts.noteList.writeNote(index, resized);
    }
    function loseResize(event) {
      if (!gestureOf(state, "resize").cancelled && resizedIndex() !== null) cancelResize();
      endResize(event);
    }
    function endResize(event) {
      const resize = gestureOf(state, "resize");
      if (!resize) return;
      event?.stopImmediatePropagation();
      parts.board.flushFrame();
      const { index, note, cancelled } = resize;
      dropGesture(state, resize);
      holdCursor(null);
      if (cancelled || state.textBox || String(state.puzzleNotes[index]?.box) === String(note.box)) return;
      const map = boardMap();
      if (!map) return parts.noteList.writeNote(index, note);
      const before = state.puzzleNotes.slice();
      before[index] = note;
      parts.board.keepDrawnPoints([index], map);
      parts.board.renderNotes();
      parts.board.snapToPixels([index]);
      parts.saving.saveNotes(before);
    }
    function resetSize() {
      const index = resizedIndex();
      if (index === null) return;
      const note = parts.noteList.readNote(index);
      if (!state.textBox && !note.box) return;
      const before = state.puzzleNotes.slice();
      parts.noteList.writeNote(index, autoSized(note));
      if (!state.textBox) {
        parts.board.snapToPixels([index]);
        parts.saving.saveNotes(before);
      }
    }
    function cancelResize() {
      const resize = gestureOf(state, "resize");
      const { index, note } = resize;
      resize.cancelled = true;
      parts.noteList.writeNote(index, note);
    }
    return { resetSize, startResize, cancelResize, loseResize, endResize, resizeMove };
  }

  // src/text-anywhere/gestures.js
  function createGestures({ state, parts }) {
    const notesOnBoard = (map) => state.puzzleNotes.map((note) => boardView(note, map.toBoard));
    function recordSample(d, point) {
      const now = window.performance.now();
      d.samples = [...d.samples.filter(([, , time]) => time >= now - SPEED_WINDOW_MS), [...point, now]];
      clearTimeout(d.settle);
      if (d.move) d.settle = setTimeout(() => {
        if (state.gesture === d) parts.board.inFrame("drag", dragMoves);
      }, SPEED_WINDOW_MS + SETTLE_SLACK_MS);
    }
    function clearDrag(d, between = () => {
    }) {
      clearTimeout(d.settle);
      between();
      d.rectangle?.remove();
      if (state.previewed) {
        state.previewed = null;
        parts.board.showSelection(boardMap());
      }
    }
    function endDrag(click = () => {
    }) {
      const ended = gestureOf(state, "drag");
      dropGesture(state, ended);
      clearDrag(ended, () => holdCursor(null));
      if (ended.cancelled) return;
      if (isClick(ended.points)) click(ended);
      else if (ended.move) endMove(ended);
      else if (ended.start === -1) selectInRectangle(ended, click);
    }
    function cancelDrag() {
      const d = gestureOf(state, "drag");
      if (d.move) clearMove(d);
      clearDrag(d);
      Object.assign(d, { move: null, rectangle: null, pending: [], cancelled: true });
      parts.noteList.redraw();
    }
    function endGesture(kept = false) {
      parts.keyHolds.endHolds();
      parts.board.flushFrame();
      dropGesture(state, gestureOf(state, "erase"));
      if (!kept) state.pressHeld = false;
      const drag = gestureOf(state, "drag");
      if (drag && !kept && !drag.cancelled) cancelDrag();
      if (drag) endDrag();
      if (gestureOf(state, "resize")) kept ? parts.resize.endResize() : parts.resize.loseResize();
    }
    function begin(record) {
      parts.keyHolds.endHolds();
      state.pressHeld = true;
      return startGesture(state, record);
    }
    function clickNote({ start, points, shift, detail }) {
      if (start === -1) {
        if (state.selected.length) parts.noteList.select([]);
        else parts.textBox.openText(-1, points[0]);
      } else if (detail >= 2) parts.textBox.openText(start, points[0]);
      else if (shift) parts.noteList.select(state.selected.includes(start) ? state.selected.filter((i) => i !== start) : [...state.selected, start]);
      else parts.noteList.select([start]);
    }
    function rectangleBox({ points }) {
      const [[ax, ay], [bx, by]] = [points[0], points[points.length - 1]];
      return { left: Math.min(ax, bx), top: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) };
    }
    const notesInRectangle = (d, map) => state.notesHidden ? [] : notesTouched(notesOnBoard(map), map.toBoard(d.points[0]), map.toBoard(d.points[d.points.length - 1]), state.look.outline);
    function showRectangle(d) {
      if (!d.rectangle) {
        d.rectangle = document.createElement("div");
        d.rectangle.className = RECTANGLE_CLASS;
        notesLayer().appendChild(d.rectangle);
      }
      const box = rectangleBox(d);
      placeOver(d.rectangle, { left: box.left, top: box.top, right: box.left + box.width, bottom: box.top + box.height });
      const map = boardMap();
      if (!map) return;
      state.previewed = rectangleSelection(d, notesInRectangle(d, map));
      parts.board.showSelection(map);
    }
    const rectangleSelection = (d, touched) => d.shift ? [.../* @__PURE__ */ new Set([...state.selected, ...touched])] : touched;
    function selectInRectangle(d, click) {
      const map = boardMap();
      if (!map) return;
      const touched = notesInRectangle(d, map);
      if (touched.length === 0 && isSmallRectangle(d.points)) return click(d);
      parts.noteList.select(rectangleSelection(d, touched));
    }
    const dragDelta = (d, [px, py] = d.points[d.points.length - 1]) => [px - d.points[0][0], py - d.points[0][1]];
    const dragOffset = (d, point) => axisLocked(dragDelta(d, point), state.holdShift);
    function showMove(d, map) {
      const { offset: [dx, dy], guides } = snappedOffset(d, map);
      d.shown = [dx, dy];
      parts.board.showHandles(null);
      parts.board.showSelection(map, [dx, dy]);
      showGuides(guides);
      const dark = darkPageColor() !== "";
      for (const { note } of d.move) {
        const element = note[NOTE_ELEMENT];
        if (!element) continue;
        if (dark) parts.board.showNote(element, note, map, parts.noteView.backdropOf(note, map, [dx, dy]));
        const [x, y] = screenPoint(note, map.toScreen);
        const [tx, ty] = note.fixed ? [dx, dy] : map.toBoard([x + dx, y + dy]).map((v, i) => v - drawnPoint(note)[i]);
        element.style.translate = `${tx}px ${ty}px`;
        element.style.opacity = String(noteOpacity(note) * MOVING_OPACITY);
      }
    }
    function snappedOffset(d, map) {
      const raw = dragOffset(d);
      const note = state.puzzleNotes[d.start];
      if (!note) return { offset: raw, guides: [] };
      const reach = SELECTION_OFFSET_PX + SELECTION_OUTLINE_PX / 2;
      const lines = (axis) => gridLines(Framework.app.grid[axis === 0 ? "cols" : "rows"], (k) => map.toScreen(axis === 0 ? [k * CELL_UNITS, 0] : [0, k * CELL_UNITS])[axis]);
      const box = noteScreenBox(note, map, state.look.outline);
      const others = state.puzzleNotes.filter((other, i) => !d.move.some(({ index }) => index === i)).map((other) => noteScreenBox(other, map, state.look.outline));
      const sides = [["left", "right"], ["top", "bottom"]];
      const snaps = sides.map(([near, far], axis) => snapAxis(box[near] + raw[axis], box[far] + raw[axis], {
        lines: lines(axis),
        reach,
        others: others.map((other) => ({ lo: other[near], hi: other[far] }))
      }));
      if (!isPlacing(d.samples, window.performance.now())) return { offset: raw, guides: [] };
      const locked = state.holdShift ? lockedAxis(dragDelta(d)) : -1;
      if (locked !== -1) snaps[locked] = null;
      const offset = raw.map((v, axis) => v + (snaps[axis]?.shift ?? 0));
      if (!parts.board.movedBy(d.move, offset, map).every(({ middle }) => parts.board.reachable(middle))) return { offset: raw, guides: [] };
      const ratio = window.devicePixelRatio;
      d.origin ??= (({ left, top }) => [left, top])(note[NOTE_ELEMENT].getBoundingClientRect());
      const crisp = d.origin.map((side, axis) => Math.round((side + offset[axis]) * ratio) / ratio - side - offset[axis]);
      return { offset: offset.map((v, axis) => v + crisp[axis]), guides: snaps.map((snap, axis) => snap ? snap.guide + crisp[axis] : null) };
    }
    function showGuides(guides) {
      const layer = notesLayer();
      ["x", "y"].forEach((axis, i) => {
        let line = (
          /** @type {HTMLElement | null} */
          layer.querySelector(`.${GUIDE_CLASS}[data-axis="${axis}"]`)
        );
        if (guides?.[i] == null) return line?.remove();
        line ??= layer.appendChild(Object.assign(document.createElement("div"), { className: GUIDE_CLASS }));
        line.dataset.axis = axis;
        const at = `${roundToTenth(guides[i] - GUIDE_PX / 2)}px`;
        const thick = `${GUIDE_PX}px`;
        Object.assign(line.style, axis === "x" ? { left: at, top: "0", width: thick, height: "100%" } : { top: at, left: "0", height: thick, width: "100%" });
      });
    }
    function clearMove(d) {
      showGuides(null);
      for (const { note } of d.move) if (note[NOTE_ELEMENT]) Object.assign(note[NOTE_ELEMENT].style, { translate: "", opacity: String(noteOpacity(note)) });
    }
    function dragMoves() {
      const d = gestureOf(state, "drag");
      if (!d || d.cancelled) return;
      const map = boardMap();
      if (!map) return;
      for (const point of d.pending.splice(0)) if (!d.move || moveKeepsReachable(d, point, map)) d.points.push(point);
      if (isClick(d.points)) return;
      if (d.move) {
        holdCursor("move");
        showMove(d, map);
      } else if (d.start === -1) showRectangle(d);
    }
    const moveKeepsReachable = (d, point, map) => parts.board.movedBy(d.move, dragOffset(d, point), map).every(({ middle }) => parts.board.reachable(middle));
    function endMove(d) {
      const before = state.puzzleNotes.slice();
      const map = boardMap();
      if (!map) return clearMove(d);
      parts.board.place(parts.board.movedBy(d.move, d.shown, map), map);
      clearMove(d);
      const indices = d.move.map(({ index }) => index);
      parts.board.keepDrawnPoints(indices, map);
      parts.board.renderNotes();
      parts.board.snapToPixels(indices);
      parts.saving.saveNotes(before);
    }
    function endErase() {
      const erase = gestureOf(state, "erase");
      dropGesture(state, erase);
      const { touched } = erase;
      const before = state.puzzleNotes.slice();
      if (!parts.noteList.keepNotes((note) => !touched.has(note))) return;
      parts.saving.saveNotes(before);
      parts.noteList.redraw();
    }
    function touchAlong(from, to, map) {
      const [a, b] = [from, to].map(map.toScreen);
      for (const note of state.puzzleNotes) {
        if (touchesBox(grownBox(noteScreenBox(note, map, state.look.outline), HIT_MARGIN_PX), a, b)) gestureOf(state, "erase").touched.add(note);
      }
    }
    function touchMoves() {
      const erase = gestureOf(state, "erase");
      if (!erase) return;
      const map = boardMap();
      if (!map) return;
      for (const point of erase.pending.splice(0)) {
        const at = map.toBoard(point);
        touchAlong(erase.last, at, map);
        erase.last = at;
      }
    }
    function startErase(point, map) {
      const at = map.toBoard(point);
      begin({ kind: "erase", last: at, pending: [], touched: /* @__PURE__ */ new Set() });
      touchAlong(at, at, map);
    }
    function moveErase(event) {
      gestureOf(state, "erase").pending.push(eventPoint(event));
      parts.board.inFrame("erase", touchMoves);
    }
    function finishErase(event) {
      gestureOf(state, "erase").pending.push(eventPoint(event));
      touchMoves();
      endErase();
    }
    function startDrag(event, start) {
      const point = eventPoint(event);
      const shift = event.shiftKey;
      if (start !== -1 && !shift && !state.selected.includes(start)) parts.noteList.select([start]);
      const move = start === -1 || shift ? null : state.selected.map((index) => ({ index, note: state.puzzleNotes[index] }));
      begin({ kind: "drag", start, move, points: [point], pending: [], samples: [[...point, window.performance.now()]], settle: null, shift, detail: event.detail, rectangle: null });
    }
    function moveDrag(event) {
      const drag = gestureOf(state, "drag");
      if (event.type === "mousemove") state.holdShift = event.shiftKey;
      if (drag.cancelled) return;
      drag.pending.push(eventPoint(event));
      recordSample(drag, eventPoint(event));
      parts.board.inFrame("drag", dragMoves);
    }
    const finishDrag = () => endDrag(clickNote);
    return { begin, showMove, endGesture, cancelDrag, clearDrag, clearMove, dragMoves, endDrag, startErase, moveErase, finishErase, startDrag, moveDrag, finishDrag };
  }

  // src/text-anywhere/key-holds.js
  var ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  var DELETE_KEYS = { Delete: true, Backspace: true };
  function createKeyHolds({ state, parts }) {
    function nudgeSelected(direction, step) {
      const map = boardMap();
      if (!map) return;
      const moved = parts.board.movedBy(state.selected.map((index) => ({ index, note: state.puzzleNotes[index] })), direction.map((v) => v * step), map);
      if (!moved.every(({ middle }) => parts.board.reachable(middle))) return;
      parts.saving.startHold();
      parts.board.place(moved, map);
      parts.board.keepDrawnPoints(state.selected, map);
      hideChrome();
      parts.noteList.redraw();
      if (NUDGE_PX * window.devicePixelRatio >= 1) parts.board.snapToPixels(state.selected);
    }
    const CHROME_BACK_MS = 300;
    let chromeTimer = null;
    function hideChrome() {
      notesLayer().classList.add(NUDGING_CLASS);
      clearTimeout(chromeTimer);
      chromeTimer = setTimeout(showChrome, CHROME_BACK_MS);
    }
    function showChrome() {
      if (chromeTimer === null) return;
      clearTimeout(chromeTimer);
      chromeTimer = null;
      notesLayer().classList.remove(NUDGING_CLASS);
    }
    function endNudge() {
      stopHold();
      parts.saving.releaseHeld();
    }
    const heldKeys = () => gestureOf(state, "hold");
    const holdRecord = () => heldKeys() ?? startGesture(state, { kind: "hold", arrows: /* @__PURE__ */ new Set(), start: 0, timer: null, sizeKey: null });
    function dropIdleHold() {
      const held = heldKeys();
      if (held && held.arrows.size === 0 && held.sizeKey === null) dropGesture(state, held);
    }
    function stopHold() {
      const held = heldKeys();
      if (!held) return;
      clearInterval(held.timer);
      held.timer = null;
      held.arrows.clear();
      dropIdleHold();
    }
    function repeatNudge() {
      const held = heldKeys();
      if (!held) return;
      if (state.selected.length === 0) return stopHold();
      const step = nudgeStep(Date.now() - held.start, state.holdShift);
      if (step === 0) return;
      const direction = [...held.arrows].reduce(([x, y], key) => [x + ARROWS[key][0], y + ARROWS[key][1]], [0, 0]);
      nudgeSelected(direction, step);
    }
    function pressArrow(key, shift) {
      nudgeSelected(ARROWS[key], shift ? NUDGE_SHIFT_PX : NUDGE_PX);
      const held = holdRecord();
      if (held.arrows.size === 0) {
        held.start = Date.now();
        held.timer = setInterval(repeatNudge, HELD_TICK_MS);
      }
      held.arrows.add(key);
    }
    const sizeHold = sliderKeyHold((hold) => {
      if (state.textBox || dialogIsOpen()) {
        endSizeHold();
        return sizeHold.stop();
      }
      const steps = heldSliderSteps(Date.now() - hold.start);
      if (steps > 0) parts.looks.stepSize(hold.direction, steps);
    });
    function pressSizeKey(code, direction) {
      parts.looks.stepSize(direction);
      holdRecord().sizeKey = code;
      sizeHold.press(code, direction);
    }
    function endSizeHold() {
      const held = heldKeys();
      if (held) held.sizeKey = null;
      dropIdleHold();
      parts.saving.releaseHeld();
    }
    function releaseKey(event) {
      sizeHold.release(event.code);
      const held = heldKeys();
      if (held && event.code === held.sizeKey) endSizeHold();
      held?.arrows.delete(event.key);
      if (held?.arrows.size > 0 || !ARROWS[event.key]) return;
      endNudge();
    }
    function stopSizeHold() {
      const held = heldKeys();
      if (held) held.sizeKey = null;
      dropIdleHold();
      sizeHold.stop();
    }
    function endHolds() {
      endNudge();
      stopSizeHold();
    }
    return { endNudge, endHolds, stopHold, stopSizeHold, showChrome, pressArrow, pressSizeKey, releaseKey };
  }

  // src/text-anywhere/tool.js
  function createTool({ state, parts }) {
    return {
      name: TOOL_NAME,
      isTool: true,
      // True from a press that starts a drag, so SudokuPad starts no drag of its own and selects no cell; a press that only finished a text box does nothing else.
      /** @param {ElementEvent} event */
      handleInputdown(event) {
        if (event.type !== "mousedown") return false;
        if (pressOf(state)) return true;
        if (overControl(event)) return event.target.closest(`.${TRAY_CLASS}`) !== null;
        if (state.pressFinishedText) return true;
        const map = boardMap();
        if (!map) return false;
        if (event.button === SECONDARY_BUTTON) {
          if (!state.notesHidden) parts.gestures.startErase(eventPoint(event), map);
          return true;
        }
        if (event.button !== PRIMARY_BUTTON) return false;
        const element = state.edgeNote ?? parts.board.pressedNote(event);
        state.edgeNote = null;
        const box = (
          /** @type {HTMLElement | null} */
          event.target.closest(`.${CHECK_CLASS}`)
        );
        if (element && box) {
          parts.noteList.tickCheck(element, box);
          return true;
        }
        parts.gestures.startDrag(event, parts.board.indexOfNote(element));
        return true;
      },
      // A release the page never saw (off the window, or under another tool) leaves the button up on the next move.
      /** @param {MouseEvent} event */
      handleInputMove(event) {
        const erase = gestureOf(state, "erase");
        const drag = gestureOf(state, "drag");
        if (event.type === "mousemove" && (erase || drag) && !(event.buttons & (erase ? SECONDARY_HELD : PRIMARY_HELD))) {
          parts.gestures.endGesture();
          return false;
        }
        if (erase) parts.gestures.moveErase(event);
        else if (drag) parts.gestures.moveDrag(event);
        return Boolean(erase || drag);
      },
      /** @param {MouseEvent} event */
      handleInputup(event) {
        const erase = gestureOf(state, "erase");
        if (event.type === "mouseup" && (erase ? event.button === PRIMARY_BUTTON : gestureOf(state, "drag") && event.button === SECONDARY_BUTTON)) return true;
        parts.board.flushFrame();
        if (erase) parts.gestures.finishErase(event);
        else if (gestureOf(state, "drag")) parts.gestures.finishDrag();
        else return false;
        return true;
      },
      handleToolEnter() {
        parts.looks.saveFirstColors();
        notesLayer().classList.add(ACTIVE_CLASS);
        parts.panel.showPanel();
      },
      handleToolExit() {
        state.returnTool = null;
        notesLayer().classList.remove(ACTIVE_CLASS);
        state.lastMove = null;
        parts.board.showHover();
        parts.keyHolds.showChrome();
        parts.gestures.endGesture(Framework.app.prevTool === TOOL_NAME);
        if (state.textBox) parts.textBox.finishText();
        state.selected = [];
        parts.board.renderNotes();
        parts.panel.hidePanel();
        parts.panel.unmarkColor();
      },
      // A digit key or keypad button sends the button's data-value: here it picks a color, and true keeps it from entering anything in a cell.
      /** @param {string} value */
      handleToolButton(value) {
        const picked = savedColorNumber(value);
        if (picked !== void 0 && !pressOf(state)) parts.looks.pickColor(picked);
        return true;
      },
      // SudokuPad calls every tool's handleKeydown first, and true ends the keydown there: Shift would otherwise switch to Corner while held (its tempKey), and a Shift-drag would never reach Text Anywhere.
      /** @param {KeyboardEvent} event */
      handleKeydown(event) {
        if (Framework.app.tool !== TOOL_NAME) return false;
        state.holdShift = event.shiftKey;
        if (event.key === "Shift") {
          if (gestureOf(state, "drag")?.move) parts.board.inFrame("drag", parts.gestures.dragMoves);
          return true;
        }
        const press = pressOf(state);
        if (event.key === "Escape" && press?.kind === "erase") {
          dropGesture(state, press);
          return true;
        }
        if (press?.kind === "erase" && (ARROWS[event.key] || SLIDER_STEP_KEYS[event.key] || DELETE_KEYS[event.key])) return true;
        if (event.key === "Escape" && press?.kind === "drag" && !press.cancelled) {
          parts.gestures.cancelDrag();
          return true;
        }
        if (event.key === "Escape" && press?.kind === "resize" && !press.cancelled) {
          parts.resize.cancelResize();
          return true;
        }
        if (event.key === "Enter" && !hasChord(event) && !event.shiftKey && state.selected.length === 1 && !state.textBox && !press) {
          event.preventDefault();
          parts.textBox.openText(state.selected[0]);
          return true;
        }
        const sizeDirection = hasChord(event) || !state.look.sizeShown ? void 0 : SLIDER_STEP_KEYS[event.key];
        if (sizeDirection && !state.textBox) {
          if (!press) parts.keyHolds.pressSizeKey(event.code, sizeDirection);
          return true;
        }
        if (press && ARROWS[event.key] && (state.selected.length > 0 || press.kind !== "drag" || press.move)) return true;
        if (state.selected.length === 0) return false;
        if (event.key === "Escape") parts.noteList.select([]);
        else if (ARROWS[event.key]) parts.keyHolds.pressArrow(event.key, event.shiftKey);
        else if (DELETE_KEYS[event.key]) parts.noteList.deleteSelected();
        else return false;
        return true;
      },
      // SudokuPad calls every tool's handleKeyup too. An arrow, Delete or Backspace released with Shift held would switch to Corner (its tempKey), which leaves this tool and ends
      // the selection. A Delete or Backspace leaves nothing selected, so its release is claimed with or without a selection.
      /** @param {KeyboardEvent} event */
      handleKeyup(event) {
        state.holdShift = event.shiftKey;
        if (event.key === "Shift" && gestureOf(state, "drag")?.move) parts.board.inFrame("drag", parts.gestures.dragMoves);
        if (Framework.app.tool !== TOOL_NAME) return false;
        if (DELETE_KEYS[event.key]) return true;
        return state.selected.length > 0 && Boolean(ARROWS[event.key]);
      }
    };
  }

  // src/text-anywhere/runtime.js
  function runPage(guard, { version }) {
    const { saved: storage, notes: boardNotes, tool: textTool, settings: settingsUi, presets, undoMarks } = guard.features;
    const savedData = guard.storeFor(storage);
    const dialogs = guard.dialogsFor(settingsUi);
    const state = createState();
    const parts = (
      /** @type {import('./types.js').Parts} */
      {}
    );
    const deps = { version, guard, storage, boardNotes, textTool, settingsUi, presets, undoMarks, savedData, dialogs, state, parts };
    parts.noteView = createNoteView(deps);
    parts.toolButton = createToolButton(deps);
    parts.looks = createLooks(deps);
    parts.dialog = createDialog(deps);
    parts.panel = createPanel(deps);
    parts.board = createBoard(deps);
    parts.noteList = createNoteList(deps);
    parts.saving = createSaving(deps);
    parts.textBox = createTextBox(deps);
    parts.resize = createResize(deps);
    parts.gestures = createGestures(deps);
    parts.keyHolds = createKeyHolds(deps);
    parts.tool = createTool(deps);
    function stopUndoInGesture(event) {
      if (state.pressHeld && (isCommandKey(event, "KeyZ") || isCommandKey(event, "KeyY")) && underTextAnywhere()) event.stopImmediatePropagation();
    }
    function switchOnT(event) {
      const seen = {
        tool: Framework.app.tool,
        letterMode: document.querySelector(".controls-main")?.classList.contains(LETTER_MODE_CLASS) === true,
        dialogOpen: dialogIsOpen(),
        inField: typedIntoField(event)
      };
      if (!wantsTextTool(event, seen)) return;
      event.preventDefault();
      Framework.app.changeTool(TOOL_NAME);
    }
    const underTextAnywhere = () => (Framework.app.prevTool || Framework.app.tool) === TOOL_NAME;
    const isCommandKey = (event, code) => (event.ctrlKey || event.metaKey) && event.code === code;
    function stopCellCopy(event) {
      if (isCommandKey(event, "KeyC") && underTextAnywhere()) event.stopImmediatePropagation();
    }
    function suppressMenu(event) {
      if (Framework.app.tool === TOOL_NAME && !overControl(event)) event.preventDefault();
    }
    const tool = Object.fromEntries(Object.entries(parts.tool).map(([name, handler]) => [name, typeof handler === "function" ? (...args) => textTool.run(() => handler(...args), () => false) : handler]));
    const startOnApp = (app) => {
      if (!storage.off) copyOldKeys(savedData);
      state.freshInstall = !hasSavedData(savedData);
      state.color = readColor(savedData.getData(COLOR_KEY));
      Object.assign(state.look, readLooks(savedData));
      state.background = readBackground(savedData.getData(BACKGROUND_KEY));
      state.colorSet = readNoteColorSet(savedData.getData(COLORS_KEY));
      parts.looks.showColors();
      textTool.run(() => {
        writeStyle(PANEL_STYLE_ID, PANEL_CSS);
        textTool.wrap(app, "getToolNames", function(stock) {
          return toolNamesFor(stock(), this.currentEvent);
        });
        Framework.addTool({
          button: { name: TOOL_NAME, title: SCRIPT_NAME, content: TOOL_BUTTON_CONTENT },
          tool
        });
        window.addEventListener("contextmenu", textTool.bind(suppressMenu));
        parts.panel.installColorPickers();
        window.addEventListener("blur", textTool.bind(() => parts.gestures.endGesture()));
        installSliderGuards(`.${SLIDERS_CLASS}`);
        window.addEventListener("pointerdown", textTool.bind(parts.textBox.finishTextOnPress), { capture: true });
        window.addEventListener("mousedown", textTool.bind(parts.textBox.openNoteOnDoubleClick), { capture: true });
        window.addEventListener("mousedown", textTool.bind(parts.textBox.keepNoteFocus), { capture: true });
        window.addEventListener("pointerup", textTool.bind(parts.textBox.returnFocusToNote), { capture: true });
        window.addEventListener("pointerup", textTool.bind(parts.textBox.forgetPress), { capture: true });
        for (const type of PRESS_END_EVENTS) window.addEventListener(type, textTool.bind(() => {
          state.pressHeld = false;
        }), { capture: true });
        window.addEventListener("wheel", textTool.bind(parts.board.scrollNote), { capture: true, passive: false });
        window.addEventListener("mousemove", textTool.bind(parts.resize.resizeMove), { capture: true });
        window.addEventListener("mousemove", textTool.bind((event) => {
          parts.keyHolds.showChrome();
          state.lastMove = event;
          parts.textBox.showEdgeCursor(parts.board.isHandle(event.target) ? null : event);
          parts.board.inFrame("hover", parts.board.showHover);
        }), { capture: true });
        window.addEventListener("mouseout", textTool.bind((event) => {
          if (event.relatedTarget) return;
          state.lastMove = null;
          parts.board.inFrame("hover", parts.board.showHover);
        }), { capture: true });
        window.addEventListener("mouseup", textTool.bind((event) => {
          if (event.button !== SECONDARY_BUTTON) parts.resize.endResize(event);
        }), { capture: true });
        for (const type of ["keydown", "keypress", "keyup"]) window.addEventListener(type, textTool.bind(parts.textBox.keepBoxKeys), { capture: true });
        window.addEventListener("keydown", textTool.bind(stopCellCopy), { capture: true });
        window.addEventListener("keydown", textTool.bind(stopUndoInGesture), { capture: true });
        window.addEventListener("keydown", textTool.bind(switchOnT), { capture: true });
        window.addEventListener("keyup", textTool.bind(parts.keyHolds.releaseKey), { capture: true });
        window.addEventListener("pagehide", textTool.bind(parts.textBox.saveOpenNote));
        document.addEventListener("visibilitychange", textTool.bind(() => {
          if (document.visibilityState !== "hidden") return;
          parts.keyHolds.endHolds();
          parts.textBox.saveOpenNote();
        }));
      });
      if (textTool.off) parts.toolButton.grayToolButton();
      addSettingsEntry(dialogs, settingsUi, { name: "textanywhere", content: SCRIPT_NAME, open: parts.dialog.openDialog });
      undoMarks.run(() => {
        app.puzzle.on("act", undoMarks.bind(parts.saving.stepMarks));
        app.puzzle.on("progressloaded", undoMarks.bind(parts.saving.marksLoaded));
      });
      boardNotes.run(() => {
        watchPageStyles(() => parts.board.inFrame("shade", () => {
          parts.noteView.forgetPenColors();
          if (parts.noteView.shadeKey() !== state.shadedFor) parts.looks.showBoxes();
        }, boardNotes));
        app.puzzle.on("loaded", boardNotes.bind(parts.noteList.showSavedNotes));
        app.on("restarted", boardNotes.bind(parts.noteList.restartNotes));
        app.puzzle.on("progresssaved", boardNotes.bind(parts.saving.saveWithProgress));
        if (app.puzzle.currentPuzzle) parts.noteList.showSavedNotes();
      });
    };
    textTool.onSkip(() => {
      parts.toolButton.grayToolButton();
      parts.panel.hidePanel();
    });
    guard.start(startOnApp);
  }

  // src/text-anywhere/text-anywhere.js
  var VERSION = "0.46.238";
  var BOARD = { "Framework.getApp": "function", "Framework.app.svgRenderer.getElem": "function", "Framework.app.puzzle": "object", "app.puzzle.on": "function", "app.on": "function" };
  var FEATURES = {
    saved: { label: "saved notes and settings", needs: { "Framework.getData": "function", "Framework.setData": "function", "Framework.removeData": "function" } },
    notes: {
      label: "notes on the board",
      needs: BOARD,
      onSkip() {
        document.getElementById(LAYER_ID)?.remove();
      }
    },
    tool: {
      label: "Text Anywhere tool",
      needs: { ...BOARD, "Framework.addTool": "function", "Framework.showDialog": "function", "app.getToolNames": "function", "Framework.app.grid.rows": "integer", "Framework.app.grid.cols": "integer" },
      onSkip() {
        document.getElementById(LAYER_ID)?.classList.remove(ACTIVE_CLASS);
        document.getElementById(PANEL_STYLE_ID)?.remove();
      }
    },
    settings: settingsFeature({ onSkip: () => document.querySelector(`.${SETTINGS_CLASS}`)?.remove() }),
    // A finished change to the notes puts one undo mark on SudokuPad's undo stack, and the notes shown follow the marks still on it (ADR 0010).
    undoMarks: { label: "note undo", needs: { "app.act": "function", "Framework.app.puzzle": "object", "Framework.app.puzzle.undoStack": "array", "app.puzzle.on": "function" } },
    presets: { label: "color presets", needs: { "Framework.app.tools.colour": "object" } }
  };
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { version: VERSION })));
  return __toCommonJS(text_anywhere_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
