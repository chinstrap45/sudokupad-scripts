// Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { closeDialogWith, openScriptDialog, openSettings } from './settings.mjs'
import { clickCell, gridPoint, placeNote } from './board.mjs'
import { openPenTool, PAGE_BUTTON, penEntries } from './pen.mjs'
import { keydownDefaults } from './input.mjs'
import { settle } from './settle.mjs'

export const BLACK = 'rgb(0, 0, 0)'
export const DIGITS = '1234567890'
export const LETTER_MODE_KEY = 'ToolLetter_letterMode'
/** @param {import('playwright').Page} p */
export const numberPadText = (p) => p.evaluate(() => [...document.querySelectorAll('.controls-buttons .digit')].map((d) => d.textContent).join(''))
// Each script's element ids, named here because a shared module imports no script's fixtures; fixtures and suites import them from here.
export const AUTO_COLOR_CELLS_BUTTON = '#control-colorbydigit'
export const TEXT_ANYWHERE_BUTTON = '#control-textanywhere'
export const TEXT_ANYWHERE_EDITOR = '#text-anywhere-dialog'
export const TEXT_ANYWHERE_STYLE = '#text-anywhere-style'
export const EXTRAS_EDITOR = '#pen-tool-extras-editor'
export const PEN_TOOL_EXTRAS_STYLE = 'style#pen-tool-extras-style'
export const PUZZLE_HISTORY_DIALOG = '#puzzle-history-dialog'
const DARK_PAGE_DIALOG = '#dark-page-dialog'
export const DARK_PAGE_STYLE = '#dark-page-style'
export const LARGE_PUZZLE_TOOLS_DIALOG = '#large-puzzle-tools-dialog'
export const UI_TWEAKS_DIALOG = '#ui-tweaks-dialog'
// The halo size UI Tweaks saves, which a test seeds before the page loads.
export const UI_TWEAKS_HALO_KEY = 'svencodes_UiTweaks_markHalo'
export const UI_TWEAKS_BAR = '#sudokupad-scripts-notices [data-script="ui-tweaks"]'
export const UI_TWEAKS_STYLE = '#ui-tweaks-style'
export const AUTO_RULES_RESIZER_STYLE = '#auto-rules-resizer-style'
export const GRID_LABELS_STYLE = '#adjustable-grid-labels-style'
export const GRID_LABELS = '#adjustable-grid-labels-numbers text'
export const GRID_LABELS_DIALOG = '#adjustable-grid-labels-dialog'
export const GRID_LABELS_BUTTON = '#control-adjustablegridlabels'
export const GRID_LABELS_MENU = '#adjustable-grid-labels-menu'
// SudokuPad's own Show Row/Col Labels group, which Adjustable Grid Labels hides.
export const SUDOKUPAD_LABELS = '#labels-rowcol'
const LABEL_PREFIX = 'Auto Color Cells: '
/** @param {import('playwright').Page} p */
export const labelOn = async (p) => {
  const label = await p.locator(AUTO_COLOR_CELLS_BUTTON).getAttribute('aria-label')
  return label?.startsWith(LABEL_PREFIX) ? label.slice(LABEL_PREFIX.length) : label
}
// The layer Auto Color Cells paints in, one path a cell, which starts at the cell's middle.
export const AUTO_COLOR_LAYER = '#auto-color-cells-layer'
const CELL_PX = 64
/** @param {number} row @param {number} col */
export const autoColorAt = (row, col) => `${AUTO_COLOR_LAYER} path[d^="M${((col + 0.5) * CELL_PX).toFixed(2)} ${((row + 0.5) * CELL_PX).toFixed(2)}"]`
// The colors on the cells themselves, the player's, and the one Auto Color Cells paints on each cell, by index: '' for none, and every path's when a cell has two.
/** @type {(p: import('playwright').Page) => Promise<{ player: string[][], painted: string[] }>} */
export const cellColorsOf = (p) => p.evaluate(([layer, size]) => {
  const { cells } = Framework.app.puzzle
  const keys = new Map()
  document.querySelectorAll(`${layer} path`).forEach((path) => {
    const [x, y] = path.getAttribute('d').slice(1).split(' ').map((n) => Math.floor(parseFloat(n) / Number(size)))
    const at = `${y},${x}`
    keys.set(at, `${keys.get(at) ?? ''}${/cell-color color-(\S+)/.exec(path.getAttribute('class'))[1]}`)
  })
  return { player: cells.map((c) => [...(c.colours || [])].map(String)), painted: cells.map((c) => keys.get(`${c.row},${c.col}`) ?? '') }
}, /** @type {const} */ ([AUTO_COLOR_LAYER, CELL_PX]))
// What is on each cell: the player's colors, and the script's with them where it shows one too, as it does beside a transparent color.
/** @type {(p: import('playwright').Page) => Promise<string[][]>} */
export const shownColorsOf = async (p) => {
  const { player, painted } = await cellColorsOf(p)
  return player.map((colours, i) => painted[i] === '' ? colours : [...colours, painted[i]])
}
const LETTER_TOGGLE = 'button[data-control="toggleletter"]'

