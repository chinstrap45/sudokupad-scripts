'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createKeeper, deleteLine, flipGroup, groupsFor, groupToPick, lineCells, lineOfGroup, lineProblems, pendingWrites, setLink, syncGroups, partsOf } = require('../src/sudokumaker-linked-cosmetics/sudokumaker-linked-cosmetics.js')
const { headerField } = require('../userscript-header.js')

// A 4 x 4 board whose cell ids are its row times 10 and its column, so a test reads a cell off its id.
const cellAt = ({ x, y }) => x >= 0 && x < 4 && y >= 0 && y < 4 ? y * 10 + x : undefined
const pts = (...xy) => xy.map(([x, y]) => ({ x, y }))

describe('lineCells', () => {
  it('lists the cells of a line in the order it was drawn, in either direction', () => {
    assert.deepEqual(lineCells(pts([0.5, 0.5], [1.5, 0.5], [1.5, 1.5]), cellAt), [0, 1, 11])
    assert.deepEqual(lineCells(pts([1.5, 1.5], [1.5, 0.5], [0.5, 0.5]), cellAt), [11, 1, 0])
  })

  it('takes the cells a straight run between two centers passes', () => {
    assert.deepEqual(lineCells(pts([0.5, 0.5], [3.5, 0.5]), cellAt), [0, 1, 2, 3])
    assert.deepEqual(lineCells(pts([0.5, 3.5], [0.5, 0.5]), cellAt), [30, 20, 10, 0])
  })

  it('takes the cells a diagonal run passes, from a corner cell to the opposite one', () => {
    assert.deepEqual(lineCells(pts([0.5, 0.5], [3.5, 3.5]), cellAt), [0, 11, 22, 33])
    assert.deepEqual(lineCells(pts([3.5, 0.5], [0.5, 3.5]), cellAt), [3, 12, 21, 30])
  })

  it('takes only the two ends of a jump that is neither straight nor diagonal', () => {
    assert.deepEqual(lineCells(pts([0.5, 0.5], [1.5, 2.5]), cellAt), [0, 21])
  })

  it('drops a point off a cell\'s center, and joins the centers either side of it', () => {
    assert.deepEqual(lineCells(pts([0.5, 0.5], [1, 1], [1.5, 0.5]), cellAt), [0, 1])
    assert.deepEqual(lineCells(pts([1, 1], [2, 2]), cellAt), [])
    assert.deepEqual(lineCells(pts([0.5, 0.5], [1.5, 0.75], [2.5, 0.5]), cellAt), [0, 1, 2])
  })

  it('lists the first cell of a closed loop once', () => {
    assert.deepEqual(lineCells(pts([0.5, 0.5], [1.5, 0.5], [1.5, 1.5], [0.5, 1.5], [0.5, 0.5]), cellAt), [0, 1, 11, 10])
  })

  it('leaves out a cell outside the grid', () => {
    assert.deepEqual(lineCells(pts([2.5, 0.5], [3.5, 0.5], [4.5, 0.5], [5.5, 0.5]), cellAt), [2, 3])
    assert.deepEqual(lineCells(pts([-0.5, 0.5], [0.5, 0.5]), cellAt), [0])
  })

  it('lists a cell once where a point repeats', () => {
    assert.deepEqual(lineCells(pts([0.5, 0.5], [0.5, 0.5], [1.5, 0.5]), cellAt), [0, 1])
  })
})

describe('lineProblems', () => {
  it('counts the lines that give no cells and the lines with a center outside the grid', () => {
    const lines = [pts([0.5, 0.5], [1.5, 0.5]), pts([0, 0], [1, 1]), pts([1.5, 1.5], [5.5, 1.5]), pts([5.5, 0.5])]
    assert.deepEqual(lineProblems(lines, cellAt), { empty: 2, outside: 2 })
  })

  it('finds nothing wrong with lines inside the grid, and with no lines', () => {
    assert.deepEqual(lineProblems([pts([0.5, 0.5], [3.5, 3.5])], cellAt), { empty: 0, outside: 0 })
    assert.deepEqual(lineProblems([], cellAt), { empty: 0, outside: 0 })
  })
})

