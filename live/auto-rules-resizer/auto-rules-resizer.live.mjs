// The recorded puzzle has no rules, so each page is given some through SudokuPad's own showMetaInfoUI, as a loaded puzzle gets them.
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BOTTOM_ROW } from '../../lib/bottom-row.js'
import { STATUS_ERROR_COLOR } from '../../lib/settings-dialog.js'
import { addPage, addScripts, openWith, scriptSource, chromiumOnly, IS_FIREFOX, useBrowser } from '../session.mjs'
import { undoDepth } from '../board.mjs'
import { closePauseDialog, loadInPlace, pauseGame } from '../puzzles.mjs'
import { RULES_TEXT } from '../fuzz/puzzle-set.mjs'
import { clickLeftEdge, openPenTool } from '../pen.mjs'
import { settle, SETTLE_MS, stable } from '../settle.mjs'
import { closeDialogWith, dialogButton, openScriptDialog, paste, openSettings, openSettingsDialog, STATUS, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { CORNER, FONT_BAR, FONT_BUTTON, isGrayed, MAX_HEIGHT_INPUT, MAX_WIDTH_INPUT, refusalUnder, STYLE } from './auto-rules-resizer-fixtures.mjs'
import { UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { headerVersion } from '../../userscript-header.js'
import { collectWarnings } from '../page.mjs'

const SCRIPT_FILE = 'auto-rules-resizer.user.js'
const script = scriptSource(SCRIPT_FILE)

// Three lines at SudokuPad's own width in a 1920 x 1080 window.
const RULES = 'Normal sudoku rules apply. Digits along an arrow sum to the digit in its circle. Cells separated by a white dot contain consecutive digits.'
const LANDSCAPE = { width: 1920, height: 1080 }
const SMALLER = { width: 1600, height: 900 }
const LAPTOP = { width: 1366, height: 768 }
// Too long for SudokuPad's own size at its own width, so the fit widens the pane.
const LONG_RULES = Array(8).fill(RULES).join(' ')
// No width the window allows stops the scroll.
const VERY_LONG_RULES = Array(40).fill(RULES).join(' ')
// Needs more than 500 css px of width at SudokuPad's own size.
const WIDE_RULES = Array(12).fill(RULES).join(' ')
// At SudokuPad's own width the fit lands on a font between SudokuPad's and the 150% cap.
const FILLING_RULES = Array(5).fill(RULES).join(' ')
/** @type {(count: number) => string} */
const ruleLines = (count) => Array(count).fill(RULES).join('\n')
const MAX_WIDTH_KEY = 'AutoRulesResizer_maxWidth'
const MAX_HEIGHT_KEY = 'AutoRulesResizer_maxHeight'
// SudokuPad's own rules font is 1.1rem.
const SUDOKUPAD_FONT_PX = 17.6
const MIN_FONT_PX = SUDOKUPAD_FONT_PX * 0.7
const MAX_FONT_PX = SUDOKUPAD_FONT_PX * 1.5
const EDGE_PX = 8
// The script's own threshold below which a pane hyphenates automatically.
const NARROW_PANE_PX = 360
// The script's least pane width.
const MIN_WIDTH_PX = 240
const PORTRAIT = { width: 800, height: 1100 }
const WARNING = /^auto-rules-resizer: /
const REFUSED_BORDER = `rgb(${STATUS_ERROR_COLOR.slice(1).match(/../g).map((hex) => parseInt(hex, 16)).join(', ')})`

const browser = useBrowser()

/**
 * @param {{ width: number, height: number }} viewport
 * @param {((p: import('../session.mjs').Page) => unknown) | null} [seed]
 * @param {string} [rules]
 * @param {{ expectedSkips?: RegExp[], permissions?: string[] }} [options]
 */
async function rulesPage (viewport, seed, rules = RULES, { expectedSkips, permissions } = {}) {
  const opened = await openWith(browser(), [], { contextOptions: { viewport, permissions }, expectedSkips })
  await opened.p.evaluate((rules) => {
    Framework.app.showMetaInfoUI({ title: 'Arrows and dots', author: 'Tester', rules })
    Framework.app.resize()
  }, rules)
  if (seed) await seed(opened.p)
  return opened
}

const inject = async (p, /** @type {import('../session.mjs').Script[]} */ scripts = [SCRIPT_FILE]) => {
  await addScripts(p, scripts)
  await p.locator(STYLE).waitFor({ state: 'attached' })
}

// `middle` scrolls the break's line until its middle is under the probe: between two lines the probe could answer either.
const topOffset = (p, { middle = false } = {}) => p.evaluate((middle) => {
  const rules = /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
  const r = rules.getBoundingClientRect()
  const style = window.getComputedStyle(rules)
  const probe = r.top + rules.clientTop + parseFloat(style.paddingTop) + 2
  const at = document.caretPositionFromPoint(r.left + parseFloat(style.paddingLeft) + 2, probe)
  if (middle) {
    const line = /** @type {Element} */ (at.offsetNode.childNodes[at.offset]).getBoundingClientRect()
    rules.scrollTop += (line.top + line.height / 2 - probe) / (r.height / rules.offsetHeight)
  }
  return { offset: at.offset, onPane: at.offsetNode === rules, inPane: rules.contains(at.offsetNode) }
}, middle)

// Firefox rounds a computed font size to 10 significant bits, so 17.6 reads 17.59375 there: a size within 1/64 px of a whole px from one of SudokuPad's three is that size.
const asExpected = (/** @type {number} */ px) => {
  for (const base of [SUDOKUPAD_FONT_PX, MIN_FONT_PX, MAX_FONT_PX]) {
    const steps = Math.round(px - base)
    if (Math.abs(px - base - steps) < 1 / 64) return Math.round((base + steps) * 100) / 100
  }
  return px
}

const pane = (p) => p.evaluate(() => {
  const rules = /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
  const r = rules.getBoundingClientRect()
  return {
    font: parseFloat(window.getComputedStyle(rules).fontSize),
    inlineFont: rules.style.fontSize,
    left: Math.round(r.left),
    right: Math.round(r.right),
    top: Math.round(r.top),
    bottom: Math.round(r.bottom),
    height: Math.round(r.height),
    width: Math.round(r.width),
    cssWidth: rules.offsetWidth,
    cssHeight: rules.offsetHeight,
    scrolls: rules.scrollHeight > rules.clientHeight
  }
}).then((at) => ({ ...at, font: asExpected(at.font) }))
const scrolledTo = (p) => p.evaluate(() => Math.round(document.querySelector('.puzzle-rules').scrollTop))
const fontPx = async (p) => (await pane(p)).font
const controlsMoved = (p) => p.evaluate(() => document.getElementById('controls').style.translate)
const column = (p) => p.evaluate(() => {
  const r = document.getElementById('controls').getBoundingClientRect()
  return { top: Math.round(r.top), bottom: Math.round(r.bottom) }
})
const boardRight = (p) => p.evaluate(() => document.getElementById('board').getBoundingClientRect().right)
const hoverPane = async (p) => {
  const now = await pane(p)
  await p.mouse.move((now.left + now.right) / 2, (now.top + now.bottom) / 2)
}
async function clickFont (p, step) {
  await hoverPane(p)
  await p.locator(FONT_BAR).waitFor({ state: 'visible' })
  await p.locator(FONT_BUTTON(step)).click()
}

// A mouse click at the button's place, grayed or not: Playwright's own click waits for the button to be enabled.
async function pressFont (p, step) {
  await hoverPane(p)
  await p.locator(FONT_BAR).waitFor({ state: 'visible' })
  const box = await p.locator(FONT_BUTTON(step)).boundingBox()
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

const grayed = (p) => Promise.all([-1, 1].map((step) => isGrayed(p, FONT_BUTTON(step))))

async function dragCorner (p, corner, dx, dy, midDrag) {
  const now = await pane(p)
  await p.mouse.move((now.left + now.right) / 2, (now.top + now.bottom) / 2)
  await p.locator(CORNER(corner)).waitFor({ state: 'visible' })
  const box = await p.locator(CORNER(corner)).boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + dx, y + dy, { steps: 8 })
  await midDrag?.()
  await p.mouse.up()
}

const controlBoxes = (p) => p.evaluate(([bar, ur, dl]) => {
  const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }
  const rules = /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
  const r = rules.getBoundingClientRect()
  const scale = r.height / rules.offsetHeight
  const shown = { top: r.top + rules.clientTop * scale, bottom: r.top + (rules.clientTop + rules.clientHeight) * scale }
  const range = document.createRange()
  range.selectNodeContents(rules)
  const lines = [...range.getClientRects()].filter((l) => l.width > 0)
    .map((l) => ({ left: l.left, right: l.right, top: Math.max(l.top, shown.top), bottom: Math.min(l.bottom, shown.bottom) }))
    .filter((l) => l.bottom > l.top)
  return {
    lines,
    bar: rect(document.querySelector(bar)),
    ur: rect(document.querySelector(ur)),
    dl: rect(document.querySelector(dl)),
    header: rect(document.querySelector('.puzzle-header'))
  }
}, [FONT_BAR, CORNER('ur'), CORNER('dl')])
const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

const hitArea = (p, corner) => p.evaluate((selector) => {
  const el = document.querySelector(selector)
  const r = el.getBoundingClientRect()
  const hits = []
  for (let x = Math.floor(r.left) - 40; x <= r.right + 40; x++) {
    for (let y = Math.floor(r.top) - 40; y <= r.bottom + 40; y++) {
      if (document.elementFromPoint(x + 0.5, y + 0.5) === el) hits.push([x, y])
    }
  }
  const xs = hits.map(([x]) => x)
  const ys = hits.map(([, y]) => y)
  return { left: Math.min(...xs), right: Math.max(...xs) + 1, top: Math.min(...ys), bottom: Math.max(...ys) + 1 }
}, CORNER(corner))

describe('a sideways corner drag keeps the pane\'s height and never raises its font', { concurrency: false }, () => {
  // 3 px is under the script's 4 px dead zone. Each corner's two drags cover both rooms: with no spare room the fit has widened the pane, which `dl narrower` then narrows.
  const SIDEWAYS = [
    { corner: 'ur', name: 'wider', dx: 120, drift: 3, roomName: 'no spare room below', rules: LONG_RULES },
    { corner: 'ur', name: 'narrower', dx: -120, drift: -3, roomName: 'spare room below', rules: RULES },
    { corner: 'dl', name: 'wider', dx: -200, drift: -3, roomName: 'spare room below', rules: RULES },
    { corner: 'dl', name: 'narrower', dx: 120, drift: 3, roomName: 'no spare room below', rules: LONG_RULES }
  ]
  for (const { corner, name, dx, drift, roomName, rules } of SIDEWAYS) {
    it(`${corner} ${name} by ${dx} px with ${drift} px of drift, ${roomName}`, async () => {
      const { context, p, errors } = await rulesPage(LANDSCAPE, undefined, rules)
      try {
        await inject(p)
        await settle(async () => (await fontPx(p)) > 0, true)
        const start = await stable(() => pane(p))
        await dragCorner(p, corner, dx, drift)
        const now = await stable(() => pane(p))
        assert.equal(now.width !== start.width, true, `the drag moved the width ${start.width} -> ${now.width}`)
        assert.equal(Math.abs(now.cssHeight - start.cssHeight) <= 1, true, `height ${start.cssHeight} -> ${now.cssHeight} px, font ${start.font} -> ${now.font} px`)
        assert.equal(now.font <= start.font, true, `font ${start.font} -> ${now.font} px, height ${start.cssHeight} -> ${now.cssHeight} px`)
        assert.equal(now.scrolls, false, `the text shrinks to fit: font ${start.font} -> ${now.font} px`)
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })
  }
  // Past the dead zone, in a pane that fills the height: the window leaves the drag a fraction of a px to grow by.
  for (const { name, dx, smallerPresses } of [
    { name: 'wider', dx: -100, smallerPresses: 0 },
    { name: 'narrower', dx: 60, smallerPresses: 0 },
    { name: 'wider after three presses of the small A', dx: -100, smallerPresses: 3 }
  ]) {
    it(`dl ${name} with 5 or 60 px of downward drift gives the text and the height of a straight drag, no spare room below`, async () => {
      const shownAfter = async (drift) => {
        const { context, p, errors } = await rulesPage(LAPTOP, undefined, FILLING_RULES)
        try {
          await inject(p)
          await settle(async () => (await fontPx(p)) > 0, true)
          for (let press = 0; press < smallerPresses; press++) await clickFont(p, -1)
          const start = await stable(() => pane(p))
          await dragCorner(p, 'dl', dx, drift)
          const { font, cssHeight, cssWidth, scrolls } = await stable(() => pane(p))
          assert.equal(cssWidth !== start.cssWidth, true, `the drag moved the width ${start.cssWidth} -> ${cssWidth}`)
          assert.deepEqual(errors, [])
          return { font, cssHeight, cssWidth, scrolls }
        } finally {
          await context.close()
        }
      }
      const straight = await shownAfter(0)
      assert.deepEqual(await shownAfter(5), straight, '5 px of drift')
      assert.deepEqual(await shownAfter(60), straight, '60 px of drift')
    })
  }
  const cappedAt200 = (page) => page.evaluate((key) => Framework.setData(key, { v: 0, data: 200 }), MAX_HEIGHT_KEY)
  for (const { corner, dy } of [{ corner: 'ur', dy: -80 }, { corner: 'dl', dy: 80 }]) {
    it(`${corner} dragged ${dy} px vertically still grows the pane`, async () => {
      const { context, p, errors } = await rulesPage(LANDSCAPE, cappedAt200, FILLING_RULES)
      try {
        await inject(p)
        await settle(async () => (await fontPx(p)) > 0, true)
        const start = await stable(() => pane(p))
        await dragCorner(p, corner, 0, dy)
        const now = await stable(() => pane(p))
        assert.equal(now.cssHeight > start.cssHeight + 1, true, `height ${start.cssHeight} -> ${now.cssHeight} px`)
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })
  }
})

// The fuzz's seed 1335312343: its long rules, widened to the window's edge at 1200 px, then the dl corner shrunk by 241 px. With Auto Color Cells' button the
// controls column is wider than the shrunk pane, and the shrink moved it past the window's edge, the button's arrow half off the page.
describe('a dl corner drag that shrinks a pane at the window\'s edge', { concurrency: false }, () => {
  const window = { width: 1200, height: 900 }
  const columnRight = (p) => p.evaluate(() => document.getElementById('controls').getBoundingClientRect().right)
  it('narrows the pane and keeps the column 8 px inside the window at the most, with Auto Color Cells\' button in the column', async () => {
    const { context, p, errors } = await rulesPage(window, undefined, RULES_TEXT)
    try {
      await inject(p, [SCRIPT_FILE, 'auto-color-cells.user.js'])
      await settle(async () => (await fontPx(p)) > 0, true)
      const start = await stable(() => pane(p))
      await dragCorner(p, 'dl', 241, 0)
      const now = await stable(() => pane(p))
      const right = await stable(() => columnRight(p))
      assert.equal(now.width < start.width, true, `the drag narrowed the pane ${start.width} -> ${now.width}`)
      assert.equal(right <= window.width - EDGE_PX, true, `the controls column ends at ${right} px of a ${window.width} px window`)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})

it('a dl corner dragged far past the least width stops the pane there, its right edge where it was', async () => {
  const { context, p, errors } = await rulesPage(LANDSCAPE, undefined, LONG_RULES)
  try {
    await inject(p)
    await settle(async () => (await fontPx(p)) > 0, true)
    const start = await stable(() => pane(p))
    await dragCorner(p, 'dl', 700, 0)
    const now = await stable(() => pane(p))
    assert.equal(Math.abs(now.cssWidth - MIN_WIDTH_PX) <= 1, true, `the pane is ${now.cssWidth} css px wide, the least is ${MIN_WIDTH_PX}`)
    assert.equal(Math.abs(now.right - start.right) <= 1, true, `the pane's right edge ${start.right} -> ${now.right}`)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

// The fuzz's seed 1198984770: the ur corner dragged down and the small A pressed, on shorter rules than the seed's own, which start at the smallest text now, where a press changes nothing. Each press shortens the fitted pane the shrink is taken from, until the
// pane's floor holds it taller than the shrink asks; the column kept the whole move and ended below the window's bottom, so the button's menu never opened.
describe('a ur corner drag that shrinks a pane, then the small A, with Auto Color Cells\'s button in the column', { concurrency: false }, () => {
  const window = { width: 1200, height: 900 }
  it('keeps the column inside the window, and the button\'s arrow opens the menu', async () => {
    const { context, p, errors } = await rulesPage(window, undefined, Array(3).fill(RULES).join(' '))
    try {
      await inject(p, [SCRIPT_FILE, 'auto-color-cells.user.js'])
      await settle(async () => (await fontPx(p)) > 0, true)
      await dragCorner(p, 'ur', 0, 180)
      const start = await stable(() => pane(p))
      for (let i = 0; i < 6; i++) await pressFont(p, -1)
      assert.equal((await stable(() => pane(p))).cssHeight < start.cssHeight, true, 'the presses shortened the pane')
      const bottom = await stable(() => column(p).then((c) => c.bottom))
      assert.equal(bottom <= window.height, true, `the controls column ends at ${bottom} px of a ${window.height} px window`)
      await p.click('#control-colorbydigit [data-role="menu"]', { timeout: 2000 })
      await p.locator('#color-by-digit-menu').waitFor({ state: 'visible', timeout: 2000 })
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})

// The bottom row of these four is a line shorter with UI Tweaks' Hide Select on.
const ROW_SCRIPTS = [SCRIPT_FILE, 'ui-tweaks.user.js', 'auto-color-cells.user.js', 'adjustable-grid-labels.user.js']
const lowestButton = (p) => p.evaluate(() => Math.round(Math.max(...[...document.querySelectorAll('#controls button')].map((b) => b.getBoundingClientRect().bottom))))
const rowHeight = (p) => p.evaluate((row) => /** @type {HTMLElement} */ (document.querySelector(row)).offsetHeight, BOTTOM_ROW)
const hideSelect = async (p, hidden) => {
  await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
  await paste(p, JSON.stringify({ UiTweaks_hideSelect: hidden }))
  await closeDialogWith(p, 'Cancel', UI_TWEAKS_DIALOG)
}
const ROW_WINDOW = { width: 1200, height: 900 }
const rowPage = async (rules) => {
  const { context, p, errors } = await rulesPage(ROW_WINDOW, undefined, rules, { permissions: IS_FIREFOX ? undefined : ['clipboard-read', 'clipboard-write'] })
  await inject(p, ROW_SCRIPTS)
  await settle(async () => (await fontPx(p)) > 0, true)
  await hideSelect(p, true)
  await stable(() => pane(p))
  return { context, p, errors }
}
const assertButtonsInside = async (p) => {
  const bottom = await lowestButton(p)
  assert.equal(bottom <= ROW_WINDOW.height, true, `the lowest button ends at ${bottom} px of a ${ROW_WINDOW.height} px window`)
}

// The fuzz's seed 141625782 (#1609): the bottom row grows by a line after the fit, and the lowest buttons went off the window's bottom until something else refitted the pane.
describe('the bottom row changes, with UI Tweaks\' Hide Select on at the start', { concurrency: false }, () => {
  let context, p, errors
  beforeEach(async () => {
    ;({ context, p, errors } = await rowPage(RULES_TEXT))
  })
  afterEach(async () => { await context.close() })

  const showSelect = async () => {
    const row = await rowHeight(p)
    await hideSelect(p, false)
    await stable(() => pane(p))
    assert.equal(await rowHeight(p) > row, true, `the row grew a line: ${row} -> ${await rowHeight(p)} css px`)
  }

  it('Hide Select turned off after the large A leaves every button inside the window', async () => {
    await clickFont(p, 1)
    await stable(() => pane(p))
    await showSelect()
    await assertButtonsInside(p)
    assert.deepEqual(errors, [])
  })

  it('the same holds for a pane dragged by hand, and Hide Select turned on again gives the drag back', async () => {
    await dragCorner(p, 'dl', -60, 60)
    const dragged = await stable(() => pane(p))
    await showSelect()
    await assertButtonsInside(p)
    await hideSelect(p, true)
    assert.deepEqual(await stable(() => pane(p)), dragged)
    assert.deepEqual(errors, [])
  })

  // Every fit clears and writes the pane's inline styles, and nothing else does. The two counts of 0 are "nothing happened" checks: `stable` holds a count for STABLE_MS (300 ms), and a refit would come after the script's 100 ms.
  it('a change that keeps the row\'s height refits nothing, and a line more refits the pane once', async () => {
    await p.evaluate(() => {
      const seen = /** @type {any} */ (globalThis)
      seen.__fits = 0
      new globalThis.MutationObserver(() => { seen.__fits++ }).observe(document.querySelector('.puzzle-rules'), { attributes: true, attributeFilter: ['style'] })
    })
    const fits = () => p.evaluate(() => /** @type {any} */ (globalThis).__fits)
    const row = await rowHeight(p)
    await p.evaluate(() => { /** @type {HTMLElement} */ (document.querySelector('#control-undo')).style.display = 'none' })
    assert.equal(await stable(fits), 0, 'fits after a button went from a row that stays one line')
    assert.equal(await rowHeight(p), row, 'the row kept its height')
    await p.evaluate((selectors) => {
      const [undo, row] = /** @type {HTMLElement[]} */ (selectors.map((selector) => document.querySelector(selector)))
      undo.style.display = ''
      row.style.paddingBottom = '1px'
    }, ['#control-undo', BOTTOM_ROW])
    assert.equal(await stable(fits), 0, 'fits after the row grew 1 px, as rounding can make it')
    await showSelect()
    assert.equal(await stable(fits), 1, 'fits after the row grew a line')
    assert.deepEqual(errors, [])
  })
})

// SudokuPad's own layout sets the controls' scale, which decides the text size (#2318).
describe('the bottom row gains and loses a line, with UI Tweaks\' Hide Select on at the start', { concurrency: false }, () => {
  for (const count of [14, 18]) {
    it(`gives the layout a resize gives, every button inside the window, with ${count} rules`, async () => {
      const { context, p, errors } = await rowPage(ruleLines(count))
      try {
        const layout = async () => ({ ...await pane(p), column: await column(p) })
        const resized = async () => {
          await p.setViewportSize({ ...ROW_WINDOW, height: ROW_WINDOW.height - 1 })
          await stable(layout)
          await p.setViewportSize(ROW_WINDOW)
          return stable(layout)
        }
        await resized()
        let before = await rowHeight(p)
        for (const hidden of [false, true]) {
          await hideSelect(p, hidden)
          const changed = await stable(layout)
          const row = await rowHeight(p)
          assert.equal(hidden ? row < before : row > before, true, `the row changed by a line: ${before} -> ${row} css px`)
          before = row
          await assertButtonsInside(p)
          assert.deepEqual(changed, await resized(), `Hide Select ${hidden ? 'on' : 'off'}: right after, and after a resize`)
        }
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })
  }
})

// A dialog's overlay covers the pane, so no line is found at its top (#2313).
describe('scrolled rules when the layout changes under an open dialog', { concurrency: false }, () => {
  const SCROLLED_PX = 250
  let context, p, errors
  beforeEach(async () => {
    ;({ context, p, errors } = await rulesPage(LAPTOP, undefined, ruleLines(30)))
    await inject(p)
    await stable(() => pane(p))
    await p.evaluate((top) => { document.querySelector('.puzzle-rules').scrollTop = top }, SCROLLED_PX)
    assert.equal(await stable(() => scrolledTo(p)), SCROLLED_PX)
  })
  afterEach(async () => { await context.close() })

  // Firefox rounds a scroll to the screen's own px, which can be one off.
  const assertHeld = async () => {
    const at = await stable(() => scrolledTo(p))
    assert.equal(Math.abs(at - SCROLLED_PX) <= 1, true, `scrolled to ${at} px, and to ${SCROLLED_PX} px before`)
  }

  it('stay where they were when a tool is switched in SudokuPad\'s settings', async () => {
    await openSettingsDialog(p)
    await p.locator('.dialog label[for="toolpen"]').evaluate((/** @type {HTMLElement} */ label) => label.click())
    await p.locator('#control-pen').waitFor({ state: 'visible' })
    await dialogButton(p, 'Back').click()
    await p.locator('.dialog').waitFor({ state: 'detached' })
    await assertHeld()
    assert.deepEqual(errors, [])
  })

  it('stay where they were when the window is made lower while paused', async () => {
    const before = await column(p)
    await pauseGame(p)
    await p.setViewportSize({ ...LAPTOP, height: LAPTOP.height - 28 })
    assert.notDeepEqual(await stable(() => column(p)), before, 'the lower window changed the layout')
    await closePauseDialog(p, 'Resume')
    await assertHeld()
    assert.deepEqual(errors, [])
  })
})

describe('a landscape window, long rules: what the pane\'s controls cover and how its lines break', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await rulesPage(LANDSCAPE, null, LONG_RULES))
    await inject(p)
    await settle(async () => (await pane(p)).scrolls, false)
    await hoverPane(p)
    await p.locator(FONT_BAR).waitFor({ state: 'visible' })
  })
  after(async () => { await context.close() })

  it('while the pane is hovered, no drag corner overlaps a line of the rules', async () => {
    const { lines, ur, dl } = await controlBoxes(p)
    assert.equal(lines.length > 3, true, `${lines.length} line boxes`)
    assert.deepEqual(lines.filter((l) => overlap(l, ur) || overlap(l, dl)), [], `corners ${JSON.stringify({ ur, dl })}`)
  })

  it('the font bar overlaps neither the title ribbon nor a line of the rules', async () => {
    const { lines, bar, header } = await controlBoxes(p)
    assert.equal(overlap(bar, header), false, JSON.stringify({ bar, header }))
    assert.deepEqual(lines.filter((l) => overlap(l, bar)), [], JSON.stringify(bar))
  })

  it('each corner takes a press over at least 24 x 24 px, none of it on a line of the rules or the title ribbon', async () => {
    const { lines, header } = await controlBoxes(p)
    for (const corner of ['ur', 'dl']) {
      const hit = await hitArea(p, corner)
      assert.equal(hit.right - hit.left >= 24 && hit.bottom - hit.top >= 24, true, `${corner} takes a press over ${JSON.stringify(hit)}`)
      assert.equal(overlap(hit, header), false, `${corner} ${JSON.stringify({ hit, header })}`)
      assert.deepEqual(lines.filter((l) => overlap(l, hit)), [], `${corner} ${JSON.stringify(hit)}`)
    }
  })

  it('the A buttons are styled as SudokuPad\'s buttons: its face, border and purple label', async () => {
    const looks = await p.evaluate((bar) => [...document.querySelectorAll(`${bar} button`)].map((button) => {
      const s = window.getComputedStyle(button)
      return { color: s.color, border: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`, background: s.backgroundColor }
    }), FONT_BAR)
    const own = await p.evaluate(() => {
      const s = window.getComputedStyle(document.querySelector('#controls button[data-control="undo"]'))
      return { color: s.color, border: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`, background: s.backgroundColor }
    })
    assert.deepEqual(looks, [own, own])
  })

  it('no line of the rules ends in a split word', async () => {
    const split = await p.evaluate(() => {
      const rules = document.querySelector('.puzzle-rules')
      const walker = document.createTreeWalker(rules, 4) // 4 is NodeFilter.SHOW_TEXT
      const chars = []
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (let i = 0; i < /** @type {Text} */ (node).length; i++) {
          const range = document.createRange()
          range.setStart(node, i)
          range.setEnd(node, i + 1)
          const r = range.getClientRects()[0]
          if (r) chars.push({ c: /** @type {Text} */ (node).data[i], top: Math.round(r.top) })
        }
      }
      return chars.slice(1).filter((ch, i) => ch.top > chars[i].top && /\S/.test(ch.c) && /\S/.test(chars[i].c)).length
    })
    assert.equal(split, 0, `${split} lines break inside a word`)
  })
})

// SudokuPad scales the controls column, the pane's padding with it, to the window: about 0.56 here, the tightest. The bar keeps its size.
describe('the font bar and the first line of the rules, in a small window', { concurrency: false }, () => {
  for (const [kind, rules, scrolls] of /** @type {[kind: string, rules: string, scrolls: boolean][]} */ ([['rules that fit', LONG_RULES, false], ['rules that scroll', VERY_LONG_RULES, true]])) {
    it(`${kind}: a gap of 1 px or more, the bar clear of the title ribbon, and the drag corners clear of every line`, async () => {
      const { context, p, errors } = await rulesPage({ width: 1000, height: 600 }, null, rules)
      try {
        await inject(p)
        await stable(() => pane(p))
        assert.equal((await pane(p)).scrolls, scrolls, 'scrolls')
        await hoverPane(p)
        await p.locator(FONT_BAR).waitFor({ state: 'visible' })
        const { lines, bar, header, ur, dl } = await controlBoxes(p)
        const gap = Math.min(...lines.map((l) => l.top)) - bar.bottom
        assert.equal(gap >= 0.95, true, `${gap} px between the bar and the first line (a layout position is a 64th of a px)`)
        assert.equal(overlap(bar, header), false, JSON.stringify({ bar, header }))
        assert.deepEqual(lines.filter((l) => overlap(l, ur) || overlap(l, dl)), [], JSON.stringify({ ur, dl }))
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })
  }
})

describe('the two A buttons', { concurrency: false }, () => {
  const look = (p) => p.evaluate((buttons) => buttons.map((selector) => {
    const el = /** @type {HTMLElement} */ (document.querySelector(selector))
    const r = el.getBoundingClientRect()
    const style = window.getComputedStyle(el)
    return { text: el.textContent, left: r.left, width: r.width, height: r.height, type: parseFloat(style.fontSize), opacity: parseFloat(style.opacity), cursor: style.cursor }
  }), [FONT_BUTTON(-1), FONT_BUTTON(1)])
  const saved = (p) => p.evaluate(() => Object.keys(window.localStorage).filter((key) => key.includes('AutoRulesResizer_sizing_')).map((key) => window.localStorage.getItem(key)))

  it('read as a small A and a large A, the small one first, each at least 24 px each way', async () => {
    const { context, p, errors } = await rulesPage(LANDSCAPE, null, FILLING_RULES)
    try {
      await inject(p)
      await stable(() => pane(p))
      await hoverPane(p)
      await p.locator(FONT_BAR).waitFor({ state: 'visible' })
      const [small, large] = await look(p)
      assert.deepEqual([small.text, large.text], ['A', 'A'])
      assert.equal(small.left < large.left, true, `small at ${small.left}, large at ${large.left}`)
      assert.equal(large.type >= small.type + 4, true, `type ${small.type} and ${large.type} px`)
      for (const button of [small, large]) assert.equal(button.width >= 24 && button.height >= 24, true, `${button.width} x ${button.height} px`)
      assert.deepEqual(await grayed(p), [false, false], 'between the floor and the cap neither is grayed')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })

  it('on short rules the large A grays once the font is at 150%, and a press on it leaves the page as it was', async () => {
    const { context, p, errors } = await rulesPage(LANDSCAPE)
    try {
      await inject(p)
      await stable(() => pane(p))
      await clickFont(p, 1)
      assert.deepEqual(await settle(() => grayed(p), [false, true]), [false, true])
      assert.equal(Math.abs(await fontPx(p) - MAX_FONT_PX) < 0.01, true, `font ${await fontPx(p)}`)
      const [small, large] = await look(p)
      assert.equal(large.opacity < 0.6 && small.opacity === 1, true, `opacity ${small.opacity} and ${large.opacity}`)
      assert.equal(large.cursor, 'default')
      const before = { font: await fontPx(p), saved: await saved(p), depth: await undoDepth(p) }
      await pressFont(p, 1)
      assert.deepEqual({ font: await fontPx(p), saved: await saved(p), depth: await undoDepth(p) }, before)
      await clickFont(p, -1)
      assert.deepEqual(await settle(() => grayed(p), [false, false]), [false, false], 'off the cap, the large A is back')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })

  it('on rules that scroll the small A is grayed from the start, and a larger font brings it back', async () => {
    const { context, p, errors } = await rulesPage(LANDSCAPE, null, VERY_LONG_RULES)
    try {
      await inject(p)
      assert.deepEqual(await settle(() => grayed(p), [true, false]), [true, false])
      await pressFont(p, -1)
      assert.deepEqual(await saved(p), [])
      await clickFont(p, 1)
      assert.deepEqual(await settle(() => grayed(p), [false, false]), [false, false])
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})

describe('a pane that scrolls, scrolled partway: what the pane\'s controls cover', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await rulesPage(LANDSCAPE, null, VERY_LONG_RULES))
    await inject(p)
    await stable(() => pane(p))
    assert.equal((await pane(p)).scrolls, true)
    await p.evaluate(() => {
      const rules = document.querySelector('.puzzle-rules')
      rules.scrollTop = Math.round((rules.scrollHeight - rules.clientHeight) / 2)
    })
    await hoverPane(p)
    await p.locator(FONT_BAR).waitFor({ state: 'visible' })
  })
  after(async () => { await context.close() })

  it('no shown line of the rules passes under the font bar, a drag corner or a corner\'s hit area', async () => {
    const { lines, bar, ur, dl } = await controlBoxes(p)
    assert.equal(lines.length > 3, true, `${lines.length} line boxes`)
    const controls = { bar, ur, dl, urHit: await hitArea(p, 'ur'), dlHit: await hitArea(p, 'dl') }
    for (const [name, box] of Object.entries(controls)) {
      assert.deepEqual(lines.filter((l) => overlap(l, box)), [], `${name} ${JSON.stringify(box)}`)
    }
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('a landscape window, short rules: automatic hyphens follow the pane\'s width', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await rulesPage(LANDSCAPE, null, RULES))
    await inject(p)
    await settle(() => p.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules')).style.hyphens !== ''), true)
  })
  after(async () => { await context.close() })

  const hyphensAndWidth = () => p.evaluate(() => {
    const rules = /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
    return { hyphens: window.getComputedStyle(rules).hyphens, width: rules.offsetWidth }
  })

  it('a pane dragged narrower than the threshold hyphenates, and one dragged back wide stops', async () => {
    const wide = await hyphensAndWidth()
    assert.equal(wide.width >= NARROW_PANE_PX, true, `a ${wide.width} px pane is wide`)
    assert.equal(wide.hyphens, 'manual')
    await dragCorner(p, 'dl', 250, 0)
    const narrow = await stable(hyphensAndWidth)
    assert.equal(narrow.width < NARROW_PANE_PX, true, `a ${narrow.width} px pane is narrow`)
    assert.equal(narrow.hyphens, 'auto')
    await dragCorner(p, 'dl', -250, 0)
    const back = await stable(hyphensAndWidth)
    assert.equal(back.width >= NARROW_PANE_PX, true, `a ${back.width} px pane is wide again`)
    assert.equal(back.hyphens, 'manual')
  })
})

describe('a landscape window, rules that fill the pane at SudokuPad\'s width', { concurrency: false }, () => {
  let context, p, errors, own

  before(async () => {
    ;({ context, p, errors } = await rulesPage(LANDSCAPE, null, FILLING_RULES))
    own = await pane(p)
    await inject(p)
  })
  after(async () => { await context.close() })

  it('the rules keep SudokuPad\'s width and get a larger font, with no scrolling', async () => {
    assert.equal(own.font, SUDOKUPAD_FONT_PX, 'SudokuPad\'s own font, before the script')
    const fitted = await settle(async () => (await fontPx(p)) > own.font, true)
    assert.equal(fitted, true, `font ${await fontPx(p)} after the fit`)
    const now = await pane(p)
    assert.equal(now.width, own.width, 'SudokuPad\'s width')
    assert.equal(now.font <= MAX_FONT_PX, true, `font ${now.font}, at most 150% of SudokuPad's`)
    assert.equal(now.scrolls, false)
  })

  it('the large A widens the pane when the bigger font would scroll, and the small A back to the fit narrows it again', async () => {
    const auto = await fontPx(p)
    await clickFont(p, 1)
    assert.equal(await settle(() => fontPx(p), auto + 1), auto + 1, 'large A')
    const wider = await pane(p)
    assert.equal(wider.width > own.width, true, `width ${own.width} -> ${wider.width}`)
    assert.equal(wider.scrolls, false)
    assert.equal(await p.locator(FONT_BAR).isVisible(), true, 'the bar stays under the pointer while the pane widens')
    await clickFont(p, -1)
    await clickFont(p, -1)
    assert.equal(await settle(() => fontPx(p), auto - 1), auto - 1, 'small A twice')
    assert.equal(await settle(async () => (await pane(p)).width, own.width), own.width, 'no longer wider than SudokuPad\'s own')
    await clickFont(p, 1)
  })

  it('the A buttons move the font one px a press from the automatic size, and the small A goes below SudokuPad\'s own', async () => {
    const auto = await fontPx(p)
    await clickFont(p, 1)
    assert.equal(await settle(() => fontPx(p), auto + 1), auto + 1, 'large A')
    const downs = Math.ceil(auto - own.font) + 2
    for (let i = 0; i < downs; i++) await clickFont(p, -1)
    const low = auto + 1 - downs
    assert.equal(await settle(() => fontPx(p), low), low, `small A ${downs} times`)
    assert.equal(low < own.font, true, `${low} is below SudokuPad's ${own.font}`)
    for (let i = 0; i < downs - 1; i++) await clickFont(p, 1)
    assert.equal(await settle(() => fontPx(p), auto), auto, 'back to the automatic size')
  })

  it('the font bar shows only while the pointer is over the pane or the bar, and stays shown on the way up to it', async () => {
    await p.mouse.move(200, 500)
    assert.equal(await settle(() => p.locator(FONT_BAR).isVisible(), false), false, 'pointer on the board')
    await hoverPane(p)
    assert.equal(await settle(() => p.locator(FONT_BAR).isVisible(), true), true, 'pointer on the pane')
    const bar = await p.locator(FONT_BAR).boundingBox()
    const seen = []
    await p.mouse.move(bar.x + 4, bar.y + bar.height / 2, { steps: 12 })
    seen.push(await p.locator(FONT_BAR).isVisible())
    await p.mouse.move(bar.x + 4, bar.y + 2)
    seen.push(await p.locator(FONT_BAR).isVisible())
    assert.deepEqual(seen, [true, true], 'pointer moved onto the bar')
    await p.mouse.move(200, 500)
    assert.equal(await settle(() => p.locator(FONT_BAR).isVisible(), false), false, 'pointer back on the board')
  })

  it('the drag corners show only while the pointer is over the rules pane', async () => {
    const shown = () => Promise.all(['ur', 'dl'].map((c) => p.locator(CORNER(c)).isVisible()))
    await p.mouse.move(200, 500)
    assert.deepEqual(await settle(shown, [false, false]), [false, false], 'pointer on the board')
    const now = await pane(p)
    await p.mouse.move((now.left + now.right) / 2, (now.top + now.bottom) / 2)
    assert.deepEqual(await settle(shown, [true, true]), [true, true], 'pointer on the pane')
  })

  it('the top-right corner grows the pane up and moves the controls up with it', async () => {
    const start = await pane(p)
    const lift = parseFloat((await controlsMoved(p)).split(' ')[1]) || 0
    await dragCorner(p, 'ur', 0, -30)
    assert.equal(await settle(() => controlsMoved(p), `0px ${lift - 30}px`), `0px ${lift - 30}px`)
    const now = await pane(p)
    assert.equal(now.top, start.top - 30)
    assert.equal(now.right, start.right, 'a top-right drag straight up grows no wider')
  })

  it('the bottom-left corner grows the pane left, and stops at the board', async () => {
    const start = await pane(p)
    const edge = await boardRight(p)
    await dragCorner(p, 'dl', -400, 0)
    const now = await stable(() => pane(p))
    assert.equal(now.left < start.left, true, `left ${start.left} -> ${now.left}`)
    assert.equal(now.left >= Math.floor(edge), true, `left ${now.left} is clear of the board's right edge ${edge}`)
    assert.equal(now.width > start.width, true, `width ${start.width} -> ${now.width}`)
    assert.equal(now.scrolls, false)
  })

  it('a corner dragged far past the window stops with the controls column inside it', async () => {
    await dragCorner(p, 'dl', 0, 900)
    const down = await stable(() => column(p))
    assert.equal(down.bottom <= LANDSCAPE.height, true, `column bottom ${down.bottom} in a ${LANDSCAPE.height} px window`)
    await dragCorner(p, 'dl', 0, -900)
    await dragCorner(p, 'ur', 0, -2000)
    const up = await stable(() => column(p))
    assert.equal(up.top, 0, 'the column stops at the window\'s top')
  })

  it('a drag made in a larger window is cut back to a smaller one', async () => {
    await dragCorner(p, 'ur', 0, -2000)
    await dragCorner(p, 'dl', -400, 0)
    assert.equal((await stable(() => column(p))).top, 0, 'the drag put the column at the window\'s top')
    await p.setViewportSize(SMALLER)
    await settle(() => p.evaluate(() => window.innerHeight), SMALLER.height)
    const now = await stable(() => column(p))
    assert.equal(now.top >= 0, true, `column top ${now.top}`)
    assert.equal(now.bottom <= SMALLER.height, true, `column bottom ${now.bottom} in a ${SMALLER.height} px window`)
    const rect = await stable(() => pane(p))
    assert.equal(rect.left >= Math.floor(await boardRight(p)), true, `pane left ${rect.left} clear of the board`)
  })

  it('the corners and the bar stay shown during a corner drag with the pointer off the pane, and hide once it ends there (last: the drag resizes the pane)', async () => {
    const shown = () => Promise.all([FONT_BAR, CORNER('ur'), CORNER('dl')].map((s) => p.locator(s).isVisible()))
    await hoverPane(p)
    assert.deepEqual(await settle(shown, [true, true, true]), [true, true, true], 'pointer on the pane')
    await dragCorner(p, 'ur', -1100, 300, async () => {
      assert.deepEqual(await shown(), [true, true, true], 'mid-drag, pointer off the pane')
    })
    assert.deepEqual(await settle(shown, [false, false, false]), [false, false, false], 'drag ended off the pane')
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('a press on the left of a font button (#521)', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await rulesPage(LANDSCAPE, (p) => p.evaluate(() => Framework.setSetting('toolpen', true))))
    await openPenTool(p)
    await p.locator('.tool-pen button[data-key="1"]').click()
    await inject(p)
  })
  after(async () => { await context.close() })

  it('adds no pen mark, the box dragged to the board: the pen tool used to draw an X on the grid\'s right edge', async () => {
    // At the automatic width the bar starts more than half a cell from the grid, where a press draws nothing.
    await dragCorner(p, 'dl', -600, 0)
    await stable(() => pane(p))
    await hoverPane(p)
    await p.locator(FONT_BAR).waitFor({ state: 'visible' })
    const { added } = await clickLeftEdge(p, `${FONT_BAR} button:first-child`)
    assert.deepEqual(added, [])
  })
})

describe('rules too long for SudokuPad\'s size', { concurrency: false }, () => {
  let context, p, errors, own

  before(async () => {
    ;({ context, p, errors } = await rulesPage(LANDSCAPE, null, LONG_RULES))
    own = await pane(p)
    await inject(p)
  })
  after(async () => { await context.close() })

  it('widen the pane just enough to stop scrolling at SudokuPad\'s font size, short of the right edge', async () => {
    assert.equal(own.scrolls, true, 'scrolls in SudokuPad\'s own layout')
    const fitted = await settle(async () => (await pane(p)).scrolls, false)
    assert.equal(fitted, false, 'stopped scrolling')
    const now = await pane(p)
    assert.equal(now.font >= SUDOKUPAD_FONT_PX, true, `font ${now.font}, not under SudokuPad's own: widened before it shrank`)
    assert.equal(now.width > own.width, true, `width ${own.width} -> ${now.width}`)
    assert.equal(now.right < LANDSCAPE.width - EDGE_PX - 10, true, `right ${now.right}, short of the window's edge`)
    const scrollsNarrower = await p.evaluate((px) => {
      const rules = /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
      rules.style.width = `${px - 2}px`
      return rules.scrollHeight > rules.clientHeight
    }, now.cssWidth)
    assert.equal(scrollsNarrower, true)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

// Too long for SudokuPad's size even at the widest pane, short enough for 70% of it.
const MID_RULES = Array(24).fill(RULES).join(' ')

describe('rules that need the smaller text', { concurrency: false }, () => {
  let context, p, errors, own

  before(async () => {
    ;({ context, p, errors } = await rulesPage(LANDSCAPE, null, MID_RULES))
    own = await pane(p)
    await inject(p)
  })
  after(async () => { await context.close() })

  it('fill the height, then the width, and only then shrink the text, with no scroll bar', async () => {
    const fitted = await settle(async () => (await pane(p)).font < SUDOKUPAD_FONT_PX, true)
    assert.equal(fitted, true, `font ${(await pane(p)).font}`)
    const now = await stable(() => pane(p))
    assert.equal(now.scrolls, false, 'no scroll bar')
    assert.equal(now.font >= MIN_FONT_PX, true, `font ${now.font}, not under 70%`)
    assert.equal(now.width > own.width, true, `width ${own.width} -> ${now.width}`)
    assert.equal(now.right >= LANDSCAPE.width - EDGE_PX - 10, true, `right ${now.right}: as wide as the window allows`)
    assert.equal(now.cssHeight >= 0.85 * own.cssHeight, true, `pane ${now.cssHeight} css px tall, SudokuPad's own ${own.cssHeight}: the room is used, not given up for width`)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('the max auto width and height', { concurrency: false }, () => {
  const saved = (width, height) => (page) => page.evaluate(([w, h, wKey, hKey]) => {
    if (w) Framework.setData(wKey, w)
    if (h) Framework.setData(hKey, h)
  }, [width, height, MAX_WIDTH_KEY, MAX_HEIGHT_KEY])

  describe('saved before the script starts, as after a reload', { concurrency: false }, () => {
    let context, p, errors

    // Saved as the script saves it, so a start that skipped the envelope would read no limit.
    before(async () => {
      ;({ context, p, errors } = await rulesPage(LANDSCAPE, saved({ v: 0, data: 500 }, null), WIDE_RULES))
      await inject(p)
    })
    after(async () => { await context.close() })

    it('the automatic width stops at the max, and the text shrinks to stop the scroll', async () => {
      assert.equal(await settle(async () => (await pane(p)).cssWidth, 500), 500)
      const capped = await settle(async () => (await pane(p)).font < SUDOKUPAD_FONT_PX, true)
      assert.equal(capped, true, `font ${(await pane(p)).font}: shrunk at the capped width`)
      assert.equal((await pane(p)).scrolls, false)
    })

    it('a corner drag goes past the max width', async () => {
      await dragCorner(p, 'ur', 120, 0)
      const wider = await settle(async () => (await pane(p)).cssWidth > 500, true)
      assert.equal(wider, true, `width ${(await pane(p)).cssWidth} after the drag`)
    })

    it('the page raised no error', () => {
      assert.deepEqual(errors, [])
    })
  })

  describe('a max height under what the rules need', { concurrency: false }, () => {
    let context, p, errors

    before(async () => {
      ;({ context, p, errors } = await rulesPage(LANDSCAPE, saved(null, 112), LONG_RULES))
      await inject(p)
    })
    after(async () => { await context.close() })

    it('shrinks the font to 70% of SudokuPad\'s, no further, and holds the pane to the max', async () => {
      assert.equal(await settle(() => p.locator(FONT_BAR).count(), 1), 1)
      const now = await stable(() => pane(p))
      assert.equal(now.font, MIN_FONT_PX)
      assert.equal(now.cssHeight <= 112, true, `pane ${now.cssHeight} css px tall under a max of 112`)
    })

    it('the page raised no error', () => {
      assert.deepEqual(errors, [])
    })
  })

  describe('set in the Auto Rules Resizer dialog', { concurrency: false }, () => {
    let context, p, errors

    before(async () => {
      ;({ context, p, errors } = await rulesPage(LANDSCAPE, null, WIDE_RULES))
      await inject(p)
    })
    after(async () => { await context.close() })
    closeDialogsAFailedCaseOpens(() => p)

    // A saved limit is the data of its `{ v, data }` envelope; a limit saved bare would read undefined here.
    const data = (key) => p.evaluate((k) => { const saved = Framework.getData(k); return saved === null ? null : saved.data }, key)

    it('opens from the settings entry with both boxes empty, and typing in a box enters no digit on the board', async () => {
      await p.evaluate(() => { const a = Framework.app; a.deselect(); a.select(a.grid.getCell(0, 2)) })
      const entry = (await openSettings(p)).locator('button').filter({ hasText: 'Auto Rules Resizer' })
      assert.equal((await entry.textContent()).trim(), 'Auto Rules Resizer')
      await entry.click()
      await p.locator(MAX_WIDTH_INPUT).waitFor({ state: 'visible' })
      assert.equal((await p.locator('.dialog b').first().textContent()).trim(), 'Auto Rules Resizer')
      assert.equal(await p.inputValue(MAX_WIDTH_INPUT), '')
      assert.equal(await p.inputValue(MAX_HEIGHT_INPUT), '')
      assert.equal((await p.locator('.dialog small.rules-resizer-version').textContent()).trim(), `v${headerVersion(script)} by ChinStrap`)
      const depthBefore = await undoDepth(p)
      await p.locator(MAX_WIDTH_INPUT).click()
      await p.keyboard.type('500')
      assert.equal(await p.inputValue(MAX_WIDTH_INPUT), '500')
      // A leaked 5-0-0 could leave the cell empty again (a repeated digit toggles off), so the board's undo history is what shows an entry.
      assert.equal(await undoDepth(p), depthBefore, 'typing in the box entered nothing on the board')
    })

    it('Save keeps the limits and applies them at once', async () => {
      await p.locator(MAX_HEIGHT_INPUT).fill('150')
      await closeDialogWith(p, 'Save', MAX_WIDTH_INPUT)
      assert.equal(await data(MAX_WIDTH_KEY), 500)
      assert.equal(await data(MAX_HEIGHT_KEY), 150)
      assert.equal(await settle(async () => (await pane(p)).cssWidth, 500), 500)
    })

    const slotOf = (box) => p.locator(refusalUnder(box))
    const refusal = (box, text) => slotOf(box).filter({ hasText: text })
    const borderColor = (box) => p.locator(box).evaluate((el) => window.getComputedStyle(el).borderTopColor)

    it('a height under the drag floor, a negative, a zero, a fraction and a non-number are refused: Not saved, the dialog stays open, nothing is saved', async () => {
      await openScriptDialog(p, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      const setValue = (box, value) => p.locator(box).evaluate((el, v) => { el.value = v }, value)
      // Setting a number box's value to a non-number empties it, so the non-number is typed.
      const type = async (box, text) => {
        await p.locator(box).fill('')
        await p.locator(box).pressSequentially(text)
      }
      for (const [box, text, message, put = setValue] of /** @type {[box: string, text: string, message: string, put?: (box: string, value: string) => unknown][]} */ ([
        [MAX_HEIGHT_INPUT, '10', 'Max auto height must be a whole number of pixels, 112 or more'],
        [MAX_HEIGHT_INPUT, '-5', 'Max auto height must be a whole number of pixels, 112 or more'],
        [MAX_WIDTH_INPUT, '0', 'Max auto width must be a whole number of pixels, 240 or more'],
        [MAX_HEIGHT_INPUT, '150.5', 'Max auto height must be a whole number of pixels'],
        [MAX_HEIGHT_INPUT, '1e', 'Max auto height must be a whole number of pixels, 112 or more', type]
      ])) {
        await p.locator(MAX_WIDTH_INPUT).fill('500')
        await p.locator(MAX_HEIGHT_INPUT).fill('150')
        await put(box, text)
        await dialogButton(p, 'Save').click()
        await refusal(box, `Not saved: ${message}`).waitFor()
        assert.equal((await p.locator(STATUS).textContent()).trim(), '', `${text}: nothing in the title row`)
        assert.equal(await p.locator(MAX_WIDTH_INPUT).count(), 1, `${text}: the dialog is still open`)
        assert.equal(await data(MAX_WIDTH_KEY), 500)
        assert.equal(await data(MAX_HEIGHT_KEY), 150)
      }
      await closeDialogWith(p, 'Cancel', MAX_WIDTH_INPUT)
    })

    it('a refused value is explained directly under its box, which has a red border until it is edited', async () => {
      await openScriptDialog(p, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      const plain = await borderColor(MAX_WIDTH_INPUT)
      await p.locator(MAX_WIDTH_INPUT).fill('50')
      await p.locator(MAX_HEIGHT_INPUT).fill('10')
      await dialogButton(p, 'Save').click()
      await refusal(MAX_WIDTH_INPUT, 'Not saved: Max auto width must be a whole number of pixels, 240 or more').waitFor()
      await refusal(MAX_HEIGHT_INPUT, 'Not saved: Max auto height must be a whole number of pixels, 112 or more').waitFor()
      for (const box of [MAX_WIDTH_INPUT, MAX_HEIGHT_INPUT]) {
        const field = await p.locator(box).boundingBox()
        const message = await slotOf(box).boundingBox()
        const gap = message.y - (field.y + field.height)
        assert.equal(gap >= 0 && gap <= 12, true, `${box}: the message starts ${gap} px under its box`)
        assert.equal(Math.abs(message.x - field.x) <= 1, true, `${box}: message at x ${message.x}, box at ${field.x}`)
        assert.equal(await borderColor(box), REFUSED_BORDER)
      }
      await p.locator(MAX_WIDTH_INPUT).fill('500')
      assert.equal(await borderColor(MAX_WIDTH_INPUT), plain, 'an edit unmarks the box')
      assert.equal(await slotOf(MAX_WIDTH_INPUT).isVisible(), false)
      assert.equal(await slotOf(MAX_HEIGHT_INPUT).isVisible(), true, 'the other box keeps its mark')
      assert.equal(await borderColor(MAX_HEIGHT_INPUT), REFUSED_BORDER)
      await dialogButton(p, 'Restore defaults').click()
      assert.equal(await slotOf(MAX_HEIGHT_INPUT).isVisible(), false, 'Restore defaults edits the box')
      assert.equal(await borderColor(MAX_HEIGHT_INPUT), plain)
      await closeDialogWith(p, 'Cancel', MAX_WIDTH_INPUT)
    })

    it('Restore defaults then Cancel leaves the saved limits and the puzzle\'s sizing alone', async () => {
      await openScriptDialog(p, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      const before = await pane(p)
      await dialogButton(p, 'Restore defaults').click()
      assert.equal(await p.inputValue(MAX_WIDTH_INPUT), '')
      assert.equal(await p.inputValue(MAX_HEIGHT_INPUT), '')
      assert.equal(await data(MAX_WIDTH_KEY), 500, 'nothing is saved by the button')
      await closeDialogWith(p, 'Cancel', MAX_WIDTH_INPUT)
      assert.equal(await data(MAX_WIDTH_KEY), 500)
      assert.equal(await data(MAX_HEIGHT_KEY), 150)
      assert.deepEqual(await pane(p), before)
    })

    it('shows the saved values on reopening, and Restore defaults then Save removes the keys and lifts the cap', async () => {
      await openScriptDialog(p, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      assert.equal(await p.inputValue(MAX_WIDTH_INPUT), '500')
      assert.equal(await p.inputValue(MAX_HEIGHT_INPUT), '150')
      await dialogButton(p, 'Restore defaults').click()
      await closeDialogWith(p, 'Save', MAX_WIDTH_INPUT)
      assert.equal(await data(MAX_WIDTH_KEY), null)
      assert.equal(await data(MAX_HEIGHT_KEY), null)
      assert.equal(await settle(async () => (await pane(p)).scrolls, false), false, 'uncapped: widened until it stops scrolling')
      assert.equal((await pane(p)).cssWidth > 500, true)
    })

    it('Cancel saves nothing', async () => {
      await openScriptDialog(p, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      await p.locator(MAX_WIDTH_INPUT).fill('300')
      await closeDialogWith(p, 'Cancel', MAX_WIDTH_INPUT)
      assert.equal(await data(MAX_WIDTH_KEY), null)
    })

    it('the page raised no error', () => {
      assert.deepEqual(errors, [])
    })
  })

  it('Paste settings of one limit sets it at once and shows it, and leaves the other limit as saved, not as typed', async () => {
    const { context, p, errors } = await rulesPage(LANDSCAPE, saved({ v: 0, data: 650 }, { v: 0, data: 300 }), WIDE_RULES, { permissions: ['clipboard-read', 'clipboard-write'] })
    try {
      await inject(p)
      assert.equal(await settle(async () => (await pane(p)).cssWidth, 650), 650, 'the saved width')
      await openScriptDialog(p, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      await p.locator(MAX_HEIGHT_INPUT).fill('200')
      assert.equal(await paste(p, JSON.stringify({ [MAX_WIDTH_KEY]: 500 })), 'Pasted 1 setting.')
      const limits = await p.evaluate((keys) => keys.map((key) => Framework.getData(key)?.data ?? null), [MAX_WIDTH_KEY, MAX_HEIGHT_KEY])
      assert.deepEqual(limits, [500, 300], 'the pasted width, and the height saved before')
      assert.equal(await p.inputValue(MAX_WIDTH_INPUT), '500', 'the box shows the pasted width')
      assert.equal(await settle(async () => (await pane(p)).cssWidth, 500), 500, 'the pane follows the paste')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})

const READABLE_CHARS = 90
const COPY_ICON = '.rules-copy'

const lineStats = (p) => p.evaluate(() => {
  const rules = document.querySelector('.puzzle-rules')
  const style = window.getComputedStyle(rules)
  const lineHeight = parseFloat(style.lineHeight)
  const content = rules.scrollHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
  const lines = Math.round(content / lineHeight)
  return { lineHeight, font: parseFloat(style.fontSize), charsPerLine: rules.textContent.length / lines }
})

describe('the text of the fitted pane', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await rulesPage(LANDSCAPE))
    await inject(p)
    await settle(async () => (await fontPx(p)) > SUDOKUPAD_FONT_PX, true)
  })
  after(async () => { await context.close() })

  it('has a line height of 1.3 from the stylesheet, and the fit still leaves nothing to scroll', async () => {
    const text = await p.evaluate(() => {
      const rules = /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
      const style = window.getComputedStyle(rules)
      return { inline: rules.style.lineHeight, lineHeight: parseFloat(style.lineHeight), font: parseFloat(style.fontSize) }
    })
    assert.equal(text.inline, '', 'not an inline style, so a reader\'s own override can win')
    assert.equal(Math.abs(text.lineHeight - 1.3 * text.font) < 0.01, true, `line height ${text.lineHeight} at font ${text.font}`)
    assert.equal((await pane(p)).scrolls, false)
  })

  it('sets the text with pretty wrapping', chromiumOnly('Firefox does not support text-wrap: pretty'), async () => {
    const style = await p.evaluate(() => {
      const s = window.getComputedStyle(document.querySelector('.puzzle-rules'))
      return { wrap: s.textWrapStyle }
    })
    assert.deepEqual(style, { wrap: 'pretty' })
  })

  it('keeps the font bar off SudokuPad\'s copy icon', async () => {
    const boxes = await p.evaluate(([icon, bar]) => {
      const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }
      return { icon: rect(document.querySelector(icon)), bar: rect(document.querySelector(bar)) }
    }, [COPY_ICON, FONT_BAR])
    const apart = boxes.bar.left >= boxes.icon.right || boxes.bar.right <= boxes.icon.left || boxes.bar.top >= boxes.icon.bottom || boxes.bar.bottom <= boxes.icon.top
    assert.equal(apart, true, JSON.stringify(boxes))
  })

  it('refits when the rules change with no resize, as a support link or emoji images do', async () => {
    const before = await pane(p)
    await p.evaluate((extra) => {
      document.querySelector('.puzzle-rules').insertAdjacentHTML('afterbegin', `<a href="#">Support</a> ${extra} `)
    }, RULES.repeat(3))
    const refitted = await settle(async () => (await pane(p)).font < before.font, true)
    assert.equal(refitted, true, `font ${(await pane(p)).font}, was ${before.font}`)
    assert.equal((await pane(p)).scrolls, false)
  })

  it('leaves a reader\'s own line height the last word, and the fit follows it', async () => {
    await p.addStyleTag({ content: '.puzzle-rules { line-height: 1.5 !important }' })
    await clickFont(p, -1)
    const spacing = await settle(async () => {
      const { lineHeight, font } = await lineStats(p)
      return Math.round((lineHeight / font) * 100) / 100
    }, 1.5)
    assert.equal(spacing, 1.5)
    assert.equal((await pane(p)).scrolls, false, 'the fit measured the larger line height')
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('the scrollbar track (a classic scrollbar, as Windows Chrome draws)', { concurrency: false }, () => {
  const classic = useBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'] })

  const trackWidth = (p) => p.evaluate(() => {
    const rules = /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
    return { track: rules.offsetWidth - rules.clientWidth, overflowY: window.getComputedStyle(rules).overflowY }
  })

  async function classicPage (rules) {
    const opened = await openWith(classic(), [], { contextOptions: { viewport: LANDSCAPE } })
    await opened.p.evaluate((text) => {
      Framework.app.showMetaInfoUI({ title: 'Arrows and dots', author: 'Tester', rules: text })
      Framework.app.resize()
    }, rules)
    return opened
  }

  it('is gone when the rules fit, and SudokuPad\'s scroll stays when they still scroll', chromiumOnly('a scrollbar takes width here only through Chromium\'s --hide-scrollbars switch; headless Firefox draws none'), async () => {
    const short = await classicPage(RULES)
    const longer = await classicPage(VERY_LONG_RULES)
    try {
      assert.equal((await trackWidth(short.p)).track > 0, true, 'SudokuPad\'s own pane draws a track')
      await inject(short.p)
      assert.deepEqual(await settle(() => trackWidth(short.p), { track: 0, overflowY: 'auto' }), { track: 0, overflowY: 'auto' })
      await inject(longer.p)
      const scrolling = await settle(async () => (await trackWidth(longer.p)).overflowY, 'scroll')
      assert.equal(scrolling, 'scroll')
      assert.equal((await trackWidth(longer.p)).track > 0, true)
    } finally {
      await short.context.close()
      await longer.context.close()
    }
  })
})

describe('very long rules (about 5,600 characters)', { concurrency: false }, () => {
  let context, p, errors, own

  before(async () => {
    ;({ context, p, errors } = await rulesPage(LANDSCAPE, null, VERY_LONG_RULES))
    own = await pane(p)
    await inject(p)
    await stable(() => pane(p))
  })
  after(async () => { await context.close() })

  it('are widened to 90 characters a line or fewer, and still scroll', async () => {
    const now = await pane(p)
    assert.equal(now.scrolls, true)
    assert.equal(now.font, MIN_FONT_PX, '70% of SudokuPad\'s size and it still scrolls')
    assert.equal(now.cssHeight >= own.cssHeight, true, `pane ${now.cssHeight} css px tall, SudokuPad's own ${own.cssHeight}: all the room`)
    const { charsPerLine } = await lineStats(p)
    assert.equal(charsPerLine <= READABLE_CHARS, true, `${charsPerLine} characters a line`)
    assert.equal(charsPerLine > READABLE_CHARS - 20, true, `${charsPerLine} characters a line: widened to the measure, not left narrow`)
  })

  it('the small A goes no lower and the large A keeps them at 90 characters a line or fewer: the width follows the larger font', async () => {
    for (let i = 0; i < 3; i++) await pressFont(p, -1)
    for (let i = 0; i < 3; i++) await clickFont(p, 1)
    assert.equal(await settle(() => fontPx(p), MIN_FONT_PX + 3), MIN_FONT_PX + 3, 'large A three times')
    const { charsPerLine } = await lineStats(p)
    assert.equal(charsPerLine <= READABLE_CHARS, true, `${charsPerLine} characters a line at ${await fontPx(p)} px`)
    assert.equal(charsPerLine > READABLE_CHARS - 20, true, `${charsPerLine} characters a line: widened with the font`)
    for (let i = 0; i < 3; i++) await clickFont(p, -1)
    assert.equal(await settle(() => fontPx(p), MIN_FONT_PX), MIN_FONT_PX, 'back down')
  })

  it('keep the line at the top at the top after a resize', async () => {
    // The text offset of the line at the pane's top: the width holds across both windows, so the lines break alike.
    // A line and a half down, so the probe lands mid-line, not on the border of two.
    const { lineHeight } = await lineStats(p)
    await p.evaluate((lh) => {
      const rules = document.querySelector('.puzzle-rules')
      rules.scrollTop = Math.round((rules.scrollHeight - rules.clientHeight) * 0.4 / lh) * lh + lh / 2
    }, lineHeight)
    const offsetNow = async () => {
      const at = await topOffset(p)
      assert.equal(at.inPane, true, 'the top of the pane is on the pane\'s own text')
      return at.offset
    }
    const heldAt = await offsetNow()
    assert.equal(heldAt > 500, true, `scrolled to text offset ${heldAt}`)
    const refitTo = async (viewport) => {
      await p.setViewportSize(viewport)
      return stable(offsetNow)
    }
    const smaller = await refitTo(SMALLER)
    assert.equal(Math.abs(smaller - heldAt) <= 10, true, `smaller window: text offset ${smaller}, the top line was at ${heldAt}`)
    const back = await refitTo(LANDSCAPE)
    assert.equal(Math.abs(back - heldAt) <= 10, true, `back in the first window: text offset ${back}, the top line was at ${heldAt}`)
  })

  it('keep the line at the top within a line a press while the large A makes the text bigger', async () => {
    const PRESSES = 3
    await p.evaluate(() => {
      const rules = document.querySelector('.puzzle-rules')
      rules.scrollTop = (rules.scrollHeight - rules.clientHeight) * 0.6
    })
    const heldAt = (await topOffset(p)).offset
    for (let i = 0; i < PRESSES; i++) await clickFont(p, 1)
    assert.equal(await settle(() => fontPx(p), MIN_FONT_PX + PRESSES), MIN_FONT_PX + PRESSES)
    // A kept pixel offset would be off by the font's growth, a quarter of `heldAt`.
    assert.equal(heldAt / 4 > PRESSES * READABLE_CHARS, true, `scrolled to text offset ${heldAt}`)
    const { offset, inPane } = await topOffset(p)
    assert.equal(inPane, true, 'the top of the pane is on the pane\'s own text')
    assert.equal(Math.abs(offset - heldAt) <= PRESSES * READABLE_CHARS, true, `text offset ${offset}, the top line was at ${heldAt}`)
    for (let i = 0; i < PRESSES; i++) await clickFont(p, -1)
    assert.equal(await settle(() => fontPx(p), MIN_FONT_PX), MIN_FONT_PX)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('rules with blank lines (SudokuPad sets each newline as a break)', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await rulesPage(LANDSCAPE, null, `Top.${'\n'.repeat(150)}Bottom.`))
    await inject(p)
    await stable(() => pane(p))
  })
  after(async () => { await context.close() })

  it('keep the blank line at the top at the top after resizes', async () => {
    const topIndex = async () => {
      const { onPane, offset } = await topOffset(p)
      return { inRules: onPane, offset }
    }
    assert.equal((await pane(p)).scrolls, true, 'the blank lines scroll')
    await p.evaluate(() => {
      const rules = document.querySelector('.puzzle-rules')
      rules.scrollTop = (rules.scrollHeight - rules.clientHeight) * 0.5
    })
    await topOffset(p, { middle: true })
    const held = await topIndex()
    assert.deepEqual(held.inRules, true, 'the top of the pane is on a break of the pane itself')
    // A bigger font moves every blank line, so a kept pixel offset would put another one at the top.
    for (let i = 0; i < 4; i++) {
      await clickFont(p, 1)
      await stable(topIndex)
    }
    assert.deepEqual(await topIndex(), held, 'the same blank line is at the top after four larger fonts')
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('the first paint of the fit (#542, row 10)', { concurrency: false }, () => {
  it('never shows SudokuPad\'s size once the script is in: the fit runs in the same task as the layout', async () => {
    const { context, p, errors } = await openWith(browser(), [], { contextOptions: { viewport: LANDSCAPE } })
    try {
      await inject(p)
      await p.evaluate(() => {
        window.__frames = []
        const tick = () => {
          const rules = /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
          if (rules && rules.offsetWidth > 0) window.__frames.push(parseFloat(window.getComputedStyle(rules).fontSize))
          window.requestAnimationFrame(tick)
        }
        window.requestAnimationFrame(tick)
      })
      await p.evaluate((rules) => {
        Framework.app.showMetaInfoUI({ title: 'Arrows and dots', author: 'Tester', rules })
        Framework.app.resize()
      }, RULES)
      await settle(async () => (await p.evaluate(() => window.__frames.length)) >= 10, true, SETTLE_MS, Infinity)
      const frames = await p.evaluate(() => window.__frames)
      assert.equal(frames.length >= 10, true, `${frames.length} frames with the pane shown`)
      assert.deepEqual(frames.filter((font) => font === SUDOKUPAD_FONT_PX), [], 'frames at SudokuPad\'s own size')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})

describe('a portrait window', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await rulesPage(PORTRAIT))
    await inject(p)
  })
  after(async () => { await context.close() })

  it('leaves the rules pane as SudokuPad has it, with no font buttons', async () => {
    assert.equal((await pane(p)).inlineFont, '')
    await hoverPane(p)
    // Never reaches true: a value that never changes is read for FLOOR_MS, so a bar or corner that shows a moment late is seen.
    assert.equal(await settle(() => p.locator(FONT_BAR).isVisible(), true), false, 'no font buttons')
    for (const corner of ['ur', 'dl']) assert.equal(await p.locator(CORNER(corner)).isVisible(), false, `no ${corner} corner`)
  })

  it('fits the pane once the window turns landscape, and takes the fit off when it turns back', async () => {
    await p.setViewportSize(LANDSCAPE)
    assert.equal(await settle(async () => (await fontPx(p)) > SUDOKUPAD_FONT_PX, true), true, 'fitted in landscape')
    await hoverPane(p)
    assert.equal(await settle(() => p.locator(FONT_BAR).isVisible(), true), true, 'font buttons in landscape')
    await p.setViewportSize(PORTRAIT)
    assert.equal(await settle(async () => (await pane(p)).inlineFont, ''), '', 'the fit taken off in portrait')
    assert.equal(await fontPx(p), SUDOKUPAD_FONT_PX)
    await hoverPane(p)
    assert.equal(await settle(() => p.locator(FONT_BAR).isVisible(), true), false, 'no font buttons in portrait')
  })

  it('lays nothing out when the bottom row grows, though the page was in landscape before', async () => {
    await p.setViewportSize(LANDSCAPE)
    assert.equal(await settle(async () => (await pane(p)).inlineFont !== '', true), true, 'fitted in landscape')
    await p.setViewportSize(PORTRAIT)
    assert.equal(await settle(async () => (await pane(p)).inlineFont, ''), '', 'the fit taken off in portrait')
    const before = await stable(() => column(p))
    await p.evaluate((row) => {
      const seen = /** @type {any} */ (globalThis)
      const resize = Framework.app.resize
      seen.__layouts = 0
      Framework.app.resize = function (...args) { seen.__layouts++; return resize.apply(this, args) }
      document.querySelector(row).style.paddingBottom = '60px'
    }, BOTTOM_ROW)
    // A "nothing happened" check: `settle` reads for FLOOR_MS, past the script's 100 ms.
    assert.equal(await settle(() => p.evaluate(() => /** @type {any} */ (globalThis).__layouts > 0), true), false, 'SudokuPad laid nothing out')
    assert.notDeepEqual(await stable(() => column(p)), before, 'the row grew')
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('beside twitch-rules-scroller\'s sync script', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    // A page that still carries the sync script's font bar id must not stop the fit.
    ;({ context, p, errors } = await rulesPage(LANDSCAPE, (page) => page.evaluate(() => {
      const bar = document.createElement('div')
      bar.id = 'sudokupad-sync-nudge'
      document.body.appendChild(bar)
    })))
    await inject(p)
  })
  after(async () => { await context.close() })

  it('fits the rules pane and shows its font buttons with the sync script\'s bar id on the page', async () => {
    assert.equal(await settle(async () => (await fontPx(p)) > SUDOKUPAD_FONT_PX, true), true, 'fitted')
    await hoverPane(p)
    assert.equal(await settle(() => p.locator(FONT_BAR).isVisible(), true), true, 'font buttons')
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

it('a fit that fails gives the pane back to SudokuPad, with no font buttons or corners', async () => {
  const { context, p, errors } = await rulesPage(LANDSCAPE, null, RULES, { expectedSkips: [WARNING] })
  try {
    const own = await pane(p)
    await inject(p)
    assert.equal(await settle(async () => (await fontPx(p)) > SUDOKUPAD_FONT_PX, true), true, 'fitted')
    await p.evaluate((button) => {
      const board = document.getElementById('board')
      board.getBoundingClientRect = () => { throw new Error('planted fit failure') }
      try {
        /** @type {HTMLElement} */ (document.querySelector(button)).click()
      } finally {
        delete board.getBoundingClientRect
      }
    }, FONT_BUTTON(-1))
    const now = await stable(() => pane(p))
    assert.deepEqual([now.inlineFont, now.font, now.width, now.height], ['', own.font, own.width, own.height], 'as SudokuPad has it')
    await hoverPane(p)
    assert.equal(await settle(() => p.locator(FONT_BAR).isVisible(), true), false, 'no font buttons')
    for (const corner of ['ur', 'dl']) assert.equal(await p.locator(CORNER(corner)).isVisible(), false, `no ${corner} corner`)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

// Each internal is missing only for the script's own startup check: the snippet runs ahead of it and puts the internal back after it, so SudokuPad's own layout, which calls resize, still runs.
const MISSING = [
  { name: 'resize', internal: 'Framework.app.resize', off: 'rules refit', entry: true },
  { name: 'addSetting', internal: 'Framework.addSetting', off: 'settings', entry: false }
]
for (const kase of MISSING) {
  describe(`SudokuPad has no ${kase.internal}`, { concurrency: false }, () => {
    let context, p, errors
    const warned = []

    before(async () => {
      ;({ context, p, errors } = await rulesPage(LANDSCAPE, (page) => {
        collectWarnings(page, warned, WARNING)
      }, RULES, { expectedSkips: [WARNING] }))
      const breaks = `const owner = ${kase.internal.replace(/\.[^.]+$/, '')}
        const original = owner.${kase.name}
        owner.${kase.name} = undefined
        Framework.getApp().then(() => { owner.${kase.name} = original })`
      await inject(p, [{ code: `;Framework.getApp().then(() => { ${breaks} });\n${script}` }])
    })
    after(async () => { await context.close() })

    it('one console warning names the feature', async () => {
      assert.equal(await settle(async () => warned.length, 1), 1, warned.join('\n'))
      assert.equal(warned[0], `auto-rules-resizer: ${kase.off} skipped because SudokuPad has no ${kase.internal}`)
    })

    it('the bar names the feature with a Report link, and goes when dismissed', async () => {
      const bar = p.locator('#sudokupad-scripts-notices [data-script="auto-rules-resizer"]')
      assert.match(await bar.textContent(), new RegExp(`^Auto Rules Resizer: ${kase.off} is off because SudokuPad changed\\.Check for an updateReport`))
      assert.match(await bar.getByRole('link', { name: 'Report' }).getAttribute('href'), /^https:\/\/github\.com\/chinstrap45\/sudokupad-scripts\/issues\/new\?title=/)
      await bar.locator('button[aria-label="Dismiss"]').click()
      assert.equal(await bar.count(), 0)
    })

    it('the other features still work: the rules are fitted, and the settings entry is there only when its feature is on', async () => {
      // With the refit off the column has next to no spare height: Chromium's text leaves room for a slightly larger font, Firefox's
      // wider text none, so there the fit's own inline size is what shows it ran.
      const fitted = async () => IS_FIREFOX ? (await pane(p)).inlineFont !== '' : (await fontPx(p)) > SUDOKUPAD_FONT_PX
      assert.equal(await settle(fitted, true), true, 'fitted')
      await hoverPane(p)
      assert.equal(await settle(() => p.locator(FONT_BAR).isVisible(), true), true, 'font buttons')
      const dialog = await openSettingsDialog(p)
      assert.equal(await dialog.locator('button, [role=button]').filter({ hasText: /^\s*Auto Rules Resizer\s*$/ }).count(), kase.entry ? 1 : 0, 'the Auto Rules Resizer entry')
    })

    it('the page raised no error, and no further warning came', () => {
      assert.deepEqual(errors, [])
      assert.equal(warned.length, 1, warned.join('\n'))
    })
  })
}

// SudokuPad fits the controls column to the page, so a taller pane that it measured would shrink the column's scale.
const columnScale = (p) => p.evaluate(() => {
  const controls = document.getElementById('controls')
  return controls.getBoundingClientRect().width / controls.offsetWidth
})
const logFrames = (p) => p.evaluate(() => {
  window.__frames = []
  const sample = () => {
    const controls = document.getElementById('controls')
    const rules = document.querySelector('.puzzle-rules')
    window.__frames.push({
      width: window.innerWidth,
      height: window.innerHeight,
      scale: controls.getBoundingClientRect().width / controls.offsetWidth,
      bottom: controls.getBoundingClientRect().bottom,
      pane: rules.getBoundingClientRect().height
    })
    window.requestAnimationFrame(sample)
  }
  window.requestAnimationFrame(sample)
})
// A slowed browser can draw fewer frames than this in the time the pane takes to hold still, so they are waited for.
const LEAST_FRAMES = 11
const frames = async (p) => {
  await settle(() => p.evaluate((least) => window.__frames.length >= least, LEAST_FRAMES), true, SETTLE_MS, Infinity)
  return p.evaluate(() => window.__frames)
}
const near = (a, b, within) => Math.abs(a - b) <= within

describe('the pane takes the page\'s spare height without SudokuPad shrinking the controls', { concurrency: false }, () => {
  let context, p, errors, own, off
  const WINDOWS = [LANDSCAPE, SMALLER]

  before(async () => {
    const bare = await rulesPage(LANDSCAPE, null, VERY_LONG_RULES)
    off = {}
    for (const size of WINDOWS) {
      await bare.p.setViewportSize(size)
      off[size.width] = await stable(async () => ({ scale: await columnScale(bare.p), pane: (await pane(bare.p)).cssHeight }))
    }
    await bare.context.close()
    ;({ context, p, errors } = await rulesPage(LANDSCAPE, null, VERY_LONG_RULES))
    own = await pane(p)
    await inject(p)
    await stable(() => pane(p))
  })
  after(async () => { await context.close() })

  it('the pane grows past SudokuPad\'s 14rem and the column ends at the window\'s bottom', async () => {
    const now = await stable(() => pane(p))
    assert.equal(now.cssHeight > 1.5 * own.cssHeight, true, `pane ${own.cssHeight} -> ${now.cssHeight} css px`)
    const { bottom } = await column(p)
    assert.equal(near(bottom, LANDSCAPE.height, 3), true, `column bottom ${bottom} in a ${LANDSCAPE.height} px window`)
  })

  it('the column keeps the scale it has with the script off', async () => {
    const scale = await columnScale(p)
    assert.equal(near(scale, off[LANDSCAPE.width].scale, 0.01), true, `scale ${scale}, script off ${off[LANDSCAPE.width].scale}`)
  })

  it('a window resize and a SudokuPad resize leave the same scale and pane height, and no frame between has the column rescaled', async () => {
    const heights = { [LANDSCAPE.width]: (await stable(() => pane(p))).height }
    await logFrames(p)
    for (const size of [SMALLER, LANDSCAPE]) {
      await p.setViewportSize(size)
      const want = off[size.width]
      const now = await settle(async () => {
        const { cssHeight } = await pane(p)
        return near(await columnScale(p), want.scale, 0.01) && cssHeight > want.pane
      }, true)
      assert.equal(now, true, `at ${size.width} px: scale ${await columnScale(p)}, script off ${want.scale}`)
      const settled = await stable(() => pane(p))
      if (size.width in heights) assert.equal(near(settled.height, heights[size.width], 1), true, `back at ${size.width} px the pane is ${settled.height} px tall, was ${heights[size.width]}`)
      heights[size.width] = settled.height
    }
    await p.evaluate(() => Framework.app.resize())
    await stable(() => pane(p))
    const seen = await frames(p)
    assert.equal(seen.length >= LEAST_FRAMES, true, `${seen.length} frames sampled`)
    for (const f of seen) {
      assert.equal(near(f.scale, off[f.width].scale, 0.01), true, `a frame at ${f.width} px had the column at scale ${f.scale}, script off ${off[f.width].scale}`)
      assert.equal(f.bottom <= f.height + 1, true, `a frame at ${f.width} px had the column's bottom at ${f.bottom} in a ${f.height} px window`)
      assert.equal(near(f.pane, heights[f.width], 1), true, `a frame at ${f.width} px had the pane ${f.pane} px tall, settled at ${heights[f.width]}`)
    }
    assert.equal(near(await columnScale(p), off[LANDSCAPE.width].scale, 0.01), true)
  })

  it('a reload fits to the same pane height and scale, with no frame between the page\'s own layout and the fit', async () => {
    const first = await stable(() => pane(p))
    const again = await rulesPage(LANDSCAPE, null, VERY_LONG_RULES)
    try {
      await logFrames(again.p)
      await inject(again.p)
      const now = await stable(() => pane(again.p))
      assert.equal(near(now.cssHeight, first.cssHeight, 1), true, `pane ${first.cssHeight} -> ${now.cssHeight} css px`)
      assert.equal(near(await columnScale(again.p), off[LANDSCAPE.width].scale, 0.01), true)
      const seen = await frames(again.p)
      assert.equal(seen.length >= LEAST_FRAMES, true, `${seen.length} frames sampled`)
      for (const f of seen) {
        assert.equal(near(f.scale, off[LANDSCAPE.width].scale, 0.01), true, `a frame had the column at scale ${f.scale}`)
        assert.equal(near(f.pane, now.height, 1) || near(f.pane, own.height, 1), true, `a frame had the pane ${f.pane} px tall: neither SudokuPad's ${own.height} nor the fit's ${now.height}`)
      }
      assert.deepEqual(again.errors, [])
    } finally {
      await again.context.close()
    }
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('sizing kept per puzzle', { concurrency: false }, () => {
  const sizingKey = (p) => p.evaluate(() => 'AutoRulesResizer_sizing_' + String(Framework.app.puzzle.puzzleId || window.location.href))
  const savedSizing = async (p) => p.evaluate((key) => Framework.getData(key), await sizingKey(p))
  const plantSizing = (value) => async (p) => {
    const key = await sizingKey(p)
    await p.evaluate(([key, value]) => Framework.setData(key, value), [key, value])
  }
  const startedFont = async (seed, rules = FILLING_RULES) => {
    const opened = await rulesPage(LANDSCAPE, seed, rules)
    try {
      await inject(opened.p)
      const font = await settle(async () => (await pane(opened.p)).inlineFont !== '', true).then(() => fontPx(opened.p))
      return { ...opened, font }
    } catch (error) {
      await opened.context.close()
      throw error
    }
  }
  const openInPlace = async (p, source, id) => {
    await loadInPlace(p, id, { source })
    await p.evaluate((rules) => {
      Framework.app.showMetaInfoUI({ title: 'Arrows and dots', author: 'Tester', rules })
      Framework.app.resize()
    }, FILLING_RULES)
    await settle(async () => (await pane(p)).inlineFont !== '', true)
    return stable(() => pane(p))
  }
  const geometry = ({ left, right, top, bottom, font }) => ({ left, right, top, bottom, font })

  it('the large A saves the font offset under the puzzle\'s key, and a page that starts with it saved fits one px larger', async () => {
    const plain = await startedFont(null)
    try {
      assert.equal(await savedSizing(plain.p), null, 'a puzzle never resized saves nothing')
      await clickFont(plain.p, 1)
      assert.equal(await settle(() => fontPx(plain.p), plain.font + 1), plain.font + 1, 'large A')
      const saved = await savedSizing(plain.p)
      assert.equal(saved.data.nudgePx, 1, 'the font offset is saved')
      const again = await startedFont(plantSizing(saved))
      try {
        assert.equal(again.font, plain.font + 1, 'the reloaded puzzle keeps its font offset')
        assert.deepEqual(again.errors, [])
      } finally {
        await again.context.close()
      }
    } finally {
      await plain.context.close()
    }
  })

  const holdFont = async (p, step, release) => {
    await hoverPane(p)
    await p.locator(FONT_BAR).waitFor({ state: 'visible' })
    const box = await p.locator(FONT_BUTTON(step)).boundingBox()
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await p.mouse.down()
    await release(p, box)
  }
  // Every size the pane takes from here on, each read in the page as its step ends: reads from outside can miss a step.
  const logSizes = (p) => p.evaluate(() => {
    const rules = document.querySelector('.puzzle-rules')
    const size = () => parseFloat(window.getComputedStyle(rules).fontSize)
    window.__sizes = [size()]
    new window.MutationObserver(() => window.__sizes.push(size())).observe(rules, { attributes: true, attributeFilter: ['style'] })
  })
  const loggedSizes = async (p) => (await p.evaluate(() => window.__sizes)).map(asExpected)

  const barTop = (p) => p.evaluate((bar) => Math.round(document.querySelector(bar).getBoundingClientRect().top), FONT_BAR)
  const paneTop = async (p) => Math.round((await pane(p)).top)

  it('six clicks on the small A with the mouse still give six steps, the bar stays under the mouse, and it rejoins the box when the mouse leaves (#2044)', async () => {
    const plain = await startedFont(null, RULES)
    try {
      await hoverPane(plain.p)
      await plain.p.locator(FONT_BAR).waitFor({ state: 'visible' })
      const box = await plain.p.locator(FONT_BUTTON(-1)).boundingBox()
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      for (let i = 1; i <= 6; i++) {
        await plain.p.mouse.click(at.x, at.y)
        assert.equal(await settle(() => fontPx(plain.p), plain.font - i), plain.font - i, `click ${i} took a step`)
      }
      assert.deepEqual(await plain.p.locator(FONT_BUTTON(-1)).boundingBox(), box, 'the button stayed where the mouse is')
      await plain.p.mouse.move(at.x + 400, at.y + 300)
      assert.equal(await settle(() => barTop(plain.p), await paneTop(plain.p)), await paneTop(plain.p), 'the bar joins the box when the mouse moves off it')
      assert.deepEqual(plain.errors, [])
    } finally {
      await plain.context.close()
    }
  })

  it('three clicks on the large A with the mouse still keep the bar under it (#2044)', async () => {
    const plain = await startedFont(null, MID_RULES)
    try {
      await hoverPane(plain.p)
      await plain.p.locator(FONT_BAR).waitFor({ state: 'visible' })
      const box = await plain.p.locator(FONT_BUTTON(1)).boundingBox()
      for (let i = 1; i <= 3; i++) {
        await plain.p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        assert.equal(await settle(() => fontPx(plain.p), plain.font + i), plain.font + i, `click ${i} took a step`)
      }
      assert.deepEqual(await plain.p.locator(FONT_BUTTON(1)).boundingBox(), box, 'the button stayed where the mouse is')
    } finally {
      await plain.context.close()
    }
  })

  it('a new puzzle places the bar at the box even while the mouse is over it (#2044)', async () => {
    const plain = await startedFont(null, RULES)
    try {
      await hoverPane(plain.p)
      await plain.p.locator(FONT_BAR).waitFor({ state: 'visible' })
      const box = await plain.p.locator(FONT_BUTTON(-1)).boundingBox()
      for (let i = 0; i < 3; i++) await plain.p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await settle(() => fontPx(plain.p), plain.font - 3)
      assert.notEqual(await barTop(plain.p), await paneTop(plain.p), 'the bar was kept off the box')
      await openInPlace(plain.p, new URL(plain.p.url()).pathname.slice(1), 'resizer-sizing-b')
      assert.equal(await settle(async () => (await barTop(plain.p)) === (await paneTop(plain.p)), true), true, 'the bar is at the box for the new puzzle')
    } finally {
      await plain.context.close()
    }
  })

  it('a window resize places the bar at the box even while the mouse is over it (#2044)', async () => {
    const plain = await startedFont(null, RULES)
    try {
      await hoverPane(plain.p)
      await plain.p.locator(FONT_BAR).waitFor({ state: 'visible' })
      const box = await plain.p.locator(FONT_BUTTON(-1)).boundingBox()
      for (let i = 0; i < 3; i++) await plain.p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await settle(() => fontPx(plain.p), plain.font - 3)
      await plain.p.setViewportSize(SMALLER)
      assert.equal(await settle(async () => (await barTop(plain.p)) === (await paneTop(plain.p)), true), true, 'the bar is at the box after a resize')
    } finally {
      await plain.context.close()
    }
  })

  it('holding the large A grows the font a px at a time, and it stops growing on release, with one save for the whole hold (#1235)', async () => {
    const plain = await startedFont(null, MID_RULES)
    try {
      await plain.p.evaluate(() => {
        window.__saves = 0
        const set = Framework.setData
        Framework.setData = function (key, ...rest) {
          if (String(key).startsWith('AutoRulesResizer_sizing_')) window.__saves++
          return set.call(this, key, ...rest)
        }
      })
      await logSizes(plain.p)
      await holdFont(plain.p, 1, async (p) => {
        await p.waitForTimeout(1000)
        await p.mouse.up()
      })
      const held = await stable(() => fontPx(plain.p))
      const sizes = await loggedSizes(plain.p)
      assert.equal(sizes.at(-1), held, 'the log ends at the size held')
      assert.ok(held > plain.font + 1, `the font grew by more than 1 px: ${plain.font} to ${held}: ${sizes}`)
      for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] - sizes[i - 1] <= 1 + 1e-6, `a step of more than 1 px at size ${i}: ${sizes}`)
      await plain.p.waitForTimeout(500)
      assert.equal(await fontPx(plain.p), held, 'no growth after the release')
      assert.equal(await plain.p.evaluate(() => window.__saves), 1, 'one save for the whole hold')
      assert.equal((await savedSizing(plain.p)).data.nudgePx, Math.round(held - plain.font), 'the held size is saved')
      const again = await startedFont(plantSizing(await savedSizing(plain.p)), MID_RULES)
      try {
        assert.equal(again.font, held, 'the held size is back after a reload')
      } finally {
        await again.context.close()
      }
      assert.deepEqual(plain.errors, [])
    } finally {
      await plain.context.close()
    }
  })

  it('holding a button to the end of its range grays it and stops the repeat, and the other button then steps back 1 px on one press (#1235)', async () => {
    const plain = await startedFont(null)
    try {
      await holdFont(plain.p, 1, async (p) => {
        await settle(() => grayed(p), [false, true])
      })
      const end = await stable(() => fontPx(plain.p))
      await plain.p.waitForTimeout(500)
      assert.equal(await fontPx(plain.p), end, 'the repeat stopped at the end')
      assert.equal((await savedSizing(plain.p)).data.nudgePx > 0, true, 'the hold saved when the button grayed, before the release')
      await plain.p.mouse.up()
      await plain.p.waitForTimeout(300)
      assert.equal(await fontPx(plain.p), end, 'the release adds nothing')
      await clickFont(plain.p, -1)
      assert.equal(await settle(() => fontPx(plain.p), end - 1), end - 1, 'one px back on one press')
      assert.deepEqual(plain.errors, [])
    } finally {
      await plain.context.close()
    }
  })

  it('a short press moves the font 1 px, and so does Enter on a focused button (#1235)', async () => {
    const plain = await startedFont(null)
    try {
      await clickFont(plain.p, 1)
      assert.equal(await settle(() => fontPx(plain.p), plain.font + 1), plain.font + 1, 'one press, one px')
      await plain.p.waitForTimeout(600)
      assert.equal(await fontPx(plain.p), plain.font + 1, 'no step after the press')
      // The press moves the bar from under the pointer, so the click that ends it may land elsewhere: send one to the button as a mouse makes it (`detail` 1).
      await plain.p.locator(FONT_BUTTON(1)).dispatchEvent('click', { detail: 1 })
      await plain.p.waitForTimeout(300)
      assert.equal(await fontPx(plain.p), plain.font + 1, 'the click that ends a press adds no second step')
      await plain.p.locator(FONT_BUTTON(1)).focus()
      await plain.p.keyboard.press('Enter')
      assert.equal(await settle(() => fontPx(plain.p), plain.font + 2), plain.font + 2, 'Enter, one px')
      assert.deepEqual(plain.errors, [])
    } finally {
      await plain.context.close()
    }
  })

  it('a hold ends when the pointer moves off the button, and when the window loses focus, with room left to grow (#1235)', async () => {
    const ends = {
      'the pointer moved off': async (p, box) => {
        await p.waitForTimeout(700)
        await p.mouse.move(box.x + box.width / 2, box.y - 60)
      },
      'the window blurred': async (p) => {
        await p.waitForTimeout(700)
        await p.evaluate(() => window.dispatchEvent(new Event('blur')))
      }
    }
    for (const [why, release] of Object.entries(ends)) {
      const plain = await startedFont(null, MID_RULES)
      try {
        await holdFont(plain.p, 1, release)
        const ended = await fontPx(plain.p)
        assert.ok(ended > plain.font + 1, `${why}: the hold grew the font first (${plain.font} to ${ended})`)
        assert.deepEqual(await grayed(plain.p), [false, false], `${why}: room is left, so only the end of the hold stops the growth`)
        await plain.p.waitForTimeout(600)
        assert.equal(await fontPx(plain.p), ended, `${why}: no more growth`)
        await plain.p.mouse.up()
        assert.deepEqual(plain.errors, [])
      } finally {
        await plain.context.close()
      }
    }
  })

  it('a dragged pane is saved, and a page that starts with it saved shows the pane and the controls where the drag left them', async () => {
    const plain = await startedFont(null)
    try {
      await stable(() => pane(plain.p))
      await dragCorner(plain.p, 'ur', 0, -60)
      await dragCorner(plain.p, 'dl', -120, 0)
      const dragged = await stable(() => pane(plain.p))
      const moved = await controlsMoved(plain.p)
      const saved = await savedSizing(plain.p)
      assert.equal(saved.data.box.w > 0 && saved.data.box.h > 0, true, `a drag up and left is saved: ${JSON.stringify(saved)}`)
      const again = await startedFont(plantSizing(saved))
      try {
        assert.deepEqual(geometry(await stable(() => pane(again.p))), geometry(dragged))
        assert.equal(await controlsMoved(again.p), moved)
        assert.deepEqual(await savedSizing(again.p), saved, 'the start wrote nothing over it')
        assert.deepEqual(again.errors, [])
      } finally {
        await again.context.close()
      }
    } finally {
      await plain.context.close()
    }
  })

  // Saved as in the test below, so the fit applies less than was saved; a hidden pane has no width, so the next fit bails and the button's own click handler still runs.
  // The step once saved the last fit's smaller sizing over the saved one.
  it('a small-A press while the fit bails saves nothing over the saved sizing', async () => {
    const saved = { v: 0, data: { nudgePx: 2, box: { w: 900, h: 0, x: -900, y: 0 } } }
    const opened = await startedFont(plantSizing(saved), RULES)
    try {
      await stable(() => pane(opened.p))
      await hoverPane(opened.p)
      await opened.p.locator(FONT_BAR).waitFor({ state: 'visible' })
      await opened.p.evaluate((button) => {
        ;/** @type {HTMLElement} */ (document.querySelector('.puzzle-rules')).style.display = 'none'
        ;/** @type {HTMLElement} */ (document.querySelector(button)).click()
      }, FONT_BUTTON(-1))
      assert.deepEqual(await savedSizing(opened.p), saved)
      assert.deepEqual(opened.errors, [])
    } finally {
      await opened.context.close()
    }
  })

  it('a pointer press on the small A while the fit bails saves nothing over the saved sizing either (#1235)', async () => {
    const saved = { v: 0, data: { nudgePx: 2, box: { w: 900, h: 0, x: -900, y: 0 } } }
    const opened = await startedFont(plantSizing(saved), RULES)
    try {
      await stable(() => pane(opened.p))
      await hoverPane(opened.p)
      await opened.p.locator(FONT_BAR).waitFor({ state: 'visible' })
      await opened.p.evaluate((button) => {
        ;/** @type {HTMLElement} */ (document.querySelector('.puzzle-rules')).style.display = 'none'
        const el = /** @type {HTMLElement} */ (document.querySelector(button))
        el.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, buttons: 1, bubbles: true, clientX: 1, clientY: 1 }))
        window.dispatchEvent(new window.PointerEvent('pointerup', { button: 0, bubbles: true, clientX: 1, clientY: 1 }))
      }, FONT_BUTTON(-1))
      assert.deepEqual(await savedSizing(opened.p), saved)
      assert.deepEqual(opened.errors, [])
    } finally {
      await opened.context.close()
    }
  })

  // Saved in a larger window: here the drag runs past the board and the font is at the 150% cap, so neither applies in full.
  it('a fit that applies less of a saved sizing than was saved leaves the saved sizing as it was', async () => {
    const saved = { v: 0, data: { nudgePx: 2, box: { w: 900, h: 0, x: -900, y: 0 } } }
    const opened = await startedFont(plantSizing(saved), RULES)
    try {
      const now = await stable(() => pane(opened.p))
      assert.equal(now.left >= Math.floor(await boardRight(opened.p)), true, `the drag stopped at the board: pane left ${now.left}`)
      assert.equal(Math.abs(now.font - MAX_FONT_PX) < 0.01, true, `the font stopped at the cap: ${now.font}`)
      assert.deepEqual(await savedSizing(opened.p), saved)
      // The large A is grayed here, and its press must not save the capped offset over the saved one.
      await pressFont(opened.p, 1)
      assert.deepEqual(await savedSizing(opened.p), saved, 'after a press on the grayed large A')
      await opened.p.locator(FONT_BUTTON(1)).focus()
      await opened.p.keyboard.press('Enter')
      await opened.p.waitForTimeout(300)
      assert.deepEqual(await savedSizing(opened.p), saved, 'after Enter on the grayed large A')
      assert.deepEqual(opened.errors, [])
    } finally {
      await opened.context.close()
    }
  })

  it('a puzzle resized, then another opened in the same tab: the other starts at the default, and the first gets its sizing back', async () => {
    const opened = await startedFont(null)
    const { p } = opened
    try {
      const source = new URL(p.url()).pathname.slice(1)
      const fitted = await openInPlace(p, source, 'resizer-sizing-a')
      await clickFont(p, 1)
      assert.equal(await settle(() => fontPx(p), fitted.font + 1), fitted.font + 1, 'large A on puzzle A')
      await dragCorner(p, 'dl', -120, 0)
      const resized = await stable(() => pane(p))
      assert.equal(resized.left < fitted.left, true, `A dragged wider: left ${fitted.left} -> ${resized.left}`)
      assert.deepEqual(geometry(await openInPlace(p, source, 'resizer-sizing-b')), geometry(fitted), 'B at the default')
      assert.equal(await savedSizing(p), null, 'nothing is saved under B')
      assert.deepEqual(geometry(await openInPlace(p, source, 'resizer-sizing-a')), geometry(resized), 'A as it was resized')
      assert.deepEqual(opened.errors, [])
    } finally {
      await opened.context.close()
    }
  })

  it('an unreadable saved sizing is kept aside and the puzzle starts at the default', async () => {
    const plain = await startedFont(null)
    const bad = { v: 0, data: { nudgePx: 'big' } }
    const opened = await startedFont(plantSizing(bad))
    try {
      assert.equal(opened.font, plain.font)
      const key = await sizingKey(opened.p)
      assert.deepEqual(await opened.p.evaluate((key) => Framework.getData(key + '_unreadable'), key), bad)
    } finally {
      await plain.context.close()
      await opened.context.close()
    }
  })

  it('Reset puzzle size in the dialog clears the puzzle\'s sizing at once, and Restore defaults does not', async () => {
    const opened = await startedFont(null)
    const { p } = opened
    try {
      await clickFont(p, 1)
      await settle(async () => (await savedSizing(p)) !== null, true)
      await openScriptDialog(p, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      await p.getByRole('button', { name: 'Restore defaults' }).click()
      await closeDialogWith(p, 'Save', MAX_WIDTH_INPUT)
      assert.equal((await savedSizing(p)) !== null, true, 'Restore defaults leaves the sizing')
      await openScriptDialog(p, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      await p.getByRole('button', { name: 'Reset puzzle size' }).click()
      assert.equal(await settle(async () => (await savedSizing(p)) === null, true), true, 'the key is gone')
      assert.equal(await settle(() => fontPx(p), opened.font), opened.font, 'back at the automatic size')
    } finally {
      await opened.context.close()
    }
  })

  const width = async (p) => { const r = await stable(() => pane(p)); return Math.round(r.right - r.left) }

  it('a corner drag follows the pointer but saves once, on release (#1229)', async () => {
    const opened = await startedFont(null)
    const { p } = opened
    try {
      const start = await width(p)
      let midWidth
      let midSaved
      await dragCorner(p, 'ur', 100, 0, async () => {
        midWidth = await width(p)
        midSaved = await savedSizing(p)
      })
      assert.equal(midWidth > start + 50, true, `the pane followed the pointer, ${start} -> ${midWidth} px`)
      assert.equal(midSaved, null, 'nothing saved mid-drag')
      assert.equal(await settle(async () => (await savedSizing(p)) !== null, true), true, 'saved on release')
    } finally {
      await opened.context.close()
    }
  })

  it('Escape mid-drag puts the pane back as it was at the press, an earlier drag kept, and saves nothing, even after the release (#1229)', async () => {
    const opened = await startedFont(null)
    const { p } = opened
    try {
      const start = await width(p)
      await dragCorner(p, 'ur', 100, 0, async () => {
        assert.equal((await width(p)) > start + 50, true, 'the drag widened the pane')
        await p.keyboard.press('Escape')
      })
      assert.equal(await settle(() => width(p), start), start, 'back at the width of the press')
      assert.equal(await savedSizing(p), null)
      await dragCorner(p, 'ur', 60, 0)
      const dragged = await width(p)
      assert.equal(dragged > start + 30, true, `a drag that ends in a release widens the pane: ${start} -> ${dragged} px`)
      const saved = await savedSizing(p)
      await dragCorner(p, 'ur', 60, 0, async () => {
        assert.equal((await width(p)) > dragged + 30, true, 'a second drag widened it more')
        await p.keyboard.press('Escape')
      })
      assert.equal(await settle(() => width(p), dragged), dragged, 'back at the box of the first drag, not at the automatic fit')
      assert.deepEqual(await savedSizing(p), saved, 'the first drag is still saved')
    } finally {
      await opened.context.close()
    }
  })

  it('a double-click on a corner returns to the automatic fit, keeps the font offset and saves it (#1229)', async () => {
    const opened = await startedFont(null)
    const { p } = opened
    try {
      await clickFont(p, 1)
      const fitted = await width(p)
      await dragCorner(p, 'ur', 100, 0)
      await settle(async () => (await savedSizing(p))?.data?.box?.w > 0, true)
      const dragged = await width(p)
      assert.equal(dragged > fitted + 50, true, 'dragged wider')
      await hoverPane(p)
      await p.locator(CORNER('ur')).dblclick()
      assert.equal(await settle(async () => (await savedSizing(p))?.data?.box?.w === 0, true), true, 'box cleared in the save')
      assert.equal(await settle(() => width(p), fitted), fitted, 'the pane is back at the automatic fit')
      const saved = (await savedSizing(p)).data
      assert.equal(saved.nudgePx > 0, true, 'font offset kept')
    } finally {
      await opened.context.close()
    }
  })
})

// #2043. A drag moves the text only by what the new box itself calls for, as with no A press: the size picked with the A buttons stays. The reference is the same drag on a pane no A was pressed on.
describe('a corner drag after the A buttons keeps the picked size (#2043)', { concurrency: false }, () => {
  const startedOn = async (rules, presses) => {
    const opened = await rulesPage(LANDSCAPE, undefined, rules)
    try {
      await inject(opened.p)
      await settle(async () => (await fontPx(opened.p)) > 0, true)
      for (let n = 0; n < Math.abs(presses); n++) await clickFont(opened.p, Math.sign(presses))
      const picked = await stable(() => fontPx(opened.p))
      return { ...opened, picked }
    } catch (error) {
      await opened.context.close()
      throw error
    }
  }
  const dragged = async (rules, presses, corner, dx, dy) => {
    const opened = await startedOn(rules, presses)
    try {
      const start = await stable(() => pane(opened.p))
      await dragCorner(opened.p, corner, dx, dy)
      const now = await stable(() => pane(opened.p))
      assert.deepEqual(opened.errors, [])
      return { picked: opened.picked, start, now }
    } finally {
      await opened.context.close()
    }
  }
  const CASES = [
    { name: 'five small A presses, then a drag 60 px down', presses: -5, corner: 'dl', dx: 0, dy: 60 },
    { name: 'three large A presses, then a drag that makes the box shorter', presses: 3, corner: 'dl', dx: 0, dy: -60 }
  ]
  for (const { name, presses, corner, dx, dy } of CASES) {
    it(`${name}: the text is the picked size plus what the box calls for, as with no A press`, async () => {
      const plain = await dragged(FILLING_RULES, 0, corner, dx, dy)
      const wanted = await dragged(FILLING_RULES, presses, corner, dx, dy)
      const change = plain.now.font - plain.picked
      const expected = Math.min(MAX_FONT_PX, Math.max(MIN_FONT_PX, wanted.picked + change))
      // 1 px: the large A may have widened the pane, which changes what the box calls for a little.
      assert.equal(Math.abs(wanted.now.font - expected) <= 1, true, `picked ${wanted.picked} px, font after the drag ${wanted.now.font} px, expected ${expected} px (no A press: ${plain.picked} -> ${plain.now.font} px)`)
      if (dy < 0) assert.equal(wanted.now.font <= wanted.picked, true, `a box made shorter never grows the text: ${wanted.picked} -> ${wanted.now.font} px`)
    })
  }
  it('a drag that only widens the box leaves the picked size and the height as they were', async () => {
    const { picked, start, now } = await dragged(FILLING_RULES, -5, 'dl', -200, 0)
    assert.equal(now.font, picked)
    assert.equal(now.width > start.width, true, `width ${start.width} -> ${now.width}`)
    assert.equal(Math.abs(now.cssHeight - start.cssHeight) <= 1, true, `height ${start.cssHeight} -> ${now.cssHeight} px`)
  })
  it('in a dragged box one A press moves the text 1 px', async () => {
    const opened = await startedOn(FILLING_RULES, -5)
    try {
      await dragCorner(opened.p, 'dl', 0, 60)
      const start = await stable(() => fontPx(opened.p))
      await clickFont(opened.p, 1)
      assert.equal(await settle(() => fontPx(opened.p), start + 1), start + 1, 'large A')
      await clickFont(opened.p, -1)
      assert.equal(await settle(() => fontPx(opened.p), start), start, 'small A')
      assert.deepEqual(opened.errors, [])
    } finally {
      await opened.context.close()
    }
  })
})

// #2043, #2032. Two tabs of one profile, the older not reloaded: each saves only what was changed in it.
describe('an older tab keeps what a newer tab saved', { concurrency: false }, () => {
  const sizingKey = (p) => p.evaluate(() => 'AutoRulesResizer_sizing_' + String(Framework.app.puzzle.puzzleId || window.location.href))
  const savedSizing = async (p) => (await p.evaluate((key) => Framework.getData(key), await sizingKey(p)))?.data ?? null
  const tab = async (context, errorsOf) => {
    const { p, errors } = await addPage(context, [])
    await p.evaluate((rules) => {
      Framework.app.showMetaInfoUI({ title: 'Arrows and dots', author: 'Tester', rules })
      Framework.app.resize()
    }, FILLING_RULES)
    await inject(p)
    await settle(async () => (await fontPx(p)) > 0, true)
    errorsOf.push(errors)
    return p
  }
  const bothKept = async (firstAction, secondAction) => {
    const { context, p: opened, errors } = await rulesPage(LANDSCAPE, undefined, FILLING_RULES)
    try {
      await inject(opened)
      const errorsOf = [errors]
      const second = await tab(context, errorsOf)
      await firstAction(second)
      await secondAction(opened)
      return await savedSizing(opened)
    } finally {
      await context.close()
    }
  }
  const largerA = async (p) => {
    await clickFont(p, 1)
    await settle(async () => (await savedSizing(p))?.nudgePx > 0, true)
  }
  const dragWider = async (p) => {
    await dragCorner(p, 'ur', 100, 0)
    await settle(async () => (await savedSizing(p))?.box?.w > 0, true)
  }
  it('a corner drag in the older tab keeps the text size the newer tab set', async () => {
    const saved = await bothKept(largerA, dragWider)
    assert.equal(saved.nudgePx, 1, 'the text size')
    assert.equal(saved.box.w > 0, true, 'the drag')
  })
  it('a double-click on a corner in the older tab clears the drag and keeps the text size the newer tab set', async () => {
    const saved = await bothKept(largerA, async (p) => {
      await dragWider(p)
      await hoverPane(p)
      await p.locator(CORNER('ur')).dblclick()
      await settle(async () => (await savedSizing(p))?.box?.w, 0)
    })
    assert.equal(saved.nudgePx, 1, 'the text size')
    assert.equal(saved.box.w, 0, 'the drag is cleared')
  })
  it('Enter on a focused A button in the older tab keeps the drag the newer tab made', async () => {
    const saved = await bothKept(dragWider, async (p) => {
      await hoverPane(p)
      await p.locator(FONT_BUTTON(1)).focus()
      await p.keyboard.press('Enter')
      await settle(async () => (await savedSizing(p))?.nudgePx, 1)
    })
    assert.equal(saved.nudgePx, 1, 'the text size')
    assert.equal(saved.box.w > 0, true, 'the drag')
  })
  it('an A press in the older tab keeps the drag the newer tab made', async () => {
    const saved = await bothKept(dragWider, largerA)
    assert.equal(saved.nudgePx, 1, 'the text size')
    assert.equal(saved.box.w > 0, true, 'the drag')
  })
})

// #2032: the limits dialog saves only the limit changed in its tab.
describe('the limits dialog in an older tab keeps the limit a newer tab saved (#2032)', { concurrency: false }, () => {
  it('Restore defaults and Save still clear a limit the newer tab saved', async () => {
    const { context, p: older, errors } = await rulesPage(LANDSCAPE)
    try {
      await inject(older)
      const { p: newer } = await addPage(context, [])
      await inject(newer)
      await openScriptDialog(newer, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      await newer.locator(MAX_WIDTH_INPUT).fill('640')
      await closeDialogWith(newer, 'Save', MAX_WIDTH_INPUT)
      await openScriptDialog(older, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      await dialogButton(older, 'Restore defaults').click()
      await closeDialogWith(older, 'Save', MAX_WIDTH_INPUT)
      assert.equal(await older.evaluate((key) => Framework.getData(key), MAX_WIDTH_KEY), null)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
  it('Paste settings still sets the limit it carries, though this tab already shows it, and keeps the other limit the newer tab saved', async () => {
    const opened = await openWith(browser(), [], { contextOptions: { viewport: LANDSCAPE, permissions: ['clipboard-read', 'clipboard-write'] } })
    const { context, p: older, errors } = opened
    try {
      await older.evaluate((rules) => { Framework.app.showMetaInfoUI({ title: 'Arrows and dots', author: 'Tester', rules }); Framework.app.resize() }, RULES)
      await inject(older)
      const { p: newer } = await addPage(context, [])
      await inject(newer)
      await openScriptDialog(newer, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      await newer.locator(MAX_WIDTH_INPUT).fill('640')
      await newer.locator(MAX_HEIGHT_INPUT).fill('300')
      await closeDialogWith(newer, 'Save', MAX_WIDTH_INPUT)
      await older.bringToFront()
      await openScriptDialog(older, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
      await paste(older, JSON.stringify({ AutoRulesResizer_maxWidth: null }))
      assert.equal(await older.evaluate((key) => Framework.getData(key), MAX_WIDTH_KEY), null)
      assert.equal(await older.evaluate((key) => Framework.getData(key)?.data ?? null, MAX_HEIGHT_KEY), 300, 'the newer tab\'s height')
      await closeDialogWith(older, 'Cancel', MAX_WIDTH_INPUT)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
  it('a Save of the max height keeps the max width the newer tab saved', async () => {
    const { context, p: older, errors } = await rulesPage(LANDSCAPE)
    try {
      await inject(older)
      const { p: newer } = await addPage(context, [])
      await inject(newer)
      const saveLimit = async (p, input, value) => {
        await openScriptDialog(p, 'Auto Rules Resizer', MAX_WIDTH_INPUT)
        await p.locator(input).fill(value)
        await closeDialogWith(p, 'Save', MAX_WIDTH_INPUT)
      }
      const limit = (p, key) => p.evaluate((key) => Framework.getData(key)?.data ?? null, key)
      await saveLimit(newer, MAX_WIDTH_INPUT, '640')
      await saveLimit(older, MAX_HEIGHT_INPUT, '300')
      assert.equal(await limit(older, MAX_WIDTH_KEY), 640, 'the newer tab\'s limit')
      assert.equal(await limit(older, MAX_HEIGHT_KEY), 300, 'the older tab\'s limit')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
