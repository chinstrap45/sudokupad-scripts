'use strict'
// Which scripts the repo publishes, and how one is read.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { headerField } = require('./userscript-header.js')

// A script's old install address, which every copy installed from it still checks for updates, to its new one. The old file stays
// frozen at one handover version whose @updateURL and @downloadURL name the new file, so those copies' next update leads there (#1620;
// docs/adr/0012-color-by-digit-hands-over-to-auto-color-cells.md, and docs/research/tooling/tampermonkey-in-playwright.md § Driving
// an update check has what is known of how).
const HANDOVERS = { 'color-by-digit.user.js': 'auto-color-cells.user.js' }
// Scripts for another site than SudokuPad: published like the others (a line in the side menu and in the homepage's <link> list; @version raised on a change) but
// with no Framework, guard, shared modules or settings dialog, so every loop over SudokuPad's scripts (scriptFiles) leaves them out.
const OTHER_SITE_SCRIPTS = ['logic-masters-puzzle-preview.user.js', 'logic-masters-list-tools.user.js', 'penpa-redirect.user.js']
// SudokuPad scripts that also run on Logic Masters. scriptFiles lists them and OTHER_SITE_SCRIPTS does not, so every check of a SudokuPad
// script covers them.
const BOTH_SITE_SCRIPTS = ['puzzle-history.user.js']
// Scripts not in prod yet (#1348): build-site.js leaves their menu line, homepage <link> and details page off the prod site and keeps them on the dev site, and the
// README's table never lists them. They keep their root path and @updateURL, so copies already installed still update.
const DEV_SCRIPTS = ['logic-masters-list-tools.user.js']
// SudokuPad scripts whose settings dialog saves no setting, so the loops over dialogs of settings leave them out.
const NO_SETTINGS_SCRIPTS = ['puzzle-history.user.js']
/** @param {string} file */
const savesSettings = (file) => !NO_SETTINGS_SCRIPTS.includes(file)
// A script written as ES modules, to the folder its source is in (`npm run build` writes the root file from it; docs/adr/0013-scripts-are-built-from-es-modules.md).
// Every published script is here; test/build.test.js asserts it.
const SOURCE_FOLDERS = { 'adjustable-grid-labels.user.js': 'src/adjustable-grid-labels', 'auto-color-cells.user.js': 'src/auto-color-cells', 'auto-rules-resizer.user.js': 'src/auto-rules-resizer', 'dark-page.user.js': 'src/dark-page', 'logic-masters-list-tools.user.js': 'src/logic-masters-list-tools', 'logic-masters-puzzle-preview.user.js': 'src/logic-masters-puzzle-preview', 'pen-tool-extras.user.js': 'src/pen-tool-extras', 'penpa-redirect.user.js': 'src/penpa-redirect', 'puzzle-history.user.js': 'src/puzzle-history', 'text-anywhere.user.js': 'src/text-anywhere', 'ui-tweaks.user.js': 'src/ui-tweaks' }
const publishedScriptFiles = () => fs.readdirSync(__dirname).filter((f) => f.endsWith('.user.js') && !(f in HANDOVERS)).sort()
// A script the site calls something else than its @name, which stays because a changed one installs as a second script
// (docs/adr/0017-penpa-redirect-moves-here-from-penpa-edit.md).
const SITE_NAMES = { 'Penpa+ to ChinStrap': 'Penpa+ Redirect' }
// A script's name as the site and a changelog line give it, from its source: its @name without the "SudokuPad " lead and any "(dev)" suffix, so "SudokuPad UI Tweaks" is "UI Tweaks".
function nameOf (source) {
  const name = headerField(source, 'name').replace(/^SudokuPad /, '').replace(/\s*\(dev\)$/i, '')
  return SITE_NAMES[name] ?? name
}
const scriptName = (file) => nameOf(fs.readFileSync(path.join(__dirname, file), 'utf8'))
const scriptFileByName = (name) => publishedScriptFiles().find((file) => scriptName(file) === name)
const scriptFiles = () => publishedScriptFiles().filter((f) => !OTHER_SITE_SCRIPTS.includes(f))

// A source folder's entry file, from the repo root.
const entryIn = (folder) => `${folder}/${path.basename(folder)}.js`
// The path of the entry file a published script is built from.
const entryOf = (file) => path.join(__dirname, entryIn(SOURCE_FOLDERS[file]))

// Every file esbuild reads to build a script, from the repo root, each with what it imports. esbuild is loaded here so that only a caller of this needs it.
const inputs = new Map()
function inputsOf (file) {
  if (!inputs.has(file)) {
    const { metafile } = require('esbuild').buildSync({ entryPoints: [entryOf(file)], bundle: true, format: 'esm', write: false, metafile: true, absWorkingDir: __dirname, logLevel: 'silent' })
    inputs.set(file, metafile.inputs)
  }
  return inputs.get(file)
}

// The script's own modules: its entry file and every module of its src/ folder reached from there.
function srcModules (file) {
  const folder = `${SOURCE_FOLDERS[file]}/`
  return Object.keys(inputsOf(file)).filter((input) => input.startsWith(folder)).map((input) => path.join(__dirname, input))
}

// The shared modules the script's own modules import, by name. What lib/ imports in turn is not listed.
function libsOf (file) {
  const folder = `${SOURCE_FOLDERS[file]}/`
  const imported = Object.entries(inputsOf(file)).filter(([input]) => input.startsWith(folder)).flatMap(([, { imports }]) => imports.map((i) => i.path))
  return [...new Set(imported.filter((input) => input.startsWith('lib/')).map((input) => path.basename(input, '.js')))].sort()
}
const ownCode = (file) => srcModules(file).map((module) => fs.readFileSync(module, 'utf8')).join('\n')

// The text of a SudokuPad script as installed, by its file name.
function scriptSource (file) {
  assert.ok(scriptFiles().includes(file), `no script ${file}`)
  return fs.readFileSync(path.join(__dirname, file), 'utf8')
}

function guardId (source) {
  const found = /^ *(?:export )?(?:const|var) SCRIPT_ID = ['"]([a-z-]+)['"];?$/m.exec(source)
  if (found === null) throw new Error("no SCRIPT_ID = '<id>' line in the script")
  return found[1]
}

// Here and not in live/: live/changed.mjs counts a harness constant built from the whole list as installing every script.
const guardIds = () => scriptFiles().map((file) => guardId(ownCode(file)))
// The scripts that import the welcome bar (lib/welcome-bar.js).
const welcomeBarScripts = () => scriptFiles().filter((file) => libsOf(file).includes('welcome-bar'))

module.exports = { SOURCE_FOLDERS, entryIn, entryOf, srcModules, libsOf, ownCode, HANDOVERS, OTHER_SITE_SCRIPTS, BOTH_SITE_SCRIPTS, DEV_SCRIPTS, savesSettings, publishedScriptFiles, nameOf, scriptName, scriptFileByName, scriptFiles, scriptSource, guardId, guardIds, welcomeBarScripts }
