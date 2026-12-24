// What the fuzz loads, for the nightly (to skip a night on which none of it changed) and test/workflows.test.js (to hold `fuzz-pr.yml`'s paths to it).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { posix } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
// Every way a fuzz module loads a file: import, require, `createRequire(import.meta.url)('…')` and a data file read through `new URL('…', import.meta.url)`.
const LOADS = /(?:from|import\(|require\(|\)\(|new URL\()\s*'(\.[^']+)'/g

// The harness's own modules and every file they load.
export const fuzzImports = () => importsOf(readdirSync(`${ROOT}live/fuzz`).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs')).map((f) => `live/fuzz/${f}`))

// `files`, every file they load, and what those load in turn, as paths from the repo root.
/** @param {string[]} files @returns {Set<string>} */
export function importsOf (files) {
  const seen = new Set()
  const queue = [...files]
  while (queue.length) {
    const file = queue.pop()
    if (seen.has(file)) continue
    seen.add(file)
    for (const [, ref] of readFileSync(`${ROOT}${file}`, 'utf8').matchAll(LOADS)) {
      const target = posix.join(posix.dirname(file), ref)
      if (existsSync(`${ROOT}${target}`) && statSync(`${ROOT}${target}`).isFile()) queue.push(target)
    }
  }
  return seen
}
