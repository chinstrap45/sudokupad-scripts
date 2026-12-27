/* global Framework, PuzzleTools */
// What UI Tweaks' halo costs, action by action (docs/research/large-puzzle-speed.md § The second halo audit). One page for each call, one JSON line for each action.
//   node docs/research/script-costs/halo-audit.mjs <board> <set> <halo> <mode> [repeats] [board file]
// board: 9x9 | 48x48 | 70x72 | fog9 | drawn | fogdrawn (the last two take the path of a module that exports `madeUpBoard`); set: ui | lpt | ui+lpt | all | all-<file name of the script left out, as all-ui-tweaks>; halo: the size, 0 for off
// mode: count (calls and DOM writes, by the script whose observer or timer made them: they repeat), time (main-thread ms and a trace), open (main-thread ms of opening the board with its saved progress), profile (which of the scripts' functions the ms go to), pictures (PNGs into the folder PICTURES names)
// CONFLICTS=1: marks that break the rules; DIGITS: a Digit size; MINIMAP=off: Large Puzzle Tools' minimap off; ONLY=zoom: the zoom notches alone; ONLY=digit: a digit, its undo and redo alone; BUILT: a folder of other built scripts to run, as those of an older commit
// WHAT_IF: a change to try (halo-audit-what-if.mjs)
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { startPuzzle, saveSettings } from '../../../live/page.mjs'
import { openWith, SCRIPT_FILES, scriptSource } from '../../../live/session.mjs'
import { answerTagManager, puzzleData, CLASSIC_GIVENS, CLASSIC_SOLUTION } from '../../../live/puzzles.mjs'
import { seedAutoColorCellsOn } from '../../../live/scripts.mjs'
import { openPenTool } from '../../../live/pen.mjs'
import { whatIf } from './halo-audit-what-if.mjs'
import { closeRouted } from '../../../live/cache.mjs'

const [board, set, halo, mode, repeats = '5', boardFile] = process.argv.slice(2)
const REPEATS = Number(repeats)
const SETS = { ui: ['ui-tweaks.user.js'], lpt: ['large-puzzle-tools.user.js'], 'ui+lpt': ['ui-tweaks.user.js', 'large-puzzle-tools.user.js'], all: SCRIPT_FILES, ...Object.fromEntries(SCRIPT_FILES.map((left) => [`all-${left.replace('.user.js', '')}`, SCRIPT_FILES.filter((file) => file !== left)])) }
const FILES = SETS[set]
if (!FILES) throw new Error(`no set ${set}: ${Object.keys(SETS).join(', ')}`)
const COUNTING = mode === 'count'
const id = `halo-audit-${board}`
const say = (row) => console.log(JSON.stringify({ ...(process.env.WHAT_IF ? { whatIf: process.env.WHAT_IF } : {}), board: process.env.CONFLICTS === '1' ? `${board} with conflicts` : board, set, halo: Number(halo), mode, ...row }))

const drawn = async () => (await import(pathToFileURL(boardFile).href)).madeUpBoard()
async function puzzle () {
  if (board === '9x9') return { ...puzzleData({ id, givens: CLASSIC_GIVENS, cages: [{ cells: [[0, 2], [0, 3]], value: '12' }, { cells: [[4, 4], [5, 4]], value: '9' }] }), metadata: { title: 'halo audit', solution: CLASSIC_SOLUTION } }
  if (board === 'fog9') return { ...puzzleData({ id, givens: CLASSIC_GIVENS, foglight: [[0, 2], [4, 4], [8, 8]], cages: [{ cells: [[2, 0], [2, 1]], value: '7' }] }), metadata: { title: 'halo audit fog', solution: CLASSIC_SOLUTION } }
  if (board === '48x48') return puzzleData({ id, rows: 48, cols: 48, boxRows: 6, boxCols: 8 })
  if (board === '70x72') return puzzleData({ id, rows: 70, cols: 72, boxRows: 7, boxCols: 9 })
  const made = { ...await drawn(), id }
  return board === 'fogdrawn' ? { ...made, foglight: Array.from({ length: 300 }, (_, i) => [Math.floor(i / 20) * 4, i % 20 * 4]) } : made
}

