// Which tests of a live file a change added or edited, read from the file before and after it. Not a check itself, so `live/**/*.live.mjs` skips it.
// The rule: live/README.md § The repeat run.
import { parse } from 'acorn'

/** @typedef {any} Node */
/** @typedef {{ suite: boolean, title: string, text: string, scope: Scope | null }} Unit a test or a `describe` */
/** @typedef {{ names: string[] | null, text: string, units: Unit[] }} Statement `names`: what it declares, when declaring it runs nothing */
/** @typedef {{ statements: Statement[], units: Unit[], sharesState: boolean }} Scope */
/** @typedef {{ judged: string[], run: string[] | null }} Choice patterns of full test names; `run` null is the whole file */

const ANY = '[\\s\\S]*'
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

// A title as a pattern: what is only known when the file runs matches anything.
/** @param {Node} node @returns {string} */
function titlePattern (node) {
  if (node.type === 'Literal') return escaped(String(node.value))
  if (node.type === 'TemplateLiteral') return node.quasis.map((q) => escaped(q.value.cooked)).join(ANY)
  if (node.type === 'BinaryExpression' && node.operator === '+') return titlePattern(node.left) + titlePattern(node.right)
  return ANY
}

const isFunction = (node) => /Function/.test(node?.type)
/** @param {Node} node @returns {Node[]} */
const childrenOf = (node) => Object.values(node).flat().filter((child) => typeof child?.type === 'string')

/** @param {Node} node */
function unitCall (node) {
  if (node.type !== 'CallExpression' || node.arguments.length === 0) return null
  const names = []
  let callee = node.callee
  for (; callee.type === 'MemberExpression'; callee = callee.object) names.push(callee.property.name)
  names.push(callee.name)
  if (!['it', 'test', 'describe', 'suite'].includes(callee.name) || !names.every((n) => ['it', 'test', 'describe', 'suite', 'skip', 'only', 'todo'].includes(n))) return null
  return { suite: names.includes('describe') || names.includes('suite'), body: node.arguments.find(isFunction)?.body }
}

// The file's outermost scope, and every name its code uses: no property, comment or string.
/** @param {string} source @returns {{ scope: Scope, names: Set<string> }} */
function readFile (source) {
  const tokens = /** @type {{ start: number, end: number, value?: any, type: { label: string } }[]} */ ([])
  const ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module', onToken: /** @type {any} */ (tokens) })
  // The code without its comments and spacing, and without the parts in `holes`.
  const textOf = (node, holes = /** @type {Node[]} */ ([])) => tokens
    .filter((t) => t.start >= node.start && t.end <= node.end && !holes.some((hole) => t.start >= hole.start && t.end <= hole.end))
    .map((t) => source.slice(t.start, t.end)).join(' ')

  /** @param {Node} node @returns {Node[]} */
  const unitNodes = (node) => unitCall(node) ? [node] : childrenOf(node).flatMap(unitNodes)
  // A `let` the tests can share: not one inside a helper or a loop's own counter.
  const sharesState = (node) => {
    if (unitCall(node) || (isFunction(node) && unitNodes(node).length === 0)) return false
    if (node.type === 'VariableDeclaration') return node.kind !== 'const' || childrenOf(node).some(sharesState)
    if (/^For/.test(node.type)) return sharesState(node.body)
    return childrenOf(node).some(sharesState)
  }
  const runsSomething = (node) => !isFunction(node) && (/^(Call|New|Await|TaggedTemplate|Assignment|Update|Yield|Class)/.test(node.type) || childrenOf(node).some(runsSomething))
  const declared = (node) => {
    if (node.type === 'ExportNamedDeclaration' && node.declaration) return declared(node.declaration)
    if (node.type === 'FunctionDeclaration') return [node.id.name]
    if (node.type === 'VariableDeclaration' && node.declarations.every((d) => d.id.type === 'Identifier') && !childrenOf(node).some(runsSomething)) return node.declarations.map((d) => d.id.name)
    return null
  }

  /** @param {Node[]} body @returns {Scope} */
  const scopeOf = (body) => {
    const statements = body.flatMap((node) => {
      // One statement a name, so an import that gains a name changes no other.
      if (node.type === 'ImportDeclaration' && node.specifiers.length > 0) {
        return node.specifiers.map((s) => ({ names: [s.local.name], text: `import ${s.type} ${textOf(s)} from ${node.source.value}`, units: [] }))
      }
      const nodes = unitNodes(node)
      const units = nodes.map((unit) => {
        const { suite, body } = unitCall(unit)
        const inner = suite && body ? scopeOf(body.type === 'BlockStatement' ? body.body : [body]) : null
        // What stands around the body, such as `{ concurrency: false }`, is a statement of its own.
        inner?.statements.push({ names: null, text: textOf(unit, [body]), units: [] })
        return { suite, title: titlePattern(unit.arguments[0]), text: textOf(unit), scope: inner }
      })
      const text = textOf(node, nodes)
      return text === '' && units.length === 0 ? [] : [{ names: declared(node), text, units }]
    })
    return { statements, units: statements.flatMap((s) => s.units), sharesState: body.some(sharesState) }
  }
  const names = tokens.filter((t, i) => t.type.label === 'name' && !['.', '?.'].includes(tokens[i - 1]?.type.label)).map((t) => t.value)
  return { scope: scopeOf(/** @type {Node} */ (ast).body), names: new Set(names) }
}

