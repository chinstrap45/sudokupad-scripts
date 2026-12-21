// #1825, README.md § Windows Firefox. Headless Windows Firefox over WebDriver BiDi: UI Tweaks' Firefox center-mark rules on SudokuPad, the widest mark against its cell.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const log = (m) => process.stderr.write(`${new Date().toISOString().slice(11,19)} ${m}\n`)
const here = dirname(fileURLToPath(import.meta.url))
// Run from WSL with Windows' own Node: node.exe "$(wslpath -w <this file>)" "$(wslpath -w <scratch>/rules.json)" > rows.jsonl
const rules = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const url = readFileSync(join(here, '../../../live/puzzle-url.txt'), 'utf8').trim() + '?setting-hidesvenpeek=1'
const WINDOWS = [[800, 600], [1024, 768], [1200, 900], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440]]
const DPRS = [1, 1.25, 1.5, 1.75, 2]
const PORT = 9223
const profile = mkdtempSync(join(tmpdir(), 'ff1825-'))
const ff = spawn('C:\\Program Files\\Mozilla Firefox\\firefox.exe', ['--headless', '--no-remote', '--profile', profile, `--remote-debugging-port=${PORT}`], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let ws
for (let i = 0; i < 60 && !ws; i++) {
  await sleep(500)
  try {
    const s = new WebSocket(`ws://127.0.0.1:${PORT}/session`)
    await new Promise((res, rej) => { s.onopen = res; s.onerror = rej })
    ws = s
  } catch {}
}
log('socket ' + !!ws)
if (!ws) throw new Error('no BiDi socket')
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } }
const send = (method, params) => new Promise((res, rej) => { const i = ++id; setTimeout(() => { if (pending.has(i)) { pending.delete(i); rej(new Error(`${method}: no answer in time`)) } }, method === 'browsingContext.setViewport' ? 15000 : 90000); pending.set(i, (m) => m.type === 'error' ? rej(new Error(`${method}: ${m.error} ${m.message}`)) : res(m.result)); log(method); ws.send(JSON.stringify({ id: i, method, params })) })
try {
  await send('session.new', { capabilities: {} })
  const { context } = await send('browsingContext.create', { type: 'tab' })
  const evalJs = async (expression) => {
    const r = await send('script.evaluate', { expression, target: { context }, awaitPromise: true, resultOwnership: 'none' })
    if (r.type === 'exception') throw new Error(r.exceptionDetails.text)
    return r.result.value
  }
  await send('browsingContext.setViewport', { context, viewport: { width: 1200, height: 900 }, devicePixelRatio: 1 })
  await send('browsingContext.navigate', { context, url, wait: 'complete' })
  const version = await evalJs('navigator.userAgent')
  await evalJs(`(async () => { for (let i = 0; i < 200; i++) { if (globalThis.Framework?.app?.grid?.getCell(0,0)) break; await new Promise(r => setTimeout(r, 100)) } })()`)
  await evalJs(`(async () => { for (let i = 0; i < 100; i++) { const b = [...document.querySelectorAll('button')].find(b => /Start Puzzle|Continue|Resume/i.test(b.textContent)); if (b) { b.click(); break } await new Promise(r => setTimeout(r, 100)) } await new Promise(r => setTimeout(r, 500)) })()`)
  // Marks of 6 to 9 digits in four empty cells, and of 10 as a copy of the 9-digit mark (the sweep's own method, #1826).
  const info = await evalJs(`(() => {
    const a = Framework.app, empty = []
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (!a.grid.getCell(r, c).given) empty.push(a.grid.getCell(r, c))
    for (let count = 6; count <= 9; count++) { a.deselect(); a.select(empty[count - 6]); for (const arg of '123456789'.slice(0, count)) a.act({ type: 'candidates', arg }) }
    a.deselect()
    const nine = document.querySelector('#cell-candidates text[data-count="9"]')
    const ten = nine.cloneNode(true); ten.setAttribute('data-count', '10'); ten.textContent = '0123456789'; nine.parentNode.appendChild(ten)
    const t = document.querySelector('#cell-candidates text')
    return JSON.stringify({ sp: document.title, font: getComputedStyle(t).fontFamily, firefoxTest: CSS.supports('-moz-appearance', 'none'), marks: document.querySelectorAll('#cell-candidates text').length })
  })()`)
  const measure = `((rules) => {
    const style = document.head.appendChild(document.createElement('style'))
    const cell = Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect().width
    const out = []
    for (const large of [false, true]) {
      Framework.setSetting('largedigits', large)
      for (const [step, css] of rules) {
        style.textContent = css
        for (const t of document.querySelectorAll('#cell-candidates text')) {
          const ink = t.getBoundingClientRect().width
          const width = t.getComputedTextLength() * t.getScreenCTM().a
          out.push({ step, large, count: Number(t.getAttribute('data-count')), width, ink, cell })
        }
      }
    }
    Framework.setSetting('largedigits', false)
    style.remove()
    return JSON.stringify(out)
  })(${JSON.stringify(rules)})`
  const rows = []
  for (const dpr of DPRS) for (const [w, h] of WINDOWS) {
    try {
      await send('browsingContext.setViewport', { context, viewport: { width: w, height: h }, devicePixelRatio: dpr })
      await sleep(300)
      log(`measure ${dpr} ${w}x${h}`)
      const got = JSON.parse(await evalJs(measure)).map((r) => ({ dpr, window: `${w}x${h}`, ...r }))
      rows.push(...got)
      process.stdout.write(got.map((r) => JSON.stringify(r)).join('\n') + '\n')
    } catch (e) { log(`skipped ${dpr} ${w}x${h}: ${e.message}`) }
  }
  log(`version ${version} info ${info}`)
} finally {
  try { await send('session.end', {}) } catch {}
  ff.kill()
  await sleep(1000)
  try { rmSync(profile, { recursive: true, force: true }) } catch {}
}
process.exit(0)
