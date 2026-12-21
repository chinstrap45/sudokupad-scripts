// Probes what Tampermonkey's store limit covers, for the note progress-backup-more-storage.md: two scripts that keep values (A and B)
// and one that keeps none (C), all on the same page of a real Tampermonkey. After each fill it opens a fresh page and says which of the
// three ran, and what Tampermonkey's service worker logged (Chromium only).
// Run from the repo root, LIVE_BROWSER=firefox for Firefox:
//   node docs/research/tooling/progress-backup-shared-limit-probe.mjs <step>...
// Steps: `A40` adds 40 MB to A (`B40` to B); `save` times a 5,000-character write to A until Tampermonkey has stored it; `dynamic` turns on
// the "UserScripts API Dynamic" setting (Chromium only); `clear` empties A; `wait` only waits 8 s. Each step ends with the look at a fresh page.
import { newPage, gotoPuzzle } from '../../../live/page.mjs'
import { closeRouted } from '../../../live/cache.mjs'
import { installScript, launchTampermonkey, serveFiles } from '../../../live/tampermonkey/tampermonkey.mjs'

const RUN_MS = 45000
const storing = (name) => `// ==UserScript==
// @name         Limit probe ${name}
// @namespace    probe
// @version      1.0
// @match        https://sudokupad.app/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// ==/UserScript==
const root = document.documentElement
document.addEventListener('probe-${name}', (event) => {
  const { megabytes, small, clear } = JSON.parse(event.detail)
  if (clear) GM_listValues().forEach((key) => GM_deleteValue(key))
  const size = small || 1e6
  for (let i = 0; i < (small ? 1 : megabytes || 0); i++) {
    // Text that differs in every value, so no layer can store it once.
    let text = ''
    while (text.length < size) text += Math.random().toString(36).slice(2)
    GM_setValue('v' + Date.now() + '_' + i, text.slice(0, size))
  }
  root.dataset.done${name} = 'yes'
})
let held = 0
for (const key of GM_listValues()) held += GM_getValue(key, '').length
root.dataset.ran${name} = String(held)
`
const plain = `// ==UserScript==
// @name         Limit probe C
// @namespace    probe
// @version      1.0
// @match        https://sudokupad.app/*
// @grant        none
// ==/UserScript==
document.documentElement.dataset.ranC = '0'
`

const tm = await launchTampermonkey()
const worker = tm.context.serviceWorkers()[0]
const logged = []
tm.context.on('console', (message) => { if (/exceed|too large|maximum/i.test(message.text())) logged.push(message.text().slice(0, 160)) })
tm.context.on('weberror', (error) => { if (/exceed|maximum/i.test(String(error.error()))) logged.push(String(error.error()).slice(0, 160)) })
const served = await serveFiles({ 'a.user.js': storing('A'), 'b.user.js': storing('B'), 'c.user.js': plain })

async function look (label) {
  const { p } = await newPage(tm.context)
  const started = Date.now()
  await gotoPuzzle(p)
  await p.waitForFunction(() => ['ranA', 'ranB', 'ranC'].every((key) => key in document.documentElement.dataset), null, { timeout: RUN_MS }).catch(() => {})
  const ran = await p.evaluate(() => ({ ...document.documentElement.dataset }))
  const said = (name) => ran[`ran${name}`] === undefined ? 'DID NOT RUN' : name === 'C' ? 'ran' : `ran, holds ${Number(ran[`ran${name}`]) / 1e6} MB`
  console.log(`${label}: A ${said('A')}; B ${said('B')}; C ${said('C')} (${Date.now() - started} ms)${logged.length ? `; logged: ${[...new Set(logged.splice(0))].join(' | ')}` : ''}`)
  return p
}
const tell = async (p, name, detail) => {
  await p.evaluate(([n, d]) => { delete document.documentElement.dataset[`done${n}`]; document.dispatchEvent(new CustomEvent(`probe-${n}`, { detail: d })) }, [name, JSON.stringify(detail)])
  await p.waitForFunction((n) => document.documentElement.dataset[`done${n}`], name, { timeout: 120000 })
}

try {
  for (const file of ['a', 'b', 'c']) await installScript(tm, `${served.url}${file}.user.js`)
  let p = await look('installed')
  for (const step of process.argv.slice(2)) {
    const fill = /^([AB])([0-9]+)$/.exec(step)
    if (fill) await tell(p, fill[1], { megabytes: Number(fill[2]) })
    else if (step === 'clear') await tell(p, 'A', { clear: true })
    else if (step === 'dynamic') {
      const options = await tm.context.newPage()
      await options.goto(`chrome-extension://${tm.id}/options.html#nav=settings`)
      await options.waitForSelector('select[name="Content Script API"]', { state: 'attached' })
      await options.evaluate(() => {
        const select = document.querySelector('select[name="Content Script API"]')
        select.value = 'userscripts-dynamic'
        select.dispatchEvent(new Event('change', { bubbles: true }))
        for (let box = select.parentElement; box; box = box.parentElement) {
          const save = [...box.querySelectorAll('input[type="button"], button')].find((button) => /^save$/i.test((button.value || button.textContent).trim()))
          if (save) { save.click(); break }
        }
      })
      await options.waitForTimeout(8000)
      const kept = await worker.evaluate(async () => JSON.stringify(await chrome.storage.local.get(null)).includes('userscripts-dynamic'))
      console.log(`the dynamic setting is ${kept ? '' : 'NOT '}stored`)
      await options.close()
    } else if (step === 'save') {
      await worker.evaluate(() => {
        globalThis.savedAt = null
        chrome.storage.onChanged.addListener((changes) => { if (Object.keys(changes).some((key) => key.includes('@st#'))) globalThis.savedAt ??= Date.now() })
      })
      const from = Date.now()
      await tell(p, 'A', { small: 5000 })
      let at = null
      while (at === null && Date.now() - from < 60000) at = await worker.evaluate(() => globalThis.savedAt)
      console.log(`one 5,000-character save: stored after ${at === null ? 'more than 60000' : at - from} ms`)
    }
    // Tampermonkey stores after GM_setValue returns; the next page reads what it kept.
    await p.waitForTimeout(8000)
    await p.close()
    p = await look(step)
  }
} finally {
  await served.close()
  await closeRouted(tm.context).catch((error) => console.warn(error.message))
  await tm.close()
}
