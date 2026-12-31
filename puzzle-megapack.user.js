// ==UserScript==
// @name         ChinStrap's Puzzle Megapack
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.1.91
// @author       ChinStrap
// @description  Every ChinStrap script for SudokuPad, Logic Masters and Penpa+ in one install.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @match        https://logic-masters.de/Raetselportal/*
// @match        https://swaroopg92.github.io/penpa-edit/*
// @match        https://zwegner.github.io/penpa-edit/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/puzzle-megapack.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/puzzle-megapack.user.js
// ==/UserScript==

(function () {
'use strict'
var __exports = (() => {
  // lib/basics.js
  var isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var rem = (value) => Math.round(value * 100) / 100;
  var typedIntoField = (event) => Boolean(event.target && event.target.closest && event.target.closest("input, textarea, select, [contenteditable]"));
  var hasChord = (event) => Boolean(event.ctrlKey || event.altKey || event.metaKey);
  var escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  var RULES_RESIZER_CLASS_PREFIX = "rules-resizer-";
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
  function announceParts({ note, running }, { doc = document, storage = pageStorage() } = {}) {
    writePartsNote(storage, note);
    withRoot(doc, (root) => root.setAttribute(PARTS_ATTRIBUTE, running.join(" ")));
  }
  function addToPartsNote(ids, { storage = pageStorage() } = {}) {
    const note = readPartsNote(storage);
    writePartsNote(storage, [...note, ...ids.filter((id) => !note.includes(id))]);
  }
  var copiesRunning = (doc = document) => hasRoot(doc) ? idsOn(doc.documentElement, RUNNING_ATTRIBUTE) : [];
  var copiesIdle = (doc = document) => hasRoot(doc) ? idsOn(doc.documentElement, IDLE_ATTRIBUTE) : [];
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
  function holdStarts() {
    keptStarts = /* @__PURE__ */ new Map();
    inMegapack = true;
  }
  var insideMegapack = () => inMegapack;
  var namedMegapack = null;
  function setMegapack(info) {
    namedMegapack = info;
  }
  var megapackInfo = () => namedMegapack;
  function launch(id, start, { alone = false } = {}) {
    if (keptStarts !== null) keptStarts.set(id, start);
    else if (inMegapack || alone || typeof document === "undefined") start();
    else startUnlessMegapack(id, start);
  }
  function releaseStarts() {
    const starts = keptStarts ?? /* @__PURE__ */ new Map();
    keptStarts = null;
    return starts;
  }

  // src/puzzle-megapack/hold.js
  holdStarts();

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
  function readErrorLog(store2) {
    const saved = store2.getItem(ERROR_LOG_KEY);
    if (saved === null) return [];
    const log = JSON.parse(saved);
    if (!Array.isArray(log)) throw new Error("the saved error log is not a list");
    return log;
  }
  function clearErrorLog(store2) {
    store2.removeItem(ERROR_LOG_KEY);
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
    function probe({ roots, store: store2 = Framework, doc = document }) {
      sudokupad = sudokupadVersion(doc);
      const probed = Object.fromEntries(Object.entries(features).filter(([, { late }]) => !late));
      lackingInternals(probed, roots).forEach((names, missing) => reportMissing(missing, names));
      page = { store: store2, doc, sudokupad };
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
  function snapshotStore(store2, keys, holdMirror = () => () => {
  }) {
    const before = keys.map((key) => [key, store2.getData(key)]);
    const putMirrorBack = holdMirror();
    return () => {
      const failures = [];
      before.forEach(([key, value]) => {
        try {
          if (value == null) store2.removeData(key);
          else store2.setData(key, value);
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
    function place2() {
      const element2 = document.querySelector(button);
      if (!menu || !element2) return;
      const rect = element2.getBoundingClientRect();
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
      place2();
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
        else if (!held) place2();
      }));
      PRESS_END_EVENTS.forEach((type) => window.addEventListener(type, feature.bind(() => {
        if (!held) return;
        held = false;
        place2();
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
  function inkReader(element2, weight) {
    const style = window.getComputedStyle(element2);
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
  var readRow = (row, store2) => (row.envelope ? row.envelope.load(store2, row).value : row.read(store2.getData(row.key))) ?? row.fallback;
  var readByField = (rows, store2, by) => Object.fromEntries(rows.map((row) => [row[by], readRow(row, store2)]));
  var readTable = (rows, store2) => readByField(rows, store2, "name");
  var copiedTable = (rows, store2) => readByField(rows, store2, "key");
  var pasteReaders = (rows) => Object.fromEntries(rows.map(({ key, read }) => [key, read]));
  var changedRows = (rows, draft, now) => rows.filter((row) => !sameValue(draft[row.name], now[row.name]));
  var withPasted = (rows, draft, values) => ({ ...draft, ...Object.fromEntries(rows.filter((row) => row.key in values).map((row) => [row.name, values[row.key]])) });
  function saveRow(store2, row, value) {
    if (sameValue(value, row.fallback)) store2.removeData(row.key);
    else if (row.envelope) row.envelope.save(store2, row.key, value);
    else store2.setData(row.key, value);
  }
  var saveTable = (store2, rows, values) => rows.forEach((row) => saveRow(store2, row, values[row.name]));
  var pastedNames = (rows, values) => new Set(rows.filter((row) => row.key in values).map((row) => row.name));
  function saveChangedTable(store2, rows, draft, current, forced = /* @__PURE__ */ new Set()) {
    const changed = rows.filter((row) => forced.has(row.name) || changedRows([row], draft, current).length > 0);
    const toSave = (row) => {
      const [value, held] = [draft[row.name], current[row.name]];
      if (forced.has(row.name) || !isPlainObject(value) || !isPlainObject(held)) return value;
      return { ...readRow(row, store2), ...Object.fromEntries(Object.entries(value).filter(([entry, now]) => now !== held[entry])) };
    };
    for (const row of changed) saveRow(store2, row, toSave(row));
    return changed;
  }
  function settingsOf(rows, pasteRows = rows) {
    return {
      rows,
      defaults: tableDefaults(rows),
      /** @param {Store} store */
      read: (store2) => readTable(rows, store2),
      /**
       * @param {Store} store
       * @param {Record<string, unknown>} draft
       * @param {Record<string, unknown>} current
       * @param {Set<string>} [forced]
       */
      saveChanged: (store2, draft, current, forced) => saveChangedTable(store2, rows, draft, current, forced),
      readers: pasteReaders(pasteRows),
      /** @param {Store} store */
      copied: (store2) => JSON.stringify(copiedTable(rows, store2)),
      /**
       * @param {Record<string, unknown>} current
       * @param {Record<string, unknown>} values
       */
      pasted: (current, values) => withPasted(rows, current, values)
    };
  }

  // lib/settings-draft.js
  function settingsDraft({ table: table4, store: store2, current, apply, show, runInDialog, canRestore = () => true }) {
    const { rows } = table4;
    const draft = { ...current() };
    const restored = /* @__PURE__ */ new Set();
    function paste(values) {
      const next = table4.pasted(current(), values);
      table4.saveChanged(store2, next, current(), pastedNames(rows, values));
      apply(next);
      rows.filter((row) => row.key in values).forEach((row) => {
        draft[row.name] = next[row.name];
        show(row.name);
      });
    }
    return {
      draft,
      changed: () => changedRows(rows, draft, current()).length > 0 || restored.size > 0,
      snapshot: () => snapshotStore(store2, tableKeys(rows), () => {
        const was = current();
        return () => apply(was);
      }),
      save: () => {
        table4.saveChanged(store2, draft, current(), restored);
        apply({ ...draft });
      },
      restore: () => rows.filter((row) => canRestore(row.name)).forEach((row) => {
        draft[row.name] = table4.defaults[row.name];
        restored.add(row.name);
        show(row.name);
      }),
      paste,
      copyPaste: { copied: () => runInDialog(() => table4.copied(store2)), readers: table4.readers, apply: paste }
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

  // lib/grid-labels-marks.js
  var GRID_LABELS_GROUP_ID = "adjustable-grid-labels";
  var GRID_LABELS_NUMBERS_ID = `${GRID_LABELS_GROUP_ID}-numbers`;
  var GRID_LABELS_FRAME_ID = `${GRID_LABELS_GROUP_ID}-frame`;
  var GRID_LABELS_CLASS_PREFIX = `${GRID_LABELS_GROUP_ID}-`;
  var GRID_LABELS_BAND_CLASS = `${GRID_LABELS_CLASS_PREFIX}band`;
  var GRID_LABELS_NAME_CLASS = `${GRID_LABELS_CLASS_PREFIX}name`;
  var GRID_LABELS_SELECTION_CLASSES = [GRID_LABELS_BAND_CLASS, GRID_LABELS_NAME_CLASS];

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
  var BOARD_SELECTOR2 = "#svgrenderer";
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
  var UI_TWEAKS_STYLE_ID = "ui-tweaks-style";
  var UI_TWEAKS_HALO_STYLE_ID = "ui-tweaks-halo-style";
  var UI_TWEAKS_STYLE_IDS = [UI_TWEAKS_STYLE_ID, UI_TWEAKS_HALO_STYLE_ID];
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
  function drawnToBeSeen(element2, topmost) {
    for (let at = (
      /** @type {Element | null} */
      element2
    ); at; at = at === topmost ? null : at.parentElement) {
      if (written(at, "display") === "none" || written(at, "visibility") === "hidden" || isZero(at, "opacity")) return false;
    }
    if (!PAINTED_TAGS.includes(element2.tagName)) return true;
    return shows(element2, "fill") || shownStroke(element2) !== 0;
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
    const boxOf2 = (element2, half = 0) => {
      const bare = element2.getBBox();
      const [x, y, width, height] = [bare.x - half, bare.y - half, bare.width + 2 * half, bare.height + 2 * half];
      const own = element2.getScreenCTM();
      if (!own) return [];
      const matrix = toBoard.multiply(own);
      const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([cx, cy]) => new window.DOMPoint(cx, cy).matrixTransform(matrix));
      const xs = corners.map((c) => c.x);
      const ys = corners.map((c) => c.y);
      return [{ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }];
    };
    const inGrid = (box) => box.x + box.width / 2 >= 0 && box.x + box.width / 2 <= cols * cellSize && box.y + box.height / 2 >= 0 && box.y + box.height / 2 <= rows * cellSize;
    const gapOf = (box) => Math.min(box.x, box.y, cols * cellSize - box.x - box.width, rows * cellSize - box.y - box.height);
    const strokedBox = (shape) => boxOf2(shape, STROKED_TAGS.includes(shape.tagName) ? shownStroke(shape) / 2 : 0);
    const shapesOf = (layer2) => {
      const [whole] = boxOf2(layer2);
      if (!whole) return [];
      const gap = gapOf(whole);
      const isGrid = layer2.id === GRID_LAYER_ID;
      if (gap >= 0 && isGrid) return [whole];
      const stroked = strokedIn(layer2);
      const elements = gap < 0 ? allIn(layer2) : stroked.filter((element2) => writtenHalf(element2) > gap).flatMap((element2) => [element2, ...allIn(element2)]);
      const members = membersOf(elements, ", defs, clipPath, mask, pattern, symbol, marker");
      const widest = widestHalf(stroked);
      const boxes = (gap < 0 && members.length === 0 ? [layer2] : members).flatMap((member) => {
        const bare = boxOf2(member);
        if (bare.every((box) => gapOf(box) >= widest)) return bare;
        if (!drawnToBeSeen(member, layer2)) return [];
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
  var writtenHalf = (element2) => (Number.parseFloat(element2.getAttribute("stroke-width") ?? "") || 0) / 2;
  var widestHalf = (elements) => elements.reduce((widest, element2) => Math.max(widest, writtenHalf(element2)), 0);
  function halfOuterBorder(svg) {
    const layer2 = svg.querySelector(`#${GRID_LAYER_ID}`);
    return layer2 ? widestHalf(strokedIn(layer2)) : 0;
  }
  var OWN_IDS = [GROUP_ID, NUMBERS_ID, FRAME_ID];
  var SCREENSHOT_CSS = `${OWN_IDS.map((id) => `svg:not(${BOARD_SELECTOR2}) #${id}`).join(", ")} { display: none; }`;
  function screenshotRule() {
    const style = document.createElementNS(SVG_NS, "style");
    style.textContent = SCREENSHOT_CSS;
    return style;
  }
  var isHidden = (element2) => window.getComputedStyle(element2).display === "none";
  function measuredWithoutHiddenLabels(svg, measure) {
    const hidden = (ids) => ids.flatMap((id) => [...svg.querySelectorAll(`#${id}`)]).filter(isHidden);
    const own = hidden(OWN_IDS);
    if (own.length === 0) return measure();
    const unmeasured = [...own, ...hidden([SUDOKUPAD_LABELS_ID])].flatMap((element2) => [element2, ...allIn(element2)]);
    unmeasured.forEach((element2) => Object.assign(element2, { getBBox: void 0 }));
    try {
      return measure();
    } finally {
      unmeasured.forEach((element2) => Reflect.deleteProperty(element2, "getBBox"));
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
  function sliderRowMarkup(sliderRow2, shown, { id, label, range, value }) {
    return shown ? `<div class="${sliderRow2}" title="${label}"><input type="range" id="${id}" aria-label="${label}" tabindex="-1" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}"></div>` : `<div class="${sliderRow2}" data-empty></div>`;
  }
  function sliderCss({ sliderRow: sliderRow2, wedgeSlider, fadeSlider }) {
    return [
      `.${sliderRow2} { display: flex; align-items: center; gap: 0.4rem; height: ${SLIDER_ROW_HEIGHT_REM}rem; }`,
      `.${sliderRow2} input { flex: 1; min-width: 0; margin: 0; height: ${SLIDER_ROW_HEIGHT_REM}rem; background: transparent; outline: none; -webkit-appearance: none; appearance: none; }`,
      `.${sliderRow2} input::-webkit-slider-runnable-track { ${TRACK_SHAPE} }`,
      `.${sliderRow2} input::-moz-range-track { ${TRACK_SHAPE} }`,
      `#${wedgeSlider}::-webkit-slider-runnable-track { background: ${WEDGE_PICTURE}; }`,
      `#${wedgeSlider}::-moz-range-track { background: ${WEDGE_PICTURE}; }`,
      ...fadeSlider ? [`#${fadeSlider}::-webkit-slider-runnable-track { background: ${FADE_PICTURE}; }`, `#${fadeSlider}::-moz-range-track { background: ${FADE_PICTURE}; }`] : [],
      `.${sliderRow2} input::-webkit-slider-thumb { -webkit-appearance: none; margin-top: ${rem((SLIDER_TRACK_REM - SLIDER_THUMB_REM) / 2)}rem; ${THUMB_SHAPE} }`,
      `.${sliderRow2} input::-moz-range-thumb { ${THUMB_SHAPE} }`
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
  var isKeptSlot = (key) => KEPT_SLOT.test(key);
  function keptSlot(store2, key, raw) {
    const same = JSON.stringify(raw);
    for (let n = 1; ; n++) {
      const slot = slotName(key, n);
      const held = store2.getData(slot);
      if (held === null || JSON.stringify(held) === same) return { slot, copied: held === null };
    }
  }
  function readSaved(raw, read) {
    if (isEnvelope(raw) && raw.v > STORE_VERSION) throw new Error(`it was saved by a later version (version ${raw.v})`);
    const value = read(isEnvelope(raw) ? raw.data : raw);
    if (value === void 0) throw new Error("its reader refused it");
    return value;
  }
  function loadEnveloped(store2, { key, read }) {
    const raw = store2.getData(key);
    if (raw === null) return { value: void 0 };
    try {
      return { value: readSaved(raw, read) };
    } catch (error) {
      const unreadable = error.message || String(error) || "its reader threw";
      const { slot, copied } = keptSlot(store2, key, raw);
      if (copied) {
        if (store2.keep) store2.keep(slot, raw);
        else store2.setData(slot, raw);
        if (store2.getData(slot) === null) return { value: void 0, unreadable };
        console.warn(`${key}: the saved value could not be read (${unreadable}); it is kept under ${slot}`);
      }
      return { value: void 0, unreadable, slot };
    }
  }
  var puzzleKey = (puzzleId, href) => String(puzzleId || href);
  var currentPuzzleKey = () => puzzleKey(Framework.app.puzzle.puzzleId, window.location.href);
  function saveEnveloped(store2, key, data) {
    const envelope = { v: STORE_VERSION, data };
    if (JSON.stringify(store2.getData(key)) === JSON.stringify(envelope)) return;
    store2.setData(key, envelope);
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
  var landed = (store2, key, value) => {
    const saved = store2.getData(key);
    return saved !== null && JSON.stringify(readSaved(saved, (data) => data)) === JSON.stringify(value);
  };
  var dataKeyOf = (kind, puzzle) => kind.prefix + puzzle;
  var readKeptIndex = (store2, kind) => loadEnveloped(store2, { key: kind.indexKey, read: readIndex }).value ?? [];
  var forgetData = (store2, kind, puzzle) => kind.forget ? kind.forget(store2, puzzle) : store2.removeData(dataKeyOf(kind, puzzle));
  function moveIndexed(store2, kind, index, key) {
    const touched = touchIndex(index, key);
    if (JSON.stringify(touched.index) !== JSON.stringify(index)) store2.setData(kind.indexKey, touched.index);
    if (!landed(store2, kind.indexKey, touched.index)) return;
    for (const dropped of touched.dropped) forgetData(store2, kind, dropped);
  }
  function writeAt(store2, kind, index, key, dataKey, value, write) {
    write(dataKey, value);
    if (!landed(store2, dataKey, value)) return;
    moveIndexed(store2, kind, index, key);
  }
  var loadIndexed = (store2, kind, puzzle) => loadEnveloped(store2, { key: dataKeyOf(kind, puzzle), read: kind.read }).value;
  var saveIndexed = (store2, kind, puzzle, value) => writeAt(store2, kind, readKeptIndex(store2, kind), puzzle, dataKeyOf(kind, puzzle), value, (key, data) => saveEnveloped(store2, key, data));
  function forgetIndexed(store2, kind, puzzle) {
    if (store2.getData(dataKeyOf(kind, puzzle)) !== null) forgetData(store2, kind, puzzle);
    const index = readKeptIndex(store2, kind);
    const rest = index.filter((key) => key !== puzzle);
    if (rest.length === index.length) return;
    if (rest.length > 0) store2.setData(kind.indexKey, rest);
    else store2.removeData(kind.indexKey);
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
  var loadPick = (store2, puzzle) => loadIndexed(store2, PICK_KIND, puzzle);
  var savePick = (store2, puzzle, pick) => saveIndexed(store2, PICK_KIND, puzzle, pick);
  var forgetPick = (store2, puzzle) => forgetIndexed(store2, PICK_KIND, puzzle);
  var loadLabelledRange = (store2, puzzle) => loadIndexed(store2, LABELLED_KIND, puzzle);
  var saveLabelledRange = (store2, puzzle, range) => saveIndexed(store2, LABELLED_KIND, puzzle, range);
  var forgetLabelledRange = (store2, puzzle) => forgetIndexed(store2, LABELLED_KIND, puzzle);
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
  function moveSides(store2) {
    if (!OLD_SIDE_KEYS.some((key) => store2.getData(key) != null)) return false;
    if (store2.getData(SIDES_KEY) != null) return true;
    const row = SETTING_ROWS.find((one) => one.key === SIDES_KEY);
    const on = Object.fromEntries(SIDES.map((side) => [side, loadEnveloped(store2, { key: KEY_PREFIX + side, read: savedBoolean }).value ?? true]));
    const chosen = sidesFromOld((side) => on[side]);
    saveRow(store2, row, chosen);
    return chosen === row.fallback || loadEnveloped(store2, row).value === chosen;
  }
  var dropOldSides = (store2) => OLD_SIDE_KEYS.forEach((key) => store2.removeData(key));
  var LOOK_KEY = `${KEY_PREFIX}quietDefaults`;
  var EARLIER_LOOK = { sides: 4, size: 100, color: "", bold: true, band: "#e4e1d8" };
  var EARLIER_KEYS = [...tableKeys(SETTING_ROWS).flatMap((key) => [key, `${key}_unreadable`]), ...OLD_SIDE_KEYS, PICK_INDEX_KEY, RANGE_INDEX_KEY];
  function neverChosen(store2, row) {
    const { value, unreadable, slot } = loadEnveloped(store2, row);
    return value === void 0 && (unreadable === void 0 || slot !== void 0);
  }
  function upgradeSaved(store2) {
    const holds = (key) => store2.getData(key) != null;
    const earlier = !holds(LOOK_KEY) && EARLIER_KEYS.some(holds);
    const hadOldSides = OLD_SIDE_KEYS.some(holds);
    const sidesSaved = moveSides(store2);
    if (earlier) {
      const rows = SETTING_ROWS.filter((row) => row.name in EARLIER_LOOK && !(hadOldSides && row.name === "sides"));
      rows.filter((row) => neverChosen(store2, row)).forEach((row) => saveRow(store2, row, EARLIER_LOOK[row.name]));
      if (!rows.every((row) => loadEnveloped(store2, row).value !== void 0)) return;
    }
    saveEnveloped(store2, LOOK_KEY, true);
    if (sidesSaved && loadEnveloped(store2, { key: LOOK_KEY, read: Boolean }).value === true) dropOldSides(store2);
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
      ...darkPageOn ? [`#${FRAME_ID} { fill: var(--body-bg); pointer-events: none; }`, `html body ${BOARD_SELECTOR2}.${FRAMED_CLASS}:not(#${GROUP_ID}) { background-color: ${PAGE_COLOR} !important; outline: 2px solid ${PAGE_COLOR}; }`] : [],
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
  var colorRow = (id, name, label, hint2 = "") => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">${label}</label><input type="color" id="${id}" data-setting="${name}"><output data-readout="${name}"></output><button type="button" data-act="default-${name}">Default color</button></div>${hint2 && `<small>${hint2}</small>`}`;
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
  var checkbox = (name, text, hint2 = "") => `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-setting="${name}"><span>${text}${hint2 && `<small>${hint2}</small>`}</span></label>`;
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
  function createDialog({ guard, version, settingsEntry, saved, store: store2, current, apply, preview, restoreSaved }) {
    const dialogs = guard.dialogsFor(settingsEntry);
    function open() {
      const { draft, changed, snapshot, save, restore, paste, copyPaste } = settingsDraft({ table: settingsTable, store: store2, current, apply, show: (name) => drawDraft[name]?.(), runInDialog: (read) => saved.runInDialog(read) });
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
    `html.${PICK_CLASS} ${BOARD_SELECTOR2}, html.${PICK_CLASS} ${BOARD_SELECTOR2} * { cursor: crosshair !important; }`,
    `#${PICK_LINE_ID} { ${NOTICE_BAR_CSS} background: #fff3bf; color: ${INK}; position: fixed; top: 8px; left: 50%; transform: translateX(-50%); width: max-content; max-width: 100vw; box-sizing: border-box; z-index: 10000; pointer-events: none; padding: 6px 14px; }`,
    // The group's id outranks the bands' fill, a rule on every rect in it.
    `#${GROUP_ID} .${SHADE_CLASS} { fill: ${SUDOKUPAD_PURPLE}; fill-opacity: .3; stroke: ${SUDOKUPAD_PURPLE}; stroke-width: 3px; pointer-events: none; }`
  ].join("\n");
  function createPickMode({ feature, store: store2, cellUnder: cellUnder2, redraw: redraw2 }) {
    const PICKS = {
      pick: { renumbers: true, asks: [`Click the cell that is row 1, column 1. ${CANCEL_NOTE}`], save: ([cell]) => savePick(store2, currentPuzzleKey(), cell) },
      "pick-range": {
        asks: [`Click the first labelled cell. ${CANCEL_NOTE}`, `Click the last labelled cell. ${CANCEL_NOTE}`],
        save: ([one, other]) => saveLabelledRange(store2, currentPuzzleKey(), rangeOfCells(one, other))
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
        redraw2();
      };
      const onMove = feature.bind((event) => {
        const cell = cellUnder2(event);
        if (!picking || cell?.row === picking.hover?.row && cell?.col === picking.hover?.col) return;
        picking.hover = cell;
        if (picking.renumbers) redraw2();
        else paint();
      }, () => finish());
      const onPickPress = feature.bind((event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        let over = true;
        try {
          const cell = event.button === PRIMARY_BUTTON ? cellUnder2(event) : null;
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
  function createSelection({ feature, app, settings, bands, drawnLabels, isDark, cellUnder: cellUnder2 }) {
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
      const cell = cellUnder2(event);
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
    const onBoardPress2 = feature.bind(onPress, () => stop());
    const onToolEnter = feature.bind(onToolChange, () => stop());
    const onLoaded = feature.bind(onPuzzleLoaded, () => stop());
    function start() {
      if (!following) {
        app().puzzle.on("act", onSelectionAct);
        app().puzzle.on("progressloaded", onLoaded);
        app().on("tool-handleToolEnter", onToolEnter);
        window.addEventListener("pointerdown", onBoardPress2, PRESS_OPTIONS);
        following = true;
      }
      paint();
    }
    function stop() {
      if (following) {
        app().puzzle.off("act", onSelectionAct);
        app().puzzle.off("progressloaded", onLoaded);
        app().off("tool-handleToolEnter", onToolEnter);
        window.removeEventListener("pointerdown", onBoardPress2, PRESS_OPTIONS);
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
      document.querySelector(BOARD_SELECTOR2)?.classList.remove(FRAMED_CLASS);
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
      const counted2 = pickMode.countFrom() ?? r1c1;
      const labelling = { letters: settings.letters, range: labelledRangeIn(pick.run(() => loadLabelledRange(pickStore, currentPuzzleKey())), { rows, cols }) };
      drawnLabels = sideLabels({ rows, cols }, counted2, labelling);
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
      defs.forEach((element2) => element2.append(...runs.map(({ filter }) => filter)));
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
      const layer2 = document.getElementById(app.puzzle.currentPuzzle?.metadata?.bgimagetarget || "background");
      if (layer2) pictures.observe(layer2, { childList: true });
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
        buttonMenu2.redraw();
      });
    }
    const refitBoard = () => window.dispatchEvent(new window.Event("resize"));
    function cellUnder2(event) {
      const svg = Framework.app.svgRenderer.getElem();
      const toBoard = svg.getScreenCTM()?.inverse();
      if (!toBoard) return null;
      const at = new window.DOMPoint(event.clientX, event.clientY).matrixTransform(toBoard);
      return cellAtPoint(at, app.puzzle, Framework.app.svgRenderer.constructor.CellSize);
    }
    const savedStore = guard.storeFor(saved);
    const pickStore = guard.storeFor(pick);
    const selection = createSelection({ feature: highlight, app: () => app, settings: () => settings, bands: () => labelBands, drawnLabels: () => drawnLabels, isDark, cellUnder: cellUnder2 });
    const pickMode = createPickMode({ feature: pick, store: pickStore, cellUnder: cellUnder2, redraw: () => labels.run(draw) });
    const { open: openDialog3, dialogs } = createDialog({ guard, version: scriptVersion, settingsEntry, saved, store: savedStore, current: () => savedSettings, apply: applySettings, preview: previewSettings, restoreSaved });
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
    const PRESSED_CLASS2 = `${CLASS_PREFIX}pressed`;
    const BUTTON_STYLE_ID2 = `${CLASS_PREFIX}button-style`;
    const BOTTOM_ROW_STYLE_ID2 = `${CLASS_PREFIX}row`;
    const BUTTON_CSS2 = [
      `${BUTTON}.${PRESSED_CLASS2} { ${PRESS_LAYER} !important; }`,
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
    const buttonOffNote2 = () => guard.offNote([labels]);
    const showButtonState = () => {
      const element2 = (
        /** @type {HTMLElement | null} */
        document.querySelector(BUTTON)
      );
      if (!element2) return;
      const offNote = buttonOffNote2();
      showButtonSwitch(element2, offNote === null && Boolean(settings.show));
      if (offNote === null) element2.setAttribute("aria-pressed", String(settings.show));
      else element2.removeAttribute("aria-pressed");
      nameToolButton(element2, buttonLabel(settings.show), offNote);
      element2.style.setProperty(ICON_INK_VAR, darkPage() ? ICON_INK_ON_DARK : ICON_INK);
    };
    const menuNumbering = () => labels.run(() => {
      if (!app.puzzle.currentPuzzle) return;
      const picked = pick.run(() => loadPick(pickStore, currentPuzzleKey()));
      const range = pick.run(() => loadLabelledRange(pickStore, currentPuzzleKey()));
      return numberingOf(app.puzzle, app.puzzle.getMinMaxRC(), { picked, range, letters: savedSettings.letters });
    });
    const menuMarkup = () => renderMenu(savedSettings, { numbering: menuNumbering(), pickOff: pick.off || labels.off, more: !settingsEntry.off });
    function drawMenu2(menu) {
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
      buttonMenu2.redraw();
      if (focused) document.querySelector(`${MENU} [data-act="${row}"]`)?.focus();
    }
    function menuAct(item) {
      const { act, sides } = item.dataset;
      if (act === "sides") changeSettings({ sides: Number(sides) });
      else if (RESETS[act]) resetFromMenu(item, RESETS[act]);
      else if (act === "pick" || act === "pick-range") {
        buttonMenu2.close();
        pick.run(() => pickMode.start(act));
      } else {
        buttonMenu2.close();
        settingsEntry.run(openDialog3);
      }
    }
    const buttonMenu2 = arrowMenu({
      feature: button,
      button: BUTTON,
      arrow: ARROW,
      menu: MENU,
      pressedClass: PRESSED_CLASS2,
      press: () => {
        if (buttonOffNote2() === null) changeSettings({ show: !savedSettings.show });
      },
      draw: drawMenu2,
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
    function installButton2() {
      writeStyle(BOTTOM_ROW_STYLE_ID2, BOTTOM_ROW_CSS);
      writeStyle(BUTTON_STYLE_ID2, BUTTON_CSS2);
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
      addSettingsEntry(dialogs, settingsEntry, { name: "adjustablegridlabels", content: SCRIPT_NAME, open: openDialog3 });
      button.run(() => {
        installButton2();
        buttonMenu2.listen();
        listenForMenuControls();
        guard.onOff(button, () => {
          showButtonState();
          buttonMenu2.redraw();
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
    button.onSkip(() => buttonMenu2.close());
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

  // src/auto-color-cells/color-layer.js
  var LAYER_ID = "auto-color-cells-layer";
  var wedges = /* @__PURE__ */ new Map();
  function layer() {
    const found = document.getElementById(LAYER_ID);
    if (found) return found;
    const made = document.createElementNS(SVG_NAMESPACE, "g");
    made.id = LAYER_ID;
    document.getElementById("cell-colors").prepend(made);
    return made;
  }
  function showColors(app, cells, keys) {
    const target = layer();
    for (const [index, { key, element: element2 }] of wedges) {
      if (element2.parentNode === target && keys[index] === key) continue;
      element2.remove();
      wedges.delete(index);
    }
    keys.forEach((key, index) => {
      if (key === void 0 || wedges.has(index)) return;
      const { row, col } = cells[index];
      const element2 = app.svgRenderer.renderCellWedge({ target: LAYER_ID, className: `cell-color color-${key}`, a1: 25, a2: 385, center: [row + 0.5, col + 0.5] });
      wedges.set(index, { key, element: element2 });
    });
  }
  var removeLayer = () => document.getElementById(LAYER_ID)?.remove();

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
    const seen2 = /* @__PURE__ */ new Set();
    for (const g of data) {
      if (!g || typeof g.key !== "string" || !Array.isArray(g.digits)) return null;
      const digits = [...new Set(g.digits.filter((d) => DIGITS.includes(d) && !seen2.has(d)))].sort();
      digits.forEach((d) => seen2.add(d));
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
  function toPlanCell(cell) {
    const given = cell.hideclue === true ? "" : String(cell.given || "");
    return { digit: given || String(cell.value || ""), colours: cell.colours || [], centre: cell.propVisible("centre") ? cell.propGet("centre") : [] };
  }
  var groupColor = ({ digit, centre }, keyOfDigit) => digit === "" ? sharedKey(centre, keyOfDigit) : keyOfDigit[digit];
  function shownColors(cells, groups, isVisible) {
    const keyOfDigit = keyOfDigitMap(groups);
    return cells.map((cell) => cell.colours.some(isVisible) ? void 0 : groupColor(cell, keyOfDigit));
  }
  function profileOfBoard(profiles, active, cells) {
    const margin = (groups) => {
      const keyOfDigit = keyOfDigitMap(groups);
      let total = 0;
      for (const cell of cells) {
        const want = groupColor(cell, keyOfDigit);
        if (want !== void 0) total += cell.colours.includes(want) ? 1 : -1;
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
  function oldColorSteps(profiles, active, cells) {
    const found = profileOfBoard(profiles, active, cells);
    if (found < 0) return [];
    const keyOfDigit = keyOfDigitMap(profiles[found].groups);
    const cleared = cells.flatMap((cell, index) => {
      const key = groupColor(cell, keyOfDigit);
      return key !== void 0 && cell.colours.includes(key) ? [{ index, others: cell.colours.filter((other) => other !== key) }] : [];
    });
    const putBack2 = /* @__PURE__ */ new Map();
    cleared.forEach(({ index, others }) => others.forEach((key) => putBack2.set(key, [...putBack2.get(key) || [], index])));
    return [
      { type: "clear", arg: "colour", indices: cleared.map(({ index }) => index) },
      ...[...putBack2].map(([key, indices]) => ({ type: "colour", arg: key, indices }))
    ];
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

  // src/auto-color-cells/old-colors.js
  function savedBeforeLayer(session, app) {
    const saved = globalThis.localStorage.getItem(progressKey(app.puzzle.puzzleId));
    const time = saved === null ? null : savedTime(saved);
    return time !== null && time < session.layerSince();
  }
  function takeOffOldColors(session, app) {
    session.oldColors.run(() => {
      const { puzzle } = app;
      if (!savedBeforeLayer(session, app) || !puzzle.redoStack.map(String).every(isNoMove)) return;
      const { cells } = puzzle;
      const { profiles, active } = session.loadState();
      const steps = oldColorSteps(profiles, active, cells.map(toPlanCell));
      if (steps.length === 0) return;
      const selection = [...puzzle.selectedCells];
      app.act({ type: "groupstart" });
      try {
        steps.forEach(({ type, arg, indices }) => {
          app.deselect();
          app.select(indices.map((i) => cells[i]));
          app.act({ type, arg });
        });
      } finally {
        app.deselect();
        if (selection.length > 0) app.select(selection);
        app.act({ type: "groupend" });
      }
      puzzle.saveProgress(true);
    });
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
  var readPenColor = (n) => readRootColor(`--puzzle-pencolor-${n}`);
  var readCellColor = (key) => readRootColor(`--cell-color-${key}`);

  // src/auto-color-cells/identity.js
  var SCRIPT_ID2 = "color-by-digit";
  var SCRIPT_NAME2 = "Auto Color Cells";

  // src/auto-color-cells/palette-layout.js
  function isVisibleColor(value) {
    const text = String(value);
    return text.trim() !== "" && !isTransparent(text);
  }
  var PAGE_COLUMNS = PICKER_COLUMNS;
  var PAGE_BUTTONS = 10;
  function layoutPages(pages, currentPage2, colorOf) {
    return pages.map((keys, page) => {
      const slots = Array.from({ length: PAGE_BUTTONS }, (_, index) => {
        if (keys[index] === void 0) return null;
        const key = String(keys[index]);
        const value = String(colorOf(key)).trim();
        return isVisibleColor(value) ? { key, value } : null;
      });
      return { page, current: page === currentPage2, slots };
    });
  }
  function readPalette(colorOf) {
    const { pages, note } = readPalettePages(SCRIPT_ID2);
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
  function isVisibleOnCell(key) {
    const probe = document.createElement("span");
    probe.className = `color-${key}`;
    document.body.appendChild(probe);
    try {
      return isVisibleColor(window.getComputedStyle(probe).fill);
    } finally {
      probe.remove();
    }
  }
  function paletteKeyColor(key) {
    const resolved = readCellColor(key);
    return isVisibleColor(resolved) ? resolved : "";
  }

  // src/auto-color-cells/cell-coloring.js
  var keyVisibility = /* @__PURE__ */ new Map();
  function isVisibleKey(key) {
    const known = keyVisibility.get(key);
    if (known !== void 0) return known;
    const visible = isVisibleOnCell(key);
    keyVisibility.set(key, visible);
    return visible;
  }
  function paintBoard(session, app) {
    session.coloring.run(() => {
      const { cells } = app.puzzle;
      showColors(app, cells, session.mode.on ? shownColors(cells.map(toPlanCell), session.loadGroups(), isVisibleKey) : []);
    });
  }
  function whenProgressLoaded(session, app, fn) {
    const { loading: loading2 } = session;
    if (loading2.run(() => app.puzzle.cells.length > 0, () => true)) return fn();
    loading2.run(() => {
      const handler = loading2.bind(() => {
        app.puzzle.removeEventListener("progressloaded", handler);
        fn();
      });
      app.puzzle.addEventListener("progressloaded", handler);
    }, fn);
  }
  function setMode(session, app, next) {
    session.showMode(next);
    paintBoard(session, app);
  }
  function installCellColoring(session, app) {
    const { coloring } = session;
    let due = false;
    const repaint = () => {
      if (due) return;
      due = true;
      queueMicrotask(() => {
        due = false;
        paintBoard(session, app);
      });
    };
    const paletteChanged = () => {
      if ([...keyVisibility].every(([key, visible]) => isVisibleOnCell(key) === visible)) return;
      keyVisibility.clear();
      repaint();
    };
    let opening = true;
    coloring.run(() => {
      watchPageStyles(coloring.bind(paletteChanged), { attributes: true });
      const { puzzle } = app;
      puzzle.on("act", coloring.bind((entry) => {
        if (!isSelectionEntry(entry)) repaint();
      }));
      for (const event of ["start", "replaydone"]) puzzle.on(event, coloring.bind(repaint));
      puzzle.on("loaded", coloring.bind(() => {
        opening = true;
        session.openPuzzle();
        repaint();
      }));
      puzzle.on("progressloaded", coloring.bind(() => {
        if (opening) takeOffOldColors(session, app);
        opening = false;
        repaint();
      }));
      if (puzzle.cells.length === 0) return;
      session.openPuzzle();
      takeOffOldColors(session, app);
      paintBoard(session, app);
    });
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
  var stateFromStored = (store2) => loadEnveloped(store2, { key: PROFILES_KEY, read: savedProfiles }).value ?? stateFromLegacy(store2.getData(LEGACY_GROUPS_KEY));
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

  // src/auto-color-cells/saved-settings.js
  var MODE_KEY = "ColorByDigit_ticks";
  var MODE_WORD_KEY = "ColorByDigit_mode";
  var AUTO_KEY = "ColorByDigit_auto";
  var LAYER_SINCE_KEY = "ColorByDigit_layerSince";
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
  function unreadableSlots(store2, key) {
    const slots = [];
    while (store2.getData(slotName(key, slots.length + 1)) !== null) slots.push(slotName(key, slots.length + 1));
    return slots;
  }
  var MODE_ROW = { name: "mode", key: MODE_KEY, fallback: DEFAULT_MODE, read: savedMode };
  var PRELOAD_ROWS = ADDED_PRELOADS.map(({ key }) => ({ name: key, key, fallback: false, read: savedBoolean }));
  var SETTING_ROWS2 = [MODE_ROW, ...PRELOAD_ROWS];
  var READERS2 = { [PROFILES_KEY]: savedProfiles, ...pasteReaders(PRELOAD_ROWS) };
  function savesOldMode(store2) {
    const saved = store2.getData(MODE_KEY);
    if (savedMode(saved) !== void 0) return !isOnOffMode(saved);
    return store2.getData(MODE_WORD_KEY) != null || store2.getData(AUTO_KEY) != null;
  }
  var hasSavedProfilesOrGroups = (store2) => store2.getData(PROFILES_KEY) != null || store2.getData(LEGACY_GROUPS_KEY) != null;
  var hasRunBefore = (store2) => hasSavedProfilesOrGroups(store2) || [MODE_KEY, MODE_WORD_KEY, AUTO_KEY, ...PRELOAD_ROWS.map(({ key }) => key)].some((key) => store2.getData(key) != null);
  var storedMode = (store2) => startingMode(store2.getData(MODE_KEY), store2.getData(MODE_WORD_KEY), store2.getData(AUTO_KEY), { hasProfilesOrGroups: hasSavedProfilesOrGroups(store2) });
  var withLegacyMode = (store2) => (
    /** @type {Store} */
    { getData: (key) => key === MODE_KEY ? storedMode(store2) : store2.getData(key) }
  );
  var copiedSettings2 = (store2) => {
    const copied = copiedTable(SETTING_ROWS2, withLegacyMode(store2));
    for (const { key } of PRELOAD_ROWS) if (copied[key] !== true) delete copied[key];
    return JSON.stringify({ [PROFILES_KEY]: stateFromStored(store2), ...copied });
  };

  // src/auto-color-cells/chips.js
  var overWhite = (rgb, opacity) => rgb.map((c) => opacity * c + (1 - opacity) * 255);
  var UNREADABLE_FILL = "#ccc";
  var CELL_COLOR_OPACITY = 0.6;
  var ICON_CELL = 38;
  function iconRun(word, chips, colorOf) {
    return renderChips(chips, colorOf, { size: ICON_CELL, style: word, x: 50 - (chips.length || CHIP_MAX_GROUPS) * ICON_CELL / 2, y: 50 - ICON_CELL / 2 });
  }
  var iconHtml2 = (word, chips, colorOf) => `<div class="icon" data-on="${word !== "off"}" style="position:relative"><svg viewBox="0 0 100 100" overflow="visible" xmlns="http://www.w3.org/2000/svg">` + iconRun(word, chips, colorOf) + "</svg>" + buttonSwitchHtml(word !== "off") + arrowBoxHtml("Auto Color Cells profiles", "Profiles") + "</div>";
  var buttonLabel2 = (word) => `${SCRIPT_NAME2}: ${MODE_NAMES[word]}`;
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
    const place2 = x === void 0 ? "" : ` x="${x}" y="${y}"`;
    return `<svg data-role="chips" width="${count * size}" height="${size}"${place2} viewBox="0 0 ${width} ${RUN_CELL}" overflow="visible" aria-hidden="true">${inner}<rect x="0" y="0" width="${width}" height="${RUN_CELL}" fill="none" ${outline} ${STROKE}/></svg>`;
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

  // src/auto-color-cells/editor-css.js
  var KEY_SIZE = `${SWATCH_PX}px`;
  var CLASS_PREFIX2 = "cbd-";
  var COLUMN_MIN = 270;
  var PULLDOWN_LABEL_WIDTH = 64;
  var DIALOG_WIDTH = 640;
  var DIALOG_ID2 = "color-by-digit-editor";
  var MENU2 = "#color-by-digit-menu";
  var STYLE_ID2 = "color-by-digit-style";
  var DIALOG_STYLE_ID2 = STYLE_ID2;
  var CHIP_PX = 16;
  var CHIP_COLUMN_PX = CHIP_MAX_GROUPS * CHIP_PX + 1;
  var ACTIVE_RING = "#b79be0";
  var NAME_PAD = 6;
  var ROW_PX = 30;
  var ROW_GAP_PX = 2;
  var LIST_ROWS = 6;
  var RING_PX = 4;
  var EDITOR = `#${DIALOG_ID2}`;
  var DIALOG = `.dialog:has(${EDITOR})`;
  var MENU_FADE_MS = 100;
  var ROW_SLIDE_MS = 80;
  var MOTION_CSS = [
    `${MENU2}.${CLASS_PREFIX2}closing { pointer-events: none; }`,
    "@media (prefers-reduced-motion: no-preference) {",
    // Material's standard-accelerate easing, for something leaving.
    `  ${MENU2}.${CLASS_PREFIX2}closing { opacity: 0; transition: opacity ${MENU_FADE_MS}ms cubic-bezier(0.3, 0, 1, 1); }`,
    `  ${EDITOR} .${CLASS_PREFIX2}profile { transition: transform ${ROW_SLIDE_MS}ms ease-out; }`,
    "}"
  ].join("\n");
  var STYLE_CSS = [
    [`${EDITOR} .${CLASS_PREFIX2}heading`, "display: flex; align-items: center; justify-content: space-between; font-weight: 600; margin: 0 0 6px; height: 34px"],
    [DIALOG, `width: ${DIALOG_WIDTH}px; max-width: calc(100vw - 16px); box-sizing: border-box`],
    [`${EDITOR} .${CLASS_PREFIX2}divider`, `border-top: 1px solid ${DIALOG_RULE}; margin: 12px 0 0; padding-top: 10px`],
    [`${EDITOR} .${CLASS_PREFIX2}note`, "margin: 6px 0"],
    [`${EDITOR} .${CLASS_PREFIX2}confirm`, `background: ${MENU_ACTIVE_FILL}; border: 1px solid ${ACTIVE_RING}; border-radius: 8px; padding: 8px 10px; margin: 0 0 10px`],
    [`${EDITOR} .${CLASS_PREFIX2}confirm-buttons`, "display: flex; gap: 8px; margin-top: 8px"],
    [`${EDITOR} .${CLASS_PREFIX2}pulldowns`, "display: grid; gap: 8px; margin: 0 0 10px"],
    [`${EDITOR} .${CLASS_PREFIX2}pulldown`, `display: grid; grid-template-columns: ${PULLDOWN_LABEL_WIDTH}px minmax(0, 1fr); align-items: center; gap: 12px; min-width: 0; margin: 0; padding: 0; font-weight: 600; text-align: left`],
    [`${EDITOR} .${CLASS_PREFIX2}in-use`, `flex: none; color: ${MENU_MUTED}; border: 1px solid ${DIALOG_RULE}; border-radius: 8px; padding: 0 6px; font-size: .7rem; line-height: 1.5; white-space: nowrap`],
    [`${EDITOR} .${CLASS_PREFIX2}columns`, `display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(${COLUMN_MIN}px, 1fr))`],
    [`${EDITOR} .${CLASS_PREFIX2}column`, "min-width: 0"],
    [`${EDITOR} .${CLASS_PREFIX2}button`, `background: ${DIALOG_BUTTON_FACE}; color: ${DIALOG_BUTTON_INK}; border: 1px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; font-size: .9rem; font-weight: 500; padding: 0 14px; height: 34px; line-height: 32px; margin: 0; cursor: pointer`],
    [EDITOR, "user-select: none; -webkit-user-select: none"],
    [`${EDITOR} [data-role="paint"]`, `display: grid; gap: ${SWATCH_GAP_PX}px; grid-template-columns: repeat(${PAGE_COLUMNS}, ${KEY_SIZE}); touch-action: none`],
    [`${EDITOR} [data-act="digit"]`, `box-sizing: border-box; display: block; width: ${KEY_SIZE}; height: ${KEY_SIZE}; margin: 0; padding: 0; border-radius: 0; border: 1px solid #000; background: #fff; color: #999; font-size: 1rem; font-weight: 700; cursor: pointer`],
    [`${EDITOR} [data-act="digit"]:not([data-key=""])`, `color: ${ENTERED_DIGIT_BLUE}`],
    [`${EDITOR} .${CLASS_PREFIX2}unset`, "border-style: dashed"],
    [`${EDITOR} .${CLASS_PREFIX2}list`, `display: flex; flex-direction: column; gap: ${ROW_GAP_PX}px; overflow-y: auto; overscroll-behavior: contain; max-height: ${LIST_ROWS * ROW_PX + (LIST_ROWS - 1) * ROW_GAP_PX + 2 * RING_PX}px; padding: ${RING_PX}px; margin: -${RING_PX}px`],
    [`${EDITOR} .${CLASS_PREFIX2}profile`, `cursor: pointer; display: flex; flex: none; align-items: center; gap: 6px; height: ${ROW_PX}px; padding: 0 4px; border-radius: 6px`],
    [`${EDITOR} .${CLASS_PREFIX2}profile:hover`, `background: ${MENU_HOVER_FILL}`],
    [`${EDITOR} .${CLASS_PREFIX2}profile[aria-checked="true"]`, `background: ${MENU_ACTIVE_FILL}`],
    // Hidden, not removed, so every row keeps its layout.
    [`${EDITOR} .${CLASS_PREFIX2}profile [data-role="handle"], ${EDITOR} .${CLASS_PREFIX2}profile [data-act="delete"]`, "visibility: hidden"],
    [`${EDITOR} .${CLASS_PREFIX2}profile:hover [data-role="handle"], ${EDITOR} .${CLASS_PREFIX2}profile:hover [data-act="delete"], ${EDITOR} .${CLASS_PREFIX2}profile[aria-checked="true"] [data-role="handle"], ${EDITOR} .${CLASS_PREFIX2}profile[aria-checked="true"] [data-act="delete"]`, "visibility: visible"],
    [`${EDITOR} [data-role="handle"]`, `cursor: grab; touch-action: none; user-select: none; color: ${MENU_MUTED}; font-size: 18px; line-height: 1`],
    // One width for every run, so the names line up.
    [`${EDITOR} .${CLASS_PREFIX2}chips`, `display: flex; flex: none; width: ${CHIP_COLUMN_PX}px`],
    // Its left padding is the name field's padding and border, so a name starts where the selected row's does.
    [`${EDITOR} .${CLASS_PREFIX2}name`, `flex: 1; min-width: 0; padding-left: ${NAME_PAD + 1}px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; font-size: .9rem; font-weight: 400`],
    [`${EDITOR} .${CLASS_PREFIX2}text-button`, `background: none; border: none; box-shadow: none; color: ${MENU_MUTED}; font-size: .9rem; font-weight: 500; padding: 2px 6px; margin: 0; width: auto; min-width: 0; height: auto; line-height: 1.4; border-radius: 6px; cursor: pointer`],
    [`${EDITOR} .${CLASS_PREFIX2}text-button:hover:not(:disabled)`, `background: ${MENU_HOVER_FILL}; color: #222`],
    [`${EDITOR} .${CLASS_PREFIX2}text-button:disabled`, "opacity: .4; cursor: default"],
    [`${EDITOR} [data-act="delete"]`, "flex: none; font-size: 1.1rem; line-height: 1"],
    [`${EDITOR} .${CLASS_PREFIX2}list-buttons`, "display: flex; flex-wrap: wrap; justify-content: space-between; margin: 4px 0"],
    [`${EDITOR} [data-role="profile-name"]`, `box-sizing: border-box; flex: 1; width: auto; min-width: 0; padding: 4px ${NAME_PAD}px; margin: 0; font-size: .9rem; font-weight: 600; background: transparent; border: 1px solid transparent; border-radius: 6px; box-shadow: none; color: inherit; user-select: text; -webkit-user-select: text`],
    [`${EDITOR} [data-role="profile-name"]:focus`, `background: #fff; border-color: ${ACTIVE_RING}; outline: none`],
    [`${EDITOR} .${CLASS_PREFIX2}profile [data-role="handle"]`, "flex: none; margin-right: -2px"],
    // SudokuPad's `button:focus { outline: none }` hides the browser's ring, so the dialog draws its own, for the keyboard only.
    [`${EDITOR} button:focus-visible, ${EDITOR} [data-role="swatch"]:focus-visible, ${EDITOR} .${CLASS_PREFIX2}profile:focus-visible`, `outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px`],
    // The pressed swatch's own outline takes the property, so its focus ring is drawn beside it.
    [`${EDITOR} [data-role="swatch"][aria-pressed="true"]`, "position: relative"],
    [`${EDITOR} [data-role="swatch"][aria-pressed="true"]:focus-visible`, "outline: 3px solid #000; outline-offset: 0"],
    [`${EDITOR} [data-role="swatch"][aria-pressed="true"]:focus-visible::after`, `content: ''; position: absolute; inset: -7px; border: 2px solid ${SUDOKUPAD_PURPLE}; border-radius: 9px; pointer-events: none`],
    [`${EDITOR} .${CLASS_PREFIX2}button:hover`, `background: ${CONTROL_HOVER}`],
    [`${EDITOR} [data-act="digit"]:not([style]):hover`, `background: ${CONTROL_HOVER}`],
    [`${EDITOR} [data-act="digit"]:hover`, `box-shadow: inset 0 0 0 2px ${SUDOKUPAD_PURPLE}`],
    [`${EDITOR} [data-role="swatch"]:not([data-empty]):hover`, `box-shadow: 0 0 0 2px ${SUDOKUPAD_PURPLE}`],
    [`${EDITOR} .${CLASS_PREFIX2}button:active, ${EDITOR} [data-act="digit"]:active, ${EDITOR} [data-role="swatch"]:not([data-empty]):active`, PRESS_LAYER],
    [`${EDITOR} [data-act="delete"], ${EDITOR} [data-role="handle"]`, `display: inline-flex; align-items: center; justify-content: center; min-width: ${MIN_TARGET_PX}px; min-height: ${MIN_TARGET_PX}px; box-sizing: border-box`],
    // The handle holds the pointer capture, so its cursor shows wherever the pointer goes; forced, since every element has its own.
    [`${EDITOR}.${CLASS_PREFIX2}dragging *`, "cursor: grabbing !important"]
  ].map(([selector, declarations]) => `${selector} {
  ${declarations.split("; ").join(";\n  ")};
}`).join("\n") + "\n" + colorBlockCss(CLASS_PREFIX2, EDITOR) + "\n" + MOTION_CSS;

  // src/auto-color-cells/editor-view.js
  var pageLabel = (page) => `Page ${page.page + 1}${page.current ? " (current)" : ""}`;
  function renderDigitKey(digit, key, colors) {
    const color = colors.find((c) => c.key === key);
    const look = !key ? "" : color ? ` style="background:${fillWithOpacity(escapeHtml(color.value), CELL_COLOR_OPACITY)}"` : ` class="${CLASS_PREFIX2}unset"`;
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
      prefix: CLASS_PREFIX2,
      label: "Cell color page",
      options: pages.map((p) => ({ value: String(p.page), label: pageLabel(p), selected: p === shown })),
      swatches: zeroLast(shown.slots).map((slot) => slot && { ...slot, label: slot.key }),
      picked: brush,
      fillOpacity: CELL_COLOR_OPACITY,
      beside: renderPad(groups, colors)
    });
  }
  var heading = (text, extra = "") => `<div class="${CLASS_PREFIX2}heading">${text}${extra}</div>`;
  var FULL_NOTE = `${MAX_PROFILES} profiles is the most. Delete one to add another.`;
  function renderProfiles(state, colorOf, selected) {
    const only = state.profiles.length <= 1;
    const rows = state.profiles.map((profile, i) => {
      const chosen = i === selected;
      const inUse = i === state.active;
      return `<div class="${CLASS_PREFIX2}profile" data-role="profile-row" data-act="select" data-index="${i}" role="radio" aria-checked="${chosen}" tabindex="${chosen ? 0 : -1}" aria-label="${escapeHtml(profile.name)}"${inUse ? ' aria-description="in use"' : ""}><span data-role="handle" data-index="${i}" title="Drag to reorder">&#8942;&#8942;</span><span class="${CLASS_PREFIX2}chips">${renderChips(cellChips(profile.groups), colorOf, { size: CHIP_PX })}</span>` + (chosen ? `<input type="text" data-role="profile-name" maxlength="${MAX_NAME_LENGTH}" value="${escapeHtml(profile.name)}" aria-label="Profile name">` : `<span class="${CLASS_PREFIX2}name" title="${escapeHtml(profile.name)}">${escapeHtml(profile.name)}</span>`) + (inUse ? `<span class="${CLASS_PREFIX2}in-use">in use</span>` : "") + `<button type="button" class="${CLASS_PREFIX2}text-button" data-act="delete" data-index="${i}" aria-label="Delete profile ${escapeHtml(profile.name)}"${only ? " disabled" : ""}>&#215;</button></div>`;
    }).join("");
    const full = state.profiles.length >= MAX_PROFILES;
    const move = (way, step, atEnd) => `<button type="button" class="${CLASS_PREFIX2}text-button" data-act="move" data-step="${step}"${atEnd ? " disabled" : ""}>Move ${way}</button>`;
    return heading("Profiles") + `<div class="${CLASS_PREFIX2}list" data-role="profile-list" role="radiogroup" aria-label="Profile to edit">${rows}</div><div class="${CLASS_PREFIX2}list-buttons"><button type="button" class="${CLASS_PREFIX2}text-button" data-act="new-profile"${full ? ` disabled title="${FULL_NOTE}"` : ""}>+ New profile</button><span>${move("up", -1, selected === 0)}${move("down", 1, selected === state.profiles.length - 1)}</span></div>` + (full ? `<div class="${CLASS_PREFIX2}note" data-role="full-note">${FULL_NOTE}</div>` : "");
  }
  var MENU_NAME_EM = 10;
  var MENU_RING_PX = 3;
  var MENU_ROWS_ROLE = "menu-rows";
  var MENU_ROWS = `[data-role="${MENU_ROWS_ROLE}"]`;
  var chipColumn = (chips, colorOf) => `<span data-role="chip-column" style="display:flex;flex:none;width:${CHIP_COLUMN_PX}px">${renderChips(chips, colorOf, { size: CHIP_PX })}</span>`;
  var menuName = (name) => `<span data-role="name" title="${escapeHtml(name)}" style="flex:0 1 auto;width:${MENU_NAME_EM}em;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(name)}</span>`;
  function renderMenu2(state, colorOf, { edit = true } = {}) {
    const rows = state.profiles.map((profile, i) => {
      const cells = chipColumn(cellChips(profile.groups), colorOf) + menuName(profile.name);
      const active = i === state.active;
      return `<div data-role="menu-row" data-act="pick" data-target="cells" data-index="${i}" aria-checked="${active}" style="${MENU_ROW_CSS};cursor:pointer${active ? `;background:${MENU_ACTIVE_FILL};color:${MENU_ACTIVE_INK};font-weight:600` : ""}" role="menuitemradio" tabindex="0">${cells}</div>`;
    }).join("");
    const foot = `<div data-role="menu-foot">${MENU_DIVIDER_HTML}<div role="menuitem" tabindex="0" data-act="edit" style="${MENU_FOOT_CSS}">&#9881; Edit profiles\u2026</div></div>`;
    return `<div data-role="${MENU_ROWS_ROLE}" style="min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:${MENU_RING_PX}px;margin:-${MENU_RING_PX}px">${rows}</div>` + (edit ? foot : "");
  }
  function drawMenu(element2, html) {
    const scrolled = element2.querySelector(MENU_ROWS)?.scrollTop ?? 0;
    Object.assign(element2.style, { display: "flex", flexDirection: "column" });
    element2.innerHTML = html;
    const rows = (
      /** @type {HTMLElement} */
      element2.querySelector(MENU_ROWS)
    );
    rows.scrollTop = scrolled;
  }
  var optionHtml = (value, label, selected, index) => `<option value="${value}"${index === void 0 ? "" : ` data-index="${index}"`}${selected ? " selected" : ""}>${escapeHtml(label)}</option>`;
  function renderPulldowns(state) {
    const profiles = state.profiles.map((p, i) => optionHtml(i, p.name, i === state.active, i)).join("");
    return `<div class="${CLASS_PREFIX2}pulldowns"><label class="${CLASS_PREFIX2}pulldown"><span>Profile</span><select class="${CLASS_PREFIX2}color-choice" data-role="cell-profile">${profiles}</select></label></div>`;
  }
  var RESTORE_ASK = "Restore the preloaded profiles? Your own profiles and edits are removed when you Save.";
  var renderRestoreConfirm = () => `<div class="${CLASS_PREFIX2}note ${CLASS_PREFIX2}confirm" role="alertdialog" aria-label="Restore defaults" data-role="restore-confirm"><div>${RESTORE_ASK}</div><div class="${CLASS_PREFIX2}confirm-buttons"><button type="button" class="${CLASS_PREFIX2}button" data-act="restore-keep">Keep my profiles</button><button type="button" class="${CLASS_PREFIX2}button" data-act="restore-go">Restore defaults</button></div></div>`;
  var swatchWithKey = (root, key) => (
    /** @type {HTMLButtonElement[]} */
    [...root.querySelectorAll('button[data-role="swatch"]')].find((swatch) => swatch.dataset.key === key)
  );
  function renderEditor({ groups, pages, page, brush, paletteNote = "", pulldownsHtml = "", profilesHtml = "", unreadableSlots: unreadable = [], confirmHtml = "" }) {
    const colors = layoutColors(pages);
    const shown = pages[page] || pages[0];
    const clear = `<button type="button" class="${CLASS_PREFIX2}button" data-act="clear">Clear all</button>`;
    const noColors = paletteNoteHtml(paletteNote, "digits cannot be painted", `${CLASS_PREFIX2}note`) || `<div class="${CLASS_PREFIX2}note">No palette colors found: digits cannot be painted.</div>`;
    const paint = colors.length === 0 ? noColors + renderPad(groups, colors) : renderPaint(groups, pages, shown, brush, colors);
    const kept2 = unreadable.length ? `<div class="${CLASS_PREFIX2}note" data-role="unreadable">Profiles saved earlier could not be read; they are kept under ${unreadable.join(" and ")}.</div>` : "";
    return `${kept2}${confirmHtml}${pulldownsHtml}<div class="${CLASS_PREFIX2}columns ${CLASS_PREFIX2}divider"><div class="${CLASS_PREFIX2}column">${profilesHtml}</div><div class="${CLASS_PREFIX2}column">${heading("Colors", clear)}${paint}</div></div>`;
  }

  // src/auto-color-cells/button.js
  var BOTTOM_ROW_STYLE_ID = "color-by-digit-row";
  var installButton = (framework, app, word, chips, colorOf) => installBottomRowButton(framework, app, { name: "colorbydigit", title: buttonLabel2(word), content: iconHtml2(word, chips, colorOf) });
  var BUTTON2 = "#control-colorbydigit";
  var ARROW2 = `${BUTTON2} [data-role="menu"]`;
  var PRESSED_CLASS = `${CLASS_PREFIX2}pressed`;
  var BUTTON_CSS = [
    `${BUTTON2}.${PRESSED_CLASS} { ${PRESS_LAYER} !important; }`,
    arrowMenuCss(ARROW2, MENU2)
  ].join("\n");
  var BUTTON_STYLE_ID = "color-by-digit-button";
  var buttonOffNote = ({ guard, coloring }) => guard.offNote([coloring]);
  function labelButton(session) {
    const button = (
      /** @type {HTMLElement | null} */
      document.querySelector(BUTTON2)
    );
    if (!button) return;
    const offNote = buttonOffNote(session);
    showButtonSwitch(button, offNote === null && session.mode.on);
    if (offNote === null) button.setAttribute("aria-pressed", String(session.mode.on));
    else button.removeAttribute("aria-pressed");
    nameToolButton(button, buttonLabel2(modeWord(session.mode)), offNote);
  }
  function redraw(session) {
    session.modeButton.run(() => {
      const icon = document.querySelector(`${BUTTON2} .icon`);
      if (icon) icon.outerHTML = iconHtml2(modeWord(session.mode), cellChips(session.loadGroups()), paletteKeyColor);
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
      leaving.classList.add(`${CLASS_PREFIX2}closing`);
      menuTimer = setTimeout(dropLeavingMenu, MENU_FADE_MS);
    }, MENU_BLINK_MS);
  }
  function switchProfile(session, app, index, pickedRow) {
    const { loadState, saveState } = session;
    const state = loadState();
    fadeMenu(pickedRow);
    if (index === state.active) return;
    saveState(setActive(state, index));
    paintBoard(session, app);
    redraw(session);
  }
  function listenForButton(session, app, openEditor) {
    const { modeButton, editor, loadState } = session;
    buttonMenu = arrowMenu({
      feature: modeButton,
      button: BUTTON2,
      arrow: ARROW2,
      menu: MENU2,
      pressedClass: PRESSED_CLASS,
      press: () => {
        if (buttonOffNote(session) === null) setMode(session, app, pressedMode(session.mode));
      },
      beforeOpen() {
        dropLeavingMenu();
        redraw(session);
        writeStyle(STYLE_ID2, STYLE_CSS);
      },
      draw: (element2) => drawMenu(element2, renderMenu2(loadState(), paletteKeyColor, { edit: !editor.off })),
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
    const kept2 = (
      /** @type {number[]} */
      origins.filter((o) => o !== null)
    );
    if (kept2.some((o, i) => i > 0 && o < kept2[i - 1])) {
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
  var DRAGGING_CLASS = `${CLASS_PREFIX2}dragging`;
  var PAINT_GRIDS = `[data-role="paint"], .${CLASS_PREFIX2}swatches`;
  var PROFILE_LIST = '[data-role="profile-list"]';
  var EDGE_SCROLL_ZONE_PX = 10;
  var EDGE_SCROLL_PX = 6;
  var edgeScroll = (y, rect) => {
    if (y < rect.top + EDGE_SCROLL_ZONE_PX) return -EDGE_SCROLL_PX;
    return y > rect.bottom - EDGE_SCROLL_ZONE_PX ? EDGE_SCROLL_PX : 0;
  };
  var FOCUSABLE_SLOT = "button";
  function saveDialog(session, app, draft) {
    const { saveState } = session;
    saveState(draft);
    paintBoard(session, app);
    redraw(session);
  }
  var snapshotSave = (session, app) => snapshotStore(session.savedData, [PROFILES_KEY, ...tableKeys(SETTING_ROWS2)], () => () => {
    paintBoard(session, app);
    redraw(session);
  });
  function openDialog(session, app) {
    const { guard, editor, storage, savedData: savedData2, dialogs, scriptVersion, paletteStep, loadState } = session;
    let savedState = loadState();
    let openedPick = stateFromStored(savedData2).active;
    const keptSlots = unreadableSlots(savedData2, PROFILES_KEY);
    const palette = paletteStep.run(() => readPalette(paletteKeyColor), () => ({ pages: [], note: "" }));
    let draft = openingDraft(savedState, palette.pages);
    const box = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX2,
      name: SCRIPT_NAME2,
      version: scriptVersion,
      detailsPage: "auto-color-cells.html",
      off: guard.off,
      bodyId: DIALOG_ID2,
      styleId: DIALOG_STYLE_ID2,
      css: STYLE_CSS,
      changed: () => JSON.stringify(draft.state) !== JSON.stringify(savedState),
      snapshot: () => snapshotSave(session, app),
      feature: editor,
      // A Save puts only this dialog's changes on the profiles saved now, so a profile another tab saved since the dialog opened stays (#2101).
      save: () => saveDialog(session, app, mergeProfiles(savedState, draft.state, draft.origins, stateFromStored(savedData2), openedPick)),
      copyPaste: {
        // A copy with the saved settings off says so, not the defaults as if saved.
        copied: () => storage.runInDialog(() => copiedSettings2(savedData2)),
        readers: READERS2,
        apply: (values) => {
          saveTable(savedData2, PRELOAD_ROWS.filter((row) => row.key in values), values);
          if (PROFILES_KEY in values) {
            saveDialog(session, app, mergeProfiles(savedState, values[PROFILES_KEY], madeHere(values[PROFILES_KEY]), stateFromStored(savedData2), openedPick));
            savedState = loadState();
            openedPick = stateFromStored(savedData2).active;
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
      box.querySelectorAll(`.${CLASS_PREFIX2}pulldown option[data-index="${selected}"]`).forEach((option) => {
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
    const { saved: storage, cells: coloring, oldColors, button: modeButton, editor, palette: paletteStep, loading: loading2 } = guard.features;
    const savedData2 = guard.storeFor(storage);
    const dialogs = guard.dialogsFor(editor);
    const modeListeners = [];
    let pageProfile = null;
    const holdActive = (state) => {
      pageProfile = state.profiles[state.active];
    };
    const made = {
      guard,
      scriptVersion: version,
      storage,
      coloring,
      oldColors,
      modeButton,
      editor,
      paletteStep,
      loading: loading2,
      savedData: savedData2,
      dialogs,
      mode: { ...DEFAULT_MODE },
      /** @param {() => void} listener Called each time the mode is shown, after it is in force. */
      onModeShown: (listener) => {
        modeListeners.push(listener);
      },
      // Saved profiles with no usable saved mode read as on, so saving the profiles first saves the mode in force.
      /** @param {ProfileState} state */
      saveState(state) {
        holdActive(state);
        if (savedMode(savedData2.getData(MODE_KEY)) === void 0) savedData2.setData(MODE_KEY, made.mode);
        saveEnveloped(savedData2, PROFILES_KEY, state);
      },
      // The saved profiles, with the page's profile in force: found by name and groups, else by name alone (another tab edited its groups). One no longer saved (deleted, renamed) leaves the saved pick.
      loadState() {
        const state = stateFromStored(savedData2);
        if (pageProfile === null) return state;
        const { name, groups } = pageProfile;
        const same = state.profiles.findIndex((p) => p.name === name && sameGroups(p.groups, groups));
        const index = same >= 0 ? same : state.profiles.findIndex((p) => p.name === name);
        return index < 0 ? state : setActive(state, index);
      },
      holdProfile() {
        holdActive(stateFromStored(savedData2));
      },
      // A puzzle opens with the saved pick and mode, which another tab may have changed since the puzzle before it.
      openPuzzle() {
        made.holdProfile();
        made.showModeOnPage(storedMode(savedData2));
      },
      // An install no earlier version ran on has no colors of the script's in any progress, so it records the start of time. Called before anything else is saved.
      recordLayerOnce() {
        if (savedData2.getData(LAYER_SINCE_KEY) == null) savedData2.setData(LAYER_SINCE_KEY, hasRunBefore(savedData2) ? Date.now() : 0);
      },
      // When the first version with the layer first ran here. When that is not saved, or is no number, no progress counts as older and no color comes off.
      layerSince: () => Number(savedData2.getData(LAYER_SINCE_KEY)),
      addPreloadsOnce() {
        for (const { key, names } of ADDED_PRELOADS) {
          if (savedData2.getData(key) === true) continue;
          const state = made.loadState();
          const added = withAddedPreloads(state, names);
          if (added.profiles.length !== state.profiles.length) {
            made.saveState(added);
            if (made.loadState().profiles.length !== added.profiles.length) continue;
          }
          savedData2.setData(key, true);
        }
      },
      loadGroups: () => activeGroups(made.loadState()),
      /** @param {Mode} next */
      showMode(next) {
        savedData2.setData(MODE_KEY, next);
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
  var VERSION2 = "0.30.76";
  var FEATURES2 = {
    // Without these nothing is kept: the script starts from its preloads, a press of the button lasts until the next puzzle opens, and the editor is off.
    saved: { label: "saved settings", needs: { "Framework.getData": "function", "Framework.setData": "function", "Framework.removeData": "function" } },
    cells: {
      label: "cell coloring",
      needs: {
        "Framework.getApp": "function",
        "app.svgRenderer.renderCellWedge": "function",
        "app.puzzle.cells": "array",
        "app.puzzle.on": "function"
      },
      onSkip: removeLayer
    },
    // Without these the colors an earlier version put on the cells stay in a puzzle's saved progress, as the player's.
    oldColors: {
      label: "old colors in saved puzzles",
      needs: {
        "Framework.getApp": "function",
        "app.act": "function",
        "app.select": "function",
        "app.deselect": "function",
        "app.puzzle.cells": "array",
        "app.puzzle.selectedCells": "array",
        "app.puzzle.redoStack": "array",
        "app.puzzle.saveProgress": "function"
      }
    },
    button: {
      label: "mode button",
      needs: { "Framework.getApp": "function", "Framework.addControlButton": "function", "app.refreshControls": "function" },
      onSkip() {
        closeMenu();
        const button = document.querySelector(BUTTON2);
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
  var scriptGuard2 = createGuard({ script: SCRIPT_ID2, name: SCRIPT_NAME2, version: VERSION2, features: FEATURES2 });
  var pageSession = createSession(scriptGuard2, { version: VERSION2 });
  var startOnApp = (app) => {
    const { editor, dialogs, savedData: savedData2, modeButton, loadGroups } = pageSession;
    followMode(pageSession);
    const openEditor = () => editor.run(() => {
      Framework.closeDialog();
      setTimeout(() => editor.run(() => openDialog(pageSession, app)), 0);
    });
    addSettingsEntry(dialogs, editor, { name: "colorbydigit", content: SCRIPT_NAME2, open: () => openDialog(pageSession, app) });
    pageSession.recordLayerOnce();
    pageSession.mode = storedMode(savedData2);
    if (savesOldMode(savedData2)) savedData2.setData(MODE_KEY, pageSession.mode);
    pageSession.addPreloadsOnce();
    pageSession.holdProfile();
    writeStyle(BOTTOM_ROW_STYLE_ID, BOTTOM_ROW_CSS);
    writeStyle(BUTTON_STYLE_ID, BUTTON_CSS);
    modeButton.run(() => {
      installButton(Framework, app, modeWord(pageSession.mode), cellChips(loadGroups()), paletteKeyColor);
      labelButton(pageSession);
      scriptGuard2.onOff(modeButton, () => {
        labelButton(pageSession);
        redrawMenu();
      });
    });
    modeButton.run(() => listenForButton(pageSession, app, openEditor));
    whenProgressLoaded(pageSession, app, () => redraw(pageSession));
    installCellColoring(pageSession, app);
  };
  launch(SCRIPT_ID2, () => onSudokuPad(() => scriptGuard2.start(startOnApp)));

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
  function offerWelcomeBar({ script, name, about, store: store2, feature, settings, open }) {
    if (feature.off || settings.off || insideMegapack()) return;
    const key = `${script}${WELCOME_BAR_SUFFIX}`;
    if (store2.getData(key) !== null || document.querySelector(`[${HIDDEN}]`)) return;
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
        store2.setData(key, true);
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

  // src/auto-rules-resizer/ids.js
  var CLASS_PREFIX3 = RULES_RESIZER_CLASS_PREFIX;
  var ID = "auto-rules-resizer";
  var FONT_BAR_ID = `${ID}-font`;

  // src/auto-rules-resizer/fit-math.js
  var EDGE_PX = 8;
  var MAX_WIDTH_SHARE = 0.4;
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
    return Math.max(natural, Math.min(edge, maxWidth ?? Math.floor(viewportWidth * MAX_WIDTH_SHARE / scale)));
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
  function autoPaneFit({ natural, widthLimit: limit, ownPx, fits }) {
    if (!fits(limit, ownPx)) return { width: limit, fontPx: autoFontPx((n) => fits(limit, n), ownPx) };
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
    { name: "maxWidth", key: "AutoRulesResizer_maxWidth", floor: RULES_MIN.width, label: "Max auto width", hint: `The widest the automatic fit makes the rules, ${RULES_MIN.width} px or more. Empty: ${Math.round(MAX_WIDTH_SHARE * 100)}% of the window.`, whenEmpty: "auto", inputId: `${ID}-max-width` },
    { name: "maxHeight", key: "AutoRulesResizer_maxHeight", floor: RULES_MIN.height, label: "Max auto height", hint: `The tallest the automatic fit makes the rules, ${RULES_MIN.height} px or more. Empty: no limit.`, whenEmpty: "no limit", inputId: `${ID}-max-height` }
  ].map((limit) => ({ ...limit, fallback: (
    /** @type {number | null} */
    null
  ), read: savedLimit(limit.floor), envelope: { load: loadEnveloped, save: saveEnveloped } }));
  var table = settingsOf(LIMITS, LIMITS.map((limit) => ({ ...limit, read: pastedLimit(limit) })));
  var emptyLimits = () => (
    /** @type {SizeLimits} */
    { ...table.defaults }
  );
  var readLimits = (...args) => (
    /** @type {SizeLimits} */
    table.read(...args)
  );
  var { saveChanged: saveChangedLimits, readers: READERS3, copied: copiedSettings3 } = table;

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
  function fitBase({ rules, container, controls, getStyle, viewport, pageTop, useSpare, boardRight, own, limits }, { home, column, scale, ownPx, ownMaxHeight }, hasSets) {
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
      fits: fitsAt
    });
    fitsAt(width, fontPx);
    if (hasSets && fontPx < ownPx) rules.style.height = `${Math.max(autoRoom, cssSizeOf(rules, getStyle).height)}px`;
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
  function fitRulesPane({ base, topClear, bottomClear, fontOffsetPx, box, withAllSets, ...page }) {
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
    const held = base && sameColumn(base.column, column) ? base : withAllSets((hasSets) => fitBase(page, { home, column, scale, ownPx, ownMaxHeight }, hasSets));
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
    return () => {
      all.remove();
      if (styled) section.setAttribute("style", styled);
      else section?.removeAttribute("style");
    };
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
  var loadSizing = (store2, puzzle) => loadIndexed(store2, SIZING_KIND, puzzle) ?? noSizing();
  function openSizing(store2, puzzle) {
    const sizing = loadSizing(store2, puzzle);
    if (!isDefaultSizing(sizing)) writeSizing(store2, puzzle, sizing);
    return sizing;
  }
  function adoptSizings(store2, storageKeys) {
    if (store2.getData(SIZING_INDEX_KEY) !== null) return;
    const puzzles2 = storageKeys.filter((key) => !isKeptSlot(key)).map((key) => key.includes(SIZING_KEY_PREFIX) ? key.slice(key.indexOf(SIZING_KEY_PREFIX) + SIZING_KEY_PREFIX.length) : "").filter((puzzle) => puzzle !== "" && store2.getData(SIZING_KEY_PREFIX + puzzle) !== null);
    if (puzzles2.length > 0) store2.setData(SIZING_INDEX_KEY, [...new Set(puzzles2)]);
  }
  function writeSizing(store2, puzzle, sizing) {
    saveIndexed(store2, SIZING_KIND, puzzle, { nudgePx: sizing.fontOffsetPx, box: sizing.box });
  }
  var saveSizing = (store2, puzzle, sizing) => isDefaultSizing(sizing) ? forgetIndexed(store2, SIZING_KIND, puzzle) : writeSizing(store2, puzzle, sizing);
  var savePart = (store2, puzzle, part, wanted) => saveSizing(store2, puzzle, { ...loadSizing(store2, puzzle), [part]: wanted[part] });
  function saveBase(store2, now) {
    const { base } = now.applied.box;
    if (!base || base === now.wanted.box.base || !isDragged(now.wanted.box)) return;
    const stored2 = loadSizing(store2, now.puzzle);
    if (!DRAG.every((k) => stored2.box[k] === now.wanted.box[k])) return;
    now.wanted = { ...now.wanted, box: { ...now.wanted.box, base } };
    saveSizing(store2, now.puzzle, { ...stored2, box: now.wanted.box });
  }
  function stepSizing(store2, now, part, change, fit, save = true) {
    const before = now.wanted;
    now.wanted = { ...before, [part]: change(now.applied[part]) };
    const applied = fit();
    if (!applied) {
      now.wanted = before;
      return;
    }
    now.wanted = { ...now.wanted, [part]: applied[part] };
    if (save) savePart(store2, now.puzzle, part, now.wanted);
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
  function panelCss({ panel, colorButton, controlButtons, pressButtons, tray, sliders, sliderRow: sliderRow2, picker, wedgeSlider, fadeSlider }) {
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
      ...sliderCss({ sliderRow: sliderRow2, wedgeSlider, fadeSlider })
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
  var CORNER_CLASS = `${CLASS_PREFIX3}corner`;
  var SHOWN_CLASS = `${CLASS_PREFIX3}shown`;
  var DRAG_CLASS = `${CLASS_PREFIX3}dragging`;
  var HOVER_CLASS = `${CLASS_PREFIX3}hovered`;
  var PANE_PADDING_PX = 16;
  var FONT_BAR_GAP_PX = 1;
  var CORNER_PX = PANE_PADDING_PX;
  var CORNER_CURSOR = { ur: "ne-resize", dl: "sw-resize" };
  var cornerId = (corner) => `${ID}-drag-${corner}`;
  var COPY_ICON = ".rules-copy";
  var TEXT_CLASS = `${CLASS_PREFIX3}text`;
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
    const DIALOG_ID8 = `${CLASS_PREFIX3}dialog`;
    const dialogs = guard.dialogsFor(settingsEntry);
    const limitStore = guard.storeFor(savedMaxSize);
    const snapshotSave3 = () => snapshotStore(limitStore, tableKeys(LIMITS), () => {
      const was = state.limits;
      return () => {
        state.limits = was;
      };
    });
    function openDialog3() {
      const row = ({ name, label, hint: hint2, floor, inputId, whenEmpty }) => `<label for="${inputId}">${label}</label><input type="number" id="${inputId}" min="${floor}" step="1" placeholder="${whenEmpty}" value="${state.limits[name] ?? ""}" style="width:7em"><span>px</span>${refusalSlot(inputId, "grid-column:2/-1;margin-top:-2px")}<small style="grid-column:1/-1;margin:-4px 0 6px">${hint2}</small>`;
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
        prefix: CLASS_PREFIX3,
        name: scriptName,
        detailsPage: "auto-rules-resizer.html",
        version: scriptVersion,
        off: guard.off,
        bodyId: DIALOG_ID8,
        changed: () => changedRows(LIMITS, typedLimits(), state.limits).length > 0 || restored.size > 0,
        snapshot: snapshotSave3,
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
          copied: () => savedMaxSize.runInDialog(() => copiedSettings3(limitStore)),
          readers: READERS3,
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
      body.innerHTML = '<div style="margin:6px 0;display:grid;grid-template-columns:auto auto 1fr;gap:6px 8px;align-items:center">' + LIMITS.map(row).join("") + "</div><small>A corner drag can go past both.</small>";
    }
    return { dialogs, openDialog: openDialog3 };
  }

  // src/auto-rules-resizer/reading-place.js
  var computedStyle = (el) => window.getComputedStyle(el);
  var putBack = /* @__PURE__ */ new WeakMap();
  function placeStillHeld(rules) {
    const last = putBack.get(rules);
    if (!last || Math.abs(rules.scrollTop - last.scrollTop) >= 1) return null;
    const { node, offset } = last.place;
    const length = node.nodeType === window.Node.TEXT_NODE ? (
      /** @type {Text} */
      node.length
    ) : node.childNodes.length;
    return rules.contains(node) && offset <= length ? last.place : null;
  }
  function readingPlace(rules) {
    const held = placeStillHeld(rules);
    if (held) return held;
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
  function keepReadingPlace(rules, kept2) {
    putBack.delete(rules);
    if (!kept2) return;
    if ("scrollTop" in kept2) {
      rules.scrollTop = kept2.scrollTop;
      return;
    }
    const line = lineTop(kept2);
    if (line === null) return;
    rules.scrollTop += (line - (contentTop(rules) - kept2.above)) / paneScale(rules);
    putBack.set(rules, { place: kept2, scrollTop: rules.scrollTop });
  }
  var paneScale = (rules) => rules.offsetWidth > 0 ? rules.getBoundingClientRect().width / rules.offsetWidth : 1;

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
  function runPage2(guard, script) {
    const { features } = guard;
    const { fit: rulesFit, refit: rulesRefit, sets: rulesSets, sizing: savedSizing, savedMaxSize, welcomeBar, settings: settingsEntry } = features;
    const state = { limits: emptyLimits() };
    const sizingStore = guard.storeFor(savedSizing);
    const { dialogs, openDialog: openDialog3 } = createLimitsDialog({ guard, state, rulesFit, savedSizing, savedMaxSize, settingsEntry, name: script.name, version: script.version, fitAgain: () => fitAgain(), restoreSizing: () => restoreSizing() });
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
      const removeSets = rulesSets.run(() => showAllSets(rules, Framework.app.puzzle), () => null);
      if (!removeSets) return measure(false);
      try {
        return measure(true);
      } finally {
        removeSets();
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
        const kept2 = given === void 0 ? readingPlace(rules) : given;
        const { held, saved } = basesHere();
        let own = laidOut;
        if (!own || rulesRefit.off) {
          takeOffFit(rules, controls);
          own = cssSizeOf(rules, computedStyle);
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
          withAllSets: (fit) => withAllSets(rules, fit)
        });
        if (applied) {
          fitted = now.applied = applied;
          if (!now.opening) saveBaseSoon();
          grayFontButtons(applied.fontEnds);
        }
        keepReadingPlace(rules, kept2);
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
      state.limits = savedMaxSize.run(() => readLimits(Framework), emptyLimits);
      addSettingsEntry(dialogs, settingsEntry, { name: "rulesresizer", content: script.name, open: openDialog3 });
      offerWelcomeBar({ script: script.id, name: script.name, store: guard.storeFor(welcomeBar), feature: welcomeBar, settings: settingsEntry, open: openDialog3 });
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
        const kept2 = rules ? readingPlace(rules) : null;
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
          fitPage({ given: kept2, again });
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
  var VERSION3 = "0.7.166";
  var SCRIPT_ID3 = "auto-rules-resizer";
  var SCRIPT_NAME3 = "Auto Rules Resizer";
  var FEATURES3 = {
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
    welcomeBar: welcomeBarFeature(SCRIPT_ID3),
    settings: settingsFeature({ saves: true })
  };
  var scriptGuard3 = createGuard({ script: SCRIPT_ID3, name: SCRIPT_NAME3, version: VERSION3, features: FEATURES3 });
  launch(SCRIPT_ID3, () => onSudokuPad(() => runPage2(scriptGuard3, { id: SCRIPT_ID3, name: SCRIPT_NAME3, version: VERSION3 })));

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
  var SETTING_ROWS3 = [{ name: "color", key: DATA_KEY, fallback: DEFAULT_COLOR, read: (data) => savedHex(data) }];
  var table2 = settingsOf(SETTING_ROWS3);
  var readPageColor = (store2) => table2.read(store2).color;
  var LOCAL_DATA_KEY = `svencodes_${DATA_KEY}`;
  var earlyColor = (storage) => savedHex(storage.getItem(LOCAL_DATA_KEY)) ?? null;
  var { readers: READERS4, copied: copiedSettings4 } = table2;

  // src/dark-page/page-css.js
  var CLASS_PREFIX4 = "dark-page-";
  var STYLE_ID3 = `${CLASS_PREFIX4}style`;
  var BOARD_ID = "svgrenderer";
  var BOARD_CLASS = `${CLASS_PREFIX4}board`;
  var PAGE = `:where(.${BOARD_CLASS}) body:not(#${CLASS_PREFIX4}none)`;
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
  function buildCss2(pageColor) {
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
  var DIALOG_ID3 = `${CLASS_PREFIX4}dialog`;
  var DIALOG_STYLE_ID3 = `${DIALOG_ID3}-style`;
  var INPUT_ID = `${CLASS_PREFIX4}input`;
  var SWATCH_CLASS = `${CLASS_PREFIX4}swatch`;
  var CUSTOM_CLASS = `${CLASS_PREFIX4}custom`;
  var DIALOG_CSS2 = [
    `#${DIALOG_ID3} .${CLASS_PREFIX4}color-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 6px 0; position: relative; }`,
    `#${DIALOG_ID3} .${CLASS_PREFIX4}color-label { display: block; }`,
    `#${DIALOG_ID3} .${CLASS_PREFIX4}custom-wrap { position: relative; display: inline-block; }`,
    `#${DIALOG_ID3} .${CLASS_PREFIX4}custom-wrap:focus-within { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px; border-radius: 8px; }`,
    `#${DIALOG_ID3} .${SWATCH_CLASS} { width: 36px; height: 36px; padding: 0; border: 2px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; cursor: pointer; }`,
    `#${DIALOG_ID3} .${CUSTOM_CLASS} { display: block; box-sizing: border-box; height: 36px; padding: 0 10px; line-height: 32px; border: 2px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; background: #fff; color: #222; font-size: 14px; }`,
    `#${DIALOG_ID3} .${SWATCH_CLASS}[aria-pressed="true"], #${DIALOG_ID3} .${CUSTOM_CLASS}[data-marked="true"] { border-color: ${SUDOKUPAD_PURPLE}; box-shadow: 0 0 0 2px #fff, 0 0 0 4px ${SUDOKUPAD_PURPLE}; }`,
    `#${DIALOG_ID3} #${INPUT_ID} { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; opacity: 0; cursor: pointer; }`
  ].join("\n");
  function createColorDialog({ guard, script, dialogs, entry, feature, store: store2, page }) {
    const snapshotSave3 = () => snapshotStore(store2, tableKeys(SETTING_ROWS3));
    return function openDialog3() {
      let picked = page.color();
      let restored = false;
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX4,
        name: script.name,
        detailsPage: "dark-page.html",
        version: script.version,
        off: guard.off,
        bodyId: DIALOG_ID3,
        styleId: DIALOG_STYLE_ID3,
        css: DIALOG_CSS2,
        changed: () => restored || picked !== page.color(),
        // However the dialog closes, the page goes back to the saved color; a Save has already made the pick the saved one.
        onClosed: () => page.show(page.color()),
        snapshot: snapshotSave3,
        feature: entry,
        save: () => page.save(picked),
        copyPaste: {
          copied: () => feature.runInDialog(() => copiedSettings4(store2)),
          readers: READERS4,
          // The draft takes the paste only once it is saved, so a paste that failed leaves the dialog showing what it showed.
          apply: (values) => {
            if (!(DATA_KEY in values)) return;
            page.save(values[DATA_KEY]);
            show(page.color());
          }
        },
        restore: () => {
          restored = true;
          show(DEFAULT_COLOR);
        }
      });
      if (!body) return;
      const swatches = PAGE_SWATCHES.map((swatch) => `<button type="button" class="${SWATCH_CLASS}" data-color="${swatch.color}" title="${swatch.name}" aria-label="${swatch.name}" style="background-color: ${swatch.color}"></button>`).join("");
      body.innerHTML = `<label class="${CLASS_PREFIX4}color-label" for="${INPUT_ID}">Page color</label><div class="${CLASS_PREFIX4}color-row">${swatches}<span class="${CLASS_PREFIX4}custom-wrap"><span class="${CUSTOM_CLASS}">Custom\u2026</span><input type="color" id="${INPUT_ID}" value="${picked}"></span></div>`;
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
  function runPage3(guard, script) {
    const { savedPageColor, settings: settingsEntry } = guard.features;
    let pageColor = DEFAULT_COLOR;
    try {
      pageColor = earlyColor(window.localStorage) || DEFAULT_COLOR;
    } catch (e) {
    }
    const style = document.createElement("style");
    style.id = STYLE_ID3;
    style.textContent = buildCss2(pageColor);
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
      saveTable(savedColorStore, SETTING_ROWS3, { color });
      pageColor = color;
      style.textContent = buildCss2(pageColor);
    }
    const dialogs = guard.dialogsFor(settingsEntry);
    const openDialog3 = createColorDialog({
      guard,
      script,
      dialogs,
      entry: settingsEntry,
      feature: savedPageColor,
      store: savedColorStore,
      page: { color: () => pageColor, show: (color) => {
        style.textContent = buildCss2(color);
      }, save: saveColor }
    });
    function start() {
      guard.probe({ roots: { Framework } });
      const saved = savedPageColor.run(() => readPageColor(Framework), () => pageColor);
      if (saved !== pageColor) {
        pageColor = saved;
        style.textContent = buildCss2(pageColor);
      }
      const addEntry = () => addSettingsEntry(dialogs, settingsEntry, { name: "darkpage", content: script.name, open: openDialog3 });
      if (typeof Framework.getApp !== "function") return addEntry();
      return Framework.getApp().then(addEntry);
    }
    onDocumentReady(() => onSudokuPad(guard.catchStartup(start)));
  }

  // src/dark-page/dark-page.js
  var VERSION4 = "0.7.144";
  var SCRIPT_ID4 = "dark-page";
  var SCRIPT_NAME4 = "Dark Page";
  var FEATURES4 = {
    savedPageColor: { label: "saved color", needs: { "Framework.getData": "function" } },
    settings: settingsFeature({ saves: true })
  };
  var scriptGuard4 = createGuard({ script: SCRIPT_ID4, name: SCRIPT_NAME4, version: VERSION4, features: FEATURES4 });
  launch(SCRIPT_ID4, () => inBrowser(() => runPage3(scriptGuard4, { name: SCRIPT_NAME4, version: VERSION4 })));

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
  function lockBoard(guarded, feature, doc = document) {
    limitRightDrag(guarded, feature, () => true);
    doc.documentElement.setAttribute(LOCK_ATTRIBUTE, "");
    guarded.onSkip(() => doc.documentElement.removeAttribute(LOCK_ATTRIBUTE));
  }

  // lib/dialog-rows.js
  var small = (hint2) => hint2 ? `<small>${hint2}</small>` : "";
  var switchRow = (prefix, { id, label, hint: hint2 }) => `<label class="${prefix}option"><input type="checkbox" class="${SWITCH_CLASS}" data-option="${id}"><span>${label}${small(hint2)}</span></label>`;
  var rangeRow = (prefix, { name, label, hint: hint2, range: { min, max, step } }) => `<div class="${prefix}option"><label class="${prefix}choice"><span>${label}</span><input type="range" class="${prefix}range" data-option="${name}" min="${min}" max="${max}" step="${step}"><output data-readout="${name}"></output></label>${small(hint2)}</div>`;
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
  var SCRIPT_ID5 = "large-puzzle-tools";
  var SCRIPT_NAME5 = "Large Puzzle Tools";
  var CLASS_PREFIX5 = "large-puzzle-tools-";
  var TILED_ATTR = "data-large-puzzle-tools-tiled";
  var TILES_ID = `${CLASS_PREFIX5}tiles`;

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
  var EDGE_PX2 = 8;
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
      [side]: `${EDGE_PX2}px`,
      [edge]: edge === "top" ? `${topBarBottom + EDGE_PX2}px` : `${EDGE_PX2}px`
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
  var { read: readOptions, readers: READERS5, copied: copiedSettings5, pasted: pastedOptions } = optionsTable;

  // src/large-puzzle-tools/dialog.js
  var DIALOG_ID4 = `${CLASS_PREFIX5}dialog`;
  var DIALOG_STYLE_ID4 = `${DIALOG_ID4}-style`;
  var NOTE_ATTRIBUTE = "data-large-puzzle-note";
  var MINIMAP_ROWS = [MINIMAP_CORNER, MINIMAP_SIZE];
  var DIALOG_CSS3 = [`#${DIALOG_ID4} p { margin: 6px 0; }`, hiddenRowRule(`#${DIALOG_ID4}`, CLASS_PREFIX5), ...rowRules(`#${DIALOG_ID4}`, CLASS_PREFIX5)].join("\n");
  var CORNER_LABELS = { "bottom-left": "Bottom left", "bottom-right": "Bottom right", "top-left": "Top left", "top-right": "Top right" };
  var SWITCHES = [SPEED_FIXES, WHEEL_MOVES, MINIMAP];
  var BODY = `<p ${NOTE_ATTRIBUTE}></p>` + switchRow(CLASS_PREFIX5, { id: SPEED_FIXES, label: "Speed fixes", hint: "Very large puzzles open and check faster." }) + switchRow(CLASS_PREFIX5, { id: WHEEL_MOVES, label: "Two-finger scroll moves the board", hint: "When zoomed in, a touchpad scroll or a mouse wheel moves the board, and a pinch or Ctrl+wheel zooms it." }) + switchRow(CLASS_PREFIX5, { id: MINIMAP, label: "Minimap when zoomed in", hint: "Shows a small copy of the board. Press it to move there." }) + choiceRow(CLASS_PREFIX5, MINIMAP_CORNER, "Corner", MINIMAP_CORNERS.map((corner) => [corner, CORNER_LABELS[corner]])) + rangeRow(CLASS_PREFIX5, { name: MINIMAP_SIZE, label: "Minimap size", hint: "It shrinks to fit a small window.", range: MINIMAP_SIZE_RANGE });
  function createDialog2({ guard, script, dialogs, entry, saved, store: store2, setting, largePuzzleOn, options, applyOptions }) {
    return function openDialog3() {
      const { draft, changed, snapshot, save, restore, copyPaste } = settingsDraft({ table: optionsTable, store: store2, current: options, apply: applyOptions, show: (name) => showDraft(name), runInDialog: (read) => saved.runInDialog(read) });
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX5,
        name: script.name,
        detailsPage: "large-puzzle-tools.html",
        version: script.version,
        off: guard.off,
        bodyId: DIALOG_ID4,
        styleId: DIALOG_STYLE_ID4,
        css: DIALOG_CSS3,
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
        if (name === MINIMAP) MINIMAP_ROWS.forEach((row) => field(row).closest(`.${CLASS_PREFIX5}option`).classList.toggle(hiddenRowClass(CLASS_PREFIX5), !draft[MINIMAP]));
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

  // src/large-puzzle-tools/minimap-frame.js
  var CELL_LINES = ".cell-grid";
  var PLAY_LAYERS = ["cell-colors", ...SOLVER_LAYER_IDS, PEN_HINT_LAYER_ID].map((id) => `#${id}`).join(", ");
  var PLAY_PROPS = ["normal", "centre", "corner", "colour"];
  var SCANLESS_LAYERS = `${PLAY_LAYERS}, #cell-givens, #fog-fogcover`;
  var NO_MARGINS = [0, 0, 0, 0];
  var gridOfPuzzle = () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols, cell: SvgRenderer.CellSize });
  var boardSvg = () => Framework.app.svgRenderer.getElem();
  var areaOfCell = ({ row, col }) => ({ left: col, top: row, right: col + 1, bottom: row + 1 });
  var areaOfElement = (element2) => cellsOf(
    /** @type {SVGGraphicsElement} */
    element2.getBBox(),
    SvgRenderer.CellSize
  );
  var regionAreas = () => (Framework.app.puzzle.currentPuzzle?.cages ?? []).flatMap((cage) => cage.type === "region" ? cage.parsedCells ?? [] : []).map(areaOfCell);
  function areasOfPlay(cell) {
    const lines = Object.entries(cell.childElems).filter(([name]) => name.startsWith("cell-pen ")).map(([, element2]) => element2).filter((element2) => {
      const { width, height } = element2.getBBox();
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
      const seen2 = await scanBoard(
        text,
        { ...grid, cellPx: SCAN_CELL_PX, margins, omit: `${CELL_LINES}, ${PLAY_LAYERS}`, atLeastGrid: false },
        ({ bounds, view, scale }) => Number.isFinite(bounds[0]) ? [cellsOf(frameOfPixels(bounds, view, scale), grid.cell)] : []
      );
      const pictures = [...boardSvg().querySelectorAll("image")].filter((image) => !image.closest("defs"));
      const areas = [...regions, ...seen2, ...pictures.map(areaOfElement)];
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
  var MINIMAP_ID = `${CLASS_PREFIX5}minimap`;
  var MINIMAP_STYLE_ID = `${MINIMAP_ID}-style`;
  var REDRAW_WAIT_MS = 500;
  var SVG_REQUEST_PX = 96;
  var MAP_Z_INDEX = 20;
  var KEPT_EVENTS = ["pointermove", "pointerup", "mousedown", "touchstart", "touchend", "click", "dblclick", "contextmenu", "wheel"];
  var CSS = `
#${MINIMAP_ID} { position: fixed; z-index: ${MAP_Z_INDEX}; box-sizing: content-box; background: #fff; border: ${BORDER_PX}px solid #555; box-shadow: 0 1px 6px rgba(0, 0, 0, 0.35); cursor: crosshair; touch-action: none; user-select: none; overflow: hidden; }
#${MINIMAP_ID}[hidden] { display: none; }
#${MINIMAP_ID} canvas { display: block; }
#${MINIMAP_ID} .${CLASS_PREFIX5}minimap-box { position: absolute; box-sizing: border-box; border: 2px solid #d02020; background: rgba(208, 32, 32, 0.12); pointer-events: none; }`;
  var windowArea = () => ({ left: 0, top: Math.max(0, document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0), right: window.innerWidth, bottom: window.innerHeight });
  var styleKey = () => `${UI_TWEAKS_STYLE_IDS.map((id) => document.getElementById(id)?.textContent ?? "").join("|")}|${document.getElementById(HALO_LAYER_ID) ? "halo" : ""}`;
  var boardView = () => {
    const view = boardSvg().viewBox.baseVal;
    return { svgRect: rectOf(boardSvg()), viewBox: { x: view.x, y: view.y, width: view.width, height: view.height } };
  };
  var rectOf = (element2) => {
    const { left, top, right, bottom } = element2.getBoundingClientRect();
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
    let looked2 = false;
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
      const gap = 2 * (EDGE_PX2 + BORDER_PX);
      size = mapSize(mapFrame.current(), options().minimapSize, { width: area.right - area.left - gap, height: area.bottom - area.top - gap });
      const sizeKey = `${size.width}x${size.height}`;
      Object.assign(root.style, { left: "", right: "", top: "", bottom: "", width: `${size.width}px`, height: `${size.height}px` }, cornerStyle(options().minimapCorner, area.top));
      if (sizeKey === drawnSize) return false;
      drawnSize = sizeKey;
      canvas.width = size.width;
      canvas.height = size.height;
      return true;
    }
    async function redraw2() {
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
        looked2 = true;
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
      timer = setTimeout(feature.bind(redraw2), atOnce ? 0 : REDRAW_WAIT_MS);
    }
    function moveBox() {
      if (placeMap() && pictured) {
        atOnce = true;
        schedule();
      }
      const geometry = { ...boardView(), frame: mapFrame.current(), size };
      held = { geometry, pan: [...largePuzzle().panPos] };
      const place2 = boxOf(geometry, viewRoom());
      box.hidden = !place2.width;
      Object.assign(box.style, { left: `${place2.left}px`, top: `${place2.top}px`, width: `${place2.width}px`, height: `${place2.height}px` });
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
      box.className = `${CLASS_PREFIX5}minimap-box`;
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
      const parts = looked2 ? [GRID_LABELS_GROUP_ID, GRID_LABELS_NUMBERS_ID].map((id) => (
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
    for (let element2 = target; element2 && element2 !== boundary; element2 = element2.parentElement) {
      const { overflowY } = window.getComputedStyle(element2);
      if ((overflowY === "auto" || overflowY === "scroll") && element2.scrollHeight > element2.clientHeight) return true;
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

  // src/large-puzzle-tools/mark-tiles.js
  var SVG_NS2 = "http://www.w3.org/2000/svg";
  var TILE_CELLS = 14;
  var STYLE_ID4 = `${TILES_ID}-style`;
  var MARK_CLASS = `${CLASS_PREFIX5}mark`;
  var HALO_CLASS = `${CLASS_PREFIX5}mark-halo`;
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
  var kindOf2 = (element2) => {
    const own = `${element2.tagName}|${element2.getAttribute("class") ?? ""}|${element2.getAttribute("data-count") ?? ""}|${element2.getAttribute("data-val") ?? ""}`;
    const mark = element2.parentElement;
    return mark?.tagName === "text" ? `${own}|${mark.getAttribute("data-count") ?? ""}` : own;
  };
  var signatureOf = (mark) => `${mark.getAttribute("x")}|${mark.getAttribute("y")}|${mark.getAttribute("class")}|${mark.getAttribute("style")}|${mark.getAttribute("data-count")}|${mark.getAttribute("data-val")}|${mark.innerHTML}`;
  var styleText = (element2) => {
    const computed = window.getComputedStyle(element2);
    return COPIED_STYLES.map((name) => `${name}:${computed.getPropertyValue(name)}`).join(";");
  };
  function createMarkTiles(guard, source) {
    const { markTiles: feature } = guard.features;
    let active = false;
    let layer2 = null;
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
    const markOf2 = (node) => {
      let at = node;
      while (at && !isMark(at)) at = at.parentNode;
      return at;
    };
    const wanted = () => Boolean(source.isOn()) && needsTiles(source.grid());
    function readStyle(element2) {
      const off = element2.closest(`[${TILED_ATTR}]`);
      off?.removeAttribute(TILED_ATTR);
      const read = styleText(element2);
      off?.setAttribute(TILED_ATTR, "");
      return read;
    }
    function styleOf(element2) {
      const key = kindOf2(element2);
      const known = styles.get(key);
      if (known !== void 0) return known;
      const read = readStyle(element2);
      styles.set(key, read);
      samples.set(key, element2);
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
        const probe = group.appendChild(document.createElementNS(SVG_NS2, "text"));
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
        layer2.getBoundingClientRect()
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
      document.createElementNS(SVG_NS2, "svg");
      tile.setAttribute("class", `${CLASS_PREFIX5}tile`);
      const halo = tile.appendChild(document.createElementNS(SVG_NS2, "g"));
      halo.setAttribute("data-halo-layer", "");
      halo.setAttribute("aria-hidden", "true");
      for (
        const [parent, attribute, ids] of
        /** @type {[Element, string, string[]][]} */
        [[halo, "data-halo", HALO_GROUP_ORDER], [tile, "data-group", MARK_GROUPS]]
      ) {
        for (const id of ids) {
          const group = parent.appendChild(document.createElementNS(SVG_NS2, "g"));
          group.setAttribute(attribute, id);
        }
      }
      setHaloOpacity(tile);
      tiles.set(key, tile);
      placeTile(key, tile);
      layer2.append(tile);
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
          const mark = markOf2(record.target);
          if (mark) dirty.add(mark);
        } else if (record.type === "characterData") {
          const mark = markOf2(record.target);
          if (mark) dirty.add(mark);
        } else {
          for (const node of record.removedNodes) if (copies.has(node)) dropMark(node);
          for (const node of record.addedNodes) if (isMark(node)) dirty.add(node);
          if (!groups.includes(record.target)) {
            const mark = markOf2(record.target);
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
      writeStyle(STYLE_ID4, TILES_CSS);
      layer2 = document.createElement("div");
      layer2.id = TILES_ID;
      source.board().after(layer2);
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
      layer2?.remove();
      layer2 = null;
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
        if (active && (!wanted() || current.some((group, i) => group !== groups[i]) || layer2?.previousElementSibling !== board)) deactivate();
        if (!active && wanted()) activate();
        else if (active && restyleHalo()) copyMarks([...copies.keys()].filter((mark) => mark.isConnected));
      });
    }
    function haloPicture() {
      if (!active || !haloLook) return null;
      const all = document.createElementNS(SVG_NS2, "g");
      all.setAttribute("opacity", String(haloLook.opacity));
      for (const id of HALO_GROUP_ORDER) {
        if (!haloLook.groups[id]) continue;
        const group = all.appendChild(document.createElementNS(SVG_NS2, "g"));
        group.setAttribute("opacity", String(haloLook.groups[id].opacity));
        for (const tile of tiles.values()) for (const halo of tile.querySelectorAll(`[data-halo="${id}"] > *`)) group.append(halo.cloneNode(true));
      }
      return all;
    }
    const elementsByKind = () => {
      const found = /* @__PURE__ */ new Map();
      for (const group of groups) for (const element2 of group.querySelectorAll("*")) if (!found.has(kindOf2(element2))) found.set(kindOf2(element2), element2);
      return found;
    };
    function pageStyleChanged() {
      clearTimeout(timer);
      timer = window.setTimeout(feature.bind(() => {
        if (!active) return;
        const haloChanged = restyleHalo();
        let differs = false;
        let onBoard2 = null;
        for (const [key, held] of [...samples]) {
          const sample = held.isConnected && kindOf2(held) === key ? held : (onBoard2 ??= elementsByKind()).get(key);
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
      const place2 = feature.bind(() => {
        if (active && wanted()) placeLayer();
        else refresh();
      });
      new window.MutationObserver(place2).observe(source.board(), { attributes: true, attributeFilter: ["style", "viewBox"] });
      new window.MutationObserver(feature.bind(refresh)).observe(source.board(), { childList: true });
      new window.MutationObserver(feature.bind(pageStyleChanged)).observe(document.body, { attributes: true, attributeFilter: ["class"] });
      watchPageStyles(feature.bind(() => {
        if (active && !document.getElementById(STYLE_ID4)) writeStyle(STYLE_ID4, TILES_CSS);
        pageStyleChanged();
      }));
      window.addEventListener("resize", place2);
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
  function runPage4(guard, script) {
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
    const openDialog3 = createDialog2({ guard, script, dialogs, entry: settingsEntry, saved, store: savedStore, setting: firstRun, largePuzzleOn, options: () => options, applyOptions });
    const turnOnOnce = () => firstRun.run(() => {
      if (!turnsOnNow(marker.getData(TURNED_ON_KEY))) return;
      Framework.setSetting(LARGE_PUZZLE, true);
      Framework.saveSettings();
      marker.setData(TURNED_ON_KEY, true);
    });
    const offerBar = () => offerWelcomeBar({
      script: SCRIPT_ID5,
      name: script.name,
      // A solver who turned the setting off before answering the bar is not told that it is on.
      about: firstRun.run(largePuzzleOn, () => false) ? { line: WELCOME_LINE } : void 0,
      store: guard.storeFor(welcomeBar),
      feature: welcomeBar,
      settings: settingsEntry,
      open: openDialog3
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
      addSettingsEntry(dialogs, settingsEntry, { name: "largepuzzletools", content: script.name, open: openDialog3 });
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
  var VERSION5 = "0.1.51";
  var FEATURES5 = {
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
    welcomeBar: welcomeBarFeature(SCRIPT_ID5),
    settings: settingsFeature()
  };
  var scriptGuard5 = createGuard({ script: SCRIPT_ID5, name: SCRIPT_NAME5, version: VERSION5, features: FEATURES5 });
  launch(SCRIPT_ID5, () => onSudokuPad(() => runPage4(scriptGuard5, { name: SCRIPT_NAME5, version: VERSION5 })));

  // src/logic-masters-list-tools/site.js
  var PORTAL = "/Raetselportal/";
  var ORIGIN = "https://logic-masters.de";
  var OBSERVATION_KEY = "beobachtung";
  var OBSERVATION_LIST = { name: "Observation list", url: `${PORTAL}Suche/erweitert.php?suchliste=${OBSERVATION_KEY}` };
  var SEARCH_PAGE = "Suche/erweitert.php";
  var OVERVIEW_PAGE = "Statistik/uebersicht.php";
  var PUZZLE_PAGE = "Raetsel/zeigen.php";
  var LIST_PAGE = "Einstellungen/listen.php";
  var puzzleUrl = (id) => `${PORTAL}${PUZZLE_PAGE}?id=${encodeURIComponent(id)}`;
  var listActionUrl = (list, id, action) => `${PORTAL}${LIST_PAGE}?list=${list}&id=${encodeURIComponent(id)}&aktion=${action}`;
  var ignoreUrl = (id) => listActionUrl("ignoriert", id, "add");
  var stopObservingUrl = (id) => listActionUrl(OBSERVATION_KEY, id, "delete");
  var puzzles = (count) => `${count} solved puzzle${count === 1 ? "" : "s"}`;
  function isObservationPage({ pathname, search }) {
    const params = new URLSearchParams(search);
    const shows2 = (page, name) => pathname === PORTAL + page && params.get(name) === OBSERVATION_KEY;
    return shows2(SEARCH_PAGE, "suchliste") || shows2(OVERVIEW_PAGE, "suchliste") || shows2(LIST_PAGE, "list");
  }
  function overviewUrl(searchUrl) {
    const url = new URL(searchUrl, ORIGIN);
    if (!url.pathname.endsWith(PORTAL + SEARCH_PAGE)) throw new Error(`${searchUrl} is not an extended search address`);
    url.pathname = PORTAL + OVERVIEW_PAGE;
    return url.pathname + url.search;
  }
  function parseOverview(html) {
    const found = [];
    for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
      const kind = /class="rp_uebersicht_(\w+)"/.exec(tag);
      const id = /href="[^"]*zeigen\.php\?id=([^"&]+)/.exec(tag);
      if (kind && id) found.push({ id: id[1], kind: kind[1] });
    }
    return found;
  }
  var idsOfKinds = (links, ...kinds) => links.filter((link) => kinds.includes(link.kind)).map((link) => link.id);
  function pickPuzzle(candidates, offered, current, random = Math.random) {
    if (candidates.length === 0) return null;
    if (candidates.every((puzzle) => puzzle === current)) return { only: true };
    let pool = candidates.filter((puzzle) => !offered.includes(puzzle));
    let kept2 = offered;
    if (pool.length === 0) {
      pool = candidates.filter((puzzle) => puzzle !== current);
      kept2 = [];
    }
    const id = pool[Math.floor(random() * pool.length)];
    return { only: false, id, offered: [...kept2, id] };
  }

  // src/logic-masters-list-tools/lists.js
  var RANDOMS_KEY = "lm-list-tools:randoms";
  var DEFAULT_KEY = "lm-list-tools:default";
  var OFFERED_KEY = "lm-list-tools:offered:";
  var savedRandoms = (storage) => {
    const raw = storage.getItem(RANDOMS_KEY);
    return raw === null ? [] : JSON.parse(raw);
  };
  function allLists(storage) {
    const saved = savedRandoms(storage);
    return saved.some((list) => list.url === OBSERVATION_LIST.url) ? saved : [OBSERVATION_LIST, ...saved];
  }
  var saveLists = (storage, lists) => storage.setItem(RANDOMS_KEY, JSON.stringify(lists));
  function searchKey(searchUrl) {
    const url = new URL(searchUrl, ORIGIN);
    for (const name of ["sort", "start", "lang"]) url.searchParams.delete(name);
    url.searchParams.sort();
    return url.pathname + url.search;
  }
  var savedAs = (storage, searchUrl) => allLists(storage).find((list) => searchKey(list.url) === searchKey(searchUrl));
  var cleanName2 = (lists, name) => {
    const clean = String(name).trim();
    if (!clean) throw new Error("Give the list a name");
    if (lists.some((list) => list.name === clean)) throw new Error(`A list is already named "${clean}"`);
    return clean;
  };
  function addList(storage, name, address) {
    const text = String(address).trim();
    if (!text) throw new Error("An empty link is not an extended search address");
    const url = new URL(text, ORIGIN);
    overviewUrl(url.href);
    const saved = savedAs(storage, url.pathname + url.search);
    if (saved) throw new Error(`Already saved as "${saved.name}"`);
    const lists = allLists(storage);
    saveLists(storage, [...lists, { name: cleanName2(lists, name), url: url.pathname + url.search }]);
  }
  var indexOfList = (lists, { name, url }) => {
    const at = lists.findIndex((list) => list.name === name && list.url === url);
    if (at < 0) throw new Error(`"${name}" is no longer saved`);
    return at;
  };
  function renameList(storage, list, name) {
    const lists = allLists(storage);
    const at = indexOfList(lists, list);
    const clean = cleanName2(lists.filter((_, i) => i !== at), name);
    saveLists(storage, lists.map((other, i) => i === at ? { name: clean, url: other.url } : other));
    return { name: clean, url: list.url };
  }
  function moveList(storage, list, step) {
    const lists = [...allLists(storage)];
    const at = indexOfList(lists, list);
    const to = at + step;
    if (to < 0 || to >= lists.length) return;
    [lists[at], lists[to]] = [lists[to], lists[at]];
    saveLists(storage, lists);
  }
  function defaultList(storage) {
    const lists = allLists(storage);
    const url = storage.getItem(DEFAULT_KEY);
    return lists.find((list) => list.url === url) || lists.find((list) => list.url === OBSERVATION_LIST.url);
  }
  var setDefault = (storage, url) => storage.setItem(DEFAULT_KEY, url);
  function removeList(storage, list) {
    if (list.url === OBSERVATION_LIST.url) throw new Error("The observation list cannot be removed");
    const lists = allLists(storage);
    const at = indexOfList(lists, list);
    if (storage.getItem(DEFAULT_KEY) === list.url) setDefault(storage, OBSERVATION_LIST.url);
    saveLists(storage, lists.filter((_, i) => i !== at));
  }
  var offeredIn = (storage, url) => JSON.parse(storage.getItem(OFFERED_KEY + url) || "[]");

  // src/logic-masters-list-tools/requests.js
  var OPENED_KEY = "lm-list-tools:opened";
  var UNOBSERVE_GAP_MS = 2e3;
  var REQUEST_TIMEOUT_MS = 20 * 1e3;
  var NOTHING_UNSOLVED = "Nothing unsolved here";
  var ONLY_ONE_LEFT = "This is the only one left";
  function openedIn(storage) {
    try {
      const opened2 = JSON.parse(storage.getItem(OPENED_KEY) || "{}");
      return opened2 && typeof opened2 === "object" && !Array.isArray(opened2) ? opened2 : {};
    } catch {
      return {};
    }
  }
  var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  var LOGIN_BOX = /type\s*=\s*["']?password/i;
  async function request(url) {
    const response = await fetch(url, { credentials: "same-origin", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (LOGIN_BOX.test(await response.clone().text())) throw new Error("the site shows its login box (logged in?)");
    return response;
  }
  async function overviewOf(url) {
    const response = await request(url);
    const wanted = new URL(url, ORIGIN).pathname;
    if (new URL(response.url).pathname !== wanted) throw new Error(`sent to ${new URL(response.url).pathname} instead of the overview (logged in?)`);
    return parseOverview(await response.text());
  }
  async function pickFor(searchUrl, current, skip) {
    const candidates = idsOfKinds(await overviewOf(overviewUrl(searchUrl)), "notsolved").filter((id) => id !== skip);
    const picked = pickPuzzle(candidates, offeredIn(sessionStorage, searchUrl), current);
    if (!picked) return { message: NOTHING_UNSOLVED };
    if (!("id" in picked)) return { message: ONLY_ONE_LEFT };
    sessionStorage.setItem(OFFERED_KEY + searchUrl, JSON.stringify(picked.offered));
    sessionStorage.setItem(OPENED_KEY, JSON.stringify({ ...openedIn(sessionStorage), [picked.id]: searchUrl }));
    return { address: puzzleUrl(picked.id) };
  }
  async function goToRandom(searchUrl, current, skip) {
    const picked = await pickFor(searchUrl, current, skip);
    if ("message" in picked) return picked.message;
    location.assign(picked.address);
    return void 0;
  }
  async function unobserveSolved(report) {
    const ids = idsOfKinds(await overviewOf(overviewUrl(OBSERVATION_LIST.url)), "solved", "bewmiss");
    if (ids.length === 0) return "No solved puzzles to remove";
    if (!window.confirm(`Remove ${puzzles(ids.length)} from your observation list?`)) return void 0;
    let removed = 0;
    for (const id of ids) {
      if (removed > 0) await sleep(UNOBSERVE_GAP_MS);
      try {
        await request(stopObservingUrl(id));
      } catch (error) {
        return `Removed ${removed} of ${ids.length}, then stopped: ${error.message}`;
      }
      removed++;
      report(`Removing... ${removed} of ${ids.length}`);
    }
    return `Removed ${puzzles(removed)}`;
  }

  // src/logic-masters-list-tools/controls.js
  var UNOBSERVE_LABEL = "Unobserve all solveds";
  var ADD_LABEL = "+ Add this search";
  var DIALOG_TITLE = "Manage lists";
  var CSS2 = `
  .lm-lt-button { box-sizing: border-box; margin: 0; font: bold 12px sans-serif; line-height: 16px; color: #000; background: #fff; border: 1px solid #000; border-radius: 5px; padding: 5px 10px; cursor: pointer; text-align: center; }
  .lm-lt-button.lm-lt-current { background: #ccf; }
  .lm-lt-button:hover:not(:disabled) { background: #88f; }
  .lm-lt-button:disabled { color: #888; cursor: default; }
  .lm-lt-shadow { box-shadow: 5px 5px 10px #000; }
  .lm-lt-row { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
  .lm-lt-box { box-sizing: border-box; display: flex; flex-direction: column; align-items: stretch; gap: 5px; padding: 8px 10px 10px; font: 12px sans-serif; color: #000; background: #fff; border: 1px solid #000; border-radius: 5px; box-shadow: 5px 5px 10px #000; overflow-y: auto; }
  .lm-lt-title { margin: 0 0 3px; padding: 0; font: bold 15px sans-serif; text-align: center; color: #000; }
  .lm-lt-separator { flex: none; border-top: 1px solid #000; margin: 3px 0; }
  .lm-lt-hint { font-size: 11px; font-style: italic; color: #555; text-align: center; }
  .lm-lt-input { box-sizing: border-box; min-width: 0; margin: 0; font: 12px sans-serif; color: #000; background: #fff; border: 1px solid #000; border-radius: 3px; padding: 4px 6px; }
  .lm-lt-dialog::backdrop { background: rgba(0, 0, 0, 0.4); }
  .lm-lt-dialog { border-color: #ccc; border-radius: 8px; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.25); padding: 12px 14px 14px; }
  .lm-lt-dialog .lm-lt-input { border-color: #bbc; }
  .lm-lt-dialog .lm-lt-separator { border-top-color: #ddd; }
  .lm-lt-button.lm-lt-primary { color: #fff; background: #3557b7; border-color: #3557b7; }
  .lm-lt-button.lm-lt-primary:hover:not(:disabled) { background: #2a4596; }
`;
  function makeButton(label, id, extra = "") {
    const button = element("button", { type: "button", textContent: label, className: `lm-lt-button ${extra}`.trim() });
    if (id) button.id = id;
    return button;
  }
  var menuBusy = (menu) => Boolean(menu.querySelector(".lm-list-tools-random:disabled"));
  async function withStatus(button, label, work) {
    button.disabled = true;
    let shown;
    try {
      shown = await work((text) => {
        button.textContent = text;
      });
    } catch (error) {
      shown = `${label}: ${error.message}`;
    }
    button.textContent = shown === void 0 ? label : shown;
    button.disabled = false;
  }
  function readLists() {
    try {
      return { lists: allLists(localStorage), current: defaultList(localStorage) };
    } catch (error) {
      return { lists: [OBSERVATION_LIST], current: OBSERVATION_LIST, unreadable: `Saved lists unreadable: ${error.message}` };
    }
  }
  var permanentLink = () => (
    /** @type {HTMLAnchorElement | null} */
    document.querySelector('.rp_permalink a[href*="erweitert.php"]')
  );
  function searchOnPage() {
    const link = permanentLink();
    if (!link) return null;
    const url = new URL(link.href, location.href);
    return url.pathname + url.search;
  }
  var runRandom = (button, label, url) => withStatus(button, label, () => goToRandom(url, null, null));
  var mainLabel = (list = readLists().current) => `Random: ${list.name}`;
  function relabelMain() {
    const main = (
      /** @type {HTMLButtonElement | null} */
      document.querySelector("#lm-list-tools-button")
    );
    if (main && !main.disabled) main.textContent = mainLabel();
  }
  var pressesEnter = (event) => event.key === "Enter" && !event.repeat;
  function ignoreHeldEnter(event) {
    if (event.key === "Enter" && event.repeat) event.preventDefault();
  }
  function addSlot(menu) {
    const slot = element("div", { className: "lm-list-tools-add" });
    slot.style.cssText = "display: flex; flex-direction: column; gap: 4px;";
    const disabled = (label, hint2) => {
      const button = makeButton(label);
      button.disabled = true;
      slot.replaceChildren(button);
      if (hint2) slot.append(element("div", { className: "lm-lt-hint", textContent: hint2 }));
      return slot;
    };
    const url = searchOnPage();
    if (url === null) return disabled(ADD_LABEL, "Open a search to add it.");
    const { unreadable } = readLists();
    if (unreadable) return disabled(ADD_LABEL);
    const saved = savedAs(localStorage, url);
    if (saved) return disabled(`Saved as "${saved.name}"`);
    const add = makeButton(ADD_LABEL);
    add.addEventListener("click", () => {
      const name = element("input", { type: "text", className: "lm-lt-input", placeholder: "Name" });
      name.setAttribute("aria-label", "Name for this search");
      name.style.flex = "1";
      const save = makeButton("Save");
      const failure = element("div", { className: "lm-lt-hint" });
      const submit = () => {
        try {
          addList(localStorage, name.value, url);
        } catch (error) {
          failure.textContent = error.message;
          return;
        }
        if (!menuBusy(menu)) fillMenu(menu);
        else slot.replaceWith(addSlot(menu));
        menu.focus();
      };
      save.addEventListener("click", submit);
      name.addEventListener("keydown", (event) => {
        if (pressesEnter(event)) submit();
      });
      slot.replaceChildren(element("div", { className: "lm-lt-row" }, name, save), failure);
      name.focus();
    });
    slot.append(add);
    return slot;
  }
  function markCurrent(entry, isCurrent) {
    entry.classList.toggle("lm-lt-current", isCurrent);
    if (isCurrent) entry.setAttribute("aria-current", "true");
    else entry.removeAttribute("aria-current");
  }
  function fillMenu(menu) {
    const { lists, current, unreadable } = readLists();
    menu.replaceChildren(element("h3", { className: "lm-lt-title", textContent: "Random from" }));
    if (unreadable) menu.append(element("div", { className: "lm-lt-hint", textContent: unreadable }));
    for (const list of lists) {
      const entry = makeButton(list.name, void 0, "lm-list-tools-random");
      markCurrent(entry, list.url === current.url);
      entry.addEventListener("click", () => {
        try {
          setDefault(localStorage, list.url);
        } catch (error) {
          entry.textContent = `${list.name}: not made the default: ${error.message}`;
          return;
        }
        relabelMain();
        for (const other of menu.querySelectorAll(".lm-list-tools-random")) markCurrent(other, other === entry);
        runRandom(entry, list.name, list.url);
      });
      menu.append(entry);
    }
    const manage = makeButton("Manage lists...", void 0, "lm-list-tools-manage");
    manage.disabled = Boolean(unreadable);
    manage.addEventListener("click", () => {
      menu.dispatchEvent(new Event("lm-close"));
      openManageDialog();
    });
    menu.append(element("div", { className: "lm-lt-separator" }), addSlot(menu), manage);
  }
  var menuItems = (menu) => (
    /** @type {HTMLButtonElement[]} */
    [...menu.querySelectorAll("button:not(:disabled)")]
  );
  function moveFocus2(event, menu) {
    const step = (
      /** @type {Record<string, number>} */
      { ArrowDown: 1, ArrowUp: -1 }[event.key]
    );
    const items = menuItems(menu);
    const onMenu = event.target === menu;
    const at = items.indexOf(
      /** @type {HTMLButtonElement} */
      event.target
    );
    if (!step || !items.length || at < 0 && !onMenu) return;
    event.preventDefault();
    const next = onMenu ? step > 0 ? 0 : items.length - 1 : wrapIndex(at, step, items.length);
    items[next].focus();
  }
  function openManageDialog() {
    const opener = (
      /** @type {HTMLElement | null} */
      document.querySelector("#lm-list-tools-menu-button")
    );
    if (document.getElementById("lm-list-tools-dialog")) return;
    const rows = element("div");
    rows.style.cssText = "display: flex; flex-direction: column; gap: 5px;";
    const failure = element("div", { className: "lm-lt-hint", id: "lm-list-tools-failure" });
    failure.setAttribute("role", "alert");
    let closing = false;
    let renameRefused = false;
    const attempt = (change) => {
      failure.textContent = "";
      renameRefused = false;
      try {
        change();
        relabelMain();
        return true;
      } catch (error) {
        failure.textContent = error.message;
        return false;
      }
    };
    const fillRows = (keep = null) => {
      const lists = allLists(localStorage);
      rows.replaceChildren(...lists.map((saved, i) => {
        let list = saved;
        const name = element("input", { type: "text", className: "lm-lt-input", value: list.name });
        name.setAttribute("aria-label", "Name");
        name.style.flex = "1";
        name.addEventListener("change", () => {
          if (attempt(() => {
            list = renameList(localStorage, list, name.value);
          })) return;
          name.value = list.name;
          renameRefused = closing;
        });
        const act = (label, title, off, change, step = 0) => {
          const button = makeButton(label);
          button.title = title;
          button.setAttribute("aria-label", title);
          button.disabled = off;
          button.addEventListener("click", () => {
            if (attempt(change)) fillRows(step ? { row: i + step, title } : null);
          });
          return button;
        };
        const row = element(
          "div",
          { className: "lm-lt-row lm-list-tools-row" },
          name,
          act("\u2191", "Move up", i === 0, () => moveList(localStorage, list, -1), -1),
          act("\u2193", "Move down", i === lists.length - 1, () => moveList(localStorage, list, 1), 1),
          act("Remove", "Remove", list.url === OBSERVATION_LIST.url, () => removeList(localStorage, list))
        );
        return row;
      }));
      if (!keep) return;
      const moved = rows.children[keep.row];
      const arrows = (
        /** @type {HTMLButtonElement[]} */
        [...moved.querySelectorAll('button[aria-label^="Move"]')]
      );
      const same = arrows.find((button) => button.getAttribute("aria-label") === keep.title);
      const wanted = same && !same.disabled ? same : arrows.find((button) => !button.disabled);
      setTimeout(() => wanted?.focus(), 0);
    };
    const newName = element("input", { type: "text", className: "lm-lt-input", id: "lm-list-tools-new-name", placeholder: "Name" });
    newName.setAttribute("aria-label", "New list name");
    newName.style.width = "130px";
    const onPage = searchOnPage();
    const newLink = element("input", { type: "text", className: "lm-lt-input", id: "lm-list-tools-new-link", placeholder: "Paste permanent link to search", value: onPage === null ? "" : ORIGIN + onPage });
    newLink.setAttribute("aria-label", "New list link");
    newLink.style.flex = "1";
    const add = makeButton("Add", "lm-list-tools-new-add", "lm-lt-primary");
    const submit = () => {
      if (!attempt(() => addList(localStorage, newName.value, newLink.value))) return;
      newName.value = newLink.value = "";
      fillRows();
    };
    add.addEventListener("click", submit);
    for (const input of [newName, newLink]) input.addEventListener("keydown", (event) => {
      if (pressesEnter(event)) submit();
    });
    const done = makeButton("Done", "lm-list-tools-done", "lm-lt-primary");
    const box = element(
      "dialog",
      { id: "lm-list-tools-dialog", className: "lm-lt-box lm-lt-dialog" },
      element("h3", { className: "lm-lt-title", textContent: DIALOG_TITLE }),
      rows,
      element("div", { className: "lm-lt-separator" }),
      element("b", { textContent: "Add" }),
      element("div", { className: "lm-lt-row" }, newName, newLink, add),
      failure,
      element("div", { className: "lm-lt-row" }, done)
    );
    box.style.cssText = "width: min(520px, calc(100vw - 24px)); max-height: calc(100vh - 24px);";
    box.tabIndex = -1;
    box.setAttribute("aria-label", DIALOG_TITLE);
    let gone = false;
    const finish = () => {
      if (gone) return;
      gone = true;
      box.remove();
      opener?.focus();
    };
    const close = () => {
      closing = true;
      const focused = (
        /** @type {HTMLElement | null} */
        document.activeElement
      );
      if (focused && box.contains(focused)) focused.blur();
      closing = false;
      if (renameRefused) {
        renameRefused = false;
        return;
      }
      box.close();
      finish();
    };
    box.addEventListener("keydown", ignoreHeldEnter);
    box.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
    box.addEventListener("close", finish);
    done.addEventListener("mousedown", () => {
      closing = true;
    });
    done.addEventListener("click", close);
    const outside = (event) => {
      const { left, right, top, bottom } = box.getBoundingClientRect();
      return event.target === box && (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom);
    };
    let pressed = false;
    box.addEventListener("mousedown", (event) => {
      pressed = outside(event);
      if (pressed) closing = true;
    });
    box.addEventListener("click", (event) => {
      if (pressed && outside(event)) close();
    });
    attempt(fillRows);
    document.body.append(box);
    box.showModal();
    box.focus();
  }
  function withUnobserveBeside(split) {
    const row = element("div", { className: "lm-lt-row" }, split);
    if (!isObservationPage(location)) return row;
    const unobserve = makeButton(UNOBSERVE_LABEL, void 0, "lm-list-tools-unobserve lm-lt-shadow");
    unobserve.style.color = "#c00";
    unobserve.addEventListener("click", () => withStatus(unobserve, UNOBSERVE_LABEL, unobserveSolved));
    row.prepend(unobserve);
    return row;
  }
  var CORNER_MARGIN_PX = 16;
  var CORNER_GAP_PX = 10;
  var BUTTON_HEIGHT_PX = 28;
  var CORNER_TOP_PX = CORNER_MARGIN_PX + 2 * BUTTON_HEIGHT_PX + CORNER_GAP_PX;
  function addCornerMenu() {
    const corner = element("div", { id: "lm-list-tools" });
    corner.style.cssText = `position: fixed; right: ${CORNER_MARGIN_PX}px; bottom: ${CORNER_MARGIN_PX}px; z-index: 2147483647; display: flex; flex-direction: column; align-items: flex-end; gap: ${CORNER_GAP_PX}px;`;
    const menu = element("div", { id: "lm-list-tools-menu", className: "lm-lt-box" });
    menu.style.cssText = "width: 230px; max-height: calc(100vh - 110px);";
    menu.tabIndex = -1;
    const main = makeButton(mainLabel(), "lm-list-tools-button");
    main.style.borderRadius = "5px 0 0 5px";
    main.addEventListener("click", () => {
      const { current } = readLists();
      runRandom(main, mainLabel(current), current.url);
    });
    const caret = makeButton("\u25BE", "lm-list-tools-menu-button");
    caret.setAttribute("aria-label", "Lists");
    caret.style.borderRadius = "0 5px 5px 0";
    caret.style.borderLeft = "none";
    const split = element("div", { className: "lm-lt-shadow" }, main, caret);
    split.style.cssText = "display: flex; border-radius: 5px;";
    const show = (open) => {
      menu.hidden = !open;
      menu.style.display = open ? "flex" : "none";
      caret.setAttribute("aria-expanded", String(open));
    };
    show(false);
    caret.addEventListener("click", (event) => {
      if (menu.hidden && !menuBusy(menu)) {
        fillMenu(menu);
        relabelMain();
      }
      show(menu.hidden);
      if (event.detail === 0 && !menu.hidden) menuItems(menu)[0]?.focus();
    });
    window.addEventListener("storage", (event) => {
      if (event.storageArea === localStorage && (event.key === null || event.key === DEFAULT_KEY || event.key === RANDOMS_KEY)) relabelMain();
    });
    menu.addEventListener("keydown", (event) => moveFocus2(event, menu));
    menu.addEventListener("keydown", ignoreHeldEnter);
    menu.addEventListener("lm-close", () => show(false));
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      const inMenu = menu.contains(document.activeElement);
      show(false);
      if (inMenu) caret.focus();
    }, true);
    document.addEventListener("click", (event) => {
      const target = (
        /** @type {Node} */
        event.target
      );
      if (target !== caret && !menu.contains(target)) show(false);
    }, true);
    corner.append(menu, withUnobserveBeside(split));
    document.head.append(element("style", { textContent: CSS2 }));
    document.body.append(corner);
    return corner;
  }
  function addPuzzleButtons(corner, opened2, id) {
    const next = makeButton("Next", "lm-list-tools-next", "lm-lt-shadow");
    next.addEventListener("click", () => withStatus(next, "Next", () => goToRandom(opened2.url, id, null)));
    const ignore = makeButton("Ignore", "lm-list-tools-ignore", "lm-lt-shadow");
    ignore.addEventListener("click", () => withStatus(ignore, "Ignore", async () => {
      await request(ignoreUrl(id));
      try {
        return await goToRandom(opened2.url, id, id);
      } catch (error) {
        return `Ignored, but the next pick failed: ${error.message}`;
      }
    }));
    corner.prepend(element("div", { id: "lm-list-tools-puzzle", className: "lm-lt-row" }, ignore, next));
  }
  function openedPuzzle() {
    if (!location.pathname.endsWith(`${PORTAL}${PUZZLE_PAGE}`)) return null;
    const id = new URLSearchParams(location.search).get("id");
    const url = id && openedIn(sessionStorage)[id];
    return id && typeof url === "string" ? { opened: { url, id }, id } : null;
  }
  function addSearchRandom() {
    const url = searchOnPage();
    if (url === null) return;
    const label = "Random from this search";
    const button = makeButton(label, "lm-list-tools-search");
    button.style.marginLeft = "8px";
    button.addEventListener("click", () => runRandom(button, label, url));
    permanentLink().after(button);
  }

  // src/logic-masters-list-tools/logic-masters-list-tools.js
  function init() {
    const corner = addCornerMenu();
    const puzzle = openedPuzzle();
    if (puzzle) addPuzzleButtons(corner, puzzle.opened, puzzle.id);
    addSearchRandom();
  }
  launch("logic-masters-list-tools", () => onDocumentReady(init));

  // src/logic-masters-puzzle-preview/queue.js
  var REQUEST_GAP_MS = 200;
  var BUSY_PAUSE_MS = 30 * 1e3;
  var MAX_BUSY_IN_A_ROW = 3;
  var BusyError = class extends Error {
  };
  var FAR_RANK = 1e9;
  var turnOf = (entry) => entry.rank + (entry.near && !entry.near() ? FAR_RANK : 0);
  function takeNext(waiting) {
    const turns = waiting.map(turnOf);
    let best = 0;
    turns.forEach((turn, i) => {
      if (turn < turns[best]) best = i;
    });
    return waiting.splice(best, 1)[0];
  }
  function setPaused(line, paused) {
    line.paused = paused;
    if (line.onPause) line.onPause();
  }
  async function runQueue(line, pause) {
    line.running = true;
    await pause(REQUEST_GAP_MS);
    while (line.waiting.length > 0) {
      const { job, resolve, reject } = takeNext(line.waiting);
      let busy = false;
      try {
        const response = await job();
        busy = response.status === 503 || response.status === 429;
        if (busy) reject(new BusyError("server busy"));
        else resolve(response);
      } catch (error) {
        reject(error);
      }
      line.busyInARow = busy ? line.busyInARow + 1 : 0;
      if (line.busyInARow >= MAX_BUSY_IN_A_ROW) {
        line.stopped = true;
        const dropped = line.waiting.filter((entry) => !entry.clicked);
        line.waiting = line.waiting.filter((entry) => entry.clicked);
        for (const entry of dropped) entry.reject(new BusyError("server busy, stopped"));
      }
      if (busy) setPaused(line, true);
      await pause(busy ? BUSY_PAUSE_MS : REQUEST_GAP_MS);
      if (busy) setPaused(line, false);
    }
    line.running = false;
  }

  // src/logic-masters-puzzle-preview/freshness.js
  var PAGE_TTL = 7 * 24 * 3600 * 1e3;
  var MISS_TTL = 24 * 3600 * 1e3;
  async function currentAddress(saved, lookUp, save) {
    const ttl = saved && saved.src ? PAGE_TTL : MISS_TTL;
    if (saved && Date.now() - saved.checked < ttl) return saved.src;
    try {
      const src = await lookUp();
      await save({ src, checked: Date.now() });
      return src;
    } catch (error) {
      if (saved && saved.src) return saved.src;
      throw error;
    }
  }
  function imagesToDrop(entries, limit) {
    const oldestFirst = [...entries].sort((a, b) => a[1] - b[1]);
    return oldestFirst.slice(0, Math.max(0, entries.length - limit)).map(([key]) => key);
  }

  // src/logic-masters-puzzle-preview/storage.js
  var DB_NAME = "lm-puzzle-preview";
  var MAX_IMAGES = 600;
  var openDb = () => new Promise((resolve) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore("pages");
      open.result.createObjectStore("images");
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => resolve(null);
  }).catch(() => (
    /** @type {IDBDatabase | null} */
    null
  ));
  var opened = null;
  var openDatabase = null;
  var database = () => {
    if (opened) return opened;
    const mine = opened = openDb().then((db) => {
      const drop = () => {
        if (opened === mine) opened = openDatabase = null;
      };
      openDatabase = db;
      if (db) {
        db.onclose = drop;
        db.onversionchange = () => {
          db.close();
          drop();
        };
      }
      return db;
    });
    return mine;
  };
  async function withStore(store2, mode, use, retry = true) {
    const db = await database();
    if (!db) return void 0;
    try {
      return await new Promise((resolve) => {
        const tx = db.transaction(store2, mode);
        use(tx.objectStore(store2), tx, resolve);
      });
    } catch (error) {
      if (error.name !== "InvalidStateError") throw error;
      if (openDatabase === db) opened = openDatabase = null;
      return retry ? withStore(store2, mode, use, false) : void 0;
    }
  }
  var settles = (tx, resolve) => {
    tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
  };
  var dbGet = (store2, key) => withStore(store2, "readonly", (objects, tx, resolve) => {
    const req = objects.get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(void 0);
  });
  var dbPut = (store2, key, value) => withStore(store2, "readwrite", (objects, tx, resolve) => {
    settles(tx, resolve);
    objects.put(value, key);
  });
  var pruneImages = () => withStore("images", "readwrite", (objects, tx, resolve) => {
    settles(tx, resolve);
    const entries = [];
    const request2 = objects.openCursor();
    request2.onsuccess = () => {
      const cursor = request2.result;
      if (cursor) {
        entries.push([cursor.key, cursor.value.used]);
        cursor.continue();
        return;
      }
      for (const key of imagesToDrop(entries, MAX_IMAGES)) objects.delete(key);
    };
  });

  // src/logic-masters-puzzle-preview/network.js
  var REQUEST_TIMEOUT_MS2 = 20 * 1e3;
  var sleep2 = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  var queue = { waiting: [], running: false, busyInARow: 0, stopped: false };
  function politely(job, turn) {
    return new Promise((resolve, reject) => {
      if (queue.stopped && !turn.clicked) return reject(new BusyError("server busy, stopped"));
      queue.waiting.push({ job, ...turn, resolve, reject });
      if (!queue.running) runQueue(queue, sleep2);
    });
  }
  async function fetchImageAddress(pageUrl, turn) {
    const response = await politely(() => fetch(pageUrl, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS2) }), turn);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const match = html.match(/<img[^>]+src="([^"]*bild\.php[^"]*)"/i);
    return match ? new URL(match[1].replace(/&amp;/g, "&"), pageUrl).href : null;
  }
  var pending = /* @__PURE__ */ new Map();
  function once(key, make) {
    if (!pending.has(key)) {
      const answer = make();
      pending.set(key, answer);
      answer.catch(() => {
        pending.delete(key);
      });
    }
    return pending.get(key);
  }
  function imageAddressFor(pageUrl, turn) {
    return once("page:" + pageUrl, async () => currentAddress(
      await dbGet("pages", pageUrl),
      () => fetchImageAddress(pageUrl, turn),
      (entry) => dbPut("pages", pageUrl, entry)
    ));
  }
  async function downloadImage(src, turn) {
    const response = await politely(() => fetch(src, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS2) }), turn);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.blob();
  }
  function pictureFor(src, turn) {
    return once("image:" + src, async () => {
      const saved = await dbGet("images", src);
      const blob = saved ? saved.blob : await downloadImage(src, turn);
      const written2 = dbPut("images", src, { blob, used: Date.now() });
      if (!saved) await written2;
      return URL.createObjectURL(blob);
    });
  }

  // src/logic-masters-puzzle-preview/logic-masters-puzzle-preview.js
  var NEAR_SCREEN_PX = 400;
  var PRUNE_DELAY_MS = 5e3;
  var PREVIEW_PX = 100;
  var LINKS = 'a[href*="zeigen.php"]';
  var LABEL_STYLE = "font-size: 10px; text-align: center; color: #666; font-style: italic;";
  var PLACEHOLDER_STYLE = `${LABEL_STYLE} box-sizing: border-box; width: ${PREVIEW_PX}px; height: ${PREVIEW_PX}px; display: flex; align-items: center; justify-content: center; padding: 0 4px; background: #f7f7f7; border: 1px dashed #bbb; border-radius: 4px;`;
  var loading = /* @__PURE__ */ new Set();
  var loadingText = () => queue.paused ? "Waiting \u2013 the site is busy" : "Loading...";
  queue.onPause = () => {
    for (const preview of loading) preview.label.textContent = loadingText();
  };
  function stopLoading(preview, ...words) {
    loading.delete(preview);
    preview.label.replaceChildren(...words);
  }
  function sayNoPreview(preview) {
    preview.label.style.cssText = LABEL_STYLE;
    stopLoading(preview, "No preview");
  }
  function insertPreview(link) {
    const parent = link.parentElement;
    if (!parent || parent.querySelector(".puzzle-preview")) return null;
    const box = document.createElement("div");
    box.className = "puzzle-preview";
    box.style.cssText = `float: left; margin-right: 10px; margin-bottom: 5px; width: ${PREVIEW_PX}px; height: ${PREVIEW_PX}px;`;
    const label = document.createElement("div");
    const img = document.createElement("img");
    img.decoding = "async";
    img.alt = "";
    img.style.cssText = `max-width: ${PREVIEW_PX}px; max-height: ${PREVIEW_PX}px; display: none; border-radius: 2px;`;
    img.onload = () => {
      img.alt = `Preview of ${link.textContent.trim()}`;
      img.style.display = "block";
      loading.delete(preview);
      label.remove();
    };
    const preview = { box, img, label };
    img.onerror = () => sayNoPreview(preview);
    box.append(label, img);
    parent.insertBefore(box, parent.firstChild);
    if (parent.style.overflow !== "hidden") parent.style.overflow = "auto";
    return preview;
  }
  function sayRetry(link, preview, words) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = words;
    button.title = "Try this picture again";
    button.style.cssText = "font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline;";
    button.onclick = () => showPreview(link, preview, { rank: CLICKED_RANK, clicked: true });
    stopLoading(preview, button);
  }
  async function showPreview(link, preview, turn) {
    loading.add(preview);
    preview.label.style.cssText = PLACEHOLDER_STYLE;
    preview.label.textContent = loadingText();
    try {
      const src = await imageAddressFor(link.href, turn);
      if (!src) {
        sayNoPreview(preview);
        return;
      }
      preview.img.src = await pictureFor(src, turn);
    } catch (error) {
      sayRetry(link, preview, error instanceof BusyError ? "Busy \u2013 retry" : "Failed \u2013 retry");
    }
  }
  var CLICKED_RANK = -1;
  var seen = /* @__PURE__ */ new WeakSet();
  var linksSeen = 0;
  function isPuzzleLink(link) {
    const url = new URL(link.href, location.href);
    return url.pathname.endsWith("/Raetsel/zeigen.php") && Boolean(url.searchParams.get("id"));
  }
  function isNearScreen(link) {
    const rect = link.getBoundingClientRect();
    return rect.bottom > -NEAR_SCREEN_PX && rect.top < window.innerHeight + NEAR_SCREEN_PX;
  }
  function watch(root) {
    const links = (
      /** @type {HTMLAnchorElement[] | NodeListOf<HTMLAnchorElement>} */
      "matches" in root && root.matches(LINKS) ? [root] : root.querySelectorAll(LINKS)
    );
    for (const link of links) {
      if (seen.has(link)) continue;
      seen.add(link);
      if (!isPuzzleLink(link) || !link.textContent.trim()) continue;
      const preview = insertPreview(link);
      if (!preview) continue;
      showPreview(link, preview, { rank: linksSeen++, clicked: false, near: () => isNearScreen(link) });
    }
  }
  function init2() {
    watch(document);
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) watch(
            /** @type {Element} */
            node
          );
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
    setTimeout(pruneImages, PRUNE_DELAY_MS);
  }
  launch("logic-masters-puzzle-preview", () => onDocumentReady(init2));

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
  function copiedSettingsWithColors(rows, store2, colorsKey, presets) {
    const copied = copiedTable(rows, store2);
    const colors = copiedColorSet(store2.getData(colorsKey), presets);
    if (colors) copied[colorsKey] = colors;
    return JSON.stringify(copied);
  }
  var colorSetCss = (colors, varOf) => [":root:root {", ...PEN_COLOR_NUMBERS.map((n) => `  ${varOf(n)}: ${colors[n]};`), "}"].join("\n");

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
  var SETTING_ROWS4 = Object.values(SETTINGS);
  function draftWithBox(draft, path, checked) {
    const [name, flagName, ...rest] = path.split(".");
    const fallback = Object.hasOwn(SETTINGS, name) ? SETTINGS[name].fallback : void 0;
    const known = rest.length === 0 && (flagName === void 0 ? typeof fallback === "boolean" : isPlainObject(fallback) && Object.hasOwn(fallback, flagName));
    if (!known) throw new Error(`pen-tool-extras: the dialog box path "${path}" names no box of the settings table`);
    return { ...draft, [name]: flagName === void 0 ? checked : { ...draft[name], [flagName]: checked } };
  }
  var table3 = settingsOf(SETTING_ROWS4);
  var settingDefaults = () => ({ ...table3.defaults });
  var readSettings2 = table3.read;
  var changedSettings = (draft, current) => changedRows(SETTING_ROWS4, draft, current).map((row) => row.name);
  function saveChangedSettings2(store2, draft, current, forced) {
    const changed = table3.saveChanged(store2, draft, current, forced).map((row) => row.name);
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
  var SCRIPT_ID6 = "pen-tool-extras";
  var SCRIPT_NAME6 = "Pen Tool Extras";
  var CLASS_PREFIX6 = "pen-tool-extras-";
  var STYLE_ID5 = `${CLASS_PREFIX6}style`;
  var GRID_SELECTOR = "#svgrenderer";
  var PEN_LAYER = "#cell-pen";
  var SVG_NAMESPACE2 = "http://www.w3.org/2000/svg";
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
  var MARKS_LAYER_ID = `${CLASS_PREFIX6}marks`;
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
    let layer2 = document.getElementById(id);
    const penLayer = document.querySelector(PEN_LAYER);
    if (!layer2 && penLayer) {
      layer2 = document.createElementNS(SVG_NAMESPACE2, "g");
      layer2.id = id;
      if (beside) penLayer.after(layer2);
      else penLayer.appendChild(layer2);
    }
    return layer2;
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
  var READERS6 = {
    ...pasteReaders(SETTING_ROWS4),
    [COLORS_KEY]: (data) => pastedColorSet(data, SAVED_PRESETS)
  };
  var copiedSettings6 = (store2) => copiedSettingsWithColors(SETTING_ROWS4, store2, COLORS_KEY, SAVED_PRESETS);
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
    return steps.colors.off ? { pages: [], note: "" } : readPalettePages(SCRIPT_ID6);
  }
  function setActiveColors(runtime, set) {
    runtime.active = set;
    refreshPickers(CLASS_PREFIX6, (n) => set.colors[n]);
  }
  function installPenPickers(runtime, onSaveColor) {
    const { steps } = runtime;
    runtime.endPenEditMode = installHoldToEdit({ prefix: CLASS_PREFIX6, tool: "pen", label: "Pen color", colorOf: (n) => runtime.active.colors[n], save: onSaveColor, guard: (toggle) => steps.colors.run(toggle) }).endEditMode;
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
      const cellsOf2 = (forward) => select.arg.filter((cell) => {
        const way = ways.get(`${cell.row},${cell.col},${draw.arg}`);
        if (way === void 0) throw new RangeError(`pen-tool-extras: no segment of the drag draws ${draw.arg} on row ${cell.row}, col ${cell.col}`);
        return way === forward;
      });
      [true, false].map((forward) => [forward, cellsOf2(forward)]).filter(([, cells]) => cells.length).forEach(([forward, cells], k) => {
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
    const queue2 = [start];
    while (queue2.length) {
      const segment = queue2.pop();
      for (const point of linePoints(segment.value, segment.row, segment.col)) {
        for (const next of at.get(key(point)) || []) {
          if (found.has(next)) continue;
          found.add(next);
          queue2.push(next);
        }
      }
    }
    return [...found];
  }
  function eraseActs(segments, marks, cellAt) {
    const cellsOf2 = Map.groupBy(segments, ({ value }) => value);
    const groups = [
      ...[...cellsOf2].map(([value, group]) => [{ type: "select", arg: group.map(({ row, col }) => cellAt(row, col)) }, { type: "pen", arg: value }]),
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
  var PAGE_BUTTON = `${CLASS_PREFIX6}page`;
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
  var OUTLINE_FILTER_ID = `${CLASS_PREFIX6}outline-filter`;
  var OUTLINE_HOLDER_ID = `${CLASS_PREFIX6}outline-holder`;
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
  var HINT_ARROWS_CLASS = `${CLASS_PREFIX6}hint-arrows`;
  function buildFeedbackCss(dash) {
    const colorsOf2 = (pages) => pages.flatMap((page) => page.chars.map((char, i) => [char, PEN_COLOR_KEYS[i]]));
    const dashed = PEN_PAGES.filter((page) => page.dashed).flatMap((page) => page.chars);
    return [
      // The hint layer fades as one picture, so an arrowhead over the line shows the line's shade. The erase hint keeps its stock 0.5 overall.
      `:root:root #${PEN_HINT_LAYER_ID} { opacity: ${HINT_OPACITY}; }`,
      `:root:root #${PEN_HINT_LAYER_ID} .penhint { opacity: 1; }`,
      `:root:root #${PEN_HINT_LAYER_ID} .penhint.pencolor-erase { opacity: calc(${HINT_ERASE_OPACITY} / ${HINT_OPACITY}); }`,
      `:root:root .penhint:is(${dashed.map((char) => `.pencolor-${char}`).join(", ")}) { ${dashDeclarations(HINT_WIDTH, dash, CELL_UNITS)} }`,
      ...colorsOf2(PEN_PAGES.filter((page) => page.arrowLines)).map(([char, key]) => `:root:root .${HINT_ARROWS_CLASS}.pencolor-${char} { fill: var(--puzzle-pencolor-${key}); stroke: none; }`)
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

  // src/pen-tool-extras/pen-pages.js
  function adoptLineStyles(runtime) {
    const { steps, savedData: savedData2 } = runtime;
    steps.pages.run(() => {
      const pen = pageAfterSave(selectedPen(), runtime.inForce.lineStyles);
      if (pen === selectedPen()) return;
      if (ToolPen.tool.active) ToolPen.tool.setSelectedColor(pen);
      else savedData2.setData(PEN_KEY, pen);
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
    const { steps, savedData: savedData2 } = runtime;
    steps.pages.wrap(tool, "setSelectedColor", function(stock, color) {
      const pen = String(color);
      const page = penPageOf(pen);
      if (page === -1) return stock(color);
      if (page !== currentPage()) runtime.endPenEditMode();
      setPadPage(page);
      stock(pen);
      savedData2.setData("ToolPen_color", penNumber(pen));
      savedData2.setData(PEN_KEY, pen);
      onPageChange();
    });
    steps.pages.wrap(tool, "actSend", function(stock, ...args) {
      if (tool._actList.length > 0) tool.stateColor = null;
      return stock(...args);
    });
    steps.pages.wrap(tool, "handleToolEnter", function(stock) {
      const saved = pageAfterSavedPen(runtime, normalizePen(savedData2.getData(PEN_KEY)));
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
    if (tool.active) restoreSelectedPen(pageAfterSavedPen(runtime, normalizePen(savedData2.getData(PEN_KEY))));
  }

  // src/pen-tool-extras/line-look.js
  function adoptOutline(runtime) {
    const { inForce } = runtime;
    const holder = document.getElementById(OUTLINE_HOLDER_ID);
    holder?.remove();
    if (inForce.outline) document.body.insertAdjacentHTML("beforeend", renderOutlineFilter(inForce.outlineWidth));
  }
  function repaintRemovedStrokes() {
    const layer2 = document.querySelector(PEN_LAYER);
    if (!layer2 || !isFirefox()) return;
    new window.MutationObserver((records) => {
      const filter = document.getElementById(OUTLINE_FILTER_ID);
      if (!filter || !records.some(({ removedNodes }) => [...removedNodes].some((node) => !node.isConnected))) return;
      filter.setAttribute("width", String(Number(filter.getAttribute("width")) ^ 1));
    }).observe(layer2, { childList: true, subtree: true });
  }
  function hintLayer() {
    return layerIn(PEN_HINT_LAYER_ID, true);
  }
  function installHintLayer(runtime, tool) {
    const { steps } = runtime;
    steps.dragHint.wrap(tool, "drawLineHint", function(stock, ...args) {
      stock(...args);
      const layer2 = hintLayer();
      if (layer2 && this.linePart && this.linePart.parentNode !== layer2) layer2.appendChild(this.linePart);
      drawHintArrows(runtime, this, layer2, args[0]);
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
  function drawHintArrows(runtime, tool, layer2, path) {
    const pen = selectedPen();
    if (!layer2 || !tool.linePart || tool.eraseMode || arrowLineWayOf(pen) === null || !Array.isArray(path) || path.length < 2) return removeHintArrows();
    if (hintArrows === null) {
      hintArrows = document.createElementNS(SVG_NAMESPACE2, "path");
      hintArrows.setAttribute("class", `${HINT_ARROWS_CLASS} pencolor-${pen}`);
      layer2.appendChild(hintArrows);
    }
    hintArrows.setAttribute("d", hintArrowsPath(path, runtime.inForce.arrowSpacing));
  }
  var Z_KEY_CODE = 90;
  function installLineEnd(runtime, app, tool) {
    const { steps } = runtime;
    const dropLine = () => {
      document.querySelectorAll(".penhint").forEach((hint2) => hint2.remove());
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
      const path = document.createElementNS(SVG_NAMESPACE2, "path");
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
  var THICKNESS_SLIDER = `${CLASS_PREFIX6}thickness`;
  var OPACITY_SLIDER = `${CLASS_PREFIX6}opacity`;
  var SLIDERS = `${CLASS_PREFIX6}sliders`;
  var SLIDER_ROW = `${CLASS_PREFIX6}slider`;
  var LINE_MODE_PULLDOWN = ".tool-pen .penlinemode";
  var LINE_MODE_KEY = "ToolPen_linemode";
  var LINE_MODES = [["both", "Center and edge"], ["centeronly", "Center only"], ["edgeonly", "Edge only"]];
  function normalizeLineMode(data) {
    return LINE_MODES.some(([value]) => value === data) ? data : LINE_MODES[0][0];
  }
  var LINE_MODE_BUTTON = `${CLASS_PREFIX6}mode`;
  var SETTINGS_BUTTON = `${CLASS_PREFIX6}settings`;
  var SETTINGS_LABEL = "Pen Tool Extras settings";
  var TRAY_CLASS = `${CLASS_PREFIX6}tray`;
  var CONTROL_BUTTONS = [LINE_MODE_BUTTON, PAGE_BUTTON, SETTINGS_BUTTON];
  var PEN_PANEL = ".tool-pen .controls-input";
  var controlButtonsSelector = CONTROL_BUTTONS.map((name) => `${PEN_PANEL} button.${name}`).join(", ");
  var PANEL_CSS = [
    `${LINE_MODE_PULLDOWN} { display: none; }`,
    ...panelCss({ panel: PEN_PANEL, colorButton: "button[data-key]", controlButtons: controlButtonsSelector, tray: TRAY_CLASS, sliders: SLIDERS, sliderRow: SLIDER_ROW, picker: `${CLASS_PREFIX6}picker`, wedgeSlider: THICKNESS_SLIDER, fadeSlider: OPACITY_SLIDER }),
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
    const { savedData: savedData2 } = runtime;
    ToolPen.tool.lineMode = lineMode;
    lineModes.set(runtime, lineMode);
    savedData2.setData(LINE_MODE_KEY, lineMode);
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
    writeStyle(STYLE_ID5, [
      colorSetCss(active.colors, penColorVar),
      buildThicknessCss(inForce.thickness),
      buildOpacityCss(inForce.opacity),
      buildOutlineCss(inForce.outline),
      buildPagesCss(inForce.thickness, inForce.dash),
      buildFeedbackCss(inForce.dash),
      DOT_FILL_CSS,
      pickerCss(CLASS_PREFIX6, "pen"),
      steps.penPanel.off ? "" : PANEL_CSS
    ].join("\n"));
  }
  function saveSettings(runtime, draft, forced) {
    const { savedData: savedData2 } = runtime;
    const changed = saveChangedSettings2(savedData2, draft, runtime.inForce, forced);
    if (!changed.length) return;
    effectsOf(changed).forEach((effect) => effect(runtime));
    applyStyle(runtime);
  }
  function adoptColors(runtime, set) {
    setActiveColors(runtime, set);
    applyStyle(runtime);
  }
  function saveColors(runtime, set, pens = PEN_COLOR_NUMBERS) {
    const { savedData: savedData2 } = runtime;
    savedData2.setData(COLORS_KEY, storedColorPicks(set, pens, readPenColors(savedData2.getData(COLORS_KEY))));
    adoptColors(runtime, set);
  }
  function savePenColor(runtime, pen, value) {
    saveColors(runtime, editedColorSet(runtime.active, pen, value), [pen]);
  }

  // src/pen-tool-extras/marks.js
  function keepMarksAbove(part, isMark) {
    const layer2 = marksLayer();
    if (!layer2) return;
    if (isMark && part && part.parentNode !== layer2) layer2.appendChild(part);
    if (layer2.parentNode.lastChild !== layer2) layer2.parentNode.appendChild(layer2);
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
    const states = [];
    let color;
    let inGroup = false;
    undoStackOf(replay.slice(0, end).map(withoutTime), (stack, entry) => {
      const actions = stack.length;
      if (isColor(entry)) color = entry.slice(3);
      else if (/^g[se]/.test(entry)) inGroup = entry.startsWith("gs");
      else if (/^(ud|rd)/.test(entry)) {
        while (states.length > 0 && states[states.length - 1].actions > actions) states.pop();
        const last = stack.findLast(isColor);
        if (last) color = last.slice(3);
        else if (states.length > 0) color = states[states.length - 1].color;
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
  var DIALOG_ID5 = `${CLASS_PREFIX6}editor`;
  var DIALOG_STYLE_ID5 = `${DIALOG_ID5}-style`;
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
  var NOTE = `${CLASS_PREFIX6}note`;
  var { layout, sectionTitle, divider: DIVIDER } = twoColumnHtml(CLASS_PREFIX6);
  var MARKS_LINE_COLOR = "#eee";
  var SLIDER_PX = 96;
  var MARK_CELL_PX = 28;
  var MARK_COLUMNS = ["x", "circle", "directions", "dot"];
  var MARK_ROWS = [
    ["Edge", [["x", "Edge X Mark"], ["circle", "Edge Circle"], ["directions", "Edge Directions"], null]],
    ["Corner", [["cornerX", "Corner X Mark"], ["cornerCircle", "Corner Circle"], null, null]],
    ["Cell", [["cellCross", "Cell Cross"], ["cellCircle", "Cell Circle"], null, ["cellDot", "Cell Dot"]]]
  ];
  var SLIDER_COLUMNS = `${CLASS_PREFIX6}columns`;
  var CELL = `${CLASS_PREFIX6}cell`;
  var missingNote = (missing, fromPreset) => missing.length ? `<div class="${NOTE}">${missingColorsText(missing, fromPreset)}</div>` : "";
  var EDITOR2 = `#${DIALOG_ID5}`;
  var ROW_HIDDEN2 = hiddenRowClass(CLASS_PREFIX6);
  var boxTicked = (state, path) => Boolean(path.split(".").reduce((at, key) => at?.[key], state));
  var ROWS_UNDER_A_BOX = SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under);
  function syncHiddenRows(box, draft) {
    for (const name of ROWS_UNDER_A_BOX) {
      box.querySelector(`[data-row="${name}"]`)?.classList.toggle(ROW_HIDDEN2, !boxTicked(draft, SETTINGS[name].dialog.under));
    }
  }
  var DIALOG_CSS4 = [
    // The first column is as wide as the marks table; the pen colors fill it and never set it.
    twoColumnCss({ editor: EDITOR2, prefix: CLASS_PREFIX6, columns: "max-content 1fr" }),
    hiddenRowRule(EDITOR2, CLASS_PREFIX6),
    `${EDITOR2} .${NOTE} { margin: 6px 0; max-width: 20em; }`,
    // In the first column the note wraps to the column set by the marks table; it never sets it.
    `${EDITOR2} .${CELL} .${NOTE} { width: 0; min-width: 100%; max-width: none; }`,
    // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
    // Every slider row has one label column, so the five sliders start at the same x.
    `${EDITOR2} .${SLIDER_COLUMNS} { display: grid; grid-template-columns: 8em ${SLIDER_PX}px 2.5em; column-gap: 8px; align-items: center; }`,
    `${EDITOR2} .${CLASS_PREFIX6}under { margin-left: ${FIELD_INDENT_PX}px; color: ${FIELD_INDENT_COLOR}; }`,
    `${EDITOR2} .${CLASS_PREFIX6}range { width: 100%; min-width: 0; }`,
    `${EDITOR2} .${CLASS_PREFIX6}marks-table { display: grid; grid-template-columns: max-content repeat(${MARK_COLUMNS.length}, ${MARK_CELL_PX}px); margin: 2px 0 0; }`,
    `${EDITOR2} .${CLASS_PREFIX6}marks-table > * { display: flex; align-items: center; justify-content: center; height: ${MARK_CELL_PX}px; box-sizing: border-box; margin: 0; }`,
    `${EDITOR2} .${CLASS_PREFIX6}marks-table > :nth-child(${MARK_COLUMNS.length + 1}n+1) { justify-content: flex-start; padding-right: 10px; }`,
    `${EDITOR2} .${CLASS_PREFIX6}marks-table > :not(:nth-child(${MARK_COLUMNS.length + 1}n+1)) { border-left: 1px solid ${MARKS_LINE_COLOR}; }`,
    `${EDITOR2} .${CLASS_PREFIX6}marks-table > :nth-child(n+${MARK_COLUMNS.length + 2}) { border-top: 1px solid ${MARKS_LINE_COLOR}; }`,
    // The mark's box is its whole cell, so its click area is too.
    `${EDITOR2} .${CLASS_PREFIX6}mark { padding: 0; }`,
    `${EDITOR2} .${CLASS_PREFIX6}mark input { margin: 0; }`,
    `${EDITOR2} .${CELL} small { width: 0; min-width: 100%; }`,
    `${EDITOR2} .${CLASS_PREFIX6}mark-head { color: ${FIELD_INDENT_COLOR}; }`,
    `${EDITOR2} .${CLASS_PREFIX6}mark-head svg { stroke-width: 2.6; overflow: visible; }`,
    colorBlockCss(CLASS_PREFIX6, EDITOR2)
  ].join("\n");
  function renderEditor2(state) {
    const colorBlock = renderColorBlock({
      prefix: CLASS_PREFIX6,
      label: "Pen color preset",
      options: presetChoices(state.preset, state.presets, PRESET_LABELS),
      swatches: PEN_COLOR_KEYS.map((n) => ({ key: String(n), value: state.colors[n], label: `Pen color ${n}` }))
    });
    const markBox = (key, name) => `<label title="${name}" class="${CLASS_PREFIX6}mark"><input type="checkbox" data-box="marks.${key}" aria-label="${name}" title="${name}"${state.marks[key] ? " checked" : ""}></label>`;
    const sliderRow2 = (key) => {
      const { range, dialog: { label, under } } = SETTINGS[key];
      const value = state[key];
      return `<div data-row="${key}" class="${SLIDER_COLUMNS}${under && !boxTicked(state, under) ? ` ${ROW_HIDDEN2}` : ""}"><label for="${CLASS_PREFIX6}setting-${key}" ${under ? ` class="${CLASS_PREFIX6}under"` : ""}>${label}</label><input type="range" data-setting="${key}" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}" id="${CLASS_PREFIX6}setting-${key}" class="${CLASS_PREFIX6}range"><output data-readout="${key}">${sliderReadout(range, value)}</output></div>`;
    };
    const rowsUnder = (path) => SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under === path).map(sliderRow2).join("");
    const labelled = (path, checked, text, { under = false, title = "" } = {}) => `<label${under ? ` class="${CLASS_PREFIX6}under"` : ""}${title ? ` title="${title}"` : ""}><input type="checkbox" class="${SWITCH_CLASS}" data-box="${path}"${checked ? " checked" : ""}>${text}</label>`;
    const settingRows = (name) => {
      const { range, dialog: { labels, box } } = SETTINGS[name];
      if (range) return sliderRow2(name) + (box ? labelled(`${box}.${name}`, state[box][name], "Slider in panel", { under: true, title: SETTINGS[box].dialog.title }) : "");
      if (labels) return Object.entries(labels).map(([flagName, text]) => labelled(`${name}.${flagName}`, state[name][flagName], text) + rowsUnder(`${name}.${flagName}`)).join("");
      return labelled(name, state[name], SETTINGS[name].dialog.label) + rowsUnder(name);
    };
    const section = (title) => sectionTitle(title) + SETTING_NAMES.filter((name) => SETTINGS[name].dialog.section === title).map(settingRows).join("");
    const markRow = ([label, boxes]) => `<div>${label}</div>` + boxes.map((b) => b === null ? "<div></div>" : markBox(...b)).join("");
    const columnHead = (picture) => `<div class="${CLASS_PREFIX6}mark-head">${markPicture(picture)}</div>`;
    const marksTable = `<div class="${CLASS_PREFIX6}marks-table"><div></div>` + MARK_COLUMNS.map(columnHead).join("") + MARK_ROWS.map(markRow).join("") + "</div>";
    return layout(
      sectionTitle("Pen colors") + colorBlock + paletteNoteHtml(state.paletteNote, PRESETS_LEFT_OUT, NOTE) + missingNote(state.missing, state.fromPreset),
      section("Line settings") + DIVIDER + section("Line styles"),
      sectionTitle("Marks to cycle") + "<small>What clicks step through.</small>" + marksTable,
      section("Other")
    );
  }

  // src/pen-tool-extras/pen-dialog.js
  function snapshotSave2(runtime) {
    const { savedData: savedData2, inForce } = runtime;
    return snapshotStore(savedData2, [COLORS_KEY, ...tableKeys(SETTING_ROWS4)], () => {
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
    steps.settings.run(() => openDialog2(runtime));
  }
  function openDialog2(runtime) {
    const { guard, steps, savedData: savedData2, dialogs, scriptVersion, inForce } = runtime;
    let set = runtime.active;
    let chosenPens = /* @__PURE__ */ new Set();
    let draft = { ...inForce };
    let restored = /* @__PURE__ */ new Set();
    let box = null;
    const { pages, note: paletteNote } = dialogPalette(runtime);
    const presets = paletteOptions(pages.length);
    const draw = () => {
      redrawKeepingFocus(box, () => {
        box.innerHTML = renderEditor2({ ...set, presets, paletteNote, ...draft });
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
      prefix: CLASS_PREFIX6,
      name: SCRIPT_NAME6,
      version: scriptVersion,
      detailsPage: "pen-tool-extras.html",
      bodyId: DIALOG_ID5,
      styleId: DIALOG_STYLE_ID5,
      css: DIALOG_CSS4,
      // The largest, two-column dialog: centred in the window instead of over the board.
      centerOverBoard: false,
      off: guard.off,
      changed: () => chosenPens.size > 0 || changedSettings(draft, inForce).length > 0 || restored.size > 0,
      snapshot: () => snapshotSave2(runtime),
      feature: steps.settings,
      save: () => {
        if (chosenPens.size) saveColors(runtime, set, chosenPens);
        saveSettings(runtime, draft, restored);
      },
      copyPaste: {
        // A copy with the saved settings off says so, not the defaults as if saved.
        copied: () => steps.saved.runInDialog(() => copiedSettings6(savedData2)),
        readers: READERS6,
        apply: (values) => {
          saveSettings(runtime, withPasted(SETTING_ROWS4, inForce, values), pastedNames(SETTING_ROWS4, values));
          const pastedSet = COLORS_KEY in values ? readPenColors(values[COLORS_KEY]) : null;
          if (pastedSet) saveColors(runtime, pastedSet);
          draft = withPasted(SETTING_ROWS4, draft, values);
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
  var VERSION6 = "1.34.64";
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
  var FEATURES6 = {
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
  var scriptGuard6 = createGuard({ script: SCRIPT_ID6, name: SCRIPT_NAME6, version: VERSION6, features: FEATURES6 });
  var pageRuntime = createRuntime(scriptGuard6, { version: VERSION6 });
  function runPage5() {
    const start = async () => {
      const { steps, savedData: savedData2, dialogs } = pageRuntime;
      const app = Framework.app;
      Object.assign(pageRuntime.inForce, readSettings2(savedData2));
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
      addSettingsEntry(dialogs, steps.settings, { name: "pentoolextras", content: SCRIPT_NAME6, open: () => openDialog2(pageRuntime) });
      turnPenToolOn(pageRuntime);
      const colorsAtStart = startupPenColors(savedData2.getData(COLORS_KEY), hasColorTool);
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
      if (readPenColors(savedData2.getData(COLORS_KEY))) return;
      let derived = null;
      try {
        derived = presetColorSet(PAGE_PRESETS[0], tool.palette.pages, readCellColor);
      } catch (error) {
        steps.colors.skip(error);
      }
      if (derived) saveColors(pageRuntime, derived);
    };
    scriptGuard6.start(start, { roots: () => ({ ToolPen: typeof ToolPen !== "undefined" ? ToolPen : void 0 }) });
  }
  launch(SCRIPT_ID6, () => onSudokuPad(runPage5));

  // src/penpa-redirect/penpa-redirect.js
  var FORK_URL = "https://chinstrap45.github.io/penpa-edit/";
  var TARGET_URL = FORK_URL;
  var SOURCE_URLS = ["https://swaroopg92.github.io/penpa-edit/", "https://zwegner.github.io/penpa-edit/", FORK_URL];
  function targetOf(href) {
    if ((href.split(/[?#]/)[0] + "/").startsWith(TARGET_URL)) return null;
    const source = SOURCE_URLS.find((url) => href.startsWith(url));
    if (!source) return null;
    const tail = href.slice(source.length);
    const data = tail.replace(/^[^?#]*/, "");
    const parts = data.split(/[?#&]/);
    if (parts.includes("ui=penpa")) return null;
    return TARGET_URL + (parts.includes("m=solve") ? "solve.html" + data : tail);
  }
  launch("penpa-redirect", () => inBrowser(() => {
    const target = targetOf(location.href);
    if (target) location.replace(target);
  }), { alone: true });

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

  // lib/note-keys.js
  var KEY_PREFIX2 = "TextAnywhere_";
  var NOTES_PREFIX = KEY_PREFIX2 + "notes_";
  var INDEX_KEY = KEY_PREFIX2 + "index";
  var CHANGES_PREFIX = KEY_PREFIX2 + "changes_";
  var COLORS_KEY2 = KEY_PREFIX2 + "colors";
  var OUTLINE_KEY = KEY_PREFIX2 + "outline";
  var BOX_KEY = KEY_PREFIX2 + "box";
  var FRAME_KEY = KEY_PREFIX2 + "frame";
  var FONT_KEY = KEY_PREFIX2 + "font";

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
      const place2 = placeOf(next, splice);
      if (place2 !== -1) next.splice(place2, splice.removed.length, ...splice.added.map(plainItem));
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
      if (last && FLAGS.every((flag2) => Boolean(last[flag2]) === Boolean(run[flag2]))) last.text += run.text;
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

  // lib/note-render.js
  var CLASS_PREFIX7 = "text-anywhere-";
  var TEXT_CLASS2 = `${CLASS_PREFIX7}text`;
  var TEXT_BACKGROUND_CLASS = `${CLASS_PREFIX7}text-bg`;
  var CHECK_CLASS = `${CLASS_PREFIX7}check`;
  var CHECK_DONE_CLASS = `${CLASS_PREFIX7}check-done`;
  var CODE_CLASS = `${CLASS_PREFIX7}code`;
  var STRIKE_CLASS = `${CLASS_PREFIX7}strike`;
  var STRIKE_PIECE_CLASS = `${CLASS_PREFIX7}strike-piece`;
  var CODE_BLOCK_CLASS = `${CLASS_PREFIX7}code-block`;
  var SCROLLS_CLASS = `${CLASS_PREFIX7}scrolls`;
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
  var OUTLINE_LABELS = { none: "None", thin: "Thin", medium: "Thick" };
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
  var OLD_KINDS = ["stroke", "shape"];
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
  function noteBox(note, outline) {
    const box = textRect(note);
    const [padX, padY] = notePadding(note, outline);
    return { left: box.left - padX, right: box.right + padX, top: box.top - padY, bottom: box.bottom + padY };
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
    `.${TEXT_CLASS2} { position: absolute; box-sizing: content-box; line-height: ${LINE_HEIGHT}; white-space: pre-wrap; overflow-wrap: anywhere; width: max-content; max-width: ${BOX_WIDTH_EM}em; max-height: ${roundToTenth(BOX_LINES * LINE_HEIGHT)}em; overflow: hidden; }`,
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
    if (!FLAGS.some((flag2) => run[flag2])) return run.text;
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

  // src/puzzle-history/copies.js
  var SAVED_NOTES = `svencodes_${NOTES_PREFIX}`;
  var SAVED_CHANGES = `svencodes_${CHANGES_PREFIX}`;
  var NOTES_INDEX_KEY = `svencodes_${INDEX_KEY}`;
  var NOTE_COLORS_KEY = `svencodes_${COLORS_KEY2}`;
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
    const notesKey2 = puzzleKey(puzzleId, href);
    return [PROGRESS_PREFIX + puzzleId, SAVED_NOTES + notesKey2, SAVED_CHANGES + notesKey2];
  }
  function puzzleCopies(lookUp, puzzleId, href) {
    const notesKey2 = puzzleKey(puzzleId, href);
    const keys = puzzleSavedKeys(puzzleId, href);
    const [progress, savedNotes, changes] = keys.map(lookUp);
    const held = [progress, withoutDeletedNotes({ progress, notes: savedNotes, changes }).notes, changes].flatMap((copy, i) => copy ? [
      /** @type {[string, Copy]} */
      [keys[i], copy]
    ] : []);
    const notes = held.find(([key]) => !isProgress(key));
    if (notes) held.push([NOTES_INDEX_KEY, { text: JSON.stringify([notesKey2]), time: notes[1].time }]);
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
  var fileText = (puzzles2, now, noteColors) => JSON.stringify({ app: FILE_APP, v: STORE_VERSION, saved: new Date(now).toISOString(), puzzles: puzzles2, noteColors });
  function isPuzzleLink2(link) {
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
    return compactRecord({ title, setter, link: link !== void 0 && isPuzzleLink2(link) ? link : void 0, solved, lookup: asked });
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
      const written2 = [];
      for (const { key, stored: stored2 } of gone) {
        if (stored2 === null) continue;
        if (!budget.write(key, stored2)) {
          written2.forEach((each) => budget.remove(each));
          return false;
        }
        written2.push(key);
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
  var saveRecord = (puzzleId, seen2) => gmStore.save(recordKey(puzzleId), { ...recordOf(puzzleId), ...seen2 });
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
  function loadPuzzles(puzzles2, noteColors) {
    if (noteColors && !latestCopyOf(NOTE_COLORS_KEY)) gmStore.write(NOTE_COLORS_KEY, { v: STORE_VERSION, data: noteColors }, WARN_BYTES);
    let loaded = 0;
    for (const puzzle of [...puzzles2].sort((a, b) => b.progress.time - a.progress.time)) {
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
    return { loaded, total: puzzles2.length };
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
    const seen2 = /* @__PURE__ */ new Map();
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
        if (!removal && seen2.get(key) === text && (isProgress(key) || copied.has(key))) continue;
        if (isHeld(key)) continue;
        const dismissed = isProgress(key) ? dismissedTime(key) : 0;
        const next = nextCopy(key, text, latestCopyOf(key), Date.now(), removal, dismissed);
        if (next) gmStore.save(key, next);
        if (next && isProgress(key) && next.time <= dismissed) gmStore.remove(dismissedKey(key));
        if (removal && next && isProgress(key)) {
          gmStore.remove(removedKey(removal.id));
          dropped = true;
        }
        if (!removal || next) seen2.set(key, text);
      }
      return dropped;
    };
    const dropDeletedNotes = () => {
      for (const key of gmStore.keys()) {
        if (!isProgress(key) || isKeptSlot(key)) continue;
        const [, notesKey2, changesKey2] = puzzleSavedKeys(puzzleIdOf(key), "");
        const [progress, changes] = [savedText(key), savedText(changesKey2)];
        if (savedText(notesKey2) !== null || progress === null || changes === null || !latestCopyOf(notesKey2) || isHeld(key)) continue;
        if (progress !== latestCopyOf(key)?.text || !notesAreDeleted(progress, changes)) continue;
        gmStore.remove(notesKey2);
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
      const puzzles2 = saved.flatMap(
        /** @returns {PuzzleEntry | PuzzleEntry[]} */
        ({ id }) => entryOf(id) ?? []
      );
      const url = URL.createObjectURL(new Blob([fileText(puzzles2, Date.now(), latestCopyOf(NOTE_COLORS_KEY))], { type: "application/json" }));
      const link = element("a", { href: url, download: fileName(Date.now()) });
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      say(`Saved ${puzzles2.length} ${puzzles2.length === 1 ? "puzzle" : "puzzles"}`);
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
    const redraw2 = (id) => {
      const row = rows.find((each) => each.id === id);
      if (row) answered(row);
    };
    return { find, redraw: redraw2 };
  }
  function joinBottomRow(dialog, version) {
    const small2 = dialog.querySelector(`.${PREFIX}version`);
    small2.textContent = `v${version}`;
    const undoSlot = element("span", { className: historyClass("removed"), role: "status" });
    dialog.querySelector(".dialog-options").prepend(element("span", { className: historyClass("help") }, undoSlot, dialog.querySelector(`.${PREFIX}bottom-row a`), " \xB7 ", small2));
    return undoSlot;
  }
  function createDialog3(guard, { name, version, saveLastMove, copy, dropOld }) {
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
            window.setTimeout(() => entry.run(openDialog3), 0);
          } }] }
        ]
      })), 0);
    };
    function openDialog3() {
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
    return openDialog3;
  }

  // src/puzzle-history/logic-masters.js
  var HOST = "logic-masters.de";
  var PUZZLE_PAGE2 = "/Raetsel/zeigen.php";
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
    if (window.location?.hostname !== HOST || !window.location.pathname.endsWith(PUZZLE_PAGE2)) return;
    const found = readPuzzlePage(document.documentElement.outerHTML);
    found?.ids.forEach((id) => saveDifficulty(id, found.difficulty));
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
      const small2 = out.getContext("2d");
      small2.fillStyle = "#fff";
      small2.fillRect(0, 0, SIZE_PX, SIZE_PX);
      small2.imageSmoothingQuality = "high";
      const fit = SIZE_PX / Math.max(right - left, bottom - top);
      const [w, h] = [(right - left) * fit, (bottom - top) * fit];
      small2.drawImage(full, left, top, right - left, bottom - top, (SIZE_PX - w) / 2, (SIZE_PX - h) / 2, w, h);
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
    const record = (seen2) => saveRecord(String(app.puzzle.puzzleId), seen2);
    const opened2 = () => {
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
    app.puzzle.on("loaded", feature.bind(opened2));
    opened2();
    if (app.puzzle.currentPuzzle && Framework.getSetting("hidesolved") && app.puzzle.isCompleted()) record({ solved: true });
    return feature.bind(() => {
      const id = String(app.puzzle.puzzleId);
      if (backupOf(progressKey(id)) && recordOf(id)?.link === void 0) opened2();
    });
  }

  // src/puzzle-history/note-layer.js
  var SVG_NS3 = "http://www.w3.org/2000/svg";
  var BACKDROP = "#fff";
  var savedData = (key) => Framework.getData(key);
  var noteLooks = () => ({ outline: readOutline(savedData(OUTLINE_KEY)), boxColor: readBoxColor(savedData(BOX_KEY)), frame: readFrame(savedData(FRAME_KEY)), noteFont: readFont(savedData(FONT_KEY)) });
  function colorsOf(notes, keptColors) {
    const saved = savedColorSet(savedData(COLORS_KEY2), []) ?? keptColors;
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
      const box = Object.assign(document.createElement("div"), { className: TEXT_CLASS2 });
      const ink = colors.get(note.color);
      applyNoteStyle(box, noteStyle(note, note.at, 1, BACKDROP, look, ink, ink));
      box.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg));
      box.append(...noteContent(note.text));
      wrap.append(box);
    }
    const style = svgDocument.createElementNS(SVG_NS3, "style");
    style.textContent = NOTE_TEXT_CSS.join("\n");
    const layer2 = svgDocument.createElementNS(SVG_NS3, "foreignObject");
    const margin = MARGIN_CELLS * cell;
    for (const [name, value] of Object.entries({ x: -margin, y: -margin, width: cols * cell + 2 * margin, height: rows * cell + 2 * margin })) layer2.setAttribute(name, String(value));
    layer2.append(style, svgDocument.importNode(wrap, true));
    return layer2;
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
    const layer2 = noteLayer(notes, { rows, cols, cell: cellSize, cellPx, hidden }, keptColors, svg.ownerDocument);
    if (layer2) svg.append(layer2);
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
    const [notesKey2] = noteKeys;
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
      { side: now, text: saved, time: saved === null ? null : savedTime(saved), notesSaved: savedText(notesKey2), keptColors: null },
      { side: backup, text: copy.text, time: copy.time, notesSaved: new Map(copies).get(notesKey2)?.text ?? null, keptColors: noteColorsOf(latestCopyOf(NOTE_COLORS_KEY)?.text ?? null) }
    ];
    const show = feature.bind(() => {
      if (signal.aborted) return;
      writeStyle(`${RESTORE_DIALOG_CLASS}-style`, RESTORE_CSS);
      for (const { side, text, time, notesSaved: stored2 } of sides) {
        side.date.textContent = text === null ? "Nothing saved" : time === null ? "A save that cannot be read" : `Saved ${new Date(time).toLocaleString()}`;
        side.counts.textContent = notesText(noteCount(stored2));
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
    const countBoard = ({ side, text, notesSaved: stored2, keptColors }) => {
      const board = playBoard(text);
      side.counts.textContent = countsText(board, noteCount(stored2));
      return { side, board, notes: drawableNotes(stored2), keptColors };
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
  var BUTTON3 = `.topbar .${TOP_BUTTON_CLASS}`;
  var CSS3 = [
    `${BUTTON3} { display: flex; flex: none; align-items: center; align-self: center; gap: 7px; box-sizing: border-box; width: auto; height: 30px; margin: 0 10px 0 auto; padding: 0 12px 0 9px; border: 0; border-radius: 8px; background: rgba(255, 255, 255, .16); color: #fff; font: 15px/20px Roboto, Arial, sans-serif; white-space: nowrap; cursor: pointer; }`,
    `${BUTTON3}:hover { background: rgba(255, 255, 255, .28); }`,
    `${BUTTON3}:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`,
    `${BUTTON3} svg, ${BUTTON3} svg * { fill: none !important; }`,
    `${BUTTON3}[${ICON_ONLY}] { margin-right: 6px; padding: 0 5px; }`,
    `${BUTTON3}[${ICON_ONLY}] span { display: none; }`,
    // The timer's own `margin-left: auto` would share the free space with the button's.
    `${BUTTON3} + .game-clock { margin-left: 0; }`,
    `.setting-hidetimer ${BUTTON3} { margin-right: 1rem; }`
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
    writeStyle(`${TOP_BUTTON_CLASS}-style`, CSS3);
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
  var VERSION7 = "0.1.112";
  var SCRIPT_ID7 = "puzzle-history";
  var SCRIPT_NAME7 = "Puzzle History";
  var COPY_EVERY_MS = 6e4;
  var FULL_BAR_CLASS = "puzzle-history-full-bar";
  var OPEN_LABEL = `Open ${SCRIPT_NAME7}`;
  var WELCOME = { line: `The ${SCRIPT_NAME7} button by the timer lists your puzzles.`, button: OPEN_LABEL };
  var FEATURES7 = {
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
    welcomeBar: welcomeBarFeature(SCRIPT_ID7),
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
  var scriptGuard7 = createGuard({ script: SCRIPT_ID7, name: SCRIPT_NAME7, version: VERSION7, features: FEATURES7 });
  function startBackups() {
    const { backup, records, restore, settings, topButton, unsavedMove, welcomeBar } = scriptGuard7.features;
    const dialogs = scriptGuard7.dialogsFor(settings);
    const copy = backup.bind(copier());
    const pictures = createPictures({ feature: scriptGuard7.features.pictures });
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
    const open = createDialog3(scriptGuard7, { name: SCRIPT_NAME7, version: VERSION7, saveLastMove: () => saveLastMove(), copy: copyAndDraw, dropOld: pictures.dropOld });
    const tellFull = () => backup.run(() => {
      writeStyle(`${FULL_BAR_CLASS}-style`, actionBarCss(FULL_BAR_CLASS, "open-list"));
      const action = { act: "open-list", label: OPEN_LABEL };
      showActionBar({ feature: backup, className: FULL_BAR_CLASS, attribute: ["data-full-bar", ""], text: FULL_LINE, action, onAction: () => settings.run(open), onDismiss() {
      } });
    });
    addSettingsEntry(dialogs, settings, { name: "puzzlehistory", content: SCRIPT_NAME7, open });
    if (!settings.off) topButton.run(() => addTopButton({ feature: topButton, name: SCRIPT_NAME7, open: () => settings.run(open) }));
    if (!topButton.off) offerWelcomeBar({ script: SCRIPT_ID7, name: SCRIPT_NAME7, about: WELCOME, store: scriptGuard7.storeFor(welcomeBar), feature: welcomeBar, settings, open });
    records.run(() => {
      ensureRecord = recordPuzzles(scriptGuard7);
    });
    unsavedMove.run(() => {
      saveLastMove = saveUnsavedMove(scriptGuard7);
    });
    restore.run(() => offerRestore(scriptGuard7));
    scriptGuard7.features.pictures.run(pictures.dropOld);
    copyAndDraw();
    window.addEventListener("focus", forgetTotal);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) copyAndDraw();
      else forgetTotal();
    });
    window.addEventListener("pagehide", copy);
    backup.run(() => window.setInterval(() => copyAndDraw({ timer: true }), COPY_EVERY_MS));
  }
  launch(SCRIPT_ID7, () => {
    onSudokuPad(() => scriptGuard7.start(startBackups, {
      roots: () => ({
        PuzzleLoader: typeof PuzzleLoader === "undefined" ? void 0 : PuzzleLoader,
        PuzzleTools: typeof PuzzleTools === "undefined" ? void 0 : PuzzleTools,
        SvgRenderer: typeof SvgRenderer === "undefined" ? void 0 : SvgRenderer
      })
    }));
    onDocumentReady(recordDifficulty);
  });

  // src/text-anywhere/constants.js
  var SCRIPT_ID8 = "text-anywhere";
  var SCRIPT_NAME8 = "Text Anywhere";
  var TOOL_NAME = "textanywhere";
  var LAYER_ID2 = `${CLASS_PREFIX7}layer`;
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
  var DEFAULT_COLOR2 = 2;
  var DEFAULT_INK = "#525252";
  var PEN_PRESET = "pen";
  var START_PRESET = PAGE_PRESETS[0];
  var SELECTION_TINT_PERCENT = 25;
  var MIN_BOX_EM = [3, LINE_HEIGHT];
  var GRABBABLE_EM = 0.25;
  var CLICK_SLOP = 4;
  var RECTANGLE_CLICK_PX = 8;
  var TEXT_BOX_CLASS = `${CLASS_PREFIX7}textbox`;
  var CLEAR_CLASS = `${CLASS_PREFIX7}clear`;
  var SETTINGS_CLASS = `${CLASS_PREFIX7}settings`;
  var BACKGROUND_CLASS = `${CLASS_PREFIX7}background`;
  var BACKGROUND_FILL_CLASS = `${CLASS_PREFIX7}background-fill`;
  var SELECTED_CLASS = `${CLASS_PREFIX7}selected`;
  var MOVING_OPACITY = 0.6;
  var FADE_IN_MS = 80;
  var FADE_IN_EASE = "cubic-bezier(0, 0, 0, 1)";
  var MOTION_OK = "(prefers-reduced-motion: no-preference)";
  var EMPTY_CLASS = `${CLASS_PREFIX7}empty`;
  var ENTERING_CLASS = `${CLASS_PREFIX7}entering`;
  var HELD_CURSOR_CLASS = `${CLASS_PREFIX7}holding-cursor`;
  var HELD_CURSOR_VAR = "--text-anywhere-held-cursor";
  var BOARD_NOTES_CLASS = `${CLASS_PREFIX7}board`;
  var SCREEN_NOTES_CLASS = `${CLASS_PREFIX7}screen`;
  var ACTIVE_CLASS = `${CLASS_PREFIX7}active`;
  var HANDLE_CLASS = `${CLASS_PREFIX7}resize`;
  var SELECTION_CLASS = `${CLASS_PREFIX7}selection`;
  var NUDGING_CLASS = `${CLASS_PREFIX7}nudging`;
  var HOVERED_CLASS = `${CLASS_PREFIX7}hovered`;
  var GUIDE_CLASS = `${CLASS_PREFIX7}snap-guide`;
  var GUIDE_PX = 1;
  var SELECTION_OUTLINE_PX = 2;
  var SELECTION_OFFSET_PX = 2;
  var OPEN_OUTLINE_CLASS = `${CLASS_PREFIX7}open-outline`;
  var HANDLE_PX = 11;
  var RECTANGLE_CLASS = `${CLASS_PREFIX7}selection-rectangle`;
  var TRAY_CLASS2 = `${CLASS_PREFIX7}tray`;
  var SLIDERS_CLASS = `${CLASS_PREFIX7}sliders`;
  var SLIDER_ROW_CLASS = `${CLASS_PREFIX7}slider`;
  var SLIDER_ROWS_CLASS = `${CLASS_PREFIX7}slider-rows`;
  var HIDE_ALL_CLASS = `${CLASS_PREFIX7}hide-all`;
  var HIDDEN_CLASS = `${CLASS_PREFIX7}hidden`;
  var SIZE_SLIDER = `${CLASS_PREFIX7}size`;
  var OPACITY_SLIDER2 = `${CLASS_PREFIX7}opacity`;
  var SIZE_LABEL = "Size";
  var OPACITY_LABEL2 = "Opacity";
  var COLORS_STYLE_ID = `${CLASS_PREFIX7}colors`;
  var PANEL_STYLE_ID = `${CLASS_PREFIX7}style`;
  var TOOL_BUTTON_STYLE_ID = `${CLASS_PREFIX7}button-style`;
  var OK_LABEL = "OK";
  var HIT_MARGIN_PX = 4;
  var TEXT_GLYPH = '<path d="M8 16.5l4-8 4 8M9.5 14h5"/>';
  var STICKY_NOTE = '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/><path d="M8 9h8M8 13h5"/>';
  var BUTTON_ICON = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${STICKY_NOTE}</svg>`;

  // src/text-anywhere/features.js
  var toolNamesFor = (names, event) => event && event.type === "keydown" && event.eventPhase !== 0 ? names.filter((name) => name !== TOOL_NAME) : names;
  var LETTER_MODE_CLASS = "input-letter";
  var TEXT_KEY = "t";
  var wantsTextTool = (event, { tool, letterMode, dialogOpen, inField }) => typeof event.key === "string" && event.key.toLowerCase() === TEXT_KEY && !hasChord(event) && !event.isComposing && tool !== TOOL_NAME && !letterMode && !dialogOpen && !inField;

  // src/text-anywhere/keys.js
  var OLD_KEY_PREFIX = "DrawTool_";
  var COLOR_KEY = KEY_PREFIX2 + "color";
  var WIDTH_KEY = KEY_PREFIX2 + "width";
  var OPACITY_KEY = KEY_PREFIX2 + "opacity";
  var SIZE_SHOWN_KEY = KEY_PREFIX2 + "sizeShown";
  var OPACITY_SHOWN_KEY = KEY_PREFIX2 + "opacityShown";
  var BACKGROUND_KEY = KEY_PREFIX2 + "background";
  var OLD_NOTES_PREFIX = OLD_KEY_PREFIX + "drawing_";
  var RESTARTED_PREFIX = KEY_PREFIX2 + "restarted_";
  var notesKey = (key) => NOTES_PREFIX + key;
  var restartedKey = (key) => RESTARTED_PREFIX + key;
  var changesKey = (key) => CHANGES_PREFIX + key;
  var oldKey = (key) => {
    if (key.startsWith(NOTES_PREFIX)) return OLD_NOTES_PREFIX + key.slice(NOTES_PREFIX.length);
    return OLD_KEY_PREFIX + key.slice(KEY_PREFIX2.length);
  };
  var newKey = (key) => key.startsWith(OLD_KEY_PREFIX) ? KEY_PREFIX2 + key.slice(OLD_KEY_PREFIX.length) : key;
  var withNewKeys = (data) => Object.fromEntries(Object.entries(data).filter(([key]) => newKey(key) === key || !Object.hasOwn(data, newKey(key))).map(([key, value]) => [newKey(key), value]));

  // src/text-anywhere/geometry.js
  var cross = ([ax, ay], [bx, by], [cx, cy]) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  var segmentsCross = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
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
    const stored2 = storedPoint(note);
    return note[SHOWN_AT]?.from === stored2 ? note[SHOWN_AT].point : stored2;
  };
  function boardView2(note, toBoard) {
    if (note.fixed) return { ...note, at: toBoard(drawnPoint(note)) };
    return drawnPoint(note) === note.at ? note : { ...note, at: drawnPoint(note) };
  }
  var screenPoint = (note, toScreen) => note.fixed ? drawnPoint(note) : toScreen(drawnPoint(note));
  function noteScreenBox(note, map, outline) {
    const box = noteBox(boardView2(note, map.toBoard), outline);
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

  // src/text-anywhere/note-look.js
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
  var readColor = (saved) => savedColorNumber(saved) ?? DEFAULT_COLOR2;
  var readWidth = (saved) => savedSliderValue(WIDTH_RANGE, saved) ?? DEFAULT_WIDTH;
  var readBackground = readFlag;
  var BOX_CUSTOM = "custom";
  var BOX_CUSTOM_LABEL = "Own";
  var boxChoice = (setting) => Object.hasOwn(BOX_PRESETS, setting) ? setting : BOX_CUSTOM;
  var renderFontChoice = (font) => `<select data-role="font-choice" aria-label="Font">${Object.entries(FONTS).map(([value, label]) => `<option value="${value}"${value === font ? " selected" : ""}>${label}</option>`).join("")}</select>`;
  var HALO_CELL_COLOR = "#8fb8e8";
  var SAMPLE_BOX_STYLE = `display:inline-block;${BOX_SHAPE_CSS}`;
  var FRAME_CHOICES2 = [["off", "None"], ["on", "Thin gray"]];
  function renderSamplePicks({ outline, box, custom, frame, textColor }) {
    const pickButton = (role, value, label, pressed, sample) => `<button type="button" class="${CLASS_PREFIX7}pick" data-role="${role}" data-value="${value}" aria-label="${escapeHtml(label)}" aria-pressed="${pressed}">${sample}<span class="${CLASS_PREFIX7}pick-label">${escapeHtml(label)}</span></button>`;
    const row = (title, note, buttons, after = "") => `<div class="${CLASS_PREFIX7}section-title">${title}<span class="${CLASS_PREFIX7}pick-note">${note}</span></div><div class="${CLASS_PREFIX7}pick-row">${buttons.join("")}</div>${after}`;
    const halo = (name) => `<span class="${CLASS_PREFIX7}sample" data-cell style="background:${HALO_CELL_COLOR};color:${escapeHtml(textColor)};font-size:20px;text-shadow:${escapeHtml(haloShadow(name, PAGE_BACKGROUND))}">A</span>`;
    const boxed2 = (fill, framed) => `<span class="${CLASS_PREFIX7}sample" style="color:${escapeHtml(textColor)};font-size:18px"><span style="${SAMPLE_BOX_STYLE};background:${escapeHtml(fill)};box-shadow:${frameShadow(framed)}">A=B</span></span>`;
    const choice = boxChoice(box);
    const fillFor = (id) => id === BOX_CUSTOM ? custom : boxFill(id, textColor);
    return row("Halo round the letters", "for notes without a box", OUTLINES.map((name) => pickButton("outline-pick", name, OUTLINE_LABELS[name], outline === name, halo(name)))) + row(
      "Box color",
      "for notes with Background on",
      [...Object.keys(BOX_PRESETS), BOX_CUSTOM].map((id) => pickButton("box-pick", id, BOX_PRESETS[id] ?? BOX_CUSTOM_LABEL, choice === id, boxed2(fillFor(id), frame))),
      choice === BOX_CUSTOM ? `<input type="color" class="${CLASS_PREFIX7}swatch" data-role="box-custom" value="${escapeHtml(custom)}" aria-label="Own box color" title="Own box color">` : ""
    ) + row(
      "Box border",
      "the line round a note with a box",
      FRAME_CHOICES2.map(([value, label]) => pickButton("frame-pick", value, label, frame === (value === "on"), boxed2(fillFor(choice), value === "on")))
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
  var readOpacity = (saved) => savedSliderValue(OPACITY_RANGE, saved) ?? DEFAULT_OPACITY;

  // src/text-anywhere/saved-looks.js
  var PRESET_LABELS2 = {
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
  var dialogPalette2 = (presetsOff) => presetsOff ? { pages: [], note: "" } : readPalettePages(SCRIPT_ID8);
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
  function saveLook(store2, row, value) {
    if (sameValue(value, row.fallback) && store2.getData(oldKey(row.key)) !== null) store2.setData(row.key, value);
    else saveRow(store2, row, value);
  }
  var readLooks = (store2, looks = LOOKS) => (
    /** @type {import('./types.js').NoteLooks} */
    readTable(looks, store2)
  );
  var dialogDefaults = () => (
    /** @type {import('./types.js').NoteLooks} */
    tableDefaults(LOOKS)
  );
  var READERS7 = { [COLORS_KEY2]: (data) => pastedColorSet(data, NOTE_PRESETS), ...pasteReaders(LOOKS) };
  var copiedSettings7 = (store2, looks = LOOKS) => copiedSettingsWithColors(looks, store2, COLORS_KEY2, NOTE_PRESETS);

  // src/text-anywhere/old-keys.js
  function copyOldKey(store2, key) {
    if (store2.getData(key) !== null) return true;
    const saved = store2.getData(oldKey(key));
    if (saved === null) return true;
    store2.setData(key, saved);
    return store2.getData(key) !== null;
  }
  function copyOldKeys(store2) {
    for (const key of [COLOR_KEY, BACKGROUND_KEY, COLORS_KEY2, ...tableKeys(LOOKS)]) copyOldKey(store2, key);
    if (store2.getData(INDEX_KEY) !== null) return;
    let puzzles2 = [];
    try {
      puzzles2 = readIndex(store2.getData(oldKey(INDEX_KEY)));
    } catch (error) {
      console.warn(`text-anywhere: ${error.message}; the notes it lists stay under ${OLD_KEY_PREFIX} keys only`);
    }
    const copied = puzzles2.map((puzzle) => copyOldKey(store2, notesKey(puzzle)));
    if (copied.every(Boolean)) copyOldKey(store2, INDEX_KEY);
  }
  function hasSavedData(store2) {
    const saved = (key) => [key, oldKey(key)].map((name) => store2.getData(name)).filter((value) => value !== null);
    if ([COLOR_KEY, BACKGROUND_KEY, COLORS_KEY2, ...tableKeys(LOOKS)].some((key) => saved(key).length > 0)) return true;
    return saved(INDEX_KEY).some((value) => {
      try {
        return readIndex(value).length > 0;
      } catch {
        return true;
      }
    });
  }

  // src/text-anywhere/page.js
  var boardSvg2 = () => Framework.app.svgRenderer.getElem();
  var ABOVE_NOTES = `.dialog-overlay, #appmenu, [role="menu"], #${NOTICE_HOST_ID}`;
  var CONTROLS = `.topbar, ${ABOVE_NOTES}, button, a, input, select, textarea`;
  var isLayoutOnly = (element2) => {
    if (element2.tagName !== "DIV") return false;
    const style = window.getComputedStyle(element2);
    const ownText = [...element2.childNodes].some((node) => node.nodeType === window.Node.TEXT_NODE && node.textContent.trim() !== "");
    return !ownText && style.backgroundColor === "rgba(0, 0, 0, 0)" && style.backgroundImage === "none";
  };
  var overControl = (event) => {
    if (!(event.target instanceof window.Element)) return false;
    if (event.target.closest(CONTROLS) !== null) return true;
    const box = event.target.closest(CONTROLS_SELECTOR);
    if (box === null) return false;
    return document.elementsFromPoint(event.clientX, event.clientY).some((element2) => box.contains(element2) && !isLayoutOnly(element2));
  };
  function notesLayer() {
    let layer2 = document.getElementById(LAYER_ID2);
    if (!layer2) {
      layer2 = document.createElement("div");
      layer2.id = LAYER_ID2;
      document.body.appendChild(layer2);
    }
    return layer2;
  }
  var eventPoint = (event) => [event.clientX, event.clientY];
  var boardSize = () => Math.max(Framework.app.puzzle.rows, Framework.app.puzzle.cols);
  function boardMap() {
    const svg = boardSvg2();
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
  var NOTE_ELEMENT = /* @__PURE__ */ Symbol("note element");
  var SCROLL = /* @__PURE__ */ Symbol("scroll");
  var cornerPoint = (box, corner, opposite = false) => [0, 1].map((i) => corner[i] < 0 !== opposite ? [box.left, box.top][i] : [box.right, box.bottom][i]);
  function placeOver(element2, { left, top, right, bottom }, offset = [0, 0]) {
    Object.assign(element2.style, { left: `${roundToTenth(left + offset[0])}px`, top: `${roundToTenth(top + offset[1])}px`, width: `${roundToTenth(right - left)}px`, height: `${roundToTenth(bottom - top)}px` });
  }
  var cornerCursor = (corner) => corner[0] * corner[1] > 0 ? "nwse-resize" : "nesw-resize";
  function holdCursor(cursor) {
    const root = document.documentElement;
    root.classList.toggle(HELD_CURSOR_CLASS, cursor !== null);
    if (cursor === null) root.style.removeProperty(HELD_CURSOR_VAR);
    else root.style.setProperty(HELD_CURSOR_VAR, cursor);
  }
  function contentBox(element2, unit = 1) {
    const { left, top, right, bottom } = element2.getBoundingClientRect();
    const style = window.getComputedStyle(element2);
    const pad = (side) => parseFloat(style[`padding${side}`]) * unit;
    return { left: left + pad("Left"), top: top + pad("Top"), right: right - pad("Right"), bottom: bottom - pad("Bottom") };
  }
  var scrollRoom = (element2) => element2.scrollHeight - element2.clientHeight;
  function markScrolling(element2) {
    element2.classList.toggle(SCROLLS_CLASS, scrollRoom(element2) > 1);
  }
  var noteOf = (event) => event.target instanceof window.Element ? event.target.closest(`#${LAYER_ID2} .${TEXT_CLASS2}`) : null;
  var dialogIsOpen = () => document.querySelector(".dialog") !== null;

  // src/text-anywhere/styles.js
  var LAYER_Z = 20;
  var COLOR_LABEL_REM = 1.7;
  var HIDE_BUTTON_REM = 2.8;
  var HIDE_ICON_REM = 2.2;
  var CONTROL_COLUMNS = { [CLEAR_CLASS]: 1, [BACKGROUND_CLASS]: 2, [SETTINGS_CLASS]: 3 };
  var PANEL = ".tool-textanywhere .controls-input";
  var HIDE_ALL = `${PANEL} button.${HIDE_ALL_CLASS}`;
  var CONTROL_BUTTONS2 = Object.keys(CONTROL_COLUMNS).map((name) => `${PANEL} button.${name}`).join(", ");
  var hoverShare = (percent) => `color-mix(in srgb, ${SUDOKUPAD_PURPLE} min(100%, calc(${percent}% / var(${NOTE_OPACITY_VAR}))), transparent)`;
  var hoverLook = (outlinePercent, fillPercent) => `outline: 1px solid ${hoverShare(outlinePercent)}; outline-offset: 2px; background-image: linear-gradient(${hoverShare(fillPercent)}, ${hoverShare(fillPercent)});`;
  var IDLE_NOTE = `.${ACTIVE_CLASS} .${TEXT_CLASS2}:not(.${TEXT_BOX_CLASS}, .${SELECTED_CLASS})`;
  var TOOL_BUTTON_CSS = [
    // SudokuPad's CSS fills the paths in a tool button's icon, which would turn the note into a solid square.
    `#control-${TOOL_NAME} :is(path, circle, rect, ellipse) { fill: none !important; }`,
    // The tool bar is a grid and stock buttons have order 0, so Text Anywhere's stays last whenever another is added.
    `.controls-tool #control-${TOOL_NAME} { order: 1; }`
  ].join("\n");
  var PANEL_CSS2 = [
    ...panelCss({ panel: PANEL, colorButton: "button.digit", controlButtons: CONTROL_BUTTONS2, pressButtons: HIDE_ALL, tray: TRAY_CLASS2, sliders: SLIDERS_CLASS, sliderRow: SLIDER_ROW_CLASS, picker: `${CLASS_PREFIX7}picker`, wedgeSlider: SIZE_SLIDER, fadeSlider: OPACITY_SLIDER2 }),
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
    `#${LAYER_ID2}.${HIDDEN_CLASS} { visibility: hidden; }`,
    `.${BACKGROUND_CLASS}[aria-pressed="mixed"] { outline: 2px dashed ${SUDOKUPAD_PURPLE}; }`,
    ...PEN_COLOR_NUMBERS.map((n) => `${PANEL} button[data-key="${n}"] { grid-row: ${Math.ceil(n / PANEL_COLUMNS)} / span 1; grid-column: ${(n - 1) % PANEL_COLUMNS + 1} / span 1; }`),
    pickerCss(CLASS_PREFIX7, TOOL_NAME),
    `#${LAYER_ID2} { position: fixed; inset: 0; z-index: ${LAYER_Z}; pointer-events: none; overflow: hidden; }`,
    // SudokuPad blurs the board under a dialog opened with `overlayBlur` (`body.overlay-visible .boardsvg > *`), to hide the grid while paused. The notes would give the solve
    // away, so they blur with it and take no pointer.
    `body.overlay-visible #${LAYER_ID2} { filter: blur(${DIALOG_BLUR_PX}px); }`,
    `body.overlay-visible #${LAYER_ID2} * { pointer-events: none !important; }`,
    ...NOTE_TEXT_CSS,
    // A thin bar whose room is kept whether it shows or not, so the text does not wrap again as it appears.
    // A closed note that scrolls always shows it, in the note's own color, so a solver sees there is more text; it fades with the note.
    // The open box's bar stays out of the way until the pointer is over it.
    `.${TEXT_CLASS2}.${SCROLLS_CLASS} { overflow-y: auto; scrollbar-width: thin; scrollbar-color: currentColor transparent; }`,
    `.${TEXT_CLASS2}.${TEXT_BOX_CLASS}.${SCROLLS_CLASS} { scrollbar-color: transparent transparent; }`,
    `.${TEXT_CLASS2}.${TEXT_BOX_CLASS}.${SCROLLS_CLASS}:hover { scrollbar-color: currentColor transparent; }`,
    // Under every other tool a press or move over a note goes to what lies under it. Under this one an idle note shows a faint outline and fill on hover, so a click reads as
    // selecting it, not starting a new note. Each share is divided by the note's opacity (capped at all of it), so a faded note's cue stays as visible as the note.
    // The fill is a background image because the note's inline background color, empty or its box, wins over any stylesheet color.
    `.${ACTIVE_CLASS} .${TEXT_CLASS2}:not(.${TEXT_BOX_CLASS}) { pointer-events: auto; cursor: move; }`,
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
    `.${ACTIVE_CLASS} .${TEXT_CLASS2}:not(.${TEXT_BOX_CLASS}) .${CHECK_CLASS} { cursor: pointer; }`,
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
      return offBoardInk(ink, behind, note.color === DEFAULT_COLOR2) || css;
    }
    function shadeKey() {
      const page = darkPageColor();
      if (!page) return "";
      return JSON.stringify([page, litBox(), state.colorSet?.colors ?? PEN_COLOR_NUMBERS.map(penColor)]);
    }
    function styleNote(element2, note, map) {
      const backdrop = backdropOf(note, map);
      applyNoteStyle(element2, noteStyle(note, screenPoint(note, map.toScreen), map.scale, backdrop, state.look, noteInk(note, backdrop)));
      element2.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg));
    }
    function newTextBox(note, map) {
      const element2 = document.createElement("div");
      element2.className = `${TEXT_CLASS2} ${TEXT_BOX_CLASS}`;
      element2.textContent = note.text;
      styleNote(element2, note, map);
      return element2;
    }
    return { noteInk, noteContent, backdropOf, shadeKey, forgetPenColors, styleNote, newTextBox };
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
      nameToolButton(button, SCRIPT_NAME8, guard.offNote([textTool]));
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
    [OPACITY_SLIDER2]: { name: "opacity", shown: "opacityShown", label: OPACITY_LABEL2, range: OPACITY_RANGE, read: readOpacity, panelRange: () => OPACITY_RANGE, change: (value) => (note) => ({ ...note, opacity: value }) }
  };
  function createLooks({ boardNotes, presets, savedData: savedData2, state, parts }) {
    function changeOpen(change) {
      parts.noteList.writeNote(state.textBox.index, change(state.textBox.note));
      parts.panel.showPanelValues();
    }
    function setColor(next) {
      state.color = next;
      savedData2.setData(COLOR_KEY, state.color);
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
    function showColors2() {
      writeStyle(COLORS_STYLE_ID, state.colorSet ? colorSetCss(state.colorSet.colors, colorVar) : "");
    }
    function adoptColors2(next) {
      state.colorSet = next;
      showColors2();
      refreshPickers(CLASS_PREFIX7, (n) => state.colorSet.colors[n]);
    }
    function saveColors2(next, picked = PEN_COLOR_NUMBERS) {
      savedData2.setData(COLORS_KEY2, storedColorPicks(next, picked, readNoteColorSet(savedData2.getData(COLORS_KEY2))));
      adoptColors2(next);
    }
    function showBoxes() {
      boardNotes.run(() => {
        if (Framework.app.puzzle.currentPuzzle) parts.noteList.redraw();
      });
    }
    function writeLook(row, value) {
      Object.assign(state.look, { [row.name]: value });
      saveLook(savedData2, row, value);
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
    const startingColors = (pages = dialogPalette2(presets.off).pages) => startColorSet(pages, readCellColor, readPenColor);
    const firstColors = (pages) => state.freshInstall ? startingColors(pages) : penColorSet(readPenColor);
    function saveFirstColors() {
      if (state.colorSet) return;
      const saved = readNoteColorSet(savedData2.getData(COLORS_KEY2));
      if (saved) adoptColors2(saved);
      else saveColors2(firstColors());
    }
    function saveLostColors() {
      if (state.colorSet && !readNoteColorSet(savedData2.getData(COLORS_KEY2))) saveColors2(state.colorSet);
    }
    const keepStartingColors = () => {
      if (state.freshInstall) saveFirstColors();
    };
    function saveChoices(colors, rows, looks, picked) {
      if (colors) saveColors2(colors, picked);
      else if (rows.length) keepStartingColors();
      for (const row of rows) writeLook(row, looks[row.name]);
      showLooks(rows);
      parts.panel.showPanelValues();
    }
    function applyPasted(values) {
      const rows = LOOKS.filter(({ key }) => key in values);
      saveChoices(COLORS_KEY2 in values ? readNoteColorSet(values[COLORS_KEY2]) : null, rows, Object.fromEntries(rows.map(({ name, key }) => [name, values[key]])));
    }
    const backgroundShown = () => {
      const notes = targetNotes();
      return notes ? panelLooks(notes).bg : state.background;
    };
    function setBackground(on) {
      state.background = on;
      savedData2.setData(BACKGROUND_KEY, on);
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
    return { showBoxes, showColors: showColors2, startingColors, applyPasted, saveChoices, keepStartingColors, saveColors: saveColors2, saveFirstColors, saveLostColors, firstColors, backgroundShown, slideLook, pressBackground, panelValues, panelRange, stepSize, pickColor };
  }

  // src/text-anywhere/dialog.js
  function createDialog4({ version, guard, storage, settingsUi, presets, savedData: savedData2, dialogs, state, parts }) {
    const snapshotSave3 = () => snapshotStore(savedData2, [COLORS_KEY2, ...tableKeys(LOOKS)], () => {
      const wasColorSet = state.colorSet;
      const wasLooks = { ...state.look };
      return () => {
        state.colorSet = wasColorSet;
        Object.assign(state.look, wasLooks);
        parts.panel.showSliderRows();
        parts.panel.showPanelValues();
        parts.looks.showColors();
        if (state.colorSet) refreshPickers(CLASS_PREFIX7, (n) => state.colorSet.colors[n]);
        parts.looks.showBoxes();
      };
    });
    const DIALOG_ID8 = `${CLASS_PREFIX7}dialog`;
    const DIALOG_STYLE_ID7 = `${DIALOG_ID8}-style`;
    const DIALOG_CSS7 = [
      // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
      `#${DIALOG_ID8} .${CLASS_PREFIX7}section-title { font-weight: 600; margin: 4px 0 0; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}pick-note { display: inline; margin: 0 0 0 8px; font-weight: 400; font-size: 0.85em; opacity: 0.8; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}slider-setting { display: grid; grid-template-columns: 4.5em 110px 2.5em; column-gap: 8px; align-items: center; margin: 0; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}colors-row { display: flex; align-items: flex-start; gap: 28px; margin: 4px 0; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}colors-row .${CLASS_PREFIX7}color-block { margin: 0; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}slider-column { margin-top: 4px; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}slider-setting input { width: 100%; min-width: 0; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}under { margin: 0 0 10px ${FIELD_INDENT_PX}px; color: ${FIELD_INDENT_COLOR}; white-space: nowrap; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}font-row { display: flex; align-items: center; gap: 10px; margin: 6px 0 0; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}font-row .${CLASS_PREFIX7}section-title { margin: 0; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}pick-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 2px 0; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}pick { box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 4px; width: auto; height: auto; min-width: 0; margin: 0; padding: 4px 4px 6px; line-height: 1.2; border: 2px solid transparent; border-radius: 8px; background: none; color: inherit; font: inherit; cursor: pointer; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}pick[aria-pressed="true"] { border-color: #000; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}sample { box-sizing: border-box; display: flex; align-items: center; justify-content: center; width: 64px; height: 22px; border-radius: 6px; font-weight: 600; line-height: 1; }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}sample[data-cell] { border: 1px solid rgb(0 0 0 / .25); }`,
      `#${DIALOG_ID8} .${CLASS_PREFIX7}pick-label { font-size: 0.85em; }`,
      `#${DIALOG_ID8} input.${CLASS_PREFIX7}swatch[data-role="box-custom"] { display: block; margin: 0 0 6px; }`,
      colorBlockCss(CLASS_PREFIX7, `#${DIALOG_ID8}`),
      // The pulldowns are as wide as their longest option, not as the dialog's column (after colorBlockCss, whose rule they override).
      `#${DIALOG_ID8} .${CLASS_PREFIX7}color-choice { width: auto; min-width: 0; }`,
      // The block is as wide as its pulldown, so the swatch grid, which takes the block's width, ends where the pulldown does.
      `#${DIALOG_ID8} .${CLASS_PREFIX7}color-block { justify-content: start; gap: 4px; margin: 4px 0; }`
    ].join("\n");
    function openDialog3() {
      const { pages, note: paletteNote } = dialogPalette2(presets.off);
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
        prefix: CLASS_PREFIX7,
        name: SCRIPT_NAME8,
        version,
        detailsPage: "text-anywhere.html",
        off: guard.off,
        bodyId: DIALOG_ID8,
        styleId: DIALOG_STYLE_ID7,
        css: DIALOG_CSS7,
        changed: () => chosenColors.size > 0 || looksToSave().length > 0,
        snapshot: snapshotSave3,
        feature: settingsUi,
        save: () => {
          parts.looks.saveChoices(chosenColors.size ? draft : null, looksToSave(), draftLooks, chosenColors);
        },
        copyPaste: {
          // A copy with the saved settings off says so, not the defaults as if saved.
          copied: () => storage.runInDialog(() => copiedSettings7(savedData2)),
          readers: READERS7,
          upgrade: withNewKeys,
          apply: (values) => {
            parts.looks.applyPasted(values);
            draftLooks = withPasted(LOOKS, draftLooks, values);
            if (BOX_KEY in values) draftCustom = savedHex(state.look.boxColor) ?? draftCustom;
            if (COLORS_KEY2 in values) {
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
      const sliderRowHtml = ({ name, shown, label, range }) => `<div class="${CLASS_PREFIX7}slider-setting"><label for="${CLASS_PREFIX7}setting-${name}">${label}</label><input type="range" id="${CLASS_PREFIX7}setting-${name}" data-role="slider" data-look="${name}" min="${range.min}" max="${range.max}" step="${range.step}" value="${draftLooks[name]}"><output data-readout="${name}">${sliderReadout(range, draftLooks[name])}</output></div><label class="${CLASS_PREFIX7}under"><input type="checkbox" class="${SWITCH_CLASS}" data-role="shown" data-look="${shown}"${draftLooks[shown] ? " checked" : ""}>Slider in panel</label>`;
      const draw = () => {
        const options = presetChoices(draft.preset, presetOptions(pages.length), PRESET_LABELS2);
        const html = `<div class="${CLASS_PREFIX7}section-title">Colors</div><div class="${CLASS_PREFIX7}colors-row">` + renderColorBlock({ prefix: CLASS_PREFIX7, label: "Text color preset", options, swatches: PEN_COLOR_NUMBERS.map((n) => ({ key: String(n), value: draft.colors[n], label: `Text color ${n}` })) }) + `<div class="${CLASS_PREFIX7}slider-column">${Object.values(SLIDER_LOOKS).map(sliderRowHtml).join("")}</div></div>` + paletteNoteHtml(paletteNote, PRESETS_LEFT_OUT) + (draft.missing.length ? `<div data-role="missing-note">${missingColorsText(draft.missing, draft.fromPreset)}</div>` : "") + `<div class="${CLASS_PREFIX7}font-row"><span class="${CLASS_PREFIX7}section-title">Font</span>${renderFontChoice(draftLooks.noteFont)}</div>` + renderSamplePicks({ outline: draftLooks.outline, box: draftLooks.boxColor, custom: draftCustom, frame: draftLooks.frame, textColor: draft.colors[state.color] });
        redrawKeepingFocus(box, () => {
          box.innerHTML = html;
        });
      };
      draw();
      box.addEventListener("input", settingsUi.bind((event) => {
        const target = event.target;
        if (!target.matches('input[data-role="slider"]')) return;
        const name = target.dataset.look;
        const { read, range } = Object.values(SLIDER_LOOKS).find((slider2) => slider2.name === name);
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
    return { openDialog: openDialog3 };
  }

  // src/text-anywhere/panel.js
  function createPanel({ textTool, settingsUi, state, parts }) {
    const SETTINGS_LABEL2 = "Text Anywhere settings";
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
      tray.className = TRAY_CLASS2;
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
      settings.title = SETTINGS_LABEL2;
      settings.setAttribute("aria-label", SETTINGS_LABEL2);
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
        const slider2 = (
          /** @type {HTMLInputElement} */
          document.getElementById(id)
        );
        const { min, max, step } = parts.looks.panelRange(id);
        Object.assign(slider2, { min: String(min), max: String(max), step: String(step) });
        slider2.value = String(looks[row.name]);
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
      installHoldToEdit({ prefix: CLASS_PREFIX7, tool: TOOL_NAME, label: "Text color", colorOf: (n) => state.colorSet.colors[n], save: (n, value) => parts.looks.saveColors(editedColorSet(state.colorSet, Number(n), value), [n]), guard: (toggle) => textTool.run(toggle) });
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
      color: DEFAULT_COLOR2,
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
      // True from `pagehide` until `pageshow`, which fires when the browser brings the same page back from its back/forward cache.
      pageLeft: false,
      // True from a press that only finished a text box until its release, so the press does nothing else on the page.
      pressFinishedText: false,
      /** @type {TextNote[]} */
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
      /** @type {{ saved: TextNote[], record: import('./types.js').MarkRecord } | null} */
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
    function noteGroups(layer2) {
      if (groups?.board.parentNode !== layer2) {
        const [board, screen] = [BOARD_NOTES_CLASS, SCREEN_NOTES_CLASS].map((name) => Object.assign(document.createElement("div"), { className: name }));
        layer2.prepend(board, screen);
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
    function showNote(element2, note, map, backdrop = parts.noteView.backdropOf(note, map)) {
      const shown = shownNotes.get(element2) ?? {};
      if (shown.text !== note.text) element2.replaceChildren(...parts.noteView.noteContent(note.text));
      const ink = parts.noteView.noteInk(note, backdrop);
      const style = note.fixed ? noteStyle(note, drawnPoint(note), map.scale, backdrop, state.look, ink) : noteStyle(note, drawnPoint(note), 1, backdrop, state.look, ink);
      const drawn = JSON.stringify(style);
      if (drawn !== shown.drawn) {
        applyNoteStyle(element2, style);
        element2.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg));
      }
      shownNotes.set(element2, { ...shown, note, text: note.text, drawn });
    }
    function orderNotes(notes) {
      const kept2 = new Set(notes.map(({ element: element2 }) => element2));
      for (const group of [groups.board, groups.screen]) for (const child of [...group.children]) if (!kept2.has(child)) child.remove();
      const inserted = [];
      for (const group of [groups.board, groups.screen]) {
        let next = group.firstChild;
        for (const { element: element2, note } of notes) {
          if ((note.fixed ? groups.screen : groups.board) !== group) continue;
          if (element2 === next) {
            next = next.nextSibling;
            continue;
          }
          group.insertBefore(element2, next);
          inserted.push(element2);
        }
      }
      return inserted;
    }
    const measuredFor = (note, map) => JSON.stringify([note.text, note.size, note.box, Boolean(note.bg), state.look.outline, layerFont, note.fixed ? map.scale : null]);
    function measureNotes(notes, map) {
      const stale = notes.filter(({ element: element2, note }) => shownNotes.get(element2).measured !== measuredFor(note, map));
      const rooms = stale.map(({ element: element2 }) => scrollRoom(element2));
      stale.forEach(({ element: element2 }, i) => element2.classList.toggle(SCROLLS_CLASS, rooms[i] > 1));
      const boxes = stale.map(({ element: element2, note }) => contentBox(element2, note.fixed ? 1 : map.scale));
      stale.forEach(({ element: element2, note }, i) => {
        note[DRAWN_SIZE] = [boxes[i].right - boxes[i].left, boxes[i].bottom - boxes[i].top].map((side) => side / map.scale);
        shownNotes.get(element2).measured = measuredFor(note, map);
      });
      return stale;
    }
    function renderNotes() {
      const layer2 = notesLayer();
      const svg = boardSvg2();
      watchBoard(svg);
      const map = boardMap();
      if (!map) return;
      lastLayout = layoutKey(map);
      state.shadedFor = parts.noteView.shadeKey();
      const font = noteFontFamily(state.look.noteFont, window.getComputedStyle(svg).fontFamily);
      if (font !== layerFont) layer2.style.fontFamily = layerFont = font;
      noteGroups(layer2);
      placeBoardGroup(map);
      const claimed = /* @__PURE__ */ new Set();
      const notes = state.puzzleNotes.flatMap((note, index) => {
        if (state.textBox && state.textBox.index === index) return [];
        if (!note[NOTE_ELEMENT] || claimed.has(note[NOTE_ELEMENT])) note[NOTE_ELEMENT] = Object.assign(document.createElement("div"), { className: TEXT_CLASS2 });
        const element2 = note[NOTE_ELEMENT];
        claimed.add(element2);
        showNote(element2, note, map);
        element2.classList.toggle(SELECTED_CLASS, state.selected.includes(index));
        return [{ element: element2, note, index }];
      });
      const inserted = orderNotes(notes);
      for (const { element: element2, note } of measureNotes(notes, map)) showNote(element2, note, map);
      for (const element2 of inserted) element2.scrollTop = shownNotes.get(element2).note[SCROLL] ?? 0;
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
      for (const { element: element2, note } of notes) {
        const stored2 = storedPoint(note);
        const point = reachOf2(note, map);
        if (point.every((v, i) => Math.abs(v - stored2[i]) <= PIXEL_SNAP_EPSILON_PX)) delete note[SHOWN_AT];
        else note[SHOWN_AT] = { from: stored2, point };
        showNote(element2, note, map);
      }
    }
    function reachOf2(note, map) {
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
      const layer2 = notesLayer();
      const shown = [...layer2.querySelectorAll(`.${SELECTION_CLASS}`)];
      for (const element2 of shown.slice(outlines.length)) element2.remove();
      outlines.forEach(({ box, color: outline }, i) => {
        const element2 = (
          /** @type {HTMLElement} */
          shown[i] ?? layer2.appendChild(Object.assign(document.createElement("div"), { className: SELECTION_CLASS }))
        );
        element2.classList.toggle(OPEN_OUTLINE_CLASS, Boolean(outline));
        element2.style.outlineColor = outline ?? "";
        placeOver(element2, box, offset);
      });
    }
    function showHandles(box) {
      if (!box) {
        for (const { element: element2 } of handles) element2.remove();
        handles = [];
        return;
      }
      if (handles.length === 0) {
        handles = Object.values(CORNERS).map((corner) => {
          const element2 = document.createElement("div");
          element2.className = `${HANDLE_CLASS} ${ENTERING_CLASS}`;
          element2.style.cursor = cornerCursor(corner);
          element2.addEventListener("mousedown", textTool.bind((event) => parts.resize.startResize(event, corner)));
          element2.addEventListener("dblclick", textTool.bind(parts.resize.resetSize));
          element2.addEventListener("touchstart", (event) => event.stopPropagation());
          notesLayer().append(element2);
          return { element: element2, corner };
        });
        window.getComputedStyle(handles[0].element).getPropertyValue("opacity");
        for (const { element: element2 } of handles) element2.classList.remove(ENTERING_CLASS);
      }
      for (const { element: element2, corner } of handles) {
        const [x, y] = cornerPoint(box, corner);
        element2.style.left = `${roundToTenth(x - HANDLE_PX / 2)}px`;
        element2.style.top = `${roundToTenth(y - HANDLE_PX / 2)}px`;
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
    const indexOfNote = (element2) => element2 ? state.puzzleNotes.findIndex((note) => note[NOTE_ELEMENT] === element2) : -1;
    const pressedNote = (event) => noteOf(event) ?? noteAt(eventPoint(event), HIT_MARGIN_PX);
    function showHover() {
      const layer2 = notesLayer();
      const { lastMove } = state;
      const beside = lastMove && layer2.classList.contains(ACTIVE_CLASS) && !pressOf(state) ? noteAt(eventPoint(lastMove), HIT_MARGIN_PX) : null;
      const near = beside && !overControl(lastMove) ? beside : null;
      for (const element2 of layer2.querySelectorAll(`.${HOVERED_CLASS}`)) if (element2 !== near) element2.classList.remove(HOVERED_CLASS);
      near?.classList.add(HOVERED_CLASS);
    }
    const WHEEL_UNITS = { [window.WheelEvent.DOM_DELTA_LINE]: (element2) => parseFloat(window.getComputedStyle(element2).fontSize) * LINE_HEIGHT, [window.WheelEvent.DOM_DELTA_PAGE]: (element2) => element2.clientHeight };
    function scrollNote(event) {
      if (event.ctrlKey || event.deltaY === 0) return;
      const element2 = wheelNote(event);
      if (!element2 || !element2.classList.contains(SCROLLS_CLASS)) return;
      const room = event.deltaY < 0 ? element2.scrollTop : scrollRoom(element2) - element2.scrollTop;
      if (room < 1) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      element2.scrollTop += event.deltaY * (WHEEL_UNITS[event.deltaMode]?.(element2) ?? 1);
      const note = shownNotes.get(element2)?.note;
      if (note) note[SCROLL] = element2.scrollTop;
    }
    const isHandle = (target) => handles.some(({ element: element2 }) => element2 === target);
    const movedBy = (moves, [dx, dy], map) => moves.map(({ index, note }) => {
      const [x, y] = screenPoint(note, map.toScreen);
      const [middleX, middleY] = noteMiddle(note, map, state.look.outline);
      return { index, note, point: [x + dx, y + dy], middle: [middleX + dx, middleY + dy] };
    });
    function place2(moved, map) {
      for (const { index, note, point } of moved) state.puzzleNotes[index] = placedNote(note, point, map);
    }
    function snapToPixels(indices) {
      const ratio = window.devicePixelRatio;
      const map = boardMap();
      if (!map) return;
      const shifts = indices.flatMap((index) => {
        const element2 = state.puzzleNotes[index][NOTE_ELEMENT];
        if (!element2?.isConnected) return [];
        const { left, top } = element2.getBoundingClientRect();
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
      for (const i of indices) state.puzzleNotes[i] = { ...state.puzzleNotes[i], at: reachOf2(state.puzzleNotes[i], map) };
    }
    return { showSelection, showHandles, renderNotes, inFrame, snapToPixels, keepDrawnPoints, flushFrame, noteAt, indexOfNote, pressedNote, isHandle, showNote, reachable, movedBy, place: place2, showHover, scrollNote };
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
      else redraw2();
      parts.panel.showHideAllLook();
    }
    function redraw2() {
      parts.board.renderNotes();
      parts.panel.showPanelValues();
    }
    function select(indices) {
      state.selected = [...new Set(indices)].sort((a, b) => a - b);
      if (state.selected.length === 0) parts.keyHolds.stopHold();
      redraw2();
    }
    function changeSelected(change, continuing) {
      parts.saving.startHold();
      for (const i of state.selected) state.puzzleNotes[i] = change(state.puzzleNotes[i]);
      if (continuing) parts.saving.writeNotes();
      else parts.saving.releaseHeld();
      redraw2();
    }
    function keepNotes(keep) {
      const kept2 = [];
      const stillSelected = [];
      const keptFlags = state.puzzleNotes.map((note, i) => keep(note, i));
      state.puzzleNotes.forEach((note, i) => {
        if (!keptFlags[i]) return;
        if (state.selected.includes(i)) stillSelected.push(kept2.length);
        kept2.push(note);
      });
      const removed = kept2.length !== state.puzzleNotes.length;
      state.puzzleNotes = kept2;
      state.selected = stillSelected;
      if (removed) keepMarked(keptFlags);
      return removed;
    }
    function keepMarked(flags2) {
      const resizing = gestureOf(state, "resize");
      const next = followKept({ textBoxIndex: state.textBox ? state.textBox.index : null, resizing }, flags2);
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
      redraw2();
    }
    function tickCheck(element2, box) {
      parts.keyHolds.endHolds();
      const index = parts.board.indexOfNote(element2);
      if (index === -1) return;
      const before = state.puzzleNotes.slice();
      state.puzzleNotes[index] = { ...state.puzzleNotes[index], text: toggledCheck(state.puzzleNotes[index].text, Number(box.dataset.line)) };
      parts.saving.saveNotes(before);
      redraw2();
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
      redraw2();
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
      redraw2();
    }
    function restartNotes() {
      state.markShow = null;
      clearNotes();
      parts.saving.writeNotes();
      state.loadedMarks = null;
      parts.saving.restartMarks();
      redraw2();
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
    return { writeNote, changeSelected, selectedNotes, redraw: redraw2, setNotesHidden, confirmClear, deleteSelected, readNote, select, keepNotes, tickCheck, showSavedNotes, restartNotes };
  }

  // src/text-anywhere/undo-marks.js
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
  var unapplyChange = (items, change) => applyChange(items, change.map(({ at, removed, added }) => ({ at, removed: added, added: removed })).reverse());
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
    function load({ start: loaded = [], changes: kept2 = [] } = {}) {
      beforeRestart = null;
      changesStale = false;
      rebuildDue = false;
      startSet = loaded.slice();
      markChanges = kept2.slice();
      positions = [];
      applied = 0;
      length = 0;
      items = loaded.slice();
      expected = null;
    }
    const someState = (test) => recordStates({ start: startSet, changes: markChanges }).some(test);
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
      // An edit with no mark. One note changed or removed goes with the last applied change: taken back out of `notes`, the older changes would not find the note they wrote, and Redo would
      // write it a second time (#2311). Any other edit goes into the starting set.
      /** @param {Entry[]} notes */
      unmarkedEdit(notes) {
        endRestart();
        const edit = oneNoteChange(items, notes);
        items = notes.slice();
        const done = markChanges.slice(0, applied);
        if (applied > 0 && edit?.[0].removed.length === 1) done.push([...done.pop(), ...edit]);
        else startSet = done.reduceRight(unapplyChange, items);
        markChanges = [...done, ...redoneOnto(items, markChanges.slice(applied))];
      },
      // Whether `notes` are the starting set with the first j changes applied, for some j. Notes something else saved (an older Text Anywhere, a planted value) are not.
      /** @param {Entry[]} notes */
      describes: (notes) => someState((shown) => sameItems(shown, notes)),
      // Whether `notes` are one of those states with one note added, removed or changed: the open note saved while it is typed in (`saveOpenNote`), which no mark describes yet.
      /** @param {Entry[]} notes */
      describesWithOneNoteEdit: (notes) => someState((shown) => oneNoteChange(shown, notes) !== null),
      // The same, against the notes shown now, which `rebuild` has made the state the stack is at.
      /** @param {Entry[]} notes */
      shownWithOneNoteEdit: (notes) => oneNoteChange(items, notes) !== null,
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
  function redoneOnto(items, changes) {
    let before = items;
    return changes.map((change) => {
      const after = applyChange(before, change);
      const effect = diffItems(before, after);
      before = after;
      return effect;
    });
  }
  var oneNoteChange = (before, after) => {
    const change = diffItems(before, after);
    return change.length === 1 && change[0].removed.length <= 1 && change[0].added.length <= 1 ? change : null;
  };

  // src/text-anywhere/notes-store.js
  var textNote = ([x, y], text, color, size, background, opacity = DEFAULT_OPACITY) => ({ kind: TEXT_KIND, color, size, opacity, ...background ? { bg: true } : {}, text, at: [roundToTenth(x), roundToTenth(y)] });
  var isOldEntry = (entry) => isPlainObject(entry) && OLD_KINDS.includes(entry.kind);
  function loadNotes(store2, key) {
    const { value, unreadable } = loadEnveloped(store2, { key: notesKey(key), read: readNotes });
    return { ...value ?? { notes: [], kept: [] }, unreadable };
  }
  function forgetPuzzle(store2, key) {
    store2.removeData(notesKey(key));
    store2.removeData(restartedKey(key));
    store2.removeData(changesKey(key));
  }
  var NOTES_INDEX = { prefix: NOTES_PREFIX, indexKey: INDEX_KEY, forget: forgetPuzzle };
  function leaveIndexWhenBare(store2, key) {
    if (store2.getData(notesKey(key)) == null && store2.getData(changesKey(key)) == null) store2.setData(INDEX_KEY, readKeptIndex(store2, NOTES_INDEX).filter((k) => k !== key));
  }
  function saveNotesTo(store2, key, notes, kept2 = []) {
    const entries = [...notes, ...kept2];
    if (entries.length > 0) {
      saveIndexed(store2, NOTES_INDEX, key, entries);
      return;
    }
    store2.removeData(notesKey(key));
    leaveIndexWhenBare(store2, key);
  }
  function saveChangesTo(store2, key, record) {
    if (record.changes.length === 0) {
      store2.removeData(changesKey(key));
      leaveIndexWhenBare(store2, key);
      return;
    }
    writeAt(store2, NOTES_INDEX, readKeptIndex(store2, NOTES_INDEX), key, changesKey(key), record, (k, v) => saveEnveloped(store2, k, v));
  }
  var UNREADABLE_CHANGES_MESSAGE = "This puzzle's note history cannot be read, so Text Anywhere sets it aside: the notes stay as they are, but Undo does not bring back the note changes made before now.";
  var UNSAVABLE_MESSAGE = "This puzzle's saved notes cannot be read, so Text Anywhere leaves them as they are and does not save notes on this puzzle. Clear all or Restart replaces them.";
  function noteSession({ store: store2, report }) {
    let key = null;
    let kept2 = [];
    let savable = true;
    const reportKept = () => {
      const unread = kept2.filter((entry) => !isOldEntry(entry)).length;
      if (unread > 0) report(`${unread} of this puzzle's saved notes could not be read, so Text Anywhere does not show them and keeps them as they are.`, `kept ${key}`);
    };
    function dropLeftoverRestarted() {
      if (key === null) return;
      try {
        store2.removeData(restartedKey(key));
      } catch (err) {
        report(`Text Anywhere could not remove the notes an earlier version kept for Restart: ${err.message}`);
      }
    }
    function touchOpened(loaded, puzzle) {
      if (loaded.notes.length + loaded.kept.length === 0) return;
      try {
        if (store2.getData(INDEX_KEY) !== null) moveIndexed(store2, NOTES_INDEX, readKeptIndex(store2, NOTES_INDEX), puzzle);
      } catch (err) {
        report(`Text Anywhere could not keep this puzzle's notes among the ${KEPT_PUZZLES} kept: ${err.message}`);
      }
    }
    return {
      /** @param {string} puzzle */
      load(puzzle) {
        key = puzzle;
        dropLeftoverRestarted();
        const loaded = loadNotes(store2, key);
        kept2 = loaded.kept;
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
          saveNotesTo(store2, key, notes, kept2);
        } catch (err) {
          report(`Text Anywhere could not save this puzzle's notes: ${err.message}`);
        }
      },
      // A record that cannot be read is copied aside by `loadEnveloped` and reads as none, and the solver is told, as for notes that cannot be read.
      loadChanges() {
        if (key === null) return null;
        try {
          const { value, unreadable } = loadEnveloped(store2, { key: changesKey(key), read: readChanges });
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
          saveChangesTo(store2, key, record);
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
  function createSaving({ textTool, undoMarks, savedData: savedData2, state, parts }) {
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
    const savedNotes = noteSession({ store: savedData2, report });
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
      if (state.textBox) parts.textBox.saveOpenNote();
      if (!state.textBox?.saved) writeNotes();
      parts.looks.saveLostColors();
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

  // src/text-anywhere/drag.js
  var NUDGE_PX = 1;
  var NUDGE_SHIFT_PX = 10;
  var NUDGE_MAX_PX = 8;
  var NUDGE_SHIFT_MAX_PX = 40;
  var SNAP_PX = 4;
  var CELL_UNITS2 = 64;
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
      const { element: element2, note } = state.textBox;
      element2.style.translate = "";
      parts.noteView.styleNote(element2, note, map);
      element2.classList.toggle(EMPTY_CLASS, typedText(element2) === "");
      markScrolling(element2);
      const { left, top, right, bottom } = element2.getBoundingClientRect();
      const shift = viewShift({ left, top, right, bottom }, { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight });
      element2.style.translate = `${shift[0]}px ${shift[1]}px`;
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
    function shownCaretIndex(element2, point) {
      const caret = caretAt(point);
      if (!caret || !(element2 === caret.node || element2.contains(caret.node))) return null;
      const range = document.createRange();
      range.setStart(element2, 0);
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
      const element2 = parts.noteView.newTextBox(note, map);
      element2.contentEditable = "plaintext-only";
      element2.spellcheck = false;
      for (const type of ["mousedown", "touchstart"]) element2.addEventListener(type, (event) => event.stopPropagation());
      element2.addEventListener("blur", textTool.bind((event) => {
        if (state.pageLeft || !state.textBox || state.textBox.element !== element2) return;
        if (isPanelControl(event.relatedTarget)) state.textBox.caret = window.getSelection().rangeCount ? window.getSelection().getRangeAt(0).cloneRange() : null;
        else finishText();
      }));
      element2.addEventListener("beforeinput", textTool.bind(typeByCommand));
      let lastEditType = "";
      let insertingByCommand = false;
      element2.addEventListener("input", textTool.bind((event) => {
        if (!state.textBox || state.textBox.element !== element2) return;
        lastEditType = event.inputType;
        if (event.inputType === "insertText" && !insertingByCommand) afterTypedCharacter();
        showTextBox(boardMap());
        clearTimeout(openNoteSaveTimer);
        openNoteSaveTimer = setTimeout(textTool.bind(saveOpenNote), OPEN_NOTE_SAVE_MS);
      }));
      state.textBox = { index, note, element: element2, before: state.puzzleNotes.slice() };
      notesLayer().append(element2);
      parts.noteList.redraw();
      element2.focus();
      window.getSelection().selectAllChildren(element2);
      window.getSelection().collapseToEnd();
      if (shownIndex !== null && element2.firstChild) window.getSelection().collapse(element2.firstChild, rawOffset(note.text, shownText, shownIndex));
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
      const { element: element2, caret } = state.textBox;
      delete state.textBox.caret;
      element2.focus();
      if (!caret) return;
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(caret);
    }
    const isPanelControl = (target) => Boolean(target?.closest?.(`${PANEL} button.digit[data-key], ${PANEL} .${SLIDERS_CLASS}, ${PANEL} .${BACKGROUND_CLASS}`));
    const typedText = (element2) => element2.textContent.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
    const OPEN_NOTE_SAVE_MS = 500;
    let openNoteSaveTimer;
    function closingText({ index, element: element2 }) {
      const typed = typedText(element2);
      return typed === (index === -1 ? "" : state.puzzleNotes[index].text) ? typed : closedText(closedSymbols(typed));
    }
    function saveOpenNote() {
      clearTimeout(openNoteSaveTimer);
      if (!state.textBox) return;
      const { index, note, saved } = state.textBox;
      const text = closingText(state.textBox);
      if (text === "" && index === -1 && !saved) return;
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
      const element2 = state.textBox ? state.textBox.element : note[NOTE_ELEMENT];
      const unit = state.textBox || note.fixed ? 1 : map.scale;
      const box = contentBox(element2, unit);
      const [x, y] = eventPoint(event);
      const shift = state.textBox?.shift ?? [0, 0];
      const grabbed = cornerPoint(box, corner);
      const anchor = cornerPoint(box, corner, true).map((v, i) => v - shift[i]);
      const autoSize = unresizedSize(element2, unit, map.scale);
      parts.gestures.begin({ kind: "resize", index, note, corner, anchor, offset: [grabbed[0] - x, grabbed[1] - y], autoSize, to: null });
      holdCursor(cornerCursor(corner));
    }
    function unresizedSize(element2, unit, scale) {
      const { style } = element2;
      const names = ["width", "height", "maxWidth", "maxHeight"];
      const kept2 = names.map((name) => (
        /** @type {const} */
        [name, style[name]]
      ));
      const { scrollTop } = element2;
      kept2.forEach(([name]) => {
        style[name] = "";
      });
      const box = contentBox(element2, unit);
      kept2.forEach(([name, value]) => {
        style[name] = value;
      });
      element2.scrollTop = scrollTop;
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
    const notesOnBoard = (map) => state.puzzleNotes.map((note) => boardView2(note, map.toBoard));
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
    function endGesture(kept2 = false) {
      parts.keyHolds.endHolds();
      parts.board.flushFrame();
      dropGesture(state, gestureOf(state, "erase"));
      if (!kept2) state.pressHeld = false;
      const drag = gestureOf(state, "drag");
      if (drag && !kept2 && !drag.cancelled) cancelDrag();
      if (drag) endDrag();
      if (gestureOf(state, "resize")) kept2 ? parts.resize.endResize() : parts.resize.loseResize();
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
        const element2 = note[NOTE_ELEMENT];
        if (!element2) continue;
        if (dark) parts.board.showNote(element2, note, map, parts.noteView.backdropOf(note, map, [dx, dy]));
        const [x, y] = screenPoint(note, map.toScreen);
        const [tx, ty] = note.fixed ? [dx, dy] : map.toBoard([x + dx, y + dy]).map((v, i) => v - drawnPoint(note)[i]);
        element2.style.translate = `${tx}px ${ty}px`;
        element2.style.opacity = String(noteOpacity(note) * MOVING_OPACITY);
      }
    }
    function snappedOffset(d, map) {
      const raw = dragOffset(d);
      const note = state.puzzleNotes[d.start];
      if (!note) return { offset: raw, guides: [] };
      const reach = SELECTION_OFFSET_PX + SELECTION_OUTLINE_PX / 2;
      const lines = (axis) => gridLines(Framework.app.grid[axis === 0 ? "cols" : "rows"], (k) => map.toScreen(axis === 0 ? [k * CELL_UNITS2, 0] : [0, k * CELL_UNITS2])[axis]);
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
      const layer2 = notesLayer();
      ["x", "y"].forEach((axis, i) => {
        let line = (
          /** @type {HTMLElement | null} */
          layer2.querySelector(`.${GUIDE_CLASS}[data-axis="${axis}"]`)
        );
        if (guides?.[i] == null) return line?.remove();
        line ??= layer2.appendChild(Object.assign(document.createElement("div"), { className: GUIDE_CLASS }));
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
    function startErase2(point, map) {
      const at = map.toBoard(point);
      begin({ kind: "erase", last: at, pending: [], touched: /* @__PURE__ */ new Set() });
      touchAlong(at, at, map);
    }
    function moveErase(event) {
      gestureOf(state, "erase").pending.push(eventPoint(event));
      parts.board.inFrame("erase", touchMoves);
    }
    function finishErase2(event) {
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
    return { begin, showMove, endGesture, cancelDrag, clearDrag, clearMove, dragMoves, endDrag, startErase: startErase2, moveErase, finishErase: finishErase2, startDrag, moveDrag, finishDrag };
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
        if (overControl(event)) return event.target.closest(`.${TRAY_CLASS2}`) !== null;
        if (state.pressFinishedText) return true;
        const map = boardMap();
        if (!map) return false;
        if (event.button === SECONDARY_BUTTON) {
          if (!state.notesHidden) parts.gestures.startErase(eventPoint(event), map);
          return true;
        }
        if (event.button !== PRIMARY_BUTTON) return false;
        const element2 = state.edgeNote ?? parts.board.pressedNote(event);
        state.edgeNote = null;
        const box = (
          /** @type {HTMLElement | null} */
          event.target.closest(`.${CHECK_CLASS}`)
        );
        if (element2 && box) {
          parts.noteList.tickCheck(element2, box);
          return true;
        }
        parts.gestures.startDrag(event, parts.board.indexOfNote(element2));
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
  function runPage6(guard, { version }) {
    const { saved: storage, notes: boardNotes, tool: textTool, settings: settingsUi, presets, undoMarks } = guard.features;
    const savedData2 = guard.storeFor(storage);
    const dialogs = guard.dialogsFor(settingsUi);
    const state = createState();
    const parts = (
      /** @type {import('./types.js').Parts} */
      {}
    );
    const deps = { version, guard, storage, boardNotes, textTool, settingsUi, presets, undoMarks, savedData: savedData2, dialogs, state, parts };
    parts.noteView = createNoteView(deps);
    parts.toolButton = createToolButton(deps);
    parts.looks = createLooks(deps);
    parts.dialog = createDialog4(deps);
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
      const seen2 = {
        tool: Framework.app.tool,
        letterMode: document.querySelector(".controls-main")?.classList.contains(LETTER_MODE_CLASS) === true,
        dialogOpen: dialogIsOpen(),
        inField: typedIntoField(event)
      };
      if (!wantsTextTool(event, seen2)) return;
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
    const startOnApp2 = (app) => {
      if (!storage.off) copyOldKeys(savedData2);
      state.freshInstall = !hasSavedData(savedData2);
      state.color = readColor(savedData2.getData(COLOR_KEY));
      Object.assign(state.look, readLooks(savedData2));
      state.background = readBackground(savedData2.getData(BACKGROUND_KEY));
      state.colorSet = readNoteColorSet(savedData2.getData(COLORS_KEY2));
      parts.looks.showColors();
      textTool.run(() => {
        writeStyle(PANEL_STYLE_ID, PANEL_CSS2);
        textTool.wrap(app, "getToolNames", function(stock) {
          return toolNamesFor(stock(), this.currentEvent);
        });
        Framework.addTool({
          button: { name: TOOL_NAME, title: SCRIPT_NAME8, content: TOOL_BUTTON_CONTENT },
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
        window.addEventListener("pagehide", textTool.bind(() => {
          state.pageLeft = true;
          parts.textBox.saveOpenNote();
        }));
        window.addEventListener("pageshow", textTool.bind(() => {
          state.pageLeft = false;
        }));
        document.addEventListener("visibilitychange", textTool.bind(() => {
          if (document.visibilityState !== "hidden") return;
          parts.keyHolds.endHolds();
          parts.textBox.saveOpenNote();
        }));
      });
      if (textTool.off) parts.toolButton.grayToolButton();
      addSettingsEntry(dialogs, settingsUi, { name: "textanywhere", content: SCRIPT_NAME8, open: parts.dialog.openDialog });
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
    guard.start(startOnApp2);
  }

  // src/text-anywhere/text-anywhere.js
  var VERSION8 = "0.46.242";
  var BOARD = { "Framework.getApp": "function", "Framework.app.svgRenderer.getElem": "function", "Framework.app.puzzle": "object", "app.puzzle.on": "function", "app.on": "function" };
  var FEATURES8 = {
    saved: { label: "saved notes and settings", needs: { "Framework.getData": "function", "Framework.setData": "function", "Framework.removeData": "function" } },
    notes: {
      label: "notes on the board",
      needs: BOARD,
      onSkip() {
        document.getElementById(LAYER_ID2)?.remove();
      }
    },
    tool: {
      label: "Text Anywhere tool",
      needs: { ...BOARD, "Framework.addTool": "function", "Framework.showDialog": "function", "app.getToolNames": "function", "Framework.app.grid.rows": "integer", "Framework.app.grid.cols": "integer" },
      onSkip() {
        document.getElementById(LAYER_ID2)?.classList.remove(ACTIVE_CLASS);
        document.getElementById(PANEL_STYLE_ID)?.remove();
      }
    },
    settings: settingsFeature({ onSkip: () => document.querySelector(`.${SETTINGS_CLASS}`)?.remove() }),
    // A finished change to the notes puts one undo mark on SudokuPad's undo stack, and the notes shown follow the marks still on it (ADR 0010).
    undoMarks: { label: "note undo", needs: { "app.act": "function", "Framework.app.puzzle": "object", "Framework.app.puzzle.undoStack": "array", "app.puzzle.on": "function" } },
    presets: { label: "color presets", needs: { "Framework.app.tools.colour": "object" } }
  };
  var scriptGuard8 = createGuard({ script: SCRIPT_ID8, name: SCRIPT_NAME8, version: VERSION8, features: FEATURES8 });
  launch(SCRIPT_ID8, () => onSudokuPad(() => runPage6(scriptGuard8, { version: VERSION8 })));

  // src/ui-tweaks/names.js
  var SCRIPT_ID9 = "ui-tweaks";
  var SCRIPT_NAME9 = "UI Tweaks";
  var CLASS_PREFIX8 = "ui-tweaks-";
  var SVG_NS4 = "http://www.w3.org/2000/svg";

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
  var savedPalette = (stored2) => paintablePalette(stored2) ?? (stored2?.colors && Array.isArray(stored2.pages) && stored2.pages.every(Array.isArray) ? stored2 : null);
  var COLOR_PAGES_KEY = "UiTweaks_colorPages";
  var COLOR = /^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/a-z]+\))$/i;
  var isCopiedPage = (data) => isPlainObject(data) && Object.keys(data).length > 0 && Object.entries(data).every(([key, color]) => ADDED_COLOR_KEYS.includes(key) && typeof color === "string" && COLOR.test(color));
  var readCopiedPages = (data) => Array.isArray(data) && data.every(isCopiedPage) ? data : void 0;
  var copiedPages = (palette) => palette.pages.filter(isAddedPage).map((page) => Object.fromEntries(page.map((key) => [key, palette.colors[key]])));
  function pagesNotIn(palette, pages) {
    const colorsOf2 = (page) => Object.values(page).join("|");
    const there = copiedPages(palette).map(colorsOf2);
    return pages.filter((page) => {
      const at = there.indexOf(colorsOf2(page));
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
  var sizeText2 = (name, value) => {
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
  var OPTION_ROWS2 = [
    ...OPTIONS.map((option) => ({ name: option.id, key: option.key, fallback: option.default, read: savedBoolean })),
    { name: MARK_HALO, key: MARK_HALO_KEY, fallback: MARK_HALO_DEFAULT, read: savedMarkHalo },
    { name: HALO_STRENGTH, key: HALO_STRENGTH_KEY, fallback: HALO_STRENGTH_DEFAULT, read: savedHaloStrength },
    { name: DIGIT_SIZE, key: DIGIT_SIZE_KEY, fallback: DIGIT_SIZE_DEFAULT, read: savedDigitSize },
    { name: CENTER_MARK_SIZE, key: CENTER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
    { name: CORNER_MARK_SIZE, key: CORNER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
    { name: MARK_WEIGHT, key: MARK_WEIGHT_KEY, fallback: MARK_WEIGHT_DEFAULT, read: savedMarkWeight },
    { name: TUCK_TOTALS, key: TUCK_TOTALS_KEY, fallback: false, read: savedBoolean }
  ];
  var optionsTable2 = settingsOf(OPTION_ROWS2);
  var DEFAULT_OPTIONS2 = optionsTable2.defaults;
  var { read: readOptions2, pasted: pastedOptions2 } = optionsTable2;
  var READERS8 = { ...optionsTable2.readers, [COLOR_PAGES_KEY]: readCopiedPages };
  function copiedSettings8(store2) {
    const palette = savedPalette(store2.getData(PALETTE_KEY));
    const pages = palette ? copiedPages(palette) : [];
    return JSON.stringify({ ...copiedTable(OPTION_ROWS2, store2), ...pages.length > 0 && { [COLOR_PAGES_KEY]: pages } });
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
    const kept2 = now - at > WHEEL_PAUSE_MS || Math.sign(rest) === -Math.sign(delta) ? 0 : rest;
    const total = kept2 + delta;
    const steps = Math.trunc(total / WHEEL_NOTCH) || 0;
    return { steps, state: { rest: total - steps * WHEEL_NOTCH, at: now } };
  }
  var steppedIndex = (index, count, steps) => wrapIndex(index < 0 && steps < 0 ? 0 : index, steps, count);

  // src/ui-tweaks/board-css.js
  var HIDE_SELECT_CSS = `${BOTTOM_ROW} [data-control="select"] { display: none !important; }`;
  var HALO_CLASS2 = `${CLASS_PREFIX8}halo`;
  var HALO_TOP_CLASS = `${CLASS_PREFIX8}halo-top`;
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
` + haloStrokeCss(`#${HALO_LAYER_ID} > .${HALO_CLASS2}`, size, strength) + haloWeightCss(HALO_GROUP_ORDER.flatMap((id) => [`#${HALO_LAYER_ID} > .${HALO_CLASS2} > .${id} text`, `#${HALO_LAYER_ID} > .${HALO_CLASS2} > .${id} tspan`]), size, weight);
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
  function buildCss3(options) {
    return [options.hideSelect && HIDE_SELECT_CSS, options.wrapButtons && BOTTOM_ROW_CSS, haloCss(options[MARK_HALO], options[HALO_STRENGTH], markWeightPx(options)), markWeightCss(markWeightPx(options)), digitSizeCss(options[DIGIT_SIZE]), centerMarkCss(options[CENTER_MARK_SIZE], { weight: markWeightPx(options) }), cornerMarkCss(options[CORNER_MARK_SIZE]), options[TUCK_TOTALS] && tuckTotalsCss()].filter(Boolean).join("\n");
  }
  var buildHaloCss = (options) => haloCss(options[MARK_HALO], options[HALO_STRENGTH], markWeightPx(options)) || "";
  var buildBoardCss = (options) => buildCss3({ ...options, [MARK_HALO]: 0 });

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
  var partsOf = (element2) => [element2, ...element2.querySelectorAll("*")];
  function stylesOf(element2, names) {
    const computed = window.getComputedStyle(element2);
    return names.map((name) => computed.getPropertyValue(name));
  }
  var madeWith = /* @__PURE__ */ new Map();
  var kindOf3 = (part, group) => part === group ? "" : `${kindOf3(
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
        const key = `${kindOf3(text, group)} shown`;
        let shown;
        if (byKind) shown = reading.note(group, key, () => isShown(text));
        else {
          shown = isShown(text);
          reading.note(group, key, () => shown);
        }
        return shown ? partsOf(text).map((part) => reading.note(group, kindOf3(part, group), () => ({ paint: stylesOf(part, PAINT_STYLES), shape: stylesOf(part, SHAPE_STYLES) }))) : null;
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
    const made = parent.appendChild(document.createElementNS(SVG_NS4, "g"));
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
    let layer2 = document.getElementById(HALO_LAYER_ID);
    const rebuilt = !layer2 || layer2.nextElementSibling !== marks;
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
      const kept2 = only && !mixed ? haloCopies.get(id) : void 0;
      const copies = [];
      for (const text of texts) {
        const looks = reading.text(source, text);
        if (kept2?.get(text)?.markup === text.outerHTML) continue;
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
      layer2?.remove();
      haloCopies.clear();
      layer2 = document.createElementNS(SVG_NS4, "g");
      layer2.id = HALO_LAYER_ID;
      layer2.setAttribute("pointer-events", "none");
      layer2.setAttribute("aria-hidden", "true");
      marks.before(layer2);
    }
    const halo = childGroup(
      /** @type {Element} */
      layer2,
      HALO_CLASS2
    );
    const top = childGroup(
      /** @type {Element} */
      layer2,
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
  var OWN_STYLE = `style[id^="${CLASS_PREFIX8}"]:not(#${UI_TWEAKS_STYLE_ID})`;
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
        const seen2 = before?.get(attributeName);
        if (seen2) seen2.count++;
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
        const seen2 = type === "attributes" ? attributeBefore.get(target)?.get(attributeName) : void 0;
        return seen2 !== void 0 && seen2.count > 1 && seen2.old === /** @type {Element} */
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
    const element2 = target instanceof window.Element ? target : target.parentElement;
    const facts = { inLayer: false, layerNodeGone: false, ignored: false, noChange: false, groupId: null, inText: null, childList: type === "childList", nodes: [], boardArrival: false, restyling: false };
    if (element2?.closest(`#${HALO_LAYER_ID}`)) {
      facts.inLayer = true;
      facts.layerNodeGone = [...removedNodes].some(wasThere);
      return facts;
    }
    if (!element2 || element2.closest(OWN_STYLE) || attributeName === PRESS_CLAIM_ATTRIBUTE) return { ...facts, ignored: true };
    if (attributeName === "class" && (element2 === document.body || element2 === document.documentElement) && onlyPrefixedClasses(record.oldValue, element2.getAttribute("class"), RULES_RESIZER_CLASS_PREFIX)) return { ...facts, ignored: true };
    if (attributeName === "viewBox" && element2.id === "svgrenderer") return { ...facts, ignored: true };
    const changed = [...addedNodes, ...removedNodes].filter((node) => !(node instanceof window.Element && node.matches(OWN_STYLE)) && !passingStyle(node));
    if (type === "childList" && changed.length === 0) return { ...facts, noChange: true };
    const group = element2.closest(HALO_GROUP_SELECTOR);
    if (group) {
      facts.groupId = group.id;
      facts.inText = element2.closest("text");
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
      facts.boardArrival = changed.some((node) => element2.id === "svgrenderer" && holdsHaloGroup(node) || node instanceof window.Element && (node.id === "svgrenderer" || node.querySelector("#svgrenderer")));
      facts.restyling = element2.closest("head") !== null || type !== "childList" && (element2.id === "svgrenderer" || element2 === document.body || element2 === document.documentElement) || changed.some((node) => node instanceof window.Element && node.matches("style, link"));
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
    for (const watch2 of haloWatches) watch2.disconnect();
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
      const all = [...records, ...haloWatches.flatMap((watch2) => watch2.takeRecords())];
      const plan = haloPlanOf(all);
      if (plan.size > 0) drawHaloCopies(plan);
      watchBoard();
      for (const watch2 of haloWatches) watch2.takeRecords();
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
    for (const watch2 of haloWatches) watch2.takeRecords();
  }

  // src/ui-tweaks/screenshot-button.js
  var BUTTON_NAME2 = "uitweaksscreenshot";
  var BUTTON_LABEL = "Screenshot";
  var ICON2 = '<div class="icon"><svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="M9 4.5h6l1.5 2.3H20a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.8a2 2 0 0 1 2-2h3.5ZM12 8.7a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9ZM12 10.7a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5Z"/></svg></div>';
  function createScreenshotButton(guard) {
    const { screenshotButton: feature } = guard.features;
    let wanted = false;
    let present = false;
    let wired = false;
    const drawn = () => (
      /** @type {HTMLElement | null} */
      document.querySelector(`#control-${BUTTON_NAME2}`)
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
      if (!wanted) return removeBottomRowButton(Framework, Framework.app, BUTTON_NAME2);
      installBottomRowButton(Framework, Framework.app, { name: BUTTON_NAME2, title: BUTTON_LABEL, content: ICON2, onClick: open });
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
  var SAMPLE_ID = `${CLASS_PREFIX8}sample`;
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
${haloStrokeCss(`${scope} .${HALO_CLASS2}`, halo, options[HALO_STRENGTH])}${haloWeightCss([`${scope} .${HALO_CLASS2} .sample-candidate`, `${scope} .${HALO_CLASS2} .sample-pencilmark`], halo, markWeightPx(options))}`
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
    return `<svg id="${SAMPLE_ID}" viewBox="0 0 ${size * SAMPLE_COLORS.length} ${size}" width="${size * SAMPLE_COLORS.length}" role="img" aria-label="A sample of the board text at these settings" style="max-width: 100%; height: auto; display: block;"><style>${sampleBoardCss(options)}</style>${cells.join("")}${shapes}${options[MARK_HALO] ? `<g class="${HALO_CLASS2}">${texts}</g>` : ""}${texts}</svg>`;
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

  // src/ui-tweaks/dialog-rows.js
  var DIALOG_ID6 = `${CLASS_PREFIX8}dialog`;
  var DIALOG_STYLE_ID6 = `${DIALOG_ID6}-style`;
  var COLUMNS = "minmax(0, 400px) minmax(0, 450px)";
  var ROW_HIDDEN3 = hiddenRowClass(CLASS_PREFIX8);
  var DIALOG_CSS5 = [
    twoColumnCss({ editor: `#${DIALOG_ID6}`, prefix: CLASS_PREFIX8, columns: COLUMNS, width: "max-content" }),
    `#${DIALOG_ID6} input[data-option]:disabled { opacity: 0.5; cursor: default; }`,
    ...rowRules(`#${DIALOG_ID6}`, CLASS_PREFIX8),
    hiddenRowRule(`#${DIALOG_ID6}`, CLASS_PREFIX8),
    `#${DIALOG_ID6} .${CLASS_PREFIX8}sample-holder { margin: 6px 0 10px; }`,
    `#${DIALOG_ID6} [data-color-page] { font: inherit; min-height: ${MIN_TARGET_PX}px; margin: 4px 8px 4px 0; padding: 4px 12px; }`,
    `#${DIALOG_ID6} [data-color-page]:disabled { opacity: 0.5; }`,
    // The notice bars sit at the foot of the page, where this dialog's buttons reach on a laptop's height, so they go to the top while it is open.
    `${hostWithDialog(`#${DIALOG_ID6}`)} { top: 8px !important; bottom: auto !important; }`
  ].join("\n");
  var optionRow = (option) => switchRow(CLASS_PREFIX8, option);
  var sliderRow = (name, label, hint2) => rangeRow(CLASS_PREFIX8, { name, label, hint: hint2, range: SIZE_RANGES[name] });
  var { layout: layout2, sectionTitle: sectionTitle2, divider } = twoColumnHtml(CLASS_PREFIX8);
  var SWITCH_ROWS_TITLE = sectionTitle2("Keys and buttons");
  var BOARD_TEXT_ROWS = sectionTitle2("Board text") + `<div class="${CLASS_PREFIX8}sample-holder"></div>` + sliderRow(MARK_HALO, MARK_HALO_LABEL, "An outline behind every number, so it reads on colored cells. Large sizes can slow big puzzles.") + sliderRow(HALO_STRENGTH, HALO_STRENGTH_LABEL, "Lower is fainter.") + sliderRow(DIGIT_SIZE, "Digit size", "Custom puzzle fonts keep their own size.") + sliderRow(CENTER_MARK_SIZE, "Center mark size", "Marks stop growing at the edge of their cell.") + sliderRow(CORNER_MARK_SIZE, "Corner mark size", "Large marks may overlap.") + sliderRow(MARK_WEIGHT, MARK_WEIGHT_LABEL, "Thickens center and corner marks.") + optionRow({ id: TUCK_TOTALS, label: "Tuck killer totals into the corner", hint: "" });
  var COLOR_PAGE_ROWS = sectionTitle2("Color pages") + `<div class="${CLASS_PREFIX8}option"><button type="button" data-color-page="add">Add color page</button> <button type="button" data-color-page="remove">Remove last added page</button><small>Each page adds nine cell colors. Removing one turns its cells gray.</small></div>`;
  var dialogBody2 = () => layout2(
    SWITCH_ROWS_TITLE + OPTIONS.map(optionRow).join(""),
    BOARD_TEXT_ROWS + divider + COLOR_PAGE_ROWS
  );

  // src/ui-tweaks/page.js
  function runPage7(guard, { version: scriptVersion }) {
    const { saved, letterKeys, rightDrag, screenshotButton, colorPages, wheel, welcomeBar, digitHalo, settings: settingsEntry } = guard.features;
    let options = DEFAULT_OPTIONS2;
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
    function openOnDigits(store2) {
      letterKeys.run(() => {
        if (!opensOnDigits(store2.getData(LETTER_MODE_KEY), options)) return;
        store2.setData(LETTER_MODE_KEY, false);
        const tool = ToolLetter.tool;
        if (!tool.letterMode) return;
        if (tool.isEnabled) tool.setLetterMode(false);
        else tool.letterMode = false;
      });
    }
    const COLOR_STYLE_ID = `${CLASS_PREFIX8}color-pages`;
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
        const stored2 = storedPalette();
        const next = steps.reduce((palette, step) => step(palette) ?? palette, stored2);
        if (samePalette(next, stored2) && samePalette(next, tool.palette)) return;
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
    function openDialog3() {
      const { draft, changed, snapshot, save, restore, paste } = settingsDraft({ table: optionsTable2, store: savedOptionsStore, current: () => options, apply: applyOptions, show: (name) => showDraft(name), runInDialog: (read) => saved.runInDialog(read), canRestore: (name) => !field(name).disabled });
      let pages = null;
      let pageSteps = [];
      const draftPalette = () => pages ?? currentPalette();
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX8,
        name: SCRIPT_NAME9,
        version: scriptVersion,
        detailsPage: "ui-tweaks.html",
        off: guard.off,
        bodyId: DIALOG_ID6,
        styleId: DIALOG_STYLE_ID6,
        css: DIALOG_CSS5,
        changed: () => changed() || pageSteps.length > 0,
        centerOverBoard: false,
        snapshot,
        feature: settingsEntry,
        save: () => {
          save();
          if (pageSteps.length > 0) savePalette(pageSteps);
        },
        copyPaste: {
          copied: () => saved.runInDialog(() => copiedSettings8(savedOptionsStore)),
          readers: READERS8,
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
        const holder = body.querySelector(`.${CLASS_PREFIX8}sample-holder`);
        if (!holder) return;
        holder.innerHTML = sampleBoardSvg(draft, { compactMarks: Boolean(Framework.getSetting("compactmarks")) });
        fitCageLabelBox(holder);
      };
      const showDraft = (name) => {
        if (SIZE_NAMES.includes(name)) {
          field(name).value = String(draft[name]);
          body.querySelector(`output[data-readout="${name}"]`).textContent = sizeText2(name, draft[name]);
          if (name === MARK_HALO) field(HALO_STRENGTH).closest(`.${CLASS_PREFIX8}option`).classList.toggle(ROW_HIDDEN3, draft[MARK_HALO] === 0);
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
      body.innerHTML = dialogBody2();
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
      OPTION_ROWS2.forEach((row) => {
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
      applyOptions(saved.run(() => readOptions2(Framework), () => DEFAULT_OPTIONS2));
      openOnDigits(savedOptionsStore);
      rightDrag.whenPresent(() => {
        recentreBoard = limitRightDrag(rightDrag, Framework.features.largepuzzle, () => options.rightDrag);
      });
      listenForHeldTab();
      listenForBlur();
      addSettingsEntry(dialogs, settingsEntry, { name: "uitweaks", content: SCRIPT_NAME9, open: openDialog3 });
      offerWelcomeBar({ script: SCRIPT_ID9, name: SCRIPT_NAME9, store: guard.storeFor(welcomeBar), feature: welcomeBar, settings: settingsEntry, open: openDialog3 });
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
  var VERSION9 = "0.1.210";
  var FEATURES9 = {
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
    welcomeBar: welcomeBarFeature(SCRIPT_ID9),
    digitHalo: {
      label: "digit halo",
      needs: {}
    },
    settings: settingsFeature({ saves: true })
  };
  var scriptGuard9 = createGuard({ script: SCRIPT_ID9, name: SCRIPT_NAME9, version: VERSION9, features: FEATURES9 });
  launch(SCRIPT_ID9, () => onSudokuPad(() => runPage7(scriptGuard9, { version: VERSION9 })));

  // src/puzzle-megapack/copies.js
  var OLD_COPIES_KEY = "megapack-old-copies";
  function savedOldCopies() {
    const saved = typeof GM_getValue === "function" ? GM_getValue(OLD_COPIES_KEY, null) : null;
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  }
  var saveOldCopies = (ids) => GM_setValue(OLD_COPIES_KEY, ids);
  function findOldCopies({ parts, running, aware, entries, count }) {
    const checked = [];
    const old = [];
    for (const { id, entry, controls } of parts) {
      const own = running.includes(id);
      const seen2 = entry !== void 0 ? entries?.filter((name) => name === entry).length ?? null : controls ? count(controls.selector) : null;
      if (seen2 === null) continue;
      if (controls && !controls.single && own) continue;
      checked.push(id);
      if (!aware.includes(id) && seen2 > (own && (entry !== void 0 || controls?.single) ? 1 : 0)) old.push(id);
    }
    return { checked, old };
  }

  // src/puzzle-megapack/switches.js
  var SWITCHES_KEY = "megapack-switches";
  var MENU_LABEL = "Choose scripts";
  var partsOn = (saved, ids) => ids.filter((id) => isPlainObject(saved) && /** @type {Record<string, unknown>} */
  saved[id] === true);
  var switchesFor = (allIds, on) => Object.fromEntries(allIds.filter((id) => on.includes(id)).map((id) => [id, true]));
  var savedSwitches = () => typeof GM_getValue === "function" ? GM_getValue(SWITCHES_KEY, null) : null;
  var saveSwitches = (value) => GM_setValue(SWITCHES_KEY, value);
  var allSwitchState = (on, total) => ({ checked: total > 0 && on === total, indeterminate: on > 0 && on < total });
  var partsAfterChanges = (saved, ids, changes) => ids.filter((id) => Object.hasOwn(changes, id) ? changes[id] : partsOn(saved, ids).includes(id));

  // src/puzzle-megapack/first-run.js
  var LOOKED_KEY = "megapack-looked";
  var ANSWERED_KEY = "megapack-answered";
  var CHOSEN_KEY = "megapack-chosen";
  var stored = (key, fallback) => typeof GM_getValue === "function" ? GM_getValue(key, fallback) : fallback;
  function looked() {
    const saved = stored(LOOKED_KEY, null);
    return saved !== null && typeof saved === "object" && !Array.isArray(saved) ? (
      /** @type {Record<string, true>} */
      saved
    ) : {};
  }
  var markLooked = (site) => GM_setValue(LOOKED_KEY, { ...looked(), [site]: true });
  var isAnswered = () => stored(ANSWERED_KEY, false) === true;
  var markAnswered = () => GM_setValue(ANSWERED_KEY, true);
  var isChosen = () => stored(CHOSEN_KEY, false) === true;
  var markChosen = () => GM_setValue(CHOSEN_KEY, true);
  var lookDue = (site, chosen, done) => site === "sudokupad" && !chosen && !done.sudokupad || site === "logic-masters" && !done["logic-masters"];
  var switchesAfterLook = (allIds, saved, found) => switchesFor(allIds, [...partsOn(saved, allIds), ...found]);
  var listOf = (names) => names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  var ON_LOGIC_MASTERS = `Its switches are in Tampermonkey's menu, under "${MENU_LABEL}".`;
  function foundText(site, names) {
    const copies = names.length === 1 ? "a separate script" : "separate scripts";
    const where = site === "logic-masters" ? ` ${ON_LOGIC_MASTERS}` : "";
    return `Puzzle Megapack switched on ${listOf(names)}, which you have as ${copies}. They take over after a reload, and then the ${names.length === 1 ? "separate script" : "separate scripts"} can be removed in Tampermonkey.${where}`;
  }
  var HISTORY_ID = "puzzle-history";
  var HISTORY_STEPS_URL = "https://github.com/chinstrap45/sudokupad-scripts/blob/main/docs/puzzle-history.md#moving-to-the-puzzle-megapack";
  function historyWarning(ids, listOpens) {
    if (!holdsHistory(ids)) return "";
    const steps = listOpens ? "press Save all in its list, reload, and" : `if you have not saved them to a file yet, switch Puzzle History off under "${MENU_LABEL}" in Tampermonkey's menu, reload SudokuPad, press Save all in its list, switch Puzzle History on again and reload; then`;
    return ` Removing the separate Puzzle History deletes its list and backups, so move them first: ${steps} press Load a file in the Megapack's list.`;
  }
  var holdsHistory = (ids) => ids.includes(HISTORY_ID);
  var listIsSeparate = (site, running) => site === "sudokupad" && holdsHistory(running);
  var emptyText = (site) => site === "logic-masters" ? `Puzzle Megapack is installed, and everything in it is off. ${ON_LOGIC_MASTERS}` : "Puzzle Megapack is installed, and everything in it is off until you switch it on.";

  // src/puzzle-megapack/choice.js
  var store = {
    getData: (key) => GM_getValue(key, null),
    setData: (key, value) => GM_setValue(key, value),
    removeData: (key) => GM_deleteValue(key)
  };
  function saveChoice(ids, changes) {
    saveSwitches(switchesFor(ids, partsAfterChanges(savedSwitches(), ids, changes)));
    markChosen();
  }
  var snapshotChoice = () => snapshotStore(store, [SWITCHES_KEY, CHOSEN_KEY]);

  // src/puzzle-megapack/transfer.js
  var SWITCHES_COPY_KEY = "megapack_switches";
  var NOT_CARRIED_NOTE = "Not carried: Logic Masters List Tools' saved lists, which stay in Logic Masters, and Puzzle History, notes and the error log.";
  function savedProfilesKeepingMode(store2, state) {
    const mode = storedMode(store2);
    saveEnveloped(store2, PROFILES_KEY, state);
    if (!savedMode(store2.getData(MODE_KEY))) store2.setData(MODE_KEY, mode);
  }
  var paletteOf = (store2) => savedPalette(store2.getData(PALETTE_KEY)) ?? Framework.app?.tools?.colour?.palette;
  function addColorPages(store2, pages) {
    const palette = paletteOf(store2);
    if (!palette) return;
    const next = withCopiedPages(palette, pages);
    if (next !== palette) store2.setData(PALETTE_KEY, next);
  }
  var SCRIPTS = [
    // `upgradeSaved` marks the look as settled (LOOK_KEY): label settings with no mark read as an old install, which gets the earlier look.
    { id: "adjustable-grid-labels", readers: READERS, upgrade: upgradedSides, copied: copiedSettings, before: upgradeSaved, rows: SETTING_ROWS, alsoWrites: [LOOK_KEY, ...OLD_SIDE_KEYS] },
    { id: "color-by-digit", readers: READERS2, copied: copiedSettings2, rows: PRELOAD_ROWS, raw: { [PROFILES_KEY]: savedProfilesKeepingMode }, alsoWrites: [MODE_KEY] },
    { id: "auto-rules-resizer", readers: READERS3, copied: copiedSettings3, rows: LIMITS },
    { id: "dark-page", readers: READERS4, copied: copiedSettings4, rows: SETTING_ROWS3 },
    { id: "large-puzzle-tools", readers: READERS5, copied: copiedSettings5, rows: OPTION_ROWS },
    { id: "pen-tool-extras", readers: READERS6, copied: copiedSettings6, rows: SETTING_ROWS4, raw: { [COLORS_KEY]: (store2, colors) => store2.setData(COLORS_KEY, colors) } },
    { id: "text-anywhere", readers: READERS7, upgrade: withNewKeys, copied: copiedSettings7, rows: LOOKS, save: saveLook, raw: { [COLORS_KEY2]: (store2, colors) => store2.setData(COLORS_KEY2, colors) } },
    { id: "ui-tweaks", readers: READERS8, copied: copiedSettings8, rows: OPTION_ROWS2, raw: { [COLOR_PAGES_KEY]: addColorPages }, alsoWrites: [PALETTE_KEY] }
  ];
  function readSwitches(data, ids) {
    if (!isPlainObject(data)) return void 0;
    const known = Object.entries(data).filter(([id]) => ids.includes(id));
    if (known.length === 0 || known.some(([, on]) => typeof on !== "boolean")) return void 0;
    return (
      /** @type {Record<string, boolean>} */
      Object.fromEntries(known)
    );
  }
  var megapackReaders = (ids) => ({
    [SWITCHES_COPY_KEY]: (data) => readSwitches(data, ids),
    ...Object.assign({}, ...SCRIPTS.map(({ readers }) => readers))
  });
  var upgradedCopy = (data) => SCRIPTS.reduce((upgraded, { upgrade }) => upgrade ? upgrade(upgraded) : upgraded, data);
  function copiedText(store2, ids, savedOn) {
    const on = partsOn(savedOn, ids);
    return JSON.stringify(Object.assign({ [SWITCHES_COPY_KEY]: Object.fromEntries(ids.map((id) => [id, on.includes(id)])) }, ...SCRIPTS.map(({ copied }) => JSON.parse(copied(store2)))));
  }
  var holdsAny = (values, readers) => Object.keys(readers).some((key) => Object.hasOwn(values, key));
  function writeSettings(store2, values) {
    for (const { readers, before, rows, save = saveRow, raw = {} } of SCRIPTS) {
      if (before && holdsAny(values, readers)) before(store2);
      for (const row of rows) if (Object.hasOwn(values, row.key)) save(store2, row, values[row.key]);
      for (const [key, write] of Object.entries(raw)) if (Object.hasOwn(values, key)) write(store2, values[key]);
    }
  }
  var scriptsIn = (values) => SCRIPTS.filter(({ readers }) => holdsAny(values, readers)).map(({ id }) => id);
  function pasteMessage(values, skipped, from) {
    const scripts = scriptsIn(values).length;
    const switches = Object.hasOwn(values, SWITCHES_COPY_KEY);
    if (from) return pasteReport(0, 0, from);
    const skip = skipped ? `skipped ${skipped} value${skipped === 1 ? "" : "s"} that did not check out` : "";
    if (!switches && scripts === 0) return skipped ? `Pasted nothing; ${skip}.` : "Nothing to paste: the text is not Megapack settings.";
    const set = [switches ? "the switches" : "", scripts ? `the settings of ${scripts} script${scripts === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ");
    return `Pasted ${set}${skip ? `; ${skip}` : ""}. Reload the page for them to take effect.`;
  }
  function copyPasteOf({ ids, pageStore, feature }, show) {
    const readers = megapackReaders(ids);
    const keys = [...Object.keys(readers).filter((key) => key !== SWITCHES_COPY_KEY), ...SCRIPTS.flatMap(({ alsoWrites = [] }) => alsoWrites)];
    return {
      copied: () => feature.runInDialog(() => copiedText(pageStore, ids, savedSwitches())),
      copiedMessage: `Settings copied. ${NOT_CARRIED_NOTE}`,
      readers,
      upgrade: upgradedCopy,
      report: (values, skipped, from) => pasteMessage(values, skipped, from) + (Object.hasOwn(values, COLOR_PAGES_KEY) ? leftOutNote(paletteOf(pageStore), values[COLOR_PAGES_KEY]) : ""),
      // The pasted settings are in two places, so a snapshot of both puts both back.
      snapshot: () => undoAll([snapshotStore(pageStore, keys), snapshotChoice()]),
      apply: (values) => {
        const pasted = values[SWITCHES_COPY_KEY];
        if (pasted) saveChoice(ids, pasted);
        writeSettings(pageStore, values);
        if (pasted) show(partsOn(savedSwitches(), ids));
      }
    };
  }

  // src/puzzle-megapack/dialog.js
  var CLASS_PREFIX9 = "megapack-";
  var DIALOG_ID7 = `${CLASS_PREFIX9}dialog`;
  var SITE_NAMES = { sudokupad: "SudokuPad", "logic-masters": "Logic Masters", penpa: "Penpa+" };
  var hint = (sites) => sites.length === 1 && sites[0] === "sudokupad" ? "" : `<small>Runs on ${sites.map((site) => SITE_NAMES[site]).join(" and ")}.</small>`;
  var DIALOG_CSS6 = [
    `#${DIALOG_ID7} .${CLASS_PREFIX9}option { display: flex; margin: 6px 0; }`,
    // A summary is one line at the dialog's normal width.
    `#${DIALOG_ID7} .${CLASS_PREFIX9}option small { display: block; white-space: nowrap; }`,
    `#${DIALOG_ID7} .${CLASS_PREFIX9}all { padding-bottom: 8px; border-bottom: 1px solid ${DIALOG_RULE}; }`,
    `#${DIALOG_ID7} .${CLASS_PREFIX9}note { margin: 0 0 10px; }`
  ].join("\n");
  var switchesHtml = (parts, on, moreNote = "") => `<p class="${CLASS_PREFIX9}note">Each switch is one script. A change takes effect after you reload the page.${moreNote ? `<br><small>${moreNote}</small>` : ""}</p><label class="${CLASS_PREFIX9}option ${CLASS_PREFIX9}all"><input type="checkbox" class="${SWITCH_CLASS}" data-all><span>All scripts</span></label>` + parts.map((part) => `<label class="${CLASS_PREFIX9}option"><input type="checkbox" class="${SWITCH_CLASS}" data-part="${part.id}"${on.includes(part.id) ? " checked" : ""}><span>${part.name}<small>${part.summary}</small>${hint(part.sites)}</span></label>`).join("");
  function wireSwitches(body, ids) {
    const all = (
      /** @type {HTMLInputElement} */
      body.querySelector("[data-all]")
    );
    const boxes = ids.map((id) => (
      /** @type {HTMLInputElement} */
      body.querySelector(`[data-part="${id}"]`)
    ));
    const checked = () => ids.filter((id, i) => boxes[i].checked);
    let shown = checked();
    const showAll = () => Object.assign(all, allSwitchState(boxes.filter((box) => box.checked).length, boxes.length));
    body.addEventListener("change", (event) => {
      if (event.target === all) for (const box of boxes) box.checked = all.checked;
      showAll();
    });
    showAll();
    return {
      /** @returns {Record<string, boolean>} the switches that differ from what the dialog last showed as saved, so a Save leaves what another tab saved */
      changes: () => Object.fromEntries(ids.map((id, i) => (
        /** @type {const} */
        [id, boxes[i].checked]
      )).filter(([id, on]) => on !== shown.includes(id))),
      /** @param {string[]} on */
      show(on) {
        boxes.forEach((box, i) => {
          box.checked = on.includes(ids[i]);
        });
        shown = checked();
        showAll();
      }
    };
  }
  function createSwitchDialog({ guard, dialogs, feature, saved, name, version, parts }) {
    const ids = parts.map(({ id }) => id);
    const savedOn = () => partsOn(savedSwitches(), ids);
    const pageStore = guard.storeFor(saved);
    return function openDialog3() {
      let wired = null;
      const body = showSettingsDialog(dialogs, {
        prefix: CLASS_PREFIX9,
        name,
        version,
        helpLabel: "Homepage",
        off: guard.off,
        bodyId: DIALOG_ID7,
        styleId: `${DIALOG_ID7}-style`,
        css: DIALOG_CSS6,
        copyPaste: copyPasteOf({ ids, pageStore, feature: saved }, (on) => wired?.show(on)),
        feature,
        snapshot: snapshotChoice,
        changed: () => Object.keys(wired.changes()).length > 0,
        save: () => saveChoice(ids, wired.changes())
      });
      if (!body) return;
      body.innerHTML = switchesHtml(parts, savedOn(), `Copy and Paste move the switches and every script's settings to another browser. ${NOT_CARRIED_NOTE}`);
      wired = wireSwitches(body, ids);
    };
  }

  // src/puzzle-megapack/plain-dialog.js
  var PLAIN_ID = `${CLASS_PREFIX9}plain`;
  var PLAIN_CSS = [
    `#${PLAIN_ID} { font: 15px/1.4 sans-serif; color: #222; width: min(460px, calc(100vw - 24px)); max-height: calc(100vh - 24px); overflow: auto; border: 1px solid #aaa; border-radius: 8px; padding: 16px 20px; }`,
    `#${PLAIN_ID} h2 { margin: 0 0 10px; font-size: 18px; }`,
    `#${PLAIN_ID} small { color: #555; }`,
    // On SudokuPad the switch class draws SudokuPad's own toggle over the checkbox.
    `#${PLAIN_ID} input::after { content: none; }`,
    `#${PLAIN_ID} .${CLASS_PREFIX9}buttons { display: flex; gap: 8px; margin-top: 14px; }`,
    `#${PLAIN_ID} .${CLASS_PREFIX9}buttons button { font: inherit; width: auto; height: auto; padding: 4px 14px; cursor: pointer; }`,
    `#${PLAIN_ID} .${CLASS_PREFIX9}buttons a { align-self: center; margin-left: auto; color: #555; }`,
    `#${PLAIN_ID} .${CLASS_PREFIX9}status { color: #b3261e; min-height: 1.4em; margin-top: 6px; }`
  ].join("\n");
  function openPlainDialog({ name, parts }) {
    if (document.getElementById(PLAIN_ID)) return;
    const ids = parts.map(({ id }) => id);
    writeStyle(`${PLAIN_ID}-style`, `${PLAIN_CSS}
${DIALOG_CSS6}`);
    const box = document.createElement("dialog");
    box.id = PLAIN_ID;
    box.setAttribute("aria-label", name);
    box.innerHTML = `<h2>${name}</h2><div id="${DIALOG_ID7}"></div><div class="${CLASS_PREFIX9}status" role="alert"></div><div class="${CLASS_PREFIX9}buttons"><button type="button" data-act="save">Save</button><button type="button" data-act="cancel">Cancel</button><a href="${HOMEPAGE_URL}" target="_blank" rel="noopener">Homepage</a></div>`;
    const body = (
      /** @type {HTMLElement} */
      box.querySelector(`#${DIALOG_ID7}`)
    );
    body.innerHTML = switchesHtml(parts, partsOn(savedSwitches(), ids), "Copy and Paste of the settings are in SudokuPad's own dialog.");
    const wired = wireSwitches(body, ids);
    const close = () => {
      box.close();
      box.remove();
    };
    box.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
    for (const type of ["keydown", "keyup", "keypress"]) box.addEventListener(type, (event) => event.stopPropagation());
    box.addEventListener("close", () => box.remove());
    box.addEventListener("click", (event) => {
      const { left, right, top, bottom } = box.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (event.target === box && (x < left || x > right || y < top || y > bottom)) close();
    });
    box.querySelector('[data-act="cancel"]').addEventListener("click", close);
    box.querySelector('[data-act="save"]').addEventListener("click", () => {
      try {
        writeOrRestore(snapshotChoice, () => saveChoice(ids, wired.changes()));
      } catch (error) {
        box.querySelector(`.${CLASS_PREFIX9}status`).textContent = `Not saved: ${error?.message ?? error}`;
        return;
      }
      close();
    });
    document.body.append(box);
    box.showModal();
  }

  // src/puzzle-megapack/sites.js
  function siteOf({ hostname, pathname }) {
    if (/(^|\.)(sudokupad\.app|crackingthecryptic\.com)$/.test(hostname)) return "sudokupad";
    if (hostname === "logic-masters.de" && pathname.startsWith("/Raetselportal/")) return "logic-masters";
    if (hostname.endsWith(".github.io") && pathname.startsWith("/penpa-edit/")) return "penpa";
    return null;
  }
  var PREVIEW_EXCLUDED = [/^\/Raetselportal\/Raetsel\//, /^\/Raetselportal\/Statistik\/uebersicht\.php/, /^\/Raetselportal\/Eigene\/kommentare\.php/];
  var PARTS = [
    { id: "adjustable-grid-labels", name: "Adjustable Grid Labels", summary: "Row and column numbers around the grid", sites: ["sudokupad"], entry: "adjustablegridlabels" },
    // Auto Color Cells keeps the id it had before its rename.
    { id: "color-by-digit", name: "Auto Color Cells", summary: "Colors cells by digit as you solve", sites: ["sudokupad"], entry: "colorbydigit" },
    { id: "auto-rules-resizer", name: "Auto Rules Resizer", summary: "More room for the rules", sites: ["sudokupad"], entry: "rulesresizer" },
    { id: "dark-page", name: "Dark Page", summary: "Dark page, normal board", sites: ["sudokupad"], entry: "darkpage" },
    { id: "large-puzzle-tools", name: "Large Puzzle Tools", summary: "Zoom help and a small map for big boards", sites: ["sudokupad"], entry: "largepuzzletools" },
    { id: "logic-masters-list-tools", name: "Logic Masters List Tools", summary: "Random puzzle, tidier observation list", sites: ["logic-masters"], controls: { selector: "#lm-list-tools", single: true } },
    { id: "logic-masters-puzzle-preview", name: "Logic Masters Puzzle Preview", summary: "Grid pictures on portal pages", sites: ["logic-masters"], skip: ({ pathname }) => PREVIEW_EXCLUDED.some((pattern) => pattern.test(pathname)), controls: { selector: ".puzzle-preview", single: false } },
    { id: "pen-tool-extras", name: "Pen Tool Extras", summary: "More pen colors, lines and marks", sites: ["sudokupad"], entry: "pentoolextras" },
    { id: "penpa-redirect", name: "Penpa+ Redirect", summary: "Opens Penpa+ links on ChinStrap's version", sites: ["penpa"] },
    { id: "puzzle-history", name: "Puzzle History", summary: "Puzzles you played, with a backup of your progress", sites: ["sudokupad", "logic-masters"], entry: "puzzlehistory" },
    { id: "text-anywhere", name: "Text Anywhere", summary: "Type notes on or beside the board", sites: ["sudokupad"], entry: "textanywhere" },
    { id: "ui-tweaks", name: "UI Tweaks", summary: "Small changes to SudokuPad you pick", sites: ["sudokupad"], entry: "uitweaks" }
  ];
  function partsFor(place2) {
    const site = siteOf(place2);
    return PARTS.filter(({ sites, skip }) => site !== null && sites.includes(site) && !skip?.(place2)).map(({ id }) => id);
  }

  // src/puzzle-megapack/puzzle-megapack.js
  var MEGAPACK_VERSION = "0.1.91";
  var MEGAPACK_NAME = "ChinStrap's Puzzle Megapack";
  var MEGAPACK_ID = "puzzle-megapack";
  setMegapack({ script: MEGAPACK_ID, name: MEGAPACK_NAME, version: MEGAPACK_VERSION });
  var FEATURES10 = {
    settings: { label: "switches", needs: SETTINGS_DIALOG_NEEDS, onSkip() {
      Framework.closeDialog();
    } },
    saved: { label: "copy and paste", needs: { "Framework.getData": "function", "Framework.setData": "function", "Framework.removeData": "function" } },
    copies: { label: "bar of separate copies", needs: {} }
  };
  var megapackGuard = createGuard({ script: MEGAPACK_ID, name: MEGAPACK_NAME, version: MEGAPACK_VERSION, features: FEATURES10 });
  function startSwitches() {
    const { settings, saved } = megapackGuard.features;
    const open = createSwitchDialog({ guard: megapackGuard, dialogs: megapackGuard.dialogsFor(settings), feature: settings, saved, name: MEGAPACK_NAME, version: MEGAPACK_VERSION, parts: PARTS });
    addSettingsEntry(megapackGuard.dialogsFor(settings), settings, { name: MEGAPACK_ID, content: MEGAPACK_NAME, open });
    return open;
  }
  function addMenuItem(open) {
    if (typeof GM_registerMenuCommand === "function") GM_registerMenuCommand(MENU_LABEL, open);
  }
  var openChoice = () => openPlainDialog({ name: MEGAPACK_NAME, parts: PARTS });
  function openOnSudokuPad(open) {
    if (document.getElementById(DIALOG_ID7)) return;
    if (document.querySelector(".dialog-overlay")) openChoice();
    else open();
  }
  var SETTLE_MS = 1e3;
  var COPIES_BAR_CLASS = "megapack-copies-bar";
  var BAR_GAP_PX = 8;
  var CLEAR_OF_CORNER_CSS = `body:has(#lm-list-tools) #${NOTICE_HOST_ID} { bottom: ${CORNER_TOP_PX + BAR_GAP_PX}px !important; }`;
  var namesOf = (ids) => ids.map((id) => PARTS.find((part) => part.id === id)?.name ?? id);
  var ALL_IDS = PARTS.map(({ id }) => id);
  function showCopiesBar(ids) {
    if (ids.length === 0) return;
    const names = namesOf(ids);
    const list = listOf(names);
    writeStyle(`${COPIES_BAR_CLASS}-style`, actionBarCss(COPIES_BAR_CLASS, "history-steps"));
    showActionBar({
      feature: megapackGuard.features.copies,
      className: COPIES_BAR_CLASS,
      attribute: ["data-megapack-copies", ids.join(" ")],
      text: `${MEGAPACK_NAME} runs ${list}, so the separate ${names.length === 1 ? "script" : "scripts"} can be removed in Tampermonkey.${historyWarning(ids, false)}`,
      hideOnBoardPress: true,
      action: holdsHistory(ids) ? { act: "history-steps", label: "Show the steps" } : void 0,
      onAction: () => {
        window.open(HISTORY_STEPS_URL, "_blank", "noopener");
      },
      onDismiss() {
      }
    });
  }
  var WELCOME_BAR_CLASS2 = "megapack-welcome-bar";
  function showWelcomeBar({ text, ids, open }) {
    writeStyle(`${WELCOME_BAR_CLASS2}-style`, actionBarCss(WELCOME_BAR_CLASS2, "open-switches"));
    showActionBar({ feature: megapackGuard.features.copies, className: WELCOME_BAR_CLASS2, attribute: ["data-megapack-welcome", ids.join(" ")], text, hideOnBoardPress: true, action: { act: "open-switches", label: "Open the switches" }, onAction: () => {
      markAnswered();
      open();
    }, onDismiss: markAnswered });
  }
  function firstLook(site, running, entries, open) {
    const found = lookForCopies(partsFor(location), running, entries);
    markLooked(site);
    if (found.length === 0) return;
    saveSwitches(switchesAfterLook(ALL_IDS, savedSwitches(), found));
    addToPartsNote(found);
    markAnswered();
    showWelcomeBar({ text: foundText(site, namesOf(found)) + historyWarning(found, listIsSeparate(site, copiesRunning())), ids: found, open });
  }
  function lookForCopies(onHere, running, entries) {
    const aware = [...copiesRunning(), ...copiesIdle()];
    const { checked, old } = findOldCopies({
      parts: PARTS.filter(({ id }) => onHere.includes(id)),
      running,
      aware,
      entries,
      count: (selector) => document.querySelectorAll(selector).length
    });
    const saved = savedOldCopies();
    const next = [...saved.filter((id) => !checked.includes(id)), ...old];
    if (next.join() !== saved.join()) saveOldCopies(next);
    return onHere.filter((id) => aware.includes(id) || next.includes(id));
  }
  inBrowser(() => {
    const starts = releaseStarts();
    const onHereNow = () => partsFor(location).filter((part) => partsOn(savedSwitches(), ALL_IDS).includes(part));
    const onHere = onHereNow();
    const held = [...savedOldCopies(), ...copiesRunning()];
    const running = onHere.filter((part) => !held.includes(part));
    announceParts({ note: onHere, running });
    const startParts = (ids) => {
      for (const id of ids) {
        try {
          starts.get(id)?.();
        } catch (error) {
          console.error(`${MEGAPACK_NAME} ${MEGAPACK_VERSION}: ${id} did not start`, error);
        }
      }
    };
    const startFreed = () => {
      const stillHeld = [...running, ...savedOldCopies(), ...copiesRunning()];
      const freed = onHere.filter((part) => !stillHeld.includes(part));
      if (freed.length === 0) return;
      announceParts({ note: onHereNow(), running: [...running, ...freed] });
      startParts(freed);
    };
    const site = siteOf(location);
    const afterLoad = (entries, open) => {
      if (lookDue(site, isChosen(), looked())) firstLook(site, running, entries, open);
      else showCopiesBar(lookForCopies(onHere, running, entries));
      startFreed();
      if (!isAnswered() && partsOn(savedSwitches(), ALL_IDS).length === 0) showWelcomeBar({ text: emptyText(site), ids: [], open });
    };
    if (site === "sudokupad") {
      onSudokuPad(() => megapackGuard.start(() => {
        const dialog = startSwitches();
        const open = () => megapackGuard.features.settings.run(() => openOnSudokuPad(dialog));
        addMenuItem(open);
        setTimeout(() => afterLoad((Framework.settingsOpts ?? []).map(({ name }) => name), open), SETTLE_MS);
      }), { keepSnow: true });
    } else if (site === "logic-masters") {
      addMenuItem(openChoice);
      onDocumentReady(() => {
        writeStyle("megapack-corner-style", CLEAR_OF_CORNER_CSS);
        setTimeout(() => afterLoad(null, openChoice), SETTLE_MS);
      });
    }
    if (site === "penpa") addMenuItem(openChoice);
    startParts(running);
  });
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
