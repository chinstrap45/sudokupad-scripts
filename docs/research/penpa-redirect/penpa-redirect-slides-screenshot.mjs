// Takes the slides on the Penpa+ Redirect page (site/slideshows.json's penpa-redirect), on the fork's public site
// (chinstrap45.github.io/penpa-edit), which the script sends links to:
//   penpa-redirect-slide-1-solve.png        the solve page, a Sudoku part solved
//   penpa-redirect-slide-2-pins.png         the Pinned card with a genre's preset loaded and the preset list open
//   penpa-redirect-slide-3-mouse.png        the Mouse card beside a loop being drawn
//   penpa-redirect-slide-4-cards.png        the Mouse card dragged by its title over the right column, its drop line shown
//   penpa-redirect-slide-5-unsolved.png     the paste box and the unsolved puzzles under it
//   penpa-redirect-slide-6-coordinates.png  the board coordinates, one cell selected
// The three puzzles are made up: a throwaway generator drew each answer at random and removed clues while it had one answer.
// Run from the repo root: node docs/research/penpa-redirect/penpa-redirect-slides-screenshot.mjs
import { chromium } from 'playwright'

const SITE = 'https://chinstrap45.github.io/penpa-edit/'
// Every slide has this shape: the whole window, or a crop of SLIDE's size.
const WINDOW = { width: 1200, height: 630 }
const SLIDE = { width: 800, height: 420 }
// A window this low shows the whole board in a crop.
const LOW_WINDOW = 490

const SUDOKU = {
  title: 'Sudoku',
  link: 'https://puzz.link/p?sudoku/9/9/1g7g6i8g4g2g8k27i5g5k7i6h3h4i1k5g9i24k3g9g6g8i4g3g2',
  rules: 'Place 1 to 9 once in every row, column and 3x3 box.',
  answer: '157463928946258173382791654539824716768135249421976835693512487274389561815647392',
  // By cell, counted along the rows from 0: the digits entered, the corner marks, and the two pairs the marks make, shaded.
  filled: [19, 26, 69, 61, 65, 45, 67, 79, 16, 34, 44, 29, 30, 3, 6, 7, 17, 28],
  marked: [[15, '16'], [24, '16'], [36, '27'], [46, '27']],
  shaded: [15, 24, 36, 46]
}
const LOOP = {
  title: 'Slitherlink',
  link: 'https://puzz.link/p?slither/7/7/h2g32g1h22122i33i2g1i22i22221h3g22g2h',
  rules: 'Draw one loop along the grid lines. A number says how many of its cell\'s sides the loop uses.',
  // The cells inside the loop.
  inside: ['#.###.#', '###...#', '#...#.#', '#.#####', '###..##', '.....#.', '#######']
}
const STARS = {
  title: 'Star Battle',
  link: 'https://puzz.link/p?starbattle/8/8/1/591c6k1ou5gg0q84i9i20610',
  rules: 'Place one star in every row, column and region. Stars never touch.',
  // The star's column in each row.
  answer: [5, 2, 4, 7, 3, 1, 6, 0]
}

const browser = await chromium.launch()

// The puzzle's solve link, with its title and rules, made on the fork's own page as its import does.
const solveLink = async ({ link, title, rules }) => {
  const page = await browser.newPage()
  await page.goto(SITE, { waitUntil: 'networkidle' })
  const data = await page.evaluate(async ({ link, title, rules }) => {
    /* global import_url, pu */
    await import_url(link)
    document.getElementById('saveinfotitle').value = title
    document.getElementById('saveinforules').value = rules
    const url = pu.maketext_solve()
    return url.slice(url.indexOf('#'))
  }, { link, title, rules })
  await page.close()
  return data
}

const openSolve = async (context, link) => {
  const page = await context.newPage()
  await page.goto(`${SITE}solve.html${link}`, { waitUntil: 'networkidle' })
  await page.getByRole('region', { name: 'Board' }).waitFor()
  // The first visit's welcome dialog covers the board.
  const start = page.getByRole('button', { name: 'Start solving' })
  if (await start.count()) await start.click()
  await page.waitForFunction(() => !document.querySelector('.ui-welcome'))
  await page.evaluate(() => document.fonts.ready)
  return page
}

// Where a cell's center, or its top left corner, is in the window: `pu.point` holds canvas px, drawn 1 to 1.
const spot = (page, cell, corner = false) => page.evaluate(([cell, corner]) => {
  const id = pu.centerlist[cell]
  const { x, y } = pu.point[corner ? pu.point[id].surround[0] : id]
  const box = document.getElementById('canvas').getBoundingClientRect()
  return { x: box.x + x, y: box.y + y }
}, [cell, corner])
const press = async (page, cell, options) => {
  const { x, y } = await spot(page, cell)
  await page.mouse.click(x, y, options)
}
const pinned = (page) => page.getByRole('region', { name: 'Pinned' })

const loadPreset = async (page, name) => {
  await pinned(page).getByRole('combobox', { name: 'Pin presets' }).click()
  await pinned(page).getByRole('option', { name, exact: true }).click()
  await pinned(page).getByRole('listbox', { name: 'Presets' }).waitFor({ state: 'hidden' })
}

