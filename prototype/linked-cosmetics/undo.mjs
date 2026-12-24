// PROTOTYPE check: draws with the real mouse in SudokuMaker and presses Ctrl+Z / Ctrl+Y. node undo.mjs [--live]
import { withApp, openLink } from '/home/caneff/src/sudokumaker-custom-constraints/examples/_shared/app-session.mjs'
import { fileURLToPath } from 'node:url'
const S = '/tmp/claude-1000/s/902728340813/scratchpad/'
await withApp({ live: process.argv.includes('--live') }, async (app) => {
  const page = await app.newPage()
  page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)))
  await openLink(page, 'https://sudokumaker.app/', { pinSettings: false })
  await page.evaluate(() => Api.updatePuzzle((p) => {
    p.allConstraints.push({ name: 'My lines', config: { type: 2000, lines: [], style: { thickness: 0.15, color: '#aa66cc' } }, enabled: true })
    p.allConstraints.push({ name: 'Rule', enabled: true, config: { type: 1000, definition: { name: 'Rule', input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }], backend: { type: 'code', code: '// nothing' }, components: [] }, input: { groups: [] }, style: {} } })
  }, 'seed'))
  await page.addScriptTag({ path: fileURLToPath(new URL('./linked-cosmetics.prototype.user.js', import.meta.url)) })
  await page.evaluate(() => { const a = Api.getPuzzle().allConstraints; window.linkedCosmetics.link(a.at(-1).id, a.at(-2).id) })
  await page.getByText('My lines', { exact: true }).first().click(); await page.waitForTimeout(400)
  const box = await page.evaluate(() => { const r = [...document.querySelectorAll('svg')].map((s) => s.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]; return [r.x, r.y, r.width, r.height] })
  console.log('svg', box)
  // the 9x9 in the line editor: 475..925 by 226..676 at this window size (sm3.png)
  const at = (r, c) => [475 + 50 * (c - 0.5), 226 + 50 * (r - 0.5)]
  const show = async (label) => { await page.waitForTimeout(350); const s = await page.evaluate(() => { const p = Api.getPuzzle(); const a = p.allConstraints; const d = a.find((c) => c.config.type === 2000); const r = a.find((c) => c.config.type === 1000); return { lines: d.config.lines.map((l) => l.map((q) => `r${q.y + 0.5}c${q.x + 0.5}`).join(' ')), groups: r.config.input.groups.map((g) => [...g.cells].map((i) => window.linkedCosmetics.cellName(p, i)).join(' ')), log: window.linkedCosmeticsLog.splice(0).join(', ') } }); console.log(label.padEnd(26), 'lines', JSON.stringify(s.lines), '| cells', JSON.stringify(s.groups), '|', s.log) }
  const draw = async (...pts) => { await page.mouse.move(...at(...pts[0])); await page.mouse.down(); for (const p of pts.slice(1)) await page.mouse.move(...at(...p), { steps: 6 }); await page.mouse.up() }
  await show('linked, nothing drawn')
  await draw([1, 1], [1, 2], [2, 3], [3, 3]); await show('draw A')
  await page.screenshot({ path: S + 'sm4.png' })
  await draw([5, 5], [5, 4], [5, 3]); await show('draw B')
  await page.keyboard.press('Control+z'); await show('Ctrl+Z')
  await page.keyboard.press('Control+z'); await show('Ctrl+Z')
  await page.keyboard.press('Control+y'); await show('Ctrl+Y')
  await page.keyboard.press('Control+y'); await show('Ctrl+Y')
  await page.keyboard.press('Control+z'); await show('Ctrl+Z')
  await draw([5, 5], [5, 4], [5, 3]); await show('draw B again')
  await draw([1, 1], [2, 1]); await show('extend A at its start')
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Control+z') } await show('5 fast Ctrl+Z')
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Control+y') } await show('6 fast Ctrl+Y')
  await page.evaluate(() => window.linkedCosmetics.flip(Api.getPuzzle().allConstraints.at(-1).id, 0)); await show('flip A')
  await draw([3, 3], [4, 3]); await show('extend A at its end')
  await page.keyboard.press('Control+z'); await show('Ctrl+Z'); await page.keyboard.press('Control+z'); await show('Ctrl+Z (flip)')
  console.log(await page.evaluate(() => { const e = [...document.querySelectorAll('*')].find((x) => x.childElementCount === 0 && x.textContent.trim() === 'Rule'); const out = []; for (let n = e; n && out.length < 8; n = n.parentElement) out.push(n.tagName + '.' + n.className); return out.join('\n') }))
})