describe('groupsFor', () => {
  const row = (...cols) => pts(...cols.map((c) => [c + 0.5, 0.5]))

  it('makes one group of plain { value, cells } for each line that passes a cell, and none for another', () => {
    assert.deepEqual(groupsFor([row(0, 1), pts([1, 1], [2, 2]), row(2, 3)], [], cellAt), [{ value: '', cells: [0, 1] }, { value: '', cells: [2, 3] }])
  })

  it('gives a line the value and the direction of the old group it shares most cells with', () => {
    const old = [{ value: '7', cells: [3, 2, 1] }]
    assert.deepEqual(groupsFor([row(0, 1, 2, 3)], old, cellAt), [{ value: '7', cells: [3, 2, 1, 0] }])
  })

  it('keeps each group\'s value when lines swap places in the list', () => {
    const old = [{ value: 'a', cells: [0, 1] }, { value: 'b', cells: [2, 3] }]
    assert.deepEqual(groupsFor([row(2, 3), row(0, 1)], old, cellAt), [{ value: 'b', cells: [2, 3] }, { value: 'a', cells: [0, 1] }])
  })

  it('gives an old group to one line only: the one that shares more of its cells', () => {
    const old = [{ value: 'x', cells: [0, 1, 2] }]
    assert.deepEqual(groupsFor([row(2, 3), row(0, 1, 2)], old, cellAt), [{ value: '', cells: [2, 3] }, { value: 'x', cells: [0, 1, 2] }])
  })

  it('breaks a tie in shared cells toward the smaller pair', () => {
    const old = [{ value: 'x', cells: [0, 1] }]
    assert.deepEqual(groupsFor([row(0, 1, 2, 3), row(0, 1)], old, cellAt), [{ value: '', cells: [0, 1, 2, 3] }, { value: 'x', cells: [0, 1] }])
  })

  it('gives a line with no shared cell no value, and drops the old group that has no line', () => {
    assert.deepEqual(groupsFor([row(2, 3)], [{ value: 'x', cells: [0, 1] }], cellAt), [{ value: '', cells: [2, 3] }])
    assert.deepEqual(groupsFor([], [{ value: 'x', cells: [0, 1] }], cellAt), [])
  })

  it('turns a line into a group of its own, leaving a field the old group had behind', () => {
    const old = [{ value: '2', cells: [0, 1], extra: true }]
    assert.deepEqual(groupsFor([row(0, 1)], old, cellAt), [{ value: '2', cells: [0, 1] }])
  })
})

describe('pendingWrites', () => {
  const custom = (id, key, groups) => ({ id, enabled: true, config: { type: 1000, definition: { input: [{ id: 'groups', params: { type: 'raw' } }] }, input: { groups }, style: key ? { linkedCosmetics: key } : {} } })
  const lines = (id, key, lineList) => ({ id, enabled: true, config: { type: 2000, lines: lineList, style: key ? { linkedCosmetics: key } : {} } })
  const puzzle = (...allConstraints) => ({ allConstraints, helpers: { cellIds: { getIdFromCoordsSafe: cellAt } } })
  const line = pts([0.5, 0.5], [1.5, 0.5])

  it('asks for the groups of a constraint whose groups differ from its lines element\'s', () => {
    assert.deepEqual(pendingWrites(puzzle(lines(1, 'k', [line]), custom(2, 'k', []))), [{ id: 2, groups: [{ value: '', cells: [0, 1] }] }])
  })

  it('asks for nothing when the groups already match', () => {
    assert.deepEqual(pendingWrites(puzzle(lines(1, 'k', [line]), custom(2, 'k', [{ value: '', cells: [0, 1] }]))), [])
  })

  it('asks for nothing for a constraint with no key, or a key no lines element has', () => {
    assert.deepEqual(pendingWrites(puzzle(lines(1, 'k', [line]), custom(2, undefined, []), custom(3, 'other', []))), [])
  })

  it('asks for every constraint linked to one lines element', () => {
    assert.deepEqual(pendingWrites(puzzle(lines(1, 'k', [line]), custom(2, 'k', []), custom(3, 'k', []))).map(({ id }) => id), [2, 3])
  })

  it('reads the first lines element of the list that has the key, and ignores a duplicate after it', () => {
    const other = pts([0.5, 2.5], [1.5, 2.5])
    assert.deepEqual(pendingWrites(puzzle(lines(1, 'k', [line]), lines(2, 'k', [other]), custom(3, 'k', []))), [{ id: 3, groups: [{ value: '', cells: [0, 1] }] }])
    assert.deepEqual(pendingWrites(puzzle(lines(2, 'k', [other]), lines(1, 'k', [line]), custom(3, 'k', []))), [{ id: 3, groups: [{ value: '', cells: [20, 21] }] }])
  })

  it('leaves a constraint with no groups input alone', () => {
    const bare = { id: 4, enabled: true, config: { type: 1000, definition: { input: [] }, input: {}, style: { linkedCosmetics: 'k' } } }
    assert.deepEqual(pendingWrites(puzzle(lines(1, 'k', [line]), bare)), [])
  })
})

