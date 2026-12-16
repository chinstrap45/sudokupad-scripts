'use strict'
// The changelog check (spec #1761): every change to a published script says in a commit message what users will notice, as
// `Changelog: <script name>: <one sentence>`, or `Changelog: none` when they will notice nothing. Run as `node changelog-check.js <base> [head]`
// in a checkout: it reads the commits of base..head (head is HEAD by default) and exits 1 with one line per problem.
const { execFileSync } = require('node:child_process')
const { publishedScriptFiles, scriptFileByName } = require('./script-registry.js')

const LINE = /^Changelog:[ \t]*(.*?)[ \t]*$/gm

/**
 * The changelog lines of a commit message: `{ none: true }` for `Changelog: none`, `{ name, text }` for a script's line.
 * @param {string} message
 * @returns {Array<{ none?: boolean, name?: string, text?: string, raw: string }>}
 */
function parseChangelogLines (message) {
  return [...message.matchAll(LINE)].map((match) => {
    const raw = match[0]
    if (match[1].toLowerCase() === 'none') return { none: true, raw }
    const split = /^(.+?):\s*(.*)$/.exec(match[1])
    return split === null ? { name: match[1], text: '', raw } : { name: split[1], text: split[2], raw }
  })
}

/**
 * One message per problem in a range.
 * @param {string[]} changedFiles files the range changes
 * @param {string[]} messages the range's commit messages
 * @returns {string[]}
 */
function changelogProblems (changedFiles, messages) {
  const published = new Set(publishedScriptFiles())
  const scripts = changedFiles.filter((file) => published.has(file))
  const lines = messages.flatMap(parseChangelogLines)
  const problems = []
  for (const line of lines) {
    if (line.none) continue
    if (line.name === undefined || scriptFileByName(line.name) === undefined) problems.push(`unknown script name "${line.name}" in "${line.raw}"`)
    else if (line.text === '') problems.push(`no sentence in "${line.raw}"`)
  }
  if (scripts.length > 0 && lines.length === 0) {
    problems.push(`${scripts.join(', ')} changed but no commit message has a "Changelog: <script name>: <sentence>" line (or "Changelog: none")`)
  }
  return problems
}

const git = (args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 })

function main (argv) {
  const [base, head = 'HEAD'] = argv
  if (base === undefined) {
    console.error('usage: node changelog-check.js <base> [head]')
    return 2
  }
  const range = `${base}..${head}`
  const files = git(['diff', '--name-only', `${base}...${head}`]).split('\n').filter(Boolean)
  const messages = git(['log', '--format=%B%x00', range]).split('\0').filter((m) => m.trim() !== '')
  const problems = changelogProblems(files, messages)
  for (const problem of problems) console.error(`changelog: ${problem}`)
  return problems.length === 0 ? 0 : 1
}

if (require.main === module) process.exitCode = main(process.argv.slice(2))

module.exports = { parseChangelogLines, changelogProblems }
