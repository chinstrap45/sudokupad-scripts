// #1498: in Both, a digit or mark on a cell the script colored reads at 4.5:1 on the color the board draws there.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { allFillsOn, BUTTON, coloredCountOn, group, MENU, ARROW, MODE_STORAGE_KEY, modeTo, openSession, PRELOADED_LOW_FIVE_HIGH, paletteColorOn, SAVED_MODE, reloadSession, savedProfiles, shadeReaders } from './color-by-digit-fixtures.mjs'
import { enter, markMode, selectCell } from '../board.mjs'
import { settle } from '../settle.mjs'
import { scriptSource, useBrowser } from '../session.mjs'

const script = scriptSource('color-by-digit.user.js')
const require = createRequire(import.meta.url)
const { contrastRatio } = require('../../test/contrast.js')
const { shadeOn } = shadeReaders(require('../../color-by-digit.user.js'))
// 6 to 9 and 0 on key 6, 1 to 5 on key 9: a digit profile apart from the cell profile.
const DIGITS_APART = [group('9', ['1', '2', '3', '4', '5']), group('6', ['0', '6', '7', '8', '9'])]
const APART = { profiles: [{ name: 'Low/5/High', groups: PRELOADED_LOW_FIVE_HIGH }, { name: 'Apart', groups: DIGITS_APART }], active: 0, digitActive: 1 }
const SYNCED = { profiles: APART.profiles, active: 0 }
const PLACES = { entered: '#cell-values text.cell-value', corner: '#cell-pencilmarks text.cell-pencilmark', centre: '#cell-candidates tspan' }

const BUTTON_CHIPS = `${BUTTON} svg[data-role="chips"]`

const browser = useBrowser()

// Each digit and mark with the contrast of its fill on the color the board draws in its cell: the cell color path under it, at the
// opacity the page gives it, over white. `on` is null for one whose cell has no color.
const readings = (p) => p.evaluate((places) => {
  const channels = (css) => css.match(/-?[\d.]+/g).slice(0, 3).map((c) => Math.max(0, Number(c)))
  const colors = [...document.querySelectorAll('#cell-colors path.cell-color')]
  return Object.entries(places).flatMap(([place, selector]) => [...document.querySelectorAll(selector)].map((mark) => {
    const cell = [].concat(Framework.app.puzzle.cells).flat(Infinity).find((c) => Object.values(c.childElems).some((e) => e === mark || e.contains(mark)))
    const path = colors.find((e) => Object.values(cell.childElems).includes(e))
    let on = null
    if (path) {
      let opacity = 1
      for (let e = path; e && e.nodeType === 1; e = e.parentElement) opacity *= Number(window.getComputedStyle(e).opacity) * (e === path ? Number(window.getComputedStyle(e).fillOpacity) : 1)
      on = channels(window.getComputedStyle(path).fill).map((c) => Math.round(opacity * c + (1 - opacity) * 255))
    }
    return { place, digit: mark.textContent, cell: `r${cell.row + 1}c${cell.col + 1}`, fill: channels(window.getComputedStyle(mark).fill), on }
  }))
}, PLACES)

// The colored cells' readings below 4.5:1, once every place has one on a colored cell.
async function unreadable (p) {
  const colored = (await readings(p)).filter((r) => r.on)
  const places = [...new Set(colored.map((r) => r.place))].sort()
  const low = colored.map((r) => ({ ...r, ratio: contrastRatio(r.fill, r.on) })).filter((r) => r.ratio < 4.5)
  return { places, low }
}
const ALL_READ = { places: ['centre', 'corner', 'entered'], low: [] }

// A 4 and a 7 entered; r1c4 centre-marked 1 and 2 (one group, so colored) with a corner 7 on it.
async function type (p) {
  assert.equal(await settle(async () => await coloredCountOn(p) > 0, true), true, 'the givens are colored')
  await enter(p, 0, 2, '4')
  await enter(p, 4, 4, '7')
  await selectCell(p, 0, 3)
  await markMode(p, '#control-centre', async () => { await p.keyboard.press('1'); await p.keyboard.press('2') })
  await markMode(p, '#control-corner', () => p.keyboard.press('7'))
}