const settingsEntry = async (p, text) => {
  const menu = await openSettings(p)
  await menu.locator('button, [role=button]').filter({ hasText: text }).first().waitFor({ state: 'visible' })
}

/** @param {string} key @param {string[]} digits */
export const group = (key, digits) => ({ key, digits })
export const ODD_EVEN = [group('1', ['1', '3', '5', '7', '9']), group('2', ['0', '2', '4', '6', '8'])]

// Auto Color Cells' saved mode and the localStorage key Framework.setData stores it at, typed here per docs/adr/0001-live-tests-type-storage-keys.md.
export const AUTO_COLOR_CELLS_MODE_KEY = 'ColorByDigit_ticks'
export const AUTO_COLOR_CELLS_MODE_STORAGE_KEY = `svencodes_${AUTO_COLOR_CELLS_MODE_KEY}`
export const AUTO_COLOR_CELLS_ON = { on: true }
// Auto Color Cells starts off on a fresh install, so a run about every script at work saves it on before the page loads, and only
// while no mode is saved, so a reload keeps the run's own.
/** @param {import('playwright').Page} p */
export const seedAutoColorCellsOn = (p) => p.addInitScript(([key, value]) => {
  if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value)
}, [AUTO_COLOR_CELLS_MODE_STORAGE_KEY, JSON.stringify(AUTO_COLOR_CELLS_ON)])