// Run in the page before anything else. Counts calls while `window.__on`, by the script whose MutationObserver, timer, frame or listener is running ('page' for the rest).
function instrument () {
  if (window.top !== window || window.location.hostname !== 'sudokupad.app') return
  let owner = 'page'
  window.__on = false
  window.__counts = {}
  const add = (name, n = 1, who = owner) => { if (window.__on) { const of = window.__counts[who] ??= {}; of[name] = (of[name] ?? 0) + n } }
  const scriptOf = () => /([a-z-]+)\.user\.js/.exec(new Error('who').stack)?.[1] ?? 'page'
  const owned = (who, fn, what) => function (...args) {
    const was = owner
    owner = who
    add(what)
    try { return fn.apply(this, args) } finally { owner = was }
  }
  const Raw = window.MutationObserver
  window.MutationObserver = class extends Raw { constructor (fn) { super(owned(scriptOf(), fn, 'wakes')) } }
  for (const [name, what] of [['setTimeout', 'timers'], ['setInterval', 'timers'], ['requestAnimationFrame', 'frames']]) {
    const stock = window[name]
    window[name] = (fn, ...rest) => stock.call(window, typeof fn === 'function' ? owned(scriptOf(), fn, what) : fn, ...rest)
  }
  const wrap = (proto, name, as = name) => {
    const stock = proto[name]
    proto[name] = function (...args) { add(as); return stock.apply(this, args) }
  }
  for (const name of ['cloneNode']) wrap(Node.prototype, name)
  wrap(Document.prototype, 'createElementNS')
  for (const name of ['getBoundingClientRect', 'getClientRects', 'querySelectorAll']) wrap(Element.prototype, name)
  for (const name of ['getBBox', 'getCTM']) wrap(SVGGraphicsElement.prototype, name)
  for (const name of ['getPropertyValue', 'setProperty']) wrap(CSSStyleDeclaration.prototype, name)
  wrap(window, 'getComputedStyle')
  const html = Object.getOwnPropertyDescriptor(Element.prototype, 'outerHTML')
  Object.defineProperty(Element.prototype, 'outerHTML', { ...html, get () { add('outerHTML'); return html.get.call(this) } })
  const setAttribute = Element.prototype.setAttribute
  Element.prototype.setAttribute = function (name, value) {
    add('setAttribute')
    if (window.__on && this.getAttribute(name) === String(value)) add('setAttribute same')
    return setAttribute.call(this, name, value)
  }
  // What was written to the document, by the part of it, whichever code wrote it.
  const placeOf = (node) => {
    const element = node.nodeType === 1 ? node : node.parentElement
    if (!element) return 'gone'
    if (element.closest('#ui-tweaks-halo-layer')) return 'dom halo layer'
    if (element.closest('[data-halo-layer]')) return 'dom tile halo'
    if (element.closest('#large-puzzle-tools-tiles')) return 'dom tiles'
    return element.closest('#svgrenderer') ? 'dom board' : 'dom rest'
  }
  const size = (nodes) => [...nodes].reduce((sum, node) => sum + (node.nodeType === 1 ? 1 + node.getElementsByTagName('*').length : 0), 0)
  const note = (records) => {
    for (const record of records) {
      const place = placeOf(record.target)
      if (record.type === 'attributes') {
        add('attr', 1, place)
        if (record.oldValue === record.target.getAttribute(record.attributeName)) add('attr same or put back', 1, place)
      } else if (record.type === 'childList') {
        add('added', size(record.addedNodes), place)
        add('removed', size(record.removedNodes), place)
      }
    }
  }
  const watch = new Raw(note)
  watch.observe(document, { subtree: true, childList: true, attributes: true, attributeOldValue: true })
  window.__flush = () => note(watch.takeRecords())
}

