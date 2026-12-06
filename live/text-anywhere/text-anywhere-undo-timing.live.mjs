// #1577: note Undo stays fast. Many `act` events in one frame cost one save and one redraw, many loads of the stack in one frame one rebuild, an Undo of a move redraws that one text, a new mark drops the changes Redo held,
// and a stack of 2,000 entries with 200 undo marks times Undo, Redo, a selection drag and a reload (live/README.md § Time budgets).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { gridPoint, restart, typeText, undoDepth } from '../board.mjs'

const TIMED = process.env.LIVE_TIMING === '1'
const TEXT_AT = [7.5, 5.5]
const OTHER_AT = [2.5, 2.5]
const STACK_ENTRIES = 2000
const STACK_MARKS = 200
const DRAG_ACTS = 100
// Milliseconds an action may take with the full stack: from the press to the notes drawn. Measured on this box at 12, 31, 28 and 1095 ms (2026-12-06), then given room for a loaded one.
const BUDGET_MS = { undo: 250, redo: 250, drag: 500, reload: 5000 }

const browser = useBrowser()

describe('Text Anywhere\'s note Undo stays fast', { concurrency: false }, () => {
  let context, p, errors

  const markCount = () => textAnywhere.undoMarkCount(p)
  const changesKey = async () => `${textAnywhere.CHANGES_PREFIX}${await textAnywhere.puzzleKey(p)}`
  const savedChanges = async () => p.evaluate((key) => Framework.getData(key), await changesKey())
  const selectNote = async (at = TEXT_AT) => { await p.mouse.click(...await gridPoint(p, at)) }
  const fresh = async () => {
    nudged = 0
    await textAnywhere.forgetNotes(p)
    await restart(p)
    await textAnywhere.reloadOnTextAnywhere(p)
  }
  // Presses a nudge `times`, one undo mark each, on the note selected: right then left, so the note stays near where it was. Returns once every mark is on the stack.
  let nudged = 0
  const nudge = async (times) => {
    const want = await markCount() + times
    for (let i = 0; i < times; i++) await p.keyboard.press(nudged++ % 2 ? 'ArrowLeft' : 'ArrowRight')
    assert.equal(await settle(markCount, want), want, `${times} nudges are ${times} undo marks`)
  }

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser()))
    await textAnywhere.pickTextAnywhere(p)
  })
  after(async () => { await context.close() })

  it('many acts in one frame are one save of the notes and one redraw', async () => {
    await fresh()
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, TEXT_AT, 'one')
    await selectNote()
    await nudge(6)
    const marks = await markCount()
    assert.equal(marks, 7)
    const counts = await p.evaluate(async (prefix) => {
      let saves = 0
      const setItem = window.Storage.prototype.setItem
      window.Storage.prototype.setItem = function (key, value) {
        if (String(key).includes(prefix)) saves++
        return setItem.call(this, key, value)
      }
      let inserted = 0
      const layer = document.querySelector('#text-anywhere-layer')
      const watch = new window.MutationObserver((records) => { for (const r of records) inserted += [...r.addedNodes].filter((n) => /** @type {Element} */ (n).classList?.contains('text-anywhere-text')).length })
      watch.observe(layer, { childList: true, subtree: true })
      // Six Undos with no frame between them: a held Undo key, or a replay playing.
      for (let i = 0; i < 6; i++) /** @type {any} */ (Framework.app).undo()
      await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)))
      watch.disconnect()
      window.Storage.prototype.setItem = setItem
      return { saves, inserted }
    }, 'TextAnywhere_notes_')
    assert.equal(await markCount(), 1)
    assert.equal(counts.saves, 1, 'one save of the notes for six Undos in a frame')
    assert.equal(counts.inserted, 1, 'one text drawn: the one that changed')
    assert.deepEqual(errors, [])
  })

  // A rebuild reads every entry of the stack, and an act reads only the entries it added, so the entries read count the rebuilds.
  it('many loads of the stack in one frame, with acts among them, are one rebuild', async () => {
    await fresh()
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, TEXT_AT, 'one')
    await selectNote()
    await nudge(3)
    await p.evaluate(() => {
      const app = Framework.app
      for (let i = 0; i < 300; i++) app.act({ type: 'select', arg: [app.grid.getCell(0, i % 2)] })
      app.act({ type: 'deselect' })
    })
    await textAnywhere.frames(p)
    const { reads, length } = await p.evaluate(async () => {
      const puzzle = Framework.app.puzzle
      const stack = puzzle.undoStack
      let reads = 0
      puzzle.undoStack = new Proxy(stack, {
        get (target, key, receiver) {
          if (typeof key === 'string' && /^\d+$/.test(key)) reads++
          return Reflect.get(target, key, receiver)
        }
      })
      // Six loads, each with a selection after it, and no frame between them: a replay playing, or SudokuPad loading progress again and again.
      for (let i = 0; i < 6; i++) {
        puzzle.trigger('progressloaded')
        Framework.app.act({ type: 'select', arg: [Framework.app.grid.getCell(1, i)] })
      }
      await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)))
      puzzle.undoStack = stack
      return { reads, length: stack.length }
    })
    assert.equal(length > 300, true)
    assert.equal(reads >= length, true, `the stack was read whole once: ${reads} entries read of ${length}`)
    assert.equal(reads < 2 * length, true, `the stack was read whole once, not more: ${reads} entries read of ${length}`)
    assert.deepEqual(await textAnywhere.texts(p), ['one'])
    assert.deepEqual(errors, [])
  })

  it('an Undo of a move draws that one text and no other', async () => {
    await fresh()
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, OTHER_AT, 'other')
    await typeText(p, TEXT_AT, 'moved')
    await selectNote()
    await nudge(1)
    const drawn = () => p.evaluate(() => new Promise((resolve) => {
      const written = []
      const watch = new window.MutationObserver((records) => {
        for (const r of records) {
          const target = /** @type {Element} */ (r.target)
          const text = r.type === 'childList' ? [...r.addedNodes].map((n) => n.textContent) : [target.textContent]
          written.push(...text)
        }
      })
      watch.observe(document.querySelector('#text-anywhere-layer'), { childList: true, subtree: true, attributes: true, characterData: true })
      ;/** @type {any} */ (Framework.app).undo()
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => { watch.disconnect(); resolve([...new Set(written)]) }))
    }))
    const written = await drawn()
    assert.equal(written.includes('other'), false, `the other text was not redrawn: ${JSON.stringify(written)}`)
    assert.equal(written.includes('moved'), true, `the moved text was redrawn: ${JSON.stringify(written)}`)
  })

  it('after Undo, a new note change leaves the changes key holding only the changes still on the stack', async () => {
    await fresh()
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, TEXT_AT, 'one')
    await selectNote()
    await nudge(3)
    assert.equal((await savedChanges()).data.changes.length, 4)
    await p.click('#control-undo')
    await p.click('#control-undo')
    assert.equal(await settle(markCount, 2), 2)
    assert.equal((await savedChanges()).data.changes.length, 4, 'Redo can still bring them back')
    await selectNote()
    await nudge(1)
    assert.equal(await markCount(), 3)
    assert.equal((await savedChanges()).data.changes.length, 3, 'the two undone changes are gone from the saved record')
  })

  it(`times Undo, Redo, a selection drag and a reload with ${STACK_ENTRIES} entries and ${STACK_MARKS} undo marks`, async (t) => {
    await fresh()
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, TEXT_AT, 'timed')
    await selectNote()
    // One nudge shows how many entries a mark takes; selections below the marks fill the stack up to its length, so Undo and Redo reach a mark at once.
    const before = await undoDepth(p)
    await nudge(10)
    const perMark = Math.ceil(((await undoDepth(p)) - before) / 10)
    const fill = STACK_ENTRIES - before - perMark * (STACK_MARKS - 1)
    assert.equal(fill > 0, true, `${STACK_MARKS} marks of ${perMark} entries fit in ${STACK_ENTRIES}`)
    await p.evaluate((count) => {
      const app = Framework.app
      for (let i = 0; i < count; i++) app.act({ type: 'select', arg: [app.grid.getCell(0, i % 2)] })
      app.act({ type: 'deselect' })
    }, fill)
    await selectNote()
    await nudge(STACK_MARKS - 11)
    assert.equal(await markCount(), STACK_MARKS)
    assert.equal(Math.abs(await undoDepth(p) - STACK_ENTRIES) < 60, true, `the stack holds about ${STACK_ENTRIES} entries, not ${await undoDepth(p)}`)
    const shownStyle = () => p.evaluate(() => document.querySelector('#text-anywhere-layer .text-anywhere-text:not(.text-anywhere-textbox)')?.getAttribute('style'))
    const times = {}
    // Press to drawn: the press, then the frame that draws the notes, which is the first one after the press changed what the text shows.
    const pressUntilChange = (button) => p.evaluate(async (action) => {
      const style = () => document.querySelector('#text-anywhere-layer .text-anywhere-text:not(.text-anywhere-textbox)')?.getAttribute('style')
      const was = style()
      const start = performance.now()
      for (let i = 0; i < 200; i++) {
        Framework.app[action]()
        await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)))
        if (style() !== was) return performance.now() - start
      }
      return -1
    }, button)
    times.undo = await pressUntilChange('undo')
    times.redo = await pressUntilChange('redo')
    assert.equal(times.undo > 0 && times.redo > 0, true, `Undo and Redo each moved the text: ${JSON.stringify(times)}`)
    assert.equal(await shownStyle() !== null, true)
    times.drag = await p.evaluate(async (acts) => {
      const app = Framework.app
      const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((c) => app.grid.getCell(1, c))
      const start = performance.now()
      for (let i = 0; i < acts; i++) app.act({ type: 'select', arg: [cells[i % cells.length]] })
      await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)))
      return performance.now() - start
    }, DRAG_ACTS)
    const reloadStart = Date.now()
    await textAnywhere.reloadOnTextAnywhere(p)
    assert.equal(await settle(() => textAnywhere.texts(p), ['timed']).then((v) => v.length), 1, 'the note is back after the reload')
    times.reload = Date.now() - reloadStart
    const rounded = Object.fromEntries(Object.entries(times).map(([name, ms]) => [name, Math.round(ms)]))
    t.diagnostic(`${STACK_ENTRIES} entries, ${STACK_MARKS} marks; budgets ${JSON.stringify(BUDGET_MS)} ms, ${TIMED ? 'enforced' : 'not enforced (LIVE_TIMING is not 1)'}; measured ${JSON.stringify(rounded)} ms`)
    console.log(`text-anywhere note undo timing (ms): ${JSON.stringify(rounded)}`)
    if (TIMED) for (const [name, budget] of Object.entries(BUDGET_MS)) assert.equal(times[name] < budget, true, `${name} takes ${Math.round(times[name])} ms, over the ${budget} ms budget`)
    assert.deepEqual(errors, [])
  })
})
