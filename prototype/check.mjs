// PROTOTYPE, throwaway (issue #2283). node prototype/check.mjs <picture folder>: the prototype against SudokuPad alone and against the present script, on made-up puzzles.
/* global Framework, Replay */
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { GM_PREFIX, MEGAPACK, openWith } from '../live/session.mjs'
import { colorCell, enter, markMode, redoAll, restart, screenshotOf, undoAll } from '../live/board.mjs'
import { CLASSIC_GIVENS, loadInPlace, openPuzzleStarted, puzzleData } from '../live/puzzles.mjs'
import { pictureOf } from '../live/page.mjs'
import { turnOnLargePuzzle, wheel } from '../live/large-puzzle.mjs'
import { closeRouted } from '../live/cache.mjs'
import { decode, pixelsDiffering } from '../live/pixels.mjs'

const out = process.argv[2]
const NEW = { code: readFileSync(new URL('auto-color-layer.user.js', import.meta.url), 'utf8') }
const OLD = 'auto-color-cells.user.js'
const BUTTON = '#control-autocolorlayer'
const g = (key, digits) => ({ key, digits: [...digits] })
const PROFILES = { profiles: [{ name: 'Odd/Even', groups: [g('6', '13579'), g('9', '02468')] }, { name: 'Low/High', groups: [g('4', '01234'), g('7', '56789')] }], active: 0 }
const SAVED = { ColorByDigit_profiles: PROFILES, ColorByDigit_addedPreloads: true, ColorByDigit_addedEachDigit: true, ColorByDigit_ticks: { on: true } }