const browser = await chromium.launch()
const code = (file) => ({ code: `${whatIf(file, process.env.BUILT ? readFileSync(`${process.env.BUILT}/${file}`, 'utf8') : scriptSource(file))}\n//# sourceURL=${file}` })
const { context, p, errors } = await openWith(browser, FILES.map(code), {
  mode: 'document-idle',
  seed: async (page) => {
    if (FILES.includes('auto-color-cells.user.js')) await seedAutoColorCellsOn(page)
    await page.addInitScript((size) => {
      if (window.location.hostname !== 'sudokupad.app') return
      window.localStorage.setItem('svencodes_UiTweaks_markHalo', size)
      window.localStorage.setItem('svencodes_UiTweaks_haloStrength', '70')
    }, halo)
    if (process.env.DIGITS) await page.addInitScript((size) => { if (window.location.hostname === 'sudokupad.app') window.localStorage.setItem('svencodes_UiTweaks_digitSize', size) }, process.env.DIGITS)
    if (process.env.MINIMAP === 'off') await page.addInitScript(() => { if (window.location.hostname === 'sudokupad.app') window.localStorage.setItem('svencodes_LargePuzzleTools_minimap', 'false') })
    if (COUNTING) await page.addInitScript(instrument)
  }
})
const cdp = await context.newCDPSession(p)
await cdp.send('Performance.enable', { timeDomain: 'threadTicks' })
const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]))
const frames = () => p.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve(null)))))
const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
const round = (x) => Math.round(x * 10) / 10

async function traced (act) {
  await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] }, transferMode: 'ReturnAsStream' })
  await act()
  const done = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve))
  await cdp.send('Tracing.end')
  const { stream } = await done
  let text = ''
  for (let eof = false; !eof;) { const part = await cdp.send('IO.read', { handle: stream }); text += part.data; eof = part.eof }
  await cdp.send('IO.close', { handle: stream })
  const events = JSON.parse(text).traceEvents
  const sum = (name) => round(events.filter((e) => e.name === name && e.ph === 'X').reduce((ms, e) => ms + e.dur / 1000, 0))
  return { paint: sum('Paint'), layerize: sum('Layerize'), prepaint: sum('PrePaint'), styled: events.filter((e) => e.name === 'UpdateLayoutTree').reduce((n, e) => n + (e.args?.elementCount ?? 0), 0) }
}

// Milliseconds by function of the scripts, each with what it calls, once a stack however deep.
async function profiled (act) {
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 })
  await cdp.send('Profiler.start')
  await act()
  const { profile } = await cdp.send('Profiler.stop')
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]))
  const parents = new Map(profile.nodes.flatMap((node) => (node.children ?? []).map((child) => [child, node.id])))
  const ms = {}
  profile.samples.forEach((sample, i) => {
    const seen = new Set()
    for (let at = sample; at; at = parents.get(at)) {
      const { url, functionName } = nodes.get(at).callFrame
      const file = /([a-z-]+)\.user\.js/.exec(url)?.[1]
      if (file) seen.add(`${file} ${functionName || '(anonymous)'}`).add(`${file} TOTAL`)
      else if (/sudokupad\.app/.test(url)) seen.add('sudokupad TOTAL')
    }
    for (const key of seen) ms[key] = (ms[key] ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000
  })
  return Object.fromEntries(Object.entries(ms).filter(([, value]) => value >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, 45).map(([key, value]) => [key, round(value)]))
}

