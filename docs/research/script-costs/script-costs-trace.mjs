// Scratch: profiles what each installed userscript costs on Sudokuvania 2 in a copy of a Windows Chrome profile (#1678).
// usage (Windows node): SP_TIMING_PROFILE=<copied profile> node script-costs-trace.mjs <outdir> <rounds> [smoke]; then node script-costs-attribute.mjs <outdir>/*.cpuprofile
import { spawn } from 'node:child_process'
import { appendFileSync, writeFileSync } from 'node:fs'

const [OUTDIR, ROUNDS_ARG, SMOKE] = process.argv.slice(2)
const OUT = OUTDIR + "\\trace.jsonl"
const ROUNDS = Number(ROUNDS_ARG ?? 5)
const PORT = 9341
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
// A copy of the Chrome profile to time, with the userscripts installed: never the profile in use.
const PROFILE = process.env.SP_TIMING_PROFILE
if (!PROFILE) throw new Error('set SP_TIMING_PROFILE to a copied Chrome profile')
const URL_ = 'https://sudokupad.app/sudokuvania/lineage-of-logic'
const ENTRIES = SMOKE ? 2 : 5
const log = (o) => { const line = JSON.stringify({ t: new Date().toISOString(), ...o }); appendFileSync(OUT, line + '\n'); console.log(line) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

const OFF = { UiTweaks_markHalo: 0, UiTweaks_haloStrength: 70, UiTweaks_digitSize: 100, UiTweaks_centerMarkSize: 100, UiTweaks_cornerMarkSize: 100 }
const CONFIGS = [
  { name: 'board text off', set: OFF },
  { name: 'chris saved', set: null },
  { name: 'halo 2 px 100%', set: { ...OFF, UiTweaks_markHalo: 2, UiTweaks_haloStrength: 100 } },
  { name: 'halo 10 px 100%', set: { ...OFF, UiTweaks_markHalo: 10, UiTweaks_haloStrength: 100 } },
  { name: 'all max', set: { UiTweaks_markHalo: 10, UiTweaks_haloStrength: 100, UiTweaks_digitSize: 120, UiTweaks_centerMarkSize: 130, UiTweaks_cornerMarkSize: 130 } }
]

async function launch (extraArgs) {
  const args = [`--user-data-dir=${PROFILE}`, `--remote-debugging-port=${PORT}`, '--no-first-run', '--no-default-browser-check', '--hide-crash-restore-bubble',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-position=-2560,0', '--headless=new', '--window-size=2048,1064', '--force-device-scale-factor=1.25', ...extraArgs, 'about:blank']
  const proc = spawn(CHROME, args, { detached: false, stdio: 'ignore' })
  for (let i = 0; i < 100; i++) { try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break } catch { await sleep(200) } }
  const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
  const page = list.find((t) => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r) => ws.addEventListener('open', r, { once: true }))
  let id = 0; const waiting = new Map()
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } })
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
  const bws = new WebSocket(v.webSocketDebuggerUrl)
  await new Promise((r) => bws.addEventListener('open', r, { once: true }))
  let bid = 0; const bwaiting = new Map()
  bws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && bwaiting.has(m.id)) { bwaiting.get(m.id)(m); bwaiting.delete(m.id) } })
  const bsend = (method, params = {}) => new Promise((r) => { const i = ++bid; bwaiting.set(i, r); bws.send(JSON.stringify({ id: i, method, params })) })
  return { proc, send, bsend, targetId: page.id, close: async () => { await bsend('Browser.close'); await sleep(2000); ws.close(); bws.close() }, version: v.Browser }
}

function pageApi (send) {
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400))
    return r.result ? r.result.result.value : undefined
  }
  const evSafe = async (e) => { try { return await ev(e) } catch { return undefined } }
  const key = async (k, code, vk) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text: k.length === 1 ? k : undefined })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk })
  }
  const shot = (clip) => send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } })
  // Load: navigate, then the ms from the document's start until the givens are drawn and two frames have run.
  const load = async (url) => {
    await evSafe('window.__oldDoc = 1')
    await send('Page.navigate', { url })
    for (let i = 0; i < 600; i++) {
      const r = await evSafe(`(() => !window.__oldDoc && window.Framework && Framework.app && Framework.app.puzzle && document.querySelectorAll('#svgrenderer #cell-givens text').length > 0)()`)
      if (r) break
      await sleep(50)
    }
    const ms = await ev(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(performance.now())))))`)
    // Start Puzzle (or Continue / Resume) with a real mouse click, as the harness's startPuzzle does, until no dialog shows.
    for (let i = 0; i < 100; i++) {
      const pt = await evSafe(`(() => { const b = [...document.querySelectorAll('button')].find((b) => /Start Puzzle|Continue|Resume/i.test(b.textContent) && b.offsetParent); if (!b) { const u = document.querySelector('#control-undo'); return u && u.offsetParent && ![...document.querySelectorAll('.dialog')].some((d) => d.offsetParent) ? 'ready' : 'wait' } const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
      if (pt === 'ready') break
      if (pt && pt.x) for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
      await sleep(150)
    }
    return ms
  }
  return { ev, evSafe, key, shot, load }
}

