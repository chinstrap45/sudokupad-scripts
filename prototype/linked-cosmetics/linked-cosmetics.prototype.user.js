// ==UserScript==
// @name         PROTOTYPE Linked Cosmetics for SudokuMaker
// @namespace    https://github.com/chinstrap45/sudokupad-scripts
// @version      0.0.1
// @author       ChinStrap
// @description  Throwaway prototype: a custom constraint takes its cells from a cosmetic line or cage element.
// @match        https://sudokumaker.app/*
// @grant        none
// ==/UserScript==
// PROTOTYPE, throwaway. Question: does "you draw, the script fills in the cells" feel right, and can Ctrl+Z work with it?
/* global Api */
(() => {
  'use strict'
  const LINE = 2000; const CAGE = 2001; const CUSTOM = 1000
  const KEY = 'linkedCosmetics' // kept in both elements' config.style, which the app saves and never reads
  const isDrawing = (c) => c.config.type === LINE || c.config.type === CAGE
  const inputId = (c) => c.config.definition?.input?.[0]?.id
  const groupsOf = (c) => c.config.input?.[inputId(c)] ?? []
  const nameOf = (c) => c.name || { [LINE]: 'Cosmetic lines', [CAGE]: 'Cosmetic cages' }[c.config.type] || c.config.definition?.name || 'Element'
  const drawingFor = (all, custom) => { const key = custom.config.style?.[KEY]; return key && all.find((c) => isDrawing(c) && c.config.style?.[KEY] === key) }

  // A line's cells in order. Points off the cell centers are dropped; a straight run between two centers takes the cells it passes.
  function lineCells (line, toId) {
    const centers = line.filter((p) => Number.isInteger(p.x - 0.5) && Number.isInteger(p.y - 0.5))
    const cells = []; let outside = false
    const add = (x, y) => { const id = toId({ x: x - 0.5, y: y - 0.5 }); if (id === undefined) outside = true; else if (cells.at(-1) !== id) cells.push(id) }
    centers.forEach((p, i) => {
      const from = centers[i - 1]
      if (from) {
        const dx = p.x - from.x; const dy = p.y - from.y; const n = Math.max(Math.abs(dx), Math.abs(dy))
        if (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) for (let k = 1; k < n; k++) add(from.x + dx / n * k, from.y + dy / n * k)
      }
      add(p.x, p.y)
    })
    if (cells.length > 2 && cells[0] === cells.at(-1)) cells.pop()
    return { cells, outside }
  }

  // The groups the drawing asks for. Each keeps the direction and the value of the old group it shares most cells with.
  function wanted (drawing, old, toId) {
    const left = new Set(old)
    const shapes = drawing.config.type === LINE
      ? drawing.config.lines.map((l) => ({ ...lineCells(l, toId), value: '' }))
      : drawing.config.cages.map((c) => ({ cells: [...c.cells], outside: false, value: String(c.value ?? '') }))
    const usable = shapes.filter((s) => s.cells.length)
    const match = new Map()
    const pairs = usable.flatMap((s) => old.map((g) => ({ s, g, n: s.cells.filter((c) => g.cells.includes(c)).length }))).filter((p) => p.n).sort((a, b) => b.n - a.n)
    for (const { s, g } of pairs) if (!match.has(s) && left.has(g)) { match.set(s, g); left.delete(g) }
    const groups = usable.map((s) => {
      const g = match.get(s); let cells = s.cells
      if (g && drawing.config.type === LINE) {
        const at = cells.map((c) => g.cells.indexOf(c)).filter((i) => i >= 0)
        let up = 0; for (let i = 1; i < at.length; i++) up += Math.sign(at[i] - at[i - 1])
        if (up < 0) cells = [...cells].reverse()
      }
      return { ...(g ?? {}), value: s.value || g?.value || '', cells }
    })
    return { groups, outside: shapes.filter((s) => s.outside).length, dropped: shapes.length - usable.length }
  }

  // ---- keeping in step, with undo ----
  // Our write is an undo step of its own on top of the setter's. So: after a write we remember the state before and after it. Seeing "before" again
  // right after "after" is an undo of our step, and we undo the setter's step with it. Seeing "before" from anywhere else may be a redo of the
  // setter's step, and we redo ours. Only when neither explains it do we write.
  const writes = new Map(); let last = ''; let busy = false; let pointerDown = false
  const log = []; window.linkedCosmeticsLog = log
  const stateOf = (puzzle) => JSON.stringify(puzzle.allConstraints.map((c) => [c.id, c.enabled, c.config]))
  const toIdOf = (puzzle) => (p) => puzzle.helpers.cellIds.getIdFromCoordsSafe(p)
  function pending (puzzle) {
    const all = puzzle.allConstraints; const out = []
    for (const custom of all) {
      if (custom.config.type !== CUSTOM) continue
      const drawing = drawingFor(all, custom); if (!drawing) continue
      const old = groupsOf(custom); const { groups } = wanted(drawing, old, toIdOf(puzzle))
      const plain = (gs) => JSON.stringify(gs.map((g) => [g.value ?? '', [...g.cells]]))
      if (plain(groups) !== plain(old)) out.push({ id: custom.id, groups })
    }
    return out
  }
  const act = async (name) => { Api.triggerAction(name); await new Promise((resolve) => setTimeout(resolve, 0)) }
  async function sync () {
    if (busy || pointerDown || Api.busy) return
    busy = true
    try {
      const puzzle = Api.getPuzzle(); const now = stateOf(puzzle)
      if (now === last) return
      const todo = pending(puzzle)
      if (todo.length) {
        const after = writes.get(now)
        if (after && after === last) { log.push('undo with it'); await act('undo') } else {
          if (after) { await act('redo'); if (!pending(Api.getPuzzle()).length) log.push('redo with it') }
          const still = pending(Api.getPuzzle())
          if (still.length) {
            const before = stateOf(Api.getPuzzle())
            Api.updatePuzzle((p) => { for (const { id, groups } of still) { const c = p.allConstraints.find((x) => x.id === id); c.config.input[inputId(c)] = groups } }, 'Fill cells from drawing')
            writes.set(before, stateOf(Api.getPuzzle())); log.push('write')
          }
        }
      }
      last = stateOf(Api.getPuzzle())
    } finally { busy = false }
  }
  addEventListener('pointerdown', () => { pointerDown = true }, true)
  for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { pointerDown = false }, true)

  // ---- the panel on a custom constraint's card ----
  // The cards stand in the order of the puzzle's elements; only an open custom constraint's card has the groups strip.
  const cellName = (puzzle, id) => { const { x, y } = puzzle.helpers.cellIds.getCellCenterFromId(id); return `r${Math.floor(y) + 1}c${Math.floor(x) + 1}` }
  function link (customId, drawingId) {
    Api.updatePuzzle((p) => {
      const c = p.allConstraints.find((x) => x.id === customId); const d = p.allConstraints.find((x) => x.id === drawingId)
      c.config.style ??= {}
      if (!d) { delete c.config.style[KEY]; return }
      c.config.style[KEY] = d.config.style[KEY] ??= Math.random().toString(36).slice(2, 10)
      c.config.input[inputId(c)] = wanted(d, groupsOf(c), toIdOf(p)).groups
    }, drawingId === undefined ? 'Unlink from drawing' : 'Link to drawing')
  }
  const flip = (customId, i) => Api.updatePuzzle((p) => { const g = groupsOf(p.allConstraints.find((x) => x.id === customId))[i]; g.cells = [...g.cells].reverse() }, 'Flip line direction')
  window.linkedCosmetics = { link, flip, cellName } // for the check script

  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }
  let painted = ''
  function paint () {
    const strip = document.querySelector('.ConstraintEditorUI .GroupsTabStrip')
    const card = strip?.closest('.ConstraintEditorUI'); const old = document.querySelector('#linked-cosmetics')
    if (!card) { old?.remove(); painted = ''; return }
    const puzzle = Api.getPuzzle(); const all = puzzle.allConstraints
    const custom = all[[...document.querySelectorAll('.ConstraintEditorUI')].indexOf(card)]
    if (custom?.config.type !== CUSTOM) return
    const drawing = drawingFor(all, custom); const broken = custom.config.style?.[KEY] && !drawing
    const drawings = all.filter(isDrawing); const groups = groupsOf(custom)
    const now = JSON.stringify([custom.id, drawing?.id, broken, drawings.map((d) => [d.id, nameOf(d)]), groups.map((g) => [...g.cells]), drawing?.config.lines, drawing?.config.cages])
    if (old?.parentElement === card && now === painted) return
    painted = now; old?.remove()
    const pick = el('select', { style: 'flex:1;min-width:0;font:inherit;padding:.25em' }, el('option', { value: '', textContent: 'Set by hand' }), ...drawings.map((d) => el('option', { value: d.id, textContent: nameOf(d), selected: d === drawing || d.id === drawing?.id })))
    pick.addEventListener('change', () => link(custom.id, drawings.find((d) => String(d.id) === pick.value)?.id))
    const box = el('div', { id: 'linked-cosmetics', style: 'margin:.6em .6em;padding-top:.6em;border-top:1px solid #ddd;font-size:.95em;cursor:default' }, el('label', { style: 'display:flex;gap:.5em;align-items:center' }, 'Cells from:', pick))
    const note = (text) => box.append(el('div', { style: 'margin-top:.4em;color:#a04000', textContent: text }))
    if (!drawings.length) box.append(el('div', { style: 'margin-top:.4em;color:#666', textContent: 'Add a Cosmetic lines or Cosmetic cages element to link one.' }))
    if (broken) note('The linked drawing is gone. The cells are kept.')
    if (drawing) {
      const { outside, dropped } = wanted(drawing, groups, toIdOf(puzzle))
      if (outside) note(`${outside} line(s) reach outside the grid; those cells are left out.`)
      if (dropped) note(`${dropped} line(s) cross no cell center and give no group.`)
      if (drawing.config.type === LINE) {
        groups.forEach((g, i) => {
          const cells = [...g.cells]; const button = el('button', { type: 'button', textContent: 'Flip', style: 'font:inherit;padding:.1em .6em;cursor:pointer;border:1px solid #333;border-radius:3px;background:#fff' })
          button.addEventListener('click', () => flip(custom.id, i))
          box.append(el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:.35em' }, `Group ${i + 1}: ${cellName(puzzle, cells[0])} → ${cellName(puzzle, cells.at(-1))}`, button))
        })
      }
    }
    for (const e of ['pointerdown', 'mousedown', 'click', 'keydown']) box.addEventListener(e, (event) => event.stopPropagation())
    card.append(box)
  }
  setInterval(() => { if (window.Api) sync().then(paint) }, 100)
})()
