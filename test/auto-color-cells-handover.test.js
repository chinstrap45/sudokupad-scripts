'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { compareVersions, headerField, headerVersion } = require('../userscript-header.js')
const { RAW } = require('../tag-pictures.js')
const { HANDOVERS } = require('../script-registry.js')

// color-by-digit.user.js, Auto Color Cells' old install address, stays frozen as its handover (#1620,
// docs/adr/0012-color-by-digit-hands-over-to-auto-color-cells.md): a copy installed from it updates to this file, whose @updateURL and
// @downloadURL send every later update to auto-color-cells.user.js. `npm run test:tampermonkey` follows the move in a real Tampermonkey.
const OLD_ADDRESS = 'color-by-digit.user.js'
const NEW_ADDRESS = 'auto-color-cells.user.js'
const OLD_PAGE = 'site/color-by-digit.html'
// The last @version main served from the old address, before the move.
const LAST_OLD_VERSION = '0.27.64'
const HANDOVER_VERSION = '0.28.1'
// The SHA-256 of color-by-digit.user.js as the handover shipped it: Color by Digit 0.28.0 (#1619) with its version raised, and its
// addresses and its dialog's help link moved to Auto Color Cells'. Auto Color Cells' later changes never reach it: nobody installs from it.
const HANDOVER_SHA256 = 'e23126425d99a432f2b41400579c61b60c471728e7650a25f9e86f7f12baf18f'
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
const newerThan = (a, b) => compareVersions(a, b) > 0

test('color-by-digit.user.js is the frozen handover: it sends updates to auto-color-cells.user.js under the same @namespace', () => {
  const handover = read(OLD_ADDRESS)
  const script = read(NEW_ADDRESS)
  assert.deepEqual(HANDOVERS, { [OLD_ADDRESS]: NEW_ADDRESS })
  for (const source of [handover, script]) {
    for (const field of ['updateURL', 'downloadURL']) assert.equal(headerField(source, field), RAW + NEW_ADDRESS, field)
  }
  assert.equal(headerField(handover, 'namespace'), headerField(script, 'namespace'), 'a new @namespace installs a second copy')
  assert.equal(headerField(handover, 'name'), 'SudokuPad Color by Digit')
  assert.equal(headerField(script, 'name'), 'SudokuPad Auto Color Cells')
  assert.equal(headerVersion(handover), HANDOVER_VERSION, 'the handover is frozen at one version')
  assert.equal(crypto.createHash('sha256').update(handover).digest('hex'), HANDOVER_SHA256, 'color-by-digit.user.js is byte for byte the handover: never mirror Auto Color Cells into it')
  assert.ok(newerThan(HANDOVER_VERSION, LAST_OLD_VERSION), 'a copy from the old address updates to the handover')
  assert.ok(newerThan(headerVersion(script), HANDOVER_VERSION), 'the handover updates to auto-color-cells.user.js')
})

// "Color by Digit", Auto Color Cells' old name, stays only in the handover, which is its old copy, in the ADRs, docs/research and changelog-history.json
// (#1764), which record history, and in the glossary's line saying what the script was called. The ColorByDigit_ keys, the script id color-by-digit and the
// DOM ids built from it stay too (#1620): renaming them would lose saved data. No tracked path but the handover's and the old details page's
// redirect (site/color-by-digit.html, so an old copy's help link still lands) is named for the old name.
const OLD_NAME = /color by digit/i
const KEPT_LINES = [/Called Color by Digit before 0\.29\.0/]
const BINARY = /\.(png|jpe?g|gif|webp|ico|har)$/
const isRecord = (file) => file.startsWith('docs/research/') || file.startsWith('docs/adr/') || file === 'changelog-history.json'

test('nothing but the handover and the records of the old name says Color by Digit, and no path but the handover\'s and the old page\'s redirect is named for it', () => {
  const root = path.join(__dirname, '..')
  const files = require('node:child_process').execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n')
    .filter((file) => file && fs.existsSync(path.join(root, file)))
  assert.deepEqual(files.filter((file) => /color-by-digit/.test(file) && !isRecord(file)).sort(), [OLD_ADDRESS, OLD_PAGE].sort())
  const checker = path.relative(root, __filename)
  const found = files
    .filter((file) => file !== OLD_ADDRESS && file !== checker && file !== 'package-lock.json' && !BINARY.test(file) && !isRecord(file))
    .flatMap((file) => fs.readFileSync(path.join(root, file), 'utf8').split('\n')
      .map((line, i) => [`${file}:${i + 1}`, line])
      .filter(([, line]) => OLD_NAME.test(line) && !KEPT_LINES.some((kept) => kept.test(line)))
      .map(([at]) => at))
  assert.deepEqual(found, [])
})
