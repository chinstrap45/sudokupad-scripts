'use strict'
// Run after editing src/<script name>/ or lib/: npm run build
// Each script in SOURCE_FOLDERS is bundled from its entry file (src/<script name>/<script name>.js) into its root *.user.js, the one file users
// install: an IIFE, not minified, with src/<script name>/header.txt (the `// ==UserScript==` block) as its banner. When the output differs from the
// committed file other than in its version, the build raises the patch @version and `const VERSION` (in header.txt and the entry file) first.
const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const { VERSION_LINE } = require('./userscript-header.js')
const { SOURCE_FOLDERS } = require('./script-registry.js')

const CONST_VERSION = /^(const VERSION = ')(\d+)\.(\d+)\.(\d+)(')$/m
// The bundle's exports, held in a variable of the function around it so nothing reaches the page, and handed to `module.exports` when there is one (test/ requires the root file).
const EXPORTS = '__exports'
const RUN = 'npm run build'

// A shared module is wrapped in the marker comments a script has always held its copied code in (`// <lib:name>` to `// </lib:name>`), which test/ and
// live/ read. They go in as legal comments, the one kind esbuild keeps, and the `!` is dropped from the built text.
const libMarkers = {
  name: 'lib-markers',
  setup (build) {
    build.onLoad({ filter: /[\\/]lib[\\/][a-z0-9-]+\.js$/ }, (args) => {
      const name = path.basename(args.path, '.js')
      return { contents: `//! <lib:${name}>\n${fs.readFileSync(args.path, 'utf8')}\n//! </lib:${name}>\n`, loader: 'js' }
    })
  }
}
const MARKER = /^(\s*)\/\/! (<\/?lib:)/gm

const entryOf = (folder) => path.join(folder, `${path.basename(folder)}.js`)

/** @returns {Promise<string>} the script as the sources in `root` build it, with the versions they hold */
async function render (folder, root = __dirname) {
  const header = fs.readFileSync(path.join(root, folder, 'header.txt'), 'utf8')
  const { outputFiles } = await esbuild.build({
    entryPoints: [path.join(root, entryOf(folder))],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2023',
    write: false,
    absWorkingDir: root,
    outfile: 'out.js',
    globalName: EXPORTS,
    plugins: [libMarkers],
    legalComments: 'inline',
    logLevel: 'silent'
  })
  return `${header}\n(function () {\n'use strict'\n${outputFiles[0].text.replace(MARKER, '$1// $2')}\nif (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, ${EXPORTS})\n})()\n`
}

// The text with both version lines blanked, so two builds that differ only in version compare equal.
// The built file's own line is `var VERSION = "x.y.z";`, esbuild's spelling of the source's `const VERSION = 'x.y.z'`.
const BUILT_VERSION = /^(\s*(?:const|var) VERSION = ['"])\d+\.\d+\.\d+(['"];?)$/m
const withoutVersions = (text) => text.replace(VERSION_LINE, '$1').replace(BUILT_VERSION, '$1$2')
const versionOf = (text) => VERSION_LINE.exec(text).slice(2, 5).join('.')
const isAfter = (a, b) => { const at = a.findIndex((part, i) => part !== b[i]); return at !== -1 && a[at] > b[at] }

/**
 * What is wrong with a committed root file next to what its sources build, or null. The same words the build-gate test fails with.
 * @param {string} built
 * @param {string} committed
 */
function problemWith (built, committed) {
  if (built === committed) return null
  if (withoutVersions(built) === withoutVersions(committed)) return `the version lines differ from the built file's; run ${RUN}`
  if (versionOf(built) === versionOf(committed)) return `the sources build a different file but @version did not change; run ${RUN}`
  return `the committed file is not what its sources build; run ${RUN}`
}

async function build (file, root = __dirname) {
  const folder = SOURCE_FOLDERS[file]
  const target = path.join(root, file)
  const committed = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null
  let built = await render(folder, root)
  if (committed !== null && built !== committed && withoutVersions(built) !== withoutVersions(committed)) {
    const [major, minor, patch] = versionOf(committed).split('.').map(Number)
    const held = versionOf(built).split('.').map(Number)
    // A version the author raised by hand, past the committed one's next patch, stays; any other is raised to that patch.
    const next = [major, minor, patch + 1]
    const raised = isAfter(held, next) ? held.join('.') : next.join('.')
    // The raised version is written to the sources, so a rebuild finds nothing more to raise.
    /** @type {[string, RegExp][]} */
    const versioned = [[path.join(root, folder, 'header.txt'), VERSION_LINE], [path.join(root, entryOf(folder)), CONST_VERSION]]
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
    for (const file of Object.keys(SOURCE_FOLDERS)) {
      const { changed } = await build(file)
      if (changed) console.log(`${file}: rebuilt`)
    }
  })()
}

module.exports = { render, build, problemWith, withoutVersions, RUN }
