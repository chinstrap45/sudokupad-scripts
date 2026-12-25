// SudokuPad measures every text it adds to the board (`getBBox` in `SvgRenderer.renderText`), which lays the page out again each time, and uses the answer only for a text
// with a maximum width or a background colour: 81 of 2,663 texts on the Quilt with 1,500 cells marked (docs/research/large-puzzle-speed.md). Every other text gets an empty box
// for the length of that call, so opening a board full of marks does not pay a layout per mark, whatever styles the page holds.

/**
 * Whether `renderText` uses the measurement of a text drawn with these options.
 * @param {any} options what `renderText` is called with
 */
export const usesMeasurement = (options) => Boolean(options?.maxWidth || options?.backgroundColor)

const emptyBox = () => ({ x: 0, y: 0, width: 0, height: 0 })

/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>['features'][string]} guarded the guard's `quickText` feature
 * @param {any} renderer `SvgRenderer.prototype`
 * @param {() => unknown} isOn read at each call, so the wrappers stay when the switch is off
 */
export function skipMeasurements (guarded, renderer, isOn) {
  let skipping = false
  /** @type {any[]} */
  let texts = []
  guarded.wrap(renderer, 'renderPart', (stock, options, ...rest) => {
    const part = stock(options, ...rest)
    if (skipping && options.type === 'text') {
      part.getBBox = emptyBox
      texts.push(part)
    }
    return part
  })
  guarded.wrap(renderer, 'renderText', (stock, options, ...rest) => {
    if (!isOn() || usesMeasurement(options)) return stock(options, ...rest)
    skipping = true
    try {
      return stock(options, ...rest)
    } finally {
      skipping = false
      for (const text of texts) delete text.getBBox
      texts = []
    }
  })
}
