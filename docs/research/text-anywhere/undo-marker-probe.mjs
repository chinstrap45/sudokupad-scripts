// PROTOTYPE, throwaway. Probe for docs/research/text-anywhere/undo-marker.md: can Text Anywhere's notes ride SudokuPad's own
// undo stack on a marker step (an invisible pen stroke) instead of a history of the script's own? Nothing wraps Undo: the notes
// shown are read off the stack after each act. Run from the repo root: `node docs/research/text-anywhere/undo-marker-probe.mjs`.
// The page is the recorded puzzle, opened through the harness; nothing is sent off the machine.
import { chromium } from 'playwright'
import { openWith, reloadWith } from '../../../live/session.mjs'
import { restart } from '../../../live/board.mjs'

const MARK = 'ß'

// The marker and the lookup, defined in the page. Snapshots live in localStorage under a PROTOTYPE key so a reload keeps them.
const install = (p) => p.evaluate((mark) => {
  const KEY = 'PROTOTYPE_wipe_me_marker_snapshots'
  const load = () => JSON.parse(localStorage.getItem(KEY) || '{}')
  const app = Framework.app
  const isMarker = (s) => String(s).startsWith(`pe:${mark}`)
  window.__m = {
    // One note change: a pen stroke of the marker value on r1c1, in its own group, as the pen tool sends a stroke.
    change (notes) {
      const cell = app.grid.getCell(0, 0)
      app.act({ type: 'groupstart' })
      app.act({ type: 'deselect' })
      app.act({ type: 'select', arg: [cell] })
      app.act({ type: 'pen', arg: `${mark}1` })
      app.act({ type: 'deselect' })
      app.act({ type: 'groupend' })
      const stack = app.puzzle.undoStack
      const at = stack.map(String).lastIndexOf(stack.map(String).filter(isMarker).pop())
      const all = load(); all[at] = notes; localStorage.setItem(KEY, JSON.stringify(all))
      return at
    },
    // The notes the stack says to show: the snapshot of the topmost marker, or none.
    shown () {
      const stack = app.puzzle.undoStack.map(String)
      for (let i = stack.length - 1; i >= 0; i--) if (isMarker(stack[i])) return load()[i] ?? `missing snapshot at ${i}`
      return []
    },
    state () {
      const cell = app.grid.getCell(0, 0)
      const paths = [...document.querySelectorAll(`.cell-pen.pen-${CSS.escape(mark)}`)]
      return {
        notes: this.shown(),
        undo: app.puzzle.undoStack.map(String).join(' '),
        redo: app.puzzle.redoStack.length,
        replay: app.puzzle.replayStack.length,
        r1c1pen: JSON.stringify(cell.pen ?? cell.propGet?.('pen')),
        drawn: paths.map((e) => e.getAttribute('d') ?? '(no d)'),
        digits: app.puzzle.cells.map((c) => c.value ?? '.').join('').replace(/\.+$/, '')
      }
    }
  }
}, MARK)

const show = async (p, label) => console.log(label.padEnd(34), JSON.stringify(await p.evaluate(() => window.__m.state())))
const act = (p, action) => p.evaluate((a) => Framework.app.act(a), action)
const digit = (p, r, c, v) => p.evaluate(([r, c, v]) => {
  const app = Framework.app
  app.act({ type: 'deselect' }); app.act({ type: 'select', arg: [app.grid.getCell(r, c)] }); app.act({ type: 'value', arg: v }); app.act({ type: 'deselect' })
}, [r, c, v])
const freeCells = (p) => p.evaluate(() => Framework.app.puzzle.cells.map((c, i) => [i, c]).filter(([, c]) => !c.given && !c.value).slice(0, 3).map(([, c]) => [c.row, c.col]))
const progressKeys = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => /progress/i.test(k)).map((k) => `${k}:${localStorage.getItem(k).length}`))

