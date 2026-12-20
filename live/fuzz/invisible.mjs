// Which mutants no player could see (#1752): the change cannot alter what a player sees or what SudokuPad keeps (board, undo stack, saved settings). The score leaves them
// out (`mutants-stats.mjs`). Wrongly marking one hides a real miss, so every rule errs toward visible: a shape it does not know, or a value it cannot read, is visible.
// Only a statement deletion is marked by rule; `REVIEWED` holds the rest. Not a check itself.

// Mutants read by a person and found invisible, each `{ file, family, original, at, why }`: `original` is the mutated text and `at` a part of its line, which together name
// one mutant of that family in that script (`invisible.test.mjs` checks it). Keep it short: a shape that recurs is a rule.
const GAMUT = 'differs only for a color channel that comes out exactly GAMUT_EDGE outside the range'
/** @type {{ file: string, family: string, original: string, at: string, why: string }[]} */
export const REVIEWED = [
  { file: 'pen-tool-extras.user.js', family: 'relational', original: '>=', at: 'x >= -GAMUT_EDGE', why: GAMUT },
  { file: 'pen-tool-extras.user.js', family: 'relational', original: '<=', at: 'x <= 1 + GAMUT_EDGE', why: GAMUT },
  { file: 'text-anywhere.user.js', family: 'relational', original: '>=', at: 'x >= -GAMUT_EDGE', why: GAMUT },
  { file: 'text-anywhere.user.js', family: 'relational', original: '<=', at: 'x <= 1 + GAMUT_EDGE', why: GAMUT }
]

const FUNCTIONS = /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/
const BLOCKS = /^(BlockStatement|ForStatement|ForInStatement|ForOfStatement|SwitchStatement|CatchClause)$/
const LINK_RELATIONS = ['noopener', 'noreferrer', 'nofollow']
// Calls that only read, so deleting a statement that makes one drops nothing else.
const READS = ['String', 'querySelector', 'querySelectorAll', 'getElementById', 'closest']

const childrenOf = (node) => Object.values(node).flat().filter((c) => c && typeof c.type === 'string')

export function walk (node, visit) {
  visit(node)
  for (const child of childrenOf(node)) walk(child, visit)
}

const propertyName = (node) => node.type === 'MemberExpression' && !node.computed ? node.property.name : undefined
const isAriaProperty = (name) => /^aria[A-Z]/.test(name ?? '')
const attributeSelector = (name) => new RegExp(`\\[\\s*${name}\\b`)
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// What a part of a string the code cannot tell is left as.
const GAP = '\0'

// The text of `node`, each part the code cannot tell left as a gap. `lookup` gives the initial value of an identifier that never changes.
function textOf (node, /** @type {(id: any) => any} */ lookup = () => null, seen = new Set()) {
  if (node.type === 'Literal') return typeof node.value === 'string' ? node.value : GAP
  if (node.type === 'TemplateLiteral') return node.quasis.map((q, i) => q.value.cooked + (i < node.expressions.length ? textOf(node.expressions[i], lookup, seen) : '')).join('')
  if (node.type === 'BinaryExpression' && node.operator === '+') return textOf(node.left, lookup, seen) + textOf(node.right, lookup, seen)
  const init = node.type === 'Identifier' && !seen.has(node.name) && lookup(node)
  return init ? textOf(init, lookup, new Set([...seen, node.name])) : GAP
}

// Every string `ast` holds, a template or a `+` as one, with the node it is.
function stringsIn (ast, lookup) {
  const strings = []
  walk(ast, (node) => {
    const holds = node.type === 'Literal' ? typeof node.value === 'string' : node.type === 'TemplateLiteral' || (node.type === 'BinaryExpression' && node.operator === '+')
    if (holds) strings.push({ node, text: textOf(node, lookup) })
  })
  return strings
}

// Whether a selector in `text` builds, around a part the code cannot tell, a name that may be `name`: `.te-${kind}` may be `.te-tray`. `sigil` is what starts such a name.
// A gap that is the whole name is not counted: the name then has to reach it from somewhere, which the other checks see.
const mayBuild = (text, sigil, name) => [...text.matchAll(new RegExp(`${sigil}([\\w-]*\0[\\w\0-]*)`, 'g'))]
  .some(([, built]) => built.replaceAll(GAP, '') !== '' && new RegExp(`^${built.split(GAP).map(escaped).join('.*')}$`).test(name))

// The strings of another script, whose selectors may read what this one sets, since the scripts run on one page (Dark Page styles the trays of others).
/** @param {any} ast @returns {string[]} */
export const stringsOf = (ast) => stringsIn(ast).map(({ text }) => text)