describe('syncGroups and setLink', () => {
  const custom = (id, key, groups) => ({ id, enabled: true, config: { type: 1000, definition: { input: [{ id: 'groups', params: { type: 'raw' } }] }, input: { groups }, style: key ? { linkedCosmetics: key } : {} } })
  const lines = (id, key, lineList) => ({ id, enabled: true, config: { type: 2000, lines: lineList, style: key ? { linkedCosmetics: key } : {} } })
  // An Api whose updatePuzzle changes the puzzle it holds, counting its calls.
  const apiOver = (...allConstraints) => {
    const puzzle = { allConstraints, helpers: { cellIds: { getIdFromCoordsSafe: cellAt } } }
    const api = { busy: false, updates: [], getPuzzle: () => puzzle, updatePuzzle: (change, name) => { api.updates.push(name); change(puzzle) } }
    return { api, puzzle }
  }
  const line = pts([0.5, 0.5], [1.5, 0.5])

  it('writes the groups in one update, and writes nothing once they match', () => {
    const { api, puzzle } = apiOver(lines(1, 'k', [line]), custom(2, 'k', []), custom(3, 'k', []))
    syncGroups(api)
    assert.equal(api.updates.length, 1)
    assert.deepEqual(puzzle.allConstraints.map((c) => c.config.input?.groups), [undefined, [{ value: '', cells: [0, 1] }], [{ value: '', cells: [0, 1] }]])
    syncGroups(api)
    assert.equal(api.updates.length, 1)
  })

  it('writes nothing while the app is busy, and catches up when it is not', () => {
    const { api } = apiOver(lines(1, 'k', [line]), custom(2, 'k', []))
    api.busy = true
    syncGroups(api)
    assert.equal(api.updates.length, 0)
    api.busy = false
    syncGroups(api)
    assert.equal(api.updates.length, 1)
  })

  it('writes nothing for a puzzle with no link', () => {
    const { api } = apiOver(lines(1, undefined, [line]), custom(2, undefined, [{ value: '3', cells: [5] }]))
    syncGroups(api)
    assert.equal(api.updates.length, 0)
  })

  it('links in one update that puts one key on both elements and replaces the groups, keeping a value the line shares', () => {
    const { api, puzzle } = apiOver(lines(1, undefined, [line]), custom(2, undefined, [{ value: '4', cells: [1, 0] }, { value: '9', cells: [30] }]))
    setLink(api, 2, 1)
    assert.equal(api.updates.length, 1)
    const [drawn, rule] = puzzle.allConstraints
    assert.ok(drawn.config.style.linkedCosmetics)
    assert.equal(rule.config.style.linkedCosmetics, drawn.config.style.linkedCosmetics)
    assert.deepEqual(rule.config.input.groups, [{ value: '4', cells: [1, 0] }])
  })

  it('gives a second constraint the key the lines element already has, so the first stays linked', () => {
    const { api, puzzle } = apiOver(lines(1, undefined, [line]), custom(2, undefined, []), custom(3, undefined, []))
    setLink(api, 2, 1)
    setLink(api, 3, 1)
    const keys = puzzle.allConstraints.map((c) => c.config.style.linkedCosmetics)
    assert.equal(new Set(keys).size, 1)
    assert.ok(keys[0])
  })

  it('unlinks with undefined: the key goes from the constraint, its cells stay, and a later change to the lines writes nothing', () => {
    const { api, puzzle } = apiOver(lines(1, 'k', [line]), custom(2, 'k', [{ value: '', cells: [0, 1] }]))
    setLink(api, 2, undefined)
    assert.equal(puzzle.allConstraints[1].config.style.linkedCosmetics, undefined)
    assert.equal(puzzle.allConstraints[0].config.style.linkedCosmetics, 'k')
    puzzle.allConstraints[0].config.lines = []
    syncGroups(api)
    assert.deepEqual(puzzle.allConstraints[1].config.input.groups, [{ value: '', cells: [0, 1] }])
  })
})

