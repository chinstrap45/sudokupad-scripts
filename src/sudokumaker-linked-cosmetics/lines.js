/** @typedef {{ x: number, y: number }} Point */
/** @typedef {{ value: string, cells: number[] }} Group */

/** @param {number} n */
const onCenter = (n) => Number.isInteger(n - 0.5)

/**
 * The cells a drawn line passes, in drawing order. A point off a cell's center is dropped, a straight or diagonal run between two centers takes
 * the cells between them, a closed loop lists its first cell once, and a cell the grid lacks is left out.
 * @param {Point[]} points
 * @param {(cell: Point) => number | undefined} cellAt the id of the cell at a column and row, undefined outside the grid
 * @returns {number[]}
 */
export function lineCells (points, cellAt) {
  const centers = points.filter((p) => onCenter(p.x) && onCenter(p.y))
  /** @type {number[]} */
  const cells = []
  /** @param {number} x @param {number} y */
  const add = (x, y) => {
    const id = cellAt({ x: x - 0.5, y: y - 0.5 })
    if (id !== undefined && cells.at(-1) !== id) cells.push(id)
  }
  centers.forEach((p, i) => {
    const from = centers[i - 1]
    if (from) {
      const dx = p.x - from.x
      const dy = p.y - from.y
      const steps = Math.max(Math.abs(dx), Math.abs(dy))
      if (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) for (let k = 1; k < steps; k++) add(from.x + dx / steps * k, from.y + dy / steps * k)
    }
    add(p.x, p.y)
  })
  if (cells.length > 2 && cells[0] === cells.at(-1)) cells.pop()
  return cells
}

/**
 * The place in `lines` of the line that gave the group at `group`: the groups follow the lines that pass a cell, in order.
 * @param {Point[][]} lines
 * @param {(cell: Point) => number | undefined} cellAt
 * @param {number} group
 * @returns {number} -1 when no line gave it
 */
export function lineOfGroup (lines, cellAt, group) {
  let seen = -1
  for (let i = 0; i < lines.length; i++) if (lineCells(lines[i], cellAt).length > 0 && ++seen === group) return i
  return -1
}

/**
 * The group a press on a cell picks: the next group after `current` that holds the cell (from the first, past the last), or the first
 * one that holds it when `current` does not.
 * @param {Group[]} groups
 * @param {number} cell
 * @param {number} current the group picked now, -1 for none
 * @returns {number} -1 when no group holds the cell
 */
export function groupToPick (groups, cell, current) {
  const hits = groups.flatMap((group, i) => group.cells.includes(cell) ? [i] : [])
  return hits.includes(current) ? hits.find((i) => i > current) ?? hits[0] : hits[0] ?? -1
}

/**
 * What is wrong with the lines, in counts: the lines that give no cells (and so no group), and the lines with a center point the grid lacks.
 * @param {Point[][]} lines
 * @param {(cell: Point) => number | undefined} cellAt
 * @returns {{ empty: number, outside: number }}
 */
export function lineProblems (lines, cellAt) {
  const outside = lines.filter((line) => line.some((p) => onCenter(p.x) && onCenter(p.y) && cellAt({ x: p.x - 0.5, y: p.y - 0.5 }) === undefined))
  return { empty: lines.filter((line) => lineCells(line, cellAt).length === 0).length, outside: outside.length }
}

/**
 * The groups a lines element asks for, one a line that passes a cell. A line takes the value and the direction of the old group it shares
 * most cells with (a tie goes to the smaller pair, then to the earlier line); a line with no old group has no value.
 * @param {Point[][]} lines
 * @param {Group[]} old
 * @param {(cell: Point) => number | undefined} cellAt
 * @returns {Group[]}
 */
export function groupsFor (lines, old, cellAt) {
  const drawn = lines.map((line) => lineCells(line, cellAt)).filter((cells) => cells.length > 0)
  const pairs = drawn.flatMap((cells, line) => old.map((group, oldIndex) => ({ line, oldIndex, shared: cells.filter((c) => group.cells.includes(c)).length, size: cells.length + group.cells.length })))
    .filter((pair) => pair.shared > 0)
    .sort((a, b) => b.shared - a.shared || a.size - b.size)
  /** @type {Map<number, number>} */
  const matched = new Map()
  const taken = new Set()
  for (const { line, oldIndex } of pairs) {
    if (!matched.has(line) && !taken.has(oldIndex)) {
      matched.set(line, oldIndex)
      taken.add(oldIndex)
    }
  }
  return drawn.map((cells, line) => {
    const group = old[matched.get(line) ?? -1]
    if (!group) return { value: '', cells }
    const places = cells.map((c) => group.cells.indexOf(c)).filter((at) => at >= 0)
    let forward = 0
    for (let i = 1; i < places.length; i++) forward += Math.sign(places[i] - places[i - 1])
    return { value: group.value ?? '', cells: forward < 0 ? [...cells].reverse() : cells }
  })
}
