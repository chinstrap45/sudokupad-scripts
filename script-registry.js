'use strict'
// Which scripts the repo publishes, and how one is read.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// A script's old install address, which every copy installed from it still checks for updates, to its new one. The old file stays
// frozen at one handover version whose @updateURL and @downloadURL name the new file, so those copies' next update leads there (#1620;
// docs/adr/0012-color-by-digit-hands-over-to-auto-color-cells.md, and docs/research/tooling/tampermonkey-in-playwright.md § Driving
// an update check has what is known of how).
const HANDOVERS = { 'color-by-digit.user.js': 'auto-color-cells.user.js' }
// Scripts for another site than SudokuPad: published like the others (install link on the homepage; @version raised on a change) but
// with no Framework, guard, shared modules or settings dialog, so every loop over SudokuPad's scripts (scriptFiles) leaves them out.
const OTHER_SITE_SCRIPTS = ['logic-masters-puzzle-preview.user.js', 'logic-masters-list-tools.user.js']
// Scripts not in prod yet (#1348): build-site.js leaves their homepage entry off the prod site and keeps it on the dev site, and the
// README's table never lists them. They keep their root path and @updateURL, so copies already installed still update.
const DEV_SCRIPTS = ['logic-masters-list-tools.user.js']
// SudokuPad scripts whose settings dialog saves no setting, so the loops over dialogs of settings leave them out.
const NO_SETTINGS_SCRIPTS = ['progress-backup.user.js']
/** @param {string} file */
const savesSettings = (file) => !NO_SETTINGS_SCRIPTS.includes(file)
// A script written as ES modules, to the folder its source is in (`npm run build` writes the root file from it; docs/adr/0013-scripts-are-built-from-es-modules.md).
// Every published script is here; test/build.test.js asserts it.
const SOURCE_FOLDERS = { 'adjustable-grid-labels.user.js': 'src/adjustable-grid-labels', 'auto-color-cells.user.js': 'src/auto-color-cells', 'auto-rules-resizer.user.js': 'src/auto-rules-resizer', 'dark-page.user.js': 'src/dark-page', 'logic-masters-list-tools.user.js': 'src/logic-masters-list-tools', 'logic-masters-puzzle-preview.user.js': 'src/logic-masters-puzzle-preview', 'pen-tool-extras.user.js': 'src/pen-tool-extras', 'progress-backup.user.js': 'src/progress-backup', 'text-anywhere.user.js': 'src/text-anywhere', 'ui-tweaks.user.js': 'src/ui-tweaks' }
const publishedScriptFiles = () => fs.readdirSync(__dirname).filter((f) => f.endsWith('.user.js') && !(f in HANDOVERS)).sort()
const scriptFiles = () => publishedScriptFiles().filter((f) => !OTHER_SITE_SCRIPTS.includes(f))

// The path of the entry file a published script is built from.
const entryOf = (file) => path.join(__dirname, SOURCE_FOLDERS[file], `${path.basename(SOURCE_FOLDERS[file])}.js`)

// An `import` or re-`export` statement's path, however many lines its names take.
const IMPORT = /^(?:import|export)\s+(?:(?:[\w$]+\s*,\s*)?(?:\{[^}]*\}|\*(?:\s+as\s+[\w$]+)?)|[\w$]+)\s+from\s+'([^']+)'|^import\s+'([^']+)'/gm
const importsOf = (module) => [...fs.readFileSync(module, 'utf8').matchAll(IMPORT)].map((match) => path.resolve(path.dirname(module), match[1] ?? match[2]))

// The script's own modules: its entry file and every module of its src/ folder reached from there.
function srcModules (file) {
  const found = new Set([entryOf(file)])
  for (const module of found) {
    for (const imported of importsOf(module)) if (imported.startsWith(path.dirname(entryOf(file)) + path.sep)) found.add(imported)
  }
  return [...found]
}

// The shared modules the script's own modules import, by name. What lib/ imports in turn is not listed.
const libsOf = (file) => [...new Set(srcModules(file).flatMap(importsOf).filter((imported) => path.dirname(imported) === path.join(__dirname, 'lib')).map((imported) => path.basename(imported, '.js')))].sort()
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

module.exports = { SOURCE_FOLDERS, entryOf, srcModules, libsOf, ownCode, HANDOVERS, OTHER_SITE_SCRIPTS, DEV_SCRIPTS, savesSettings, publishedScriptFiles, scriptFiles, scriptSource, guardId, guardIds, welcomeBarScripts }
