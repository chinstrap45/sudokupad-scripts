/* global Framework, Replay */
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, cellColorsOn, coloredCountOn, GIVEN_COUNT, givensColoredOn, group, MODE_STORAGE_KEY, ODD_EVEN, openSession, pickProfileOn, PLANTED_PROFILES, playerColorsOn, pressTo, r1c3DigitOn, reloadSession, SAVED_MODE, savedProfiles, watch } from './auto-color-cells-fixtures.mjs'
import { flushSave } from '../all-scripts.mjs'
import { colorCell, enter, markMode, screenshotOf } from '../board.mjs'
import { restartPuzzle } from '../page.mjs'
import { openPuzzleStarted, puzzleData } from '../puzzles.mjs'
import { AUTO_COLOR_LAYER, cellColorsOf } from '../scripts.mjs'
import { addScripts, openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'

/** @typedef {import('playwright').Page} Page */

// Auto Color Cells paints in a layer of its own: nothing of it is a color of the player's, an undo step or saved progress (#2283).
const FILE = 'auto-color-cells.user.js'
const script = scriptSource(FILE)
const browser = useBrowser()
const LAYER_SINCE_KEY = 'svencodes_ColorByDigit_layerSince'
const SAVED = savedProfiles(PLANTED_PROFILES)
const SAVED_ON = { ...SAVED, [MODE_STORAGE_KEY]: SAVED_MODE.On }

/** @type {{ context: import('playwright').BrowserContext, p: Page, errors: string[] }[]} */
let opened = []
const keep = (session) => { opened.push(session); return session.p }
afterEach(async () => {
  const sessions = opened
  opened = []
  for (const { context } of sessions) await context.close()
  assert.deepEqual(sessions.flatMap(({ errors }) => errors), [])
})

// What SudokuPad holds and saves of the solve, without the times. A selection is no move, and SudokuPad takes one off at a click outside the board, as one on the script's menu is.
const solveOf = async (/** @type {Page} */ p) => {
  await flushSave(p)
  return p.evaluate(() => {
    const { puzzle } = Framework.app
    const moves = (/** @type {unknown[]} */ entries) => entries.map((entry) => String(entry).replace(/\/\d+$/, '')).filter((entry) => !/^(sl|ds|hl|up)(?![a-z])/.test(entry))
    const text = window.localStorage.getItem(`progress_${puzzle.puzzleId}`)
    const { time, replay, ...progress } = text === null ? { time: 0, replay: null } : JSON.parse(text)
    return {
      undo: moves(puzzle.undoStack),
      redo: moves(puzzle.redoStack),
      replay: moves(puzzle.replayStack),
      progress: { ...progress, replay: replay && moves(Replay.decode(replay).actions) },
      colors: puzzle.cells.map((cell) => cell.colours.join())
    }
  })
}

// r1c1 is a given 5, r2c1 a given 6; r1c3, r1c4 and r1c6 are empty. Odd/Even has keys 1 and 2, so each cell but CLEARED, a given given the transparent key 0, is shaded with a group's color.
/** @type {[number, number][]} */
const [GIVEN, SHADED_THEN_DIGIT, SHADED, DIGIT_THEN_SHADED, CLEARED] = [[0, 0], [0, 2], [0, 3], [0, 5], [1, 0]]
const undo = (/** @type {Page} */ p) => p.click('#control-undo')
const redo = (/** @type {Page} */ p) => p.click('#control-redo')
/** @type {[name: string, move: ((p: Page) => Promise<unknown>) | null, script: ((p: Page) => Promise<unknown>) | null][]} the player's move, and the press that only a page with the script has */
const MOVES = [
  ['shading an empty cell in a group\'s color, and a transparent color on a given', async (p) => { await colorCell(p, CLEARED, '0'); await colorCell(p, SHADED, '1'); await colorCell(p, SHADED_THEN_DIGIT, '2'); await colorCell(p, GIVEN, '2') }, null],
  ['coloring on', null, (p) => pressTo(p, 'On')],
  ['a digit in the shaded cell', (p) => enter(p, ...SHADED_THEN_DIGIT, '4'), null],
  ['shading a cell with a digit, the script\'s color on it', async (p) => { await enter(p, ...DIGIT_THEN_SHADED, '7'); await colorCell(p, DIGIT_THEN_SHADED, '1') }, null],
  ['another profile', null, (p) => pickProfileOn(p, 1)],
  ['Undo', undo, null],
  ['coloring off', null, (p) => pressTo(p, 'Off')],
  ['Redo', redo, null],
  ['coloring on again', null, (p) => pressTo(p, 'On')],
  ['the first profile again', null, (p) => pickProfileOn(p, 0)],
  ['Restart', restartPuzzle, null],
  ['the Undo that brings the board from before the Restart', undo, null],
  ['the Undo of the Restart', undo, null]
]

describe('The player\'s solve with Auto Color Cells', { concurrency: false }, () => {
  it('is what it is with no script, through coloring on and off, a switch of profile, Undo, Redo, Restart and a reload: the player\'s colors, the undo stack, the replay and the saved progress', async () => {
    const p = keep(await openSession(browser(), script, { saved: { ...SAVED, [MODE_STORAGE_KEY]: SAVED_MODE.Off } }))
    const plain = keep(await openWith(browser(), []))
    const same = async (/** @type {string} */ name) => {
      const want = await solveOf(plain)
      assert.deepEqual(await settle(() => solveOf(p), want), want, name)
      return want
    }
    for (const [name, move, press] of MOVES) {
      if (move) { await move(p); await move(plain) }
      if (press) await press(p)
      await same(name)
    }
    const { colors, progress } = await same('at the end')
    assert.deepEqual([GIVEN, SHADED_THEN_DIGIT, SHADED, DIGIT_THEN_SHADED, CLEARED].map(([r, c]) => colors[r * 9 + c]), ['2', '2', '1', '1', '0'], 'the moves colored the five cells')
    assert.notEqual(progress.replay, null, 'and SudokuPad saved them')
    await reloadSession(p, script)
    await reloadWith(plain, [])
    await same('after a reload')
    assert.equal((await cellColorsOf(p)).painted.filter(Boolean).length, GIVEN_COUNT - 1, 'the script still colors the other givens')
  })

  it('is no more than a selection when the coloring is all that happened: no undo step and no saved progress', async () => {
    const p = keep(await openSession(browser(), script, { saved: SAVED }))
    await pressTo(p, 'Off')
    await pressTo(p, 'On')
    await pickProfileOn(p, 1)
    const { undo, replay, progress } = await solveOf(p)
    assert.deepEqual([undo, replay, progress.replay], [[], [], null])
  })

  it('shows none of the script\'s colors on a page without it', async () => {
    const p = keep(await openSession(browser(), script, { saved: SAVED_ON }))
    await enter(p, 0, 2, '4')
    await colorCell(p, SHADED, '1')
    assert.equal(await settle(() => coloredCountOn(p), GIVEN_COUNT + 2), GIVEN_COUNT + 2)
    await flushSave(p)
    await reloadWith(p, [])
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
    assert.deepEqual((await playerColorsOn(p)).flatMap((colours, i) => colours.length ? [[i, ...colours]] : []), [[3, '1']])
  })
})

describe('The script\'s color on a cell', { concurrency: false }, () => {
  it('gives way to a visible color of the player\'s, and shows again when that is taken off', async () => {
    const p = keep(await openSession(browser(), script, { saved: SAVED_ON }))
    const at = async () => { const { player, painted } = await cellColorsOf(p); return [player[0].join(), painted[0]] }
    assert.deepEqual(await settle(at, ['', '1']), ['', '1'])
    await colorCell(p, GIVEN, '2')
    assert.deepEqual(await settle(at, ['2', '']), ['2', ''])
    await colorCell(p, GIVEN, '2')
    assert.deepEqual(await settle(at, ['', '1']), ['', '1'])
  })

  // The transparent keys of SudokuPad's own palette, one a page.
  const CLEAR_KEYS = ['0', 'a', 'k']
  const cellsAt = async (/** @type {Page} */ p, /** @type {[number, number][]} */ places) => {
    const { player, painted } = await cellColorsOf(p)
    return places.map(([r, c]) => [player[r * 9 + c].join(), painted[r * 9 + c]])
  }

  for (const [when, first] of /** @type {const} */ ([['before', true], ['after', false]])) {
    it(`shows on a cell whose only color is a transparent one of any page, put on before or after the digit, and ${when} coloring is turned on`, async () => {
      const p = keep(await openSession(browser(), script, { saved: { ...SAVED, [MODE_STORAGE_KEY]: SAVED_MODE.Off } }))
      if (!first) await pressTo(p, 'On')
      // r1c3, r1c4 and r1c6 are empty, and so are r2c2, r2c3 and r2c7.
      /** @type {[number, number][]} */
      const colorThenDigit = [[0, 2], [0, 3], [0, 5]]
      /** @type {[number, number][]} */
      const digitThenColor = [[1, 1], [1, 2], [1, 6]]
      for (const [i, key] of CLEAR_KEYS.entries()) {
        await colorCell(p, colorThenDigit[i], key)
        await enter(p, ...colorThenDigit[i], '4')
        await enter(p, ...digitThenColor[i], '4')
        await colorCell(p, digitThenColor[i], key)
      }
      if (first) await pressTo(p, 'On')
      const want = [...CLEAR_KEYS, ...CLEAR_KEYS].map((key) => [key, '2'])
      assert.deepEqual(await settle(() => cellsAt(p, [...colorThenDigit, ...digitThenColor]), want), want)
    })
  }

  it('stays off a cell with a visible color beside a transparent one', async () => {
    const p = keep(await openSession(browser(), script, { saved: SAVED_ON }))
    await p.evaluate(() => Framework.setSetting('multicolour', true))
    await colorCell(p, GIVEN, '0')
    assert.deepEqual(await settle(() => cellsAt(p, [GIVEN]), [['0', '1']]), [['0', '1']])
    await colorCell(p, GIVEN, '3')
    const both = [['0,3', '']]
    assert.deepEqual(await settle(() => cellsAt(p, [GIVEN]), both), both)
  })

  it('follows a change of the palette with no move: a key made visible is the player\'s color, through a reload too, and one made transparent is none', async () => {
    const p = keep(await openSession(browser(), script, { saved: SAVED_ON }))
    const setColor = (/** @type {string} */ key, /** @type {string} */ color) => p.evaluate(([key, color]) => Framework.app.tools.colour.setColor(key, color), [key, color])
    /** @type {[number, number][]} */
    const places = [GIVEN, [1, 0]]
    const holds = async (/** @type {string[][]} */ want, /** @type {string} */ why) => assert.deepEqual(await settle(() => cellsAt(p, places), want), want, why)
    await colorCell(p, places[0], '0')
    await colorCell(p, places[1], '3')
    await holds([['0', '1'], ['3', '']], 'the stock palette')
    await setColor('0', '#ff0000')
    await holds([['0', ''], ['3', '']], 'key 0 made red')
    await setColor('3', '#00000000')
    await holds([['0', ''], ['3', '2']], 'key 3 made transparent')
    await flushSave(p)
    await reloadSession(p, script)
    await holds([['0', ''], ['3', '2']], 'after a reload')
  })

  it('stays off a cell whose color the palette does not have, which SudokuPad draws black', async () => {
    const p = keep(await openSession(browser(), script, { saved: SAVED_ON }))
    await colorCell(p, GIVEN, 'u5')
    assert.deepEqual(await settle(() => cellsAt(p, [GIVEN]), [['u5', '']]), [['u5', '']])
    assert.equal(await p.locator('#cell-colors > .color-u5').evaluate((element) => window.getComputedStyle(element).fill), 'rgb(0, 0, 0)')
  })

  it('comes off a cell with a transparent color of a UI Tweaks page once that page is removed, since SudokuPad then draws the cell black', async () => {
    const p = keep(await openWith(browser(), [FILE, 'ui-tweaks.user.js'], { seed: (page) => page.addInitScript((entries) => entries.forEach(([key, value]) => window.localStorage.setItem(key, value)), Object.entries(SAVED_ON).map(([key, value]) => [key, JSON.stringify(value)])) }))
    // As UI Tweaks' own Add and Remove do (`addColorPage`): key u0 is the page's transparent one.
    const setPages = (/** @type {boolean} */ added) => p.evaluate((added) => {
      const tool = Framework.app.tools.colour
      const { colors, pages } = tool.exportPalette()
      tool.setPalette(added ? { colors: { ...colors, u0: 'transparent', u1: 'red' }, pages: [...pages, ['u0', 'u1']] } : { colors: Object.fromEntries(Object.entries(colors).filter(([key]) => !key.startsWith('u'))), pages: pages.slice(0, -1) })
    }, added)
    await setPages(true)
    await colorCell(p, GIVEN, 'u0')
    assert.deepEqual(await settle(() => cellsAt(p, [GIVEN]), [['u0', '1']]), [['u0', '1']])
    await setPages(false)
    assert.deepEqual(await settle(() => cellsAt(p, [GIVEN]), [['u0', '']]), [['u0', '']])
  })

  it('looks as the player\'s own color of that key does', async () => {
    const p = keep(await openSession(browser(), script, { saved: SAVED_ON }))
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    // r1c4 empty, given the color that r1c1's 5 has from the script.
    await colorCell(p, SHADED, '1')
    const look = (/** @type {string} */ path) => p.locator(path).first().evaluate((element) => {
      const { fill, stroke, opacity } = window.getComputedStyle(element)
      const { width, height } = element.getBoundingClientRect()
      return { fill, stroke, opacity, width: Math.round(width), height: Math.round(height), layerOpacity: window.getComputedStyle(element.closest('#cell-colors')).opacity }
    })
    assert.deepEqual(await look(`${AUTO_COLOR_LAYER} .color-1`), await look('#cell-colors > .color-1'))
  })

  it('is in SudokuPad\'s Screenshot', async () => {
    const p = keep(await openSession(browser(), script, { saved: SAVED }))
    await pressTo(p, 'Off')
    const pixels = async () => {
      const picture = await screenshotOf(p)
      await p.locator('.dialog button').filter({ hasText: /Close|Cancel|OK/ }).first().click()
      await p.locator('.dialog').waitFor({ state: 'detached' })
      return picture
    }
    const bare = await pixels()
    assert.equal(await pixels(), bare, 'two pictures of one board are the same')
    await pressTo(p, 'On')
    assert.notEqual(await pixels(), bare)
    await pressTo(p, 'Off')
    assert.equal(await pixels(), bare)
  })
})

// A board as versions before the layer left it: the script's colors put on the cells as the player's are.
describe('A puzzle saved with the colors of an earlier version', { concurrency: false }, () => {
  const HAND = '3'
  // What one Undo each takes back: a group, or an action outside one.
  const steps = (/** @type {Page} */ p) => p.evaluate(() => {
    let group = 0
    return Framework.app.puzzle.undoStack.map(String).filter((entry) => {
      const opens = /^gs(?![a-z])/.test(entry)
      if (/^ge(?![a-z])/.test(entry)) { group--; return false }
      return (opens ? group++ : group) === 0 && !/^(sl|ds|hl)(?![a-z])/.test(entry)
    }).length
  })
  // Plays the board with no script and saves it, then sets when the first version with the layer ran, `after` ms past that save, and opens the puzzle with the script.
  /** @param {{ groups?: { key: string, digits: string[] }[], after?: number, saved?: Record<string, unknown> }} [options] */
  async function openOld ({ groups = ODD_EVEN, after = 60000, saved = SAVED_ON } = {}) {
    const session = await openWith(browser(), [], {})
    const p = keep(session)
    await p.evaluate(() => Framework.setSetting('multicolour', true))
    await enter(p, 0, 2, '4')
    await markMode(p, '#control-centre', async () => { await enter(p, 0, 5, '1'); await p.keyboard.press('3') })
    await p.evaluate((groups) => {
      const { app } = Framework
      const digitsOf = (/** @type {SudokuCell} */ cell) => { const digit = cell.given || cell.value; return digit ? [String(digit)] : cell.propGet('centre').map(String) }
      app.act({ type: 'groupstart' })
      for (const { key, digits } of groups) {
        app.deselect()
        app.select(app.puzzle.cells.filter((cell) => { const held = digitsOf(cell); return held.length > 0 && held.every((digit) => digits.includes(digit)) }))
        app.act({ type: 'colour', arg: key })
      }
      app.act({ type: 'groupend' })
      app.deselect()
    }, groups)
    // The player's: one no group has on a given, a group's on an empty cell, and a group's on a digit of the other group.
    await colorCell(p, GIVEN, HAND)
    await colorCell(p, SHADED, '1')
    await colorCell(p, [1, 0], '1')
    await flushSave(p)
    await p.evaluate(([entries, sinceKey, after]) => {
      Object.entries(entries).forEach(([key, value]) => window.localStorage.setItem(key, JSON.stringify(value)))
      const { time } = JSON.parse(window.localStorage.getItem(`progress_${Framework.app.puzzle.puzzleId}`))
      window.localStorage.setItem(sinceKey, JSON.stringify(time + after))
    }, /** @type {const} */ ([saved, LAYER_SINCE_KEY, after]))
    const before = { colors: await playerColorsOn(p), steps: await steps(p) }
    await reloadSession(p, script)
    return { p, before }
  }
  const mine = async (/** @type {Page} */ p) => (await playerColorsOn(p)).flatMap((colours, i) => colours.length ? [[i, ...colours].join()] : [])
  const PLAYERS = ['0,3', '3,1', '9,1']

  it('loses them once, in one undo step, and keeps every other color; the board looks as it did', async () => {
    const { p, before } = await openOld()
    assert.deepEqual(await settle(() => mine(p), PLAYERS), PLAYERS)
    assert.equal(await steps(p), before.steps + 1)
    // r1c6 has the center marks 1 and 3.
    assert.deepEqual((await cellColorsOn(p)).slice(0, 6).map((colours) => colours.join()), ['3', '1', '2', '1', '1', '1'])
    await undo(p)
    assert.deepEqual(await settle(() => playerColorsOn(p), before.colors), before.colors)
    await flushSave(p)
    await reloadSession(p, script)
    assert.deepEqual(await watch(() => playerColorsOn(p)), [before.colors], 'the player put them back, so they stay')
  })

  it('keeps them off after a reload, with no step added', async () => {
    const { p, before } = await openOld()
    assert.deepEqual(await settle(() => mine(p), PLAYERS), PLAYERS)
    await reloadSession(p, script)
    assert.deepEqual(await watch(() => mine(p)), [PLAYERS])
    assert.equal(await steps(p), before.steps + 1)
  })

  const LEFT_ALONE = /** @type {[string, Parameters<typeof openOld>[0]][]} */ ([
    ['the progress was saved after the first run of the version with the layer', { after: 0 }],
    ['the board fits no saved profile', { groups: [group('7', ['1', '2', '3']), group('8', ['4', '5', '6'])] }]
  ])
  for (const [why, options] of LEFT_ALONE) {
    it(`keeps every color when ${why}`, async () => {
      const { p, before } = await openOld(options)
      assert.deepEqual(await watch(() => playerColorsOn(p)), [before.colors])
      assert.equal(await steps(p), before.steps)
    })
  }
})

describe('A board that is not square', { concurrency: false }, () => {
  it('has one path a colored cell, each on its own cell', async () => {
    const p = keep(await openWith(browser(), [], { seed: (page) => page.addInitScript((entries) => entries.forEach(([key, value]) => window.localStorage.setItem(key, value)), Object.entries(SAVED_ON).map(([key, value]) => [key, JSON.stringify(value)])) }))
    await openPuzzleStarted(p, puzzleData({ id: 'layer-12x7', rows: 12, cols: 7, givens: [[0, 0, 1], [5, 6, 2], [11, 3, 3]] }))
    await addScripts(p, [FILE])
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    const painted = async () => (await cellColorsOf(p)).painted.flatMap((key, i) => key === '' ? [] : [[Math.floor(i / 7), i % 7, key].join()])
    const want = ['0,0,1', '5,6,2', '11,3,1']
    assert.deepEqual(await settle(painted, want), want)
    assert.equal(await p.locator(`${AUTO_COLOR_LAYER} path`).count(), want.length)
  })
})
