// Reads the repo's own files as text, for the tests that pin a rule by reading the tree.
import { readdirSync, readFileSync } from 'node:fs'

export const ROOT = new URL('../', import.meta.url)
/** @type {(path: string) => string} */
export const read = (path) => readFileSync(new URL(path, ROOT), 'utf8')
// Every file under `dir` whose name matches `extension`, as a path from the root.
/** @type {(dir: string, extension: RegExp) => string[]} */
export const filesUnder = (dir, extension) => /** @type {string[]} */ (readdirSync(new URL(`${dir}/`, ROOT), { recursive: true }))
  .filter((name) => extension.test(name) && !name.includes('node_modules')).map((name) => `${dir}/${name}`)
