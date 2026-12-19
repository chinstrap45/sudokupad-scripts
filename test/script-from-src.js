'use strict'
// A published script as its src/ modules build it, written to a temporary folder under its own file name, for a test that runs a script
// (a fresh start, or in its own realm) rather than importing its exports. `sourceOf` tells which source file a place in it came from.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { SourceMap } = require('node:module')
const esbuild = require('esbuild')
const { entryOf } = require('../script-registry.js')

const maps = new Map()
let dir

/** @param {string} file @returns {string} the bundle's path */
function scriptFromSrc (file) {
  if (dir === undefined) {
    const made = fs.mkdtempSync(path.join(os.tmpdir(), 'script-from-src-'))
    process.on('exit', () => fs.rmSync(made, { recursive: true, force: true }))
    dir = made
  }
  const target = path.join(dir, file)
  if (!maps.has(target)) {
    const { outputFiles } = esbuild.buildSync({ entryPoints: [entryOf(file)], bundle: true, format: 'iife', platform: 'browser', target: 'es2023', banner: { js: "'use strict';" }, sourcemap: 'external', write: false, outfile: target, logLevel: 'silent' })
    const output = (/** @type {string} */ suffix) => outputFiles.find((out) => out.path.endsWith(suffix)).text
    fs.writeFileSync(target, output('.js'))
    maps.set(target, new SourceMap(JSON.parse(output('.map'))))
  }
  return target
}

/** The source file of a place in a bundle `scriptFromSrc` wrote, both numbers counted from 1.
 * @param {string} bundle @param {number} line @param {number} column */
function sourceOf (bundle, line, column) {
  const entry = maps.get(bundle).findEntry(line - 1, column - 1)
  if (!('originalSource' in entry)) throw new Error(`no source for ${bundle}:${line}:${column}`)
  return entry.originalSource
}

module.exports = { scriptFromSrc, sourceOf }
