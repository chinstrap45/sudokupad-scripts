'use strict'
// The fields of a userscript's `// ==UserScript==` header, read from the source text: the one reader and parser of `@version`.

function headerField (source, field) {
  const header = new RegExp(`^// @${field}\\s+(.+?)\\s*$`, 'm').exec(source)
  if (header === null) throw new Error(`the script has no @${field} header`)
  return header[1]
}

// Every value of a field a header may hold more than once, as `@match`.
const headerFields = (source, field) => [...source.matchAll(new RegExp(`^// @${field}\\s+(.+?)\\s*$`, 'gm'))].map((m) => m[1])

// Read from the source text, not from the script's own VERSION, which a settings entry or options dialog shows.
const headerVersion = (source) => headerField(source, 'version')

const VERSION_LINE = /^(\/\/ @version\s+)(\d+)\.(\d+)\.(\d+)(\s*)$/m

// A version's three numbers. Throws on any other shape, so an unreadable version fails a check instead of passing it.
function parseVersion (version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`@version "${version}" is not X.Y.Z`)
  return version.split('.').map(Number)
}

function compareVersions (a, b) {
  const [pa, pb] = [parseVersion(a), parseVersion(b)]
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i]
  return 0
}

/**
 * The text with its `// @version` line and its `<name> = '<X.Y.Z>'` constant (each when it has one) set to what `next(major, minor, patch)` returns:
 * the one writer of a version, for the release and for a dev copy's number. Throws when more than one line holds the constant.
 * @param {string} text
 * @param {string} name the constant's name
 * @param {(major: number, minor: number, patch: number) => string} next
 */
function reversion (text, name, next) {
  const constant = () => new RegExp(`^([ \\t]*(?:const|var) ${name} = (['"]))(\\d+\\.\\d+\\.\\d+)(\\2;?[ \\t]*)$`, 'gm')
  const held = [...text.matchAll(constant())].length
  if (held > 1) throw new Error(`${held} ${name} lines, not 1`)
  return text
    .replace(VERSION_LINE, (_, head, major, minor, patch, tail) => `${head}${next(Number(major), Number(minor), Number(patch))}${tail}`)
    .replace(constant(), (_, head, _quote, version, tail) => `${head}${next(...(/** @type {[number, number, number]} */ (version.split('.').map(Number))))}${tail}`)
}

module.exports = { headerField, headerFields, headerVersion, VERSION_LINE, compareVersions, reversion }
