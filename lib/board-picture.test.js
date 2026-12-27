import test from 'node:test'
import assert from 'node:assert/strict'
import { MARGIN_CELLS, canvasOf, drawnBounds, fogReady, scanBoard, withBoardImage } from './board-picture.js'

function page ({ fogged = false, inPlace = true, hideclue = true } = {}) {
  const layers = ['background', 'underlay', 'arrows', 'cages', 'overlay', 'cell-givens']
  const present = new Set(['#fog-fogcover > rect', '#fog-mask-fog', ...layers.map((id) => `#${id}`)])
  if (!inPlace) present.delete('#fog-mask-fog')
  const svg = { querySelector: (selector) => (present.has(selector) ? { getAttribute: () => 'url(#fog-mask-fog)' } : null) }
  const fog = fogged ? { rafId: undefined } : undefined
  Object.assign(globalThis, {
    Framework: {
      app: { currentPuzzle: fogged ? { foglight: [] } : {}, svgRenderer: { getElem: () => svg }, puzzle: { currentPuzzle: {}, cells: [{ hideclue }] } },
      features: { fog }
    }
  })
}

test('fogReady is true for a puzzle with no fog', () => {
  page()
  assert.equal(fogReady(), true)
})

test('fogReady is true for a fog puzzle only once every part of the fog is on the board', () => {
  page({ fogged: true })
  assert.equal(fogReady(), true)
  page({ fogged: true, inPlace: false })
  assert.equal(fogReady(), false, 'the mask is missing')
  page({ fogged: true, hideclue: null })
  assert.equal(fogReady(), false, 'a cell has no hideclue yet')
})

test('fogReady is false when any one fogged layer lacks the fog mask', () => {
  for (const id of ['background', 'underlay', 'arrows', 'cages', 'overlay', 'cell-givens']) {
    page({ fogged: true })
    const stock = Framework.app.svgRenderer.getElem()
    Framework.app.svgRenderer.getElem = () => ({ querySelector: (selector) => (selector === `#${id}` ? { getAttribute: () => null } : stock.querySelector(selector)) })
    assert.equal(fogReady(), false, id)
  }
})

test('fogReady is false while the fog feature is still drawing', () => {
  page({ fogged: true })
  Framework.features.fog.rafId = 7
  assert.equal(fogReady(), false)
})

test('drawnBounds widens the frame to the pixels that are not the white behind the drawing', () => {
  const white = [255, 255, 255, 255]
  const ink = [0, 0, 0, 255]
  const rows = [
    [white, white, white, white],
    [white, white, white, ink],
    [white, white, white, white]
  ]
  const data = Uint8ClampedArray.from(rows.flat(2))
  assert.deepEqual(drawnBounds({ data, width: 4 }, [1, 1, 3, 2]), [1, 1, 4, 2])
  assert.deepEqual(drawnBounds({ data, width: 4 }, [0, 0, 4, 3]), [0, 0, 4, 3], 'a frame past the drawing is kept')
})

test('drawnBounds counts a pixel as the white behind the drawing only above 250 on every channel', () => {
  const white = [255, 255, 255, 255]
  const faint = [251, 251, 251, 255]
  const grey = [250, 250, 250, 255]
  const data = Uint8ClampedArray.from([white, faint, white, grey].flat())
  assert.deepEqual(drawnBounds({ data, width: 4 }, [1, 0, 1, 1]), [1, 0, 4, 1], 'the grey one is drawn, the faint one is not')
  assert.deepEqual(drawnBounds({ data: data.slice(0, 8), width: 2 }, [0, 0, 0, 1]), [0, 0, 0, 1], 'the faint one alone is not')
})

test('the picture takes MARGIN_CELLS cells around the grid', () => {
  assert.equal(MARGIN_CELLS, 3)
})

test('canvasOf makes a canvas of the size asked for', () => {
  Object.assign(globalThis, { document: { createElement: () => ({}) } })
  assert.deepEqual(canvasOf(30, 20), { width: 30, height: 20 })
})

