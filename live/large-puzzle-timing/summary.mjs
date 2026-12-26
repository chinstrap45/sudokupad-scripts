// The rows of a run to Markdown tables. Pure.
import { median } from '../time.mjs'
import { SETS, STAGES } from './options.mjs'

/**
 * One set of scripts timed once: `opening` in milliseconds, `waits` each action's waits in milliseconds by step.
 * @typedef {{ stage: string, round: number, set: string, cells?: number, marked?: number, digits?: number, opening?: number, waits: Record<string, number[]>, errors?: string[], failed?: string }} Row
 */

/** @type {(waits: number[]) => number} */
const longest = (waits) => Math.max(...waits)
/** @type {{ label: string, step: string, of: (waits: number[]) => number }[]} */
const LINES = [
  ...['whole', 'zoomed'].flatMap((view) => ['select', 'drag', 'mark', 'digit', 'undo'].map((action) =>
    ({ label: `${action}, ${view === 'whole' ? 'whole board' : 'zoomed in'}`, step: `${view} ${action}`, of: median }))),
  { label: 'zoom in, a notch', step: 'zoom in', of: median },
  // With Large Puzzle Tools one early notch took up to 3 s where the median was 7 ms.
  { label: 'zoom in, the slowest notch', step: 'zoom in', of: longest },
  { label: 'pan', step: 'pan', of: median },
  { label: 'zoom out, a notch', step: 'zoom out', of: median }
]

const NOT_TIMED = '–'
/** @param {(number | undefined)[]} rounds @param {(value: number) => string} text */
const cell = (rounds, text) => rounds.map((value) => value === undefined ? NOT_TIMED : text(value)).join(' / ')
/** @param {string[]} cells */
const line = (cells) => `| ${cells.join(' | ')} |`

/** @param {Row[]} rows one stage's */
function table (rows) {
  const sets = Object.keys(SETS).filter((set) => rows.some((row) => row.set === set))
  const rounds = [...new Set(rows.map((row) => row.round))].sort((a, b) => a - b)
  /** @param {string} label @param {(row: Row) => number | undefined} read @param {(value: number) => string} text */
  const tableLine = (label, read, text) => line([label, ...sets.map((set) => cell(rounds.map((round) => {
    const row = rows.find((r) => r.set === set && r.round === round)
    return row && read(row)
  }), text))])
  return [
    line(['Step', ...sets.map((set) => SETS[set].label)]),
    line(['---', ...sets.map(() => '---')]),
    tableLine('opening, s', (row) => row.opening, (ms) => (ms / 1000).toFixed(1)),
    ...LINES.map(({ label, step, of }) => tableLine(`${label}, ms`, (row) => row.waits[step] && of(row.waits[step]), (ms) => String(Math.round(ms))))
  ]
}

// The measurements a stop left out, one line each.
/** @param {import('./options.mjs').Run[]} runs @param {Row[]} rows */
export const leftOut = (runs, rows) => runs.filter((run) => !rows.some((row) => row.stage === run.stage && row.round === run.round && row.set === run.set))
  .map(({ stage, round, set }) => `- ${STAGES[stage]}, ${SETS[set].label}, round ${round + 1}: left out by the stop`)

// A table for each stage. A cell holds each round's median, in the order of the rounds. What failed or reported a page error is listed below its table.
/** @param {Row[]} rows */
export function summaryOf (rows) {
  return Object.keys(STAGES).filter((stage) => rows.some((row) => row.stage === stage)).flatMap((stage) => {
    const here = rows.filter((row) => row.stage === stage)
    const seen = here.find((row) => row.cells !== undefined)
    const size = seen ? `: ${seen.cells} cells, ${seen.marked} marked, ${seen.digits} digits` : ''
    const notes = here.flatMap((row) => [...(row.errors ?? []).map((text) => `page error: ${text}`), ...(row.failed ? [`failed: ${row.failed}`] : [])]
      .map((text) => `- ${SETS[row.set].label}, round ${row.round + 1}, ${text}`))
    return [`### ${STAGES[stage]}${size}`, '', ...table(here), '', ...notes, ...(notes.length > 0 ? [''] : [])]
  }).join('\n')
}
