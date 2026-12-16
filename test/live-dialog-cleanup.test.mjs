import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from 'acorn'
import { filesUnder, read } from './repo-files.mjs'

// Finds a live test's script-dialog calls that nothing closes after a failed assert: a dialog left open on a shared page makes every later case
// time out, and the file is killed before the first failure's message prints. It reads `openScriptDialog` and `closeDialogWith` only:
// a dialog opened through a fixture and closed by a click of one of its buttons is not seen.
const DIALOG_CALLS = ['openScriptDialog', 'closeDialogWith']
const CLOSERS = ['closeDialogWith', 'closeLeftoverDialog', 'close']
const HOOKS = ['after', 'afterEach']
// What an `afterEach` may do for every case: close the dialog the case's own way, or discard the case's page.
const AFTER_EACH_CLOSERS = ['closeDialogWith', 'close', 'closeClean']

const calleeName = (call) => call.callee.type === 'MemberExpression' ? call.callee.property.name : call.callee.name
const isFunction = (node) => /Function(Expression|Declaration)$/.test(node.type)
const children = (node) => Object.values(node).flat().filter((value) => typeof value?.type === 'string')
const calls = (node, names) => (node.type === 'CallExpression' && names.includes(calleeName(node))) || children(node).some((child) => calls(child, names))

const closesAfterEveryFailure = (describe) => {
  const body = describe.arguments.find(isFunction)?.body
  return (body?.body ?? []).some(({ expression }) => expression?.type === 'CallExpression' &&
    (calleeName(expression) === 'closeDialogsAFailedCaseOpens' || (calleeName(expression) === 'afterEach' && calls(expression, AFTER_EACH_CLOSERS))))
}

// The name a function is bound to, which makes it a helper: its own calls are judged where it is called.
const helperName = (fn, parent) => fn.id?.name ?? (parent?.type === 'VariableDeclarator' ? parent.id.name : undefined)

// Whether `name` is declared inside `fn`, as a page the case opened for itself is.
const declares = (fn, name) => {
  const binds = (node) => (node.type === 'VariableDeclarator' && patternNames(node.id).includes(name)) || children(node).some(binds)
  return binds(fn.body)
}
const patternNames = (node) => node.type === 'Identifier' ? [node.name] : children(node).flatMap(patternNames)

// The names of the file's functions that close their page in a `finally`, as `attack` does: a callback passed to one is covered.
function pageClosers (ast) {
  const found = new Set(['attack'])
  const closes = (node) => (node.type === 'TryStatement' && Boolean(node.finalizer) && calls(node.finalizer, ['close'])) || children(node).some(closes)
  const walk = (node, parent) => {
    if (isFunction(node) && helperName(node, parent) && closes(node.body)) found.add(helperName(node, parent))
    for (const child of children(node)) walk(child, node)
  }
  walk(ast)
  return found
}

function guarded (call, path, disposers) {
  return path.some((node, i) => {
    const next = path[i + 1] ?? call
    if (node.type === 'TryStatement' && node.finalizer) return next === node.finalizer || (next === node.block && calls(node.finalizer, CLOSERS))
    if (node.type !== 'CallExpression') return false
    const name = calleeName(node)
    if (name === 'describe') return closesAfterEveryFailure(node)
    return HOOKS.includes(name) || disposers.has(name) || (name === 'finally' && node.arguments.includes(next))
  })
}

// `await open(); await check().finally(close)` and `await open(); try {} finally { close }`: the statement after the open closes.
function closedByNext (path) {
  const i = path.findLastIndex((node) => node.type === 'BlockStatement')
  const next = i < 0 ? undefined : path[i].body[path[i].body.indexOf(path[i + 1]) + 1]
  if (!next) return false
  if (next.type === 'TryStatement') return Boolean(next.finalizer) && calls(next.finalizer, CLOSERS)
  return calls(next, ['finally']) && calls(next, CLOSERS)
}

