import test from 'node:test'
import assert from 'node:assert/strict'
import { filesUnder, read } from './repo-files.mjs'

// A check by name misses a copy under a new name, so these read the bodies too.
// Blind to real SudokuPad: that the helpers still work on sudokupad.app is `npm run test:live`'s to show.
const liveFiles = filesUnder('live', /\.mjs$/)
const declares = (text, name) => new RegExp(`^\\s*(?:export\\s+)?(?:(?:async\\s+)?function\\s+|(?:const|let|var)\\s+)${name}\\b`, 'm').test(text)
const declarersOf = (name) => liveFiles.filter((file) => declares(read(file), name))
// A wait inside a try whose finally lets the mouse go: every hold-for-pickers copy had this shape, whatever pressed first.
const holding = (file) => /try \{\s*\n\s*await [^\n]*waitFor\([^\n]*\n\s*\} finally \{\s*\n\s*await [^\n]*mouse\.up\(/.test(read(file))

test('board.mjs is the only home of the cell actions and the board reads, and attack-fixtures.mjs is folded into it', () => {
  assert.equal(liveFiles.includes('live/attack-fixtures.mjs'), false)
  for (const name of ['pickTool', 'emptyCell', 'cellState', 'boardState', 'cellProps']) assert.deepEqual(declarersOf(name), ['live/board.mjs'], name)
  assert.deepEqual(declarersOf('paintOn'), [], 'paintOn is colorCell under another name')
  assert.deepEqual(liveFiles.filter((file) => /a\.deselect\(\); a\.select\(a\.grid\.getCell\([a-z]\w*, [a-z]\w*\)\)/.test(read(file))), ['live/board.mjs'])
  assert.doesNotMatch(read('live/scripts.mjs'), /getBoundingClientRect/, 'Pen Tool Extras\' act finds its point through board.mjs')
  assert.deepEqual(liveFiles.filter((file) => read(file).includes("c.propGet('normal'), c.propGet('corner'), c.propGet('centre'), c.propGet('colour')")), ['live/board.mjs'])
})

test('each helper shared by several suites has one home', () => {
  // The harness's own unit tests (`*.test.mjs`) are left out: a local of the same name there is no browser helper.
  const only = (home, names, under = '') => {
    for (const name of names) assert.deepEqual(declarersOf(name).filter((file) => file.startsWith(under) && !file.endsWith('.test.mjs')), [home], name)
  }
  only('live/pixels.mjs', ['decode', 'pixelsDiffering'])
  only('live/board.mjs', ['enter', 'markMode', 'columnLineX'])
  // `selected` is a common local name, so its body is looked for instead.
  assert.deepEqual(liveFiles.filter((file) => /selectedCells\.map\(\((\w+)\) => \[\1\.row, \1\.col\]\)/.test(read(file))), ['live/board.mjs'])
  only('live/page.mjs', ['closeClean'])
  // The shape the copies of closeClean had in an afterEach, whatever their message; a case that closes its own page in its body is its own.
  assert.deepEqual(liveFiles.filter((file) => /afterEach\(async \(\) => \{\s*(?:try \{\s*)?assert\.deepEqual\(errors, \[\][^\n]*\)\s*(?:\} finally \{\s*)?await context\??\.close\(\)/.test(read(file))), [])
  // `copy` is a common local name, so the wait for Copy settings' answer is looked for instead.
  assert.deepEqual(liveFiles.filter((file) => /hasText: [^}]*Settings copied[^}]*\}\)\.waitFor\(\)/.test(read(file))), ['live/settings.mjs'])
  only('live/large-puzzle.mjs', ['wheel', 'boardMiddle'], 'live/')
  only('live/input.mjs', ['menuPrevented'])
  only('live/session.mjs', ['missingBefore'])
  only('live/pen-tool-extras/pen-tool-extras-fixtures.mjs', ['edgeRight', 'innerCorner', 'back', 'unback', 'rgbOf'], 'live/pen-tool-extras/')
  // `shown` is a common local name, so it is checked in the two cycle suites that shared it.
  assert.ok(declares(read('live/pen-tool-extras/pen-tool-extras-fixtures.mjs'), 'shown'))
  assert.deepEqual(declarersOf('shown').filter((file) => file.includes('/pen-tool-extras-cycle-')), [])
  only('live/adjustable-grid-labels/adjustable-grid-labels-fixtures.mjs', ['savedKeys', 'fontSize', 'openMenu', 'withPlant'], 'live/adjustable-grid-labels/')
  only('live/text-anywhere/text-anywhere-fixtures.mjs', ['penColor', 'sizeShown', 'selectedTexts', 'noteAt', 'clickNote'])
  // `handleMiddle` is a common local name, so the body that finds a resize handle is looked for instead.
  assert.deepEqual(liveFiles.filter((file) => read(file).includes('locator(HANDLES).nth(which).boundingBox()')), ['live/text-anywhere/text-anywhere-fixtures.mjs'])
})

test('a screenshot is read back as pixels in live/pixels.mjs alone, and one probe finds the text at the top of the rules pane', () => {
  assert.deepEqual(liveFiles.filter((file) => read(file).includes('getImageData(')), ['live/pixels.mjs'])
  // One PNG reader, in Node: the inflating of a picture is in one file, and so is any page-side reading of an image (#2180).
  const outsideTests = liveFiles.filter((file) => !file.endsWith('.test.mjs'))
  const using = (pattern) => outsideTests.filter((file) => pattern.test(read(file)))
  assert.deepEqual(using(/inflateSync|inflate\(|\bzlib\b|\bpngjs\b|\bupng\b/), ['live/pixels.mjs'])
  assert.deepEqual(using(/createImageBitmap|\.decode\(\)/), ['live/pixels.mjs'])
  assert.deepEqual(liveFiles.flatMap((file) => read(file).match(/caretPositionFromPoint\(/g)?.map(() => file) ?? []), ['live/auto-rules-resizer/auto-rules-resizer.live.mjs'])
})

test('Text Anywhere\'s selectors are typed in one module each', () => {
  const typing = (selector) => liveFiles.filter((file) => new RegExp(`${selector.replaceAll('.', '\\.')}(?![\\w-])['\`]`).test(read(file)))
  assert.deepEqual(typing('#text-anywhere-layer .text-anywhere-selection'), ['live/text-anywhere/text-anywhere-fixtures.mjs'])
  assert.deepEqual(typing('#text-anywhere-layer .text-anywhere-resize'), ['live/text-anywhere/text-anywhere-fixtures.mjs'])
  assert.deepEqual(typing('.text-anywhere-selection-rectangle'), ['live/text-anywhere/text-anywhere-fixtures.mjs'])
  assert.deepEqual(typing('#text-anywhere-layer .text-anywhere-selected'), ['live/board.mjs'])
})

test('input.mjs is the only home of middleOf and the hold-for-pickers gesture', () => {
  for (const name of ['middleOf', 'holdUntil']) assert.deepEqual(declarersOf(name), ['live/input.mjs'], name)
  const boxCentre = /^\s*(?:export\s+)?const (?:center|centre|middle)\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*=>/m
  assert.deepEqual(liveFiles.filter((file) => boxCentre.test(read(file))), [], 'a box centre helper under another name')
  assert.deepEqual(liveFiles.filter(holding), ['live/input.mjs'], 'a press, a wait for the pickers and a release in finally, written again')
})

test('settings.mjs is the only home of the saved-value reads, and no other script\'s suite imports Auto Color Cells\'s fixtures', () => {
  for (const name of ['savedState', 'savedValue']) assert.deepEqual(declarersOf(name), ['live/settings.mjs'], name)
  const savedRead = /(?:evaluate|read)\((?:\w+, )?\(\w+\) => Framework\.getData\(\w+\) \?\? null, \w+\)/
  assert.deepEqual(liveFiles.filter((file) => savedRead.test(read(file))), ['live/settings.mjs'])
  const penSuites = liveFiles.filter((file) => file.startsWith('live/pen-tool-extras/'))
  assert.ok(penSuites.length > 0)
  assert.deepEqual(penSuites.filter((file) => /auto-color-cells-fixtures/.test(read(file))), [])
  assert.deepEqual(liveFiles.filter((file) => /import \{[^}]*\bsavedState\b[^}]*\} from '[^']*auto-color-cells-fixtures\.mjs'/.test(read(file))), [])
})

test('Auto Color Cells\'s profiles suite drags rows and types names through its fixtures', () => {
  const suite = read('live/auto-color-cells/auto-color-cells-profiles.live.mjs')
  assert.doesNotMatch(suite, /pressSequentially|DROP_PAST_MIDDLE_PX/, 'the suite types or places a drag of its own')
  assert.match(suite, /\bdragProfileRow\b/)
  assert.match(suite, /\btypeProfileName\b/)
})

const topLevelSuites = liveFiles.filter((file) => /^live\/[^/]+\.live\.mjs$/.test(file))
const attackNumbers = (file) => [...read(file).matchAll(/\bit\(['`]attack (\d+):/g)].map((m) => Number(m[1]))

test('every top-level attack number belongs to one suite, and its suite is named attacks-*, so a rule can say attacks-*', () => {
  const seen = new Map()
  for (const file of topLevelSuites) {
    for (const n of new Set(attackNumbers(file))) seen.set(n, [...(seen.get(n) ?? []), file])
  }
  assert.ok(seen.size > 0)
  assert.deepEqual([...seen].filter(([, files]) => files.length > 1), [], 'an attack number used by two suites')
  assert.deepEqual(topLevelSuites.filter((file) => attackNumbers(file).length > 0 && !/^live\/attacks-[a-z-]+\.live\.mjs$/.test(file)), [])
  assert.ok(liveFiles.includes('live/attacks-replay.live.mjs'), 'attack 65, the replay tool, is an attacks-* suite too')
})

test('the suites that test the harness itself are named harness-*', () => {
  for (const file of ['live/harness-settings-dialog.live.mjs', 'live/harness-page-errors.live.mjs']) assert.ok(liveFiles.includes(file), file)
  assert.match(read('live/harness-settings-dialog.live.mjs'), /\bopenScriptDialog\b/)
  const pageErrors = read('live/harness-page-errors.live.mjs')
  assert.match(pageErrors, /\{[^}]*\berrors\b[^}]*\} = await openWith\(/)
  assert.match(pageErrors, /console\.warn\(/)
})

test('all-scripts.mjs holds the all-six-scripts helpers, and no module is named attacks.mjs', () => {
  assert.equal(liveFiles.includes('live/attacks.mjs'), false)
  assert.deepEqual(declarersOf('openWithAllScripts'), ['live/all-scripts.mjs'])
})

test('page.mjs is the only home of the console-warning capture', () => {
  assert.deepEqual(liveFiles.filter((file) => /\.type\(\) === 'warning'/.test(read(file))), ['live/page.mjs'])
})

test('the slider helper reads the thumb\'s size from lib/slider-row.js, not a copy', () => {
  assert.doesNotMatch(read('live/slider.mjs'), /SLIDER_THUMB_REM\s*=\s*[\d.]/)
})

test('each script\'s element ids sit on its record in scripts.mjs, and settings.mjs keeps only the dialog mechanics', () => {
  const ids = [...read('live/scripts.mjs').matchAll(/^(?:export )?const [A-Z_]+ = '(?:style)?#([a-z-]+)'$/gm)].map((m) => m[1])
  assert.ok(ids.includes('control-colorbydigit') && ids.includes('pen-tool-extras-style') && ids.includes('text-anywhere-style'), `the ids read from scripts.mjs: ${ids}`)
  const copies = liveFiles.filter((file) => file !== 'live/scripts.mjs' && !file.endsWith('.test.mjs'))
    .flatMap((file) => ids.filter((id) => new RegExp(`['\`](?:style)?#${id}['\`]|getElementById\\(['\`]${id}['\`]`).test(read(file))).map((id) => `${file}: ${id}`))
  assert.deepEqual(copies, [], 'a script id written out again')
  assert.deepEqual(declarersOf('EXTRAS_EDITOR'), ['live/scripts.mjs'])
  assert.doesNotMatch(read('live/settings.mjs'), /headerVersion/, 'the header is read from userscript-header.js')
})

test('issue filing and its trailer live in issues.mjs, not in the watch', () => {
  for (const name of ['fileIssue', 'issueTrailer']) assert.deepEqual(declarersOf(name), ['live/issues.mjs'], name)
  assert.doesNotMatch(read('live/watch.mjs'), /'issue', 'create'/)
})
