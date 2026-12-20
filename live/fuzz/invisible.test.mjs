// The scripts under test are source text, so their `${}` sits in plain strings.
/* eslint-disable no-template-curly-in-string */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parse } from 'acorn'
import { SCRIPT_FILES, scriptSource } from '../session.mjs'
import { invisibility, REVIEWED, stringsOf } from './invisible.mjs'
import { mutantsOf } from './mutants.mjs'

// Why the deletion of `statement` is invisible in a script that declares `before` and also runs `after`, or undefined when it is not.
const why = (statement, after = '', before = '') => {
  const code = `(function () {
  const link = document.createElement('a')
  const box = document.createElementNS(SVG, 'g')
  link.href = URL
  box.style.cssText = CSS
  ${before}
  ${statement}
  ${after}
})()
`
  return mutantsOf('one.user.js', code).find((m) => m.family === 'deletion' && code.slice(m.start, m.end) === `${statement}`).invisible
}

test('rel: a link relation a player never sees is invisible, and a stylesheet relation or a non-element is not', () => {
  assert.equal(why("link.rel = 'noopener'"), 'rel')
  assert.equal(why("link.rel = 'noopener noreferrer'"), 'rel')
  assert.equal(why("link.rel = 'stylesheet'"), undefined)
  assert.equal(why('link.rel = kind'), undefined)
  assert.equal(why("saved.rel = 'noopener'", '', 'const saved = load()'), undefined)
})

test('aria: an aria attribute nothing in the script reads is invisible, and one a stylesheet, selector or call reads is not', () => {
  assert.equal(why("box.setAttribute('aria-label', 'Close')"), 'aria')
  assert.equal(why("box.querySelector('b').setAttribute('aria-level', String(on === 1))"), 'aria')
  assert.equal(why("link.ariaLabel = 'Close'"), 'aria')
  assert.equal(why("box.setAttribute('aria-label', 'Close')", "for (const [name, value] of [['aria-label', title]]) link.setAttribute(name, value)"), 'aria')
  assert.equal(why("box.setAttribute('aria-label', 'Close')", "for (const name of ['aria-label', 'aria-level']) say(box.getAttribute(name))"), undefined)
  assert.equal(why("box.setAttribute('aria-level', 'true')", "css('[aria-level=\"true\"] { color: red }')"), undefined)
  assert.equal(why("box.setAttribute('aria-level', 'true')", 'box.matches(`.x[aria-level]`)'), undefined)
  assert.equal(why("box.setAttribute('aria-valuenow', 'true')", "box.getAttribute('aria-valuenow')"), undefined)
  assert.equal(why("link.ariaLabel = 'Close'", 'say(link.ariaLabel)'), undefined)
  assert.equal(why("box.setAttribute('title', 'Close')"), undefined)
  assert.equal(why("box.setAttribute(name, 'Close')"), undefined)
})

test('a selector the code builds may read the name, so the name is visible', () => {
  const names = "const PREFIX = 'te-'\n  const TRAY = `${PREFIX}tray`"
  assert.equal(why('link.className = TRAY', "box.querySelector('.' + PREFIX + 'tray')", names), undefined)
  assert.equal(why('link.className = TRAY', 'css((kind) => `.${PREFIX}${kind} {}`)', names), undefined)
  assert.equal(why('link.className = TRAY', 'css((kind) => `.${kind} {}`)', names), 'name')
  assert.equal(why('link.className = TRAY', 'css((kind) => `.te-${kind} {}`)', names), undefined)
  assert.equal(why('box.id = TRAY', 'css((kind) => `#${kind}-tray {}`)', "const TRAY = 'te-tray'"), undefined)
  assert.equal(why('box.id = TRAY', 'css((kind) => `#${kind}-menu {}`)', "const TRAY = 'te-tray'"), 'name')
  assert.equal(why("link.className = 'hook'", "css('.ho' + 'ok {}')"), undefined)
  assert.equal(why("box.setAttribute('aria-level', 'true')", "css('[aria-' + 'level] {}')"), undefined)
  assert.equal(why("box.setAttribute('aria-level', 'true')", 'css((state) => `[data-${state}] {}`)'), 'aria')
  assert.equal(why("box.setAttribute('aria-level', 'true')", 'css((state) => `[aria-lev${state}] {}`)'), undefined)
  assert.equal(why("box.setAttribute('aria-label', 'x')", 'say(box.outerHTML)'), undefined)
  assert.equal(why("box.setAttribute('aria-label', 'x')", 'say([...box.attributes])'), undefined)
  assert.equal(why("box.setAttribute('aria-label', 'x')", "box.outerHTML = '<b></b>'"), 'aria')
  // The whole page's text, read for SudokuPad's version, is read before any script has drawn.
  assert.equal(why("box.setAttribute('aria-label', 'x')", 'say(document.documentElement.outerHTML)'), 'aria')
})

test('a name or attribute another script selects is visible, since the scripts run on one page', () => {
  const ast = (code) => parse(code, { ecmaVersion: 'latest' })
  const script = ast("const a = document.createElement('a'); a.className = 'te-tray'; a.setAttribute('aria-pressed', 'true')")
  const marks = (other) => script.body.slice(1).map((statement) => invisibility(script, stringsOf(ast(other)))(/** @type {any} */ (statement).expression))
  assert.deepEqual(marks("css('.te-other { color: red }')"), ['name', 'aria'])
  assert.deepEqual(marks("css('.te-tray[aria-pressed] { color: red }')"), [undefined, undefined])
  assert.deepEqual(marks('css((tray) => `.te-${tray} {}`)'), [undefined, 'aria'])
})