// The line numbers of `source`'s unguarded dialog calls, a call of a local helper that makes one included.
function unguardedDialogCalls (source) {
  const ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true })
  const names = new Set(DIALOG_CALLS)
  const lines = new Set()
  const disposers = pageClosers(ast)
  let size
  const walk = (node, path) => {
    if (node.type === 'CallExpression' && names.has(node.callee.name) && !guarded(node, path, disposers) &&
      !(node.callee.name === 'openScriptDialog' && closedByNext(path))) {
      const fnAt = path.findLastIndex(isFunction)
      const fn = path[fnAt]
      const page = node.arguments[0]?.name
      const helper = fn && helperName(fn, path[fnAt - 1])
      if (fn && page && declares(fn, page)) return
      if (helper) names.add(helper)
      else lines.add(node.loc.start.line)
    }
    for (const child of children(node)) walk(child, [...path, node])
  }
  // A helper found late may have been called earlier in the file, so walk until no new one turns up.
  do {
    size = names.size
    walk(ast, [])
  } while (names.size > size)
  return [...lines].sort((a, b) => a - b)
}

const inIt = (body) => `describe('d', () => {\n  it('c', async () => {\n${body}\n  })\n})`
const OPEN = "await openScriptDialog(p, 'X', E)"
const CLOSE = "await closeDialogWith(p, 'Save', E)"

test('a dialog opened and closed with nothing to close it after a failed assert is flagged', () => {
  assert.deepEqual(unguardedDialogCalls(inIt(`${OPEN}\nassert.equal(1, 2)\n${CLOSE}`)), [3, 5])
})

test('a dialog opened and never closed is flagged, and so is one closed but opened some other way', () => {
  assert.deepEqual(unguardedDialogCalls(inIt(OPEN)), [3])
  assert.deepEqual(unguardedDialogCalls(inIt(`await gear(p)\n${CLOSE}`)), [4])
})

test('try/finally, .finally, a close after a failed case, attack() and a page of the case\'s own each pass', () => {
  for (const [name, source] of Object.entries({
    'finally after the open': inIt(`${OPEN}\ntry { check() } finally { ${CLOSE} }`),
    'open inside the try': inIt(`try {\n${OPEN}\n} finally { await closeLeftoverDialog(p) }`),
    '.finally after the open': inIt(`${OPEN}\nawait check().finally(() => closeDialogWith(p, 'Cancel', E))`),
    'closed after a failed case': `describe('d', () => {\n  closeDialogsAFailedCaseOpens(() => p)\n  it('c', async () => { ${OPEN} })\n})`,
    'page discarded after each case': `describe('d', () => {\n  afterEach(() => closeClean({ context }))\n  it('c', async () => { ${OPEN} })\n})`,
    'a helper that closes its page': `const open = async (body) => { try { await body(p) } finally { await context.close() } }\n${inIt(`await open(async (p) => { ${OPEN} })`)}`,
    attack: inIt(`await attack(browser(), async (p) => { ${OPEN} })`),
    'own page': inIt(`const { p } = await openWith()\n${OPEN}`)
  })) assert.deepEqual(unguardedDialogCalls(source), [], name)
})

test('a try whose finally closes nothing does not pass, nor does a close in a sibling describe', () => {
  assert.deepEqual(unguardedDialogCalls(inIt(`try {\n${OPEN}\n} finally { log() }`)), [4])
  assert.deepEqual(unguardedDialogCalls(`describe('a', () => { closeDialogsAFailedCaseOpens(() => p) })\n${inIt(OPEN)}`), [4])
})

test('an afterEach that closes whatever is open does not pass: it would close a dialog the cases share', () => {
  assert.deepEqual(unguardedDialogCalls(`describe('d', () => {\n  afterEach(() => closeLeftoverDialog(p))\n  it('c', async () => { ${OPEN} })\n})`), [3])
})

test('a helper that makes a dialog call is judged where it is called, even above its own definition', () => {
  const helper = `async function choose (p) {\n  ${OPEN}\n  ${CLOSE}\n}`
  assert.deepEqual(unguardedDialogCalls(`${inIt('await choose(p)')}\n${helper}`), [3])
})

test('every live test\'s dialog is closed even when an assert fails', () => {
  const suites = filesUnder('live', /\.live\.mjs$/)
  assert.ok(suites.length > 30, `${suites.length} live suites are read`)
  assert.deepEqual(suites.flatMap((file) => unguardedDialogCalls(read(file)).map((line) => `${file}:${line}`)), [])
})