// True when what a scope holds beside its tests is the same for every test it had: only names no older line uses, and statements
// that hold nothing but new or removed tests, may come and go.
/** @param {Scope} before @param {Scope} after @param {Set<string>} knownNames */
function sameSetup (before, after, knownNames) {
  const missingFrom = (statements, others) => statements.filter((s) => s.text !== '' && !others.some((o) => o.text === s.text))
  const titles = (scope) => new Set(scope.units.map((u) => u.title))
  const holdsOnly = (s, others) => s.units.length > 0 && s.units.every((u) => !others.has(u.title))
  return missingFrom(after.statements, before.statements).every((s) => s.names?.every((name) => !knownNames.has(name)) || holdsOnly(s, titles(before))) &&
    missingFrom(before.statements, after.statements).every((s) => s.names || holdsOnly(s, titles(after)))
}

const WHOLE = Symbol('the whole file')

/**
 * @param {string | null} before the file's text before the change, null when it is new
 * @param {string} after
 * @returns {Choice | null} null when no test changed
 */
export function changedTests (before, after) {
  const everything = { judged: [ANY], run: null }
  if (before === null) return everything
  const { scope: scopeBefore, names: knownNames } = readFile(before)
  const named = (path, unit) => `(?:^| )${[...path, unit.title].join(' ')}${unit.suite ? '(?: |$)' : '$'}`

  /** @param {Scope} old @param {Scope} now @param {string[]} path @returns {{ judged: string[], run: string[] } | typeof WHOLE} */
  const choose = (old, now, path) => {
    if (!sameSetup(old, now, knownNames)) return WHOLE
    const judged = []
    const run = []
    let last = -1
    for (const [i, unit] of now.units.entries()) {
      const twins = old.units.filter((o) => o.suite === unit.suite && o.title === unit.title)
      if (twins.some((o) => o.text === unit.text)) continue
      const inner = unit.scope && twins[0]?.scope ? choose(twins[0].scope, unit.scope, [...path, unit.title]) : null
      if (inner === WHOLE) return WHOLE
      const chosen = inner ?? { judged: [named(path, unit)], run: [named(path, unit)] }
      if (chosen.judged.length === 0) continue
      judged.push(...chosen.judged)
      run.push(...chosen.run)
      last = i
    }
    // A test beside a shared `let` reads what the tests above it left there.
    if (now.sharesState) run.push(...now.units.slice(0, last).map((unit) => named(path, unit)))
    return { judged, run }
  }
  const chosen = choose(scopeBefore, readFile(after).scope, [])
  if (chosen === WHOLE) return everything
  return chosen.judged.length === 0 ? null : chosen
}
