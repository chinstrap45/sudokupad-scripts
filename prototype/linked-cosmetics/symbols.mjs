// PROTOTYPE check: symbols and cages drawn by hand in the app fill the cells. node symbols.mjs [--live]
import { withApp, openLink } from '/home/caneff/src/sudokumaker-custom-constraints/examples/_shared/app-session.mjs'
import { fileURLToPath } from 'node:url'
const O = '/tmp/claude-1000/s/902728340813/scratchpad/'; const script = fileURLToPath(new URL('./linked-cosmetics.prototype.user.js', import.meta.url))
await withApp({ live: process.argv.includes('--live') }, async (app) => {
  let page = await app.newPage(); const errors = (q) => q.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300))); errors(page)
  await openLink(page, 'https://sudokumaker.app/', { pinSettings: false })
  await page.evaluate(() => Api.updatePuzzle((p) => { p.allConstraints.push({ name: 'Rule', enabled: true, config: { type: 1000, definition: { name: 'Rule', input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }], backend: { type: 'code', code: '//' }, components: [] }, input: { groups: [] }, style: {} } }) }))
  await page.addScriptTag({ path: script })
  const st = async (label, wait = 350) => { await page.waitForTimeout(wait); console.log(label.padEnd(28), await page.evaluate(() => { const p = Api.getPuzzle(); const r = p.allConstraints.find((c) => c.config.type === 1000); const s = p.allConstraints.find((c) => c.config.type === 2002); return JSON.stringify(r.config.input.groups.map((g) => (g.value ?? '') + ':' + [...g.cells].map((c) => linkedCosmetics.cellName(p, c)).join(' '))) + ' syms ' + (s?.config.symbols.length ?? '-') + ' marks ' + (s?.config.symbols.filter((x) => x.params.linkedCosmetics).length ?? '-') + ' row ' + [...document.querySelectorAll('#linked-cosmetics .row')].findIndex((d) => d.classList.contains('on')) })) }
  const wide = (x, y) => [477 + 49.85 * x, 227 + 49.85 * y]; const at = (x, y) => [427 + 60.6 * x, 178.5 + 60.6 * y] // cell units from the grid's corner; the board is smaller while symbols are drawn
  const open = async (name) => { await page.getByText(name, { exact: true }).first().click(); await page.waitForTimeout(350) }
  const add = async (name) => { await page.getByText('New element').first().click(); await page.waitForTimeout(350); await page.getByText(name, { exact: true }).first().click(); await page.waitForTimeout(350) }
  await add('Cosmetic symbols'); await open('Rule'); await page.selectOption('#linked-cosmetics select', { label: 'Cosmetic symbols' }); await st('linked, none drawn')
  await page.locator('#linked-cosmetics .draw').click(); await page.waitForTimeout(400)
  await page.mouse.click(...wide(1.5, 1.5)); await st('circle in r2c2'); await page.mouse.click(...wide(4, 3.5)); await st('circle r4c4|r4c5'); await page.mouse.click(...wide(7, 7)); await st('circle at a corner')
  await page.keyboard.press('Control+z'); await st('Ctrl+Z'); await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await st('2 fast Ctrl+Z'); for (let i = 0; i < 3; i++) await page.keyboard.press('Control+y'); await st('3 fast Ctrl+Y')
  await page.getByText('Text', { exact: true }).first().click(); await page.waitForTimeout(250); await page.mouse.click(...wide(7.5, 1.5)); await st('text in r2c8'); await page.screenshot({ path: O + 'sym-text.png' })
  console.log('   params', await page.evaluate(() => JSON.stringify(Api.getPuzzle().allConstraints.find((c) => c.config.type === 2002).config.symbols.at(-1).params)))
  await page.mouse.click(...wide(-0.5, 4.5)); await st('text outside the grid')
  await open('Rule'); await st('rule opened')
  await page.locator('#linked-cosmetics input').first().click(); await page.keyboard.press('Control+a'); await page.keyboard.type('23'); await page.keyboard.press('Enter'); await st('row 1 value 23'); console.log('   text', await page.evaluate(() => Api.getPuzzle().allConstraints.find((c) => c.config.type === 2002).config.symbols.map((s) => s.params.text ?? 'o').join()))
  const text = () => page.evaluate(() => Api.getPuzzle().allConstraints.find((c) => c.config.type === 2002).config.symbols.map((s) => s.params.text ?? 'o').join())
  await page.locator('#linked-cosmetics input').nth(3).click(); await page.keyboard.press('Control+a'); await page.keyboard.type('23'); await page.keyboard.press('Enter'); await st('text row value 23'); console.log('   text', await text(), '| card says', await page.evaluate(() => [...document.querySelectorAll('#linked-cosmetics .note')].map((n) => n.textContent).join()))
  // the rest runs with the clue outside the grid gone, so the board has its usual size
  await page.evaluate(() => Api.updatePuzzle((p) => { const c = p.allConstraints.find((x) => x.config.type === 2002).config; c.symbols = c.symbols.filter((s) => s.position.x > 0) })); await page.waitForTimeout(500)
  await page.mouse.click(...at(7, 7)); await st('press the corner circle'); await page.mouse.click(...at(4.1, 3.5)); await st('press the edge circle')
  await page.locator('#linked-cosmetics button[title^=Flip]').first().click(); await st('flip the edge circle'); await page.screenshot({ path: O + 'sym-card.png' })
  const url = page.url(); const back = page; page = await app.newPage(); errors(page); await openLink(page, url, { pinSettings: false }); await page.addScriptTag({ path: script }); await open('Rule'); await st('reopened address'); console.log('   linked to', await page.evaluate(() => document.querySelector('#linked-cosmetics select').selectedOptions[0].textContent)); await page.close(); page = back
  await page.locator('#linked-cosmetics button[title^=Delete]').first().click(); await st('delete row 1 (marked)'); await page.keyboard.press('Control+z'); await st('Ctrl+Z')
  await add('Cosmetic cages'); await open('Rule'); await page.selectOption('#linked-cosmetics select', { label: 'Cosmetic cages' }); await st('linked to cages'); await page.locator('#linked-cosmetics .draw').click(); await page.waitForTimeout(300)
  await page.mouse.move(...at(1.5, 7.5)); await page.mouse.down(); await page.mouse.move(...at(3.5, 7.5), { steps: 8 }); await page.mouse.move(...at(3.5, 8.5), { steps: 5 }); await page.mouse.up(); await st('cage drawn'); await page.keyboard.type('17'); await st('17 typed'); await page.keyboard.press('Control+z'); await st('Ctrl+Z'); await page.keyboard.press('Control+y'); await st('Ctrl+Y')
  await open('Rule'); await st('rule opened'); await page.screenshot({ path: O + 'cage-card.png' }); console.log((await page.evaluate(() => window.linkedCosmeticsLog)).join())
})
