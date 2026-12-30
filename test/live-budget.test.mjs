// The live suite's time limit (#2013): every pull request runs every live file on GitHub (live/README.md § The live gate), so the sum of
// `live/file-seconds.json` is what each one waits for, and the longest file is what its part cannot end before.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { liveFilesIn } from '../live/run-live.mjs'

// The sum of a full run of CI's `live` job on GitHub (Actions run 52654072960, dev, 5399 s) plus 15%, rounded up to the next 100.
// Raising it takes Chris's ruling.
const BUDGET_SECONDS = 6300

// The longest file of that run (212 s) plus 15%, rounded up to the next 100: a part of the gate cannot end before its longest file,
// and one file of 527 s once stretched the longest part from 5.3 to 9.1 minutes. Raising it takes Chris's ruling.
const MAX_FILE_SECONDS = 300

const HOW_TO_GET_UNDER = 'move a check to a unit test (CODING_STANDARDS.md rule 16), or raise the constant on Chris\'s ruling'

/** @param {string[]} all @param {Record<string, number>} seconds @param {number} [budget] @param {number} [longest] @returns {string | null} */
function overBudget (all, seconds, budget = BUDGET_SECONDS, longest = MAX_FILE_SECONDS) {
  // An entry that is not a finite number counts as missing: `null` would add 0 and a string would turn the sum into text.
  const missing = all.filter((file) => !Number.isFinite(seconds[file]))
  if (missing.length) return `no entry in live/file-seconds.json for ${missing.join(', ')}: add each file's seconds: the 'file seconds:' line of a CI run on GitHub, or, for a new file before its first push, its time from 'npm run test:live:files -- <file>'`
  const sum = all.reduce((total, file) => total + seconds[file], 0)
  if (sum > budget) return `the live files sum to ${sum} s, over the ${budget} s budget: ${HOW_TO_GET_UNDER}`
  const slow = all.filter((file) => seconds[file] > longest)
  if (slow.length) return `${slow.join(', ')} takes over ${longest} s, the longest a live file may: split it, ${HOW_TO_GET_UNDER}`
  return null
}

describe('the live time limit', () => {
  it('holds for every live file', () => {
    const all = liveFilesIn()
    assert.ok(all.length > 0, 'no live file found')
    assert.equal(overBudget(all, JSON.parse(readFileSync(new URL('../live/file-seconds.json', import.meta.url), 'utf8'))), null)
  })

  it('passes at the limit', () => {
    assert.equal(overBudget(['a', 'b'], { a: 99, b: 1 }, 100, 99), null)
  })

  it('fails one second over the total, saying how to get back under', () => {
    const said = overBudget(['a', 'b'], { a: 100, b: 1 }, 100, 200)
    assert.match(String(said), /sum to 101 s, over the 100 s budget/)
    assert.match(String(said), /move a check to a unit test .* Chris's ruling/)
  })

  it('fails one second over the longest file, naming it', () => {
    assert.match(String(overBudget(['a', 'b'], { a: 51, b: 1 }, 1000, 50)), /^a takes over 50 s/)
  })

  it('fails on an entry that is not a number', () => {
    assert.match(String(overBudget(['a', 'b'], /** @type {any} */ ({ a: 1, b: null }))), /for b:/)
    assert.match(String(overBudget(['a', 'b'], /** @type {any} */ ({ a: 1, b: '0x' }))), /for b:/)
  })

  it('fails on a live file with no entry', () => {
    assert.match(String(overBudget(['a', 'new'], { a: 1 })), /no entry in live\/file-seconds\.json for new:/)
  })
})
