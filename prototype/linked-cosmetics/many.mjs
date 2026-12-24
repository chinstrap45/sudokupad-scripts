// PROTOTYPE check: 20 groups scroll inside the card. node many.mjs [--live]
import { withApp, openLink } from '/home/caneff/src/sudokumaker-custom-constraints/examples/_shared/app-session.mjs'
import { fileURLToPath } from 'node:url'
await withApp({ live: process.argv.includes('--live') }, async (app) => {
  const page = await app.newPage(); page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)))
  await openLink(page, 'https://sudokumaker.app/', { pinSettings: false })
  await page.evaluate(() => Api.updatePuzzle((p) => {
    const lines = Array.from({ length: 20 }, (_, i) => { const y = Math.floor(i / 3) + 0.5; const x = (i % 3) * 3 + 0.5; return [{ x, y }, { x: x + 1, y }, { x: x + 2, y }] })
    p.allConstraints.push({ name: 'Purple lines', config: { type: 2000, lines, style: { thickness: 0.15, color: '#b48ae0' } }, enabled: true })
    p.allConstraints.push({ name: 'Rule', enabled: true, config: { type: 1000, definition: { name: 'Rule', input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }], backend: { type: 'code', code: '//' }, components: [] }, input: { groups: [] }, style: {} } })
  }))
  await page.addScriptTag({ path: fileURLToPath(new URL('./linked-cosmetics.prototype.user.js', import.meta.url)) })
  await page.getByText('Rule', { exact: true }).first().click(); await page.waitForTimeout(400)
  await page.selectOption('#linked-cosmetics select', { label: 'Purple lines' }); await page.waitForTimeout(400)
  const st = async (label) => { await page.waitForTimeout(300); console.log(label.padEnd(26), await page.evaluate(() => { const l = document.querySelector('#linked-cosmetics .list'); const on = l.querySelector('.on'); const r = on.getBoundingClientRect(); const b = l.getBoundingClientRect(); return JSON.stringify({ rows: l.children.length, height: l.clientHeight, all: l.scrollHeight, top: Math.round(l.scrollTop), on: [...l.children].indexOf(on) + 1, visible: r.top >= b.top - 1 && r.bottom <= b.bottom + 1 }) })) }
  await st('linked'); const at = (r, c) => [427 + 60.6 * (c - 0.5), 178.5 + 60.6 * (r - 0.5)]
  await page.mouse.click(...at(7, 5)); await st('press line 20')
  await page.locator('#linked-cosmetics input').nth(19).click(); await page.keyboard.type('5'); await page.keyboard.press('Enter'); await st('value on 20')
  await page.screenshot({ path: '/tmp/claude-1000/s/902728340813/scratchpad/many.png' })
  await page.mouse.click(...at(1, 1)); await st('press line 1')
  await page.locator('#linked-cosmetics .list').hover(); await page.mouse.wheel(0, 300); await st('wheel down')
})
