// Prototype (#1630): SudokuPad's digit outline as one SVG filter halo per text group, against its per-element CSS stroke.
// Throwaway: it injects CSS and filters into the recorded page and ships no script change. The note is README.md beside it.
// Run: node docs/research/digit-outline-halo/digit-outline-halo.mjs [pictures|ink|cost]   (no argument runs all three)
// Pictures are written beside this file; `ink` and `cost` print JSON.
/* global Framework, PuzzleLoader */
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { closeRouted } from '../../../live/cache.mjs'
import { openPage, readyForPicture, startPuzzle } from '../../../live/page.mjs'
import { puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'
import { addScripts, scriptSource } from '../../../live/session.mjs'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const GROUPS = ['cell-givens', 'cell-pencilmarks', 'cell-candidates', 'cell-values'] // in SudokuPad's paint order

// Widths are the CSS stroke width in board units. A stroke is centred on the glyph's edge and painted under the fill, so it shows
// half its width; the halos use that half as their radius, so both outlines reach equally far.
const textOf = (groups) => groups.map((id) => `#svgrenderer #${id} text`).join(', ')
const strokeCss = (width) => `${textOf(GROUPS)} { stroke: var(--puzzle-outlines) !important; stroke-width: ${width}px !important; }`
const NO_STROKE = `${textOf(GROUPS)} { stroke: none !important; }`
// The named groups get a halo in place of their stroke; the other groups keep a stroke of the same width.
const haloCss = (width, halos) => strokeCss(width) + ` ${textOf(halos)} { stroke: none !important; }` +
  halos.map((id) => ` #svgrenderer #${id} { filter: url(#halo-${id}); }`).join('')

// The halo's color: SudokuPad's own outline color, or Dark Page's page color, which the Dark Page sheet shows beside it.
const OUTLINES = 'var(--puzzle-outlines)'
const PAGE_COLOR = 'var(--dark-page-color)'
const SHAPES = {
  dilate: (r) => `<feMorphology in="SourceAlpha" operator="dilate" radius="${r}" result="shape"/>`,
  // Blur by r / 1.5, then cut at the alpha a straight edge has r units out (the normal curve at -1.5 sigma); 20 keeps the cut soft.
  blur: (r) => `<feGaussianBlur in="SourceAlpha" stdDeviation="${r / 1.5}" result="soft"/>` +
    '<feComponentTransfer in="soft" result="shape"><feFuncA type="linear" slope="20" intercept="-0.836"/></feComponentTransfer>'
}

// `kind`: 'none' (no outline), 'stroke' (SudokuPad's, at `width`), 'dilate' or 'blur' (a halo on each of `halos`, reaching width / 2).
async function outline (p, kind, width = 0, color = OUTLINES, halos = GROUPS) {
  await p.evaluate(({ css, filters }) => {
    document.getElementById('halo-style')?.remove()
    document.getElementById('halo-defs')?.remove()
    const style = document.head.appendChild(document.createElement('style'))
    style.id = 'halo-style'
    style.textContent = css
    if (!filters) return
    const svg = document.getElementById('svgrenderer')
    const defs = svg.appendChild(document.createElementNS(svg.namespaceURI, 'defs'))
    defs.id = 'halo-defs'
    const { x, y, width, height } = svg.viewBox.baseVal
    defs.innerHTML = filters.replaceAll('REGION', `filterUnits="userSpaceOnUse" x="${x}" y="${y}" width="${width}" height="${height}"`)
  }, {
    css: kind === 'none' ? NO_STROKE : kind === 'stroke' ? strokeCss(width) : haloCss(width, halos),
    filters: SHAPES[kind] && halos.map((id) => `<filter id="halo-${id}" REGION color-interpolation-filters="sRGB">` +
      `${SHAPES[kind](width / 2)}<feFlood style="flood-color: ${color}"/><feComposite in2="shape" operator="in" result="halo"/>` +
      '<feMerge><feMergeNode in="halo"/><feMergeNode in="SourceGraphic"/></feMerge></filter>').join('')
  })
}

// Entries through SudokuPad's own actions, one digit at a time, as the number pad does.
const put = (p, list) => p.evaluate((entries) => {
  const a = Framework.app
  for (const [row, col, type, digits] of entries) {
    for (const digit of digits) {
      a.deselect()
      a.select(a.grid.getCell(row, col))
      a.act({ type, arg: digit })
    }
  }
  a.deselect()
}, list)

// Row 1 of the recorded puzzle (givens 5 3 . . 7) and rows below it hold every case the questions ask about.
const CASES = [
  // center marks of 6 to 9 digits, the 8 and 9 in neighbouring cells
  [0, 2, 'candidates', '124689'], [0, 3, 'candidates', '1246789'], [0, 5, 'candidates', '12456789'], [0, 6, 'candidates', '123456789'], [0, 7, 'candidates', '123456789'],
  // corner marks, four and nine, then corner and center in one cell
  [1, 1, 'pencilmarks', '1289'], [1, 2, 'pencilmarks', '123456789'], [2, 0, 'pencilmarks', '123456789'], [2, 0, 'candidates', '456789'],
  // digits in adjacent cells
  [3, 1, 'value', '8'], [3, 2, 'value', '8'], [3, 3, 'value', '8'], [4, 1, 'value', '6'], [4, 2, 'value', '9']
]

async function board (browser, { dark = false, scale = 1, entries = CASES } = {}) {
  const { context, p } = await openPage(browser, {
    contextOptions: { deviceScaleFactor: scale },
    seed: dark ? (page) => page.addInitScript(() => window.localStorage.setItem('svencodes_DarkPage_color', JSON.stringify('#121212'))) : undefined
  })
  await startPuzzle(p)
  if (dark) await addScripts(p, [{ code: scriptSource('dark-page.user.js') }])
  await put(p, entries)
  return { context, p }
}

// The screen rectangle of the cells [row, col] to [row2, col2].
const rect = (p, [row, col, row2, col2]) => p.evaluate(([r, c, r2, c2]) => {
  const at = (row, col) => Framework.app.puzzle.cells.find((x) => x.row === row && x.col === col).elem.getBoundingClientRect()
  const a = at(r, c)
  const b = at(r2, c2)
  return { x: a.left, y: a.top, width: b.right - a.left, height: b.bottom - a.top }
}, [row, col, row2, col2])

async function shot (p, cells) {
  await readyForPicture(p)
  return (await p.screenshot({ clip: await rect(p, cells), animations: 'disabled', caret: 'hide' })).toString('base64')
}

// Lays the shots out as a labelled table and takes one picture of it, at the shots' own pixels.
async function sheet (browser, path, columns, rows) {
  const context = await browser.newContext({ viewport: { width: 400, height: 300 } })
  const p = await context.newPage()
  await p.setContent(`<body style="margin:0;font:13px sans-serif;background:#888"><table style="border-spacing:6px">
    <tr><th></th>${columns.map((c) => `<th>${c}</th>`).join('')}</tr>
    ${rows.map(([label, shots, shown = 1]) => `<tr><th style="text-align:left">${label}</th>${shots.map((s) => `<td><img style="display:block;zoom:${shown}" src="data:image/png;base64,${s}"></td>`).join('')}</tr>`).join('')}
  </table></body>`)
  await p.locator('table').screenshot({ path: `${HERE}${path}` })
  await context.close()
}

async function pictures (browser) {
  const VARIANTS = [['stroke', 'today: stroke'], ['dilate', 'halo: dilate'], ['blur', 'halo: blur']]
  const WIDTHS = [4, 6]
  const shootAll = async (options, cellsList) => {
    const { context, p } = await board(browser, options)
    const out = cellsList.map(() => [])
    for (const width of WIDTHS) {
      for (const [i, cells] of cellsList.entries()) out[i][width] = []
      for (const [kind] of VARIANTS) {
        await outline(p, kind, width)
        for (const [i, cells] of cellsList.entries()) out[i][width].push(await shot(p, cells))
      }
    }
    await closeRouted(context)
    return out
  }
  const columns = VARIANTS.map(([, label]) => label)
  const rowsOf = (byWidth, label = '') => WIDTHS.map((width) => [`${label}${width}px`, byWidth[width]])

  const [marks, mixed] = await shootAll({}, [[0, 2, 0, 7], [1, 0, 4, 3]])
  await sheet(browser, 'center-marks.png', columns, rowsOf(marks))
  await sheet(browser, 'corner-marks-and-digits.png', columns, rowsOf(mixed))

  // Corners: one device-scale-4 look, since at the picture options' scale of 1 a 3 unit corner is about 4 pixels.
  const [plain] = await shootAll({}, [[3, 1, 4, 2]])
  const [zoomed] = await shootAll({ scale: 4 }, [[3, 1, 4, 2]])
  await sheet(browser, 'corner-shape.png', columns, [...rowsOf(plain, 'scale 1, '), ...rowsOf(zoomed, 'scale 4, ')])

  // On Dark Page the board itself stays light, so the halo is shown in both colors.
  const { context, p } = await board(browser, { dark: true })
  const dark = []
  for (const width of WIDTHS) {
    const shots = []
    for (const [kind, color] of [['stroke'], ['dilate', PAGE_COLOR], ['dilate', OUTLINES]]) {
      await outline(p, kind, width, color)
      shots.push(await shot(p, [0, 2, 1, 5]))
    }
    dark.push([`${width}px`, shots])
  }
  await closeRouted(context)
  await sheet(browser, 'dark-page.png', ['today: stroke', 'halo: page color', 'halo: outline color'], dark)
}

// Ink lost: the digits' dark pixels in a picture with no outline that a variant's picture paints much lighter. Only the digits are
// drawn (every other layer hidden, on white), so what turns a dark pixel light is another digit's outline.
async function ink (browser) {
  const SCENES = {
    'one center mark, 9 digits': [[0, 2, 'candidates', '123456789']],
    'one center mark, 6 digits': [[0, 2, 'candidates', '124689']],
    'center marks in adjacent cells': [[0, 6, 'candidates', '123456789'], [0, 7, 'candidates', '123456789']],
    'one cell, 9 corner marks': [[0, 2, 'pencilmarks', '123456789']],
    'one cell, corner and center marks': [[2, 0, 'pencilmarks', '123456789'], [2, 0, 'candidates', '123456789']],
    'digits in adjacent cells': [[3, 1, 'value', '8'], [3, 2, 'value', '8'], [3, 3, 'value', '8']]
  }
  const ONLY_DIGITS = `#svgrenderer > :not(${GROUPS.map((id) => `#${id}`).join(', ')}, defs) { display: none !important }
    #svgrenderer, body { background: #fff !important } #cell-givens { display: none !important }`
  const variants = [['stroke', 2], ['stroke', 4], ['stroke', 6], ['dilate', 4], ['dilate', 6], ['blur', 4], ['blur', 6], ['blur', 4, ['cell-candidates'], 'center marks only '], ['blur', 6, ['cell-candidates'], 'center marks only ']]
  const result = {}
  for (const [name, entries] of Object.entries(SCENES)) {
    const { context, p } = await board(browser, { entries, scale: 4 })
    await p.addStyleTag({ content: ONLY_DIGITS })
    const cells = [Math.min(...entries.map((e) => e[0])), Math.min(...entries.map((e) => e[1])), Math.max(...entries.map((e) => e[0])), Math.max(...entries.map((e) => e[1]))]
    await outline(p, 'none')
    const bare = await shot(p, cells)
    result[name] = {}
    for (const [kind, width, halos, label = ''] of variants) {
      await outline(p, kind, width, OUTLINES, halos)
      result[name][`${label}${kind} ${width}px`] = await lost(p, bare, await shot(p, cells))
    }
    await closeRouted(context)
  }
  console.log(JSON.stringify(result, null, 2))
}

// The percentage of `bare`'s dark pixels that are at least 64 levels lighter in `other`.
const lost = (p, bare, other) => p.evaluate(async (images) => {
  const [a, b] = await Promise.all(images.map(async (data) => {
    const img = new window.Image()
    img.src = `data:image/png;base64,${data}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const g = canvas.getContext('2d')
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, img.width, img.height).data
    return Array.from({ length: d.length / 4 }, (_, i) => 0.2126 * d[4 * i] + 0.7152 * d[4 * i + 1] + 0.0722 * d[4 * i + 2])
  }))
  let dark = 0
  let gone = 0
  for (let i = 0; i < a.length; i++) {
    if (a[i] >= 128) continue
    dark++
    if (b[i] - a[i] >= 64) gone++
  }
  return Math.round(1000 * gone / dark) / 10
}, [bare, other])

// The time from an entry, or an Undo, to the picture that shows it, on a 16x16 with marks in every cell. The screenshot makes
// Chromium rasterise the frame, which two animation frames alone do not wait for; `frameMs` is the two frames, `paintedMs` both.
async function cost (browser) {
  const SIZE = 16
  const RUNS = 30
  const result = {}
  for (const scale of [1, 2]) {
    const { context, p } = await openPage(browser, { contextOptions: { deviceScaleFactor: scale } })
    await startPuzzle(p)
    const id = await puzzleIdFor(p, puzzleData({ id: 'halo-16', rows: SIZE, cols: SIZE, boxRows: 4, boxCols: 4 }))
    await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
    await startPuzzle(p)
    await p.waitForFunction((size) => typeof PuzzleLoader !== 'undefined' && Framework.app.puzzle.cells.length === size * size, SIZE)
    // Every cell but the last row: a center mark of six and four corner marks.
    await p.evaluate((size) => {
      const a = Framework.app
      for (const [type, digits] of [['candidates', '123456'], ['pencilmarks', '1234']]) {
        for (const digit of digits) {
          a.deselect()
          for (let r = 0; r < size - 1; r++) for (let c = 0; c < size; c++) a.select(a.grid.getCell(r, c))
          a.act({ type, arg: digit })
        }
      }
      a.deselect()
    }, SIZE)
    const texts = await p.evaluate(() => document.querySelectorAll('#cell-candidates tspan, #cell-pencilmarks text').length)
    const measure = async (act) => {
      const started = performance.now()
      await p.evaluate(act.run, act.arg)
      const frame = performance.now() - started
      await p.screenshot()
      return [frame, performance.now() - started]
    }
    const frames = 'return new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)))'
    const entry = (col) => ({ run: new Function('col', `const a = Framework.app; a.deselect(); a.select(a.grid.getCell(${SIZE - 1}, col)); a.act({ type: 'value', arg: '5' }); ${frames}`), arg: col }) // eslint-disable-line no-new-func
    const undo = { run: new Function(`Framework.app.act({ type: 'undo' }); ${frames}`) } // eslint-disable-line no-new-func
    for (const [name, kind, width, halos] of [['off', 'stroke', 4], ['dilate', 'dilate', 4], ['dilate 6px', 'dilate', 6], ['blur', 'blur', 4],
      ['dilate, center marks only', 'dilate', 4, ['cell-candidates']], ['blur, center marks only', 'blur', 4, ['cell-candidates']]]) {
      await outline(p, kind, width, OUTLINES, halos)
      await p.screenshot()
      const times = { entry: [], undo: [] }
      for (let i = 0; i < RUNS; i++) {
        times.entry.push(await measure(entry(i % SIZE)))
        const before = await p.locator('#cell-values text').count()
        times.undo.push(await measure(undo))
        if (await p.locator('#cell-values text').count() !== before - 1) throw new Error('the undo did not take the digit off')
      }
      const median = (list, i) => Math.round(list.map((t) => t[i]).sort((a, b) => a - b)[list.length >> 1] * 10) / 10
      result[`scale ${scale}, ${name}`] = Object.fromEntries(Object.entries(times).map(([what, list]) => [what, { frameMs: median(list, 0), paintedMs: median(list, 1) }]))
    }
    result[`scale ${scale}, texts on the board`] = texts
    await closeRouted(context)
  }
  console.log(JSON.stringify(result, null, 2))
}

const STEPS = { pictures, ink, cost }
const wanted = process.argv.slice(2)
if (wanted.some((name) => !STEPS[name])) throw new Error(`the steps are ${Object.keys(STEPS).join(', ')}`)
const browser = await chromium.launch()
try {
  for (const name of wanted.length ? wanted : Object.keys(STEPS)) await STEPS[name](browser)
} finally {
  await browser.close()
}
