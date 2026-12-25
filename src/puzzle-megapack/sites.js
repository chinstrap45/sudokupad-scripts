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
const PREVIEW_EXCLUDED = [/^\/Raetselportal\/Raetsel\//, /^\/Raetselportal\/Statistik\/uebersicht\.php/]

/**
 * Every part by script id (a SudokuPad script's guard id, else its file's name), with its name for the list of switches and the sites it runs on.
 * @type {{ id: string, name: string, sites: Site[], skip?: (place: Place) => boolean }[]}
 */
export const PARTS = [
  { id: 'adjustable-grid-labels', name: 'Adjustable Grid Labels', sites: ['sudokupad'] },
  // Auto Color Cells keeps the id it had before its rename.
  { id: 'color-by-digit', name: 'Auto Color Cells', sites: ['sudokupad'] },
  { id: 'auto-rules-resizer', name: 'Auto Rules Resizer', sites: ['sudokupad'] },
  { id: 'dark-page', name: 'Dark Page', sites: ['sudokupad'] },
  { id: 'logic-masters-list-tools', name: 'Logic Masters List Tools', sites: ['logic-masters'] },
  { id: 'logic-masters-puzzle-preview', name: 'Logic Masters Puzzle Preview', sites: ['logic-masters'], skip: ({ pathname }) => PREVIEW_EXCLUDED.some((pattern) => pattern.test(pathname)) },
  { id: 'pen-tool-extras', name: 'Pen Tool Extras', sites: ['sudokupad'] },
  { id: 'penpa-redirect', name: 'Penpa+ Redirect', sites: ['penpa'] },
  { id: 'puzzle-history', name: 'Puzzle History', sites: ['sudokupad', 'logic-masters'] },
  { id: 'text-anywhere', name: 'Text Anywhere', sites: ['sudokupad'] },
  { id: 'ui-tweaks', name: 'UI Tweaks', sites: ['sudokupad'] }
]

/** @param {Place} place @returns {string[]} the ids of the parts that run on this page */
export function partsFor (place) {
  const site = siteOf(place)
  return PARTS.filter(({ sites, skip }) => site !== null && sites.includes(site) && !skip?.(place)).map(({ id }) => id)
}
