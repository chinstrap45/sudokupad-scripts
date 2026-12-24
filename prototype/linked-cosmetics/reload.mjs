// PROTOTYPE check, live app: the link after the puzzle's own address is opened again, and after the line's color is changed in the app.
import { withApp, openLink } from '/home/caneff/src/sudokumaker-custom-constraints/examples/_shared/app-session.mjs'
import { fileURLToPath } from 'node:url'
const FILE = fileURLToPath(new URL('./linked-cosmetics.prototype.user.js', import.meta.url))
await withApp({ live: true }, async (app) => {
  let page = await app.newPage(); await openLink(page, 'https://sudokumaker.app/', { pinSettings: false })
  await page.evaluate(() => Api.updatePuzzle((p) => {
    p.allConstraints.push({ name: 'My lines', config: { type: 2000, lines: [[{ x: 0.5, y: 0.5 }, { x: 1.5, y: 1.5 }]], style: { thickness: 0.15, color: '#aa66cc' } }, enabled: true })
    p.allConstraints.push({ name: 'Rule', enabled: true, config: { type: 1000, definition: { name: 'Rule', input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }], backend: { type: 'code', code: '// nothing' }, components: [] }, input: { groups: [] }, style: {} } })
  }, 'seed'))
  await page.addScriptTag({ path: FILE }); const st = () => page.evaluate(() => JSON.stringify(Api.getPuzzle().allConstraints.slice(-2).map((c) => c.config.style)) + document.body.innerText.match(/v20[\d.]+-\w+/))
  await page.evaluate(() => { const a = Api.getPuzzle().allConstraints; window.linkedCosmetics.link(a.at(-1).id, a.at(-2).id) }); await page.waitForTimeout(1500); console.log('linked', await st())
  await page.getByText('My lines', { exact: true }).first().click(); await page.waitForTimeout(300); await page.locator('.ConstraintEditorUI .FormButton.icon').last().click({ timeout: 3000 }).catch(() => console.log('no style button')); await page.waitForTimeout(400)
  const color = page.locator('input[type=range]').first(); if (await color.count()) { await color.focus(); await page.keyboard.press('ArrowRight') } await page.waitForTimeout(1500); console.log('styled', await st())
  const url = page.url(); console.log('address', url.slice(0, 60), url.length)
  page = await app.newPage(); await openLink(page, url, { pinSettings: false }); console.log('reload', await st())
})
