// Which pages each part runs on: the pages its own file's @match lines name, which the Megapack's header holds together.
/** @typedef {{ hostname: string, pathname: string }} Place */
/** @typedef {'sudokupad' | 'logic-masters' | 'penpa'} Site */

/** @param {Place} place @returns {Site | null} */
export function siteOf ({ hostname, pathname }) {
  if (/(^|\.)(sudokupad\.app|crackingthecryptic\.com)$/.test(hostname)) return 'sudokupad'
  if (hostname === 'logic-masters.de' && pathname.startsWith('/Raetselportal/')) return 'logic-masters'
  // The dev copy's header also matches the fork, so any github.io page of penpa-edit counts; the redirect itself decides what to do with the address.
  if (hostname.endsWith('.github.io') && pathname.startsWith('/penpa-edit/')) return 'penpa'
  return null
}

// Logic Masters Puzzle Preview's own @exclude lines.
const PREVIEW_EXCLUDED = [/^\/Raetselportal\/Raetsel\//, /^\/Raetselportal\/Statistik\/uebersicht\.php/, /^\/Raetselportal\/Eigene\/kommentare\.php/]

/**
 * Every part by script id (a SudokuPad script's guard id, else its file's name), with its name and its one-line `summary` for the list of switches and the sites it runs on.
 * `entry` is the name of the settings entry a SudokuPad script adds, and `controls` what a Logic Masters script puts on the page (`single`: one set of it, so two are two copies);
 * an older separate copy, which has no check of the Megapack's, is found by one of them.
 * @type {{ id: string, name: string, summary: string, sites: Site[], skip?: (place: Place) => boolean, entry?: string, controls?: { selector: string, single: boolean } }[]}
 */
export const PARTS = [
  { id: 'adjustable-grid-labels', name: 'Adjustable Grid Labels', summary: 'Row and column numbers around the grid', sites: ['sudokupad'], entry: 'adjustablegridlabels' },
  // Auto Color Cells keeps the id it had before its rename.
  { id: 'color-by-digit', name: 'Auto Color Cells', summary: 'Colors cells by digit as you solve', sites: ['sudokupad'], entry: 'colorbydigit' },
  { id: 'auto-rules-resizer', name: 'Auto Rules Resizer', summary: 'More room for the rules', sites: ['sudokupad'], entry: 'rulesresizer' },
  { id: 'dark-page', name: 'Dark Page', summary: 'Dark page, normal board', sites: ['sudokupad'], entry: 'darkpage' },
  { id: 'large-puzzle-tools', name: 'Large Puzzle Tools', summary: 'Zoom help and a small map for big boards', sites: ['sudokupad'], entry: 'largepuzzletools' },
  { id: 'logic-masters-list-tools', name: 'Logic Masters List Tools', summary: 'Random puzzle, tidier observation list', sites: ['logic-masters'], controls: { selector: '#lm-list-tools', single: true } },
  { id: 'logic-masters-puzzle-preview', name: 'Logic Masters Puzzle Preview', summary: 'Grid pictures on portal pages', sites: ['logic-masters'], skip: ({ pathname }) => PREVIEW_EXCLUDED.some((pattern) => pattern.test(pathname)), controls: { selector: '.puzzle-preview', single: false } },
  { id: 'pen-tool-extras', name: 'Pen Tool Extras', summary: 'More pen colors, lines and marks', sites: ['sudokupad'], entry: 'pentoolextras' },
  { id: 'penpa-redirect', name: 'Penpa+ Redirect', summary: "Opens Penpa+ links on ChinStrap's version", sites: ['penpa'] },
  { id: 'puzzle-history', name: 'Puzzle History', summary: 'Puzzles you played, with a backup of your progress', sites: ['sudokupad', 'logic-masters'], entry: 'puzzlehistory' },
  { id: 'text-anywhere', name: 'Text Anywhere', summary: 'Type notes on or beside the board', sites: ['sudokupad'], entry: 'textanywhere' },
  { id: 'ui-tweaks', name: 'UI Tweaks', summary: 'Small changes to SudokuPad you pick', sites: ['sudokupad'], entry: 'uitweaks' }
]

/** @param {Place} place @returns {string[]} the ids of the parts that run on this page */
export function partsFor (place) {
  const site = siteOf(place)
  return PARTS.filter(({ sites, skip }) => site !== null && sites.includes(site) && !skip?.(place)).map(({ id }) => id)
}