describe('createKeeper', () => {
  const custom = (id, key, groups) => ({ id, enabled: true, config: { type: 1000, definition: { input: [{ id: 'groups', params: { type: 'raw' } }] }, input: { groups }, style: key ? { linkedCosmetics: key } : {} } })
  const lines = (id, key, lineList) => ({ id, enabled: true, config: { type: 2000, lines: lineList, style: key ? { linkedCosmetics: key } : {} } })
  const A = pts([0.5, 0.5], [1.5, 0.5])
  const B = pts([0.5, 1.5], [1.5, 1.5])
  const C = pts([0.5, 2.5], [1.5, 2.5])
  // An app with SudokuMaker's history: each updatePuzzle is a step that drops the redo steps, and undo and redo walk the steps like its Ctrl+Z.
  const appOver = (...allConstraints) => {
    let puzzle = { allConstraints, helpers: { cellIds: { getIdFromCoordsSafe: cellAt } } }
    const snap = () => JSON.stringify(puzzle.allConstraints)
    const back = []
    let forward = []
    const api = {
      busy: false,
      getPuzzle: () => puzzle,
      updatePuzzle: (change) => { back.push(snap()); forward = []; change(puzzle) },
      triggerAction: (name) => {
        const [from, to] = name === 'undo' ? [back, forward] : [forward, back]
        if (from.length === 0) return
        to.push(snap())
        puzzle = { ...puzzle, allConstraints: JSON.parse(from.pop()) }
      }
    }
    // What the setter does with the pen: the line lands in the lines element.
    const draw = (...lineList) => api.updatePuzzle((p) => { p.allConstraints[0].config.lines = lineList })
    const shown = () => ({ lines: puzzle.allConstraints[0].config.lines.length, groups: puzzle.allConstraints[1].config.input.groups.map((g) => g.cells.length) })
    return { api, draw, shown, steps: () => back.length }
  }
  const ticks = async (keeper, api, n = 2) => { for (let i = 0; i < n; i++) await keeper(api) }

  it('one undo takes back a line and its group together, and one redo brings both back', async () => {
    const { api, draw, shown } = appOver(lines(1, 'k', []), custom(2, 'k', []))
    const keeper = createKeeper()
    await ticks(keeper, api)
    draw(A)
    await ticks(keeper, api)
    assert.deepEqual(shown(), { lines: 1, groups: [2] })
    api.triggerAction('undo')
    await ticks(keeper, api)
    assert.deepEqual(shown(), { lines: 0, groups: [] })
    api.triggerAction('redo')
    await ticks(keeper, api)
    assert.deepEqual(shown(), { lines: 1, groups: [2] })
  })

  it('several steps in a row, and quick presses that run ahead of the script, end with lines and groups matching at both ends', async () => {
    const { api, draw, shown } = appOver(lines(1, 'k', []), custom(2, 'k', []))
    const keeper = createKeeper()
    for (const drawn of [[A], [A, B], [A, C], []]) {
      draw(...drawn)
      await ticks(keeper, api)
    }
    assert.deepEqual(shown(), { lines: 0, groups: [] })
    for (let i = 0; i < 4; i++) api.triggerAction('undo')
    await ticks(keeper, api, 6)
    assert.deepEqual(shown(), { lines: 2, groups: [2, 2] })
    for (let i = 0; i < 8; i++) api.triggerAction('redo')
    await ticks(keeper, api, 6)
    assert.deepEqual(shown(), { lines: 0, groups: [] })
    for (let i = 0; i < 2; i++) { api.triggerAction('undo'); await ticks(keeper, api) }
    assert.deepEqual(shown(), { lines: 2, groups: [2, 2] })
  })

  it('a press of undo that lands while the script redoes, and leaves the puzzle where the redo started, loses no redo step (#2387)', async () => {
    const { api, draw, shown } = appOver(lines(1, 'k', []), custom(2, 'k', []))
    const keeper = createKeeper()
    for (const drawn of [[A], [A, B], [A, B, C]]) {
      draw(...drawn)
      await ticks(keeper, api)
    }
    for (let i = 0; i < 3; i++) api.triggerAction('undo')
    assert.deepEqual(shown(), { lines: 2, groups: [2] })
    await keeper(api)
    // The press comes in while the second tick's redo is settling: the redo brings both of its lines back, the press takes its group away again.
    setTimeout(() => api.triggerAction('undo'), 0)
    await keeper(api)
    await ticks(keeper, api, 6)
    for (let i = 0; i < 8; i++) api.triggerAction('redo')
    await ticks(keeper, api, 6)
    assert.deepEqual(shown(), { lines: 3, groups: [2, 2, 2] })
  })

  it('drawing after an undo writes again, and undo then takes back that line', async () => {
    const { api, draw, shown } = appOver(lines(1, 'k', []), custom(2, 'k', []))
    const keeper = createKeeper()
    draw(A)
    await ticks(keeper, api)
    api.triggerAction('undo')
    await ticks(keeper, api)
    draw(B)
    await ticks(keeper, api)
    assert.deepEqual(shown(), { lines: 1, groups: [2] })
    api.triggerAction('undo')
    await ticks(keeper, api)
    assert.deepEqual(shown(), { lines: 0, groups: [] })
  })

  it('takes back both constraints\' groups with one undo when two are linked to one lines element', async () => {
    const { api, draw, api: { getPuzzle } } = appOver(lines(1, 'k', []), custom(2, 'k', []), custom(3, 'k', []))
    const keeper = createKeeper()
    draw(A)
    await ticks(keeper, api)
    assert.deepEqual(getPuzzle().allConstraints.map((c) => c.config.input?.groups?.length), [undefined, 1, 1])
    api.triggerAction('undo')
    await ticks(keeper, api)
    assert.deepEqual(getPuzzle().allConstraints.map((c) => c.config.input?.groups?.length), [undefined, 0, 0])
    assert.equal(getPuzzle().allConstraints[0].config.lines.length, 0)
  })

  it('reaches the puzzle as it was opened however often undo is pressed', async () => {
    const { api, draw, steps } = appOver(lines(1, 'k', []), custom(2, 'k', []))
    const keeper = createKeeper()
    draw(A)
    await ticks(keeper, api)
    draw(A, B)
    await ticks(keeper, api)
    for (let i = 0; i < 2; i++) { api.triggerAction('undo'); await ticks(keeper, api) }
    assert.equal(api.getPuzzle().allConstraints[0].config.lines.length, 0)
    assert.equal(steps(), 0)
  })

  it('never undoes, redoes or writes without a link', async () => {
    const { api, draw, steps } = appOver(lines(1, undefined, []), custom(2, undefined, []))
    const keeper = createKeeper()
    draw(A)
    await ticks(keeper, api, 3)
    assert.equal(steps(), 1)
    api.triggerAction('undo')
    await ticks(keeper, api, 3)
    assert.equal(api.getPuzzle().allConstraints[0].config.lines.length, 0)
    api.triggerAction('redo')
    await ticks(keeper, api, 3)
    assert.equal(api.getPuzzle().allConstraints[0].config.lines.length, 1)
    assert.equal(steps(), 1)
  })

  it('acts on a change only once two ticks in a row have seen it, so a press that comes between them is not answered halfway', async () => {
    const { api, draw, steps, shown } = appOver(lines(1, 'k', []), custom(2, 'k', []))
    const keeper = createKeeper()
    draw(A)
    await ticks(keeper, api)
    assert.equal(steps(), 2)
    api.triggerAction('undo')
    await ticks(keeper, api, 1)
    assert.equal(steps(), 1)
    api.triggerAction('undo')
    await ticks(keeper, api)
    assert.deepEqual(shown(), { lines: 0, groups: [] })
    assert.equal(steps(), 0)
  })

  it('never reads the puzzle whole while nothing is linked', async () => {
    const { api } = appOver(lines(1, undefined, []), custom(2, undefined, []))
    let reads = 0
    api.getPuzzle().allConstraints[0].config.toJSON = () => { reads++; return {} }
    await ticks(createKeeper(), api, 3)
    assert.equal(reads, 0)
  })

  it('does nothing while the app is busy', async () => {
    const { api, draw, steps } = appOver(lines(1, 'k', []), custom(2, 'k', []))
    const keeper = createKeeper()
    draw(A)
    api.busy = true
    await ticks(keeper, api)
    assert.equal(steps(), 1)
    api.busy = false
    await ticks(keeper, api)
    assert.equal(steps(), 2)
  })
})

