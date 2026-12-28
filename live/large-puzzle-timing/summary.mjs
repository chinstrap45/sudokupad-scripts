// The rows of a run to Markdown tables. Pure.
import { median } from '../time.mjs'
import { disagreeing, freezesOver } from './limits.mjs'
import { labelOf, SETS, STAGES } from './options.mjs'

/**
 * One set of scripts timed once, in milliseconds from navigation: `opening` until Start could be pressed and the marks were in, `playable` until the board answered a press.
 * `waits` is each action's waits by step, `freezes` the three longest, `longest` each part's longest, `busy` what the page did in the opening.
 * @typedef {import('./options.mjs').Run & { cells?: number, marked?: number, digits?: number, opening?: number, playable?: number, freezes?: import('./limits.mjs').Freeze[],
 *   longest?: import('./limits.mjs').Freeze[], busy?: import('./limits.mjs').Busy, waits: Record<string, number[]>, errors?: string[], failed?: string }} Row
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
/** @template T @param {(T | undefined)[]} rounds @param {(value: T) => string} text */
const cell = (rounds, text) => rounds.map((value) => value === undefined ? NOT_TIMED : text(value)).join(' / ')
/** @param {string[]} cells */
const line = (cells) => `| ${cells.join(' | ')} |`

const seconds = (/** @type {number} */ ms) => (ms / 1000).toFixed(1)

/** @param {Row[]} rows one stage's */
function table (rows) {
  const columns = Object.keys(SETS).flatMap((set) => [false, true].map((compared) => ({ set, compared, rows: rows.filter((row) => row.set === set && Boolean(row.compared) === compared) })))
    .filter((column) => column.rows.length > 0)
  const rounds = [...new Set(rows.filter(({ extra }) => !extra).map((row) => row.round))].sort((a, b) => a - b)
  /** @template T @param {string} label @param {(row: Row) => T | undefined} read @param {(value: T) => string} text @param {boolean} [extras] with the extra rounds, each an opening alone */
  const tableLine = (label, read, text, extras = false) => line([label, ...columns.map(({ rows }) =>
    cell([...rounds.map((round) => rows.find((row) => !row.extra && row.round === round)), ...rows.filter(({ extra }) => extras && extra)].map((row) => row && read(row)), text))])
  return [
    line(['Step', ...columns.map(labelOf)]),
    line(['---', ...columns.map(() => '---')]),
    tableLine('opening, until the player can play, s', (row) => row.playable, seconds, true),
    tableLine('opening, until Start could be pressed and the marks were in, s', (row) => row.opening, seconds, true),
    tableLine('longest freeze, s', (row) => row.freezes && (row.freezes[0] ?? { ms: 0, at: 0 }), ({ ms, at }) => ms === 0 ? 'none' : `${seconds(ms)} at ${seconds(at)}`, true),
    ...LINES.filter(({ step }) => rows.some((row) => row.waits[step])).map(({ label, step, of }) => tableLine(`${label}, ms`, (row) => row.waits[step] && of(row.waits[step]), (ms) => String(Math.round(ms))))
  ]
}

/** @param {import('./limits.mjs').Busy} busy */
const busyText = ({ idle, top }) => [...top.map(([name, ms]) => `${name} ${seconds(ms)} s`), `idle ${seconds(idle)} s`].join('; ')

/** @param {{ row: Row, freeze: import('./limits.mjs').Freeze }} found */
const freezeLine = ({ row, freeze: { part, at, ms, busy } }) =>
  `- ${STAGES[row.stage]}, ${labelOf(row)}, round ${row.round + 1}: a freeze of ${seconds(ms)} s, ${seconds(at)} s after navigation, in the ${part} part.${busy ? ` Busy with: ${busyText(busy)}` : ''}`

// The freezes over the limit that the compared scripts have too, under a heading of their own: printed, and they do not fail the run. No lines when there are none.
/** @param {Row[]} rows */
export function oldFreezesOf (rows) {
  const found = freezesOver(rows).filter(({ comparedHasToo }) => comparedHasToo).map(freezeLine)
  return found.length === 0 ? [] : ['### Freezes the compared scripts have too', '', ...found, '']
}

// Why the run does not pass, one line each: a freeze over the limit, and openings that disagree.
/** @param {Row[]} rows */
export const problemsOf = (rows) => [
  ...freezesOver(rows).filter(({ comparedHasToo }) => !comparedHasToo).map(freezeLine),
  ...disagreeing(rows).map((series) => {
    const timed = series.filter(({ playable }) => playable !== undefined)
    const slowest = timed.reduce((a, b) => b.playable > a.playable ? b : a)
    return `- ${STAGES[slowest.stage]}, ${labelOf(slowest)}: openings disagree, ${timed.map(({ playable }) => seconds(playable)).join(' / ')} s.${slowest.busy ? ` The slowest, round ${slowest.round + 1}, was busy with: ${busyText(slowest.busy)}` : ''}`
  })
]

// What the --compare folder holds more or less than this checkout: its sets keep their names, so a script it lacks would read as a slow or a fast one.
/** @param {string[]} files @param {string[]} compared */
export const comparedNotes = (files, compared) => [
  { found: files.filter((file) => !compared.includes(file)), text: 'without' },
  { found: compared.filter((file) => !files.includes(file)), text: 'also with' }
].filter(({ found }) => found.length > 0).map(({ found, text }) => `- The compared sets ran ${text}: ${found.join(', ')}`)

// The measurements a stop left out, one line each.
/** @param {import('./options.mjs').Run[]} runs @param {Row[]} rows */
export const leftOut = (runs, rows) => runs.filter((run) => !rows.some((row) => row.stage === run.stage && row.round === run.round && labelOf(row) === labelOf(run)))
  .map((run) => `- ${STAGES[run.stage]}, ${labelOf(run)}, round ${run.round + 1}: left out by the stop`)

// A table for each stage. A cell holds each round's median, in the order of the rounds, the extra openings last. What failed or reported a page error is listed below its table.
/** @param {Row[]} rows */
export function summaryOf (rows) {
  return Object.keys(STAGES).filter((stage) => rows.some((row) => row.stage === stage)).flatMap((stage) => {
    const here = rows.filter((row) => row.stage === stage)
    const seen = here.find((row) => row.cells !== undefined)
    const size = seen ? `: ${seen.cells} cells, ${seen.marked} marked, ${seen.digits} digits` : ''
    const notes = here.flatMap((row) => [...(row.errors ?? []).map((text) => `page error: ${text}`), ...(row.failed ? [`failed: ${row.failed}`] : [])]
      .map((text) => `- ${labelOf(row)}, round ${row.round + 1}, ${text}`))
    return [`### ${STAGES[stage]}${size}`, '', ...table(here), '', ...notes, ...(notes.length > 0 ? [''] : [])]
  }).join('\n')
}
