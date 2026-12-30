// Photographs a browser's real window, on a virtual screen of its own: a Playwright screenshot repaints the page first, so it never shows what the browser left painted (#2347).
// Not a check itself, so `live/**/*.live.mjs` skips it. live/README.md § The window pictures has what it sees.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { after } from 'node:test'
import { pixelsDiffering } from './pixels.mjs'
import { useBrowser } from './session.mjs'
import { readUntil, SETTLE_MS } from './settle.mjs'

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('./pixels.mjs').Picture} Picture */
/** @typedef {{ x: number, y: number, width: number, height: number }} Rect */

const XWD_VERSION = 7
// Each color of an XWD's color table, which stands between its header and its pixels.
const XWD_COLOR_BYTES = 12

// An X window dump, the format Xvfb keeps its screen in, as `decode` of pixels.mjs gives a PNG. Only `rect` of it when given.
/** @param {Buffer} xwd @param {Rect} [rect] @returns {Picture} */
export function readXwd (xwd, rect) {
  const [headerBytes, version, format, depth, screenWidth, screenHeight, , byteOrder, , , , bitsPerPixel, lineBytes, , red, green, blue, , , colors] =
    Array.from({ length: 20 }, (_, i) => xwd.readUInt32BE(i * 4))
  if (version !== XWD_VERSION || format !== 2 || depth !== 24 || byteOrder !== 0 || bitsPerPixel !== 32 || red !== 0xff0000 || green !== 0xff00 || blue !== 0xff) {
    throw new Error(`a screen this reader does not know: version ${version}, format ${format}, depth ${depth}, byte order ${byteOrder}, ${bitsPerPixel} bits a pixel`)
  }
  const { x, y, width, height } = rect ?? { x: 0, y: 0, width: screenWidth, height: screenHeight }
  if (x < 0 || y < 0 || x + width > screenWidth || y + height > screenHeight) throw new Error(`${width}x${height} at ${x},${y} is not on the ${screenWidth}x${screenHeight} screen`)
  const start = headerBytes + colors * XWD_COLOR_BYTES
  const data = Buffer.alloc(width * height * 4, 255)
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const pixel = xwd.readUInt32LE(start + (y + row) * lineBytes + (x + col) * 4)
      data.writeUIntBE(pixel & 0xffffff, (row * width + col) * 4, 3)
    }
  }
  return { width, height, data }
}

// A read of the marker costs a millisecond, and a paint takes a frame or two.
const PAINT_POLL_MS = 10
const MARKER_PX = 8
const MARKER_COLORS = [0xff00ff, 0x00ffff]

/** @param {Picture} picture @param {number} x @param {number} y */
const colorAt = ({ width, data }, x, y) => data.readUIntBE((y * width + x) * 4, 3)

// Where the first MARKER_PX square of one color stands, or null.
/** @param {Picture} picture @param {number} color */
export function findMarker (picture, color) {
  const whole = (x, y) => {
    for (let i = 0; i < MARKER_PX * MARKER_PX; i++) if (colorAt(picture, x + i % MARKER_PX, y + Math.floor(i / MARKER_PX)) !== color) return false
    return true
  }
  for (let y = 0; y + MARKER_PX <= picture.height; y++) for (let x = 0; x + MARKER_PX <= picture.width; x++) if (whole(x, y)) return { x, y }
  return null
}

// Room for the 1200x900 page and the browser's own bars around it.
const SCREEN = '1400x1100x24'

const hasXvfb = () => (process.env.PATH ?? '').split(delimiter).some((folder) => existsSync(join(folder, 'Xvfb')))

// How far a channel may differ, and how many pixels, before two pictures are not the same: an edge smoothed another way is neither.
const STEP = 12
const FEW_PIXELS = 10

// How many pixels the page painted anew shows otherwise, 0 for a few: what the browser had left on the screen.
/** @param {Picture} removed @param {Picture} repainted */
export function pixelsLeft (removed, repainted) {
  const count = pixelsDiffering(removed, repainted, STEP)
  return count > FEW_PIXELS ? count : 0
}

// Why the window pictures are not taken in this run, or false. LIVE_WINDOW=0 leaves them out (a pull request's run); LIVE_WINDOW=1, the watch's, takes them whatever this machine has, so a missing Xvfb is a red night and no skip.
/** @param {NodeJS.ProcessEnv} env @param {() => boolean} [installed] @returns {string | false} */
export function windowSkip (env, installed = hasXvfb) {
  if (env.LIVE_WINDOW === '0') return 'LIVE_WINDOW=0: the window pictures run in the nightly watch'
  return env.LIVE_WINDOW !== '1' && !installed() && 'no virtual screen: Xvfb is not installed'
}

