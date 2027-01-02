// ==UserScript==
// @name         SudokuMaker Linked Cosmetics
// @namespace    https://github.com/chinstrap45/sudokupad-scripts
// @version      0.1.0
// @author       ChinStrap
// @description  Draw a line once in SudokuMaker and a custom constraint takes its cells from it. Moving, extending or deleting the line updates the constraint.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/sudokumaker-linked-cosmetics.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokumaker.app/*
// @grant        none
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/sudokumaker-linked-cosmetics.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/sudokumaker-linked-cosmetics.user.js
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

  // src/sudokumaker-linked-cosmetics/sudokumaker-linked-cosmetics.js
  var sudokumaker_linked_cosmetics_exports = {};
  __export(sudokumaker_linked_cosmetics_exports, {
    VERSION: () => VERSION,
    createKeeper: () => createKeeper,
    deleteLine: () => deleteLine,
    flipGroup: () => flipGroup,
    groupToPick: () => groupToPick,
    groupsFor: () => groupsFor,
    lineCells: () => lineCells,
    lineOfGroup: () => lineOfGroup,
    lineProblems: () => lineProblems,
    partsOf: () => partsOf,
    pendingWrites: () => pendingWrites,
    setLink: () => setLink,
    syncGroups: () => syncGroups
  });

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
  var keptStarts = null;
  var inMegapack = false;
  function launch(id, start, { alone = false } = {}) {
    if (keptStarts !== null) keptStarts.set(id, start);
    else if (inMegapack || alone || typeof document === "undefined") start();
    else startUnlessMegapack(id, start);
  }

  // src/sudokumaker-linked-cosmetics/lines.js
  var onCenter = (n) => Number.isInteger(n - 0.5);
  function lineCells(points, cellAt) {
    const centers = points.filter((p) => onCenter(p.x) && onCenter(p.y));
    const cells = [];
    const add = (x, y) => {
      const id = cellAt({ x: x - 0.5, y: y - 0.5 });
      if (id !== void 0 && cells.at(-1) !== id) cells.push(id);
    };
    centers.forEach((p, i) => {
      const from = centers[i - 1];
      if (from) {
        const dx = p.x - from.x;
        const dy = p.y - from.y;
        const steps = Math.max(Math.abs(dx), Math.abs(dy));
        if (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) for (let k = 1; k < steps; k++) add(from.x + dx / steps * k, from.y + dy / steps * k);
      }
      add(p.x, p.y);
    });
    if (cells.length > 2 && cells[0] === cells.at(-1)) cells.pop();
    return cells;
  }
  function lineOfGroup(lines, cellAt, group) {
    let seen = -1;
    for (let i = 0; i < lines.length; i++) if (lineCells(lines[i], cellAt).length > 0 && ++seen === group) return i;
    return -1;
  }
  function groupToPick(groups, cell, current) {
    const hits = groups.flatMap((group, i) => group.cells.includes(cell) ? [i] : []);
    return hits.includes(current) ? hits.find((i) => i > current) ?? hits[0] : hits[0] ?? -1;
  }
  function lineProblems(lines, cellAt) {
    const outside = lines.filter((line) => line.some((p) => onCenter(p.x) && onCenter(p.y) && cellAt({ x: p.x - 0.5, y: p.y - 0.5 }) === void 0));
    return { empty: lines.filter((line) => lineCells(line, cellAt).length === 0).length, outside: outside.length };
  }
  function groupsFor(lines, old, cellAt) {
    const drawn = lines.map((line) => lineCells(line, cellAt)).filter((cells) => cells.length > 0);
    const pairs = drawn.flatMap((cells, line) => old.map((group, oldIndex) => ({ line, oldIndex, shared: cells.filter((c) => group.cells.includes(c)).length, size: cells.length + group.cells.length }))).filter((pair) => pair.shared > 0).sort((a, b) => b.shared - a.shared || a.size - b.size);
    const matched = /* @__PURE__ */ new Map();
    const taken = /* @__PURE__ */ new Set();
    for (const { line, oldIndex } of pairs) {
      if (!matched.has(line) && !taken.has(oldIndex)) {
        matched.set(line, oldIndex);
        taken.add(oldIndex);
      }
    }
    return drawn.map((cells, line) => {
      const group = old[matched.get(line) ?? -1];
      if (!group) return { value: "", cells };
      const places = cells.map((c) => group.cells.indexOf(c)).filter((at) => at >= 0);
      let forward = 0;
      for (let i = 1; i < places.length; i++) forward += Math.sign(places[i] - places[i - 1]);
      return { value: group.value ?? "", cells: forward < 0 ? [...cells].reverse() : cells };
    });
  }

  // src/sudokumaker-linked-cosmetics/link.js
  var CUSTOM = 1e3;
  var LINES = 2e3;
  var KEY = "linkedCosmetics";
  var groupsInputOf = (custom) => custom.config.definition?.input?.find((input) => input.params?.type === "raw")?.id;
  var groupsOf = (custom) => custom.config.input?.[groupsInputOf(custom)] ?? [];
  function linesOf(all, custom) {
    const key = custom.config.style?.[KEY];
    return key ? all.find((element) => element.config.type === LINES && element.config.style?.[KEY] === key) : void 0;
  }
  var cellAtOf = (puzzle) => (cell) => puzzle.helpers.cellIds.getIdFromCoordsSafe(cell);
  var plain = (groups) => JSON.stringify(groups.map((g) => [g.value ?? "", [...g.cells]]));
  function pendingWrites(puzzle) {
    return puzzle.allConstraints.flatMap((custom) => {
      const lines = custom.config.type === CUSTOM && groupsInputOf(custom) !== void 0 ? linesOf(puzzle.allConstraints, custom) : void 0;
      if (!lines) return [];
      const old = groupsOf(custom);
      const groups = groupsFor(lines.config.lines, old, cellAtOf(puzzle));
      return plain(groups) === plain(old) ? [] : [{ id: custom.id, groups }];
    });
  }
  function syncGroups(api) {
    if (api.busy) return;
    const puzzle = api.getPuzzle();
    if (!puzzle || pendingWrites(puzzle).length === 0) return;
    api.updatePuzzle((draft) => {
      for (const { id, groups } of pendingWrites(draft)) {
        const custom = (
          /** @type {Element} */
          draft.allConstraints.find((element) => element.id === id)
        );
        custom.config.input[groupsInputOf(custom)] = groups;
      }
    }, "Cells from lines");
  }
  function setValue(api, customId, index, value) {
    api.updatePuzzle((draft) => {
      const custom = (
        /** @type {Element} */
        draft.allConstraints.find((element) => element.id === customId)
      );
      const group = groupsOf(custom)[index];
      if (group) group.value = value;
    }, "Set the value of a line");
  }
  function setLink(api, customId, linesId) {
    api.updatePuzzle((draft) => {
      const custom = (
        /** @type {Element} */
        draft.allConstraints.find((element) => element.id === customId)
      );
      custom.config.style ??= {};
      if (linesId === void 0) {
        delete custom.config.style[KEY];
        return;
      }
      const lines = (
        /** @type {Element} */
        draft.allConstraints.find((element) => element.id === linesId)
      );
      lines.config.style ??= {};
      const key = lines.config.style[KEY] ?? Math.random().toString(36).slice(2, 12);
      lines.config.style[KEY] = key;
      custom.config.style[KEY] = key;
      custom.config.input ??= {};
      custom.config.input[groupsInputOf(custom)] = groupsFor(lines.config.lines, groupsOf(custom), cellAtOf(draft));
    }, linesId === void 0 ? "Set cells by hand" : "Link cells to lines");
  }
  function flipGroup(api, customId, index) {
    api.updatePuzzle((draft) => {
      const custom = (
        /** @type {Element} */
        draft.allConstraints.find((element) => element.id === customId)
      );
      const group = groupsOf(custom)[index];
      if (group) group.cells = [...group.cells].reverse();
    }, "Flip a line");
  }
  function deleteLine(api, customId, index) {
    api.updatePuzzle((draft) => {
      const custom = (
        /** @type {Element} */
        draft.allConstraints.find((element) => element.id === customId)
      );
      const lines = linesOf(draft.allConstraints, custom);
      if (lines) {
        const at = lineOfGroup(lines.config.lines, cellAtOf(draft), index);
        if (at >= 0) lines.config.lines = lines.config.lines.filter((_, i) => i !== at);
      }
      custom.config.input[groupsInputOf(custom)] = groupsOf(custom).filter((_, i) => i !== index);
    }, "Delete a line");
  }

  // src/sudokumaker-linked-cosmetics/list.js
  var LIST_CLASS = "linked-cosmetics-list";
  var ON_CLASS = "linked-cosmetics-on";
  var LIST_SELECTOR = `.${LIST_CLASS}`;
  var PICKED_CLASS = "picked";
  var STYLE_ID = "linked-cosmetics-style";
  var ROW_HEIGHT = 30;
  var ROWS_SHOWN = 5;
  var STYLE = `
.${ON_CLASS} > .GroupsTabStrip, .${ON_CLASS} > .groupControls { display: none !important; }
.${LIST_CLASS} .scroll { max-height: ${ROW_HEIGHT * ROWS_SHOWN}px; overflow-y: auto; }
.${LIST_CLASS} .line { display: grid; grid-template-columns: 2.5em 1fr 1fr 3em 5em 1.8em 1.8em; gap: 6px; align-items: center; height: ${ROW_HEIGHT}px; box-sizing: border-box; }
.${LIST_CLASS} .line.${PICKED_CLASS} { background: #5274ea33; }
.${LIST_CLASS} .line button { padding: 0; height: 1.6em; width: 1.6em; cursor: pointer; }
.${LIST_CLASS} .line button svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.6; }
.${LIST_CLASS} .head { font-weight: bold; }
.${LIST_CLASS} .line input { width: 100%; box-sizing: border-box; }
.${LIST_CLASS} .note { margin: 4px 0; }
`;
  var cellName = (cell) => `R${cell.y + 1}C${cell.x + 1}`;
  function make(parent, tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }
  var SVG = "http://www.w3.org/2000/svg";
  var FLIP_ICON = "M2 5H13M10 2L13 5L10 8M14 11H3M6 8L3 11L6 14";
  var DELETE_ICON = "M2 4H14M6 4V2H10V4M4 4L5 14H11L12 4M7 7V11M9 7V11";
  function iconButton(parent, label, icon, onClick) {
    const button = make(parent, "button");
    button.setAttribute("type", "button");
    button.title = label;
    button.setAttribute("aria-label", label);
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", icon);
    svg.append(path);
    button.append(svg);
    button.addEventListener("click", onClick);
  }
  function pickedGroup(form) {
    return [...form.querySelectorAll(".GroupsTabStrip .mainTabs .tab")].findIndex((tab) => tab.classList.contains("active"));
  }
  function pickGroup(form, index) {
    const tab = form.querySelectorAll(".GroupsTabStrip .mainTabs .tab")[index];
    if (tab instanceof HTMLElement) tab.click();
    const row = form.querySelector(`.${LIST_CLASS} .scroll`)?.children[index];
    if (row) markRows(row.parentElement, index);
    row?.scrollIntoView({ block: "nearest" });
  }
  function markRows(rows, picked) {
    ;
    [...rows?.children ?? []].forEach((row, i) => {
      row.classList.toggle(PICKED_CLASS, i === picked);
      if (i === picked) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    });
  }
  function unpaintList(form) {
    form.classList.remove(ON_CLASS);
    form.querySelector(`:scope > .${LIST_CLASS}`)?.remove();
  }
  function unpaintOthers(keep) {
    for (const form of document.querySelectorAll(`.${ON_CLASS}`)) if (form !== keep) unpaintList(form);
    for (const list of document.querySelectorAll(`.${LIST_CLASS}`)) if (list.parentElement !== keep) list.remove();
  }
  function draw(api, linesId) {
    const puzzle = (
      /** @type {import('./link.js').Puzzle} */
      api.getPuzzle()
    );
    const at = puzzle.allConstraints.findIndex((element) => element.id === linesId);
    const card = document.querySelectorAll(".ConstraintEditorUI")[at];
    const name = card?.querySelector(".name");
    if (name instanceof HTMLElement) name.click();
  }
  function commit(api, list, index, input) {
    const id = Number(list.dataset.custom);
    const custom = api.getPuzzle()?.allConstraints.find((element) => element.id === id);
    const group = custom && groupsOf(custom)[index];
    if (group && (group.value ?? "") !== input.value) setValue(api, id, index, input.value);
  }
  function addRow(api, list, rows) {
    const row = make(rows, "div", "", "line");
    const index = rows.children.length - 1;
    make(row, "span", String(index + 1), "number");
    make(row, "span", "", "first");
    make(row, "span", "", "last");
    make(row, "span", "", "size");
    const input = (
      /** @type {HTMLInputElement} */
      make(row, "input")
    );
    input.type = "text";
    input.setAttribute("aria-label", `Value of line ${index + 1}`);
    input.addEventListener("change", () => commit(api, list, index, input));
    const place = () => [...rows.children].indexOf(row);
    const custom = () => Number(list.dataset.custom);
    row.addEventListener("click", (event) => {
      if (list.parentElement && !(event.target instanceof Element && event.target.closest("button"))) pickGroup(list.parentElement, place());
    });
    iconButton(row, "Flip the direction of this line", FLIP_ICON, () => flipGroup(api, custom(), place()));
    iconButton(row, "Delete this line", DELETE_ICON, () => deleteLine(api, custom(), place()));
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      commit(api, list, index, input);
      const next = (
        /** @type {HTMLInputElement | null} */
        rows.children[index + 1]?.querySelector("input") ?? null
      );
      if (next) next.focus();
      else input.blur();
    });
  }
  function build(api, form) {
    const list = document.createElement("div");
    list.className = `FormRow ${LIST_CLASS}`;
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", "Lines and their values");
    list.style.display = "block";
    const head = make(list, "div", "", "line head");
    for (const text of ["Line", "First cell", "Last cell", "Cells", "Value"]) make(head, "span", text);
    const scroll = make(list, "div", "", "scroll");
    make(list, "div", "", "notes");
    const button = make(list, "button", "Draw", "FormButton default normal");
    button.setAttribute("type", "button");
    button.addEventListener("click", () => {
      if (list.dataset.lines) draw(api, Number(list.dataset.lines));
    });
    form.append(list);
    return { list, scroll };
  }
  function paintList(api, form, custom, row) {
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = STYLE;
      document.head.append(style);
    }
    form.classList.add(ON_CLASS);
    let list = form.querySelector(`:scope > .${LIST_CLASS}`);
    if (!list) list = build(
      api,
      /** @type {HTMLElement} */
      form
    ).list;
    if (row && list.previousElementSibling !== row) row.after(list);
    const puzzle = (
      /** @type {import('./link.js').Puzzle} */
      api.getPuzzle()
    );
    const linked = linesOf(puzzle.allConstraints, custom);
    list.dataset.custom = String(custom.id);
    if (linked) list.dataset.lines = String(linked.id);
    else delete list.dataset.lines;
    const button = (
      /** @type {HTMLElement} */
      list.querySelector(":scope > button")
    );
    button.style.display = linked ? "" : "none";
    const rows = (
      /** @type {HTMLElement} */
      list.querySelector(".scroll")
    );
    const groups = groupsOf(custom);
    while (rows.children.length < groups.length) addRow(api, list, rows);
    while (rows.children.length > groups.length) rows.lastElementChild?.remove();
    const cellIds = (
      /** @type {{ getCoordsFromId: (id: number) => { x: number, y: number } }} */
      /** @type {unknown} */
      puzzle.helpers.cellIds
    );
    const name = (id) => id === void 0 ? "" : cellName(cellIds.getCoordsFromId(id));
    groups.forEach((group, i) => {
      const [, first, last, size, input] = (
        /** @type {HTMLElement[]} */
        [...rows.children[i].children]
      );
      first.textContent = name(group.cells[0]);
      last.textContent = name(group.cells.at(-1));
      size.textContent = String(group.cells.length);
      const box = (
        /** @type {HTMLInputElement} */
        input
      );
      if (document.activeElement !== box && box.value !== (group.value ?? "")) box.value = group.value ?? "";
    });
    markRows(rows, pickedGroup(form));
    const notes = [];
    if (!linked) notes.push("The linked lines element is gone. The cells are kept.");
    else {
      const { empty, outside } = lineProblems(linked.config.lines, cellAtOf(puzzle));
      if (empty) notes.push(`${empty} ${empty === 1 ? "line gives" : "lines give"} no cells.`);
      if (outside) notes.push(`${outside} ${outside === 1 ? "line reaches" : "lines reach"} outside the grid; the cells outside are left out.`);
    }
    const notesBox = (
      /** @type {HTMLElement} */
      list.querySelector(".notes")
    );
    if (notesBox.dataset.text !== notes.join("\n")) {
      notesBox.dataset.text = notes.join("\n");
      notesBox.replaceChildren(...notes.map((text) => Object.assign(document.createElement("p"), { textContent: text, className: "note" })));
    }
  }

  // src/sudokumaker-linked-cosmetics/board.js
  var BOARD = "svg.SudokuSvg";
  var GRID = `${BOARD} > g > g[transform^="scale("]`;
  var STARTS = ["pointerdown", "mousedown", "touchstart"];
  var MOVES = ["pointermove", "mousemove", "touchmove"];
  var ENDS = ["pointerup", "pointercancel", "mouseup", "click", "dblclick", "touchend", "touchcancel", "contextmenu"];
  function cellAtPress(press) {
    const matrix = (
      /** @type {SVGGraphicsElement | null} */
      document.querySelector(GRID)?.getScreenCTM()
    );
    if (!matrix) return void 0;
    const point = new DOMPoint(press.clientX, press.clientY).matrixTransform(matrix.inverse());
    return { x: Math.floor(point.x), y: Math.floor(point.y) };
  }
  function guardBoard(api) {
    let holding = false;
    let pending;
    const stop = (event) => {
      event.stopImmediatePropagation();
      event.preventDefault();
    };
    const onEvent = (event) => {
      const onBoard = event.target instanceof Element && event.target.closest(BOARD) !== null;
      const form = document.querySelector(`.ConstraintEditorUI.selected .${ON_CLASS}`);
      const list = form?.querySelector(LIST_SELECTOR);
      if (STARTS.includes(event.type)) {
        if (!onBoard || !form || !(list instanceof HTMLElement)) return;
        holding = true;
        stop(event);
        if (event.type === "pointerdown" && /** @type {PointerEvent} */
        event.button === 0) {
          const index = groupAt(
            api,
            form,
            list,
            /** @type {PointerEvent} */
            event
          );
          pending = index >= 0 ? { form, index } : void 0;
        }
      } else if (MOVES.includes(event.type)) {
        if (holding) stop(event);
      } else if (ENDS.includes(event.type) && (holding || onBoard && form)) {
        if (event.type === "pointerup" || event.type === "pointercancel") {
          holding = false;
          const pick = event.type === "pointerup" ? pending : void 0;
          pending = void 0;
          if (pick) setTimeout(() => pickGroup(pick.form, pick.index), 0);
        }
        stop(event);
      }
    };
    for (const type of [...STARTS, ...MOVES, ...ENDS]) addEventListener(type, onEvent, { capture: true, passive: false });
  }
  function groupAt(api, form, list, press) {
    const puzzle = api.getPuzzle();
    const custom = puzzle?.allConstraints.find((element) => element.id === Number(list.dataset.custom));
    const at = cellAtPress(press);
    const cell = puzzle && at ? puzzle.helpers.cellIds.getIdFromCoordsSafe(at) : void 0;
    return custom && cell !== void 0 ? groupToPick(groupsOf(custom), cell, pickedGroup(form)) : -1;
  }

  // src/sudokumaker-linked-cosmetics/row.js
  var ROW_CLASS = "linked-cosmetics-row";
  var HAND = "";
  var DEFAULT_NAME = "Cosmetic lines";
  var GONE = "gone";
  function paintRow(api) {
    const puzzle = api.getPuzzle();
    const strip = document.querySelector(".ConstraintEditorUI .GroupsTabStrip");
    const card = strip?.closest(".ConstraintEditorUI");
    const custom = puzzle && card ? puzzle.allConstraints[[...document.querySelectorAll(".ConstraintEditorUI")].indexOf(card)] : void 0;
    const form = custom?.config.type === CUSTOM && groupsInputOf(custom) !== void 0 ? strip?.parentElement : null;
    for (const stray of document.querySelectorAll(`.${ROW_CLASS}`)) if (!form || stray.parentElement !== form) stray.remove();
    unpaintOthers(form && custom?.config.style?.[KEY] ? form : null);
    if (!puzzle || !custom || !form) return;
    const all = puzzle.allConstraints;
    const drawings = all.filter((element) => element.config.type === LINES);
    const names = drawings.map((element) => element.name || DEFAULT_NAME);
    const labels = names.map((name, i) => names.filter((other) => other === name).length > 1 ? `${name} (${i + 1})` : name);
    const linked = linesOf(all, custom);
    const gone = Boolean(custom.config.style?.[KEY]) && !linked;
    const signature = JSON.stringify([custom.id, linked?.id, gone, drawings.map((element, i) => [element.id, labels[i]])]);
    const old = form.querySelector(`.${ROW_CLASS}`);
    if (!(old instanceof HTMLElement && old.dataset.signature === signature)) paintSelect(api, form, old, custom, signature, drawings, labels, linked, gone);
    if (custom.config.style?.[KEY]) paintList(api, form, custom, form.querySelector(`.${ROW_CLASS}`));
  }
  function paintSelect(api, form, old, custom, signature, drawings, labels, linked, gone) {
    const select = document.createElement("select");
    select.append(...gone ? [new Option("The lines element is gone", GONE, true, true)] : [], new Option("Set by hand", HAND), ...drawings.map((element, i) => new Option(labels[i], String(element.id), false, element.id === linked?.id)));
    select.addEventListener("change", () => select.value !== GONE && setLink(api, custom.id, select.value === HAND ? void 0 : Number(select.value)));
    const label = document.createElement("label");
    label.textContent = "Cells from";
    const row = document.createElement("div");
    row.className = `FormRow ${ROW_CLASS}`;
    row.dataset.signature = signature;
    row.append(label, select);
    old?.remove();
    form.prepend(row);
  }

  // src/sudokumaker-linked-cosmetics/undo.js
  var stateOf = (puzzle) => JSON.stringify(puzzle.allConstraints.map((element) => [element.id, element.enabled, element.config]));
  async function act(api, name) {
    api.triggerAction(name);
    const landed = stateOf(
      /** @type {import('./link.js').Puzzle} */
      api.getPuzzle()
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    return landed;
  }
  function createKeeper() {
    const writes = /* @__PURE__ */ new Map();
    let last;
    let seen;
    let running = false;
    return async (api) => {
      if (running || api.busy) return;
      running = true;
      try {
        const puzzle = api.getPuzzle();
        if (!puzzle || !puzzle.allConstraints.some((element) => element.config.style?.[KEY])) {
          last = void 0;
          seen = void 0;
          return;
        }
        const now = stateOf(puzzle);
        if (now !== seen) {
          seen = now;
          return;
        }
        if (now === last) return;
        if (pendingWrites(puzzle).length > 0) {
          const after = writes.get(now);
          if (after !== void 0 && after === last) await act(api, "undo");
          else {
            if (after !== void 0) {
              const landed = await act(api, "redo");
              if (stateOf(
                /** @type {import('./link.js').Puzzle} */
                api.getPuzzle()
              ) !== landed) {
                last = void 0;
                seen = void 0;
                return;
              }
            }
            if (pendingWrites(
              /** @type {import('./link.js').Puzzle} */
              api.getPuzzle()
            ).length > 0) {
              const before = stateOf(
                /** @type {import('./link.js').Puzzle} */
                api.getPuzzle()
              );
              syncGroups(api);
              writes.set(before, stateOf(
                /** @type {import('./link.js').Puzzle} */
                api.getPuzzle()
              ));
            }
          }
        }
        const end = (
          /** @type {import('./link.js').Puzzle} */
          api.getPuzzle()
        );
        seen = stateOf(end);
        last = seen !== now && pendingWrites(end).length > 0 ? void 0 : seen;
      } finally {
        running = false;
      }
    };
  }

  // src/sudokumaker-linked-cosmetics/page.js
  var TICK_MS = 100;
  var WAIT_TICKS = 300;
  function partsOf(api) {
    if (!api) return { waiting: true, missing: [] };
    const missing = ["getPuzzle", "updatePuzzle", "triggerAction"].filter((name) => typeof api[name] !== "function").map((name) => `Api.${name}`);
    if (missing.length) return { waiting: false, missing };
    const puzzle = api.getPuzzle();
    if (!puzzle) return { waiting: true, missing: [] };
    if (!Array.isArray(puzzle.allConstraints)) missing.push("the puzzle's allConstraints");
    for (const name of ["getIdFromCoordsSafe", "getCoordsFromId"]) if (typeof puzzle.helpers?.cellIds?.[name] !== "function") missing.push(`the puzzle's helpers.cellIds.${name}`);
    return { waiting: false, missing };
  }
  function runPage() {
    let pointerDown = false;
    const watch = (event) => {
      pointerDown = event.buttons !== 0;
    };
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) addEventListener(
      type,
      /** @type {EventListener} */
      watch,
      true
    );
    let waited = 0;
    const timer = setInterval(() => {
      const api = (
        /** @type {any} */
        globalThis.Api
      );
      const { waiting, missing } = partsOf(api);
      if (waiting && ++waited < WAIT_TICKS) return;
      clearInterval(timer);
      if (waiting) missing.push("Api");
      if (missing.length) return console.error(`SudokuMaker Linked Cosmetics is off: the page lacks ${missing.join(", ")}.`);
      guardBoard(api);
      const keep = createKeeper();
      setInterval(() => {
        if (pointerDown) return paintRow(api);
        keep(api).then(() => paintRow(api));
      }, TICK_MS);
    }, TICK_MS);
  }

  // src/sudokumaker-linked-cosmetics/sudokumaker-linked-cosmetics.js
  var VERSION = "0.1.0";
  var SCRIPT_ID = "sudokumaker-linked-cosmetics";
  launch(SCRIPT_ID, () => inBrowser(runPage), { alone: true });
  return __toCommonJS(sudokumaker_linked_cosmetics_exports);
})();

if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, __exports)
})()