// `act(i)` once for each repeat; `late` is how long the page's later work is waited for.
async function step (name, act, { times = REPEATS, late = 150, before = async () => {} } = {}) {
  const rows = []
  let functions
  for (let i = 0; i < times; i++) {
    await before(i)
    await frames()
    const whole = async () => { await act(i); await frames(); await rest(late) }
    if (mode === 'profile') {
      const one = await profiled(whole)
      functions ??= {}
      for (const [key, value] of Object.entries(one)) functions[key] = round((functions[key] ?? 0) + value / times)
      continue
    }
    if (COUNTING) await p.evaluate(() => { window.__flush(); window.__counts = {}; window.__on = true })
    const was = await metrics()
    const trace = mode === 'time' && i % 2 === 1 ? await traced(whole) : (await whole(), {})
    const now = await metrics()
    const counts = COUNTING ? await p.evaluate(() => { window.__flush(); window.__on = false; return window.__counts }) : undefined
    const ms = (key) => round((now[key] - was[key]) * 1000)
    rows.push({ worst: ms('TaskDuration'), task: ms('TaskDuration'), script: ms('ScriptDuration'), style: ms('RecalcStyleDuration'), layout: ms('LayoutDuration'), styles: now.RecalcStyleCount - was.RecalcStyleCount, layouts: now.LayoutCount - was.LayoutCount, ...trace, counts })
  }
  if (functions) return say({ step: name, functions })
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))].filter((key) => key !== 'counts')
  // The counts are the last repeat's, and whether each repeat gave the same is said beside them.
  say({ step: name, n: rows.length, ...Object.fromEntries(keys.map((key) => [key, key === 'worst' ? Math.max(...rows.map((row) => row.worst)) : median(rows.map((row) => row[key]).filter((x) => x !== undefined))])), ...(name.startsWith('zoom ') ? { each: rows.map((row) => row.task) } : {}), counts: rows.at(-1).counts, same: COUNTING ? rows.slice(1).every((row) => JSON.stringify(row.counts) === JSON.stringify(rows[1]?.counts)) : undefined })
}

const sayErrors = () => say({ step: 'errors', errors: errors.map((e) => String(e).slice(0, 300)) })
const finish = async () => {
  await closeRouted(context)
  await browser.close()
  process.exit(0)
}

const data = await puzzle()
await answerTagManager(p)
await p.route(/\/api\/puzzle\//, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) }))
await p.evaluate(() => Framework.setSetting('toolpen', true))
await saveSettings(p)
const address = `https://sudokupad.app/${id}?setting-largepuzzle=1&setting-hidesvenpeek=1`
const tool = (name) => p.evaluate((to) => { Framework.app.changeTool(to) }, name)

async function openPuzzle (name, late) {
  const was = await metrics()
  await p.goto(address, { waitUntil: 'load', timeout: 300000 })
  await p.waitForFunction((as) => typeof Framework !== 'undefined' && Framework.app?.puzzle?.puzzleId === as && Framework.app.puzzle.cells.length > 0, id, { timeout: 300000 })
  if (COUNTING) await p.evaluate(() => { window.__on = true })
  await startPuzzle(p)
  await rest(late)
  const now = await metrics()
  const ms = (key) => round((now[key] >= was[key] ? now[key] - was[key] : now[key]) * 1000)
  const counts = COUNTING ? await p.evaluate(() => { window.__flush(); window.__on = false; return window.__counts }) : undefined
  say({ step: name, task: ms('TaskDuration'), script: ms('ScriptDuration'), style: ms('RecalcStyleDuration'), layout: ms('LayoutDuration'), counts })
}

async function loaded () {
  await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['disabled-by-default-devtools.timeline'] }, transferMode: 'ReturnAsStream' })
  await p.goto(address, { waitUntil: 'load', timeout: 300000 })
  await startPuzzle(p)
  await rest(4000)
  const done = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve))
  await cdp.send('Tracing.end')
  const { stream } = await done
  let text = ''
  for (let eof = false; !eof;) { const part = await cdp.send('IO.read', { handle: stream }); text += part.data; eof = part.eof }
  const threads = {}
  for (const { name, ph, pid, tid, dur } of JSON.parse(text).traceEvents) if (name === 'RunTask' && ph === 'X') (threads[`${pid} ${tid}`] ??= []).push(dur / 1000)
  const sums = Object.values(threads).map((list) => ({ busy: Math.round(list.reduce((a, b) => a + b, 0)), longest: Math.round(Math.max(...list)) }))
  return sums.sort((a, b) => b.busy - a.busy)[0]
}

