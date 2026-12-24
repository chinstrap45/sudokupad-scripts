// PROTOTYPE: makes the demo puzzle's link in the live app. Digits rise along each purple line, so its direction shows.
import { withApp, openLink } from '/home/caneff/src/sudokumaker-custom-constraints/examples/_shared/app-session.mjs'
import { solveLogically, readCells } from '/home/caneff/src/sudokumaker-custom-constraints/examples/_shared/app-dom.mjs'
import { fileURLToPath } from 'node:url'
import { writeFileSync } from 'node:fs'
const O = '/tmp/claude-1000/s/902728340813/scratchpad/'
const CODE = `for (const g of input.groups) {
  const cells = [...g.cells]
  for (let i = 1; i < cells.length; i++) puzzle.addConstraintComponent(new GreaterThanComponent('Rising line', cells[i - 1], cells[i]))
}`
await withApp({ live: true }, async (app) => {
  let page = await app.newPage(); await openLink(page, 'https://sudokumaker.app/', { pinSettings: false })
  await page.evaluate((CODE) => Api.updatePuzzle((p) => {
    p.name = 'Linked Cosmetics demo'; p.author = 'ChinStrap'; p.comment = 'Normal sudoku rules apply. Digits increase along each purple line.'
    const pt = (r, c) => ({ x: c - 0.5, y: r - 0.5 })
    p.allConstraints.push({ name: 'Purple lines', config: { type: 2000, lines: [[pt(2, 2), pt(2, 3), pt(3, 4), pt(4, 4)], [pt(7, 6), pt(7, 7), pt(7, 8)]], style: { thickness: 0.15, color: '#b48ae0' } }, enabled: true })
    p.allConstraints.push({ name: 'Rising lines', enabled: true, config: { type: 1000, definition: { name: 'Rising lines', input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }], backend: { type: 'code', code: CODE }, components: [] }, input: { groups: [] }, style: {} } })
  }), CODE)
  await page.addScriptTag({ path: fileURLToPath(new URL('./linked-cosmetics.prototype.user.js', import.meta.url)) })
  await page.evaluate(() => { const a = Api.getPuzzle().allConstraints; window.linkedCosmetics.link(a.at(-1).id, a.at(-2).id) }); await page.waitForTimeout(1500)
  const url = page.url(); writeFileSync(O + 'demo-link.txt', url)
  page = await app.newPage(); await openLink(page, url, { pinSettings: false })
  console.log(await page.evaluate(() => JSON.stringify(Api.getPuzzle().allConstraints.slice(-1)[0].config.input)))
  await page.screenshot({ path: O + 'demo.png' })
  await solveLogically(page).catch((e) => console.log('solve', e.message)); await page.waitForTimeout(500); await page.screenshot({ path: O + 'demo2.png' })
  void readCells
})
