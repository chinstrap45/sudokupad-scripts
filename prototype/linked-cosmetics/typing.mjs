// PROTOTYPE check: values typed at any speed, Enter to the next box, all arrive whole. node typing.mjs [--live]
import { withApp, openLink } from '/home/caneff/src/sudokumaker-custom-constraints/examples/_shared/app-session.mjs'
import { fileURLToPath } from 'node:url'
await withApp({ live: process.argv.includes('--live') }, async (app) => {
  const page = await app.newPage(); page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)))
  await openLink(page, 'https://sudokumaker.app/', { pinSettings: false })
  await page.evaluate(() => Api.updatePuzzle((p) => {
    p.allConstraints.push({ name: 'Lines', config: { type: 2000, lines: Array.from({ length: 9 }, (_, i) => [{ x: 0.5, y: i + 0.5 }, { x: 1.5, y: i + 0.5 }]), style: { thickness: 0.15, color: '#b48ae0' } }, enabled: true })
    p.allConstraints.push({ name: 'Rule', enabled: true, config: { type: 1000, definition: { name: 'Rule', input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }], backend: { type: 'code', code: '//' }, components: [] }, input: { groups: [] }, style: {} } })
  }))
  await page.addScriptTag({ path: fileURLToPath(new URL('./linked-cosmetics.prototype.user.js', import.meta.url)) })
  await page.getByText('Rule', { exact: true }).first().click(); await page.waitForTimeout(400)
  await page.selectOption('#linked-cosmetics select', { label: 'Lines' }); await page.waitForTimeout(400)
  const values = () => page.evaluate(() => Api.getPuzzle().allConstraints.at(-1).config.input.groups.map((g) => g.value).join())
  let round = 0
  for (const delay of [0, 15, 35, 60, 90, 130]) {
    round++; const want = Array.from({ length: 9 }, (_, i) => `${round}${i}7${round}`)
    await page.locator('#linked-cosmetics input').first().click(); await page.keyboard.press('Control+a')
    for (const w of want) { await page.keyboard.type(w, { delay }); await page.keyboard.press('Enter') }
    await page.waitForTimeout(300); const got = await values(); console.log(`delay ${delay}`, got === want.join() ? 'all 9 right' : `WRONG ${got}`)
  }
  await page.locator('#linked-cosmetics input').nth(2).click(); await page.waitForTimeout(200); await page.keyboard.press('Control+z'); await page.waitForTimeout(300); console.log('one Ctrl+Z', await values())
})
