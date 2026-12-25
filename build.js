'use strict'
// Run after editing src/<script name>/ or lib/: npm run build
// Each SOURCE_FOLDERS script is bundled into its root *.user.js, the one file users install.
// When the output differs from the committed file other than in its version, the build first raises the patch @version and `const VERSION`.
const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const { VERSION_LINE } = require('./userscript-header.js')
const { SOURCE_FOLDERS, COMBINED_SCRIPTS, entryIn, versionConstant } = require('./script-registry.js')

// The constant holding the script's version in its entry file, and the line esbuild builds from it: `VERSION`, or the Megapack's own `MEGAPACK_VERSION`, since its bundle holds a VERSION for each part.
const constVersion = (name) => new RegExp(`^(const ${name} = ')(\\d+)\\.(\\d+)\\.(\\d+)(')$`, 'm')
// Held in a variable of the function around the bundle so nothing reaches the page, and handed to `module.exports` when there is one (test/build.test.js compares them with the entry file's).
const EXPORTS = '__exports'
const RUN = 'npm run build'

// test/script-from-src.js builds its bundles the same way.
const BUNDLE = Object.freeze({ bundle: true, format: 'iife', platform: 'browser', target: 'es2023' })

/** @returns {Promise<string>} the script as the sources in `root` build it, with the versions they hold */
async function render (folder, root = __dirname) {
  const header = fs.readFileSync(path.join(root, folder, 'header.txt'), 'utf8')
  const { outputFiles } = await esbuild.build({
    entryPoints: [path.join(root, entryIn(folder))],
    ...BUNDLE,
    write: false,
    absWorkingDir: root,
    outfile: 'out.js',
    globalName: EXPORTS,
    legalComments: 'inline',
    logLevel: 'silent'
  })
  return `${header}\n(function () {\n'use strict'\n${outputFiles[0].text}\nif (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, ${EXPORTS})\n})()\n`
}

// Both version lines blanked, so two builds that differ only in version compare equal. The built line is esbuild's `var VERSION = "x.y.z";`.
// The Megapack's bundle holds a part's `var VERSION` line too, which stays: a part's new version is a change to the Megapack's output.
const builtVersion = (name) => new RegExp(`^(\\s*(?:const|var) ${name} = ['"])\\d+\\.\\d+\\.\\d+(['"];?)$`, 'm')
const withoutVersions = (text, name = 'VERSION') => text.replace(VERSION_LINE, '$1').replace(builtVersion(name), '$1$2')
const versionOf = (text) => VERSION_LINE.exec(text).slice(2, 5).join('.')
const isAfter = (a, b) => { const at = a.findIndex((part, i) => part !== b[i]); return at !== -1 && a[at] > b[at] }

/**
 * What is wrong with a committed root file next to what its sources build, or null. The same words the build-gate test fails with.
 * @param {string} built
 * @param {string} committed
 * @param {string} [name] the constant holding the script's version
 */
function problemWith (built, committed, name = 'VERSION') {
  if (built === committed) return null
  if (withoutVersions(built, name) === withoutVersions(committed, name)) return `the version lines differ from the built file's; run ${RUN}`
  if (versionOf(built) === versionOf(committed)) return `the sources build a different file but @version did not change; run ${RUN}`
  return `the committed file is not what its sources build; run ${RUN}`
}

// The Megapack last: it holds every other script's output, so it is raised once for whatever the builds before it changed.
const buildOrder = () => [...Object.keys(SOURCE_FOLDERS).filter((file) => !COMBINED_SCRIPTS.includes(file)), ...COMBINED_SCRIPTS]

async function build (file, root = __dirname) {
  const folder = SOURCE_FOLDERS[file]
  const name = versionConstant(file)
  const target = path.join(root, file)
  const committed = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null
  let built = await render(folder, root)
  if (committed !== null && built !== committed && withoutVersions(built, name) !== withoutVersions(committed, name)) {
    const [major, minor, patch] = versionOf(committed).split('.').map(Number)
    const held = versionOf(built).split('.').map(Number)
    // A version the author raised by hand, past the committed one's next patch, stays; any other is raised to that patch.
    const next = [major, minor, patch + 1]
    const raised = isAfter(held, next) ? held.join('.') : next.join('.')
    // The raised version is written to the sources, so a rebuild finds nothing more to raise.
    /** @type {[string, RegExp][]} */
    const versioned = [[path.join(root, folder, 'header.txt'), VERSION_LINE], [path.join(root, entryIn(folder)), constVersion(name)]]
    for (const [source, pattern] of versioned) {
      fs.writeFileSync(source, fs.readFileSync(source, 'utf8').replace(pattern, (_, head, _a, _b, _c, tail) => `${head}${raised}${tail}`))
    }
    built = await render(folder, root)
  }
  if (built !== committed) fs.writeFileSync(target, built)
  return { file, changed: built !== committed }
}

if (require.main === module) {
  ;(async () => {
    for (const file of buildOrder()) {
      const { changed } = await build(file)
      if (changed) console.log(`${file}: rebuilt`)
    }
  })()
}

module.exports = { BUNDLE, buildOrder, render, build, problemWith, withoutVersions, RUN }
