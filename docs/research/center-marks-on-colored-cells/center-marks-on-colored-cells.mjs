// Prototype (#1635): what makes center marks hard to read on a colored cell, and which change to them helps. Throwaway: it injects
// CSS and filters into the recorded page and ships no script change. The note is README.md beside it.
// Run: node docs/research/center-marks-on-colored-cells/center-marks-on-colored-cells.mjs [pictures|measure]   (no argument runs both)
// Pictures are written beside this file; `measure` prints JSON.
/* global Framework */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { closeRouted } from '../../../live/cache.mjs'
import { openPage, readyForPicture, startPuzzle } from '../../../live/page.mjs'
import { puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const COUNTS = ['124689', '1246789', '12456789', '123456789']

// SudokuPad's board font is Tahoma, which headless Chromium on Linux does not have; Windows' own files are read from WSL.
const TAHOMA = [['tahoma.ttf', 400], ['tahomabd.ttf', 700]].map(([file, weight]) =>
  `@font-face { font-family: Tahoma; font-weight: ${weight}; src: url(data:font/ttf;base64,${readFileSync(`/mnt/c/Windows/Fonts/${file}`, 'base64')}); }`).join('')

// A background is `[label, { keys }]` for cell colors of the color tool, or `[label, { region }]` for a puzzle's own underlay.
const tool = (keys) => keys.map((key) => [key, { keys: [key] }])
const BACKGROUNDS = {
  white: [['white', {}]],
  'palette-page-1': tool([...'123456789']),
  'palette-page-2': tool([...'bcdefghij']),
  'palette-page-3': tool([...'lmnopqrst']),
  // Auto Color Cells' Each digit colors, digits 1 to 9 (auto-color-cells.user.js). Its other profiles use keys 1, 2 and 4 to 9.
  'auto-color-cells': [...'jehm56789'].map((key, i) => [`digit ${i + 1}: ${key}`, { keys: [key] }]),
  'two-or-more-colors': ['89', '7m', 'df', '13', 'j9', '749'].map((keys) => [[...keys].join('+'), { keys: [...keys] }]),
  // Made up: colors a setter might paint a region with.
  'puzzle-regions': ['#cfcfcf', '#ffff00', '#00ff00', '#ff0000', '#0000ff', '#eb7532', '#800080', '#333333', '#000000'].map((region) => [region, { region }])
}

const MARKS = '#svgrenderer #cell-candidates'
const halo = `${MARKS} { filter: url(#halo); }`
const BLACK = `${MARKS} text, ${MARKS} tspan { fill: #000 !important; }`
const BOLD = `${MARKS} text { font-weight: 700 !important; }`
// The README's recommended rules, word for word, so what it recommends is what is measured.
const RECOMMENDED = `#svgrenderer #cell-candidates tspan:not(.conflict) { fill: #000; }
#svgrenderer #cell-candidates text { stroke: var(--puzzle-outlines); stroke-width: 2px; }`
const stroke = (width) => `${MARKS} text { stroke: var(--puzzle-outlines) !important; stroke-width: ${width}px !important; }`
const NO_STROKE = `${MARKS} text { stroke: none !important; }`
// `halo` is the width of the CSS stroke whose reach the halo matches, in board units (digit-outline-halo.mjs).
const VARIANTS = [
  { name: 'default', css: NO_STROKE },
  { name: 'stroke 2px', css: stroke(2) },
  { name: 'halo 4px', css: NO_STROKE + halo, halo: 4 },
  { name: 'halo 6px', css: NO_STROKE + halo, halo: 6 },
  { name: 'bold', css: NO_STROKE + BOLD },
  { name: 'black', css: NO_STROKE + BLACK },
  { name: 'black, stroke 2px', css: RECOMMENDED },
  { name: 'black, halo 4px', css: NO_STROKE + BLACK + halo, halo: 4 }
]

// Puts one variant's rules on the page in place of the last one's, with the blur halo filter of
// docs/research/digit-outline-halo/digit-outline-halo.mjs when the variant has a `halo`.
async function apply (p, { css, halo: width = 0 }) {
  await p.evaluate(({ css, width }) => {
    document.getElementById('cm-style')?.remove()
    document.getElementById('cm-defs')?.remove()
    const style = document.head.appendChild(document.createElement('style'))
    style.id = 'cm-style'
    style.textContent = css
    if (!width) return
    const svg = document.getElementById('svgrenderer')
    const defs = svg.appendChild(document.createElementNS(svg.namespaceURI, 'defs'))
    defs.id = 'cm-defs'
    const box = svg.viewBox.baseVal
    defs.innerHTML = `<filter id="halo" filterUnits="userSpaceOnUse" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" color-interpolation-filters="sRGB">` +
      `<feGaussianBlur in="SourceAlpha" stdDeviation="${width / 2 / 1.5}" result="soft"/>` +
      '<feComponentTransfer in="soft" result="shape"><feFuncA type="linear" slope="20" intercept="-0.836"/></feComponentTransfer>' +
      '<feFlood style="flood-color: var(--puzzle-outlines)"/><feComposite in2="shape" operator="in" result="halo"/>' +
      '<feMerge><feMergeNode in="halo"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
  }, { css, width })
}

// A 9x9 whose row r is `rows[r]`'s background under four center marks of 6, 7, 8 and 9 digits.
async function board (browser, rows, scale) {
  const { context, p } = await openPage(browser, { contextOptions: { deviceScaleFactor: scale } })
  await startPuzzle(p)
  const underlays = rows.flatMap(([, { region }], r) => region ? COUNTS.map((_, c) => ({ center: [r + 0.5, c + 0.5], width: 1, height: 1, backgroundColor: region })) : [])
  const id = await puzzleIdFor(p, puzzleData({ id: `cm-${rows[0][0]}`, underlays }))
  await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.addStyleTag({ content: TAHOMA })
  await p.evaluate(() => Promise.all(['400', '700'].map((weight) => document.fonts.load(`${weight} 12px Tahoma`))))
  await p.evaluate(({ rows, counts }) => {
    const a = Framework.app
    if (!Framework.getSetting('multicolour')) throw new Error('the multicolour setting is off, so a cell takes one color')
    rows.forEach(([, { keys = [] }], r) => {
      counts.forEach((digits, c) => {
        a.deselect()
        a.select(a.grid.getCell(r, c))
        for (const key of keys) a.act({ type: 'colour', arg: key })
        for (const digit of digits) a.act({ type: 'candidates', arg: digit })
      })
    })
    a.deselect()
  }, { rows, counts: COUNTS })
  return { context, p }
}

// The screen rectangle of the four marked cells of row `r`.
const rowRect = (p, r, rows = 1) => p.evaluate(([r, rows]) => {
  const at = (row, col) => Framework.app.grid.getCell(row, col).elem.getBoundingClientRect()
  const a = at(r, 0)
  const b = at(r + rows - 1, 3)
  return { x: a.left, y: a.top, width: b.right - a.left, height: b.bottom - a.top }
}, [r, rows])

async function shot (p, clip) {
  await readyForPicture(p)
  return (await p.screenshot({ clip, animations: 'disabled', caret: 'hide' })).toString('base64')
}

async function pictures (browser) {
  for (const [group, rows] of Object.entries(BACKGROUNDS)) {
    const { context, p } = await board(browser, rows, 1)
    const shots = rows.map(() => [])
    for (const variant of VARIANTS) {
      await apply(p, variant)
      for (let r = 0; r < rows.length; r++) shots[r].push(await shot(p, await rowRect(p, r)))
    }
    await closeRouted(context)
    await sheet(browser, `${group}.png`, rows.map(([label], r) => [label, shots[r]]))
  }
}

// Lays the shots out as a labelled table and takes one picture of it, at the shots' own pixels.
async function sheet (browser, path, rows) {
  const context = await browser.newContext({ viewport: { width: 400, height: 300 } })
  const p = await context.newPage()
  await p.setContent(`<body style="margin:0;font:13px sans-serif;background:#888"><table style="border-spacing:6px">
    <tr><th></th>${VARIANTS.map((v) => `<th>${v.name}</th>`).join('')}</tr>
    ${rows.map(([label, shots]) => `<tr><th style="text-align:left">${label}</th>${shots.map((s) => `<td><img style="display:block" src="data:image/png;base64,${s}"></td>`).join('')}</tr>`).join('')}
  </table></body>`)
  await p.locator('table').screenshot({ path: `${HERE}${path}` })
  await context.close()
}

// The digits alone, black on white, in the same place: where a picture's digit pixels are.
const MASK = `#svgrenderer > :not(#cell-candidates, defs) { display: none !important } #svgrenderer, body { background: #fff !important }
  ${MARKS} { filter: none !important } ${MARKS} text, ${MARKS} tspan { fill: #000 !important; stroke: none !important; }`

// For every cell of row r and column 3 (9 digits): the contrast of the digits' color against the pixels around them, within one
// screen pixel and touched by no digit. `typical` is the median of those pixels and `worst` their 10th percentile; `behind` is
// their color.
const contrasts = (p, images, cells, scale) => p.evaluate(async ({ images, cells, reach }) => {
  const [picture, mask] = await Promise.all(images.map(async (data) => {
    const img = new window.Image()
    img.src = `data:image/png;base64,${data}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const g = canvas.getContext('2d')
    g.drawImage(img, 0, 0)
    return g.getImageData(0, 0, img.width, img.height)
  }))
  const lum = (r, g, b) => {
    const [x, y, z] = [r, g, b].map((c) => c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)
    return 0.2126 * x + 0.7152 * y + 0.0722 * z
  }
  const rgb = (i) => [picture.data[4 * i], picture.data[4 * i + 1], picture.data[4 * i + 2]]
  const median = (list) => list.sort((a, b) => a - b)[list.length >> 1]
  const { width } = picture
  return cells.map(({ x, y, w, h }) => {
    const core = []
    const around = new Set()
    for (let row = y; row < y + h; row++) {
      for (let col = x; col < x + w; col++) {
        const i = row * width + col
        if (mask.data[4 * i] > 40) continue
        core.push(i)
        for (let dy = -reach; dy <= reach; dy++) {
          for (let dx = -reach; dx <= reach; dx++) {
            if (row + dy < y || row + dy >= y + h || col + dx < x || col + dx >= x + w) continue
            const j = (row + dy) * width + col + dx
            if (mask.data[4 * j] === 255) around.add(j)
          }
        }
      }
    }
    if (core.length < 100 || !around.size) throw new Error(`only ${core.length} digit pixels and ${around.size} pixels around them in a cell`)
    const ink = [0, 1, 2].map((c) => median(core.map((i) => rgb(i)[c])))
    const inkLum = lum(...ink) + 0.05
    const ratios = [...around].map((i) => {
      const other = lum(...rgb(i)) + 0.05
      return Math.max(inkLum, other) / Math.min(inkLum, other)
    }).sort((a, b) => a - b)
    const at = (share) => Math.round(100 * ratios[Math.floor(share * ratios.length)]) / 100
    const behind = [0, 1, 2].map((c) => median([...around].map((i) => rgb(i)[c])))
    return { ink, behind, typical: at(0.5), worst: at(0.1) }
  })
}, { images, cells, reach: scale })

async function measureContrast (browser) {
  const SCALE = 4
  const result = {}
  for (const [group, rows] of Object.entries(BACKGROUNDS)) {
    const { context, p } = await board(browser, rows, SCALE)
    const clip = await rowRect(p, 0, rows.length)
    const cells = []
    for (let r = 0; r < rows.length; r++) {
      const row = await rowRect(p, r)
      const size = row.width / 4
      // 2 screen pixels in from the cell's edges, so no grid line is read as part of the background.
      const inset = 2
      cells.push({ x: Math.round((row.x - clip.x + 3 * size + inset) * SCALE), y: Math.round((row.y - clip.y + inset) * SCALE), w: Math.floor((size - 2 * inset) * SCALE), h: Math.floor((row.height - 2 * inset) * SCALE) })
    }
    const masks = {}
    for (const bold of [false, true]) {
      await apply(p, { css: MASK + (bold ? BOLD : '') })
      masks[bold] = await shot(p, clip)
    }
    for (const variant of VARIANTS) {
      await apply(p, variant)
      const found = await contrasts(p, [await shot(p, clip), masks[variant.css.includes(BOLD)]], cells, SCALE)
      rows.forEach(([label], r) => {
        result[group] ??= {}
        result[group][label] ??= {}
        result[group][label][variant.name] = found[r]
      })
    }
    await closeRouted(context)
  }
  return result
}

// Crowding, on white at the picture options' scale: the mark's size on screen for each count, regular and bold.
async function measureSize (browser) {
  const { context, p } = await board(browser, [['white', {}]], 1)
  const result = {}
  for (const [name, css] of [['regular', NO_STROKE], ['bold', NO_STROKE + BOLD]]) {
    await apply(p, { css })
    result[name] = await p.evaluate((counts) => counts.map((digits, c) => {
      const text = document.querySelectorAll('#cell-candidates text')[c]
      const cell = Framework.app.grid.getCell(0, c).elem.getBoundingClientRect().width
      const size = parseFloat(window.getComputedStyle(text).fontSize) * text.getScreenCTM().a
      const family = window.getComputedStyle(text).fontFamily
      return { digits: digits.length, fontPx: Math.round(10 * size) / 10, markPx: Math.round(text.getBoundingClientRect().width), cellPx: Math.round(cell), family }
    }), COUNTS)
  }
  await closeRouted(context)
  return result
}

// Under the recommended rules, the fill of a center mark that conflicts with a given in its row and of one that does not.
async function measureConflict (browser) {
  const { context, p } = await openPage(browser)
  await startPuzzle(p)
  const id = await puzzleIdFor(p, puzzleData({ id: 'cm-conflict', givens: [[0, 8, 5]] }))
  await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.evaluate(() => {
    const a = Framework.app
    a.select(a.grid.getCell(0, 0))
    for (const arg of ['4', '5']) a.act({ type: 'candidates', arg })
    a.deselect()
  })
  await apply(p, { css: RECOMMENDED })
  const fills = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#cell-candidates tspan')]
    .map((t) => [`${t.dataset.val}${t.classList.contains('conflict') ? ' conflicting' : ''}`, window.getComputedStyle(t).fill])))
  await closeRouted(context)
  return fills
}

const STEPS = {
  pictures,
  measure: async (browser) => console.log(JSON.stringify({ size: await measureSize(browser), conflict: await measureConflict(browser), contrast: await measureContrast(browser) }))
}
const wanted = process.argv.slice(2)
if (wanted.some((name) => !STEPS[name])) throw new Error(`the steps are ${Object.keys(STEPS).join(', ')}`)
const browser = await chromium.launch()
try {
  for (const name of wanted.length ? wanted : Object.keys(STEPS)) await STEPS[name](browser)
} finally {
  await browser.close()
}