function namesOf (pattern) {
  if (!pattern) return []
  if (pattern.type === 'Identifier') return [pattern]
  if (pattern.type === 'Property') return namesOf(pattern.value)
  if (pattern.type === 'AssignmentPattern') return namesOf(pattern.left)
  if (pattern.type === 'RestElement') return namesOf(pattern.argument)
  if (pattern.type === 'ObjectPattern') return pattern.properties.flatMap(namesOf)
  return pattern.type === 'ArrayPattern' ? pattern.elements.flatMap(namesOf) : []
}

// The bindings of the script: for each identifier that reads or writes one, `bindingOf` gives `{ init, assigned, refs }`.
function bindingsOf (ast) {
  const bindingOf = new Map()
  const declarations = new Set()
  const uses = []
  const visit = (node, scope, functionScope, parent) => {
    const declare = (id, into, init) => {
      declarations.add(id)
      const binding = into.names.get(id.name) ?? { init, assigned: false, refs: [] }
      // Declared twice: no one value to read.
      if (into.names.has(id.name)) binding.assigned = true
      into.names.set(id.name, binding)
      bindingOf.set(id, binding)
    }
    if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') declare(node.id, scope, null)
    if (FUNCTIONS.test(node.type) || BLOCKS.test(node.type)) scope = { parent: scope, names: new Map() }
    if (FUNCTIONS.test(node.type)) {
      functionScope = scope
      for (const id of node.params.flatMap(namesOf)) declare(id, scope, null)
      if (node.type === 'FunctionExpression' && node.id) declare(node.id, scope, null)
    }
    if (node.type === 'CatchClause') for (const id of namesOf(node.param)) declare(id, scope, null)
    if (node.type === 'VariableDeclaration') {
      for (const d of node.declarations) for (const id of namesOf(d.id)) declare(id, node.kind === 'var' ? functionScope : scope, d.id === id ? d.init : null)
    }
    if (node.type === 'AssignmentExpression') for (const id of namesOf(node.left)) uses.push({ id, scope, assigns: true })
    if (node.type === 'UpdateExpression' && node.argument.type === 'Identifier') uses.push({ id: node.argument, scope, assigns: true })
    const names = (parent?.type === 'MemberExpression' && parent.property === node && !parent.computed) || (parent?.type === 'Property' && parent.key === node && !parent.computed && !parent.shorthand)
    if (node.type === 'Identifier' && !names) uses.push({ id: node, scope, assigns: false })
    for (const child of childrenOf(node)) visit(child, scope, functionScope, node)
  }
  const root = { parent: null, names: new Map() }
  visit(ast, root, root, null)
  // Read once every declaration is in, since a function may use a name declared after it.
  for (const { id, scope, assigns } of uses) {
    if (declarations.has(id)) continue
    let at = scope
    while (at && !at.names.has(id.name)) at = at.parent
    if (!at) continue
    const binding = at.names.get(id.name)
    bindingOf.set(id, binding)
    if (assigns) binding.assigned = true
    else binding.refs.push(id)
  }
  return bindingOf
}

