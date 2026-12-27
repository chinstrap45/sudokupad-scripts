// ==UserScript==
// @name         SudokuPad Dark Page
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.7.142
// @author       ChinStrap
// @description  Makes the page around the puzzle black, or any color you pick. The board keeps its colors, unlike in SudokuPad's dark mode.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/dark-page.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/dark-page.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/dark-page.user.js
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

  // src/dark-page/dark-page.js
  var dark_page_exports = {};
  __export(dark_page_exports, {
    BOARD_CLASS: () => BOARD_CLASS,
    BOARD_ID: () => BOARD_ID,
    CHIP_BUTTON_ID: () => CHIP_BUTTON_ID,
    DATA_KEY: () => DATA_KEY,
    DEFAULT_COLOR: () => DEFAULT_COLOR,
    FEATURES: () => FEATURES,
    LOCAL_DATA_KEY: () => LOCAL_DATA_KEY,
    PAGE: () => PAGE,
    PAGE_SWATCHES: () => PAGE_SWATCHES,
    PEN_TOOL_EXTRAS_TRAY_CLASS: () => PEN_TOOL_EXTRAS_TRAY_CLASS,
    READERS: () => READERS,
    RULES_FONT_BAR_ID: () => RULES_FONT_BAR_ID,
    STYLE_ID: () => STYLE_ID,
    TEXT_ANYWHERE_TRAY_CLASS: () => TEXT_ANYWHERE_TRAY_CLASS,
    VERSION: () => VERSION,
    buildCss: () => buildCss,
    copiedSettings: () => copiedSettings,
    earlyColor: () => earlyColor,
    readPageColor: () => readPageColor,
    swatchIndexOf: () => swatchIndexOf
  });

  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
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
  var namedMegapack = null;
  var megapackInfo = () => namedMegapack;
  function launch(id, start, { alone = false } = {}) {
    if (keptStarts !== null) keptStarts.set(id, start);
    else if (inMegapack || alone || typeof document === "undefined") start();
    else startUnlessMegapack(id, start);
  }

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
    wireDialog(dialog, { buttons, off, name, acts: { snapshot, ...copyPaste, feature } }, { doc, win });
    return body;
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
  function saveChangedTable(store, rows, draft, current, forced = /* @__PURE__ */ new Set()) {
    const changed = rows.filter((row) => forced.has(row.name) || changedRows([row], draft, current).length > 0);
    saveTable(store, changed, draft);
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
       * @param {Record<string, unknown>} values
       */
      save: (store, values) => saveTable(store, rows, values),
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

  // src/dark-page/page-color.js
  var DATA_KEY = "DarkPage_color";
  var DEFAULT_COLOR = "#000000";
  var PAGE_SWATCHES = [
    { name: "Black", color: DEFAULT_COLOR },
    { name: "Navy", color: "#14264d" },
    { name: "Green", color: "#0f3a1f" },
    { name: "Plum", color: "#471a52" },
    { name: "Brown", color: "#4a2c14" },
    { name: "Slate", color: "#38424f" }
  ];
  var swatchIndexOf = (color) => PAGE_SWATCHES.findIndex((swatch) => swatch.color === color.toLowerCase());
  var SETTING_ROWS = [{ name: "color", key: DATA_KEY, fallback: DEFAULT_COLOR, read: (data) => savedHex(data) }];
  var table = settingsOf(SETTING_ROWS);
  var readPageColor = (store) => table.read(store).color;
  var LOCAL_DATA_KEY = `svencodes_${DATA_KEY}`;
  var earlyColor = (storage) => savedHex(storage.getItem(LOCAL_DATA_KEY)) ?? null;
  var { readers: READERS, copied: copiedSettings } = table;

  // lib/page-style-watch.js
  var DARK_PAGE_COLOR_VAR = "--dark-page-color";

  // src/dark-page/page-css.js
  var CLASS_PREFIX = "dark-page-";
  var STYLE_ID = `${CLASS_PREFIX}style`;
  var BOARD_ID = "svgrenderer";
  var BOARD_CLASS = `${CLASS_PREFIX}board`;
  var PAGE = `:where(.${BOARD_CLASS}) body:not(#${CLASS_PREFIX}none)`;
  var BUTTON_BG = "#2a2a2a";
  var BUTTON_ACCENT = "#d2a8f0";
  var BUTTON_BORDER = "#4a4a4a";
  var BUTTON_GROUPS = [".controls-app", ".controls-tool", ".controls-aux"];
  var PEN_TOOL_EXTRAS_TRAY_CLASS = "pen-tool-extras-tray";
  var TEXT_ANYWHERE_TRAY_CLASS = "text-anywhere-tray";
  var TRAYS = [PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS].map((tray) => `.${tray}`);
  var TRAY_PANELS = TRAYS.map((tray) => `.controls-input:has(${tray})`);
  var TRAY_BUTTON = "button:not([data-key])";
  var RULES_FONT_BAR_ID = "auto-rules-resizer-font";
  var SCRIPT_BUTTONS = [`#${RULES_FONT_BAR_ID} button`];
  var CHIP_BUTTON_ID = "control-colorbydigit";
  var OFF_CHIPS = `#${CHIP_BUTTON_ID} .icon[data-on="false"] [data-role="chips"]`;
  var OFF_CHIP_INK = "#bbbbbb";
  var TRAY_BG = "#1d1a20";
  var OVERLAY_BG = "rgb(0 0 0 / 0.6)";
  var BUTTON_HOVER_BG = "#37343a";
  var BUTTON_PRESS_BG = "#3b373e";
  var PAGE_LIGHT_TEXT = "#ffffff";
  var PAGE_DARK_TEXT = "#000000";
  function buildCss(pageColor) {
    const rule = (selector, ...declarations) => `${selector} { ${declarations.map((d) => `${d} !important`).join("; ")} }`;
    const pageRule = (selectors, ...declarations) => rule(selectors.map((selector) => `${PAGE} ${selector}`).join(", "), ...declarations);
    const textColor = textColorFor(pageColor, PAGE_LIGHT_TEXT, PAGE_DARK_TEXT);
    const trayButtons = (state) => TRAY_PANELS.map((panel) => `${panel} ${TRAY_BUTTON}${state}`);
    const offTrayButton = ':not([aria-pressed="true"])';
    const offButtons = (state = "") => [
      ...BUTTON_GROUPS.map((group) => `${group} button:not(.selected):not(.selectedperm)${state}`),
      ...trayButtons(`${offTrayButton}${state}`),
      ...SCRIPT_BUTTONS.map((button) => `${button}${state}`)
    ];
    const darkRules = [
      pageRule(offButtons(), `background-color: ${BUTTON_BG}`, `color: ${BUTTON_ACCENT}`, `border-color: ${BUTTON_BORDER}`),
      pageRule(BUTTON_GROUPS.flatMap((group) => [`${group} button.selected`, `${group} button.selectedperm`]), `border-color: ${BUTTON_ACCENT}`),
      // SudokuPad's keypad keeps its own fill under the softer border; the two script panels' white color buttons keep their own border.
      pageRule([".controls-main:not(.tool-pen):not(.tool-textanywhere) .button-row button"], `border-color: ${BUTTON_BORDER}`),
      // SudokuPad's own focus shadow cannot be seen on BUTTON_BG.
      pageRule(BUTTON_GROUPS.map((group) => `${group} button:focus-visible`), `outline: 2px solid ${BUTTON_ACCENT}`, "outline-offset: 2px"),
      pageRule(offButtons(":hover"), `background-color: ${BUTTON_HOVER_BG}`),
      pageRule(offButtons(":active"), `background-color: ${BUTTON_PRESS_BG}`),
      pageRule(["true", "mixed"].flatMap((state) => trayButtons(`[aria-pressed="${state}"]`)), `outline-color: ${BUTTON_ACCENT}`),
      pageRule(TRAY_PANELS.map((panel) => `${panel} button[aria-pressed="true"]`), `background-color: ${TRAY_BG}`),
      pageRule(TRAYS, `background-color: ${TRAY_BG}`),
      pageRule([".dialog-overlay"], `background-color: ${OVERLAY_BG}`),
      pageRule([".controls-input::after"], `border-color: ${BUTTON_BORDER}`),
      // The outline round the run is the one rect with no fill.
      pageRule([`${OFF_CHIPS} rect:not([fill="none"])`], `fill: ${BUTTON_BG}`),
      pageRule([`${OFF_CHIPS} text`], `fill: ${OFF_CHIP_INK}`)
    ];
    return [
      rule(PAGE, `background-color: ${pageColor}`, `${DARK_PAGE_COLOR_VAR}: ${pageColor}`),
      pageRule([`#${BOARD_ID}`], "background-color: var(--body-bg)"),
      pageRule([".controls-footer", ".controls-footer a"], `color: ${textColor}`),
      pageRule([".controls-input::after"], `color: ${textColor}`),
      // The buttons go dark on the shared light-text test, not on Dark Page's own text pair.
      ...textColorFor(pageColor) === LIGHT_TEXT ? darkRules : []
    ].join("\n");
  }

  // src/dark-page/dialog.js
  var DIALOG_ID = `${CLASS_PREFIX}dialog`;
  var DIALOG_STYLE_ID = `${DIALOG_ID}-style`;
  var INPUT_ID = `${CLASS_PREFIX}input`;
  var SWATCH_CLASS = `${CLASS_PREFIX}swatch`;
  var CUSTOM_CLASS = `${CLASS_PREFIX}custom`;
  var DIALOG_CSS = [
    `#${DIALOG_ID} .${CLASS_PREFIX}color-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 6px 0; position: relative; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}color-label { display: block; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}custom-wrap { position: relative; display: inline-block; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}custom-wrap:focus-within { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px; border-radius: 8px; }`,
    `#${DIALOG_ID} .${SWATCH_CLASS} { width: 36px; height: 36px; padding: 0; border: 2px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; cursor: pointer; }`,
    `#${DIALOG_ID} .${CUSTOM_CLASS} { display: block; box-sizing: border-box; height: 36px; padding: 0 10px; line-height: 32px; border: 2px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; background: #fff; color: #222; font-size: 14px; }`,
    `#${DIALOG_ID} .${SWATCH_CLASS}[aria-pressed="true"], #${DIALOG_ID} .${CUSTOM_CLASS}[data-marked="true"] { border-color: ${SUDOKUPAD_PURPLE}; box-shadow: 0 0 0 2px #fff, 0 0 0 4px ${SUDOKUPAD_PURPLE}; }`,
    `#${DIALOG_ID} #${INPUT_ID} { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; opacity: 0; cursor: pointer; }`
  ].join("\n");
  function createColorDialog({ guard, script, dialogs, entry, feature, store, page }) {
    const snapshotSave = () => snapshotStore(store, tableKeys(SETTING_ROWS));
    return function openDialog() {
      let picked = page.color();
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX,
        name: script.name,
        detailsPage: "dark-page.html",
        version: script.version,
        off: guard.off,
        bodyId: DIALOG_ID,
        styleId: DIALOG_STYLE_ID,
        css: DIALOG_CSS,
        changed: () => picked !== page.color(),
        // However the dialog closes, the page goes back to the saved color; a Save has already made the pick the saved one.
        onClosed: () => page.show(page.color()),
        snapshot: snapshotSave,
        feature: entry,
        save: () => page.save(picked),
        copyPaste: {
          copied: () => feature.runInDialog(() => copiedSettings(store)),
          readers: READERS,
          // The draft takes the paste only once it is saved, so a paste that failed leaves the dialog showing what it showed.
          apply: (values) => {
            if (!(DATA_KEY in values)) return;
            page.save(values[DATA_KEY]);
            show(page.color());
          }
        },
        restore: () => show(DEFAULT_COLOR)
      });
      if (!body) return;
      const swatches = PAGE_SWATCHES.map((swatch) => `<button type="button" class="${SWATCH_CLASS}" data-color="${swatch.color}" title="${swatch.name}" aria-label="${swatch.name}" style="background-color: ${swatch.color}"></button>`).join("");
      body.innerHTML = `<label class="${CLASS_PREFIX}color-label" for="${INPUT_ID}">Page color</label><div class="${CLASS_PREFIX}color-row">${swatches}<span class="${CLASS_PREFIX}custom-wrap"><span class="${CUSTOM_CLASS}">Custom\u2026</span><input type="color" id="${INPUT_ID}" value="${picked}"></span></div>`;
      const input = (
        /** @type {HTMLInputElement} */
        document.getElementById(INPUT_ID)
      );
      const buttons = (
        /** @type {HTMLButtonElement[]} */
        [...body.querySelectorAll(`.${SWATCH_CLASS}`)]
      );
      const custom = (
        /** @type {HTMLElement} */
        body.querySelector(`.${CUSTOM_CLASS}`)
      );
      const preview = () => {
        const marked = swatchIndexOf(picked);
        buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === marked)));
        custom.dataset.marked = String(marked < 0);
        page.show(picked);
      };
      const show = (color) => {
        picked = color;
        input.value = color;
        preview();
      };
      preview();
      body.addEventListener("click", entry.bind((event) => {
        const swatch = (
          /** @type {HTMLElement} */
          event.target.closest(`.${SWATCH_CLASS}`)
        );
        if (swatch) show(
          /** @type {HTMLElement} */
          swatch.dataset.color
        );
      }));
      input.addEventListener("input", entry.bind(() => {
        picked = input.value.toLowerCase();
        preview();
      }));
    };
  }

  // src/dark-page/page.js
  function runPage(guard, script) {
    const { savedPageColor, settings: settingsEntry } = guard.features;
    let pageColor = DEFAULT_COLOR;
    try {
      pageColor = earlyColor(window.localStorage) || DEFAULT_COLOR;
    } catch (e) {
    }
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = buildCss(pageColor);
    const attach = () => (document.head || document.documentElement).appendChild(style);
    if (document.documentElement) attach();
    else {
      new window.MutationObserver((records, observer) => {
        if (!document.documentElement) return;
        observer.disconnect();
        attach();
      }).observe(document, { childList: true });
    }
    const markPageIfBoard = () => {
      if (!document.getElementById(BOARD_ID)) return false;
      document.documentElement.classList.add(BOARD_CLASS);
      return true;
    };
    if (!markPageIfBoard() && document.readyState === "loading") {
      const boardWatch = new window.MutationObserver(() => {
        if (markPageIfBoard()) boardWatch.disconnect();
      });
      boardWatch.observe(document, { childList: true, subtree: true });
      document.addEventListener("DOMContentLoaded", () => boardWatch.disconnect());
    }
    const savedColorStore = guard.storeFor(savedPageColor);
    function saveColor(color) {
      saveTable(savedColorStore, SETTING_ROWS, { color });
      pageColor = color;
      style.textContent = buildCss(pageColor);
    }
    const dialogs = guard.dialogsFor(settingsEntry);
    const openDialog = createColorDialog({
      guard,
      script,
      dialogs,
      entry: settingsEntry,
      feature: savedPageColor,
      store: savedColorStore,
      page: { color: () => pageColor, show: (color) => {
        style.textContent = buildCss(color);
      }, save: saveColor }
    });
    function start() {
      guard.probe({ roots: { Framework } });
      const saved = savedPageColor.run(() => readPageColor(Framework), () => pageColor);
      if (saved !== pageColor) {
        pageColor = saved;
        style.textContent = buildCss(pageColor);
      }
      const addEntry = () => addSettingsEntry(dialogs, settingsEntry, { name: "darkpage", content: script.name, open: openDialog });
      if (typeof Framework.getApp !== "function") return addEntry();
      return Framework.getApp().then(addEntry);
    }
    onDocumentReady(() => onSudokuPad(guard.catchStartup(start)));
  }

  // src/dark-page/dark-page.js
  var VERSION = "0.7.142";
  var SCRIPT_ID = "dark-page";
  var SCRIPT_NAME = "Dark Page";
  var FEATURES = {
    savedPageColor: { label: "saved color", needs: { "Framework.getData": "function" } },
    settings: settingsFeature({ saves: true })
  };
  var scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES });
  launch(SCRIPT_ID, () => inBrowser(() => runPage(scriptGuard, { name: SCRIPT_NAME, version: VERSION })));
  return __toCommonJS(dark_page_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
