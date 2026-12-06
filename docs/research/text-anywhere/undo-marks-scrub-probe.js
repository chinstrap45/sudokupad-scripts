// PROTOTYPE, throwaway. Probe for docs/research/text-anywhere/undo-marks-in-shared-replays.md: can Text Anywhere's undo marks be
// scrubbed from a shared replay, and does SudokuPad play the scrubbed replay to the same board and the same Undo chain?
// A function body for the harness: `npm run look -- --eval docs/research/text-anywhere/undo-marks-scrub-probe.js` from the repo
// root. The page is the recorded puzzle; nothing is sent off the machine.
const MARK = 'ß'
const app = Framework.app
const puzzle = app.puzzle
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const typeOf = (entry) => String(entry).split(/[:/]/)[0]
const timeOf = (entry) => Number((String(entry).match(/\/([0-9]+)$/) || [])[1] || 0)
const withTime = (entry, t) => String(entry).replace(/\/[0-9]+$/, '') + '/' + t
const isMark = (entry) => String(entry).startsWith(`pe:${MARK}`)
const isSelection = (t) => /^(sl|ds|hl|up)$/.test(t)

// The board, marks left out: every cell's props, with the mark's pen value dropped.
const board = () => puzzle.cells.map((cell) => ['normal', 'centre', 'corner', 'colour', 'pen'].map((prop) => {
  let v = cell.propGet(prop)
  if (prop === 'pen' && Array.isArray(v)) v = v.filter((x) => !String(x).startsWith(MARK))
  return JSON.stringify(v ?? null)
}).join('|')).join(';')
const selection = () => puzzle.cellsToString(puzzle.selectedCells)

// One undo mark, as Text Anywhere will send it: the stroke group, then the player's selection put back inside the group.
const mark = () => {
  const kept = [...puzzle.selectedCells]
  app.act({ type: 'groupstart' })
  app.act({ type: 'deselect' })
  app.act({ type: 'select', arg: [app.grid.getCell(0, 0)] })
  app.act({ type: 'pen', arg: `${MARK}1` })
  app.act({ type: 'deselect' })
  if (kept.length > 0) app.act({ type: 'select', arg: kept })
  app.act({ type: 'groupend' })
}
const free = puzzle.cells.filter((c) => !c.hasProp('given') && !(c.row === 0 && c.col === 0))
const digit = (cell, v) => { app.act({ type: 'deselect' }); app.act({ type: 'select', arg: [cell] }); app.act({ type: 'value', arg: String(v) }) }

// Scrub 1, "hollow": each mark group keeps only its gs and ge, so every Undo and Redo pops the same units; the dropped entries'
// time goes onto the group's ge.
const hollow = (actions) => {
  const out = []
  for (let i = 0; i < actions.length; i++) {
    if (typeOf(actions[i]) !== 'gs') { out.push(actions[i]); continue }
    const end = actions.findIndex((a, j) => j > i && typeOf(a) === 'ge')
    if (end === -1 || !actions.slice(i, end).some(isMark)) { out.push(actions[i]); continue }
    const inner = actions.slice(i + 1, end).reduce((t, a) => t + timeOf(a), 0)
    out.push(actions[i], withTime(actions[end], timeOf(actions[end]) + inner))
    i = end
  }
  return out
}

// Scrub 2, "remove": drop each mark group and every ud or rd that popped one, from a model of the Undo and Redo stacks that
// follows what this probe read of SudokuPad's undo (whole groups; trailing selections ride along; a lone top ds undoes alone;
// selections made while Redo is full are counted and undone first). Dropped time goes onto the next kept entry.
const remove = (actions) => {
  const drop = new Set()
  const U = []; const R = []; let inGroup = false; let undoSel = 0; let openGroup = null
  const popUnit = (logRedo) => {
    const popped = []; let isFirst = true; let t
    do {
      const item = U.pop(); t = typeOf(item.a); popped.push(item)
      if (t === 'ge') inGroup = true
      if (t === 'gs') inGroup = false
      if (undoSel === 0) { if (logRedo) R.push(item) } else if (undoSel-- === 1) break
      if (isFirst && t === 'ds') break
      isFirst = false
    } while (U.length > 0 && (inGroup || isSelection(t)))
    return popped
  }
  actions.forEach((a, idx) => {
    const t = typeOf(a)
    if (t === 'ud') {
      if (U.length === 0) return
      if (popUnit(true).some((item) => item.mark)) drop.add(idx)
      return
    }
    if (t === 'rd') {
      if (R.length === 0) return
      if (undoSel > 0) popUnit(true)
      let hit = false; let rt
      do { const item = R.pop(); U.push(item); rt = typeOf(item.a); hit = hit || item.mark; if (rt === 'gs') inGroup = true; if (rt === 'ge') inGroup = false } while (R.length > 0 && (inGroup || isSelection(rt)))
      if (hit) drop.add(idx)
      return
    }
    if (t === 'gs') { inGroup = true; openGroup = { start: idx, mark: false } }
    if (t === 'ge') inGroup = false
    const item = { a, idx, mark: false }
    if (openGroup) item.group = openGroup
    if (isMark(a) && openGroup) openGroup.mark = true
    if (R.length > 0 && isSelection(t)) undoSel++
    else { R.length = 0; undoSel = 0 }
    U.push(item)
    if (t === 'ge') {
      const g = openGroup; openGroup = null
      if (g && g.mark) { for (let j = g.start; j <= idx; j++) drop.add(j); U.filter((it) => it.group === g).forEach((it) => { it.mark = true }) }
    }
  })
  const out = []; let carry = 0
  actions.forEach((a, idx) => {
    if (drop.has(idx)) { carry += timeOf(a); return }
    out.push(carry ? withTime(a, timeOf(a) + carry) : a); carry = 0
  })
  return { out, dropped: drop.size, lostTime: carry }
}

