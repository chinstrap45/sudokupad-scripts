'use strict'
// Which scripts the repo publishes, and how one is read.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// A script's old install address, which every copy installed from it still checks for updates, to its new one. The old file stays
// frozen at one handover version whose @updateURL and @downloadURL name the new file, so those copies' next update leads there (#711;
// docs/research/tooling/tampermonkey-in-playwright.md § Driving an update check has what is known of how).
const HANDOVERS = { 'draw-tool.user.js': 'text-anywhere.user.js' }
// The repo's raw address under its first owner. raw.githubusercontent.com still serves it, and the frozen handover and every
// copy installed from it check it for updates, so no repo of that owner and name may ever be made again.
const CANEFF_RAW = 'https://raw.githubusercontent.com/caneff/sudokupad-scripts/main/'
// Scripts for another site than SudokuPad: published like the others (install link on the homepage; @version raised on a change) but
// with no Framework, guard, lib blocks or settings dialog, so every loop over SudokuPad's scripts (scriptFiles) leaves them out.
const OTHER_SITE_SCRIPTS = ['logic-masters-puzzle-preview.user.js', 'logic-masters-list-tools.user.js']
// Scripts not in prod yet (#1348): build-site.js leaves their homepage entry off the prod site and keeps it on the dev site, and the
// README's table never lists them. They keep their root path and @updateURL, so copies already installed still update.
const DEV_SCRIPTS = ['logic-masters-list-tools.user.js']
const publishedScriptFiles = () => fs.readdirSync(__dirname).filter((f) => f.endsWith('.user.js') && !(f in HANDOVERS)).sort()
const scriptFiles = () => publishedScriptFiles().filter((f) => !OTHER_SITE_SCRIPTS.includes(f))

// The text of a SudokuPad script, by its file name.
function scriptSource (file) {
  assert.ok(scriptFiles().includes(file), `no script ${file}`)
  return fs.readFileSync(path.join(__dirname, file), 'utf8')
}

function guardId (source) {
  const found = /^ *const SCRIPT_ID = '([a-z-]+)'$/m.exec(source) ?? /createGuard\(\{ script: '([a-z-]+)'/.exec(source)
  if (found === null) throw new Error("no const SCRIPT_ID = '<id>' line and no createGuard({ script: '<id>' ... }) call in the script")
  return found[1]
}

// Here and not in live/: live/changed.mjs counts a harness constant built from the whole list as installing every script.
const guardIds = () => scriptFiles().map((file) => guardId(scriptSource(file)))
// The scripts that copy in the welcome bar (lib/welcome-bar.js).
const welcomeBarScripts = () => scriptFiles().filter((file) => scriptSource(file).includes('// <lib:welcome-bar>'))

module.exports = { HANDOVERS, CANEFF_RAW, OTHER_SITE_SCRIPTS, DEV_SCRIPTS, publishedScriptFiles, scriptFiles, scriptSource, guardId, guardIds, welcomeBarScripts }
