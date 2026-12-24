// PROTOTYPE check: the panel, a value kept, a cage, a deleted drawing, and a link through Share and a reload. node panel.mjs [--live]
import { withApp, openLink } from '/home/caneff/src/sudokumaker-custom-constraints/examples/_shared/app-session.mjs'
import { fileURLToPath } from 'node:url'
const S = '/tmp/claude-1000/s/902728340813/scratchpad/'; const FILE = fileURLToPath(new URL('./linked-cosmetics.prototype.user.js', import.meta.url))
await withApp({ live: process.argv.includes('--live') }, async (app) => {
  let page = await app.newPage()
  page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)))
  await openLink(page, 'https://sudokumaker.app/', { pinSettings: false })
  await page.evaluate(() => Api.updatePuzzle((p) => {
    p.allConstraints.push({ name: 'My lines', config: { type: 2000, lines: [[{ x: 0.5, y: 0.5 }, { x: 1.5, y: 1.5 }, { x: 2.5, y: 1.5 }], [{ x: 5.5, y: 5.5 }, { x: 5.5, y: 7.5 }]], style: { thickness: 0.15, color: '#aa66cc' } }, enabled: true })
    p.allConstraints.push({ name: 'My cages', config: { type: 2001, cages: [{ cells: [30, 31, 40], value: '12' }], style: { text: { color: '#000000' }, cage: { color: '#000000' } } }, enabled: true })
    p.allConstraints.push({ name: 'Rule', enabled: true, config: { type: 1000, definition: { name: 'Rule', input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }], backend: { type: 'code', code: '// nothing' }, components: [] }, input: { groups: [] }, style: {} } })
  }, 'seed'))
  await page.addScriptTag({ path: FILE })
  const state = () => page.evaluate(() => { const p = Api.getPuzzle(); const r = p.allConstraints.find((c) => c.config.type === 1000); return JSON.stringify({ groups: r.config.input.groups.map((g) => g.value + ':' + [...g.cells].map((i) => window.linkedCosmetics.cellName(p, i)).join(' ')), key: r.config.style, line: p.allConstraints.find((c) => c.config.type === 2000)?.config.style }) })
  await page.getByText('Rule', { exact: true }).first().click(); await page.waitForTimeout(500)
  await page.selectOption('#linked-cosmetics select', { label: 'My lines' }); await page.waitForTimeout(400); console.log('picked lines ', await state())
  await page.screenshot({ path: S + 'sm5.png' })
  await page.locator('#linked-cosmetics button[title^=Flip]').nth(1).click(); await page.waitForTimeout(400); console.log('flip 2       ', await state())
  await page.locator('#linked-cosmetics input').first().fill('7'); await page.keyboard.press('Tab'); await page.waitForTimeout(400); console.log('value typed  ', await state())
  await page.getByText('My lines', { exact: true }).first().click(); await page.waitForTimeout(300)
  // recolor through the app's own call path is not reachable from here, so change the color through Api
  const url = await page.evaluate(() => location.href); console.log('url', url.slice(0, 80))
  await page.getByText('Share', { exact: true }).first().click(); await page.waitForTimeout(800); await page.screenshot({ path: S + 'sm6.png' })
  const links = await page.evaluate(() => [...document.querySelectorAll('input,textarea,a')].map((e) => e.value || e.href).filter((v) => /sudokumaker\.app\/\?puzzle/.test(v || '')))
  console.log('share links', links.map((l) => l.slice(0, 60) + '… ' + l.length))
  console.log(await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).join(' | ')))
  if (links[0]) { page = await app.newPage(); await openLink(page, links[0], { pinSettings: false }); await page.addScriptTag({ path: FILE }); await page.waitForTimeout(400); console.log('after reload ', await state()) }
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  await page.getByText('Rule', { exact: true }).first().click(); await page.waitForTimeout(400)
  await page.selectOption('#linked-cosmetics select', { label: 'My cages' }); await page.waitForTimeout(400); console.log('picked cages ', await state())
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400); console.log('Ctrl+Z       ', await state())
  await page.evaluate(() => Api.updatePuzzle((p) => { p.allConstraints = p.allConstraints.filter((c) => c.config.type !== 2000) })); await page.waitForTimeout(400); console.log('lines deleted', await state()); await page.screenshot({ path: S + 'sm7.png' })
})