// A Sudoku part solved: digits, corner marks and shaded cells.
const solveSudoku = async (page) => {
  await loadPreset(page, 'Sudoku, Kakuro, Skyscrapers')
  const chip = (name) => pinned(page).getByRole('button', { name, exact: true })
  await chip('V Surface').click()
  // A digit key picks the shade's color: this one is light, so the marks on it show.
  await page.keyboard.press(LIGHT_SHADE)
  for (const cell of SUDOKU.shaded) await press(page, cell)
  await chip('Z Sudoku Normal').click()
  for (const cell of SUDOKU.filled) {
    await press(page, cell)
    await page.keyboard.press(SUDOKU.answer[cell])
  }
  await chip('X Sudoku Corner').click()
  for (const [cell, digits] of SUDOKU.marked) {
    await press(page, cell)
    for (const digit of digits) await page.keyboard.press(digit)
  }
  await chip('Z Sudoku Normal').click()
}

const LIGHT_SHADE = '3'

// The loop's corners in order, each [row, column] of the dots, read off the cells inside it.
const loopCorners = ({ inside }) => {
  const isIn = (r, c) => inside[r]?.[c] === '#'
  const next = new Map()
  inside.forEach((row, r) => [...row].forEach((_, c) => {
    if (!isIn(r, c)) return
    // Clockwise round each cell, so the sides chain into one loop.
    if (!isIn(r - 1, c)) next.set(`${r},${c}`, [r, c + 1])
    if (!isIn(r, c + 1)) next.set(`${r},${c + 1}`, [r + 1, c + 1])
    if (!isIn(r + 1, c)) next.set(`${r + 1},${c + 1}`, [r + 1, c])
    if (!isIn(r, c - 1)) next.set(`${r + 1},${c}`, [r, c])
  }))
  const loop = [[0, 0]]
  for (let at = next.get('0,0'); String(at) !== '0,0'; at = next.get(String(at))) loop.push(at)
  return loop
}

const drawLoop = async (page, count) => {
  const from = await spot(page, 0, true)
  const step = (await spot(page, 1, true)).x - from.x
  const path = loopCorners(LOOP).slice(0, count).map(([r, c]) => [from.x + c * step, from.y + r * step])
  await page.mouse.move(...path[0])
  await page.mouse.down()
  for (const point of path.slice(1)) await page.mouse.move(...point, { steps: 6 })
  await page.mouse.up()
}

const placeStars = async (page, count) => {
  for (const [row, column] of STARS.answer.slice(0, count).entries()) await press(page, row * STARS.answer.length + column)
}

const newContext = (width = WINDOW.width, height = WINDOW.height) =>
  browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1.5 })
const save = async (page, name, clip) => {
  await page.screenshot({ path: new URL(`./penpa-redirect-slide-${name}.png`, import.meta.url).pathname, clip })
  console.log(`penpa-redirect-slide-${name}.png`)
}
const crop = (x, y) => ({ x, y, width: SLIDE.width, height: SLIDE.height })
// The notice a loaded preset leaves in the Pinned card goes by itself.
const noticeGone = (page) => pinned(page).getByRole('button', { name: /^Undo load of/ }).waitFor({ state: 'hidden' })

const [sudoku, loop, stars] = [await solveLink(SUDOKU), await solveLink(LOOP), await solveLink(STARS)]
console.log(`The page's "Try it on a Sudoku" link: ${SITE}solve.html${sudoku}`)

{
  const page = await openSolve(await newContext(), sudoku)
  await solveSudoku(page)
  await noticeGone(page)
  // Off the pin just clicked, which shows its unpin button while pointed at.
  await page.mouse.move(0, 0)
  await save(page, '1-solve')
}

{
  const page = await openSolve(await newContext(WINDOW.width, LOW_WINDOW), sudoku)
  await solveSudoku(page)
  await noticeGone(page)
  await pinned(page).getByRole('combobox', { name: 'Pin presets' }).click()
  await pinned(page).getByRole('listbox', { name: 'Presets' }).waitFor()
  await save(page, '2-pins', crop(WINDOW.width - SLIDE.width, LOW_WINDOW - SLIDE.height))
}

{
  const page = await openSolve(await newContext(WINDOW.width, LOW_WINDOW), loop)
  await drawLoop(page, 24)
  await save(page, '3-mouse', crop(0, LOW_WINDOW - SLIDE.height))
}

{
  const page = await openSolve(await newContext(), stars)
  await placeStars(page, 4)
  const title = await page.getByRole('region', { name: 'Mouse', exact: true }).getByRole('heading', { name: 'Mouse' }).boundingBox()
  const mode = await page.getByRole('region', { name: 'Mode', exact: true }).boundingBox()
  await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2)
  await page.mouse.down()
  await page.mouse.move(mode.x + mode.width / 2, mode.y + mode.height / 4, { steps: 8 })
  await save(page, '4-cards')
}

{
  const context = await newContext(1100, 578)
  for (const [link, solve] of [[stars, placeStars], [loop, drawLoop], [sudoku, solveSudoku]]) {
    const page = await openSolve(context, link)
    await solve(page, 6)
    /* global engine */
    await page.evaluate(() => engine.saveProgress())
    await page.close()
  }
  const page = await context.newPage()
  await page.goto(`${SITE}solve.html`, { waitUntil: 'networkidle' })
  await page.locator('.ui-unsolved-row img').nth(2).waitFor()
  await save(page, '5-unsolved')
}

{
  const page = await openSolve(await newContext(WINDOW.width, SLIDE.height), sudoku)
  await page.getByRole('button', { name: 'Board coordinates', exact: true }).click()
  await press(page, 40)
  await page.getByRole('button', { name: 'Board coordinates options' }).click()
  await page.getByRole('button', { name: 'Pick range' }).waitFor()
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)))
  await save(page, '6-coordinates', crop(WINDOW.width - SLIDE.width, 0))
}

await browser.close()
