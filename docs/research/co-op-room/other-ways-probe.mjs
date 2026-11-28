// Probe for docs/research/co-op-room/other-ways-to-a-room.md (#1175). Three questions the source reading left open, each
// answered on SudokuPad served from the recording (live/cache.mjs), with nothing sent off the machine:
//   A. From a parent page on another origin, does Project 9x9's `setdigit` follow the frame's current tool (digit, corner,
//      centre, colour, pen), and what does `listen` on the puzzle's `act` relay?
//   B. Does a user plugin added once (one pasted line, `Framework.features.userplugins.addPlugin`) run again on every later
//      page load, on another puzzle path, and can it watch every action?
//   C. Does SudokuPad boot on a page of another origin that loads its scripts from sudokupad.app by script tag, and which
//      paths does it then ask the other origin for?
// Run: node docs/research/co-op-room/other-ways-probe.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { harPath, START } from '../../../live/cache.mjs'
import { newPage, PUZZLE_URL, startPuzzle } from '../../../live/page.mjs'

const OTHER = 'http://coop.test'
const puzzlePath = new URL(PUZZLE_URL).pathname
const recordedHtml = () => JSON.parse(readFileSync(harPath(process.env, homedir()), 'utf8'))
  .log.entries.find((e) => e.request.url === PUZZLE_URL).response.content.text

// Serves `pages` (path -> html) on the other origin, answers 404 to any other path there and records it.
const serveOther = async (p, pages, asked) => p.route((u) => u.origin === OTHER, (route) => {
  const path = new URL(route.request().url()).pathname
  if (pages[path] !== undefined) return route.fulfill({ status: 200, contentType: 'text/html', body: pages[path] })
  asked.push(path)
  return route.fulfill({ status: 404, body: '' })
})

