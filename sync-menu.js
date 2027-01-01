'use strict'
// Run after changing the side menu here, or a script's name: node sync-menu.js
// The one source of the side menu: it rewrites the `<!-- menu -->` ... `<!-- /menu -->` block in the pages of site/, with the page's own
// line marked. build-site.js takes the changelog page's menu from the homepage's block.
const { MENU_BLOCK, RAW, pageOf, runOnSite } = require('./site-pages.js')
const { SETTING_SCRIPTS, scriptName } = require('./script-registry.js')
const { escapeHtml } = require('./lib/basics.js')

// The scripts in the menu's order, each with its icon: the inside of a 24 x 24 line drawing.
const ICONS = {
  'pen-tool-extras.user.js': '<path d="M4 20l1-4.5L16.5 4a2 2 0 0 1 3 3L8 18.8 4 20z"/><path d="M12 20h2M17 20h3"/>',
  'text-anywhere.user.js': '<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5M8.5 8.5h7M8.5 12h4"/>',
  'auto-color-cells.user.js': '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M12 4v16M4 12h16"/><path d="M4 4h8v8H4zM12 12h8v8h-8z" fill="currentColor" fill-opacity=".35"/>',
  'dark-page.user.js': '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  'auto-rules-resizer.user.js': '<path d="M4 5h9M4 9h9M4 13h6M20 12v8h-8M20 20l-7-7"/>',
  'ui-tweaks.user.js': '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  'adjustable-grid-labels.user.js': '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M14 8v12M8 14h12M11 3.5v1.5M17 3.5v1.5M3.5 11h1.5M3.5 17h1.5"/>',
  'puzzle-history.user.js': '<path d="M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4.5l3 1.8"/>',
  'large-puzzle-tools.user.js': '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17"/><rect x="9.2" y="9.2" width="5.6" height="5.6" fill="currentColor" fill-opacity=".35"/>',
  'logic-masters-puzzle-preview.user.js': '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><circle cx="9" cy="10" r="1.5"/><path d="M4 17l5-4 3 2.5 4-4.5 4.5 4"/>',
  'logic-masters-list-tools.user.js': '<path d="M9 6h11M9 12h5M9 18h3M4.5 6h.01M4.5 12h.01M4.5 18h.01"/><path d="M15 17l5-5M20 12h-3.5M20 12v3.5"/>',
  'penpa-redirect.user.js': '<path d="M11 5H5v14h14v-6M14 4h6v6M20 4l-9 9"/>',
  'sudokumaker-linked-cosmetics.user.js': '<path d="M4 20L20 4"/><path d="M4 4h5v5H4zM15 15h5v5h-5z"/>'
}
const HOME_ICON = '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>'
const MENU_ORDER = Object.keys(ICONS)

// The one install link of every script at once; the dev site's builder points it at the dev copy.
const MEGAPACK_FILE = 'puzzle-megapack.user.js'

const FORWARDS = /<meta http-equiv="refresh"/

// One script to a line, which build-site.js cuts by.
const item = (href, icon, name, page) => `<a class="item" href="${href}"${href === page ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${escapeHtml(name)}</a>`

const menuFor = (page) => [
  '<!-- menu -->',
  '<nav class="menu" aria-label="Scripts">',
  '  <div class="menu-stay">',
  '    <a class="brand" href="index.html">ChinStrap\'s Puzzle Scripts</a>',
  `    ${item('index.html', HOME_ICON, 'Overview', page)}`,
  '    <div class="box">',
  '      <strong>Puzzle Megapack</strong>',
  `      <a class="install" href="${RAW}${MEGAPACK_FILE}">Install all</a>`,
  ...MENU_ORDER.filter((file) => !SETTING_SCRIPTS.includes(file)).map((file) => `      ${item(pageOf(file), ICONS[file], scriptName(file), page)}`),
  '    </div>',
  // Outside the box: the Megapack never holds a script for setting puzzles, and "Install all" does not install it.
  ...MENU_ORDER.filter((file) => SETTING_SCRIPTS.includes(file)).map((file) => `    ${item(pageOf(file), ICONS[file], scriptName(file), page)}`),
  '  </div>',
  '</nav>',
  // Here so that every page with the menu has it, the changelog page included.
  '<script src="scroll.js" defer></script>',
  '<!-- /menu -->'
]

function syncMenu (text, page) {
  if (FORWARDS.test(text)) return { text, problems: [] }
  const blocks = [...text.matchAll(MENU_BLOCK)].length
  if (blocks !== 1) return { text, problems: [`has ${blocks} <!-- menu --> ... <!-- /menu --> blocks, each marker on a line of its own with no Windows line ending, not 1`] }
  return { text: text.replace(MENU_BLOCK, (_, indent) => menuFor(page).map((line) => indent + line).join('\n')), problems: [] }
}

if (require.main === module) runOnSite(syncMenu)

module.exports = { MEGAPACK_FILE, MENU_ORDER, syncMenu }
