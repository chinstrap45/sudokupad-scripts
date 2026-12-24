// V8 coverage of the scripts over a fuzz run: which functions no action made run. An entry is what `page.coverage.stopJSCoverage()` returns, `[{ url, source, functions: [{ functionName, ranges: [{ startOffset, endOffset, count }] }] }]`, a function's own range first and the blocks inside it after. Not a check itself.

// Playwright leaves a script with no URL out of its coverage, and an inline script has none; a `sourceURL` tag names it. The tag goes at the end, so every offset still points into the file's own text.
/** @type {(file: string, code: string) => string} */
export const tagSource = (file, code) => `${code}\n//# sourceURL=${file}\n`

const lineAndColumn = (source, offset) => {
  const before = source.slice(0, offset).split('\n')
  return { line: before.length, column: before[before.length - 1].length + 1 }
}

// Merged over every page `add` hears: code that ran on any page ran, and the same function of two pages is one. Only a flag per character of each script is kept, so a run of thousands of pages holds one array per script, not one per page.
/** @param {string[]} files */
export function createCoverage (files) {
  const scripts = new Map()
  return {
    add (entries) {
      for (const entry of entries.filter((e) => files.includes(e.url))) {
        if (!scripts.has(entry.url)) scripts.set(entry.url, { source: entry.source, functions: new Map(), ran: new Uint8Array(entry.source.length) })
        const script = scripts.get(entry.url)
        const page = new Uint8Array(entry.source.length)
        // V8 leaves out a range's count when it equals its parent's, so an offset's answer is the smallest range that holds it: paint from the largest to the smallest. Ranges of two pages are never compared: one page's count for a branch it skipped must not hide that another page ran it.
        const ranges = entry.functions.flatMap((fn) => fn.ranges).sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset)
        for (const r of ranges) page.fill(r.count > 0 ? 1 : 0, r.startOffset, r.endOffset)
        script.ran.forEach((flag, i) => { if (page[i] && !flag) script.ran[i] = 1 })
        for (const fn of entry.functions) {
          const [own] = fn.ranges
          // The script's own top level starts at 0 and is no function of the script.
          if (own.startOffset === 0) continue
          const key = `${own.startOffset}:${own.endOffset}:${fn.functionName}`
          const seen = script.functions.get(key)
          if (seen) seen.count = Math.max(seen.count, own.count)
          else script.functions.set(key, { name: fn.functionName || '(anonymous)', offset: own.startOffset, count: own.count })
        }
      }
    },
    // `{ [file]: { total, never: [{ name, line, column }] } }`. A function inside a never-run one is not listed, since V8 never compiles it.
    neverRun () {
      return Object.fromEntries([...scripts].map(([url, { source, functions }]) => [url, {
        total: functions.size,
        never: [...functions.values()].filter((f) => f.count === 0).sort((a, b) => a.offset - b.offset).map((f) => ({ name: f.name, ...lineAndColumn(source, f.offset) }))
      }]))
    },
    // Null when no page of `file` was heard, which says nothing about the code.
    ranAt (file, offset) {
      const script = scripts.get(file)
      return script ? script.ran[offset] === 1 : null
    }
  }
}

/** @param {Record<string, { total: number, never: { name: string, line: number, column: number }[] }>} never */
export function neverRunReport (never) {
  return Object.entries(never).flatMap(([file, { total, never: list }]) => [
    `${file}: ${list.length} of ${total} functions never ran`,
    ...list.map((f) => `  ${f.name} (line ${f.line}, column ${f.column})`)
  ])
}

// The inverse of `neverRunReport`, so the format lives in this one module. Lines that are not part of a report are skipped.
/** @param {string} output */
export function parseNeverRun (output) {
  /** @type {Record<string, { total: number, never: { name: string, line: number, column: number }[] }>} */
  const scripts = {}
  let file
  for (const line of output.split('\n')) {
    const head = /^(\S+\.user\.js): \d+ of (\d+) functions never ran$/.exec(line)
    if (head) { file = head[1]; scripts[file] = { total: Number(head[2]), never: [] }; continue }
    const fn = /^ {2}(.*) \(line (\d+), column (\d+)\)$/.exec(line)
    if (fn && file) scripts[file].never.push({ name: fn[1], line: Number(fn[2]), column: Number(fn[3]) })
  }
  return scripts
}