const browser = await chromium.launch()
// node prototype/check.mjs <folder> map: the restart and the minimap only.
const all = process.argv[3] === undefined
const say = (name, value) => console.log(`${name}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
const quiet = (p) => p.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))))

async function open (scripts, data, viewport = { width: 1200, height: 900 }, /** @type {string[]} */ switches = []) {
  const opened = await openWith(browser, scripts, {
    mode: 'document-idle',
    contextOptions: { viewport },
    seed: async (p) => {
      await p.addInitScript(([k, v]) => { window.localStorage.setItem(k, v); window.localStorage.setItem(k.replace('switches', 'chosen'), 'true') }, [GM_PREFIX + 'megapack-switches', JSON.stringify(Object.fromEntries(switches.map((id) => [id, true])))])
      await p.addInitScript((entries) => { for (const [k, v] of entries) if (window.localStorage.getItem('svencodes_' + k) === null) window.localStorage.setItem('svencodes_' + k, JSON.stringify(v)) }, Object.entries(SAVED))
    }
  })
  await openPuzzleStarted(opened.p, data)
  await quiet(opened.p)
  return { ...opened, close: () => closeRouted(opened.context) }
}
const layer = (p) => p.evaluate(() => [...document.querySelectorAll('#auto-color-layer path')].map((e) => { const b = e.getBBox(); return `${Math.floor(b.y / 64) + 1},${Math.floor(b.x / 64) + 1}:${e.getAttribute('class').slice(17)}` }).sort())
const shot = async (p) => decode(await p.locator('#svgrenderer').screenshot({ animations: 'disabled', caret: 'hide' }))
// The board, the stacks and the saved progress; the times in the replay are left out, since no two runs have the same.
const record = async (p) => {
  await quiet(p)
  return p.evaluate(() => {
    const { puzzle } = Framework.app
    puzzle.saveProgress(true)
    const untimed = (/** @type {string[]} */ list) => list.map((e) => String(e).split('/')[0])
    const progress = JSON.parse(window.localStorage.getItem(`progress_${puzzle.puzzleId}`) ?? 'null')
    return {
      colours: puzzle.cells.map((c) => c.colours.join('')).join('|'),
      drawn: document.querySelector('#cell-colors').innerHTML,
      cells: JSON.stringify(puzzle.cells.map((c) => [c.value ?? null, c.candidates, c.pencilmarks])),
      undo: untimed(puzzle.undoStack).join(' '),
      undoLength: puzzle.undoStack.length,
      redo: untimed(puzzle.redoStack).join(' '),
      replay: untimed(puzzle.replayStack).join(' '),
      saved: progress && JSON.stringify({ ...progress, replay: untimed(Replay.decode(progress.replay).actions) }, (k, v) => /time|date/i.test(k) ? undefined : v)
    }
  })
}

const board = (id, extra = {}) => puzzleData({ id, givens: CLASSIC_GIVENS, metadata: { title: id }, ...extra })
// The player's cells: r1c3 and r1c4 in Odd's color (one gets an odd digit, one an even one), a given 5 in another color, an empty cell in Even's color.
async function play (p, button, picture) {
  const states = []
  const step = async (name) => states.push([name, await record(p)])
  await step('opened')
  await colorCell(p, [0, 2], '6'); await colorCell(p, [0, 3], '6'); await colorCell(p, [0, 0], '4'); await colorCell(p, [4, 4], '9')
  await step('shaded')
  await enter(p, 0, 2, '1'); await enter(p, 0, 3, '8'); await enter(p, 1, 1, '2'); await enter(p, 1, 2, '4'); await enter(p, 8, 0, '3')
  await markMode(p, '#control-centre', async () => { await enter(p, 2, 3, '3'); await enter(p, 2, 3, '5'); await enter(p, 2, 4, '2'); await enter(p, 2, 4, '3') })
  await step('entered')
  if (picture) await pictureOf(p, { path: `${out}/auto-color-layer-on.png` })
  else await p.evaluate(() => Framework.app.deselect())
  await step('deselected')
  if (button) await p.click(button)
  await step('off')
  if (picture) await pictureOf(p, { path: `${out}/auto-color-layer-off.png` })
  await undoAll(p)
  await step('undone')
  await redoAll(p)
  await step('redone')
  if (button) { await p.click(button); await step('on again') } else states.push(['on again', await record(p)])
  return states
}

if (all) {
  const alone = await open([], board('proto-main'))
  const base = await play(alone.p, null)
  await alone.close()
  const mine = await open([NEW], board('proto-main'))
  const layerAtOpen = (await layer(mine.p)).length
  const got = await play(mine.p, BUTTON, true)
  say('cells in the layer on opening (30 givens)', layerAtOpen)
  base.forEach(([name, want], i) => {
    const differs = Object.keys(want).filter((key) => want[key] !== got[i][1][key])
    say(`  ${name} (undo stack ${want.undoLength} and ${got[i][1].undoLength}, saved ${want.saved?.length} and ${got[i][1].saved?.length} characters)`, differs.length ? `DIFFERS in ${differs}: ${differs.map((key) => `\n    ${want[key]}\n    ${got[i][1][key]}`)}` : 'identical')
  })
  say('page errors', mine.errors)
  say('layer after all', (await layer(mine.p)).join(' '))
  const { p } = mine
  const old = await p.evaluate(() => Framework.app.puzzle.undoStack.length)
  await p.click(`${BUTTON} [data-role="menu"]`)
  await p.locator('#auto-color-layer-menu [data-index="1"]').click()
  await quiet(p)
  say('profile switched: undo stack before and after', [old, await p.evaluate(() => Framework.app.puzzle.undoStack.length)])
  say('  layer keys', [...new Set((await layer(p)).map((e) => e.split(':')[1]))])
  await p.reload({ waitUntil: 'load' })
  await p.locator('button', { hasText: /Start Puzzle|Continue|Resume/i }).first().click()
  await quiet(p)
  say('reloaded: layer cells and keys', [(await layer(p)).length, ...new Set((await layer(p)).map((e) => e.split(':')[1]))])
  say('  player colors kept', await p.evaluate(() => Framework.app.puzzle.cells.filter((c) => c.colours.length).map((c) => `r${c.row + 1}c${c.col + 1}:${c.colours}`)))
  await restart(p); await quiet(p)
  say('restarted: layer cells, undo stack', [(await layer(p)).length, await p.evaluate(() => Framework.app.puzzle.undoStack.length)])
  await p.click('#control-undo'); await p.waitForTimeout(500)
  say('  Undo past the restart: layer cells, player colors', [(await layer(p)).length, await p.evaluate(() => Framework.app.puzzle.cells.filter((c) => c.colours.length).length)])
  await p.click(BUTTON); await loadInPlace(p, 'proto-second'); await p.waitForTimeout(500)
  say('off, then a puzzle opened in place: layer cells', (await layer(p)).length)
  await p.click(BUTTON); await loadInPlace(p, 'proto-third', { source: decodeURIComponent(new URL(p.url()).pathname.slice(1)) }).catch((e) => say('  in place again failed', e.message)); await p.waitForTimeout(500)
  say('on, then another in place: layer cells', (await layer(p)).length)
  say('page errors', mine.errors)
  await mine.close()
}

for (const [name, scripts] of /** @type {[string, any[]][]} */ ([['SudokuPad alone', []], ['the prototype', [NEW]]])) { // Restart and the Undo after it.
  const { p, close } = await open(scripts, board('proto-restart'))
  await colorCell(p, [0, 2], '6'); await enter(p, 0, 2, '1'); await enter(p, 0, 3, '8')
  const read = () => p.evaluate(() => { const { puzzle } = Framework.app; return ['colours', 'value'].map((k) => puzzle.cells.filter((c) => !c.given && c[k]?.length).length).concat(puzzle.undoStack.length, document.querySelectorAll('#auto-color-layer path').length) })
  const seen = [await read()]
  await restart(p); await quiet(p); seen.push(await read())
  await p.click('#control-undo'); await p.waitForTimeout(500); seen.push(await read())
  await p.click('#control-undo'); await p.waitForTimeout(500); seen.push(await read())
  say(`${name}: player-colored cells, digits, undo stack, layer cells: before a Restart, after it, after one Undo, after two`, seen)
  await close()
}

if (all) { // The look: the same unshaded board with the present script on.
  const pictures = []
  for (const script of [OLD, NEW]) {
    const { p, close } = await open([script], board('proto-look'))
    await enter(p, 0, 2, '4'); await enter(p, 0, 3, '6')
    await p.evaluate(() => Framework.app.deselect()); await quiet(p)
    pictures.push(await shot(p))
    if (script === OLD) {
      // What the old script leaves in the saved progress, opened by the prototype.
      const saved = await p.evaluate(() => { Framework.app.puzzle.saveProgress(true); const key = `progress_${Framework.app.puzzle.puzzleId}`; return [key, window.localStorage.getItem(key)] })
      const next = await openWith(browser, [NEW], { mode: 'document-idle', seed: (q) => q.addInitScript(([entries, [key, value]]) => { for (const [k, v] of entries) window.localStorage.setItem('svencodes_' + k, JSON.stringify(v)); if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value) }, [Object.entries(SAVED), saved]) })
      await openPuzzleStarted(next.p, board('proto-look')); await quiet(next.p)
      const read = () => next.p.evaluate(() => [Framework.app.puzzle.cells.filter((c) => c.colours.length).length, document.querySelectorAll('#auto-color-layer path').length, Framework.app.puzzle.undoStack.length])
      say('old saved colors opened: colored cells, layer cells, undo stack', await read())
      await next.p.click(BUTTON); await quiet(next.p)
      say('  coloring off', await read())
      await next.p.click(BUTTON); await enter(next.p, 0, 2, '1'); await quiet(next.p)
      say('  r1c3 changed from 4 to 1: its own colors', await next.p.evaluate(() => Framework.app.grid.getCell(0, 2).colours))
      await undoAll(next.p); await quiet(next.p)
      say('  undone to the start', await read())
      await closeRouted(next.context)
    }
    await close()
  }
  const [a, b] = pictures
  const at = []
  for (let i = 0; i < a.data.length; i += 4) if ([0, 1, 2].some((c) => a.data[i + c] !== b.data[i + c])) at.push([i / 4 % a.width, Math.floor(i / 4 / a.width), Math.max(...[0, 1, 2].map((c) => Math.abs(a.data[i + c] - b.data[i + c])))])
  say('  where (x range, y range, most any channel differs)', at.length ? [0, 1].map((k) => [Math.min(...at.map((q) => q[k])), Math.max(...at.map((q) => q[k]))]).concat([[Math.max(...at.map((q) => q[2]))]]) : 'nowhere')
  say('pixels that differ from the present script\'s look', [pixelsDiffering(pictures[0], pictures[1]), pixelsDiffering(pictures[0], pictures[1], 3)])
}

const REST = ['dark-page', 'large-puzzle-tools', 'ui-tweaks', 'pen-tool-extras', 'text-anywhere', 'adjustable-grid-labels', 'puzzle-history', 'auto-rules-resizer']
for (const [name, switches] of /** @type {[string, string[]][]} */ ([['with the old part on', ['color-by-digit', ...REST]], ['with it switched off', REST]])) { // Beside the Megapack.
  const { p, errors, close } = await open([MEGAPACK, NEW], board('proto-both'), undefined, switches)
  await p.locator('#control-textanywhere').waitFor(); await quiet(p); await p.hover(BUTTON)
  say(`beside the Megapack, ${name}: tooltip`, await p.getAttribute(BUTTON, 'title'))
  await enter(p, 0, 2, '1'); await quiet(p)
  say('  layer cells, cells with a color of their own', [(await layer(p)).length, await p.evaluate(() => Framework.app.puzzle.cells.filter((c) => c.colours.length).length)])
  await pictureOf(p, { path: `${out}/auto-color-layer-megapack-${switches.length === REST.length ? 'off' : 'on'}.png` })
  say('  page errors', errors)
  await close()
}

if (all) { // Screenshot, Hide Colours, stale tooltip.
  const { p, close } = await open([NEW], board('proto-shot'))
  await p.hover(BUTTON)
  say('tooltip alone', await p.getAttribute(BUTTON, 'title'))
  await colorCell(p, [0, 0], '4'); await quiet(p)
  const url = await screenshotOf(p)
  writeFileSync(`${out}/auto-color-layer-screenshot.png`, Buffer.from(url.split(',')[1], 'base64'))
  await p.evaluate(() => Framework.closeDialog()); await quiet(p)
  const before = await shot(p)
  await p.evaluate(() => Framework.setSetting('hidecolours', true)); await quiet(p)
  say('Hide Colours: pixels that change', pixelsDiffering(before, await shot(p)))
  say('  opacity of the two layers', await p.evaluate(() => ['#cell-colors', '#auto-color-layer'].map((s) => window.getComputedStyle(document.querySelector(s)).opacity)))
  // A double click with the color tool: SudokuPad selects by its own colors only.
  await close()
}

for (const [name, script] of [['the present script', OLD], ['the prototype', NEW]].slice(all ? 0 : 2)) { // Selecting by color.
  const { p, close } = await open([script], board('proto-select'))
  await p.click('#control-colour')
  const box = await p.evaluate(() => { const b = Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] })
  await p.mouse.dblclick(box[0], box[1]); await quiet(p)
  say(`double click on the given 5 in the color tool, ${name}: cells selected`, await p.evaluate(() => Framework.app.puzzle.selectedCells.length))
  await close()
}

if (all) { // Fog.
  const { p, errors, close } = await open([NEW], board('proto-fog', { foglight: [[0, 0], [0, 1], [1, 0], [1, 1]], solution: undefined }))
  await p.waitForTimeout(500)
  const fog = () => p.evaluate(() => ({ lit: Framework.app.puzzle.cells.filter((c) => !c.hideclue).length, layer: document.querySelectorAll('#auto-color-layer path').length, foggedGivensColored: [...document.querySelectorAll('#auto-color-layer path')].filter((e) => { const b = /** @type {any} */ (e).getBBox(); const c = Framework.app.grid.getCell(Math.floor(b.y / 64), Math.floor(b.x / 64)); return c.hideclue && c.given }).length }))
  say('fog at opening', await fog())
  await enter(p, 1, 1, '7'); await enter(p, 6, 0, '7'); await p.waitForTimeout(500)
  say('fog with a digit in the light and one in the fog', await fog())
  await p.evaluate(() => Framework.app.deselect())
  await p.locator('#svgrenderer').screenshot({ path: `${out}/auto-color-layer-fog.png` })
  say('page errors', errors)
  await close()
}

{ // The minimap.
  const { p, errors, close } = await open([NEW, 'large-puzzle-tools.user.js'], board('proto-map'), { width: 700, height: 500 })
  // SudokuPad zooms a board only where it is drawn small.
  await turnOnLargePuzzle(p)
  await wheel(p, -100)
  await p.waitForTimeout(2500)
  say('  zoom, setting, options', await p.evaluate(() => [Framework.features.largepuzzle.zoomLevel, Framework.getSetting('largepuzzle'), Framework.getData('LargePuzzleTools_minimap'), [...document.querySelectorAll('[id^=large-puzzle]')].map((e) => e.id), document.querySelector('.dialog')?.textContent.slice(0, 80)]))
  say('minimap shown', await p.locator('#large-puzzle-tools-minimap').isVisible().catch(() => false))
  await p.screenshot({ path: `${out}/auto-color-layer-minimap.png` })
  const colored = () => p.evaluate(() => { const c = /** @type {HTMLCanvasElement} */ (document.querySelector('#large-puzzle-tools-minimap canvas')); if (!c) return null; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 40) n++; return n })
  say('  colored pixels in the map with coloring on', await colored())
  await p.click(BUTTON); await p.waitForTimeout(2500)
  say('  and off', await colored())
  say('page errors', errors)
  await close()
}

if (all) { // A large board: the cost of one repaint.
  const { p, close } = await open([NEW], puzzleData({ id: 'proto-large', rows: 70, cols: 70, boxRows: 70, boxCols: 70, givens: Array.from({ length: 4900 }, (_, i) => [Math.floor(i / 70), i % 70, i % 9 + 1]).filter((_, i) => i % 3) }))
  say('70 by 70: ms for one selection with coloring on, off', await p.evaluate(async (button) => {
    const { app } = Framework
    const time = async () => { const t = performance.now(); for (let i = 0; i < 20; i++) { app.select(app.grid.getCell(i, 0)); await null; await null } app.deselect(); return ((performance.now() - t) / 20).toFixed(2) }
    const on = await time(); /** @type {HTMLElement} */ (document.querySelector(button)).click(); return [on, await time()]
  }, BUTTON))
  await close()
}
await browser.close()