const browser = await chromium.launch()
try {
  // 1-3: stock SudokuPad, pen tool setting on.
  const { p, errors } = await openWith(browser, [])
  await p.evaluate(() => { localStorage.removeItem('PROTOTYPE_wipe_me_marker_snapshots'); Framework.setSetting('toolpen', true) })
  await restart(p)
  await install(p)
  const [a, b] = await freeCells(p)
  console.log('progress keys at an empty stack:', JSON.stringify(await progressKeys(p)))
  console.log('marker on an empty stack at index', await p.evaluate(() => window.__m.change(['A'])))
  console.log('progress keys after one marker:', JSON.stringify(await progressKeys(p)))
  await show(p, '1 marker A')
  await digit(p, a[0], a[1], '5'); await show(p, '2 digit 5')
  console.log('marker B at', await p.evaluate(() => window.__m.change(['A', 'B'])))
  await show(p, '3 marker B')
  await digit(p, b[0], b[1], '6'); await show(p, '4 digit 6')
  for (let i = 1; i <= 4; i++) { await act(p, { type: 'undo' }); await show(p, `undo ${i}`) }
  for (let i = 1; i <= 4; i++) { await act(p, { type: 'redo' }); await show(p, `redo ${i}`) }

  // Reload: the stack is rebuilt from the replay; are the markers at the same indices?
  const before = await p.evaluate(() => Framework.app.puzzle.undoStack.map(String).join(' '))
  await reloadWith(p, [])
  await install(p)
  await show(p, 'after reload')
  console.log('same undo stack after reload:', before === await p.evaluate(() => Framework.app.puzzle.undoStack.map(String).join(' ')))

  // Restart, then the Undo that finds the stack empty.
  await restart(p); await install(p); await show(p, 'after Restart')
  await p.click('#control-undo'); await p.waitForTimeout(300); await show(p, 'undo after Restart')

  // 4: pen tool setting off: does the marker still store, undo and come back on a reload?
  await p.evaluate(() => Framework.setSetting('toolpen', false))
  await reloadWith(p, []); await install(p); await show(p, 'pen setting off, reloaded')
  console.log('marker C at', await p.evaluate(() => window.__m.change(['A', 'B', 'C'])))
  await show(p, 'pen off, marker C')
  await act(p, { type: 'undo' }); await show(p, 'pen off, undo')
  await act(p, { type: 'redo' }); await show(p, 'pen off, redo')
  await reloadWith(p, []); await install(p); await show(p, 'pen off, reloaded again')

  // 5: Delete on r1c1 in the pen tool, and in the normal tool.
  await p.evaluate(() => Framework.setSetting('toolpen', true))
  await reloadWith(p, []); await install(p)
  await p.click('#control-pen').catch((e) => console.log('no pen button:', e.message.split('\n')[0]))
  await p.evaluate(() => { const app = Framework.app; app.deselect(); app.select(app.grid.getCell(0, 0)) })
  await p.keyboard.press('Delete'); await show(p, 'Delete on r1c1, pen tool')
  await act(p, { type: 'undo' }); await show(p, 'undo the Delete')
  await p.click('#control-normal')
  await p.evaluate(() => { const app = Framework.app; app.deselect(); app.select(app.grid.getCell(0, 0)) })
  await p.keyboard.press('Delete'); await show(p, 'Delete on r1c1, normal tool')
  console.log('stock page errors:', JSON.stringify(errors))
  await p.context().close()

  // 6: Pen Tool Extras loaded: does it draw, throw or skip on the marker value?
  const pte = await openWith(browser, ['pen-tool-extras.user.js'])
  await pte.p.evaluate(() => Framework.setSetting('toolpen', true))
  await install(pte.p)
  await pte.p.evaluate(() => window.__m.change(['X']))
  await show(pte.p, 'Pen Tool Extras, marker')
  await act(pte.p, { type: 'undo' }); await show(pte.p, 'Pen Tool Extras, undo')
  console.log('Pen Tool Extras errors and skip lines:', JSON.stringify(pte.errors))
} finally {
  await browser.close()
}
