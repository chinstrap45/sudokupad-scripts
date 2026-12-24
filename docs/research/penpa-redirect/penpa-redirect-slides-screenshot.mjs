// Takes the slides on the Penpa+ Redirect page (site/slideshows.json's penpa-redirect), on the fork's public site
// (chinstrap45.github.io/penpa-edit), which the script sends links to:
//   penpa-redirect-slide-1-solve.png        the solve page, a Sudoku part solved
//   penpa-redirect-slide-2-guess.png        the same solve after Try, two digits entered in the trial
//   penpa-redirect-slide-3-pins.png         the Pinned card with a genre's preset loaded and the preset list open
//   penpa-redirect-slide-4-mouse.png        the Mouse card beside a loop being drawn
//   penpa-redirect-slide-5-cards.png        the Mouse card dragged by its title over the right column, its drop line shown
//   penpa-redirect-slide-6-unsolved.png     the paste box and the unsolved puzzles under it
//   penpa-redirect-slide-7-coordinates.png  the board coordinates, one cell selected
//   penpa-redirect-slide-8-setter.png       the setter page, the Sudoku opened by its edit link
// The three puzzles are made up: a throwaway generator drew each answer at random and removed clues while it had one answer.
// Run from the repo root: node docs/research/penpa-redirect/penpa-redirect-slides-screenshot.mjs
import { chromium } from 'playwright'

const SITE = 'https://chinstrap45.github.io/penpa-edit/'
// Every slide has this shape: the whole window, or a crop of SLIDE's size.
const WINDOW = { width: 1200, height: 630 }
const SLIDE = { width: 800, height: 420 }
// A window this low shows the whole board in a crop.
const LOW_WINDOW = 490
// Just high enough for the paste box and three listed puzzles.
const LIST_WINDOW = { width: 1100, height: 578 }

const SUDOKU = {
  title: 'Sudoku',
  link: 'https://puzz.link/p?sudoku/9/9/1g7g6i8g4g2g8k27i5g5k7i6h3h4i1k5g9i24k3g9g6g8i4g3g2',
  // The page's "Try it on a Sudoku" link opens this puzzle: test/site.test.js reads the rules here.
  rules: 'Place 1 to 9 once in every row, column and 3x3 box.',
  answer: '157463928946258173382791654539824716768135249421976835693512487274389561815647392',
  // By cell, counted along the rows from 0: the digits entered, the corner marks, and the two pairs the marks make, shaded.
  filled: [19, 26, 69, 61, 65, 45, 67, 79, 16, 34, 44, 29, 30, 3, 6, 7, 17, 28],
  marked: [[15, '16'], [24, '16'], [36, '27'], [46, '27']],
  shaded: [15, 24, 36, 46],
  // The guess, by cell: one of the first pair, then the other, which it settles.
  guessed: [15, 24]
}
const LOOP = {
  title: 'Slitherlink',
  link: 'https://puzz.link/p?slither/7/7/h2g32g1h22122i33i2g1i22i22221h3g22g2h',
  rules: 'Draw one loop along the grid lines. A number says how many of its cell\'s sides the loop uses.',
  // The turns of the first part of the loop, each [row, column] of its dot.
  drawn: [[0, 0], [0, 1], [1, 1], [1, 2], [0, 2], [0, 5], [1, 5], [1, 3], [2, 3], [2, 1], [4, 1], [4, 2], [3, 2], [3, 4], [2, 4], [2, 5], [3, 5], [3, 6]]
}
const STARS = {
  title: 'Star Battle',
  link: 'https://puzz.link/p?starbattle/8/8/1/591c6k1ou5gg0q84i9i20610',
  rules: 'Place one star in every row, column and region. Stars never touch.',
  size: 8,
  // The star's column in each of the first rows.
  placed: [5, 2, 4, 7]
}

const browser = await chromium.launch()

// The puzzle's solve link, or its edit link, with its title and rules, made on the fork's own page as its import does.
const linkOf = async ({ link, title, rules }, kind = 'solve') => {
  const page = await browser.newPage()
  await page.goto(SITE, { waitUntil: 'networkidle' })
  const data = await page.evaluate(async ({ link, title, rules, kind }) => {
    /* global import_url, pu */
    await import_url(link)
    document.getElementById('saveinfotitle').value = title
    document.getElementById('saveinforules').value = rules
    const url = kind === 'edit' ? pu.maketext() : pu.maketext_solve()
    return url.slice(url.indexOf('#'))
  }, { link, title, rules, kind })
  await page.close()
  return data
}

// The first visit's welcome dialog covers the board.
const closeWelcome = async (page, button) => {
  await page.getByRole('region', { name: 'Board' }).waitFor()
  const start = page.getByRole('button', { name: button })
  if (await start.count()) await start.click()
  await page.waitForFunction(() => !document.querySelector('.ui-welcome'))
  await page.evaluate(() => document.fonts.ready)
}