await openPuzzle('open, empty', 3000)
// The board as a player has it: digits that are right (three in four cells, none on the 9x9) and, in every open cell, marks that no digit it sees rules out. `CONFLICTS=1` puts in marks that
// break the rules instead. Selected in groups, so the filling itself is quick.
await p.evaluate(async ({ small, conflicts }) => {
  const { app } = Framework
  const { puzzle } = app
  const { solution = '' } = puzzle.currentPuzzle
  const act = (cells, type, arg) => { if (cells.length === 0) return; app.deselect(); app.select(cells); app.act({ type, arg }) }
  const { rows, cols } = puzzle
  const at = (row, col) => puzzle.cells[row * cols + col]
  const all = puzzle.cells.map((cell, i) => ({ cell, right: solution[i] ?? String(1 + (cell.row * 4 + cell.col) % 9) })).filter(({ cell, right }) => cell.elem && /[1-9]/.test(right))
  const toFill = small ? [] : all.filter(({ cell }) => !cell.given && (solution ? (cell.row * 3 + cell.col) % 4 !== 3 : cell.row % 2 === 0))
  const filled = new Map([...all.filter(({ cell }) => cell.given), ...toFill].map(({ cell, right }) => [cell, right]))
  // Every board here with a solution is made of 9x9 grids side by side.
  const seen = ({ row, col }) => {
    const [top, left] = [row - row % 9, col - col % 9]
    const out = new Set()
    for (let k = 0; k < 9; k++) for (const [r, c] of [[row, left + k], [top + k, col], [row - row % 3 + Math.floor(k / 3), col - col % 3 + k % 3]]) if (r < rows && c < cols) out.add(filled.get(at(r, c)))
    return out
  }
  const marks = all.filter(({ cell }) => !filled.has(cell)).map(({ cell, right }, i) => {
    const ruled = seen(cell)
    const free = '123456789'.split('').filter((d) => conflicts ? (Number(d) + i) % 3 === 0 : solution ? !ruled.has(d) : (Number(d) + i) % 4 === 0)
    return { cell, corner: [...new Set([right, ...free])].slice(0, 4), centre: free.slice(0, 5) }
  })
  for (const d of '123456789') act(marks.filter(({ corner }) => corner.includes(d)).map(({ cell }) => cell), 'pencilmarks', d)
  for (const d of '123456789') act(marks.filter(({ centre }) => centre.includes(d)).map(({ cell }) => cell), 'candidates', d)
  for (const d of '123456789') act(toFill.filter(({ right }) => right === d).map(({ cell }) => cell), 'value', d)
  app.deselect()
  puzzle.saveProgress(true)
  await new Promise((resolve) => setTimeout(resolve, 2500))
}, { small: board === '9x9' || board === 'fog9', conflicts: process.env.CONFLICTS === '1' })
await saveSettings(p)
await openPuzzle('open, with saved progress', 5000)
if (mode === 'open') {
  // The busy time of the page's main thread, from a trace, over a whole load to 4 s after Start Puzzle.
  for (let i = 0; i < REPEATS; i++) {
    const { busy, longest } = await loaded()
    say({ step: 'open, traced', busy, longest })
  }
  await finish()
}
if (await p.evaluate(() => Framework.app.puzzle.cells.filter((c) => c.pencilmarks?.length || c.candidates?.length).length) === 0) throw new Error('the saved progress is not on the board')