test('the scripts that run beside one are read for it: Dark Page selects a pressed state', () => {
  assert.equal(why("box.setAttribute('aria-pressed', 'true')"), undefined)
})

test('aria: a value that does something when computed is not invisible', () => {
  assert.equal(why("box.setAttribute('aria-label', label())"), undefined)
  assert.equal(why("box.setAttribute('aria-label', n++)"), undefined)
  assert.equal(why("next().setAttribute('aria-label', 'x')"), undefined)
})

test('id and className: a name nothing else in the script holds is invisible, and one a selector or stylesheet reads is not', () => {
  const names = "const PREFIX = 'te-'\n  const TRAY = `${PREFIX}tray`"
  assert.equal(why('box.id = TRAY', '', names), 'name')
  assert.equal(why('link.className = TRAY', '', names), 'name')
  assert.equal(why("link.className = 'hook'"), 'name')
  assert.equal(why('box.id = TRAY', 'document.getElementById(TRAY)', names), undefined)
  assert.equal(why('link.className = TRAY', 'css(`.${TRAY} { color: red }`)', names), undefined)
  assert.equal(why('link.className = TRAY', 'css(`.${PREFIX}tray { color: red }`)', names), undefined)
  assert.equal(why("link.className = 'hook'", "box.querySelector('.hook')"), undefined)
  assert.equal(why("link.className = 'a hook'", "box.classList.contains('hook')"), undefined)
  assert.equal(why("link.className = 'hook'", 'box.querySelector(\'[class^="ho"]\')'), undefined)
  assert.equal(why("box.id = 'hook'", "box.querySelector('[id$=ok]')"), undefined)
})

test('id and className: a name the code cannot read, or one set on something that is not an element it made, is not invisible', () => {
  assert.equal(why('box.id = id'), undefined)
  assert.equal(why('box.id = name()'), undefined)
  assert.equal(why("record.id = 'hook'", '', 'const record = {}'), undefined)
  assert.equal(why("record.id = 'hook'", '', 'const record = JSON.parse(text)'), undefined)
  assert.equal(why("host.id = 'hook'"), undefined)
  assert.equal(why("link.id = 'hook'", '', 'function f (link) {}'), 'name')
  assert.equal(why('link.className = TRAY', '', "let TRAY = 'a'\n  TRAY = other"), undefined)
  assert.equal(why("made.id = 'hook'", '', "let made = document.createElement('a')\n  made = saved"), undefined)
})

test('a parameter that shadows an element of an outer scope is not that element', () => {
  const code = `(function () {
  const row = document.createElement('div')
  function rename (row) { row.id = 'hook' }
})()
`
  const mutant = mutantsOf('one.user.js', code).find((m) => m.original === "row.id = 'hook'")
  assert.equal(mutant.invisible, undefined)
})

test('the build\'s test exports: a browser has no `module`, so what only fills or reads them is invisible', () => {
  const code = `(function () {
  var __defProp = Object.defineProperty
  var __export = (target, all) => { for (var name in all) __defProp(target, name, { get: all[name] }) }
  var __copyProps = (to, from) => { __defProp(to, 'a', { value: from.a }) }
  __export(exports, { ID: () => ID })
  var ID = 'te-style'
  const style = document.createElement('style')
  style.id = ID
  __defProp(window, 'seen', { value: 1 })
  Object.assign(style.exports, made)
})()
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, made)
`
  const of = (original) => mutantsOf('one.user.js', code).find((m) => m.family === 'deletion' && m.original.startsWith(original)).invisible
  assert.equal(of('style.id = ID'), 'name')
  assert.equal(of('__defProp(target'), 'export')
  assert.equal(of("__defProp(to, 'a'"), 'export')
  assert.equal(of('Object.assign(module.exports'), 'export')
  assert.equal(of('__defProp(window'), undefined)
  assert.equal(of('Object.assign(style.exports'), undefined)
})

test('a mutant that is not a deletion is visible', () => {
  const code = "(function () {\n  const a = document.createElement('a')\n  a.rel = x === 1 ? 'noopener' : ''\n})()\n"
  for (const m of mutantsOf('one.user.js', code).filter((x) => x.family !== 'deletion')) assert.equal(m.invisible, undefined, m.description)
})

test('every reviewed entry names exactly one mutant of the scripts as they are', () => {
  assert.ok(REVIEWED.length > 0)
  for (const { file, family, original, at } of REVIEWED) {
    assert.ok(SCRIPT_FILES.includes(file), file)
    const lines = scriptSource(file).split('\n')
    const found = mutantsOf(file, scriptSource(file)).filter((m) => m.family === family && m.original === original && lines[m.line - 1].includes(at))
    assert.equal(found.length, 1, `${file} ${family} ${original} at ${at}`)
    assert.equal(found[0].invisible, 'reviewed')
  }
  // And no other mutant is marked by an entry.
  assert.equal(SCRIPT_FILES.flatMap((file) => mutantsOf(file, scriptSource(file))).filter((m) => m.invisible === 'reviewed').length, REVIEWED.length)
})
