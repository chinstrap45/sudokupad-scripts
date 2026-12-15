// Charges each sample to the nearest frame with a URL (native calls go to their JS caller); prints per-script ms and the top script functions.
import { readFileSync } from 'node:fs'
const short = (u) => u.includes('name=') ? 'TM:' + decodeURIComponent(decodeURIComponent(u.match(/name=([^&]*)/)[1])) : u.replace(/^https:\/\/sudokupad\.app\//, 'SP:').replace(/\?.*/, '')
for (const f of process.argv.slice(2)) {
  const p = JSON.parse(readFileSync(f, 'utf8'))
  const byId = new Map(p.nodes.map((n) => [n.id, n])); const parent = new Map()
  for (const n of p.nodes) for (const c of n.children || []) parent.set(c, n.id)
  const owner = new Map()
  const own = (id) => { if (owner.has(id)) return owner.get(id); const n = byId.get(id); let r
    if (n.callFrame.url) r = { url: short(n.callFrame.url), fn: `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}` }
    else if (['(idle)', '(program)', '(garbage collector)', '(root)'].includes(n.callFrame.functionName)) r = { url: n.callFrame.functionName, fn: '' }
    else { const pid = parent.get(id); r = pid ? own(pid) : { url: '(native, no caller)', fn: n.callFrame.functionName }; if (pid && r.url.startsWith('(')) r = { url: '(native, no caller)', fn: n.callFrame.functionName } }
    owner.set(id, r); return r }
  const byUrl = {}; const byFn = {}
  for (let i = 0; i < p.samples.length; i++) { const d = (p.timeDeltas[i + 1] ?? 0) / 1000; const o = own(p.samples[i]); byUrl[o.url] = (byUrl[o.url] || 0) + d; if (o.url.startsWith('TM:')) { const k = o.url + ' ' + o.fn; byFn[k] = (byFn[k] || 0) + d } }
  console.log('==', f.split(/[\\/]/).pop())
  for (const [u, ms] of Object.entries(byUrl).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log('  ', ms.toFixed(0).padStart(6), u)
  for (const [u, ms] of Object.entries(byFn).sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log('     fn', ms.toFixed(0).padStart(5), u)
}
