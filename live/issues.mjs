// Files an issue on this repo through gh, or comments on the open one with the same title, and builds the trailer every filed issue ends with.
// `run` is the process runner gh goes through.
// Not a check, so `live/**/*.live.mjs` skips it.

import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const REPO = 'chinstrap45/sudokupad-scripts'
const ROOT = fileURLToPath(new URL('..', import.meta.url))

// The end of an issue body a check files: the command and file that filed it, then the Blocked by section that drain and triage read
// (a finding is never blocked by another ticket). One builder, so every filer's issues end alike.
/** @param {string} command @param {string} file */
export const issueTrailer = (command, file) => `Filed by \`${command}\` (\`${file}\`).\n\n## Blocked by\n\n- None — can start immediately.`

// `mergeStderr` also captures stderr into the output (a crash before any verdict prints only there); `timeout` kills a child still running after that many ms.
/** @typedef {{ env?: NodeJS.ProcessEnv, input?: string, mergeStderr?: boolean, timeout?: number }} RunOptions */
/** @type {(command: string, args: string[], options?: RunOptions) => Promise<{ ok: boolean, output: string }>} */
export const run = (command, args, { env = process.env, input, mergeStderr = false, timeout } = {}) => new Promise((resolve, reject) => {
  const child = spawn(command, args, { cwd: ROOT, env, timeout, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', mergeStderr ? 'pipe' : 'inherit'] })
  let output = ''
  child.stdout.on('data', (d) => { output += d; process.stdout.write(d) })
  child.stderr?.on('data', (d) => { output += d; process.stderr.write(d) })
  child.on('error', reject)
  child.on('close', (code) => resolve({ ok: code === 0, output }))
  if (input !== undefined) child.stdin.end(input)
})

// The output of a gh call, which throws when gh fails.
/**
 * @param {string[]} args
 * @param {(command: string, args: string[], options?: RunOptions) => Promise<{ ok: boolean, output?: string }>} [runGh]
 * @param {RunOptions} [options]
 */
export async function gh (args, runGh = run, options) {
  const { ok, output } = await runGh('gh', args, options)
  if (!ok) throw new Error(`gh ${args.slice(0, 2).join(' ')} failed`)
  return output ?? ''
}

// The page of the Actions run `env` is in, or undefined outside one.
/** @param {Record<string, string | undefined>} env */
export const runUrlOf = (env) => env.GITHUB_RUN_ID ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}` : undefined

// `comment`, with `once`: the text to comment on the open issue that has the title, instead of doing nothing.
/**
 * @param {{ title: string, body: string, once?: boolean, comment?: string }} issue
 * @param {(command: string, args: string[], options?: RunOptions) => Promise<{ ok: boolean, output?: string }>} [runGh]
 */
export async function fileIssue ({ title, body, once, comment }, runGh = run) {
  if (once) {
    const list = await gh(['issue', 'list', '--repo', REPO, '--state', 'open', '--limit', '200', '--json', 'number,title', '--jq', '.[] | "\\(.number)\t\\(.title)"'], runGh)
    const open = list.split('\n').map((l) => l.split('\t')).find(([, t]) => t === title)
    if (open) {
      if (!comment) return
      await gh(['issue', 'comment', open[0], '--repo', REPO, '--body-file', '-'], runGh, { input: comment })
      return
    }
  }
  await gh(['issue', 'create', '--repo', REPO, '--label', 'bug,needs-info', '--title', title, '--body-file', '-'], runGh, { input: body })
}