/** @param {any} ast @param {string[]} [elsewhere] the strings of the scripts that run beside it (`stringsOf`) @returns {(expression: any) => 'export' | 'rel' | 'aria' | 'name' | undefined} */
export function invisibility (ast, elsewhere = []) {
  const bindingOf = bindingsOf(ast)

  const isElement = (node) => {
    const binding = node.type === 'Identifier' && bindingOf.get(node)
    return Boolean(binding && !binding.assigned && binding.init?.type === 'CallExpression' && /^createElement(NS)?$/.test(propertyName(binding.init.callee) ?? ''))
  }

  const lookup = (node) => {
    const binding = bindingOf.get(node)
    return binding && !binding.assigned ? binding.init : null
  }
  // The string `node` holds, or null when the code cannot tell.
  const valueOf = (node) => {
    const text = textOf(node, lookup)
    return text.includes(GAP) ? null : text
  }

  const isPure = (node) => {
    if (node.type === 'AssignmentExpression' || node.type === 'UpdateExpression' || node.type === 'AwaitExpression' || node.type === 'NewExpression' || node.type === 'TaggedTemplateExpression') return false
    if (node.type === 'UnaryExpression' && node.operator === 'delete') return false
    if (node.type === 'CallExpression' && !READS.includes(node.callee.type === 'Identifier' ? node.callee.name : propertyName(node.callee))) return false
    return childrenOf(node).every(isPure)
  }

  // The build's test exports (esbuild's `__export` and `__copyProps`, and the line that hands them to `module.exports`): they reach no player, since a browser has no `module`.
  const exportCalls = new Set()
  // Every `element.id = value` and `element.className = value`, and every export's getter: these write a name or hand it to a test, and read none.
  const writes = []
  // Attribute names that are only written, and the `.ariaX` members that are.
  const written = new Set()
  walk(ast, (node) => {
    // `['aria-label', value]`, a pair an attribute is set from. Two names in a row are a list to read by.
    if (node.type === 'ArrayExpression' && node.elements.length === 2 && !String(node.elements[1]?.value).startsWith('aria-') && node.elements[0]) written.add(node.elements[0])
    if (node.type === 'AssignmentExpression' && node.operator === '=' && node.left.type === 'MemberExpression') {
      written.add(node.left)
      if (['id', 'className'].includes(propertyName(node.left)) && isElement(node.left.object)) writes.push(node.right)
    }
    if (node.type === 'VariableDeclarator' && ['__export', '__copyProps'].includes(node.id.name)) {
      walk(node.init, (n) => { if (n.type === 'CallExpression' && n.callee.name === '__defProp') exportCalls.add(n) })
    }
    if (node.type === 'CallExpression' && node.callee.name === '__export') for (const p of node.arguments[1]?.properties ?? []) writes.push(p.value.body)
    if (node.type === 'CallExpression' && node.callee.object?.name === 'Object' && propertyName(node.callee) === 'assign' &&
      node.arguments[0]?.object?.name === 'module' && propertyName(node.arguments[0]) === 'exports') exportCalls.add(node)
    if (node.type === 'CallExpression' && ['setAttribute', 'removeAttribute'].includes(propertyName(node.callee)) && node.arguments[0]) written.add(node.arguments[0])
  })

  // Every `.ariaX` the script reads, and whether it reads an element's attributes whole.
  const ariaReads = new Set()
  let readsAll = false
  walk(ast, (node) => {
    if (node.type !== 'MemberExpression' || written.has(node)) return
    if (isAriaProperty(propertyName(node))) ariaReads.add(propertyName(node))
    // The page's whole text is read once for SudokuPad's version, and no element of a script's is read by it.
    if (['attributes', 'outerHTML'].includes(propertyName(node)) && propertyName(node.object) !== 'documentElement') readsAll = true
  })

  const strings = stringsIn(ast, lookup)
  const readsAttribute = (name) => elsewhere.some((text) => attributeSelector(name).test(text)) ||
    strings.some(({ node, text }) => !written.has(node) && (text === name || attributeSelector(name).test(text) || mayBuild(text, '\\[\\s*', name)))
  // `ariaLabel` is the property of `aria-label`, `ariaValueNow` of `aria-valuenow`.
  const propertyOf = (attribute) => [...ariaReads].some((p) => p.toLowerCase() === attribute.replace('-', ''))
  const ariaUnread = (attribute) => !readsAll && !readsAttribute(attribute) && !propertyOf(attribute)

  // Whether nothing else in the script can find the element by the id or class `value` gives it.
  const nameUnread = (value, attribute) => {
    const name = valueOf(value)
    if (!name?.trim()) return false
    const binding = value.type === 'Identifier' ? bindingOf.get(value) : null
    if (binding && !binding.refs.every((ref) => writes.includes(ref))) return false
    const own = new Set()
    for (const node of [...writes, ...(binding ? [binding.init] : [])]) walk(node, (n) => own.add(n))
    // A selector on part of the attribute (`[class^=...]`) may match any name.
    if (strings.some(({ text }) => attributeSelector(attribute).test(text))) return false
    const sigil = attribute === 'id' ? '#' : '\\.'
    return name.trim().split(/\s+/).every((token) => !strings.some(({ node, text }) => !own.has(node) && (text.includes(token) || mayBuild(text, sigil, token))) &&
      !elsewhere.some((text) => new RegExp(`${sigil}${escaped(token)}(?![\\w-])`).test(text) || mayBuild(text, sigil, token)))
  }

  return (expression) => {
    if (exportCalls.has(expression)) return 'export'
    if (expression.type === 'CallExpression') {
      const [first, second] = expression.arguments
      if (propertyName(expression.callee) !== 'setAttribute' || first?.type !== 'Literal' || !String(first.value).startsWith('aria-')) return
      return isPure(expression.callee.object) && second && isPure(second) && ariaUnread(first.value) ? 'aria' : undefined
    }
    if (expression.type !== 'AssignmentExpression' || expression.operator !== '=' || expression.left.type !== 'MemberExpression' || !isElement(expression.left.object)) return
    const property = propertyName(expression.left) ?? ''
    const value = expression.right
    if (property === 'rel') return value.type === 'Literal' && String(value.value).split(' ').every((r) => LINK_RELATIONS.includes(r)) ? 'rel' : undefined
    if (isAriaProperty(property)) return isPure(value) && ariaUnread(`aria-${property.slice(4).toLowerCase()}`) ? 'aria' : undefined
    if (property === 'id' || property === 'className') return nameUnread(value, property === 'id' ? 'id' : 'class') ? 'name' : undefined
  }
}
