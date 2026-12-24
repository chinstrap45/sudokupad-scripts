// ==UserScript==
// @name         PROTOTYPE Linked Cosmetics for SudokuMaker
// @namespace    https://github.com/chinstrap45/sudokupad-scripts
// @version      0.0.5
// @author       ChinStrap
// @description  Throwaway prototype: a custom constraint takes its cells from a cosmetic line, cage or symbol element.
// @match        https://sudokumaker.app/*
// @grant        none
// ==/UserScript==
// PROTOTYPE, throwaway. Question: does "you draw, the script fills in the cells" feel right, and can Ctrl+Z work with it?
/* global Api */
(() => {
  'use strict'
  const LINE = 2000; const CAGE = 2001; const SYMBOL = 2002; const CUSTOM = 1000
  // Kept in both elements' config.style, which the app saves and never reads. A symbols element has no style, and the app saves only its symbols, so
  // there the key sits in the params of one symbol. With no symbol left to hold it, `held` keeps the link until the page is closed.
  const KEY = 'linkedCosmetics'
  const held = new Map()
  const LIST = { [LINE]: 'lines', [CAGE]: 'cages', [SYMBOL]: 'symbols' }; const NOUN = { [LINE]: 'line', [CAGE]: 'cage', [SYMBOL]: 'symbol' }
  const listOf = (d) => d.config[LIST[d.config.type]]
  const marked = (d) => d.config.symbols.find((s) => s.params[KEY])?.params[KEY]
  const keyOf = (d) => d.config.type === SYMBOL ? marked(d) ?? held.get(d.id) : d.config.style?.[KEY]
  const mark1 = (d, key) => { held.set(d.id, key); if (d.config.type !== SYMBOL) d.config.style[KEY] = key; else if (d.config.symbols.length && !marked(d)) d.config.symbols[0].params = { ...d.config.symbols[0].params, [KEY]: key } }
  const isDrawing = (c) => c.config.type in LIST
  const inputId = (c) => c.config.definition?.input?.[0]?.id
  const groupsOf = (c) => c.config.input?.[inputId(c)] ?? []
  const nameOf = (c) => c.name || { [LINE]: 'Cosmetic lines', [CAGE]: 'Cosmetic cages', [SYMBOL]: 'Cosmetic symbols' }[c.config.type] || c.config.definition?.name || 'Element'
  const drawingFor = (all, custom) => { const key = custom.config.style?.[KEY]; return key && all.find((c) => isDrawing(c) && keyOf(c) === key) }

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

  // A symbol in a cell takes that cell, one on an edge the two beside it, one on a corner the four around it. Symbols at one point, such as a circle
  // with text in it, are one shape, and the text is its value.
  function symbolShapes (symbols, toId) {
    const at = new Map()
    symbols.forEach((s, i) => { const k = `${s.position.x.toFixed(3)},${s.position.y.toFixed(3)}`; if (!at.has(k)) at.set(k, []); at.get(k).push(i) })
    const span = (v) => Math.abs(v - Math.round(v)) < 0.02 ? [Math.round(v) - 1, Math.round(v)] : [Math.floor(v)]
    return [...at.values()].map((src) => {
      const { x, y } = symbols[src[0]].position
      const cells = span(y).flatMap((row) => span(x).map((col) => toId({ x: col, y: row }))).filter((id) => id !== undefined)
      return { cells, src, point: { x, y }, value: src.map((i) => symbols[i].params).filter((q) => q.type === 'text').map((q) => q.text).join('') }
    })
  }

  // The groups the drawing asks for. Each keeps the direction and the value of the old group it shares most cells with.
  function wanted (drawing, old, toId) {
    const left = new Set(old)
    const type = drawing.config.type
    const shapes = type === SYMBOL
      ? symbolShapes(drawing.config.symbols, toId)
      : type === LINE
        ? drawing.config.lines.map((l, i) => ({ ...lineCells(l, toId), src: [i], value: '' }))
        : drawing.config.cages.map((c, i) => ({ cells: [...c.cells], src: [i], value: String(c.value ?? '') }))
    const usable = shapes.filter((s) => s.cells.length)
    const match = new Map()
    const pairs = usable.flatMap((s) => old.map((g) => ({ s, g, n: s.cells.filter((c) => g.cells.includes(c)).length, all: s.cells.length + g.cells.length }))).filter((p) => p.n).sort((a, b) => b.n - a.n || a.all - b.all)
    for (const { s, g } of pairs) if (!match.has(s) && left.has(g)) { match.set(s, g); left.delete(g) }
    const groups = usable.map((s) => {
      const g = match.get(s); let cells = s.cells
      if (g && type !== CAGE) {
        const at = cells.map((c) => g.cells.indexOf(c)).filter((i) => i >= 0)
        let up = 0; for (let i = 1; i < at.length; i++) up += Math.sign(at[i] - at[i - 1])
        if (up < 0) cells = [...cells].reverse()
      }
      return { ...(g ?? {}), value: s.value || g?.value || '', cells }
    })
    return { groups, usable, outside: shapes.filter((s) => s.outside).length, dropped: shapes.length - usable.length }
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
      if (plain(groups) !== plain(old) || (drawing.config.symbols?.length && !marked(drawing))) out.push({ id: custom.id, groups, from: drawing.id, key: custom.config.style[KEY] })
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
            Api.updatePuzzle((p) => { for (const { id, groups, from, key } of still) { const c = p.allConstraints.find((x) => x.id === id); c.config.input[inputId(c)] = groups; mark1(p.allConstraints.find((x) => x.id === from), key) } }, 'Fill cells from drawing')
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
      const key = keyOf(d) ?? Math.random().toString(36).slice(2, 10); c.config.style[KEY] = key; mark1(d, key)
      c.config.input[inputId(c)] = wanted(d, groupsOf(c), toIdOf(p)).groups
    }, drawingId === undefined ? 'Unlink from drawing' : 'Link to drawing')
  }
  const flip = (customId, i) => Api.updatePuzzle((p) => { const g = groupsOf(p.allConstraints.find((x) => x.id === customId))[i]; g.cells = [...g.cells].reverse() }, 'Flip line direction')
  // Deleting a group deletes its line or cage with it, as one undo step.
  const remove = (customId, i) => Api.updatePuzzle((p) => {
    const all = p.allConstraints; const c = all.find((x) => x.id === customId); const d = drawingFor(all, c)
    const { src } = wanted(d, groupsOf(c), toIdOf(p)).usable[i]
    d.config[LIST[d.config.type]] = listOf(d).filter((_, n) => !src.includes(n)); mark1(d, c.config.style[KEY])
    c.config.input[inputId(c)] = groupsOf(c).filter((_, n) => n !== i)
  }, 'Delete group and its drawing')
  // A cage's value is its own number and a text symbol's is its text, so it is written on the drawing as well.
  const setValue = (customId, i, value) => Api.updatePuzzle((p) => {
    const all = p.allConstraints; const c = all.find((x) => x.id === customId); const d = drawingFor(all, c)
    const { src } = wanted(d, groupsOf(c), toIdOf(p)).usable[i]
    if (d.config.type === CAGE) d.config.cages[src[0]].value = value
    if (d.config.type === SYMBOL) src.map((n) => d.config.symbols[n]).filter((q) => q.params.type === 'text').forEach((q, n) => { q.params = { ...q.params, text: n ? '' : value } })
    groupsOf(c)[i].value = value
  }, 'Set group value')
  window.linkedCosmetics = { link, flip, cellName } // for the check script

  // The app's own group tabs hold which group is selected, and it highlights that group's cells on the board.
  const tabs = () => [...document.querySelectorAll('.ConstraintEditorUI .GroupsTabStrip .mainTabs .tab')]
  const selected = () => tabs().findIndex((t) => t.classList.contains('active'))
  const select = (i) => { tabs()[i]?.click(); setTimeout(() => { mark(); document.querySelector('#linked-cosmetics .on')?.scrollIntoView({ block: 'nearest' }) }, 0) }

  // While the open constraint is linked, a press on the board picks the line or cage under it, and the app never sees it (it would edit the cells).
  // Pressing where several cross goes from one to the next.
  let open = null // the open linked constraint and its drawing, set by paint
  const cellPoint = (event) => {
    const svg = document.querySelector('.SudokuEditor .SudokuSvg'); const own = svg.getScreenCTM().a
    const inCells = [...svg.querySelectorAll('path, rect, line, text')].map((n) => n.getScreenCTM()).find((m) => m && m.a > own * 5)
    return inCells && new DOMPoint(event.clientX, event.clientY).matrixTransform(inCells.inverse())
  }
  const toSegment = (p, a, b) => { const dx = b.x - a.x; const dy = b.y - a.y; const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) }
  function pickAt (event) {
    const point = cellPoint(event); if (!point) return
    const puzzle = Api.getPuzzle(); const custom = puzzle.allConstraints.find((c) => c.id === open.customId)
    if (open.type === SYMBOL) {
      const near = wanted(drawingFor(puzzle.allConstraints, custom), groupsOf(custom), toIdOf(puzzle)).usable.map((s, i) => ({ i, far: Math.hypot(s.point.x - point.x, s.point.y - point.y) })).sort((a, b) => a.far - b.far)[0]
      if (near?.far < 0.6) select(near.i)
      return
    }
    const paths = groupsOf(custom).map((g) => [...g.cells].map((id) => puzzle.helpers.cellIds.getCellCenterFromId(id)))
    const inCell = (path) => path.some((c) => Math.abs(c.x - point.x) <= 0.5 && Math.abs(c.y - point.y) <= 0.5)
    const near = (path) => path.some((c, i) => toSegment(point, path[Math.max(0, i - 1)], c) < 0.2)
    let hits = open.type === LINE ? paths.flatMap((path, i) => near(path) ? [i] : []) : []
    if (!hits.length) hits = paths.flatMap((path, i) => inCell(path) ? [i] : [])
    if (hits.length) select(hits[(hits.indexOf(selected()) + 1) % hits.length])
  }
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick']) {
    addEventListener(type, (event) => {
      if (!open || !event.target.closest?.('.SudokuEditor')) return
      event.stopImmediatePropagation(); if (type !== 'touchstart') event.preventDefault()
      if (type === 'pointerdown' && event.button === 0) pickAt(event)
    }, { capture: true, passive: false })
  }

  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }
  function icon (title, path, act) {
    const button = el('button', { type: 'button', title, style: 'display:flex;padding:.2em;cursor:pointer;border:0;border-radius:3px;background:none;color:inherit' })
    button.setAttribute('aria-label', title)
    button.innerHTML = `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
    button.addEventListener('click', (event) => { event.stopPropagation(); act() })
    return button
  }
  // The selected row, marked without rebuilding the list, so a value being typed keeps its box.
  function mark () {
    const at = selected()
    document.querySelectorAll('#linked-cosmetics .row').forEach((row, i) => { row.classList.toggle('on', i === at) })
  }
  document.head.append(el('style', { textContent: `
    #linked-cosmetics { margin: .6em; cursor: default; font-size: .95em }
    #linked-cosmetics .from { display: flex; gap: .5em; align-items: center }
    #linked-cosmetics .from label { display: flex; gap: .5em; align-items: center; flex: 1; min-width: 0; white-space: nowrap }
    #linked-cosmetics select { flex: 1; min-width: 0; font: inherit; padding: .25em }
    #linked-cosmetics .draw { font: inherit; padding: .25em .7em; cursor: pointer; border: 1px solid currentColor; border-radius: 3px; background: none; color: inherit }
    #linked-cosmetics .note { margin-top: .5em; color: #a04000 }
    #linked-cosmetics .hint { margin-top: .5em; opacity: .7 }
    #linked-cosmetics .list { margin-top: .6em; max-height: calc(5.4 * 2.2em + 10px); overflow-y: auto; overscroll-behavior: contain; scrollbar-gutter: stable; scrollbar-width: thin; display: grid; gap: 2px }
    #linked-cosmetics .row, #linked-cosmetics .head { display: grid; grid-template-columns: 1.5em minmax(0, 1fr) 4.5em auto; gap: .4em; align-items: center; padding: .25em .4em; border-radius: 4px }
    #linked-cosmetics .head { overflow-y: auto; scrollbar-gutter: stable; scrollbar-width: thin; font-size: .85em; opacity: .7; padding-bottom: 0; margin-top: .6em } #linked-cosmetics .head + .list { margin-top: 0 }
    #linked-cosmetics .row { cursor: pointer; height: 2.2em; box-sizing: border-box; white-space: nowrap } #linked-cosmetics .row:hover { background: #7b94f030 } #linked-cosmetics .row.on { background: #7b94f0; color: #fff }
    #linked-cosmetics .row small { opacity: .75; margin-left: .4em }
    #linked-cosmetics .row input { width: 100%; box-sizing: border-box; font: inherit; font-weight: bold; text-align: center; padding: .15em .3em; border: 1px solid #0004; border-radius: 3px; background: #fff; color: #222 }
    #linked-cosmetics .icons { display: flex; gap: .2em; min-width: 3.6em; justify-content: flex-end }` }))

  let painted = ''; let redrawing = false
  function paint () {
    const strip = document.querySelector('.ConstraintEditorUI .GroupsTabStrip')
    const card = strip?.closest('.ConstraintEditorUI'); const old = document.querySelector('#linked-cosmetics')
    open = null
    if (!card) { old?.remove(); painted = ''; return }
    const puzzle = Api.getPuzzle(); const all = puzzle.allConstraints
    const custom = all[[...document.querySelectorAll('.ConstraintEditorUI')].indexOf(card)]
    if (custom?.config.type !== CUSTOM) return
    const drawing = drawingFor(all, custom); const broken = custom.config.style?.[KEY] && !drawing; const type = drawing?.config.type; const noun = NOUN[type]
    const drawings = all.filter(isDrawing); const groups = groupsOf(custom)
    if (drawing) open = { customId: custom.id, type }
    // One or the other: the app's tabs and Value box when set by hand, the list when linked. The tabs stay in the page, since they hold the selection.
    const own = strip.parentElement; own.style.display = drawing ? 'none' : ''
    const now = JSON.stringify([custom.id, drawing?.id, broken, drawings.map((d) => [d.id, nameOf(d)]), groups.map((g) => [g.value, ...g.cells]), drawing && listOf(drawing)])
    if (old?.nextElementSibling === own && now === painted) { mark(); return }
    painted = now
    const active = old?.contains(document.activeElement) && document.activeElement.matches('input') ? document.activeElement : null
    const typing = active && { i: Number(active.dataset.i), text: active.value, dirty: active.value !== active.defaultValue, start: active.selectionStart, end: active.selectionEnd }

    const pick = el('select', {}, el('option', { value: '', textContent: 'Set by hand' }), ...drawings.map((d) => el('option', { value: d.id, textContent: nameOf(d), selected: d.id === drawing?.id })))
    pick.addEventListener('change', () => link(custom.id, drawings.find((d) => String(d.id) === pick.value)?.id))
    const from = el('div', { className: 'from' }, el('label', {}, 'Cells from:', pick)); const box = el('div', { id: 'linked-cosmetics' }, from)
    const say = (className, textContent) => box.append(el('div', { className, textContent }))
    if (!drawings.length) say('hint', 'Add a Cosmetic lines, cages or symbols element to link one.')
    if (broken) say('note', 'The linked drawing is gone. The cells are kept.')
    if (drawing) {
      const draw = el('button', { type: 'button', className: 'draw', textContent: 'Draw', title: `Open ${nameOf(drawing)} to draw` })
      draw.addEventListener('click', () => document.querySelectorAll('.ConstraintEditorUI')[all.findIndex((c) => c.id === drawing.id)].querySelector('.name').click())
      from.append(draw)
      const { outside, dropped } = wanted(drawing, groups, toIdOf(puzzle))
      if (outside) say('note', `${outside} line(s) reach outside the grid; those cells are left out.`)
      if (dropped) say('note', type === LINE ? `${dropped} line(s) cross no cell center and give no group.` : `${dropped} ${noun}(s) touch no cell and give no group.`)
      if (!groups.length) say('hint', `Press Draw: each ${noun} becomes a group.`)
      else box.append(el('div', { className: 'head' }, el('span', { textContent: '#' }), el('span', { textContent: noun[0].toUpperCase() + noun.slice(1) }), el('span', { textContent: 'Value', style: 'text-align:center' }), el('span', { className: 'icons' })))
      const list = el('div', { className: 'list' })
      groups.forEach((g, i) => {
        const cells = [...g.cells]; const text = cellName(puzzle, cells[0]) + (cells.length > 1 && (type === LINE || (type === SYMBOL && cells.length === 2)) ? ` → ${cellName(puzzle, cells.at(-1))}` : '')
        const value = el('input', { type: 'text', defaultValue: g.value ?? '', title: 'The value the constraint\'s code reads for this group' }); value.dataset.i = i; value.setAttribute('aria-label', `Value of group ${i + 1}`)
        value.addEventListener('focus', () => select(i))
        // On leaving the box, not on change: a redraw moves a half-typed value into a new box, which fires no change event later.
        value.addEventListener('blur', () => { if (!redrawing && value.value !== (g.value ?? '')) setValue(custom.id, i, value.value) })
        value.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') { const next = list.querySelectorAll('input')[i + 1]; if (next) { next.focus(); next.select() } else value.blur() }
          if (event.key === 'Escape') { value.value = value.defaultValue; value.blur() }
          const undo = (event.ctrlKey || event.metaKey) && { z: event.shiftKey ? 'redo' : 'undo', y: 'redo' }[event.key.toLowerCase()]
          if (undo && value.value === value.defaultValue) { event.preventDefault(); Api.triggerAction(undo) }
        })
        const icons = el('span', { className: 'icons' })
        if (type === LINE || (type === SYMBOL && cells.length === 2)) icons.append(icon('Flip direction', 'M3 7h13M12 3l4 4-4 4M17 14H4M8 10l-4 4 4 4', () => { flip(custom.id, i); select(i) }))
        icons.append(icon(`Delete this ${noun} and its group`, 'M4 6h12M8 6V3.5h4V6M5.5 6l.8 11h7.4l.8-11M8.5 9v5M11.5 9v5', () => remove(custom.id, i)))
        const row = el('div', { className: 'row' }, el('span', { textContent: i + 1 }), el('span', {}, text, el('small', { textContent: `(${cells.length})`, title: `${cells.length} cell${cells.length === 1 ? '' : 's'}` })), value, icons)
        row.addEventListener('click', (event) => { if (event.target !== value) select(i) })
        list.append(row)
      })
      box.append(list)
    }
    for (const e of ['pointerdown', 'mousedown', 'click', 'keydown', 'keyup', 'keypress']) box.addEventListener(e, (event) => event.stopPropagation())
    const top = old?.querySelector('.list')?.scrollTop ?? 0
    redrawing = true; old?.remove(); redrawing = false; own.before(box); mark()
    const list = box.querySelector('.list'); if (list) list.scrollTop = top
    const again = typing && box.querySelector(`input[data-i="${typing.i}"]`)
    if (again) { again.focus(); if (typing.dirty) again.value = typing.text; again.setSelectionRange(typing.start, typing.end) }
  }
  setInterval(() => { if (window.Api) sync().then(paint) }, 100)
})()