if (mode === 'pictures') {
  // The setting names the size of the digits, so that a halo can be seen to meet its neighbours.
  const name = `${process.env.PICTURES}/${board}-${set}-${(process.env.WHAT_IF || 'as-it-is')}`
  const { readyForPicture } = await import('../../../live/page.mjs')
  const { writeFileSync } = await import('node:fs')
  await readyForPicture(p)
  await p.screenshot({ path: `${name}-whole.png`, animations: 'disabled' })
  const svg = await p.evaluate(async () => PuzzleTools.puzzleToSvg({ width: 1400, height: 1400, background: '#fff', showselection: false }))
  const url = await p.evaluate(async (text) => {
    const image = new window.Image()
    image.src = 'data:image/svg+xml;base64,' + window.btoa(unescape(encodeURIComponent(text)))
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 1400, height: 1400 })
    canvas.getContext('2d').drawImage(image, 0, 0)
    return canvas.toDataURL()
  }, svg)
  writeFileSync(`${name}-svg.png`, Buffer.from(url.split(',')[1], 'base64'))
  if (board !== '9x9') {
    await p.mouse.move(400, 450)
    for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, -100); await rest(600) }
    await rest(2500)
    await readyForPicture(p)
    await p.screenshot({ path: `${name}-zoomed.png`, animations: 'disabled' })
  }
  await finish()
}
const held = await p.evaluate(() => {
  const count = (selector) => document.querySelectorAll(selector).length
  return {
    cells: Framework.app.puzzle.cells.length,
    marked: Framework.app.puzzle.cells.filter((c) => c.pencilmarks?.length || c.candidates?.length).length,
    digits: Framework.app.puzzle.cells.filter((c) => !c.given && c.value !== undefined).length,
    boardTexts: count('#svgrenderer text') - count('#ui-tweaks-halo-layer text'),
    conflicts: count('#svgrenderer .conflict') - count('#ui-tweaks-halo-layer .conflict'),
    conflictCopies: count('#ui-tweaks-halo-layer .conflict'),
    all: count('*'),
    layer: count('#ui-tweaks-halo-layer *'),
    layerByGroup: Object.fromEntries([...document.querySelectorAll('#ui-tweaks-halo-layer > g')].flatMap((at) => [...at.children].map((g) => [`${at.getAttribute('class')} ${g.getAttribute('class')}`, g.getElementsByTagName('*').length]))),
    tiles: count('#large-puzzle-tools-tiles *') - count('[data-halo-layer] *'),
    tileHalo: count('[data-halo-layer] *'),
    layerHtml: document.querySelector('#ui-tweaks-halo-layer')?.outerHTML.length ?? 0,
    shape: document.querySelector('#ui-tweaks-halo-layer text')?.outerHTML
  }
})
let layers = []
cdp.on('LayerTree.layerTreeDidChange', (change) => { layers = change.layers ?? layers })
await cdp.send('LayerTree.enable')
await rest(500)
await cdp.send('LayerTree.disable')
await cdp.send('HeapProfiler.collectGarbage')
const heap = await metrics()
say({ step: 'held', ...held, heapMB: round(heap.JSHeapUsedSize / 1e6), nodes: heap.Nodes, layers: layers.length })

// Cells in sight with no digit, far apart.
const points = () => p.evaluate(() => {
  const covered = (x, y) => !document.elementFromPoint(x, y)?.closest('#board, #svgrenderer') || document.elementFromPoint(x, y)?.closest('#large-puzzle-tools-minimap, .dialog, #controls')
  const found = Framework.app.puzzle.cells.filter((c) => c.elem && !c.given && c.value === undefined).map((c) => { const { x, y, width, height } = c.elem.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2, size: width } })
    .filter(({ x, y }) => x > 60 && x < 1140 && y > 60 && y < 840 && !covered(x, y))
  return Array.from({ length: 40 }, (_, i) => found[Math.floor((i * 0.618034 % 1) * found.length)])
})
const click = async ({ x, y }) => p.mouse.click(x, y)
const atRest = () => p.mouse.move(5, 5)
const key = (which) => p.keyboard.press(which)