const browser = await chromium.launch()
try {
  // A. Project 9x9 from a parent on another origin.
  {
    const { p, errors } = await newPage(await browser.newContext({ viewport: { width: 1200, height: 900 } }))
    const asked = []
    await serveOther(p, {
      '/frame.html': `<!DOCTYPE html><html><body><iframe id="f" src="${PUZZLE_URL}" style="width:1100px;height:850px"></iframe>
        <script>window.got = []; addEventListener('message', (e) => window.got.push({ origin: e.origin, data: e.data }))</script></body></html>`
    }, asked)
    await p.goto(`${OTHER}/frame.html`, { waitUntil: 'load' })
    const frame = p.frames().find((f) => f.url().startsWith('https://sudokupad.app/'))
    await frame.waitForFunction(() => typeof Framework !== 'undefined' && Framework.app?.puzzle?.cells?.length, null, { timeout: 30000 })
    const start = frame.getByRole('button', { name: START }).first()
    await start.waitFor({ state: 'visible' }); await start.click(); await start.waitFor({ state: 'hidden' })
    const send = (msg) => p.evaluate((m) => document.getElementById('f').contentWindow.postMessage(m, '*'), msg)
    await send({ action: 'listen', target: 'puzzle', name: 'act' })
    const empty = await frame.evaluate(() => {
      const { puzzle } = Framework.app
      const cell = puzzle.cells.find((c) => !c.given && c.serialize().replace(/\//g, '') === '')
      return { row: cell.row, col: cell.col }
    })
    const results = []
    for (const tool of ['normal', 'corner', 'centre', 'colour', 'pen']) {
      // Stands in for the person in the frame switching tools: no message changes the tool.
      await frame.evaluate((t) => { if (t === 'pen') Framework.setSetting('toolpen', true); Framework.app.changeTool(t) }, tool)
      const toolNow = await frame.evaluate(() => Framework.app.tool)
      await p.evaluate(() => { window.got.length = 0 })
      await send({ action: 'setdigit', rcv: `r${empty.row}c${empty.col}:3` })
      await p.waitForTimeout(300)
      const cell = await frame.evaluate(({ row, col }) => Framework.app.grid.getCell(row, col).serialize(), empty)
      const acts = await p.evaluate(() => window.got.filter((m) => m.data?.type === 'event' && m.data.name === 'act').map((m) => m.data.args))
      const result = await p.evaluate(() => window.got.find((m) => m.data?.type === 'result')?.data?.data?.action ?? null)
      results.push({ tool, toolNow, cell, acts, result })
      // Clear what was entered so the next tool starts from an empty cell.
      await frame.evaluate(({ row, col }) => {
        const app = Framework.app
        app.changeTool('normal'); app.deselect(); app.select(app.grid.getCell(row, col))
        for (let i = 0; i < 4; i++) app.act({ type: 'clear', arg: 'normal' })
        app.deselect()
      }, empty)
    }
    console.log('A empty cell (0-based):', JSON.stringify(empty))
    for (const r of results) console.log('A setdigit with tool', r.tool, '(frame tool now', r.toolNow + ')', '-> cell', JSON.stringify(r.cell), 'acts relayed', JSON.stringify(r.acts), 'result', r.result)
    // A pen line drawn in the frame: is it relayed?
    await p.evaluate(() => { window.got.length = 0 })
    await frame.evaluate(() => { Framework.app.changeTool('pen') })
    const penActs = await frame.evaluate(() => {
      const seen = []
      const h = (act) => seen.push(act)
      Framework.app.puzzle.on('act', h)
      return new Promise((resolve) => setTimeout(() => { Framework.app.puzzle.off('act', h); resolve(seen) }, 50))
    })
    console.log('A pen acts seen in frame without input (expect none):', JSON.stringify(penActs))
    console.log('A 404s on the parent origin:', JSON.stringify(asked), 'errors:', JSON.stringify(errors).slice(0, 400))
  }

  // B. A user plugin added by one pasted line.
  {
    const { p, errors } = await newPage(await browser.newContext({ viewport: { width: 1200, height: 900 } }))
    await p.goto(PUZZLE_URL, { waitUntil: 'load' })
    await startPuzzle(p)
    const src = `{
      handleInit: function() {
        window.__probeRuns = (window.__probeRuns || 0) + 1;
        window.__probeCellsAtInit = Framework.app && Framework.app.puzzle && Framework.app.puzzle.cells ? Framework.app.puzzle.cells.length : -1;
        window.__probeActs = [];
        Framework.app.puzzle.on('act', function(act) { window.__probeActs.push(act); });
      }
    }`
    await p.evaluate((s) => Framework.features.userplugins.addPlugin('coopprobe', s), src)
    console.log('B stored under svencodes_userplugins:', await p.evaluate(() => (localStorage.getItem('svencodes_userplugins') || '').slice(0, 80)))
    for (const url of [PUZZLE_URL, PUZZLE_URL.replace('sudokupad.app/', 'sudokupad.app/sudoku/')]) {
      await p.goto(url, { waitUntil: 'load' })
      await startPuzzle(p)
      await p.evaluate(() => { const a = Framework.app; a.act({ type: 'select', arg: [a.grid.getCell(0, 0)] }); a.act({ type: 'colour', arg: '4' }); a.act({ type: 'deselect' }) })
      console.log('B after load of', url.slice(0, 40), 'runs:', await p.evaluate(() => window.__probeRuns), 'cells at init:', await p.evaluate(() => window.__probeCellsAtInit), 'acts seen:', JSON.stringify(await p.evaluate(() => window.__probeActs)))
    }
    console.log('B Settings dialog text mentions plugin:', await p.evaluate(() => /plugin/i.test(document.body.innerText)))
    // With a Project 9x9 layout the data prefix changes, so the plugin should not load.
    await p.goto(`${PUZZLE_URL}?layout=project9x9-8`, { waitUntil: 'load' })
    await p.waitForFunction(() => typeof Framework !== 'undefined' && Framework.app?.puzzle?.cells?.length, null, { timeout: 30000 })
    await p.waitForTimeout(1000)
    console.log('B with ?layout=project9x9-8 runs:', await p.evaluate(() => window.__probeRuns ?? 0), 'prefix:', await p.evaluate(() => Framework.LocalDataPrefix))
    console.log('B errors:', JSON.stringify(errors).slice(0, 400))
  }

  // C. SudokuPad's own scripts loaded by script tag on a page of another origin.
  {
    const { p, errors } = await newPage(await browser.newContext({ viewport: { width: 1200, height: 900 } }))
    const pageErrors = []
    p.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)))
    const html = recordedHtml().replace(/(src|href)="\//g, '$1="https://sudokupad.app/')
    const asked = []
    await serveOther(p, { [puzzlePath]: html }, asked)
    await p.goto(`${OTHER}${puzzlePath}`, { waitUntil: 'load' })
    let booted = true
    try {
      await p.waitForFunction(() => typeof Framework !== 'undefined' && Framework.app?.puzzle?.cells?.length, null, { timeout: 30000 })
    } catch { booted = false }
    console.log('C booted (puzzle cells present):', booted)
    if (booted) {
      const start = p.getByRole('button', { name: START }).first()
      let started = true
      try { await start.waitFor({ state: 'visible', timeout: 15000 }); await start.click(); await start.waitFor({ state: 'hidden', timeout: 15000 }) } catch { started = false }
      console.log('C Start Puzzle clicked and gone:', started)
      const after = await p.evaluate(() => { const a = Framework.app; const c = a.puzzle.cells.find((x) => !x.given && x.serialize().replace(/\//g, '') === ''); a.act({ type: 'select', arg: [c] }); a.act({ type: 'candidates', arg: '2' }); a.act({ type: 'deselect' }); return { cell: c.serialize(), keys: Object.keys(localStorage).filter((k) => k.startsWith('svencodes') || k.startsWith('progress')) } })
      console.log('C after a centre mark:', JSON.stringify(after))
    }
    console.log('C paths asked of the other origin (404):', JSON.stringify(asked))
    console.log('C page errors:', JSON.stringify(pageErrors), 'console errors:', JSON.stringify(errors).slice(0, 600))
  }
} finally {
  await browser.close()
}