describe('lineOfGroup and groupToPick', () => {
  it('finds the line a group came from, past a line that gives no cells', () => {
    const lines = [pts([0.5, 0.5], [1.5, 0.5]), pts([1, 1], [2, 2]), pts([0.5, 2.5], [1.5, 2.5])]
    assert.deepEqual([0, 1, 2].map((group) => lineOfGroup(lines, cellAt, group)), [0, 2, -1])
  })

  it('picks the first group that holds the cell, then the next, then the first again', () => {
    const groups = [{ value: '', cells: [0, 1] }, { value: '', cells: [5] }, { value: '', cells: [1, 2] }, { value: '', cells: [1] }]
    assert.equal(groupToPick(groups, 1, -1), 0)
    assert.equal(groupToPick(groups, 1, 0), 2)
    assert.equal(groupToPick(groups, 1, 2), 3)
    assert.equal(groupToPick(groups, 1, 3), 0)
  })

  it('picks the first group of the cell when the one picked does not hold it, and none for a cell no group holds', () => {
    const groups = [{ value: '', cells: [0, 1] }, { value: '', cells: [5] }, { value: '', cells: [1, 2] }]
    assert.equal(groupToPick(groups, 1, 1), 0)
    assert.equal(groupToPick(groups, 7, 0), -1)
  })

  it('stays on the group where only one holds the cell', () => {
    assert.equal(groupToPick([{ value: '', cells: [0] }, { value: '', cells: [3] }], 3, 1), 1)
  })
})