const openSolve = async (context, link) => {
  const page = await context.newPage()
  await page.goto(`${SITE}solve.html${link}`, { waitUntil: 'networkidle' })
  await closeWelcome(page, 'Start solving')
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

// The digit key of a shade light enough for the marks on it to show.
const LIGHT_SHADE = '3'

// A Sudoku part solved: digits, corner marks and shaded cells.
const solveSudoku = async (page) => {
  await loadPreset(page, 'Sudoku, Kakuro, Skyscrapers')
  const chip = (name) => pinned(page).getByRole('button', { name, exact: true })
  await chip('V Surface').click()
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

const drawLoop = async (page) => {
  const from = await spot(page, 0, true)
  const step = (await spot(page, 1, true)).x - from.x
  const path = LOOP.drawn.map(([r, c]) => [from.x + c * step, from.y + r * step])
  await page.mouse.move(...path[0])
  await page.mouse.down()
  for (const point of path.slice(1)) await page.mouse.move(...point, { steps: 18 })
  await page.mouse.up()
}

const placeStars = async (page) => {
  for (const [row, column] of STARS.placed.entries()) await press(page, row * STARS.size + column)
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

const [sudoku, loop, stars] = [await linkOf(SUDOKU), await linkOf(LOOP), await linkOf(STARS)]
console.log(`The page's "Try it on a Sudoku" link: ${SITE}solve.html${sudoku}`)

{
  const page = await openSolve(await newContext(), sudoku)
  await solveSudoku(page)
  await noticeGone(page)
  // Off the pin just clicked, which shows its unpin button while pointed at.
  await page.mouse.move(0, 0)
  await save(page, '1-solve')

  await page.getByRole('button', { name: 'Try', exact: true }).click()
  for (const cell of SUDOKU.guessed) {
    await press(page, cell)
    await page.keyboard.press(SUDOKU.answer[cell])
  }
  await page.mouse.move(0, 0)
  await save(page, '2-guess')
}

{
  const page = await openSolve(await newContext(WINDOW.width, LOW_WINDOW), sudoku)
  await solveSudoku(page)
  await noticeGone(page)
  await pinned(page).getByRole('combobox', { name: 'Pin presets' }).click()
  await pinned(page).getByRole('listbox', { name: 'Presets' }).waitFor()
  await save(page, '3-pins', crop(WINDOW.width - SLIDE.width, LOW_WINDOW - SLIDE.height))
}

{
  const page = await openSolve(await newContext(WINDOW.width, LOW_WINDOW), loop)
  await drawLoop(page)
  await save(page, '4-mouse', crop(0, LOW_WINDOW - SLIDE.height))
}

{
  const page = await openSolve(await newContext(), stars)
  await placeStars(page)
  const title = await page.getByRole('region', { name: 'Mouse', exact: true }).getByRole('heading', { name: 'Mouse' }).boundingBox()
  const mode = await page.getByRole('region', { name: 'Mode', exact: true }).boundingBox()
  await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2)
  await page.mouse.down()
  await page.mouse.move(mode.x + mode.width / 2, mode.y + mode.height / 4, { steps: 8 })
  await save(page, '5-cards')
}

{
  const context = await newContext(LIST_WINDOW.width, LIST_WINDOW.height)
  for (const [link, solve] of [[stars, placeStars], [loop, drawLoop], [sudoku, solveSudoku]]) {
    const page = await openSolve(context, link)
    await solve(page)
    /* global engine */
    await page.evaluate(() => engine.saveProgress())
    await page.close()
  }
  const page = await context.newPage()
  await page.goto(`${SITE}solve.html`, { waitUntil: 'networkidle' })
  await page.locator('.ui-unsolved-row img').nth(2).waitFor()
  await save(page, '6-unsolved')
}

{
  const page = await openSolve(await newContext(WINDOW.width, SLIDE.height), sudoku)
  await page.getByRole('button', { name: 'Board coordinates', exact: true }).click()
  await press(page, 40)
  await page.getByRole('button', { name: 'Board coordinates options' }).click()
  await page.getByRole('button', { name: 'Pick range' }).waitFor()
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)))
  await save(page, '7-coordinates', crop(WINDOW.width - SLIDE.width, 0))
}

{
  const page = await (await newContext()).newPage()
  // The bare page sends an edit link on to edit.html.
  await page.goto(SITE + await linkOf(SUDOKU, 'edit'), { waitUntil: 'networkidle' })
  await page.waitForURL(/\/edit\.html/)
  await closeWelcome(page, 'Start setting')
  await page.mouse.move(0, 0)
  await save(page, '8-setter')
}

await browser.close()
