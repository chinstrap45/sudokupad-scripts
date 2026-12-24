// PROTOTYPE check: rows pick groups, and presses on the board pick lines without editing cells. node pick.mjs [--live]
import { withApp, openLink } from '/home/caneff/src/sudokumaker-custom-constraints/examples/_shared/app-session.mjs'
import { fileURLToPath } from 'node:url'
const O = '/tmp/claude-1000/s/902728340813/scratchpad/'
await withApp({ live: process.argv.includes('--live') }, async (app) => {
  const page = await app.newPage(); page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)))
  await openLink(page, 'https://sudokumaker.app/', { pinSettings: false })
  await page.evaluate(() => Api.updatePuzzle((p) => {
    const pt = (r, c) => ({ x: c - 0.5, y: r - 0.5 })
    p.allConstraints.push({ name: 'Purple lines', config: { type: 2000, lines: [[pt(2, 2), pt(2, 3), pt(3, 4), pt(4, 4)], [pt(7, 6), pt(7, 7), pt(7, 8)], [pt(6, 7), pt(7, 7), pt(8, 7)]], style: { thickness: 0.15, color: '#b48ae0' } }, enabled: true })
    p.allConstraints.push({ name: 'My cages', config: { type: 2001, cages: [{ cells: [30, 31, 40], value: '12' }, { cells: [0, 1], value: '' }], style: { text: { color: '#000000' }, cage: { color: '#000000' } } }, enabled: true })
    p.allConstraints.push({ name: 'Rising lines', enabled: true, config: { type: 1000, definition: { name: 'Rising lines', input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }], backend: { type: 'code', code: '//' }, components: [] }, input: { groups: [] }, style: {} } })
  }))
  await page.addScriptTag({ path: fileURLToPath(new URL('./linked-cosmetics.prototype.user.js', import.meta.url)) })
  await page.getByText('Rising lines', { exact: true }).first().click(); await page.waitForTimeout(400)
  await page.selectOption('#linked-cosmetics select', { label: 'Purple lines' }); await page.waitForTimeout(400)
  const st = async (label) => { await page.waitForTimeout(250); console.log(label.padEnd(30), await page.evaluate(() => { const r = Api.getPuzzle().allConstraints.at(-1); return [...document.querySelectorAll('#linked-cosmetics .row')].findIndex((d) => d.classList.contains('on')) + ' tab ' + [...document.querySelectorAll('.GroupsTabStrip .mainTabs .tab')].findIndex((t) => t.classList.contains('active')) + ' ' + JSON.stringify(r.config.input.groups.map((g) => [g.value, ...g.cells])) })) }
  const at = (r, c) => [427 + 60.6 * (c - 0.5), 178.5 + 60.6 * (r - 0.5)]
  await st('linked')
  await page.locator('#linked-cosmetics .row').nth(1).click({ position: { x: 20, y: 8 } }); await st('row 2')
  await page.screenshot({ path: O + 'pick1.png' })
  await page.mouse.click(...at(4, 4)); await st('press line 1 at r4c4')
  await page.mouse.click(...at(2.5, 3.5)); await st('press between r2c3 and r3c4')
  await page.mouse.click(...at(7, 7)); await st('press the crossing')
  await page.mouse.click(...at(7, 7)); await st('press the crossing again')
  await page.mouse.click(...at(5, 1)); await st('press an empty cell')
  await page.mouse.move(...at(1, 1)); await page.mouse.down(); await page.mouse.move(...at(1, 4), { steps: 5 }); await page.mouse.up(); await st('drag over empty cells')
  await page.locator('#linked-cosmetics button[title^=Flip]').nth(1).click(); await st('Flip row 2')
  const lines = () => page.evaluate(() => { const a = Api.getPuzzle().allConstraints; return a.at(-3).config.lines.length + ' lines, ' + a.at(-2).config.cages.length + ' cages' })
  await page.locator('#linked-cosmetics button[title^=Delete]').nth(0).click(); await st('delete row 1'); console.log(await lines())
  await page.keyboard.press('Control+z'); await st('Ctrl+Z'); console.log(await lines())
  const box = (i) => page.locator('#linked-cosmetics input').nth(i)
  await box(0).click(); await page.keyboard.type('15'); await page.keyboard.press('Enter'); await page.keyboard.type('7', { delay: 60 }); await st('type 15, Enter, 7'); await page.keyboard.press('Tab'); await st('Tab out'); await page.screenshot({ path: O + 'pick3.png' })
  await box(1).click(); await page.keyboard.press('Control+z'); await st('Ctrl+Z in a value box')
  await page.locator('#linked-cosmetics .draw').click(); await page.waitForTimeout(400); console.log('Draw opened', await page.evaluate(() => /Snap to/.test(document.body.innerText)))
  await page.getByText('Rising lines', { exact: true }).first().click(); await st('back')
  await page.selectOption('#linked-cosmetics select', { label: 'My cages' }); await st('cages'); await box(1).click(); await page.keyboard.type('9'); await page.keyboard.press('Enter'); await st('cage 2 value 9'); console.log('cage itself', await page.evaluate(() => JSON.stringify(Api.getPuzzle().allConstraints.at(-2).config.cages)))
 await page.mouse.click(...at(1, 2)); await st('press cage 2'); await page.locator('#linked-cosmetics button[title^=Delete]').nth(1).click(); await st('delete cage 2'); console.log(await lines()); await page.screenshot({ path: O + 'pick2.png' })
  await page.selectOption('#linked-cosmetics select', { label: 'Set by hand' }); await st('by hand'); await page.mouse.click(...at(9, 9)); await st('press r9c9 by hand')
  await page.getByText('Purple lines', { exact: true }).first().click(); await page.waitForTimeout(300); await page.getByText('Rising lines', { exact: true }).first().click(); await st('reopened')
})
