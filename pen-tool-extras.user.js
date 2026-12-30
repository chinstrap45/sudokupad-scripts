// ==UserScript==
// @name         SudokuPad Pen Tool Extras
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      1.34.64
// @author       ChinStrap
// @description  Adds to SudokuPad's pen tool: pen colors you choose, dashed and arrow lines, and marks on cells, edges and corners.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/pen-tool-extras.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/pen-tool-extras.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/pen-tool-extras.user.js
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

  // src/pen-tool-extras/pen-tool-extras.js
  var pen_tool_extras_exports = {};
  __export(pen_tool_extras_exports, {
    ARROW_LINE: () => ARROW_LINE,
    ARROW_SPACING: () => ARROW_SPACING,
    CORNER_RADIUS: () => CORNER_RADIUS,
    CORNER_RADIUS_MAX: () => CORNER_RADIUS_MAX,
    CORNER_VALUES: () => CORNER_VALUES,
    DASH: () => DASH,
    DIALOG_CSS: () => DIALOG_CSS,
    DOT_FILL_CSS: () => DOT_FILL_CSS,
    EDGE_CYCLE: () => EDGE_CYCLE,
    FEATURES: () => FEATURES,
    FULL_WIDTH_VALUES: () => FULL_WIDTH_VALUES,
    HIT_FLOOR_PX: () => HIT_FLOOR_PX,
    LINE_HIT_RADIUS: () => LINE_HIT_RADIUS,
    LINE_HIT_RADIUS_MAX: () => LINE_HIT_RADIUS_MAX,
    LINE_MODES: () => LINE_MODES,
    LINE_VALUES: () => LINE_VALUES,
    MARKS_LAYER_ID: () => MARKS_LAYER_ID,
    MARK_VALUES: () => MARK_VALUES,
    OPACITY: () => OPACITY,
    OUTLINE_FILTER_ID: () => OUTLINE_FILTER_ID,
    OUTLINE_WIDTH: () => OUTLINE_WIDTH,
    PAGE_BUTTON_ANGLE: () => PAGE_BUTTON_ANGLE,
    PANEL_CSS: () => PANEL_CSS,
    PEN_PAGES: () => PEN_PAGES,
    PRESET_LABELS: () => PRESET_LABELS,
    READERS: () => READERS,
    SETTINGS: () => EFFECT_SETTINGS,
    THICKNESS: () => THICKNESS,
    TRAY_CLASS: () => TRAY_CLASS,
    VERSION: () => VERSION,
    addedMark: () => addedMark,
    arrowHeads: () => arrowHeads,
    arrowLine: () => arrowLine,
    arrowLineOf: () => arrowLineOf,
    arrowLineWayOf: () => arrowLineWayOf,
    buildFeedbackCss: () => buildFeedbackCss,
    buildOpacityCss: () => buildOpacityCss,
    buildOutlineCss: () => buildOutlineCss,
    buildPagesCss: () => buildPagesCss,
    buildThicknessCss: () => buildThicknessCss,
    changedSettings: () => changedSettings,
    clickedMarks: () => clickedMarks,
    connectedLine: () => connectedLine,
    copiedSettings: () => copiedSettings,
    cornerAt: () => cornerAt,
    cornerMarks: () => cornerMarks,
    cornerStorage: () => cornerStorage,
    crossPoint: () => crossPoint,
    crossTo: () => crossTo,
    digitKeyPen: () => digitKeyPen,
    directionCharOf: () => directionCharOf,
    draftWithBox: () => draftWithBox,
    effectsOf: () => effectsOf,
    enabledPages: () => enabledPages,
    eraseActs: () => eraseActs,
    flag: () => flag,
    flags: () => flags,
    heldThicknessStep: () => heldThicknessStep,
    hitRadiusAt: () => hitRadiusAt,
    holdsLineOfType: () => holdsLineOfType,
    holdsMark: () => holdsMark,
    installPenPanel: () => installPenPanel,
    isEdgeActs: () => isEdgeActs,
    lineIdentityOf: () => lineIdentityOf,
    linePoints: () => linePoints,
    lineReplaceActs: () => lineReplaceActs,
    lineSegment: () => lineSegment,
    lineSegmentsOf: () => lineSegmentsOf,
    markGrowthScale: () => markGrowthScale,
    marksAtPoint: () => marksAtPoint,
    nextLineMode: () => nextLineMode,
    normalizeLineMode: () => normalizeLineMode,
    normalizeMarkSettings: () => normalizeMarkSettings,
    normalizePen: () => normalizePen,
    pageAfterSave: () => pageAfterSave,
    pageSwatch: () => pageSwatch,
    penCharOn: () => penCharOn,
    penNumber: () => penNumber,
    penPageOf: () => penPageOf,
    penValuesOf: () => penValuesOf,
    planActs: () => planActs,
    readPenColors: () => readPenColors,
    readSettings: () => readSettings,
    recordOldColor: () => recordOldColor,
    renderEditor: () => renderEditor,
    renderLineModeButton: () => renderLineModeButton,
    renderOutlineFilter: () => renderOutlineFilter,
    renderPageIcon: () => renderPageIcon,
    renderPanelSliders: () => renderPanelSliders,
    renderSettingsButton: () => renderSettingsButton,
    saveChangedSettings: () => saveChangedSettings,
    segmentNear: () => segmentNear,
    settingDefaults: () => settingDefaults,
    shapePath: () => shapePath,
    splitLineActs: () => splitLineActs,
    startupPenColors: () => startupPenColors,
    stepEnabledPage: () => stepEnabledPage,
    stepType: () => stepType,
    syncHiddenRows: () => syncHiddenRows,
    thicknessKeyStep: () => thicknessKeyStep,
    uncoloredStroke: () => uncoloredStroke,
    watchControls: () => watchControls,
    whenReady: () => whenReady
  });

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var rem = (value) => Math.round(value * 100) / 100;
  var typedIntoField = (event) => Boolean(event.target && event.target.closest && event.target.closest("input, textarea, select, [contenteditable]"));
  var hasChord = (event) => Boolean(event.ctrlKey || event.altKey || event.metaKey);
  var escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  var PRIMARY_BUTTON = 0;
  var SECONDARY_BUTTON = 2;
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
  var readyColorTool = () => palettePages().length > 0 ? colorTool() : null;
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

  // lib/sudokupad.js
  var NOTICE_HOST_ID = "sudokupad-scripts-notices";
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

  // src/pen-tool-extras/settings.js
  var THICKNESS = { min: 1, max: 16, step: 0.5, fallback: 5 };
  var DASH = { min: 0, max: 8, step: 1, fallback: 3 };
  var ARROW_SPACING = { min: 3, max: 12, step: 1, fallback: 5 };
  var OPACITY = { min: 20, max: 100, step: 5, fallback: 80, unit: "%" };
  var OPACITY_LABEL = "Opacity";
  var OUTLINE_WIDTH = { min: 0.5, max: 4, step: 0.5, fallback: 1 };
  function decodeFlags(names, data) {
    const saved = isPlainObject(data) ? data : {};
    return Object.fromEntries(names.map((name) => [name, saved[name] !== false]));
  }
  var OLD_MARK_NAMES = { circle: "dot", cornerCircle: "cornerDot" };
  function slider(key, range, dialog) {
    return { key, fallback: range.fallback, read: (data) => savedSliderValue(range, data), range, dialog };
  }
  function flag(key, dialog) {
    return { key, fallback: true, read: savedBoolean, dialog };
  }
  function flags(key, names, dialog, { normalize = (data) => decodeFlags(names, data), legacyNames = [] } = {}) {
    const accepts = (data) => isPlainObject(data) && Object.keys(data).length > 0 && Object.entries(data).every(([name, value]) => (names.includes(name) || legacyNames.includes(name)) && typeof value === "boolean");
    return { key, fallback: decodeFlags(names), read: (data) => accepts(data) ? normalize(data) : void 0, dialog };
  }
  var SETTING_TABLE = {
    thickness: slider("PenColor_thickness", THICKNESS, { label: "Thickness", section: "Line settings", box: "show" }),
    opacity: slider("PenColor_opacity", OPACITY, { label: OPACITY_LABEL, section: "Line settings", box: "show" }),
    dash: slider("PenColor_dash", DASH, { label: "Dash length", under: "lineStyles.dashed" }),
    arrowSpacing: slider("PenColor_arrowspacing", ARROW_SPACING, { label: "Arrow spacing", under: "lineStyles.arrows" }),
    outlineWidth: slider("PenColor_outlinewidth", OUTLINE_WIDTH, { label: "Outline width", under: "outline" }),
    outline: flag("PenColor_outline", { label: "White outlines", section: "Other" }),
    // The saved key predates the right click: it keeps its name so old saves read the same.
    eraseClicks: flag("PenColor_middleerase", { label: "Right click erase", section: "Other" }),
    dragColor: { ...flag("PenColor_dragcolor", { label: "Drag from a line uses its color", section: "Other" }), fallback: false },
    lineStyles: flags(
      "PenColor_linestyles",
      ["dashed", "arrows"],
      { section: "Line styles", labels: { dashed: "Dashed lines", arrows: "Directional arrow lines" } }
    ),
    show: flags("PenColor_sliders", ["thickness", "opacity"], { title: "Show this slider in the pen panel" }),
    // The marks table is built by hand in the dialog, so this row has no section.
    marks: flags("EdgeMarks_marks", ["x", "directions", "circle", "cornerX", "cornerCircle", "cellCircle", "cellCross", "cellDot"], {}, { normalize: normalizeMarkSettings, legacyNames: Object.values(OLD_MARK_NAMES) })
  };
  var SETTING_NAMES = Object.keys(SETTING_TABLE);
  var SETTINGS = Object.fromEntries(SETTING_NAMES.map((name) => [name, { name, ...SETTING_TABLE[name] }]));
  var SETTING_ROWS = Object.values(SETTINGS);
  function draftWithBox(draft, path, checked) {
    const [name, flagName, ...rest] = path.split(".");
    const fallback = Object.hasOwn(SETTINGS, name) ? SETTINGS[name].fallback : void 0;
    const known = rest.length === 0 && (flagName === void 0 ? typeof fallback === "boolean" : isPlainObject(fallback) && Object.hasOwn(fallback, flagName));
    if (!known) throw new Error(`pen-tool-extras: the dialog box path "${path}" names no box of the settings table`);
    return { ...draft, [name]: flagName === void 0 ? checked : { ...draft[name], [flagName]: checked } };
  }
  var table = settingsOf(SETTING_ROWS);
  var settingDefaults = () => ({ ...table.defaults });
  var readSettings = table.read;
  var changedSettings = (draft, current) => changedRows(SETTING_ROWS, draft, current).map((row) => row.name);
  function saveChangedSettings(store, draft, current, forced) {
    const changed = table.saveChanged(store, draft, current, forced).map((row) => row.name);
    changed.forEach((name) => {
      current[name] = draft[name];
    });
    return changed;
  }
  function normalizeMarkSettings(data) {
    const saved = isPlainObject(data) ? data : {};
    const underOldNames = Object.fromEntries(Object.entries(OLD_MARK_NAMES).map(([name, old]) => [name, saved[old]]));
    return decodeFlags(Object.keys(SETTINGS.marks.fallback), { ...underOldNames, ...saved });
  }

  // src/pen-tool-extras/pen-values.js
  var PEN_COLOR_KEYS = PEN_COLOR_NUMBERS.map(String);
  var PEN_PAGES = [
    { chars: PEN_COLOR_KEYS, dashed: false },
    { chars: ["a", "b", "c", "d", "e", "f", "g", "h", "i"], dashed: true },
    { chars: ["j", "l", "n", "p", "r", "t", "v", "x", "z"], reverse: ["k", "m", "o", "q", "s", "u", "w", "y", "0"], dashed: false, arrowLines: true }
  ];
  var PEN_KEY = "PenColor_pen";
  var COLOR_CHARS = new Map(PEN_PAGES.flatMap((page, index) => page.chars.flatMap((pen, i) => {
    const entry = (forward) => ({ pen, page: index, number: PEN_COLOR_KEYS[i], forward, reverse: page.arrowLines ? page.reverse[i] : void 0 });
    return page.arrowLines ? [[pen, entry(true)], [page.reverse[i], entry(false)]] : [[pen, entry(null)]];
  })));
  function penOf(pen) {
    const entry = COLOR_CHARS.get(pen);
    return entry && entry.pen === pen ? entry : void 0;
  }
  function penPageOf(pen) {
    const entry = penOf(pen);
    return entry ? entry.page : -1;
  }
  function penNumber(pen) {
    const entry = penOf(pen);
    return entry && entry.number;
  }
  function penCharOn(page, number) {
    return PEN_PAGES[page].chars[PEN_COLOR_KEYS.indexOf(number)];
  }
  var hasModifier = (event) => hasChord(event) || event.shiftKey;
  function digitKeyPen(event, page) {
    if (hasModifier(event) || typedIntoField(event)) return null;
    return PEN_COLOR_KEYS.includes(event.key) ? penCharOn(page, event.key) : null;
  }
  function thicknessKeyDirection(event) {
    const direction = SLIDER_STEP_KEYS[event.key];
    return !direction || event.repeat || hasChord(event) || typedIntoField(event) ? null : direction;
  }
  function thicknessKeyStep(event, thickness) {
    const direction = thicknessKeyDirection(event);
    return direction === null ? null : steppedSlider(THICKNESS, thickness, direction);
  }
  var heldThicknessStep = (direction, heldMs, thickness) => steppedSlider(THICKNESS, thickness, direction * heldSliderSteps(heldMs));
  function normalizePen(data) {
    const pen = typeof data === "number" ? String(data) : data;
    return typeof pen === "string" && penPageOf(pen) !== -1 ? pen : null;
  }
  function enabledPages(styles) {
    return PEN_PAGES.map((_, index) => index).filter((index) => index === 0 || (PEN_PAGES[index].arrowLines ? styles.arrows : styles.dashed));
  }
  function stepEnabledPage(page, delta, styles) {
    const enabled = enabledPages(styles);
    let next = page;
    do
      next = wrapIndex(next, delta, PEN_PAGES.length);
    while (!enabled.includes(next));
    return next;
  }
  function pageAfterSave(pen, styles) {
    const page = penPageOf(pen);
    return page === -1 || enabledPages(styles).includes(page) ? pen : penNumber(pen);
  }

  // src/pen-tool-extras/runtime.js
  var SCRIPT_ID = "pen-tool-extras";
  var SCRIPT_NAME = "Pen Tool Extras";
  var CLASS_PREFIX = "pen-tool-extras-";
  var STYLE_ID = `${CLASS_PREFIX}style`;
  var GRID_SELECTOR = "#svgrenderer";
  var PEN_LAYER = "#cell-pen";
  var SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  var UNSAVED = "unsaved";
  function createRuntime(guard, { version }) {
    const steps = guard.features;
    return {
      guard,
      scriptVersion: version,
      steps,
      // The only place saved data is read and written: with the saved settings off the defaults show and nothing is kept.
      savedData: guard.storeFor(steps.saved),
      dialogs: guard.dialogsFor(steps.settings),
      inForce: settingDefaults(),
      // The pen color set in force. Until the install save it is SudokuPad's own, which is what the page shows with no override.
      active: { ...SUDOKUPAD_SET, preset: UNSAVED, fromPreset: UNSAVED },
      // A page change before the pickers are installed has no edit mode to end.
      endPenEditMode: () => {
      },
      // SudokuPad calls `clickCell` on the release, with no event, so the button is read from the pointer events before it.
      lastButton: 0,
      // The pen of the line the current press started on, which the drag draws in instead of the selected pen; else null.
      /** @type {string | null} */
      lentPen: null,
      // Whether Undo's key cancelled the line of the press that is on now, whose release then makes no mark either.
      lineCancelled: false
    };
  }

  // src/pen-tool-extras/mark-rules.js
  var MARKS_LAYER_ID = `${CLASS_PREFIX}marks`;
  var EDGE_DIRECTIONS = { 3: [">", "<"], 4: ["^", "v"], b: [">", "<"], c: ["^", "v"] };
  var EDGES = Object.fromEntries(Object.entries(PEN_EDGE_MARKS).map(([edge, { added }]) => [edge, { added, directions: EDGE_DIRECTIONS[edge] }]));
  var EDGE_X = Object.keys(EDGES);
  var ADDED_ORDER = ["dirA", "dirB", "circle"];
  var EDGE_CYCLE = {
    types: ["x", "circle", "dirA", "dirB"],
    setting: { x: "x", dirA: "directions", dirB: "directions", circle: "circle" }
  };
  var CORNER_CYCLE = {
    types: ["x", "circle"],
    setting: { x: "cornerX", circle: "cornerCircle" }
  };
  var CORNER_RADIUS = 0.2;
  var HIT_FLOOR_PX = 10;
  var CORNER_RADIUS_MAX = 0.3;
  var LINE_HIT_RADIUS_MAX = 0.24;
  var CORNER_VALUES = PEN_CORNER_VALUES;
  var CELL_CYCLE = {
    types: ["circle", "cross", "dot"],
    setting: { circle: "cellCircle", cross: "cellCross", dot: "cellDot" },
    values: { circle: "5", cross: "6", dot: PEN_CLAIMS.cellDot.values[0] }
  };
  var STOCK_CELL_VALUES = [CELL_CYCLE.values.circle, CELL_CYCLE.values.cross];
  var CIRCLE = "o";
  var CIRCLE_RADIUS_PER_HALF_SIZE = 0.83;
  var DOT = ".";
  var DOT_RADIUS_PER_HALF_SIZE = 0.65;
  var DOT_FILL_CSS = [...COLOR_CHARS].map(([c, { number }]) => `:root:root .cell-pen.pen-${CELL_CYCLE.values.dot}.pencolor-${c} { fill: var(--puzzle-pencolor-${number}); }`).join("\n");
  var ADDED_MARKS = new Map([
    ...Object.values(EDGES).flatMap(({ added, directions }) => ADDED_ORDER.map((type, i) => (
      /** @type {[string, string]} */
      [added[i], type === "circle" ? CIRCLE : directions[i]]
    ))),
    ...Object.values(CORNER_VALUES).flatMap((values) => CORNER_CYCLE.types.map((type, i) => (
      /** @type {[string, string]} */
      [values[i], type === "x" ? "x" : CIRCLE]
    ))),
    /** @type {[string, string]} */
    [CELL_CYCLE.values.dot, DOT]
  ]);
  var GROWING_MARKS = [...EDGE_X, ...ADDED_MARKS.keys()];
  var MARK_VALUES = [...EDGE_X, "5", "6", ...ADDED_MARKS.keys()];
  function stepType(current, settings, cycle) {
    const order = [...cycle.types, "empty"];
    const from = order.indexOf(current);
    return Array.from(order, (_, step) => order[wrapIndex(from, step + 1, order.length)]).find((type) => type === "empty" || settings[cycle.setting[type]]);
  }
  function planCycleClick(cycle, valueOf, present, settings) {
    if (!cycle.types.some((type) => settings[cycle.setting[type]])) return null;
    const held = cycle.types.filter((type) => present.includes(valueOf[type]));
    const next = stepType(held.length ? held[0] : "empty", settings, cycle);
    return {
      remove: held.map((type) => valueOf[type]),
      add: next === "empty" ? null : valueOf[next]
    };
  }
  function marksOf(cell, cycle, valueOf) {
    return { cell, values: Object.values(valueOf), plan: (present, settings) => planCycleClick(cycle, valueOf, present, settings) };
  }
  function hitRadiusAt(base, cap, cellPx) {
    return Math.min(cap, Math.max(base, HIT_FLOOR_PX / cellPx));
  }
  function cornerAt(r, c, rows, cols, radius = CORNER_RADIUS) {
    const row = Math.max(0, Math.min(rows, Math.round(r)));
    const col = Math.max(0, Math.min(cols, Math.round(c)));
    return Math.hypot(r - row, c - col) < radius ? { row, col } : null;
  }
  function cornerStorage(row, col, rows, cols) {
    if (row >= 1 && col >= 1) return { kind: "br", row: row - 1, col: col - 1 };
    if (row < rows && col < cols) return { kind: "tl", row, col };
    return { kind: "far", row: row === 0 ? 0 : rows - 1, col: row === 0 ? cols - 1 : 0 };
  }
  function shapePath(shape, s) {
    const r = CIRCLE_RADIUS_PER_HALF_SIZE * s;
    switch (shape) {
      case ">":
        return ` m ${-0.6 * s},${-s} l${1.2 * s},${s} l${-1.2 * s},${s}`;
      case "<":
        return ` m ${0.6 * s},${-s} l${-1.2 * s},${s} l${1.2 * s},${s}`;
      case "^":
        return ` m ${-s},${0.6 * s} l${s},${-1.2 * s} l${s},${1.2 * s}`;
      case "v":
        return ` m ${-s},${-0.6 * s} l${s},${1.2 * s} l${s},${-1.2 * s}`;
      case "x":
        return ` m ${-s},${-s} l${2 * s},${2 * s} m ${-2 * s},0 l${2 * s},${-2 * s}`;
      case CIRCLE:
        return ` m ${-r},0 a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`;
      case DOT: {
        const d = DOT_RADIUS_PER_HALF_SIZE * s;
        return ` m ${-d},0 a ${d},${d} 0 1,0 ${2 * d},0 a ${d},${d} 0 1,0 ${-2 * d},0`;
      }
      default:
        throw new Error(`pen-tool-extras: no shape named ${shape}`);
    }
  }
  function addedMark(value, row, col, cols) {
    const shape = ADDED_MARKS.get(value);
    if (!shape) return null;
    const point = value === CELL_CYCLE.values.dot ? [row + 0.5, col + 0.5] : penMarkPoint(value, row, col, cols);
    return { point, shape };
  }
  function isEdgeActs(acts) {
    return acts !== null && acts.length === 2 && acts[0].type === "select" && acts[1].type === "pen" && EDGE_X.includes(acts[1].arg);
  }
  function isCellActs(acts) {
    return acts !== null && acts.length >= 2 && acts[0].type === "select" && acts.slice(1).every((act) => act.type === "pen" && STOCK_CELL_VALUES.includes(act.arg));
  }
  function clickedMarks(acts) {
    if (isEdgeActs(acts)) {
      const edge = acts[1].arg;
      const added = ADDED_ORDER.map((type, i) => [type, EDGES[edge].added[i]]);
      return marksOf(acts[0].arg[0], EDGE_CYCLE, { x: edge, ...Object.fromEntries(added) });
    }
    if (isCellActs(acts)) return marksOf(acts[0].arg[0], CELL_CYCLE, CELL_CYCLE.values);
    return null;
  }
  function cornerMarks(kind, cell) {
    const [x, circle] = CORNER_VALUES[kind];
    return marksOf(cell, CORNER_CYCLE, { x, circle });
  }
  function penValuesOf(cell) {
    return (cell.pen || []).map((valueColor) => valueColor[0]);
  }
  function holdsMark(marks) {
    return marks.values.some((value) => penValuesOf(marks.cell).includes(value));
  }
  function marksAtPoint(point, { grid, radius, takesCorner, stockActs }) {
    const corner = cornerAt(point.r, point.c, grid.rows, grid.cols, radius);
    if (corner !== null) {
      const { kind, row, col } = cornerStorage(corner.row, corner.col, grid.rows, grid.cols);
      const marks = cornerMarks(kind, grid.getCell(row, col));
      if (takesCorner(marks)) return { marks, corner: true, queued: null };
    }
    const queued = stockActs(point);
    return { marks: clickedMarks(queued), corner: false, queued };
  }
  function planActs(cell, plan) {
    return [
      { type: "select", arg: [cell] },
      ...plan.remove.map((arg) => ({ type: "pen", arg })),
      ...plan.add === null ? [] : [{ type: "pen", arg: plan.add }]
    ];
  }

  // src/pen-tool-extras/pen-tool.js
  var lendPen = (runtime, pen) => {
    runtime.lentPen = pen;
  };
  var isEraseButton = (runtime, button) => button === SECONDARY_BUTTON && runtime.inForce.eraseClicks;
  function trackButton(runtime) {
    const remember = (event) => {
      runtime.lastButton = event.button;
    };
    window.addEventListener("pointerdown", remember, true);
    window.addEventListener("pointerup", remember, true);
  }
  function redrawCells(holds) {
    Framework.app.puzzle.cells.forEach((cell) => {
      if ((cell.pen || []).some(holds)) cell.renderContent(true);
    });
  }
  function sendActs(tool, acts) {
    acts.forEach((act) => tool.actAdd(act));
    tool.actSend();
  }
  function ensureKeydown(tool) {
    if (typeof tool.handleKeydown !== "function") tool.handleKeydown = () => false;
  }
  function layerIn(id, beside) {
    let layer = document.getElementById(id);
    const penLayer = document.querySelector(PEN_LAYER);
    if (!layer && penLayer) {
      layer = document.createElementNS(SVG_NAMESPACE, "g");
      layer.id = id;
      if (beside) penLayer.after(layer);
      else penLayer.appendChild(layer);
    }
    return layer;
  }
  async function whenReady(check, { timeoutMs, what, pollMs = 100 }) {
    const deadline = Date.now() + timeoutMs;
    for (let value = check(); ; value = check()) {
      if (value !== null && value !== void 0 && value !== false) return value;
      if (Date.now() >= deadline) throw new Error(`${what} not ready after ${timeoutMs} ms`);
      await new Promise((resolve) => setTimeout(resolve, pollMs));
    }
  }
  var overGridInPenTool = (app, event) => app.tool === "pen" && Boolean(event.target.closest && event.target.closest(GRID_SELECTOR));
  function cellPixels() {
    const [from, to] = [Framework.app.xyToRCExact(0, 0), Framework.app.xyToRCExact(100, 0)];
    const size = 100 / Math.hypot(to.r - from.r, to.c - from.c);
    if (!(size > 0 && Number.isFinite(size))) throw new Error(`pen-tool-extras: xyToRCExact gave a cell size of ${size} px`);
    return size;
  }
  var cornerRadiusNow = () => hitRadiusAt(CORNER_RADIUS, CORNER_RADIUS_MAX, cellPixels());
  function withOwnProperty(owner, name, value, fn) {
    const hadOwn = Object.hasOwn(owner, name);
    const ownValue = owner[name];
    owner[name] = value;
    try {
      return fn();
    } finally {
      if (hadOwn) owner[name] = ownValue;
      else delete owner[name];
    }
  }
  function queuedActs(tool, click) {
    let queued = null;
    try {
      withOwnProperty(tool, "actSend", function() {
        queued = this._actList.slice();
      }, click);
      if (queued === null && tool._actList.length) throw new Error("clickCell queued its acts but never sent them");
    } finally {
      tool._actList.length = 0;
    }
    return queued;
  }
  var cornerTicked = (runtime) => runtime.inForce.marks.cornerX || runtime.inForce.marks.cornerCircle;
  var pointerRc = (event) => Framework.app.xyToRCExact(event.clientX, event.clientY);
  function marksAtPointNow(point, takesCorner, stockActs) {
    return marksAtPoint(point, { grid: Framework.app.grid, radius: cornerRadiusNow(), takesCorner, stockActs });
  }
  function stockClickActsAt(tool, stockClick, { r, c }) {
    return withOwnProperty(tool, "getInputRc", () => ({ r, c }), () => queuedActs(tool, () => stockClick.apply(tool, [])));
  }
  var PEN_SETTING = "toolpen";
  var SETTINGS_TIMEOUT_MS = 1e4;
  async function turnPenToolOn(runtime) {
    const { steps } = runtime;
    if (steps.penTool.off) return;
    try {
      await whenReady(() => Framework.settingsInitialized, { timeoutMs: SETTINGS_TIMEOUT_MS, what: "SudokuPad's settings" });
    } catch (error) {
      steps.penTool.skip(error);
      return;
    }
    steps.penTool.run(() => {
      if (!Framework.getSetting(PEN_SETTING)) Framework.setSetting(PEN_SETTING, true);
    });
  }

  // src/pen-tool-extras/colors.js
  var COLORS_KEY = "PenColor_colors";
  var COLOR_TOOL_TIMEOUT_MS = 1e4;
  function waitForColorTool() {
    return whenReady(readyColorTool, { timeoutMs: COLOR_TOOL_TIMEOUT_MS, what: "the color tool" });
  }
  var SAVED_PRESETS = [...PAGE_PRESETS, SUDOKUPAD_PRESET];
  var readPenColors = (data) => savedColorSet(data, SAVED_PRESETS);
  var READERS = {
    ...pasteReaders(SETTING_ROWS),
    [COLORS_KEY]: (data) => pastedColorSet(data, SAVED_PRESETS)
  };
  var copiedSettings = (store) => copiedSettingsWithColors(SETTING_ROWS, store, COLORS_KEY, SAVED_PRESETS);
  function startupPenColors(data, hasColorTool) {
    const saved = readPenColors(data);
    if (saved) return { load: saved };
    return hasColorTool ? { wait: true } : { save: SUDOKUPAD_COLOR_SET };
  }
  var SUDOKUPAD_COLOR_SET = presetColorSet(SUDOKUPAD_PRESET, [], () => void 0);
  var PRESET_LABELS = {
    ...PALETTE_PRESET_LABELS,
    [CUSTOM]: "Custom",
    [UNSAVED]: "SudokuPad (unsaved)"
  };
  var penColorVar = (n) => `--puzzle-pencolor-${n}`;
  function dialogPalette(runtime) {
    const { steps } = runtime;
    return steps.colors.off ? { pages: [], note: "" } : readPalettePages(SCRIPT_ID);
  }
  function setActiveColors(runtime, set) {
    runtime.active = set;
    refreshPickers(CLASS_PREFIX, (n) => set.colors[n]);
  }
  function installPenPickers(runtime, onSaveColor) {
    const { steps } = runtime;
    runtime.endPenEditMode = installHoldToEdit({ prefix: CLASS_PREFIX, tool: "pen", label: "Pen color", colorOf: (n) => runtime.active.colors[n], save: onSaveColor, guard: (toggle) => steps.colors.run(toggle) }).endEditMode;
  }

  // src/pen-tool-extras/pen-lines.js
  var FULL_WIDTH_VALUES = ["1", "2", "5", "6", "7", "8", "9", "a", "d", "e", "f", "g"];
  var DIAGONAL_LINES = ["d", "e", "f", "g"];
  var ORTHOGONAL_LINES = FULL_WIDTH_VALUES.filter((v) => v !== "5" && v !== "6" && !DIAGONAL_LINES.includes(v));
  var CELL_UNITS = 64;
  var LINE_VALUES = [...ORTHOGONAL_LINES, ...DIAGONAL_LINES];
  var LINE_PATHS = {
    1: [[0.5, 0.5], [0.5, 1.5]],
    2: [[0.5, 0.5], [1.5, 0.5]],
    7: [[0, 1], [1, 1]],
    8: [[1, 0], [1, 1]],
    9: [[0, 0], [1, 0]],
    a: [[0, 0], [0, 1]],
    d: [[0.5, 0.5], [-0.5, 1.5]],
    e: [[0.5, 0.5], [1.5, 1.5]],
    f: [[0, 1], [1, 0]],
    g: [[0, 0], [1, 1]]
  };
  function linePoints(value, row, col) {
    return LINE_PATHS[value].map(([r, c]) => [row + r, col + c]);
  }
  var ARROW_LINE = { halfLength: 1.4375, halfWidth: 2.125, line: 1 };
  function arrowLineWayOf(char) {
    const entry = COLOR_CHARS.get(char);
    return entry ? entry.forward : null;
  }
  function directionCharOf(pen, forward) {
    const entry = penOf(pen);
    return forward || !entry || !entry.reverse ? pen : entry.reverse;
  }
  function lineSegment(from, to) {
    for (const value of LINE_VALUES) {
      const [start, end] = LINE_PATHS[value];
      for (const forward of [true, false]) {
        const [a, b] = forward ? [start, end] : [end, start];
        const row = from.r - a[0];
        const col = from.c - a[1];
        if (row >= 0 && col >= 0 && Number.isInteger(row) && Number.isInteger(col) && row + b[0] === to.r && col + b[1] === to.c) return { value, row, col, forward };
      }
    }
    return null;
  }
  function splitLineActs(acts, path, pen) {
    const ways = /* @__PURE__ */ new Map();
    for (let i = 1; i < path.length; i++) {
      const segment = lineSegment(path[i - 1], path[i]);
      if (segment) ways.set(`${segment.row},${segment.col},${segment.value}`, segment.forward);
    }
    const out = [];
    for (let i = 0; i < acts.length; i++) {
      const [select, draw] = [acts[i], acts[i + 1]];
      if (!(select.type === "select" && draw && draw.type === "pen" && LINE_VALUES.includes(draw.arg))) {
        out.push(select);
        continue;
      }
      const cellsOf = (forward) => select.arg.filter((cell) => {
        const way = ways.get(`${cell.row},${cell.col},${draw.arg}`);
        if (way === void 0) throw new RangeError(`pen-tool-extras: no segment of the drag draws ${draw.arg} on row ${cell.row}, col ${cell.col}`);
        return way === forward;
      });
      [true, false].map((forward) => [forward, cellsOf(forward)]).filter(([, cells]) => cells.length).forEach(([forward, cells], k) => {
        if (k) out.push({ type: "deselect" });
        out.push({ type: "select", arg: cells }, { type: "pen", arg: draw.arg + directionCharOf(pen, forward) });
      });
      i++;
    }
    return out;
  }
  var pointText = ([x, y]) => `${rem(x)} ${rem(y)}`;
  var arrowHeadScaleOf = (thickness) => 0.8 * THICKNESS.fallback * (thickness / THICKNESS.fallback) ** 0.8;
  var arrowGapOf = (thickness, spacing) => spacing * 8 * (thickness / THICKNESS.fallback) ** 0.2;
  function arrowHeads(from, to, headScale, count) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    const [half, wide] = [ARROW_LINE.halfLength * headScale, ARROW_LINE.halfWidth * headScale];
    let arrows = "";
    for (let i = 0; i < count; i++) {
      const along = (i + 0.5) * length / count;
      const [x, y] = [from[0] + ux * along, from[1] + uy * along];
      const corners = [[x - ux * half - uy * wide, y - uy * half + ux * wide], [x + ux * half, y + uy * half], [x - ux * half + uy * wide, y - uy * half - ux * wide]];
      arrows += `M${pointText(corners[0])}L${pointText(corners[1])}L${pointText(corners[2])}Z`;
    }
    return arrows;
  }
  function arrowRun(from, to, thickness, spacing) {
    const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / arrowGapOf(thickness, spacing)));
    return arrowHeads(from, to, arrowHeadScaleOf(thickness), count);
  }
  function arrowLine(value, forward, row, col, thickness, spacing) {
    const points = linePoints(value, row, col);
    const [from, to] = (forward ? points : points.reverse()).map(([r, c]) => [c * CELL_UNITS, r * CELL_UNITS]);
    return {
      line: `M${pointText(from)}L${pointText(to)}`,
      arrows: arrowRun(from, to, thickness, spacing),
      lineWidth: ARROW_LINE.line * thickness
    };
  }
  function arrowLineOf(opts) {
    const match = /(?:^|\s)pencolor-(\S+)$/.exec(opts.className || "");
    return match && LINE_VALUES.includes(opts.value) ? arrowLineWayOf(match[1]) : null;
  }
  var lineTypeOf = (color) => Math.max(0, penPageOf(lineIdentityOf(color)));
  function holdsLineOfType(cell, value, pen) {
    return cell.pen.some((entry) => entry[0] === value && lineTypeOf(entry.slice(1)) === lineTypeOf(pen));
  }
  function lineReplaceActs(acts) {
    return acts.flatMap((act, i) => {
      const draw = acts[i + 1];
      if (!(act.type === "select" && draw?.type === "pen" && LINE_VALUES.includes(draw.arg[0]))) return [act];
      const value = draw.arg[0];
      const held = act.arg.filter((cell) => cell.pen.some((entry) => entry[0] === value));
      return held.length ? [{ type: "select", arg: held }, { type: "pen", arg: value }, { type: "deselect" }, act] : [act];
    });
  }
  var LINE_HIT_RADIUS = 0.2;
  var ERASE_SAMPLE_STEP = 0.1;
  function lineIdentityOf(color) {
    const entry = COLOR_CHARS.get(color);
    return entry ? entry.pen : color;
  }
  function distanceToSegment(point, a, b) {
    const [dr, dc] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dr + (point[1] - a[1]) * dc) / (dr * dr + dc * dc)));
    return Math.hypot(point[0] - (a[0] + t * dr), point[1] - (a[1] + t * dc));
  }
  function segmentNear(point, segments, radius) {
    let best = null;
    let bestDistance = radius;
    for (const segment of segments) {
      const [a, b] = linePoints(segment.value, segment.row, segment.col);
      const distance = distanceToSegment(point, a, b);
      if (distance <= bestDistance) {
        best = segment;
        bestDistance = distance;
      }
    }
    return best;
  }
  function connectedLine(segments, start) {
    const pen = lineIdentityOf(start.color);
    const key = (point) => point.join(",");
    const at = /* @__PURE__ */ new Map();
    for (const segment of segments) {
      if (lineIdentityOf(segment.color) !== pen) continue;
      for (const point of linePoints(segment.value, segment.row, segment.col)) {
        if (!at.has(key(point))) at.set(key(point), []);
        at.get(key(point)).push(segment);
      }
    }
    const found = /* @__PURE__ */ new Set([start]);
    const queue = [start];
    while (queue.length) {
      const segment = queue.pop();
      for (const point of linePoints(segment.value, segment.row, segment.col)) {
        for (const next of at.get(key(point)) || []) {
          if (found.has(next)) continue;
          found.add(next);
          queue.push(next);
        }
      }
    }
    return [...found];
  }
  function eraseActs(segments, marks, cellAt) {
    const cellsOf = Map.groupBy(segments, ({ value }) => value);
    const groups = [
      ...[...cellsOf].map(([value, group]) => [{ type: "select", arg: group.map(({ row, col }) => cellAt(row, col)) }, { type: "pen", arg: value }]),
      ...marks.map(({ cell, values }) => [{ type: "select", arg: [cell] }, ...values.map((arg) => ({ type: "pen", arg }))])
    ];
    return groups.flatMap((group, i) => i === 0 ? group : [{ type: "deselect" }, ...group]);
  }
  function lineSegmentsOf(cells) {
    return cells.flatMap((cell) => (cell.pen || []).filter((valueColor) => LINE_VALUES.includes(valueColor[0])).map((valueColor) => ({ value: valueColor[0], row: cell.row, col: cell.col, color: valueColor.slice(1) })));
  }
  function lineAtPoint(segments, point, cellPx) {
    return segmentNear([point.r, point.c], segments, hitRadiusAt(LINE_HIT_RADIUS, LINE_HIT_RADIUS_MAX, cellPx));
  }
  function crossPoint(marksAt, erase, point, cellPx) {
    const hit = lineAtPoint(erase.segments, point, cellPx);
    if (hit !== null) {
      if (erase.lines.has(hit)) return;
      connectedLine(erase.segments, hit).forEach((segment) => erase.lines.add(segment));
      return;
    }
    const found = marksAt(point);
    if (found === null) return;
    const values = erase.marks.get(found.cell) || /* @__PURE__ */ new Set();
    found.values.forEach((value) => values.add(value));
    erase.marks.set(found.cell, values);
  }
  function crossTo(marksAt, erase, to, cellPx) {
    const length = Math.hypot(to.r - erase.at.r, to.c - erase.at.c);
    const samples = Math.max(1, Math.ceil(length / ERASE_SAMPLE_STEP));
    for (let i = 1; i <= samples; i++) {
      const t = i / samples;
      crossPoint(marksAt, erase, { r: erase.at.r + t * (to.r - erase.at.r), c: erase.at.c + t * (to.c - erase.at.c) }, cellPx);
    }
    erase.at = to;
  }

  // src/pen-tool-extras/page-look.js
  var PAGE_BUTTON = `${CLASS_PREFIX}page`;
  var PAGE_ATTRIBUTE = "data-pen-page";
  var swatchMask = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27")}") center / 100% no-repeat`;
  var swatchRule = (n, page, svg) => {
    const mask = swatchMask(svg);
    return `.tool-pen button[data-key="${n}"]${page === 1 ? "" : `[${PAGE_ATTRIBUTE}="${page}"]`}:after { background-color: var(--puzzle-pencolor-${n}); -webkit-mask: ${mask}; mask: ${mask}; }`;
  };
  function buildPagesCss(thickness, dash) {
    const rules = PEN_PAGES.flatMap((page, index) => PEN_COLOR_KEYS.map((n) => swatchRule(n, index + 1, pageSwatch(page, dash, 0))));
    COLOR_CHARS.forEach(({ page: index, number }, c) => {
      if (index === 0) return;
      rules.push(`.pencolor-${c} { stroke: var(--puzzle-pencolor-${number}); }`);
      if (PEN_PAGES[index].arrowLines) rules.push(`:root:root .pencolor-${c} [data-arrow-line-part='arrows'] { fill: var(--puzzle-pencolor-${number}); stroke: none; }`);
    });
    PEN_PAGES.forEach((page, index) => {
      if (index === 0 || !page.dashed) return;
      const colors = `:is(${page.chars.map((char) => `.pencolor-${char}`).join(",")})`;
      const lines = (values, length) => `:root:root .cell-pen:is(${values.map((v) => `.pen-${v}`).join(",")})${colors} { ${dashDeclarations(thickness, dash, length)} }`;
      rules.push(lines(ORTHOGONAL_LINES, CELL_UNITS), lines(DIAGONAL_LINES, CELL_UNITS * Math.SQRT2));
    });
    return rules.join("\n");
  }
  var PAGE_BUTTON_ANGLE = 35;
  var PAGE_ICON_VIEWBOX = ["0.09 -2.31 24.352 24.352", "0 -2.5 24.6 24.6", "0.12 -2.18 24.352 24.352"];
  function renderPageIcon(current, dash, styles) {
    const next = stepEnabledPage(current, 1, styles);
    const pages = enabledPages(styles);
    const dots = pages.map((page, i) => `<circle cx="${20 - 3 * (pages.length - i - 1)}" cy="3" r="1.1" data-page-dot="${page === current ? "filled" : "outline"}"${page === current ? "" : ' fill="none"'}/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="${PAGE_ICON_VIEWBOX[next]}"><g data-page-sample="${next + 1}" ${SWATCH_PAINT}>${swatchPicture(PEN_PAGES[next], dash, PAGE_BUTTON_ANGLE)}</g><g stroke="currentColor" fill="currentColor" stroke-width="0.5">${dots.join("")}</g></svg>`;
  }
  var MIN_DASH_GAP_PER_THICKNESS = 2;
  var DOT_SPACING_PER_THICKNESS = 2;
  var END_DOT_SHRINK = 0.9999;
  function dashPattern(thickness, dash, length) {
    if (dash === 0) {
      return { on: 0, gap: END_DOT_SHRINK * length / Math.max(1, Math.round(length / (DOT_SPACING_PER_THICKNESS * thickness))), offset: 0 };
    }
    const minGap = MIN_DASH_GAP_PER_THICKNESS * thickness;
    let periods = Math.max(1, Math.round(length / ((dash + DOT_SPACING_PER_THICKNESS) * thickness)));
    while (periods > 1 && length / periods - dash * thickness < minGap) periods--;
    const period = length / periods;
    const on = Math.min(dash * thickness, period - minGap);
    return { on, gap: period - on, offset: on / 2 };
  }
  function dashDeclarations(thickness, dash, length) {
    const { on, gap, offset } = dashPattern(thickness, dash, length);
    return `stroke-dasharray: ${on} ${gap};${dash === 0 ? "" : ` stroke-dashoffset: ${offset};`}`;
  }
  var SWATCH_LINE = { width: 3, from: 2, to: 22, middle: 12 };
  var SWATCH_PATTERN_WIDTH = 2;
  var SWATCH_ARROW_SCALE = 0.4588;
  function swatchDashes(dash) {
    const { on, gap } = dashPattern(SWATCH_PATTERN_WIDTH, dash, SWATCH_LINE.to - SWATCH_LINE.from);
    const shown = Math.max(0, on - 1);
    return { on: shown, gap: gap + 1, offset: shown / 2 };
  }
  var swatchArrows = () => arrowHeads([SWATCH_LINE.from, SWATCH_LINE.middle], [SWATCH_LINE.to, SWATCH_LINE.middle], arrowHeadScaleOf(THICKNESS.fallback) * SWATCH_ARROW_SCALE, 2);
  var SWATCH_PAINT = "fill='none' stroke='currentColor' stroke-linecap='round'";
  function swatchPicture(page, dash, angle) {
    const { on, gap, offset } = swatchDashes(dash);
    const round = (x) => Math.round(x * 1e3) / 1e3;
    const dashes = page.dashed ? ` stroke-dasharray='${round(on)} ${round(gap)}' stroke-dashoffset='${round(offset)}'` : "";
    const line = `<path d='M${SWATCH_LINE.from} ${SWATCH_LINE.middle}H${SWATCH_LINE.to}' stroke-width='${SWATCH_LINE.width}'${dashes}/>${page.arrowLines ? `<path d='${swatchArrows()}' fill='currentColor' stroke='none'/>` : ""}`;
    return `<g transform='rotate(${-angle} ${SWATCH_LINE.middle} ${SWATCH_LINE.middle})'>${line}</g>`;
  }
  var pageSwatch = (page, dash, angle) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' ${SWATCH_PAINT}>${swatchPicture(page, dash, angle)}</svg>`;

  // src/pen-tool-extras/line-css.js
  var MARK_PER_THICKNESS = 0.5;
  var MARK_GROWTH = 0.6;
  var OUTLINE_SQUARE_SHARE = 1 / 3;
  var OUTLINE_CUT = 0.05;
  var OUTLINE_CUT_SIGMAS = 1.645;
  var OUTLINE_SOFTNESS = 16;
  var OUTLINE_FILTER_ID = `${CLASS_PREFIX}outline-filter`;
  var OUTLINE_HOLDER_ID = `${CLASS_PREFIX}outline-holder`;
  var OUTLINE_REGION = { min: -1e5, size: 2e5 };
  function markGrowthScale(thickness) {
    if (thickness <= THICKNESS.fallback) return 1;
    const grown = 1 + MARK_GROWTH * (thickness - THICKNESS.fallback) / (THICKNESS.max - THICKNESS.fallback);
    return Math.round(grown * 1e4) / 1e4;
  }
  function buildThicknessCss(thickness) {
    const selector = (values) => values.map((v) => `:root:root .cell-pen.pen-${v}`).join(", ");
    const scale = markGrowthScale(thickness);
    return [
      `${selector(FULL_WIDTH_VALUES)} { stroke-width: ${thickness}; }`,
      `${selector(GROWING_MARKS)} { stroke-width: ${thickness * MARK_PER_THICKNESS / scale}; transform: scale(${scale}); transform-box: fill-box; transform-origin: center; }`
    ].join("\n");
  }
  function buildOpacityCss(opacity) {
    return `:root:root .cell-pen { opacity: 1; }
:root:root ${PEN_LAYER} { opacity: ${opacity / 100}; }`;
  }
  var HINT_WIDTH = 16;
  var HINT_OPACITY = 0.6;
  var HINT_ERASE_OPACITY = 0.5;
  var HINT_ARROWS_CLASS = `${CLASS_PREFIX}hint-arrows`;
  function buildFeedbackCss(dash) {
    const colorsOf = (pages) => pages.flatMap((page) => page.chars.map((char, i) => [char, PEN_COLOR_KEYS[i]]));
    const dashed = PEN_PAGES.filter((page) => page.dashed).flatMap((page) => page.chars);
    return [
      // The hint layer fades as one picture, so an arrowhead over the line shows the line's shade. The erase hint keeps its stock 0.5 overall.
      `:root:root #${PEN_HINT_LAYER_ID} { opacity: ${HINT_OPACITY}; }`,
      `:root:root #${PEN_HINT_LAYER_ID} .penhint { opacity: 1; }`,
      `:root:root #${PEN_HINT_LAYER_ID} .penhint.pencolor-erase { opacity: calc(${HINT_ERASE_OPACITY} / ${HINT_OPACITY}); }`,
      `:root:root .penhint:is(${dashed.map((char) => `.pencolor-${char}`).join(", ")}) { ${dashDeclarations(HINT_WIDTH, dash, CELL_UNITS)} }`,
      ...colorsOf(PEN_PAGES.filter((page) => page.arrowLines)).map(([char, key]) => `:root:root .${HINT_ARROWS_CLASS}.pencolor-${char} { fill: var(--puzzle-pencolor-${key}); stroke: none; }`)
    ].join("\n");
  }
  function buildOutlineCss(outline) {
    return outline ? `:root:root ${PEN_LAYER} { filter: url(#${OUTLINE_FILTER_ID}); }` : "";
  }
  function renderOutlineFilter(width) {
    const { min, size } = OUTLINE_REGION;
    const square = Math.round(width * OUTLINE_SQUARE_SHARE * 1e3) / 1e3;
    return `<svg id="${OUTLINE_HOLDER_ID}" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${OUTLINE_FILTER_ID}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB" x="${min}" y="${min}" width="${size}" height="${size}"><feMorphology in="SourceAlpha" operator="dilate" radius="${square}" result="squared"/><feGaussianBlur in="squared" stdDeviation="${Math.round((width - square) / OUTLINE_CUT_SIGMAS * 1e3) / 1e3}" result="blurred"/><feComponentTransfer in="blurred" result="grown"><feFuncA type="linear" slope="${OUTLINE_SOFTNESS}" intercept="${Math.round((0.5 - OUTLINE_SOFTNESS * OUTLINE_CUT) * 1e3) / 1e3}"/></feComponentTransfer><feFlood flood-color="#ffffff" result="white"/><feComposite in="white" in2="grown" operator="in" result="halo"/><feMerge><feMergeNode in="halo"/><feMergeNode in="SourceGraphic"/></feMerge></filter></svg>`;
  }

  // lib/browser.js
  var isFirefox = () => globalThis.CSS?.supports("-moz-appearance", "none") === true;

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

  // src/pen-tool-extras/pen-pages.js
  function adoptLineStyles(runtime) {
    const { steps, savedData } = runtime;
    steps.pages.run(() => {
      const pen = pageAfterSave(selectedPen(), runtime.inForce.lineStyles);
      if (pen === selectedPen()) return;
      if (ToolPen.tool.active) ToolPen.tool.setSelectedColor(pen);
      else savedData.setData(PEN_KEY, pen);
    });
  }
  var PAGE_BUTTON_LABEL = "Next pen page";
  function removePageButtons() {
    document.querySelectorAll(`.${PAGE_BUTTON}`).forEach((el) => el.remove());
  }
  function putStockPenBack() {
    const pen = selectedPen();
    if (penPageOf(pen) >= 1) ToolPen.tool.setSelectedColor(penNumber(pen));
  }
  var selectedPen = () => String(ToolPen.tool.selectedColor);
  function currentPage() {
    return Math.max(0, penPageOf(selectedPen()));
  }
  function setPadPage(page) {
    document.querySelectorAll(".controls-input button[data-key]").forEach((button) => {
      const index = PEN_COLOR_KEYS.indexOf(button.dataset.key);
      if (index === -1) return;
      const pen = PEN_PAGES[page].chars[index];
      button.dataset.value = pen;
      button.setAttribute("title", button.dataset.key);
      button.setAttribute(PAGE_ATTRIBUTE, String(page + 1));
    });
  }
  function syncPageButton(runtime, pulldown) {
    const { guard, steps } = runtime;
    const show = () => {
      if (!hasPageToTurnTo(runtime)) return removePageButtons();
      let button = (
        /** @type {HTMLElement | null} */
        document.querySelector(`.${PAGE_BUTTON}`)
      );
      if (!button) {
        pulldown.insertAdjacentHTML("afterend", `<button class="${PAGE_BUTTON}" data-control="penpage"></button>`);
        button = /** @type {HTMLElement} */
        document.querySelector(`.${PAGE_BUTTON}`);
      }
      nameToolButton(button, PAGE_BUTTON_LABEL, guard.offNote([steps.pages]));
      const page = steps.pages.off ? 0 : currentPage();
      const shown = `${page}:${runtime.inForce.dash}:${enabledPages(runtime.inForce.lineStyles)}`;
      if (button.dataset.shown === shown) return;
      button.innerHTML = renderPageIcon(page, runtime.inForce.dash, runtime.inForce.lineStyles);
      button.dataset.shown = shown;
    };
    steps.pages.run(show, show);
  }
  var hasPageToTurnTo = (runtime) => enabledPages(runtime.inForce.lineStyles).length > 1;
  function turnPage(runtime, delta) {
    const number = penNumber(selectedPen()) || PEN_COLOR_KEYS[0];
    ToolPen.tool.setSelectedColor(penCharOn(stepEnabledPage(currentPage(), delta, runtime.inForce.lineStyles), number));
  }
  function restoreSelectedPen(saved) {
    if (saved && saved !== selectedPen() && penNumber(saved) === selectedPen()) ToolPen.tool.setSelectedColor(saved);
  }
  var pageAfterSavedPen = (runtime, pen) => pen && pageAfterSave(pen, runtime.inForce.lineStyles);
  function installPenPages(runtime, tool, onPageChange) {
    const { steps, savedData } = runtime;
    steps.pages.wrap(tool, "setSelectedColor", function(stock, color) {
      const pen = String(color);
      const page = penPageOf(pen);
      if (page === -1) return stock(color);
      if (page !== currentPage()) runtime.endPenEditMode();
      setPadPage(page);
      stock(pen);
      savedData.setData("ToolPen_color", penNumber(pen));
      savedData.setData(PEN_KEY, pen);
      onPageChange();
    });
    steps.pages.wrap(tool, "actSend", function(stock, ...args) {
      if (tool._actList.length > 0) tool.stateColor = null;
      return stock(...args);
    });
    steps.pages.wrap(tool, "handleToolEnter", function(stock) {
      const saved = pageAfterSavedPen(runtime, normalizePen(savedData.getData(PEN_KEY)));
      stock();
      restoreSelectedPen(saved);
    });
    steps.pages.wrap(tool, "handleToolExit", function(stock) {
      stock();
      setPadPage(0);
    });
    ensureKeydown(tool);
    steps.pages.wrap(tool, "handleKeydown", function(stock, event) {
      const penToolOn = Framework.app.tool === this.name;
      const digitPen = penToolOn && digitKeyPen(event, currentPage());
      if (digitPen) {
        event.preventDefault();
        tool.setSelectedColor(digitPen);
        return true;
      }
      if (!hasPageToTurnTo(runtime) || !penToolOn || event.code !== "Tab" || hasModifier(event)) return stock(event);
      event.preventDefault();
      turnPage(runtime, 1);
      return true;
    });
    document.addEventListener("click", (event) => steps.pages.run(() => {
      if (
        /** @type {Element} */
        event.target.closest(`.${PAGE_BUTTON}`)
      ) turnPage(runtime, 1);
    }));
    document.addEventListener("wheel", (event) => steps.pages.run(() => {
      const target = (
        /** @type {Element} */
        event.target
      );
      if (event.deltaY === 0 || !hasPageToTurnTo(runtime) || !target.closest(`.${PAGE_BUTTON}`)) return;
      turnPage(runtime, event.deltaY < 0 ? -1 : 1);
    }));
    if (tool.active) restoreSelectedPen(pageAfterSavedPen(runtime, normalizePen(savedData.getData(PEN_KEY))));
  }

  // src/pen-tool-extras/line-look.js
  function adoptOutline(runtime) {
    const { inForce } = runtime;
    const holder = document.getElementById(OUTLINE_HOLDER_ID);
    holder?.remove();
    if (inForce.outline) document.body.insertAdjacentHTML("beforeend", renderOutlineFilter(inForce.outlineWidth));
  }
  function repaintRemovedStrokes() {
    const layer = document.querySelector(PEN_LAYER);
    if (!layer || !isFirefox()) return;
    new window.MutationObserver((records) => {
      const filter = document.getElementById(OUTLINE_FILTER_ID);
      if (!filter || !records.some(({ removedNodes }) => [...removedNodes].some((node) => !node.isConnected))) return;
      filter.setAttribute("width", String(Number(filter.getAttribute("width")) ^ 1));
    }).observe(layer, { childList: true, subtree: true });
  }
  function hintLayer() {
    return layerIn(PEN_HINT_LAYER_ID, true);
  }
  function installHintLayer(runtime, tool) {
    const { steps } = runtime;
    steps.dragHint.wrap(tool, "drawLineHint", function(stock, ...args) {
      stock(...args);
      const layer = hintLayer();
      if (layer && this.linePart && this.linePart.parentNode !== layer) layer.appendChild(this.linePart);
      drawHintArrows(runtime, this, layer, args[0]);
    });
    PRESS_END_EVENTS.forEach((type) => window.addEventListener(type, () => steps.dragHint.run(removeHintArrows), true));
  }
  var hintArrows = null;
  function removeHintArrows() {
    hintArrows?.remove();
    hintArrows = null;
  }
  function hintArrowsPath(path, spacing) {
    return path.slice(1).map((to, i) => arrowRun([path[i].c * CELL_UNITS, path[i].r * CELL_UNITS], [to.c * CELL_UNITS, to.r * CELL_UNITS], HINT_WIDTH, spacing)).join("");
  }
  function drawHintArrows(runtime, tool, layer, path) {
    const pen = selectedPen();
    if (!layer || !tool.linePart || tool.eraseMode || arrowLineWayOf(pen) === null || !Array.isArray(path) || path.length < 2) return removeHintArrows();
    if (hintArrows === null) {
      hintArrows = document.createElementNS(SVG_NAMESPACE, "path");
      hintArrows.setAttribute("class", `${HINT_ARROWS_CLASS} pencolor-${pen}`);
      layer.appendChild(hintArrows);
    }
    hintArrows.setAttribute("d", hintArrowsPath(path, runtime.inForce.arrowSpacing));
  }
  var Z_KEY_CODE = 90;
  function installLineEnd(runtime, app, tool) {
    const { steps } = runtime;
    const dropLine = () => {
      document.querySelectorAll(".penhint").forEach((hint) => hint.remove());
      removeHintArrows();
      tool.dragStartPos = void 0;
      tool.linePart = void 0;
      tool.inputIsDown = false;
      tool.lineReset();
    };
    const finishLine = () => {
      if (tool.dragStartPos !== void 0) tool.handleDragEnd();
      dropLine();
    };
    let endRelease = null;
    const settleRelease = () => {
      const end = endRelease;
      endRelease = null;
      end?.();
    };
    PRESS_END_EVENTS.forEach((type) => window.addEventListener(type, steps.lineEnd.bind(() => {
      endRelease = type === "pointerup" && (app.prevTool ?? app.tool) === "pen" ? finishLine : dropLine;
      setTimeout(steps.lineEnd.bind(settleRelease), 0);
    }), true));
    window.addEventListener("pointerdown", steps.lineEnd.bind(() => {
      settleRelease();
      dropLine();
      app.isDragging = false;
      runtime.lineCancelled = false;
    }), true);
    ensureKeydown(tool);
    steps.lineEnd.wrap(tool, "handleKeydown", (stock, event) => {
      settleRelease();
      if (event.keyCode !== Z_KEY_CODE || !app.controlPressed || tool.linePart === void 0) return stock(event);
      dropLine();
      app.isDragging = false;
      runtime.lineCancelled = true;
      return true;
    });
  }

  // src/pen-tool-extras/line-tools.js
  function renderArrowLine(runtime, renderer, opts, forward) {
    const shape = arrowLine(opts.value, forward, opts.row, opts.col, runtime.inForce.thickness, runtime.inForce.arrowSpacing);
    const group = renderer.renderPart({ target: "cell-pen", type: "g", attr: { class: opts.className } });
    [["line", shape.line], ["arrows", shape.arrows]].forEach(([name, d]) => {
      const path = document.createElementNS(SVG_NAMESPACE, "path");
      path.setAttribute("d", d);
      if (name === "line") path.setAttribute("stroke-width", String(shape.lineWidth));
      path.setAttribute("data-arrow-line-part", name);
      group.appendChild(path);
    });
    return group;
  }
  function redrawArrowLines(runtime) {
    const { steps } = runtime;
    steps.arrowLines.run(() => redrawCells((valueColor) => LINE_VALUES.includes(valueColor[0]) && arrowLineWayOf(valueColor[1]) !== null));
  }
  var isDrawingDrag = (tool) => !tool.eraseMode && Array.isArray(tool.currentPath);
  function installLineReplace(runtime, tool) {
    const { steps } = runtime;
    const byType = function(stock, ...args) {
      const stockHasPen = this.cellHasPen;
      const asStock = (cell, value) => stock.sudokupad(() => stockHasPen.call(this, cell, value), false);
      const typed = (cell, value) => LINE_VALUES.includes(value) ? steps.lineReplace.run(() => holdsLineOfType(cell, value, runtime.lentPen ?? selectedPen()), () => asStock(cell, value)) : asStock(cell, value);
      return withOwnProperty(this, "cellHasPen", typed, () => stock(...args));
    };
    steps.lineReplace.wrap(tool, "getEraseMode", byType);
    steps.lineReplace.wrap(tool, "handleDragEnd", byType);
    steps.lineReplace.wrap(tool, "actSend", function(stock, ...args) {
      if (isDrawingDrag(this)) this._actList.splice(0, this._actList.length, ...lineReplaceActs(this._actList));
      return stock(...args);
    });
  }
  function installArrowLines(runtime, app, tool) {
    const { steps } = runtime;
    steps.arrowLines.wrap(Object.getPrototypeOf(app.svgRenderer), "renderPen", function(stock, opts = {}) {
      const forward = arrowLineOf(opts);
      return forward === null ? stock(opts) : renderArrowLine(runtime, this, opts, forward);
    });
    steps.arrowLines.wrap(tool, "actSend", function(stock, ...args) {
      if (isDrawingDrag(this) && arrowLineWayOf(selectedPen()) !== null) {
        this._actList.splice(0, this._actList.length, ...splitLineActs(this._actList, this.currentPath, selectedPen()));
      }
      return stock(...args);
    });
    redrawArrowLines(runtime);
  }

  // src/pen-tool-extras/panel-view.js
  var THICKNESS_SLIDER = `${CLASS_PREFIX}thickness`;
  var OPACITY_SLIDER = `${CLASS_PREFIX}opacity`;
  var SLIDERS = `${CLASS_PREFIX}sliders`;
  var SLIDER_ROW = `${CLASS_PREFIX}slider`;
  var LINE_MODE_PULLDOWN = ".tool-pen .penlinemode";
  var LINE_MODE_KEY = "ToolPen_linemode";
  var LINE_MODES = [["both", "Center and edge"], ["centeronly", "Center only"], ["edgeonly", "Edge only"]];
  function normalizeLineMode(data) {
    return LINE_MODES.some(([value]) => value === data) ? data : LINE_MODES[0][0];
  }
  var LINE_MODE_BUTTON = `${CLASS_PREFIX}mode`;
  var SETTINGS_BUTTON = `${CLASS_PREFIX}settings`;
  var SETTINGS_LABEL = "Pen Tool Extras settings";
  var TRAY_CLASS = `${CLASS_PREFIX}tray`;
  var CONTROL_BUTTONS = [LINE_MODE_BUTTON, PAGE_BUTTON, SETTINGS_BUTTON];
  var PEN_PANEL = ".tool-pen .controls-input";
  var controlButtonsSelector = CONTROL_BUTTONS.map((name) => `${PEN_PANEL} button.${name}`).join(", ");
  var PANEL_CSS = [
    `${LINE_MODE_PULLDOWN} { display: none; }`,
    ...panelCss({ panel: PEN_PANEL, colorButton: "button[data-key]", controlButtons: controlButtonsSelector, tray: TRAY_CLASS, sliders: SLIDERS, sliderRow: SLIDER_ROW, picker: `${CLASS_PREFIX}picker`, wedgeSlider: THICKNESS_SLIDER, fadeSlider: OPACITY_SLIDER }),
    // Each control has its own column, so the gear stays in the third when the page button is left out.
    ...CONTROL_BUTTONS.map((name, i) => `${PEN_PANEL} button.${name} { order: ${i + 1}; grid-column: ${i + 1}; }`),
    `.${LINE_MODE_BUTTON} svg, .${PAGE_BUTTON} svg, .${SETTINGS_BUTTON} svg { width: 2.6rem; height: 2.6rem; }`,
    // SudokuPad's CSS fills every `svg path`, which would turn the icon's lines into blobs.
    `.${LINE_MODE_BUTTON} path, .${SETTINGS_BUTTON} path, .${SETTINGS_BUTTON} circle { fill: none !important; }`
  ].join("\n");
  var LINE_MODE_ICON_LINES = {
    center: '<path data-line="center" d="M7.5 7.5H16.5V16.5"/>',
    edge: '<path data-line="edge" d="M3 12H12V21"/>'
  };
  var LINE_MODE_ICON_VIEWBOX = { both: "-0.62 -0.8 25.059 25.059", centeronly: "0.25 -0.57 24 24", edgeonly: "-0.54 -0.7 24.882 24.882" };
  var LINE_MODE_ICON_SHOWS = { both: ["center", "edge"], centeronly: ["center"], edgeonly: ["edge"] };
  function nextLineMode(lineMode) {
    const values = LINE_MODES.map(([value]) => value);
    return values[wrapIndex(values.indexOf(normalizeLineMode(lineMode)), 1, values.length)];
  }
  function renderLineModeButton(lineMode) {
    const mode = normalizeLineMode(lineMode);
    const label = escapeHtml(LINE_MODES.find(([value]) => value === mode)[1]);
    return `<button class="${LINE_MODE_BUTTON}" data-control="penlinemode-step" data-mode="${mode}" title="${label}" aria-label="${label}"><svg viewBox="${LINE_MODE_ICON_VIEWBOX[mode]}" fill="none" stroke="currentColor" aria-hidden="true"><path data-grid d="M3 3h18v18H3zM12 3v18M3 12h18" stroke-opacity="0.55" stroke-width="1"/><g stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${LINE_MODE_ICON_SHOWS[mode].map((name) => LINE_MODE_ICON_LINES[name]).join("")}</g></svg></button>`;
  }
  function renderPanelSliders(thickness, opacity, show) {
    if (!show.thickness && !show.opacity) return "";
    return `<div class="${SLIDERS}">` + sliderRowMarkup(SLIDER_ROW, show.thickness, { id: THICKNESS_SLIDER, label: "Thickness", range: THICKNESS, value: thickness }) + sliderRowMarkup(SLIDER_ROW, show.opacity, { id: OPACITY_SLIDER, label: OPACITY_LABEL, range: OPACITY, value: opacity }) + "</div>";
  }
  function renderSettingsButton() {
    return `<button class="${SETTINGS_BUTTON}" data-control="penextras-settings" title="${SETTINGS_LABEL}" aria-label="${SETTINGS_LABEL}">${SETTINGS_ICON_SVG}</button>`;
  }

  // src/pen-tool-extras/pen-panel.js
  function adoptThickness(runtime) {
    redrawArrowLines(runtime);
    document.querySelectorAll(`#${THICKNESS_SLIDER}`).forEach((el) => {
      el.value = runtime.inForce.thickness;
    });
  }
  function adoptOpacity(runtime) {
    document.querySelectorAll(`#${OPACITY_SLIDER}`).forEach((el) => {
      el.value = runtime.inForce.opacity;
    });
  }
  var lineModes = /* @__PURE__ */ new WeakMap();
  function currentLineMode(runtime) {
    if (!lineModes.has(runtime)) lineModes.set(runtime, normalizeLineMode(runtime.savedData.getData(LINE_MODE_KEY)));
    return lineModes.get(runtime);
  }
  function syncLineModeButton(runtime, pulldown) {
    const lineMode = currentLineMode(runtime);
    const button = (
      /** @type {HTMLElement | null} */
      document.querySelector(`.${LINE_MODE_BUTTON}`)
    );
    if (button && button.dataset.mode === lineMode) return;
    button?.remove();
    pulldown.insertAdjacentHTML("afterend", renderLineModeButton(lineMode));
  }
  function syncPart(pulldown, selector, markup) {
    if (!document.querySelector(selector)) pulldown.insertAdjacentHTML("afterend", markup);
  }
  function applyLineMode(runtime, lineMode) {
    const { savedData } = runtime;
    ToolPen.tool.lineMode = lineMode;
    lineModes.set(runtime, lineMode);
    savedData.setData(LINE_MODE_KEY, lineMode);
    const select = (
      /** @type {HTMLSelectElement | null} */
      document.querySelector(`${LINE_MODE_PULLDOWN} select`)
    );
    if (select) select.value = lineMode;
    syncPenPanel(runtime);
  }
  function adoptShow(runtime) {
    document.querySelectorAll(`.${SLIDERS}`).forEach((el) => el.remove());
    syncPenPanel(runtime);
  }
  function saveSlider(runtime, input, onSave) {
    const name = input.id === THICKNESS_SLIDER ? "thickness" : "opacity";
    onSave({ ...runtime.inForce, [name]: Number(input.value) });
  }
  var PANEL_CHECK_MS = 1e3;
  var PANEL_MISSES = 2;
  var TAP_CLICK_MS = 1e3;
  var panelCheck = null;
  var panelWithoutPulldown = () => Framework.app.tool === "pen" && Boolean(document.querySelector(PEN_PANEL)) && !document.querySelector(LINE_MODE_PULLDOWN);
  function checkPanelRow(runtime, misses = 0) {
    const { steps } = runtime;
    if (panelCheck !== null || !document.querySelector(PEN_PANEL)) return;
    panelCheck = setTimeout(steps.penPanel.bind(() => {
      panelCheck = null;
      if (!panelWithoutPulldown()) return;
      if (misses + 1 >= PANEL_MISSES) steps.penPanel.skip("the pen tool panel has no .penlinemode");
      else checkPanelRow(runtime, misses + 1);
    }), PANEL_CHECK_MS);
  }
  function syncPenPanel(runtime) {
    const { steps } = runtime;
    steps.penPanel.run(() => {
      const pulldown = document.querySelector(LINE_MODE_PULLDOWN);
      if (!pulldown) {
        checkPanelRow(runtime);
        return removePanelParts();
      }
      const markup = renderPanelSliders(runtime.inForce.thickness, runtime.inForce.opacity, runtime.inForce.show);
      const sliders = document.querySelector(`.${SLIDERS}`);
      if (!markup && sliders) sliders.remove();
      if (markup) syncPart(pulldown, `.${SLIDERS}`, markup);
      syncPart(pulldown, `.${TRAY_CLASS}`, `<div class="${TRAY_CLASS}"></div>`);
      if (steps.settings.off) document.querySelectorAll(`.${SETTINGS_BUTTON}`).forEach((el) => el.remove());
      else syncPart(pulldown, `.${SETTINGS_BUTTON}`, renderSettingsButton());
      syncLineModeButton(runtime, pulldown);
      syncPageButton(runtime, pulldown);
    }, removePanelParts);
  }
  var OWN_PARTS = `.${SLIDERS}, .${LINE_MODE_BUTTON}, .${SETTINGS_BUTTON}, .${TRAY_CLASS}, .${PAGE_BUTTON}`;
  function removePanelParts() {
    document.querySelectorAll(OWN_PARTS).forEach((el) => el.remove());
  }
  function installPenPanel(runtime, { onSave, onOpenSettings }) {
    const { steps } = runtime;
    document.addEventListener("input", steps.penPanel.bind((event) => {
      const target = (
        /** @type {HTMLInputElement} */
        event.target
      );
      if (target.matches(`.${SLIDERS} input`)) saveSlider(runtime, target, onSave);
    }));
    const penToolKeyed = (shifted) => Framework.app.tool === "pen" || shifted && Framework.app.tool === "corner" && Framework.app.prevTool === "pen";
    const thicknessKeysLive = (shifted) => penToolKeyed(shifted) && runtime.inForce.show.thickness && !document.querySelector(".dialog");
    const thicknessHold = sliderKeyHold((hold) => steps.penPanel.run(() => {
      if (!thicknessKeysLive(true)) return thicknessHold.stop();
      const next = heldThicknessStep(hold.direction, Date.now() - hold.start, runtime.inForce.thickness);
      if (next !== runtime.inForce.thickness) onSave({ ...runtime.inForce, thickness: next });
    }));
    window.addEventListener("keydown", (event) => steps.penPanel.run(() => {
      if (!thicknessKeysLive(event.shiftKey)) return;
      const next = thicknessKeyStep(event, runtime.inForce.thickness);
      if (next === null) return;
      onSave({ ...runtime.inForce, thickness: next });
      thicknessHold.press(event.code, thicknessKeyDirection(event));
    }));
    window.addEventListener("keyup", (event) => steps.penPanel.run(() => thicknessHold.release(event.code)));
    window.addEventListener("blur", () => steps.penPanel.run(thicknessHold.stop));
    let tappedAt = -Infinity;
    const actions = [[LINE_MODE_BUTTON, () => steps.penPanel.run(() => applyLineMode(runtime, nextLineMode(currentLineMode(runtime))))], [SETTINGS_BUTTON, onOpenSettings]];
    document.addEventListener("mousedown", steps.penPanel.bind((event) => {
      if (!/** @type {Element} */
      event.target.closest(`${controlButtonsSelector}, .${TRAY_CLASS}`)) return;
      event.stopPropagation();
      event.preventDefault();
    }));
    window.addEventListener("touchstart", steps.penPanel.bind((event) => {
      const action = actions.find(([name]) => (
        /** @type {Element} */
        event.target.closest(`.${name}`)
      ));
      if (!action) return;
      event.stopPropagation();
      tappedAt = Date.now();
      action[1]();
    }), true);
    document.addEventListener("click", steps.penPanel.bind((event) => {
      const action = actions.find(([name]) => (
        /** @type {Element} */
        event.target.closest(`.${name}`)
      ));
      if (action && Date.now() - tappedAt > TAP_CLICK_MS) action[1]();
    }));
    installSliderGuards(`.${SLIDERS}`);
  }
  function watchControls(runtime) {
    const { steps } = runtime;
    const watched = [LINE_MODE_PULLDOWN, PEN_PANEL].map((selector) => selector.replace(".tool-pen ", "")).concat(OWN_PARTS).join(", ");
    const isControl = (node) => node.nodeType === 1 && (node.matches(watched) || Boolean(node.querySelector(watched)));
    const observer = new window.MutationObserver((records) => {
      if (steps.penPanel.off) observer.disconnect();
      else if (records.some(({ addedNodes, removedNodes }) => [...addedNodes, ...removedNodes].some(isControl))) syncPenPanel(runtime);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    syncPenPanel(runtime);
  }

  // src/pen-tool-extras/effects.js
  var doNothing = () => {
  };
  var EFFECTS = {
    thickness: adoptThickness,
    opacity: adoptOpacity,
    dash: syncPenPanel,
    arrowSpacing: redrawArrowLines,
    outlineWidth: adoptOutline,
    outline: adoptOutline,
    lineStyles: (runtime) => {
      adoptLineStyles(runtime);
      syncPenPanel(runtime);
    },
    show: adoptShow
  };
  var EFFECT_SETTINGS = Object.fromEntries(SETTING_NAMES.map((name) => [name, { ...SETTINGS[name], effect: EFFECTS[name] ?? doNothing }]));
  function effectsOf(names) {
    return [...new Set(names.map((name) => EFFECT_SETTINGS[name].effect))];
  }
  function applyStyle(runtime) {
    const { steps, inForce, active } = runtime;
    writeStyle(STYLE_ID, [
      colorSetCss(active.colors, penColorVar),
      buildThicknessCss(inForce.thickness),
      buildOpacityCss(inForce.opacity),
      buildOutlineCss(inForce.outline),
      buildPagesCss(inForce.thickness, inForce.dash),
      buildFeedbackCss(inForce.dash),
      DOT_FILL_CSS,
      pickerCss(CLASS_PREFIX, "pen"),
      steps.penPanel.off ? "" : PANEL_CSS
    ].join("\n"));
  }
  function saveSettings(runtime, draft, forced) {
    const { savedData } = runtime;
    const changed = saveChangedSettings(savedData, draft, runtime.inForce, forced);
    if (!changed.length) return;
    effectsOf(changed).forEach((effect) => effect(runtime));
    applyStyle(runtime);
  }
  function adoptColors(runtime, set) {
    setActiveColors(runtime, set);
    applyStyle(runtime);
  }
  function saveColors(runtime, set, pens = PEN_COLOR_NUMBERS) {
    const { savedData } = runtime;
    savedData.setData(COLORS_KEY, storedColorPicks(set, pens, readPenColors(savedData.getData(COLORS_KEY))));
    adoptColors(runtime, set);
  }
  function savePenColor(runtime, pen, value) {
    saveColors(runtime, editedColorSet(runtime.active, pen, value), [pen]);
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

  // src/pen-tool-extras/marks.js
  function keepMarksAbove(part, isMark) {
    const layer = marksLayer();
    if (!layer) return;
    if (isMark && part && part.parentNode !== layer) layer.appendChild(part);
    if (layer.parentNode.lastChild !== layer) layer.parentNode.appendChild(layer);
  }
  function wrapRenderPenMarks(runtime, renderer) {
    const { steps } = runtime;
    const proto = Object.getPrototypeOf(renderer);
    const size = renderer.constructor.CellSize;
    steps.marks.wrap(proto, "renderPen", function(stock, opts = {}) {
      const mark = addedMark(opts.value, opts.row, opts.col, Framework.app.grid.cols);
      const part = stock(mark === null ? opts : { ...opts, d: this.constructor.rcToPathData([mark.point]) + shapePath(mark.shape, size * 0.125) });
      keepMarksAbove(part, MARK_VALUES.includes(opts.value));
      return part;
    });
  }
  function wrapClickCell(runtime, tool, original) {
    const { steps } = runtime;
    steps.marks.wrap(tool, "clickCell", function(stock, ...args) {
      if (isEraseButton(runtime, runtime.lastButton)) return stock(...args);
      const { marks, corner, queued } = marksAtPointNow(this.getInputRc(), () => cornerTicked(runtime), () => queuedActs(this, () => stock.sudokupad(() => original.apply(this, args), false)));
      if (marks === null) {
        if (queued !== null) stock.sudokupad(() => sendActs(this, queued));
        return;
      }
      const plan = marks.plan(penValuesOf(marks.cell), runtime.inForce.marks);
      if (plan === null) return;
      stock.sudokupad(() => {
        if (corner) this.actStart();
        sendActs(this, planActs(marks.cell, plan));
      });
    });
  }
  function installSlidClick(runtime, app, tool, sudokupadClick) {
    const { steps } = runtime;
    const targetAt = (point) => {
      const { marks, corner } = marksAtPointNow(point, () => cornerTicked(runtime), () => stockClickActsAt(tool, sudokupadClick, point));
      return marks === null ? null : `${corner}:${marks.cell.row},${marks.cell.col}:${marks.values.join()}`;
    };
    let press = null;
    steps.marks.wrap(tool, "actSend", (stock, ...args) => {
      if (press) press.sent = true;
      return stock(...args);
    });
    window.addEventListener("pointerdown", steps.marks.bind((event) => {
      press = null;
      if (event.button !== 0 || pressIsClaimed() || !overGridInPenTool(app, event)) return;
      const point = pointerRc(event);
      const mine = { at: event, point, path: [point], sent: false };
      press = mine;
      trackPointer(window, {
        move: steps.marks.bind((moveEvent) => {
          if (press === mine) mine.path.push(pointerRc(moveEvent));
        }, () => {
          press = null;
        }),
        end: steps.marks.bind((endEvent) => {
          const toolAtRelease = app.tool;
          setTimeout(steps.marks.bind(() => {
            if (press !== mine) return;
            press = null;
            const moved = Math.hypot(endEvent.clientX - mine.at.clientX, endEvent.clientY - mine.at.clientY);
            if (endEvent.type !== "pointerup" || mine.sent || runtime.lineCancelled || toolAtRelease !== "pen" || moved < app.constructor.DoubleInputDistance) return;
            const targets = new Set([...mine.path, pointerRc(endEvent)].map(targetAt));
            if (targets.size !== 1) return;
            withOwnProperty(tool, "getInputRc", () => mine.point, () => tool.clickCell());
          }, () => {
            press = null;
          }), 0);
        }, () => {
          press = null;
        })
      });
    }, () => {
      press = null;
    }), true);
  }
  function installMarks(runtime, app, tool, sudokupadClick) {
    wrapRenderPenMarks(runtime, app.svgRenderer);
    wrapClickCell(runtime, tool, sudokupadClick);
    installSlidClick(runtime, app, tool, sudokupadClick);
    redrawCells((valueColor) => MARK_VALUES.includes(valueColor[0]));
  }
  function marksLayer() {
    return layerIn(MARKS_LAYER_ID, false);
  }

  // lib/replay-entries.js
  var isSelectionEntry = (entry) => /^(sl|ds|hl|up)(?![a-z])/.test(entry);
  var kindOf = (entry) => entry.slice(0, 2);
  function undoStackOf(actions) {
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
    }
    return stack;
  }

  // src/pen-tool-extras/old-colors.js
  var isColor = (entry) => entry.startsWith("pc");
  var plainValue = (entry) => /^pe:([^0/])(?:\/|$)/u.exec(entry)?.[1] ?? null;
  function uncoloredStroke(stack) {
    const first = stack.findIndex((entry) => isColor(entry) || plainValue(entry) !== null);
    return first === -1 || isColor(stack[first]) ? -1 : first;
  }
  function uncoloredOnBoard(stack, cells) {
    const selected = /* @__PURE__ */ new Set();
    const last = /* @__PURE__ */ new Map();
    let colored = false;
    for (const entry of stack) {
      const named = entry.match(/r\d+c\d+/g) ?? [];
      if (/^(sl|hl)/.test(entry)) named.forEach((rc) => selected.add(rc));
      else if (entry.startsWith("ds")) (named.length > 0 ? named : [...selected]).forEach((rc) => selected.delete(rc));
      else if (isColor(entry)) colored = true;
      else if (entry.startsWith("pe:")) selected.forEach((rc) => last.set(rc + entry[3], { rc, value: entry[3], plain: !colored && plainValue(entry) !== null }));
    }
    const pens = new Map(cells.map((cell) => [cell.toRC(), cell.pen]));
    for (const { rc, value, plain } of last.values()) {
      const held = plain && pens.get(rc)?.find((pen) => pen[0] === value);
      if (held) return held[1];
    }
    return null;
  }
  var withoutTime = (entry) => entry.replace(/\/.*$/, "");
  var ACTIONS_PER_STATE = 100;
  function replayColorAt(replay, end) {
    const entries = replay.slice(0, end).map(withoutTime);
    const states = [];
    let color;
    let actions = 0;
    let inGroup = false;
    entries.forEach((entry, i) => {
      if (/^(ud|rd)/.test(entry)) {
        const stack = undoStackOf(entries.slice(0, i + 1));
        actions = stack.length;
        while (states.length > 0 && states[states.length - 1].actions > actions) states.pop();
        const last = stack.findLast(isColor);
        if (last) color = last.slice(3);
        else if (states.length > 0) color = states[states.length - 1].color;
      } else {
        actions++;
        if (isColor(entry)) color = entry.slice(3);
        if (/^g[se]/.test(entry)) inGroup = entry.startsWith("gs");
      }
      const nextState = (Math.floor((states[states.length - 1]?.actions ?? 0) / ACTIONS_PER_STATE) + 1) * ACTIONS_PER_STATE;
      if (!inGroup && !entry.startsWith("ud") && actions >= nextState) states.push({ actions, color });
    });
    return color ?? "1";
  }
  function recordOldColor(puzzle, stateColor) {
    if (stateColor === void 0) return;
    const { cells, undoStack, redoStack, replayStack, stateStack, undoSelection = 0 } = puzzle;
    const done = undoStack.slice(0, undoStack.length - undoSelection);
    const played = [...done, ...redoStack.slice().reverse()];
    const at = uncoloredStroke(played);
    if (at === -1) return;
    const color = uncoloredOnBoard(done, cells) ?? (done.some(isColor) ? null : stateColor);
    if (color === null) return;
    const places = undoStackOf([...replayStack.map((entry, i) => `${withoutTime(entry)}/${i}`), ...redoStack.map(() => "rd")]);
    if (places.map(withoutTime).join() !== played.map(withoutTime).join()) return;
    const replayAt = Number(places[at].split("/")[1]);
    if (replayColorAt(replayStack, replayAt) !== String(color)) return;
    const action = `pc:${color}`;
    replayStack.splice(replayAt, 0, `${action}/0`);
    if (at >= done.length) {
      redoStack.splice(played.length - at, 0, action);
      return;
    }
    undoStack.splice(at, 0, action);
    stateStack.forEach((state) => {
      if (state.actions > at) state.actions++;
    });
  }

  // lib/dialog-rows.js
  var hiddenRowClass = (prefix) => `${prefix}row-hidden`;
  var hiddenRowRule = (editor, prefix) => `${editor} .${hiddenRowClass(prefix)} { visibility: hidden; }`;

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

  // src/pen-tool-extras/dialog-view.js
  var DIALOG_ID = `${CLASS_PREFIX}editor`;
  var DIALOG_STYLE_ID = `${DIALOG_ID}-style`;
  var MARK_PICTURES = {
    x: ["16", '<path d="M3 3 L13 13 M13 3 L3 13"/>'],
    directions: ["30", '<path d="M3 11 L8 5 L13 11 M17 5 L22 11 L27 5"/>'],
    circle: ["16", '<circle cx="8" cy="8" r="5.2"/>'],
    dot: ["16", '<circle cx="8" cy="8" r="3.2" fill="currentColor"/>']
  };
  var markPicture = (key) => {
    const [width, shapes] = MARK_PICTURES[key];
    return `<svg width="${width}" height="16" viewBox="0 0 ${width} 16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`;
  };
  var NOTE = `${CLASS_PREFIX}note`;
  var { layout, sectionTitle, divider: DIVIDER } = twoColumnHtml(CLASS_PREFIX);
  var MARKS_LINE_COLOR = "#eee";
  var SLIDER_PX = 96;
  var MARK_CELL_PX = 28;
  var MARK_COLUMNS = ["x", "circle", "directions", "dot"];
  var MARK_ROWS = [
    ["Edge", [["x", "Edge X Mark"], ["circle", "Edge Circle"], ["directions", "Edge Directions"], null]],
    ["Corner", [["cornerX", "Corner X Mark"], ["cornerCircle", "Corner Circle"], null, null]],
    ["Cell", [["cellCross", "Cell Cross"], ["cellCircle", "Cell Circle"], null, ["cellDot", "Cell Dot"]]]
  ];
  var SLIDER_COLUMNS = `${CLASS_PREFIX}columns`;
  var CELL = `${CLASS_PREFIX}cell`;
  var missingNote = (missing, fromPreset) => missing.length ? `<div class="${NOTE}">${missingColorsText(missing, fromPreset)}</div>` : "";
  var EDITOR = `#${DIALOG_ID}`;
  var ROW_HIDDEN = hiddenRowClass(CLASS_PREFIX);
  var boxTicked = (state, path) => Boolean(path.split(".").reduce((at, key) => at?.[key], state));
  var ROWS_UNDER_A_BOX = SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under);
  function syncHiddenRows(box, draft) {
    for (const name of ROWS_UNDER_A_BOX) {
      box.querySelector(`[data-row="${name}"]`)?.classList.toggle(ROW_HIDDEN, !boxTicked(draft, SETTINGS[name].dialog.under));
    }
  }
  var DIALOG_CSS = [
    // The first column is as wide as the marks table; the pen colors fill it and never set it.
    twoColumnCss({ editor: EDITOR, prefix: CLASS_PREFIX, columns: "max-content 1fr" }),
    hiddenRowRule(EDITOR, CLASS_PREFIX),
    `${EDITOR} .${NOTE} { margin: 6px 0; max-width: 20em; }`,
    // In the first column the note wraps to the column set by the marks table; it never sets it.
    `${EDITOR} .${CELL} .${NOTE} { width: 0; min-width: 100%; max-width: none; }`,
    // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
    // Every slider row has one label column, so the five sliders start at the same x.
    `${EDITOR} .${SLIDER_COLUMNS} { display: grid; grid-template-columns: 8em ${SLIDER_PX}px 2.5em; column-gap: 8px; align-items: center; }`,
    `${EDITOR} .${CLASS_PREFIX}under { margin-left: ${FIELD_INDENT_PX}px; color: ${FIELD_INDENT_COLOR}; }`,
    `${EDITOR} .${CLASS_PREFIX}range { width: 100%; min-width: 0; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table { display: grid; grid-template-columns: max-content repeat(${MARK_COLUMNS.length}, ${MARK_CELL_PX}px); margin: 2px 0 0; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table > * { display: flex; align-items: center; justify-content: center; height: ${MARK_CELL_PX}px; box-sizing: border-box; margin: 0; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table > :nth-child(${MARK_COLUMNS.length + 1}n+1) { justify-content: flex-start; padding-right: 10px; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table > :not(:nth-child(${MARK_COLUMNS.length + 1}n+1)) { border-left: 1px solid ${MARKS_LINE_COLOR}; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table > :nth-child(n+${MARK_COLUMNS.length + 2}) { border-top: 1px solid ${MARKS_LINE_COLOR}; }`,
    // The mark's box is its whole cell, so its click area is too.
    `${EDITOR} .${CLASS_PREFIX}mark { padding: 0; }`,
    `${EDITOR} .${CLASS_PREFIX}mark input { margin: 0; }`,
    `${EDITOR} .${CELL} small { width: 0; min-width: 100%; }`,
    `${EDITOR} .${CLASS_PREFIX}mark-head { color: ${FIELD_INDENT_COLOR}; }`,
    `${EDITOR} .${CLASS_PREFIX}mark-head svg { stroke-width: 2.6; overflow: visible; }`,
    colorBlockCss(CLASS_PREFIX, EDITOR)
  ].join("\n");
  function renderEditor(state) {
    const colorBlock = renderColorBlock({
      prefix: CLASS_PREFIX,
      label: "Pen color preset",
      options: presetChoices(state.preset, state.presets, PRESET_LABELS),
      swatches: PEN_COLOR_KEYS.map((n) => ({ key: String(n), value: state.colors[n], label: `Pen color ${n}` }))
    });
    const markBox = (key, name) => `<label title="${name}" class="${CLASS_PREFIX}mark"><input type="checkbox" data-box="marks.${key}" aria-label="${name}" title="${name}"${state.marks[key] ? " checked" : ""}></label>`;
    const sliderRow = (key) => {
      const { range, dialog: { label, under } } = SETTINGS[key];
      const value = state[key];
      return `<div data-row="${key}" class="${SLIDER_COLUMNS}${under && !boxTicked(state, under) ? ` ${ROW_HIDDEN}` : ""}"><label for="${CLASS_PREFIX}setting-${key}" ${under ? ` class="${CLASS_PREFIX}under"` : ""}>${label}</label><input type="range" data-setting="${key}" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}" id="${CLASS_PREFIX}setting-${key}" class="${CLASS_PREFIX}range"><output data-readout="${key}">${sliderReadout(range, value)}</output></div>`;
    };
    const rowsUnder = (path) => SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under === path).map(sliderRow).join("");
    const labelled = (path, checked, text, { under = false, title = "" } = {}) => `<label${under ? ` class="${CLASS_PREFIX}under"` : ""}${title ? ` title="${title}"` : ""}><input type="checkbox" class="${SWITCH_CLASS}" data-box="${path}"${checked ? " checked" : ""}>${text}</label>`;
    const settingRows = (name) => {
      const { range, dialog: { labels, box } } = SETTINGS[name];
      if (range) return sliderRow(name) + (box ? labelled(`${box}.${name}`, state[box][name], "Slider in panel", { under: true, title: SETTINGS[box].dialog.title }) : "");
      if (labels) return Object.entries(labels).map(([flagName, text]) => labelled(`${name}.${flagName}`, state[name][flagName], text) + rowsUnder(`${name}.${flagName}`)).join("");
      return labelled(name, state[name], SETTINGS[name].dialog.label) + rowsUnder(name);
    };
    const section = (title) => sectionTitle(title) + SETTING_NAMES.filter((name) => SETTINGS[name].dialog.section === title).map(settingRows).join("");
    const markRow = ([label, boxes]) => `<div>${label}</div>` + boxes.map((b) => b === null ? "<div></div>" : markBox(...b)).join("");
    const columnHead = (picture) => `<div class="${CLASS_PREFIX}mark-head">${markPicture(picture)}</div>`;
    const marksTable = `<div class="${CLASS_PREFIX}marks-table"><div></div>` + MARK_COLUMNS.map(columnHead).join("") + MARK_ROWS.map(markRow).join("") + "</div>";
    return layout(
      sectionTitle("Pen colors") + colorBlock + paletteNoteHtml(state.paletteNote, PRESETS_LEFT_OUT, NOTE) + missingNote(state.missing, state.fromPreset),
      section("Line settings") + DIVIDER + section("Line styles"),
      sectionTitle("Marks to cycle") + "<small>What clicks step through.</small>" + marksTable,
      section("Other")
    );
  }

  // src/pen-tool-extras/pen-dialog.js
  function snapshotSave(runtime) {
    const { savedData, inForce } = runtime;
    return snapshotStore(savedData, [COLORS_KEY, ...tableKeys(SETTING_ROWS)], () => {
      const wasActive = runtime.active;
      const wasSettings = { ...inForce };
      return () => {
        Object.assign(inForce, wasSettings);
        effectsOf(SETTING_NAMES).forEach((effect) => effect(runtime));
        adoptColors(runtime, wasActive);
      };
    });
  }
  function openSettings(runtime) {
    const { steps } = runtime;
    steps.settings.run(() => openDialog(runtime));
  }
  function openDialog(runtime) {
    const { guard, steps, savedData, dialogs, scriptVersion, inForce } = runtime;
    let set = runtime.active;
    let chosenPens = /* @__PURE__ */ new Set();
    let draft = { ...inForce };
    let restored = /* @__PURE__ */ new Set();
    let box = null;
    const { pages, note: paletteNote } = dialogPalette(runtime);
    const presets = paletteOptions(pages.length);
    const draw = () => {
      redrawKeepingFocus(box, () => {
        box.innerHTML = renderEditor({ ...set, presets, paletteNote, ...draft });
      });
      setOffNote(box.closest(".dialog"), guard.off);
    };
    const pickPreset = (id) => {
      const picked = id === SUDOKUPAD_PRESET ? SUDOKUPAD_COLOR_SET : steps.colors.run(() => presetColorSet(id, palettePages(), readCellColor), () => null);
      if (picked) {
        set = picked;
        chosenPens = new Set(PEN_COLOR_NUMBERS.map(String));
      }
      draw();
      return Boolean(picked);
    };
    const restoreDefaults = () => {
      draft = settingDefaults();
      restored = new Set(SETTING_NAMES);
      if (!pickPreset(presets[0])) pickPreset(SUDOKUPAD_PRESET);
    };
    box = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: scriptVersion,
      detailsPage: "pen-tool-extras.html",
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      // The largest, two-column dialog: centred in the window instead of over the board.
      centerOverBoard: false,
      off: guard.off,
      changed: () => chosenPens.size > 0 || changedSettings(draft, inForce).length > 0 || restored.size > 0,
      snapshot: () => snapshotSave(runtime),
      feature: steps.settings,
      save: () => {
        if (chosenPens.size) saveColors(runtime, set, chosenPens);
        saveSettings(runtime, draft, restored);
      },
      copyPaste: {
        // A copy with the saved settings off says so, not the defaults as if saved.
        copied: () => steps.saved.runInDialog(() => copiedSettings(savedData)),
        readers: READERS,
        apply: (values) => {
          saveSettings(runtime, withPasted(SETTING_ROWS, inForce, values), pastedNames(SETTING_ROWS, values));
          const pastedSet = COLORS_KEY in values ? readPenColors(values[COLORS_KEY]) : null;
          if (pastedSet) saveColors(runtime, pastedSet);
          draft = withPasted(SETTING_ROWS, draft, values);
          if (pastedSet) {
            set = pastedSet;
            chosenPens = /* @__PURE__ */ new Set();
          }
          draw();
        }
      },
      restore: () => restoreDefaults()
    });
    if (!box) return;
    draw();
    box.addEventListener("input", steps.settings.bind((event) => {
      const el = event.target.closest('input[type="range"]');
      if (!el) return;
      const value = Number(el.value);
      if (!SETTINGS[el.dataset.setting]) throw new Error(`pen-tool-extras: the dialog has no slider named ${el.dataset.setting}`);
      draft[el.dataset.setting] = value;
      box.querySelector(`output[data-readout="${el.dataset.setting}"]`).textContent = sliderReadout(SETTINGS[el.dataset.setting].range, value);
    }));
    box.addEventListener("change", steps.settings.bind((event) => {
      const choice = event.target.closest('select[data-role="color-choice"]');
      if (choice) {
        pickPreset(choice.value);
        return;
      }
      const ticked = event.target.closest('input[type="checkbox"]');
      if (ticked) {
        draft = draftWithBox(draft, ticked.dataset.box || "", ticked.checked);
        syncHiddenRows(box, draft);
        return;
      }
      const el = event.target.closest('input[data-role="swatch"]');
      if (!el) return;
      set = editedColorSet(set, el.dataset.key, el.value);
      chosenPens.add(el.dataset.key);
      draw();
    }));
  }

  // src/pen-tool-extras/pen-erase.js
  function heldMarksAt(tool, stockClick, point) {
    const { marks } = marksAtPointNow(point, holdsMark, () => stockClickActsAt(tool, stockClick, point));
    if (marks === null) return null;
    const present = penValuesOf(marks.cell);
    const values = marks.values.filter((value) => present.includes(value));
    return values.length ? { cell: marks.cell, values } : null;
  }
  function startErase(firstPoint) {
    return { segments: lineSegmentsOf(Framework.app.puzzle.cells), lines: /* @__PURE__ */ new Set(), marks: /* @__PURE__ */ new Map(), at: firstPoint };
  }
  function finishErase(tool, erase) {
    const marks = [...erase.marks].map(([cell, values]) => ({ cell, values: [...values] }));
    const acts = eraseActs([...erase.lines], marks, (row, col) => Framework.app.grid.getCell(row, col));
    tool.actStart();
    withOwnProperty(tool, "currentPath", null, () => sendActs(tool, acts));
  }
  function installPenErase(runtime, app, tool, sudokupadClick) {
    const { steps } = runtime;
    const marksAt = (point) => heldMarksAt(tool, sudokupadClick, point);
    let erase = null;
    let menuOwed = false;
    steps.penErase.wrap(tool, "clickCell", (stock, ...args) => isEraseButton(runtime, runtime.lastButton) ? void 0 : stock(...args));
    const erasePress = (event) => isEraseButton(runtime, event.button) && !pressIsClaimed() && overGridInPenTool(app, event);
    const resetErase = () => {
      erase = null;
      menuOwed = false;
    };
    window.addEventListener("pointerdown", steps.penErase.bind((event) => {
      resetErase();
      if (!erasePress(event)) return;
      const point = pointerRc(event);
      event.preventDefault();
      const started = startErase(point);
      erase = started;
      menuOwed = true;
      crossPoint(marksAt, started, point, cellPixels());
      trackPointer(window, {
        move: steps.penErase.bind((moveEvent) => {
          if (erase === started && moveEvent.buttons & SECONDARY_HELD) {
            crossTo(marksAt, started, pointerRc(moveEvent), cellPixels());
          }
        }, resetErase),
        end: steps.penErase.bind((endEvent) => {
          if (erase !== started) return;
          erase = null;
          if (endEvent.type === "pointercancel") return;
          crossTo(marksAt, started, pointerRc(endEvent), cellPixels());
          finishErase(tool, started);
        }, resetErase)
      });
    }, resetErase), true);
    const dropErase = () => {
      erase = null;
    };
    window.addEventListener("keydown", steps.penErase.bind((event) => {
      if (event.key === "Escape") dropErase();
    }, resetErase), true);
    window.addEventListener("blur", steps.penErase.bind(dropErase, resetErase));
    if (typeof tool.handleToolExit === "function") {
      steps.penErase.wrap(tool, "handleToolExit", (stock, ...args) => {
        dropErase();
        return stock(...args);
      });
    }
    document.addEventListener("contextmenu", steps.penErase.bind((event) => {
      const overGrid = runtime.inForce.eraseClicks && overGridInPenTool(app, event);
      if (overGrid || menuOwed) event.preventDefault();
      menuOwed = false;
    }, resetErase), true);
  }
  function penAtPoint(point) {
    const line = lineAtPoint(lineSegmentsOf(Framework.app.puzzle.cells), point, cellPixels());
    return line === null ? null : lineIdentityOf(line.color) || null;
  }
  function installDragColor(runtime, app, tool) {
    const { steps } = runtime;
    const borrow = (stock, ...args) => runtime.lentPen === null ? stock(...args) : withOwnProperty(tool, "selectedColor", runtime.lentPen, () => stock(...args));
    steps.dragColor.wrap(tool, "drawLineHint", borrow);
    steps.dragColor.wrap(tool, "actSend", borrow);
    steps.dragColor.wrap(tool, "clickCell", (stock, ...args) => {
      lendPen(runtime, null);
      return stock(...args);
    });
    window.addEventListener("pointerdown", steps.dragColor.bind((event) => {
      lendPen(runtime, null);
      if (!runtime.inForce.dragColor || event.button !== PRIMARY_BUTTON || pressIsClaimed() || !overGridInPenTool(app, event)) return;
      lendPen(runtime, penAtPoint(pointerRc(event)));
    }, () => {
      lendPen(runtime, null);
    }), true);
  }

  // src/pen-tool-extras/pen-tool-extras.js
  var VERSION = "1.34.64";
  var PEN_ACTIONS = {
    "ToolPen.tool.actStart": "function",
    "ToolPen.tool.actAdd": "function",
    "ToolPen.tool.actSend": "function",
    "ToolPen.tool.clickCell": "function",
    "ToolPen.tool._actList": "array"
  };
  var GRID_SIZE = { "Framework.app.grid.getCell": "function", "Framework.app.grid.rows": "integer", "Framework.app.grid.cols": "integer" };
  var CELLS = { "Framework.app.puzzle.cells": "array" };
  var APP = { "Framework.getApp": "function" };
  var FEATURES = {
    saved: { label: "saved settings", needs: { "Framework.getData": "function", "Framework.setData": "function", "Framework.removeData": "function" } },
    // The panel's settings button goes with the step, so one already showing is taken out now rather than at the next change to the page.
    settings: settingsFeature({ onSkip: () => syncPenPanel(pageRuntime) }),
    colors: { label: "colors", needs: { ...APP, "Framework.app.tools.colour": "object" } },
    // The install save runs once the app is ready and waits for the color tool to hold a palette; one that is not ready in time turns only this off, and the pen keeps SudokuPad's own colors.
    colorSave: { label: "color save", needs: { ...APP, "Framework.setData": "function" } },
    // With pen pages off the pad cannot turn back from page 2 or 3, so it and the pen go back to page 1.
    pages: {
      label: "pen pages",
      needs: { ...APP, "ToolPen.tool.setSelectedColor": "function", "ToolPen.tool.actSend": "function", "ToolPen.tool._actList": "array", "ToolPen.tool.handleToolEnter": "function", "ToolPen.tool.handleToolExit": "function" },
      onSkip() {
        setPadPage(0);
        putStockPenBack();
        syncPenPanel(pageRuntime);
      }
    },
    arrowLines: {
      label: "arrow lines",
      needs: { ...APP, "Framework.app.svgRenderer.renderPen": "function", "Framework.app.svgRenderer.renderPart": "function", ...PEN_ACTIONS, ...CELLS }
    },
    oldColors: {
      label: "older line colors",
      needs: {
        ...APP,
        "ToolPen.tool": "object",
        "Framework.app.puzzle.on": "function",
        ...Object.fromEntries(["undoStack", "redoStack", "replayStack", "stateStack"].map((name) => [`Framework.app.puzzle.${name}`, "array"])),
        ...CELLS
      }
    },
    lineEnd: { label: "interrupted lines", needs: { ...APP, "ToolPen.tool.lineReset": "function", "ToolPen.tool.handleDragEnd": "function" } },
    dragHint: { label: "line preview", needs: { ...APP, "ToolPen.tool.drawLineHint": "function" } },
    marks: {
      label: "marks",
      needs: {
        ...APP,
        ...PEN_ACTIONS,
        "ToolPen.tool.getInputRc": "function",
        ...GRID_SIZE,
        "Framework.app.svgRenderer.renderPen": "function",
        "Framework.app.svgRenderer.constructor.rcToPathData": "function",
        "Framework.app.svgRenderer.constructor.CellSize": "number",
        "Framework.app.xyToRCExact": "function",
        "Framework.app.constructor.DoubleInputDistance": "number",
        ...CELLS
      }
    },
    // `ToolPen.tool.lineMode` can be null on a fresh page, so the pulldown the sliders sit beside is what is watched (checkPanelRow).
    penPanel: {
      label: "pen panel",
      needs: { ...APP, "ToolPen.tool": "object" },
      onSkip() {
        applyStyle(pageRuntime);
        syncPenPanel(pageRuntime);
      }
    },
    penErase: {
      label: "pen erase",
      needs: { ...APP, ...PEN_ACTIONS, "ToolPen.tool.getInputRc": "function", "Framework.app.xyToRCExact": "function", ...GRID_SIZE, ...CELLS }
    },
    dragColor: {
      label: "line color pickup",
      needs: { ...APP, "ToolPen.tool.drawLineHint": "function", "ToolPen.tool.actSend": "function", "ToolPen.tool.clickCell": "function", "Framework.app.xyToRCExact": "function", ...CELLS }
    },
    lineReplace: {
      label: "line replace",
      needs: { ...APP, ...PEN_ACTIONS, "ToolPen.tool.getEraseMode": "function", "ToolPen.tool.handleDragEnd": "function", "ToolPen.tool.cellHasPen": "function", ...CELLS }
    },
    penTool: {
      label: "automatic pen tool",
      needs: { ...APP, "Framework.getSetting": "function", "Framework.setSetting": "function" }
    }
  };
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  var pageRuntime = createRuntime(scriptGuard, { version: VERSION });
  function runPage() {
    const start = async () => {
      const { steps, savedData, dialogs } = pageRuntime;
      const app = Framework.app;
      Object.assign(pageRuntime.inForce, readSettings(savedData));
      const hasColorTool = !steps.colors.off;
      trackButton(pageRuntime);
      const sudokupadClick = typeof ToolPen !== "undefined" && ToolPen.tool ? ToolPen.tool.clickCell : void 0;
      steps.penErase.run(() => installPenErase(pageRuntime, app, ToolPen.tool, sudokupadClick));
      steps.lineReplace.run(() => installLineReplace(pageRuntime, ToolPen.tool));
      steps.arrowLines.run(() => installArrowLines(pageRuntime, app, ToolPen.tool));
      steps.marks.run(() => installMarks(pageRuntime, app, ToolPen.tool, sudokupadClick));
      steps.pages.run(() => installPenPages(pageRuntime, ToolPen.tool, () => syncPenPanel(pageRuntime)));
      steps.oldColors.run(() => {
        const record = () => recordOldColor(
          /** @type {any} */
          app.puzzle,
          app.tools.pen && ToolPen.tool.stateColor
        );
        record();
        app.puzzle.on("progressloaded", steps.oldColors.bind(record));
      });
      steps.lineEnd.run(() => installLineEnd(pageRuntime, app, ToolPen.tool));
      steps.dragHint.run(() => installHintLayer(pageRuntime, ToolPen.tool));
      steps.dragColor.run(() => installDragColor(pageRuntime, app, ToolPen.tool));
      steps.colors.run(() => installPenPickers(pageRuntime, (pen, value) => savePenColor(pageRuntime, pen, value)));
      steps.penPanel.run(() => installPenPanel(pageRuntime, { onSave: (draft) => saveSettings(pageRuntime, draft), onOpenSettings: () => openSettings(pageRuntime) }));
      watchControls(pageRuntime);
      effectsOf(SETTING_NAMES).forEach((effect) => effect(pageRuntime));
      applyStyle(pageRuntime);
      repaintRemovedStrokes();
      addSettingsEntry(dialogs, steps.settings, { name: "pentoolextras", content: SCRIPT_NAME, open: () => openDialog(pageRuntime) });
      turnPenToolOn(pageRuntime);
      const colorsAtStart = startupPenColors(savedData.getData(COLORS_KEY), hasColorTool);
      if (colorsAtStart.load) return adoptColors(pageRuntime, colorsAtStart.load);
      if (steps.colorSave.off) return;
      if (colorsAtStart.save) return saveColors(pageRuntime, colorsAtStart.save);
      let tool;
      try {
        tool = await waitForColorTool();
      } catch (error) {
        steps.colorSave.skip(error);
        return;
      }
      if (readPenColors(savedData.getData(COLORS_KEY))) return;
      let derived = null;
      try {
        derived = presetColorSet(PAGE_PRESETS[0], tool.palette.pages, readCellColor);
      } catch (error) {
        steps.colors.skip(error);
      }
      if (derived) saveColors(pageRuntime, derived);
    };
    scriptGuard.start(start, { roots: () => ({ ToolPen: typeof ToolPen !== "undefined" ? ToolPen : void 0 }) });
  }
  launch(SCRIPT_ID, () => onSudokuPad(runPage));
  return __toCommonJS(pen_tool_extras_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