for (const { name, state, fours } of [{ name: 'one profile', state: SYNCED, fours: '6' }, { name: 'a digit profile apart from the cell profile', state: APART, fours: '9' }]) {
  describe(`Both with ${name}, injected after Start Puzzle`, { concurrency: false }, () => {
    let context, p, errors
    before(async () => {
      ;({ context, p, errors } = await openSession(browser(), script, { saved: { ...savedProfiles(state), [MODE_STORAGE_KEY]: SAVED_MODE.Both } }))
      await type(p)
    })
    after(async () => { await context?.close() })

    it('every digit and mark on a colored cell reads at 4.5:1 on it', async () => {
      assert.deepEqual(await settle(() => unreadable(p), ALL_READ), ALL_READ)
    })

    it('the button\'s chips and the active menu row show the shades the board shows', async () => {
      const inks = (selector) => p.locator(selector).first().evaluate((run) => [...run.querySelectorAll('[data-role="chip"] text')].map((t) => [t.textContent, window.getComputedStyle(t).fill]))
      await p.click(ARROW)
      const shown = [['button', await inks(BUTTON_CHIPS)], ['active menu row', await inks(`${MENU} [data-role="menu-row"] svg[data-role="chips"]`)]]
      await p.keyboard.press('Escape')
      // Each chip's digit is typed into an empty cell, so the board has the shade to compare with.
      const digits = [...new Set(shown.flatMap(([, chips]) => chips.map(([digit]) => digit)))]
      const empty = await p.evaluate(() => [].concat(Framework.app.puzzle.cells).flat(Infinity).filter((c) => !c.given && !c.value && !c.candidates.length).map((c) => [c.row, c.col]))
      for (const [i, digit] of digits.entries()) await enter(p, empty[i][0], empty[i][1], digit)
      const onBoard = async () => new Map((await readings(p)).filter((r) => r.place === 'entered' && r.on).map((r) => [r.digit, `rgb(${r.fill.join(', ')})`]))
      const want = shown.map(([name, chips]) => [name, chips])
      assert.deepEqual(await settle(async () => { const board = await onBoard(); return shown.map(([name, chips]) => [name, chips.map(([digit]) => [digit, board.get(digit)])]) }, want), want)
    })

    it('in Digit the digits are back on today\'s shades, and Both darkens them again', async () => {
      await modeTo(p, 'Digit')
      const today = [await shadeOn(p, fours)]
      assert.deepEqual(await settle(allFillsOn(p, 'entered', '4'), today), today)
      await modeTo(p, 'Both')
      assert.deepEqual(await settle(() => unreadable(p), ALL_READ), ALL_READ)
    })

    it('no uncaught page errors', () => {
      assert.deepEqual(errors, [])
    })
  })
}

describe('Both on a puzzle\'s own palette, injected after Start Puzzle', { concurrency: false }, () => {
  const PINK = 'rgb(255, 214, 230)'
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: { ...savedProfiles(SYNCED), [MODE_STORAGE_KEY]: SAVED_MODE.Both } }))
    await type(p)
  })
  after(async () => { await context?.close() })

  it('a palette changed on the page gives shades that read on its colors', async () => {
    await p.evaluate((pink) => {
      const palette = JSON.parse(JSON.stringify(Framework.app.tools.colour.palette))
      palette.colors['6'] = pink
      Framework.app.tools.colour.savePalette(palette)
    }, PINK)
    await reloadSession(p, script)
    assert.equal(await paletteColorOn(p, '6'), PINK)
    assert.deepEqual(await settle(() => unreadable(p), ALL_READ), ALL_READ)
  })

  it('no uncaught page errors', () => {
    assert.deepEqual(errors, [])
  })
})