const info = (api) => api.ev(`(() => ({
  title: document.title, visibility: document.visibilityState, dpr: devicePixelRatio, w: innerWidth, h: innerHeight,
  texts: document.querySelectorAll('#svgrenderer text').length, givens: document.querySelectorAll('#svgrenderer #cell-givens text').length,
  pencil: document.querySelectorAll('#svgrenderer #cell-pencilmarks text').length, candidates: document.querySelectorAll('#svgrenderer #cell-candidates text').length,
  uiTweaks: !!document.getElementById('ui-tweaks-style'), haloCss: (document.getElementById('ui-tweaks-style')?.textContent || '').includes('filter'),
  settings: Object.fromEntries(['UiTweaks_markHalo','UiTweaks_haloStrength','UiTweaks_digitSize','UiTweaks_centerMarkSize','UiTweaks_cornerMarkSize'].map((k) => [k, Framework.getData(k)])),
  slowest: performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation')).sort((a, b) => b.duration - a.duration).slice(0, 4).map((e) => [e.name.slice(0, 90), Math.round(e.startTime), Math.round(e.duration)]),
  sp: Object.fromEntries(['largedigits','compactmarks','outlinesondigits','altmarks','largepuzzle','testlargepuzzle'].map((k) => [k, Framework.getSetting ? Framework.getSetting(k) : null]))
}))()`)

// The empty cell nearest the middle, a block of cells around it for painting, and the board's part of the viewport.
const geometry = (api) => api.ev(`(() => {
  const mid = [innerWidth / 2, innerHeight / 2]
  const cells = Framework.app.puzzle.cells.filter((c) => c.elem).map((c) => ({ c, b: c.elem.getBoundingClientRect() }))
    .filter(({ b }) => b.width > 0 && b.x >= 0 && b.y >= 0 && b.x + b.width <= innerWidth && b.y + b.height <= innerHeight)
  const empty = cells.filter(({ c }) => !c.given && c.value === undefined)
  empty.sort((a, b) => Math.hypot(a.b.x - mid[0], a.b.y - mid[1]) - Math.hypot(b.b.x - mid[0], b.b.y - mid[1]))
  const { c } = empty[0]
  const block = cells.filter(({ c: x }) => Math.abs(x.row - c.row) <= 4 && Math.abs(x.col - c.col) <= 4 && !(x.row === c.row && x.col === c.col)).map(({ c: x }) => [x.row, x.col])
  const board = document.querySelector('#svgrenderer').getBoundingClientRect()
  const [x, y] = [Math.max(0, board.x), Math.max(0, board.y)]
  return { row: c.row, col: c.col, block, clip: { x, y, width: Math.min(innerWidth, board.right) - x, height: Math.min(innerHeight, board.bottom) - y } }
})()`)

const select = (api, cells) => api.ev(`(() => { const a = Framework.app; a.deselect(); a.select(${JSON.stringify(cells)}.map(([r, c]) => a.grid.getCell(r, c))); return a.puzzle.selectedCells.length })()`)
const tool = (api, name) => api.ev(`(() => { Framework.app.changeTool('${name}'); return Framework.app.tool })()`)
const cellState = (api, r, c) => api.ev(`(() => { const x = Framework.app.grid.getCell(${r}, ${c}); return { value: x.value, colours: (x.colours || []).length } })()`)

// Marks once, so every load is a mid-solve board: center marks 1-4 in up to 300 empty cells and corner marks 5-6 in 150 more; SudokuPad keeps them as progress.
async function seedMarks (api) {
  const empty = await api.ev(`Framework.app.puzzle.cells.filter((c) => !c.given && c.value === undefined && (c.pencilmarks || []).length === 0 && (c.candidates || []).length === 0).map((c) => [c.row, c.col])`)
  const center = empty.filter((_, i) => i % 3 === 0).slice(0, 300)
  const corner = empty.filter((_, i) => i % 3 === 1).slice(0, 150)
  await select(api, center); await tool(api, 'centre')
  for (const d of ['1', '2', '3', '4']) await api.key(d, `Digit${d}`, 48 + Number(d))
  await select(api, corner); await tool(api, 'corner')
  for (const d of ['5', '6']) await api.key(d, `Digit${d}`, 48 + Number(d))
  await tool(api, 'normal'); await api.ev('Framework.app.deselect()')
  const marked = await api.ev(`Framework.app.puzzle.cells.filter((c) => (c.pencilmarks || []).length || (c.candidates || []).length).length`)
  if (marked < 100) throw new Error(`seeding marked only ${marked} cells`)
  return { center: center.length, corner: corner.length, marked }
}