// Xvfb on this display, once it takes windows; null when another server has the display.
// The number is asked for by name: left to choose one itself, Xvfb refuses a machine whose /tmp/.X11-unix it cannot write, as WSL's.
/** @param {string} display @param {string} folder */
const screenOn = (display, folder) => new Promise((resolve, reject) => {
  // `setpriv` stops it when this process is gone, a killed one too, which runs no `after` hook.
  const server = spawn('setpriv', ['--pdeathsig', 'TERM', 'Xvfb', display, '-displayfd', '3', '-screen', '0', SCREEN, '-nocursor', '-nolisten', 'tcp', '-fbdir', folder], { stdio: ['ignore', 'ignore', 'pipe', 'pipe'] })
  let said = ''
  server.stderr.on('data', (text) => { said += text })
  server.on('error', reject)
  server.on('close', (code) => /already (?:running|active)/.test(said) ? resolve(null) : reject(new Error(`Xvfb ended with ${code}: ${said}`)))
  server.stdio[3].once('data', () => resolve(server))
})

// Starts Xvfb. Its screen is a file in `folder` it writes as the browser paints, so a picture is a read of that file and needs no other program.
/** @param {string} folder */
async function startScreen (folder) {
  // Files that run side by side start at numbers of their own, past those a desktop or `xvfb-run` takes.
  const first = 100 + process.pid % 10000
  for (let number = first; number < first + 20; number++) {
    const server = await screenOn(`:${number}`, folder)
    if (server) return { display: `:${number}`, stop: () => { server.kill() } }
  }
  throw new Error(`no free display from :${first} on`)
}

// `useBrowser` with its window on a virtual screen, and `screen(rect)`, which reads that screen. Call at the top of a test file. Where `windowSkip` gives a reason nothing starts, and the suite takes `skip` as its own.
export function useWindow () {
  const skip = windowSkip(process.env)
  if (skip) return { skip }
  // The desktop's own display is taken out, so the window can only open on the virtual one.
  const { WAYLAND_DISPLAY, DISPLAY, ...env } = process.env
  const folder = mkdtempSync(join(tmpdir(), 'live-window-'))
  let stop
  const browser = useBrowser(async () => {
    const started = await startScreen(folder)
    stop = started.stop
    return { headless: false, env: { ...env, DISPLAY: started.display } }
  })
  after(() => {
    stop?.()
    rmSync(folder, { recursive: true, force: true })
  })
  return { skip, browser, screen: (/** @type {Rect} */ rect) => readXwd(readFileSync(join(folder, 'Xvfb_screen0')), rect) }
}

// The window of `p`. A small square in the page's corner, outside the board, says when the browser has painted: it changes color after the change under test, so once the new color is on the screen
// the browser has painted that change too, or never will of itself.
/** @param {Page} p @param {(rect?: Rect) => Picture} screen */
export async function windowOf (p, screen) {
  let turn = 0
  await p.evaluate((size) => {
    const marker = Object.assign(document.createElement('div'), { id: 'live-window-marker' })
    marker.style.cssText = `position: fixed; left: 0; top: 0; width: ${size}px; height: ${size}px; z-index: 2147483647; pointer-events: none;`
    // Beside <body>, which `repaint` hides.
    document.documentElement.append(marker)
  }, MARKER_PX)
  const flip = async () => {
    const color = MARKER_COLORS[++turn % MARKER_COLORS.length]
    await p.evaluate((css) => { document.getElementById('live-window-marker').style.background = css }, `#${color.toString(16).padStart(6, '0')}`)
    return color
  }
  const first = await flip()
  const corner = await readUntil(() => findMarker(screen(), first), (at) => at !== null)
  const painted = async () => {
    const color = await flip()
    await readUntil(() => colorAt(screen({ ...corner, width: MARKER_PX, height: MARKER_PX }), MARKER_PX - 1, MARKER_PX - 1), (seen) => seen === color, SETTLE_MS, PAINT_POLL_MS)
  }
  return {
    painted,
    // Every box of the page is made and painted anew.
    repaint: async () => {
      await p.evaluate(() => {
        document.body.style.display = 'none'
        document.body.getBoundingClientRect()
        document.body.style.display = ''
      })
      await painted()
    },
    /** @param {Rect} rect in the page's pixels */
    picture: ({ x, y, width, height }) => screen({ x: corner.x + x, y: corner.y + y, width, height })
  }
}