async function edits (view, times = REPEATS) {
  const at = await points()
  const where = (what) => `${view}${what}`
  if (process.env.ONLY !== 'digit') {
    await tool('normal')
    await step(where('select'), (i) => click(at[i]), { times })
    await step(where('drag over 6 cells'), async (i) => {
      const { x, y, size } = at[i + 8]
      const by = x > 600 ? -size : size
      await p.mouse.move(x, y)
      await p.mouse.down()
      for (let k = 1; k < 6; k++) { await p.mouse.move(x + k * by, y); await frames() }
      await p.mouse.up()
    }, { times })
    await tool('centre')
    await step(where('center mark'), (i) => key(String(5 + i % 3)), { times, before: (i) => click(at[16 + i]) })
    await tool('corner')
    await step(where('corner mark'), (i) => key(String(5 + i % 3)), { times, before: (i) => click(at[22 + i]) })
  }
  await tool('normal')
  const digits = await p.evaluate((spots) => spots.map(({ x, y }) => {
    const cell = Framework.app.puzzle.cells.find((c) => { const r = c.elem?.getBoundingClientRect(); return r && x > r.x && x < r.right && y > r.y && y < r.bottom })
    const right = Framework.app.puzzle.currentPuzzle.solution?.[Framework.app.puzzle.cells.indexOf(cell)]
    return /[1-9]/.test(right) ? right : String(1 + (cell.row * 4 + cell.col) % 9)
  }), at)
  await step(where('digit'), (i) => key(digits[30 + i]), { times, before: (i) => click(at[30 + i]) })
  await step(where('undo of a digit'), () => key('Control+z'), { times: 3, before: async (i) => { if (i > 0) await key('Control+z') } })
  await step(where('redo of a digit'), () => key('Control+y'), { times: 2 })
  if (process.env.ONLY === 'digit') return
  await tool('colour')
  await step(where('color'), (i) => key(String(3 + i % 3)), { times, before: (i) => click(at[4 + i]) })
  await tool('normal')
}