// Load a replay into this page, then walk Undo to the empty stack, keeping each distinct board on the way.
const play = async (actions) => {
  const encoded = Replay.encode({ puzzleId: puzzle.puzzleId, rows: app.grid.rows ?? 9, cols: app.grid.cols ?? 9, actions })
  await app.loadReplay(encoded, { speed: -1 })
  const end = { board: board(), selection: selection(), stack: puzzle.replayStack.length, marksOnBoard: JSON.stringify(app.grid.getCell(0, 0).propGet('pen') ?? null) }
  const chain = [board()]
  for (let i = 0; i < 400 && puzzle.undoStack.length > 0; i++) {
    app.act({ type: 'undo' })
    if (chain[chain.length - 1] !== board()) chain.push(board())
  }
  return { ...end, chain }
}

const lengthOf = (actions) => Puzzle.replayLength({ actions })

// One run: a scripted or seeded sequence of player moves and marks, then the original and both scrubs played back.
const run = async (seed, steps) => {
  let s = seed
  const rand = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n }
  puzzle.restartPuzzle()
  for (const step of steps ?? Array.from({ length: 30 }, () => ['digit', 'digit', 'mark', 'mark', 'undo', 'undo', 'redo', 'select', 'deselect'][rand(9)])) {
    if (step === 'digit') digit(free[rand(free.length)], 1 + rand(9))
    else if (step === 'mark') mark()
    else if (step === 'undo') app.act({ type: 'undo' })
    else if (step === 'redo') app.act({ type: 'redo' })
    else if (step === 'select') app.act({ type: 'select', arg: [free[rand(free.length)]] })
    else if (step === 'deselect') app.act({ type: 'deselect' })
    await sleep(rand(3) * 60)
  }
  const original = Replay.decode(app.getReplay()).actions
  const h = hollow(original); const r = remove(original)
  const o = await play(original); const ph = await play(h); const pr = await play(r.out)
  const same = (x) => ({ board: x.board === o.board, selection: x.selection === o.selection, chain: JSON.stringify(x.chain) === JSON.stringify(o.chain), marksOnBoard: x.marksOnBoard })
  return {
    seed,
    entries: original.length,
    marks: original.filter(isMark).length,
    undos: original.filter((a) => typeOf(a) === 'ud').length,
    time: { original: lengthOf(original), hollow: lengthOf(h), remove: lengthOf(r.out), removeLostAtEnd: r.lostTime },
    hollow: { entries: h.length, marksLeft: h.filter(isMark).length, ...same(ph) },
    remove: { entries: r.out.length, dropped: r.dropped, marksLeft: r.out.filter(isMark).length, ...same(pr) }
  }
}

const results = []
results.push(await run(1, ['digit', 'mark', 'digit', 'mark', 'undo', 'undo', 'redo', 'redo', 'digit', 'mark', 'undo', 'digit']))
results.push(await run(2, ['digit', 'undo', 'mark', 'select', 'redo', 'mark', 'undo', 'select', 'redo', 'digit']))
for (let seed = 10; seed < 40; seed++) results.push(await run(seed))

// Tolerance: what the player does with entries it cannot use, a lost ge, and a cut data string.
puzzle.restartPuzzle()
digit(free[0], 5); mark(); digit(free[1], 6)
const base = Replay.decode(app.getReplay()).actions
const noGe = base.filter((a, i) => !(typeOf(a) === 'ge' && i === base.findIndex((b) => typeOf(b) === 'ge')))
const lostGe = await play(noGe)
const errors = []
const origError = console.error
console.error = (...args) => { errors.push(args.map(String).join(' ').slice(0, 120)); origError(...args) }
let cut
try {
  const json = JSON.parse(app.getReplay())
  json.data = json.data.slice(0, Math.floor(json.data.length / 2))
  const decoded = Replay.decode(JSON.stringify(json))
  cut = { decoded: decoded.actions.length, of: base.length }
} catch (err) { cut = { threw: String(err).slice(0, 120) } }
let bogus
try {
  const withBogus = [...base.slice(0, 3), 'pe:/2', ...base.slice(3)]
  const pb = await play(withBogus)
  bogus = { stack: pb.stack, of: withBogus.length }
} catch (err) { bogus = { threw: String(err).slice(0, 120) } }
console.error = origError

return {
  summary: {
    runs: results.length,
    hollowAllSame: results.every((x) => x.hollow.board && x.hollow.selection && x.hollow.chain && x.hollow.marksLeft === 0),
    removeAllSame: results.every((x) => x.remove.board && x.remove.chain && x.remove.marksLeft === 0),
    removeSelectionDiffers: results.filter((x) => !x.remove.selection).length,
    hollowTimeSame: results.every((x) => x.time.hollow === x.time.original),
    removeTimeSame: results.every((x) => x.time.remove + x.time.removeLostAtEnd * 50 === x.time.original)
  },
  failures: results.filter((x) => !(x.hollow.board && x.hollow.chain && x.remove.board && x.remove.chain)),
  sample: results.slice(0, 3),
  tolerance: { lostGe: { chainLength: lostGe.chain.length, ofIntact: (await play(base)).chain.length }, cut, bogus, errors: errors.slice(0, 5) }
}