// `dialog`: `asDefault`, where there is one, is what Copy writes for a setting at its default and the script saves as no key; `saved` is a value saved under
// `key`, inside a `{ v, data }` envelope where `enveloped` is set; `badKey` and `bad` are a value the script's reader refuses.
// `ready` runs after Start Puzzle and the injection, `act` and then `control` after `ready`.
export const SCRIPTS = [
  {
    name: 'Auto Color Cells',
    file: 'auto-color-cells.user.js',
    button: AUTO_COLOR_CELLS_BUTTON,
    dialog: { owns: /^ColorByDigit_/, editor: '#color-by-digit-editor', key: 'ColorByDigit_profiles', saved: { profiles: [{ name: 'Mine', groups: ODD_EVEN }], active: 0 }, enveloped: true, badKey: 'ColorByDigit_addedPreloads', bad: 'sideways' },
    ready: (p) => p.locator(AUTO_COLOR_CELLS_BUTTON).waitFor({ state: 'attached' }),
    control: (p) => p.locator(AUTO_COLOR_CELLS_BUTTON).waitFor({ state: 'visible' }),
    act: async (p) => {
      const colored = async () => (await shownColorsOf(p)).some((colours) => colours.length > 0)
      assert.equal(await labelOn(p), 'Off')
      assert.equal(await colored(), false, 'a fresh install colored nothing')
      await p.click(AUTO_COLOR_CELLS_BUTTON)
      assert.equal(await settle(() => labelOn(p), 'On'), 'On')
      assert.equal(await settle(colored, true), true, 'On colored a cell')
    }
  },
  {
    name: 'Dark Page',
    file: 'dark-page.user.js',
    style: DARK_PAGE_STYLE,
    dialog: { owns: /^DarkPage_/, editor: DARK_PAGE_DIALOG, key: 'DarkPage_color', saved: '#336699', asDefault: '#000000', badKey: 'DarkPage_color', bad: 'blue' },
    ready: (p) => p.locator(DARK_PAGE_STYLE).waitFor({ state: 'attached' }),
    control: (p) => settingsEntry(p, /^\s*Dark Page\s*$/),
    act: async (p) => {
      const background = () => p.evaluate(() => window.getComputedStyle(document.body).backgroundColor)
      assert.equal(await settle(background, BLACK), BLACK)
    }
  },
  {
    name: 'UI Tweaks',
    file: 'ui-tweaks.user.js',
    style: UI_TWEAKS_STYLE,
    dialog: { owns: /^UiTweaks_/, editor: UI_TWEAKS_DIALOG, key: 'UiTweaks_hideSelect', saved: true, asDefault: false, badKey: 'UiTweaks_hideSelect', bad: 'yes' },
    ready: async (p) => {
      await p.locator(UI_TWEAKS_STYLE).waitFor({ state: 'attached' })
      await p.evaluate(() => Framework.setSetting('toolletter', true))
      await p.locator(LETTER_TOGGLE).waitFor({ state: 'attached' })
    },
    control: (p) => settingsEntry(p, /^\s*UI Tweaks\s*$/),
    // A prevented default alone would pass without the script: SudokuPad's own Tab toggle prevents it too.
    act: async (p) => {
      assert.deepEqual(await keydownDefaults(p, 'Tab'), [true])
      assert.equal(await settle(() => numberPadText(p), DIGITS), DIGITS, 'the number pad stayed on digits')
      assert.equal(await p.evaluate((key) => Framework.getData(key), LETTER_MODE_KEY), null, 'no letter mode was saved')
      const select = p.locator('.controls-aux [data-control="select"]')
      await select.waitFor({ state: 'visible' })
      await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
      await p.locator(`${UI_TWEAKS_DIALOG} input[data-option="hideSelect"]`).check()
      await p.locator('.dialog button').filter({ hasText: /^\s*Save\s*$/ }).click()
      await select.waitFor({ state: 'hidden' })
    }
  },
  {
    name: 'Auto Rules Resizer',
    file: 'auto-rules-resizer.user.js',
    style: AUTO_RULES_RESIZER_STYLE,
    dialog: { owns: /^AutoRulesResizer_/, editor: '#rules-resizer-dialog', key: 'AutoRulesResizer_maxWidth', saved: 640, enveloped: true, asDefault: null, badKey: 'AutoRulesResizer_maxHeight', bad: 'tall' },
    ready: async (p) => {
      await p.locator(AUTO_RULES_RESIZER_STYLE).waitFor({ state: 'attached' })
      await p.evaluate(() => {
        Framework.app.showMetaInfoUI({ title: 'Rules', author: 'Tester', rules: 'Normal sudoku rules apply. Digits along an arrow sum to the digit in its circle.' })
        Framework.app.resize()
      })
    },
    control: async (p) => {
      const box = await p.locator('.puzzle-rules').boundingBox()
      await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await p.locator('#auto-rules-resizer-font').waitFor({ state: 'visible' })
    },
    // 17.6 px is SudokuPad's own rules font.
    act: async (p) => {
      const font = () => p.evaluate(() => parseFloat(window.getComputedStyle(document.querySelector('.puzzle-rules')).fontSize))
      assert.equal(await settle(async () => (await font()) > 17.6, true), true)
    }
  },
  {
    name: 'Pen Tool Extras',
    file: 'pen-tool-extras.user.js',
    style: PEN_TOOL_EXTRAS_STYLE,
    dialog: { owns: /^(PenColor_|EdgeMarks_)/, editor: EXTRAS_EDITOR, key: 'PenColor_thickness', saved: 9, asDefault: 5, badKey: 'PenColor_opacity', bad: 7 },
    ready: async (p) => {
      await p.locator(PEN_TOOL_EXTRAS_STYLE).waitFor({ state: 'attached' })
      await p.evaluate(() => Framework.setSetting('toolpen', true))
      await p.locator('#control-pen').waitFor({ state: 'visible' })
      assert.equal(await openPenTool(p), true, 'the pen tool opened')
    },
    control: (p) => p.locator(PAGE_BUTTON).waitFor({ state: 'visible' }),
    act: async (p) => {
      const [x, edgeY] = await gridPoint(p, [2, 2.5])
      const y = edgeY + 2
      const edge = async () => (await penEntries(p)).map((v) => v.split(':')[1][0])
      await p.mouse.click(x, y)
      assert.deepEqual(await settle(edge, ['4']), ['4'], 'the first click made SudokuPad\'s X')
      await p.mouse.click(x, y)
      assert.deepEqual(await settle(edge, ['m']), ['m'], 'the second click made the arrow')
    }
  },
  {
    name: 'Puzzle History',
    file: 'puzzle-history.user.js',
    // Opening the settings here would press their button under another script's notice (attack 56).
    ready: (p) => p.locator('.puzzle-history-top-button').waitFor({ state: 'attached' }),
    control: (p) => settingsEntry(p, /^\s*Puzzle History\s*$/),
    act: async (p) => {
      await clickCell(p, 1, 2)
      await p.keyboard.press('5')
      await p.evaluate(() => {
        Framework.app.puzzle.saveProgress(true)
        window.dispatchEvent(new PageTransitionEvent('pagehide'))
      })
      await openScriptDialog(p, 'Puzzle History', PUZZLE_HISTORY_DIALOG)
      await p.locator(`${PUZZLE_HISTORY_DIALOG} li a`).waitFor()
      await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    }
  },
  {
    name: 'Large Puzzle Tools',
    file: 'large-puzzle-tools.user.js',
    dialog: { owns: /^LargePuzzleTools_/, editor: LARGE_PUZZLE_TOOLS_DIALOG, key: 'LargePuzzleTools_minimapSize', saved: 300, asDefault: 200, badKey: 'LargePuzzleTools_minimapCorner', bad: 'middle' },
    // Its first run turns SudokuPad's Test Large Puzzle UI on, so a script's turn-on is the sign it has started.
    ready: (p) => p.waitForFunction(() => Framework.getSetting('largepuzzle') === true),
    control: (p) => settingsEntry(p, /^\s*Large Puzzle Tools\s*$/),
    act: async (p) => {
      assert.equal(await p.evaluate(() => Framework.getSetting('largepuzzle')), true, 'the first run turned Test Large Puzzle UI on')
    }
  },
  {
    name: 'Text Anywhere',
    file: 'text-anywhere.user.js',
    button: TEXT_ANYWHERE_BUTTON,
    style: TEXT_ANYWHERE_STYLE,
    dialog: { owns: /^TextAnywhere_/, editor: TEXT_ANYWHERE_EDITOR, key: 'TextAnywhere_width', saved: 3.5, badKey: 'TextAnywhere_width', bad: 500 },
    ready: (p) => p.locator(TEXT_ANYWHERE_BUTTON).waitFor({ state: 'attached' }),
    control: (p) => p.locator(TEXT_ANYWHERE_BUTTON).waitFor({ state: 'visible' }),
    act: (p) => placeNote(p, [2.5, 2.5], '15')
  },
  {
    name: 'Adjustable Grid Labels',
    file: 'adjustable-grid-labels.user.js',
    button: GRID_LABELS_BUTTON,
    style: GRID_LABELS_STYLE,
    dialog: { owns: /^AdjustableGridLabels_/, editor: GRID_LABELS_DIALOG, key: 'AdjustableGridLabels_fontSize', saved: 110, enveloped: true, asDefault: 60, badKey: 'AdjustableGridLabels_sides', bad: 'yes' },
    ready: (p) => p.locator(GRID_LABELS).first().waitFor({ state: 'attached' }),
    control: (p) => settingsEntry(p, /^\s*Adjustable Grid Labels\s*$/),
    act: async (p) => {
      const nine = DIGITS.slice(0, 9).split('')
      assert.equal(await settle(() => p.locator(GRID_LABELS).count(), 18), 18, 'nine labels on each of two sides')
      const all = await p.locator(GRID_LABELS).allTextContents()
      for (let side = 0; side < 2; side++) assert.deepEqual(all.slice(side * 9, side * 9 + 9), nine, `side ${side}`)
      await p.evaluate(() => Framework.setSetting('labelrowscols', true))
      await p.locator(`${SUDOKUPAD_LABELS} text`).first().waitFor({ state: 'attached' })
      assert.equal(await p.locator(SUDOKUPAD_LABELS).evaluate((g) => window.getComputedStyle(g).display), 'none', 'SudokuPad\'s labels are hidden')
    }
  }
]

/** @param {string} file */
export const scriptRecord = (file) => SCRIPTS.find((script) => script.file === file)

/** @param {import('playwright').Page} p */
export const openExtrasEditor = (p) => openScriptDialog(p, 'Pen Tool Extras', EXTRAS_EDITOR)
/** @param {import('playwright').Page} p @param {string} text */
export const closeExtrasEditorWith = (p, text) => closeDialogWith(p, text, EXTRAS_EDITOR)

// `open` opens the dialog the way a user finds it.
export const SETTINGS_SCRIPTS = SCRIPTS.filter((script) => script.dialog).map(({ name, file, dialog }) => ({
  file,
  entry: name,
  ...dialog,
  open: (p) => openScriptDialog(p, name, dialog.editor)
}))

/** @param {string} file */
export const settingsScript = (file) => SETTINGS_SCRIPTS.find((script) => script.file === file)

export const AUTO_COLOR_CELLS_DIALOG = settingsScript('auto-color-cells.user.js')
