// What one run of the large puzzle timing does: the flags, the sets of scripts and the order of the measurements. Pure.
import { parseArgs } from 'node:util'

export const USAGE = `usage: node live/large-puzzle-timing/run.mjs (--screen-is-free | --headless) [--rounds N] [--stage half|nearly-finished|both] [--skip SET]... [--url LINK]
  --screen-is-free  run in a visible Chrome on Windows, which takes over the main screen and the mouse: only when Chris said the screen is free
  --headless        run in Playwright's headless Chromium instead: a try-out of the script, whose times are no record
  --rounds          how many times each set of scripts is timed (default: 2)
  --stage           how full the board is (default: both)
  --skip            a set of scripts to leave out (repeatable): none, only-large-puzzle-tools, all-but-large-puzzle-tools, all
  --url             a SudokuPad puzzle (https://sudokupad.app/<puzzle>) in place of the made-up board; its link and progress are kept nowhere`

const LARGE_PUZZLE_TOOLS = 'large-puzzle-tools.user.js'

/** @type {Record<string, { label: string, holds: (file: string) => boolean }>} */
export const SETS = {
  none: { label: 'No scripts', holds: () => false },
  'only-large-puzzle-tools': { label: 'Only Large Puzzle Tools', holds: (file) => file === LARGE_PUZZLE_TOOLS },
  'all-but-large-puzzle-tools': { label: 'All but Large Puzzle Tools', holds: (file) => file !== LARGE_PUZZLE_TOOLS },
  all: { label: 'All', holds: () => true }
}

/** @type {Record<string, string>} */
export const STAGES = { half: 'Half solved', 'nearly-finished': 'Nearly finished' }

/** @typedef {{ stage: string, round: number, set: string }} Run */
/** @typedef {{ headless: boolean, rounds: number, stages: string[], sets: string[], url?: string }} Options */

/** @param {string} text */
function puzzleLink (text) {
  const link = URL.canParse(text) ? new URL(text) : undefined
  if (link?.origin !== 'https://sudokupad.app' || link.pathname === '/') throw new Error('--url needs a link to a puzzle on https://sudokupad.app/')
  return link.href
}

/** @param {string[]} args @returns {Options} */
export function optionsFrom (args) {
  const { values } = parseArgs({
    args,
    options: {
      'screen-is-free': { type: 'boolean', default: false },
      headless: { type: 'boolean', default: false },
      rounds: { type: 'string', default: '2' },
      stage: { type: 'string', default: 'both' },
      skip: { type: 'string', multiple: true, default: [] },
      url: { type: 'string' }
    }
  })
  const { rounds, stage, skip, url, headless } = values
  if (headless === values['screen-is-free']) throw new Error('give one of --screen-is-free (the visible Chrome on Windows, on Chris\'s word) and --headless (a try-out)')
  if (!/^[1-9]\d*$/.test(rounds)) throw new Error(`--rounds needs a whole number of 1 or more, got "${rounds}"`)
  if (stage !== 'both' && !Object.hasOwn(STAGES, stage)) throw new Error(`--stage is half, nearly-finished or both, got "${stage}"`)
  for (const set of skip) if (!Object.hasOwn(SETS, set)) throw new Error(`--skip names no set of scripts: "${set}"`)
  const sets = Object.keys(SETS).filter((set) => !skip.includes(set))
  if (sets.length === 0) throw new Error('--skip leaves no set of scripts')
  return { headless, rounds: Number(rounds), stages: stage === 'both' ? Object.keys(STAGES) : [stage], sets, url: url === undefined ? undefined : puzzleLink(url) }
}

// Each round starts one set further on, so no set always runs first or right after the same other one.
/** @param {Pick<Options, 'rounds' | 'stages' | 'sets'>} options @returns {Run[]} */
export const runsFor = ({ rounds, stages, sets }) => stages.flatMap((stage) =>
  Array.from({ length: rounds }, (_, round) => sets.map((_, i) => ({ stage, round, set: sets[(i + round) % sets.length] }))).flat())