test('withBoardImage sets the SVG\'s view and size, hands the decoded image to `use`, and releases the address after it', async () => {
  const events = []
  let served
  class FakeImage { async decode () { events.push('decode') } }
  Object.assign(globalThis, {
    window: {
      DOMParser: class { parseFromString (text) { return { documentElement: { attributes: {}, setAttribute (name, value) { this.attributes[name] = value } } } } },
      XMLSerializer: class { serializeToString (root) { served = root.attributes; return '<svg/>' } },
      Blob: class { constructor (parts, options) { this.options = options } },
      URL: { createObjectURL: () => 'blob:board', revokeObjectURL: (url) => events.push(`revoke ${url}`) },
      Image: FakeImage
    }
  })
  const result = await withBoardImage('<svg/>', { viewBox: [-4, -4, 100, 80], width: 50, height: 40 }, (image) => { events.push('use'); return image instanceof FakeImage })
  assert.equal(result, true)
  assert.deepEqual(served, { viewBox: '-4 -4 100 80', width: '50', height: '40' })
  assert.deepEqual(events, ['decode', 'use', 'revoke blob:board'])
})

test('withBoardImage releases the address when the image cannot be decoded', async () => {
  const events = []
  Object.assign(globalThis, {
    window: {
      DOMParser: class { parseFromString () { return { documentElement: { setAttribute () {} } } } },
      XMLSerializer: class { serializeToString () { return '<svg/>' } },
      Blob: class {},
      URL: { createObjectURL: () => 'blob:board', revokeObjectURL: (url) => events.push(`revoke ${url}`) },
      Image: class { async decode () { throw new Error('bad image') } }
    }
  })
  await assert.rejects(withBoardImage('<svg/>', { viewBox: [0, 0, 1, 1], width: 1, height: 1 }, () => events.push('use')), /bad image/)
  assert.deepEqual(events, ['revoke blob:board'])
})

test('scanBoard draws the board with MARGIN_CELLS cells round it, and hands `use` the pixels drawn past the grid', async () => {
  const drawn = []
  let served
  const canvas = { getContext: (kind, options) => ({ drawImage: (...args) => drawn.push(args), getImageData: (...args) => { drawn.push(['read', ...args]); return { data: Uint8ClampedArray.from([255, 255, 255, 255, 0, 0, 0, 255]), width: 1 } } }) }
  Object.assign(globalThis, {
    document: { createElement: () => canvas },
    window: {
      DOMParser: class { parseFromString () { return { documentElement: { attributes: {}, setAttribute (name, value) { this.attributes[name] = value } } } } },
      XMLSerializer: class { serializeToString (root) { served = root.attributes; return '<svg/>' } },
      Blob: class {},
      URL: { createObjectURL: () => 'blob:board', revokeObjectURL: () => {} },
      Image: class { async decode () {} }
    }
  })
  // 2 by 3 cells of 64 units, 8 px a cell: the view is 64 * (3 + 2 * 3) wide and 64 * (2 + 2 * 3) high.
  const result = await scanBoard('<svg/>', { rows: 2, cols: 3, cell: 64, cellPx: 8 }, (scan) => scan)
  assert.deepEqual(served, { viewBox: '-192 -192 576 512', width: '72', height: '64' })
  assert.deepEqual(result.view, { x: -192, y: -192, width: 576, height: 512 })
  assert.equal(result.scale, 0.125)
  assert.equal(result.canvas, canvas)
  assert.deepEqual(drawn[1].slice(0, 5), ['read', 0, 0, 72, 64])
  // The frame is the grid inside the margin; the second pixel of a one-pixel-wide image reads as column 0, row 1.
  assert.deepEqual(result.bounds, [0, 1, 48, 40], 'the frame [24, 24, 48, 40] widened to the dark pixel')
  const wide = await scanBoard('<svg/>', { rows: 2, cols: 3, cell: 64, cellPx: 8, margins: [1, 2, 7, 4] }, (scan) => scan)
  assert.deepEqual(served, { viewBox: '-64 -128 704 512', width: '88', height: '64' }, 'margins of its own at each side')
  assert.deepEqual(wide.view, { x: -64, y: -128, width: 704, height: 512 })
  assert.deepEqual(wide.bounds, [0, 1, 32, 32], 'the frame [8, 16, 32, 32] widened to the dark pixel')
})
