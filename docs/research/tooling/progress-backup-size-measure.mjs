// Measures how large a saved progress is and what recompressing it gains, for the note progress-backup-more-storage.md. It reads
// SudokuPad .replay files (the "Replay Save/Load" dialog's export) from a folder, decodes each with SudokuPad's own `Replay` in the
// recorded page, and rebuilds the text SudokuPad would keep in localStorage for it (`Puzzle.getProgress`).
// Run from the repo root: node docs/research/tooling/progress-backup-size-measure.mjs <folder of .replay files> [group prefix length]
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { openPage, startPuzzle } from '../../../live/page.mjs'

const folder = process.argv[2]
const files = readdirSync(folder).filter((name) => /\.replay(\.json)?$/.test(name)).flatMap((name) => {
  try {
    const { replay } = JSON.parse(readFileSync(join(folder, name), 'utf8'))
    return replay?.type === 'clzw' ? [{ name, replay }] : []
  } catch { return [] }
})
const seen = new Set()
const unique = files.filter(({ replay }) => !seen.has(replay.data) && seen.add(replay.data))

const browser = await chromium.launch()
const { p } = await openPage(browser)
await startPuzzle(p)
const rows = await p.evaluate(async (list) => {
  const pack = async (text, format) => {
    try {
      const stream = new Blob([text]).stream().pipeThrough(new CompressionStream(format))
      return (await new Response(stream).arrayBuffer()).byteLength
    } catch { return null }
  }
  // What the value weighs inside Tampermonkey's message: `GM_setValue` keeps 'o' and the value's JSON, and the message is JSON again.
  const inMessage = (value) => new TextEncoder().encode(JSON.stringify('o' + JSON.stringify(value))).length
  const out = []
  for (const { name, replay } of list) {
    const actions = loadFPuzzle.decompressPuzzle(replay.data) // eslint-disable-line no-undef
    if (!actions || !/^[A-Z]/.test(actions)) { out.push({ name, bad: true }); continue }
    const progress = JSON.stringify({ puzzleId: replay.puzzleId, time: Date.now(), replay: JSON.stringify(replay), shortid: 'abcdefghij' })
    const parts = actions.match(/[A-Z][^_]*_[0-9]+/g) ?? []
    const times = parts.map((part) => Number(part.split('_')[1]))
    const acts = parts.map((part) => part.split('_')[0]).join('')
    out.push({
      name,
      actions: parts.length,
      minutes: times.reduce((a, b) => a + b, 0) * 50 / 60000,
      progress: progress.length,
      message: inMessage({ v: 0, data: { text: progress, time: Date.now() } }),
      data: replay.data.length,
      plain: actions.length,
      deflateSaved: await pack(progress, 'deflate-raw'),
      deflate: await pack(actions, 'deflate-raw'),
      deflateSplit: await pack(acts + '|' + times.join(','), 'deflate-raw'),
      deflateNoTimes: await pack(acts, 'deflate-raw'),
      brotli: await pack(actions, 'brotli'),
      zstd: await pack(actions, 'zstd')
    })
  }
  return out
}, unique)
await browser.close()

const base64 = (bytes) => bytes === null ? null : Math.ceil(bytes / 3) * 4
const good = rows.filter((row) => !row.bad)
const at = (values, q) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(q * values.length))]
const report = (label, group) => {
  const sum = (key) => group.reduce((total, row) => total + row[key], 0)
  const spread = (key) => [0, 0.25, 0.5, 0.75, 0.9, 1].map((q) => Math.round(at(group.map((row) => row[key]), q))).join(' / ')
  console.log(`\n${label}: ${group.length} replays (min / 25% / median / 75% / 90% / max; mean)`)
  for (const key of ['actions', 'minutes', 'progress', 'message']) console.log(`  ${key}: ${spread(key)}; ${Math.round(sum(key) / group.length)}`)
  console.log(`  data characters per action: ${(sum('data') / sum('actions')).toFixed(2)}; plain action text per action: ${(sum('plain') / sum('actions')).toFixed(2)}`)
  for (const key of ['deflateSaved', 'deflate', 'deflateSplit', 'deflateNoTimes', 'brotli', 'zstd']) {
    if (group[0][key] === null) { console.log(`  ${key}: this browser has no such format`); continue }
    const total = group.reduce((all, row) => all + base64(row[key]), 0)
    const against = key === 'deflateSaved' ? sum('progress') : sum('data')
    console.log(`  ${key}, as base64, against ${key === 'deflateSaved' ? 'the saved text' : 'SudokuPad\'s data'}: ${(total / against).toFixed(2)}`)
  }
}
console.log(`${files.length} files, ${unique.length} different, ${rows.length - good.length} not decoded`)
const by = Number(process.argv[3] ?? 0)
if (by) for (const key of new Set(good.map((row) => row.name.slice(0, by)))) report(key, good.filter((row) => row.name.startsWith(key)))
report('all', good)