describe('flipGroup and deleteLine', () => {
  const custom = (id, key, groups) => ({ id, enabled: true, config: { type: 1000, definition: { input: [{ id: 'groups', params: { type: 'raw' } }] }, input: { groups }, style: { linkedCosmetics: key } } })
  const lines = (id, key, lineList) => ({ id, enabled: true, config: { type: 2000, lines: lineList, style: { linkedCosmetics: key } } })
  const apiOver = (...allConstraints) => {
    const puzzle = { allConstraints, helpers: { cellIds: { getIdFromCoordsSafe: cellAt } } }
    const api = { busy: false, updates: [], getPuzzle: () => puzzle, updatePuzzle: (change, name) => { api.updates.push(name); change(puzzle) } }
    return { api, puzzle }
  }
  const a = pts([0.5, 0.5], [2.5, 0.5])
  const b = pts([0.5, 2.5], [1.5, 2.5])

  it('flips one group\'s cells in one update, and the flip stays when the line is extended', () => {
    const { api, puzzle } = apiOver(lines(1, 'k', [a, b]), custom(2, 'k', [{ value: '7', cells: [0, 1, 2] }, { value: '', cells: [20, 21] }]))
    flipGroup(api, 2, 0)
    assert.equal(api.updates.length, 1)
    assert.deepEqual(puzzle.allConstraints[1].config.input.groups, [{ value: '7', cells: [2, 1, 0] }, { value: '', cells: [20, 21] }])
    assert.deepEqual(pendingWrites(puzzle), [])
    puzzle.allConstraints[0].config.lines = [pts([0.5, 0.5], [3.5, 0.5]), b]
    assert.deepEqual(pendingWrites(puzzle)[0].groups[0], { value: '7', cells: [3, 2, 1, 0] })
  })

  it('deletes a line and its group in one update, and leaves the others as they were', () => {
    const { api, puzzle } = apiOver(lines(1, 'k', [a, b]), custom(2, 'k', [{ value: '7', cells: [2, 1, 0] }, { value: '9', cells: [20, 21] }]))
    deleteLine(api, 2, 0)
    assert.equal(api.updates.length, 1)
    assert.deepEqual(puzzle.allConstraints[0].config.lines, [b])
    assert.deepEqual(puzzle.allConstraints[1].config.input.groups, [{ value: '9', cells: [20, 21] }])
    assert.deepEqual(pendingWrites(puzzle), [])
  })

  it('deletes the line that gave the group, past a line that gives no cells', () => {
    const empty = pts([1, 1], [2, 2])
    const { api, puzzle } = apiOver(lines(1, 'k', [empty, a, b]), custom(2, 'k', [{ value: '', cells: [0, 1, 2] }, { value: '', cells: [20, 21] }]))
    deleteLine(api, 2, 1)
    assert.deepEqual(puzzle.allConstraints[0].config.lines, [empty, a])
    assert.deepEqual(puzzle.allConstraints[1].config.input.groups, [{ value: '', cells: [0, 1, 2] }])
  })

  it('deletes the group alone when its lines element is gone', () => {
    const { api, puzzle } = apiOver(custom(2, 'k', [{ value: '', cells: [0, 1] }, { value: '', cells: [20, 21] }]))
    deleteLine(api, 2, 0)
    assert.deepEqual(puzzle.allConstraints[0].config.input.groups, [{ value: '', cells: [20, 21] }])
  })
})