async function measure (api, g, config, round) {
  await tool(api, 'normal')
  await select(api, [[g.row, g.col]])
  await api.shot(g.clip)
  const entry = []; const entryFrame = []
  for (let i = 0; i < ENTRIES; i++) {
    const s = Date.now()
    await api.ev('window.__t0 = performance.now()')
    await api.key('5', 'Digit5', 53)
    const f = await api.ev(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now() - window.__t0))))`)
    await api.shot(g.clip)
    entry.push(Date.now() - s); entryFrame.push(Math.round(f))
    const st = await cellState(api, g.row, g.col)
    if (String(st.value) !== '5') throw new Error(`entry missed: ${JSON.stringify(st)}`)
    await api.key('Backspace', 'Backspace', 8)
    await api.shot(g.clip)
    if ((await cellState(api, g.row, g.col)).value != null) throw new Error('entry not cleared')
  }
  // Paint a color over the 9 x 9 block (less the entry cell), then clear it.
  await select(api, g.block); await tool(api, 'colour')
  const paint = []
  for (let i = 0; i < Math.max(2, ENTRIES - 2); i++) {
    const s = Date.now()
    await api.key('3', 'Digit3', 51)
    await api.shot(g.clip)
    paint.push(Date.now() - s)
    const st = await cellState(api, g.block[0][0], g.block[0][1])
    if (st.colours < 1) throw new Error('paint missed')
    await api.key('Delete', 'Delete', 46)
    await api.shot(g.clip)
  }
  await tool(api, 'normal'); await api.ev('Framework.app.deselect()')
  return { entry: median(entry), entryFrame: median(entryFrame), paint: median(paint), entryAll: entry, paintAll: paint }
}


const frame = (api) => api.ev(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`)
const zoomLevel = (api) => api.ev('Framework.features.largepuzzle.zoomLevel')
const unzoom = (api) => api.ev('(() => { const f = Framework.features.largepuzzle; f.zoomLevel = 1; f.panPos = [0, 0]; f.rawUpdateTransform() })()')
const wheel = (api, send, x, y, dy) => send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy })
// Zoom: each wheel notch over the board's middle until a screenshot of the board returns, 4 in then 4 out; a burst of 6 notches sent at once until
// the board has settled; and a right-drag pan while zoomed in, each 40 px move until a screenshot returns.
async function zoomMeasure (api, send, g) {
  const x = g.clip.x + g.clip.width / 2; const y = g.clip.y + g.clip.height / 2
  await frame(api); await api.shot(g.clip)
  const notch = []
  for (const dy of [-100, -100, -100, -100, 100, 100, 100, 100]) {
    const z0 = await zoomLevel(api)
    const s = Date.now()
    await wheel(api, send, x, y, dy)
    await frame(api); await api.shot(g.clip)
    notch.push(Date.now() - s)
    const z1 = await zoomLevel(api)
    if (dy < 0 && !(z1 > z0)) throw new Error(`wheel did not zoom in: ${z0} -> ${z1}`)
  }
  await unzoom(api); await frame(api); await api.shot(g.clip)
  let s = Date.now()
  for (let i = 0; i < 6; i++) await wheel(api, send, x, y, -100)
  await frame(api); await api.shot(g.clip)
  const burst = Date.now() - s
  const zBurst = await zoomLevel(api)
  const pan = []
  let px = x; const py = y
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: px, y: py })
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: px, y: py, button: 'right', buttons: 2, clickCount: 1 })
  const p0 = await api.ev('JSON.stringify(Framework.features.largepuzzle.panPos)')
  for (let i = 0; i < 6; i++) {
    px += 40
    s = Date.now()
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: px, y: py, button: 'right', buttons: 2 })
    await frame(api); await api.shot(g.clip)
    pan.push(Date.now() - s)
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: px, y: py, button: 'right', buttons: 0, clickCount: 1 })
  const p1 = await api.ev('JSON.stringify(Framework.features.largepuzzle.panPos)')
  if (p0 === p1) throw new Error(`right-drag did not pan: ${p0}`)
  await unzoom(api); await frame(api)
  return { notch: median(notch), notchAll: notch, burst, zBurst, pan: median(pan), panAll: pan }
}
// Window resize: shrink and restore the window, a full relayout and redraw of the board (the closest stand-in for a zoom).
async function resize (api, b) {
  const { windowId, bounds } = (await b.bsend('Browser.getWindowForTarget', { targetId: b.targetId })).result || {}
  if (!windowId) return null
  const out = []
  for (let i = 0; i < 3; i++) {
    await b.bsend('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } })
    await b.bsend('Browser.setWindowBounds', { windowId, bounds: { left: 0, top: 0, width: 1700, height: 1100 } })
    await sleep(300)
    const s = Date.now()
    await b.bsend('Browser.setWindowBounds', { windowId, bounds: { width: 1500, height: 1000 } })
    await api.ev(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`)
    await api.shot({ x: 0, y: 0, width: 1400, height: 900 })
    out.push(Date.now() - s)
  }
  await b.bsend('Browser.setWindowBounds', { windowId, bounds: { windowState: 'maximized' } })
  await sleep(500)
  return median(out)
}

import { mkdirSync } from 'node:fs'

// Chris's saved UI Tweaks values (read from the stream profile on 2026-12-14), set explicitly so an earlier run cannot change them.
const SAVED = { UiTweaks_markHalo: 8, UiTweaks_haloStrength: null, UiTweaks_digitSize: 120, UiTweaks_centerMarkSize: 120, UiTweaks_cornerMarkSize: 110 }

// Self time per script URL and the top functions, from a V8 sampling profile.
function summarize (profile) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]))
  const self = new Map()
  const dt = profile.timeDeltas
  for (let i = 0; i < profile.samples.length; i++) {
    const n = byId.get(profile.samples[i]); const d = (dt[i + 1] ?? 0) / 1000
    self.set(n.id, (self.get(n.id) || 0) + d)
  }
  const byUrl = {}; const fns = []
  for (const [id, ms] of self) {
    const cf = byId.get(id).callFrame
    const url = cf.url ? cf.url.replace(/\?.*$/, (q) => q.includes('name=') ? '?' + q.match(/name=[^&]*/)[0] : '') : `(${cf.functionName || 'native'})`
    byUrl[url] = (byUrl[url] || 0) + ms
    if (cf.url) fns.push({ url, fn: cf.functionName || '(anon)', line: cf.lineNumber + 1, ms })
  }
  const merged = {}
  for (const f of fns) { const k = `${f.url}|${f.fn}|${f.line}`; merged[k] = (merged[k] || 0) + f.ms }
  const top = Object.entries(merged).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, ms]) => [k, Math.round(ms * 10) / 10])
  const urls = Object.entries(byUrl).sort((a, b) => b[1] - a[1]).map(([u, ms]) => [u, Math.round(ms * 10) / 10])
  return { total: Math.round((profile.endTime - profile.startTime) / 1000), urls, top }
}

async function profiled (b, name, round, fn) {
  await b.send('Profiler.setSamplingInterval', { interval: 200 })
  await b.send('Profiler.start')
  const extra = await fn()
  const { result } = await b.send('Profiler.stop')
  writeFileSync(`${OUTDIR}\\${name}-${round}.cpuprofile`, JSON.stringify(result.profile))
  log({ step: name, round, extra, ...summarize(result.profile) })
}

async function main () {
  mkdirSync(OUTDIR, { recursive: true })
  writeFileSync(OUT, '')
  const b = await launch([])
  const api = pageApi(b.send)
  await b.send('Page.enable'); await b.send('Runtime.enable'); await b.send('Profiler.enable'); await b.send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await api.load(URL_)
  await api.ev(`(() => { for (const [k, v] of Object.entries(${JSON.stringify(SAVED)})) Framework.setData(k, v); Framework.setData('UiTweaks_wheelMode', false) })()`)
  await api.load(URL_)
  log({ firstLoad: await info(api) })
  for (let round = 0; round < ROUNDS; round++) {
    await profiled(b, 'load', round, async () => { const ms = await api.load(URL_); await api.ev("Framework.setSetting('largepuzzle', true)"); await sleep(3000); return { loadMs: ms } })
    for (let w = 0; w < 100 && !(await api.evSafe('Framework.features.largepuzzle && Framework.features.largepuzzle.zoomLevel !== undefined')); w++) await sleep(100)
    const g = await geometry(api)
    await profiled(b, 'idle', round, async () => { await sleep(10000); return null })
    await profiled(b, 'entry', round, () => measure(api, g, null, round))
    await profiled(b, 'zoompan', round, () => zoomMeasure(api, b.send, g))
  }
  await b.close()
  log({ done: true })
}
await main()
