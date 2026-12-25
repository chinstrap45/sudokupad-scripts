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
 * Every part by script id (a SudokuPad script's guard id, else its file's name), with the sites it runs on.
 * @type {{ id: string, sites: Site[], skip?: (place: Place) => boolean }[]}
 */
export const PARTS = [
  { id: 'adjustable-grid-labels', sites: ['sudokupad'] },
  // Auto Color Cells keeps the id it had as Color by Digit.
  { id: 'color-by-digit', sites: ['sudokupad'] },
  { id: 'auto-rules-resizer', sites: ['sudokupad'] },
  { id: 'dark-page', sites: ['sudokupad'] },
  { id: 'logic-masters-list-tools', sites: ['logic-masters'] },
  { id: 'logic-masters-puzzle-preview', sites: ['logic-masters'], skip: ({ pathname }) => PREVIEW_EXCLUDED.some((pattern) => pattern.test(pathname)) },
  { id: 'pen-tool-extras', sites: ['sudokupad'] },
  { id: 'penpa-redirect', sites: ['penpa'] },
  { id: 'puzzle-history', sites: ['sudokupad', 'logic-masters'] },
  { id: 'text-anywhere', sites: ['sudokupad'] },
  { id: 'ui-tweaks', sites: ['sudokupad'] }
]

/** @param {Place} place @returns {string[]} the ids of the parts that run on this page */
export function partsFor (place) {
  const site = siteOf(place)
  return PARTS.filter(({ sites, skip }) => site !== null && sites.includes(site) && !skip?.(place)).map(({ id }) => id)
}