describe('partsOf', () => {
  const api = (puzzle) => ({ getPuzzle: () => puzzle, updatePuzzle: () => {}, triggerAction: () => {} })
  const whole = { allConstraints: [], helpers: { cellIds: { getIdFromCoordsSafe: () => 0, getCoordsFromId: () => ({ x: 0, y: 0 }) } } }

  it('waits for an Api, and for a puzzle in it', () => {
    assert.deepEqual(partsOf(undefined), { waiting: true, missing: [] })
    assert.deepEqual(partsOf(api(null)), { waiting: true, missing: [] })
  })

  it('is ready with every part there', () => {
    assert.deepEqual(partsOf(api(whole)), { waiting: false, missing: [] })
  })

  it('names each part the page lacks', () => {
    assert.deepEqual(partsOf({ getPuzzle: () => whole }), { waiting: false, missing: ['Api.updatePuzzle', 'Api.triggerAction'] })
    assert.deepEqual(partsOf(api({ ...whole, allConstraints: undefined })).missing, ['the puzzle\'s allConstraints'])
    assert.deepEqual(partsOf(api({ allConstraints: [] })).missing, ['the puzzle\'s helpers.cellIds.getIdFromCoordsSafe', 'the puzzle\'s helpers.cellIds.getCoordsFromId'])
  })
})

describe('the script\'s registration', () => {
  it('matches SudokuMaker alone and asks for no grant', () => {
    const header = fs.readFileSync(path.join(__dirname, '..', 'sudokumaker-linked-cosmetics.user.js'), 'utf8')
    assert.deepEqual([...header.matchAll(/^\/\/ @match\s+(.+?)\s*$/gm)].map((m) => m[1]), ['https://sudokumaker.app/*'])
    assert.equal(headerField(header, 'grant'), 'none')
  })
})
