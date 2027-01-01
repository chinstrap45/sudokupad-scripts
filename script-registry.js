'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { headerField } = require('./userscript-header.js')

// A script's old install address to its new one. The old file stays frozen at one handover version whose @updateURL and @downloadURL name the new
// file, so copies installed from it update there (docs/adr/0012-color-by-digit-hands-over-to-auto-color-cells.md;
// docs/research/tooling/tampermonkey-in-playwright.md § Driving an update check).
const HANDOVERS = { 'color-by-digit.user.js': 'auto-color-cells.user.js' }
// Scripts for another site than SudokuPad: published like the others (a line in the side menu and in the homepage's <link> list; @version raised at a promotion) but
// with no Framework, guard or settings dialog, so every loop over SudokuPad's scripts (scriptFiles) leaves them out.
const OTHER_SITE_SCRIPTS = ['logic-masters-puzzle-preview.user.js', 'logic-masters-list-tools.user.js', 'penpa-redirect.user.js', 'sudokumaker-linked-cosmetics.user.js']
// Scripts for setting puzzles, not solving them. The Megapack never holds them, and that does not change at a promotion (Chris, 2026-12-31; docs/adr/0016-an-optional-combined-script-beside-the-separate-ones.md).
const SETTING_SCRIPTS = ['sudokumaker-linked-cosmetics.user.js']
// SudokuPad scripts that also run on Logic Masters. scriptFiles lists them and OTHER_SITE_SCRIPTS does not, so every check of a SudokuPad
// script covers them.
const BOTH_SITE_SCRIPTS = ['puzzle-history.user.js']
// The Megapack, which holds every other published script as a part (src/puzzle-megapack/). It is published but is no SudokuPad script of its own, so scriptFiles
// leaves it out of every loop over a script's guard id, settings dialog, live tables and fuzz. test/puzzle-megapack.test.js fails when a published script is not a part.
const COMBINED_SCRIPTS = ['puzzle-megapack.user.js']
// The constant that holds a script's version in its entry file: `VERSION`, but the Megapack's bundle holds one for each part, so it has its own.
const VERSION_CONSTANTS = { 'puzzle-megapack.user.js': 'MEGAPACK_VERSION' }
/** @param {string} file */
const versionConstant = (file) => VERSION_CONSTANTS[file] ?? 'VERSION'
// Scripts not in prod yet: build-site.js leaves their menu line, homepage <link> and details page off the prod site and keeps them on the dev site, and the
// README's table never lists them. They keep their root path and @updateURL, so copies already installed still update.
/** @type {string[]} */
const DEV_SCRIPTS = ['sudokumaker-linked-cosmetics.user.js']
// SudokuPad scripts whose settings dialog saves no setting, so the loops over dialogs of settings leave them out.
const NO_SETTINGS_SCRIPTS = ['puzzle-history.user.js']
/** @param {string} file */
const savesSettings = (file) => !NO_SETTINGS_SCRIPTS.includes(file)
// A script written as ES modules, to the folder its source is in (`npm run build` writes the root file from it; docs/adr/0013-scripts-are-built-from-es-modules.md).
// Read off src/: a folder there is a script's source, so a new script needs no line here. test/build.test.js asserts that every published script has one.
const SOURCE_FOLDERS = Object.fromEntries(fs.readdirSync(path.join(__dirname, 'src'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => [`${entry.name}.user.js`, `src/${entry.name}`]))
// Read off this checkout, or off another one when given its folder; so is scriptFiles.
const publishedScriptFiles = (folder = __dirname) => fs.readdirSync(folder).filter((f) => f.endsWith('.user.js') && !(f in HANDOVERS)).sort()
// A script's name as the changelog and the site give it, from its source: its @name without the "SudokuPad " lead and any "(dev)" suffix, so "SudokuPad UI Tweaks" is "UI Tweaks".
const nameOf = (source) => headerField(source, 'name').replace(/^SudokuPad /, '').replace(/\s*\(dev\)$/i, '')
const scriptName = (file) => nameOf(fs.readFileSync(path.join(__dirname, file), 'utf8'))
const scriptFiles = (folder = __dirname) => publishedScriptFiles(folder).filter((f) => !OTHER_SITE_SCRIPTS.includes(f) && !COMBINED_SCRIPTS.includes(f))
// Every published script the Megapack holds: all but itself and the scripts for setting puzzles.
const partFiles = () => publishedScriptFiles().filter((f) => !COMBINED_SCRIPTS.includes(f) && !SETTING_SCRIPTS.includes(f))
// The SudokuPad scripts whose dialog saves settings, as file names.
const settingsScriptFiles = () => scriptFiles().filter(savesSettings)

const entryIn = (folder) => `${folder}/${path.basename(folder)}.js`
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

const guardIds = () => scriptFiles().map((file) => guardId(ownCode(file)))
const welcomeBarScripts = () => scriptFiles().filter((file) => libsOf(file).includes('welcome-bar'))

module.exports = { SOURCE_FOLDERS, entryIn, entryOf, srcModules, libsOf, ownCode, HANDOVERS, OTHER_SITE_SCRIPTS, COMBINED_SCRIPTS, SETTING_SCRIPTS, versionConstant, partFiles, BOTH_SITE_SCRIPTS, DEV_SCRIPTS, savesSettings, settingsScriptFiles, publishedScriptFiles, nameOf, scriptName, scriptFiles, scriptSource, guardId, guardIds, welcomeBarScripts }