const fog = board.startsWith('fog')
if (fog) {
  const lit = await p.evaluate(() => {
    const { puzzle } = Framework.app
    return puzzle.cells.map((c, i) => ({ row: c.row, col: c.col, right: puzzle.currentPuzzle.solution[i], open: !c.given && c.value === undefined && c.elem })).filter(({ open, right }) => open && /[1-9]/.test(right))
  })
  await step('digit that may lift fog', async (i) => { await key(lit[i * 7 % lit.length].right) }, { times: 6, before: (i) => p.evaluate(({ row, col }) => { const { app } = Framework; app.deselect(); app.select(app.grid.getCell(row, col)) }, lit[i * 7 % lit.length]) })
  await step('undo of it', () => key('Control+z'), { times: 3 })
} else {
  if (process.env.ONLY !== 'zoom') await edits('')
  if (process.env.ONLY === 'digit') {
    sayErrors()
    await finish()
  }
  await openPenTool(p)
  const spots = await points()
  await step('pen line', async (i) => {
    const { x, y, size } = spots[i + 12]
    const by = x > 600 ? -size : size
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 3 * by, y, { steps: 6 })
    await p.mouse.up()
  })
  await tool('normal')
  await atRest()
  await step('hover the rules and back', async () => { const box = await p.locator('.puzzle-rules').boundingBox(); await p.mouse.move((box?.x ?? 800) + 20, (box?.y ?? 100) + 5); await frames(); await atRest() }, { times: 4 })
  if (board !== '9x9') {
    await p.mouse.move(400, 450)
    await step('zoom in, a notch', () => p.mouse.wheel(0, -100), { times: 6, late: 1500 })
    await step('pan, 6 moves', async () => {
      await p.mouse.down({ button: 'right' })
      for (let k = 1; k <= 6; k++) { await p.mouse.move(400 + 8 * k, 450 + 6 * k); await frames() }
      await p.mouse.up({ button: 'right' })
      await p.mouse.move(400, 450)
    }, { late: 700 })
    if (process.env.ONLY !== 'zoom') await edits('zoomed: ', 3)
    await p.mouse.move(400, 450)
    await step('zoom out, a notch', () => p.mouse.wheel(0, 100), { times: 6, late: 1500 })
  }
  await atRest()
  if (process.env.ONLY === 'zoom') { await closeRouted(context); await browser.close(); process.exit(0) }
  await step('window resize', (i) => p.setViewportSize({ width: 1200 - (i % 2 ? 0 : 60), height: 900 }), { times: 4, late: 1200 })
  await step('body class that restyles nothing', (i) => p.evaluate(() => { document.body.classList.toggle('halo-audit') }), { times: 4 })
  await tool('colour')
  await step('color page turn', () => p.locator('button[data-control="selectpalette"]').click(), { times: 4 })
  await tool('normal')
  // UI Tweaks' dialog, opened and saved with one switch that has nothing to do with the halo.
  await step('settings dialogs opened', async () => {
    await p.click('#control-settings')
    await p.locator('.dialog .setting-group').first().waitFor()
    await rest(400)
    const entry = p.locator('.dialog button, .dialog [role=button]').filter({ hasText: /^\s*UI Tweaks\s*$/ }).first()
    if (!await entry.isVisible()) await p.locator('.dialog label', { hasText: "ChinStrap's Script Settings" }).first().click()
    await entry.click()
    await p.locator('.dialog input[data-option="hideSelect"]').waitFor()
    await rest(400)
  }, { times: 1 })
  await p.locator('.dialog input[data-option="hideSelect"]').check()
  await step('Save of another option', () => p.locator('.dialog button').filter({ hasText: /^\s*Save\s*$/ }).click(), { times: 1, late: 1000 })
  if (set === 'all') {
    await step('Dark Page on or off', (i) => p.evaluate((dark) => {
      // The style Dark Page's Save writes is a change of its own style element, so its dialog is not needed: the class and the text are switched together.
      const style = document.querySelector('style[id^="dark-page"]')
      window.__darkText ??= style?.textContent
      if (style) style.textContent = dark ? '' : window.__darkText
    }, i % 2 === 0), { times: 4, late: 700 })
  }
  let bytes = 0
  await step('picture of the board', async () => { const n = await p.evaluate(async () => (await PuzzleTools.puzzleToSvg({ width: 96, height: 96, background: '#fff', showselection: false })).length); bytes = n }, { times: 3 })
  say({ step: 'picture size', bytes })
  await step('Screenshot dialog', async () => {
    // With Adjustable Grid Labels on, SudokuPad gives up after 3 s (#2129).
    await p.evaluate(() => Framework.features.screenshot.handleOpenDialog())
      .then(() => p.waitForFunction(() => document.querySelector('#screenshot_preview')?.naturalWidth > 0, null, { timeout: 60000 }))
      .catch((error) => say({ step: 'Screenshot dialog', failed: String(error.message).slice(0, 60) }))
  }, { times: 1 })
  await key('Escape')
  await p.locator('.dialog').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {})
  if (set === 'all') {
    await step('Puzzle History\'s picture', async () => {
      await p.evaluate(() => {
        // A picture is drawn only of progress that has changed.
        const { app } = Framework
        app.deselect(); app.select(app.puzzle.cells.find((c) => c.elem && !c.given && c.value === undefined)); app.act({ type: 'colour', arg: '4' })
        Framework.app.puzzle.saveProgress(true)
        for (const hidden of [true, false]) { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new window.Event('visibilitychange')) }
      })
    }, { times: 1, late: 4000 })
  }
  await atRest()
  await step('idle, 10 s', () => rest(10000), { times: 1 })
}
sayErrors()
await finish()
