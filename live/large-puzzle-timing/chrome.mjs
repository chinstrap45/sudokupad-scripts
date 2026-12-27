// A Chrome of the run's own, driven over its debugging port. Runs under Windows' node, where no package is installed: Node's own modules only.
/* global WebSocket */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const START_MS = 30000
const CLOSE_MS = 10000
/** @param {number} ms */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// No first-run pages over the puzzle, no slowing down of a window that something covers, and the window size the figures of docs/research/large-puzzle-speed.md were taken in.
const FLAGS = ['--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--hide-crash-restore-bubble', '--disable-sync',
  '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  '--window-position=0,0', '--window-size=2048,1112']
// What a script logs when it turns a feature off (lib/sudokupad.js). Such a script does less, so its times are not its own.
// The function of the page that hands over a freeze (progress.mjs).
const FREEZE_BINDING = '__froze'
// How often the page's functions are sampled, in microseconds: fine enough for a freeze of 2 s, and light over the minutes a set takes.
const SAMPLE_US = 5000
const SKIP_LINE = / skipped because SudokuPad (?:has no|changed)/

/** @param {string} profile */
async function debuggerAddress (profile, exited) {
  // Chrome writes the port it took and its debugger's path here, so the run never talks to a Chrome that was open before.
  const file = join(profile, 'DevToolsActivePort')
  for (const start = Date.now(); Date.now() - start < START_MS; await sleep(100)) {
    if (exited()) throw new Error('Chrome closed as it started')
    const [port, path] = existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []
    if (path) return `ws://127.0.0.1:${port}${path}`
  }
  throw new Error('Chrome opened no debugging port')
}

/** @typedef {(method: string, params?: Record<string, unknown>, sessionId?: string) => Promise<any>} Send */
/** @typedef {{ send: Send, on: (listener: (message: any) => void) => () => void, close: () => void, closed: () => boolean }} Connection */

/** @param {string} address @returns {Promise<Connection>} */
async function connect (address) {
  const socket = new WebSocket(address)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', () => reject(new Error('no answer from Chrome\'s debugging port')), { once: true })
  })
  let last = 0
  let closed = false
  const waiting = new Map()
  const listeners = new Set()
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    const answer = waiting.get(message.id)
    if (!answer) return listeners.forEach((listener) => listener(message))
    waiting.delete(message.id)
    if (message.error) answer.reject(new Error(message.error.message))
    else answer.resolve(message.result)
  })
  socket.addEventListener('close', () => {
    closed = true
    for (const { reject } of waiting.values()) reject(new Error('Chrome closed'))
    waiting.clear()
  })
  return {
    send: (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      if (closed) return reject(new Error('Chrome closed'))
      waiting.set(++last, { resolve, reject })
      socket.send(JSON.stringify({ id: last, method, params, sessionId }))
    }),
    on: (listener) => { listeners.add(listener); return () => listeners.delete(listener) },
    close: () => socket.close(),
    closed: () => closed
  }
}

/** @param {{ path: string, profile: string, headless: boolean }} options */
export async function startChrome ({ path, profile, headless }) {
  rmSync(join(profile, 'DevToolsActivePort'), { force: true })
  const child = spawn(path, [`--user-data-dir=${profile}`, ...FLAGS, ...(headless ? ['--headless=new'] : []), 'about:blank'], { stdio: 'ignore' })
  let gone = false
  const exited = new Promise((resolve) => { for (const event of ['exit', 'error']) child.once(event, () => { gone = true; resolve(undefined) }) })
  const kill = () => { child.kill('SIGKILL') }
  // The last resort, when this process ends without a call of `stop`.
  process.once('exit', kill)
  /** @type {Connection | undefined} */
  let connection
  // Asked to close first, so Chrome ends its own children; one that does not answer is killed by its id.
  const stop = async () => {
    connection?.send('Browser.close').catch(() => {}) // the exit is what counts
    await Promise.race([exited, sleep(connection ? CLOSE_MS : 0)])
    if (!gone) kill()
    await exited
    connection?.close()
    process.off('exit', kill)
  }
  try {
    connection = await connect(await debuggerAddress(profile, () => gone))
    const { product } = await connection.send('Browser.getVersion')
    return { stop, product, closed: () => gone || connection.closed(), openTab: () => openTab(connection) }
  } catch (error) {
    await stop()
    throw error
  }
}

/** @typedef {Awaited<ReturnType<typeof startChrome>>} Chrome */
/** @typedef {Awaited<ReturnType<typeof openTab>>} Tab */

/** @param {Connection} connection */
async function openTab ({ send: sendTo, on }) {
  const { targetId } = await sendTo('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await sendTo('Target.attachToTarget', { targetId, flatten: true })
  /** @type {(method: string, params?: Record<string, unknown>) => Promise<any>} */
  const send = (method, params) => sendTo(method, params, sessionId)
  /** @type {string[]} */
  const errors = []
  /** @type {import('./limits.mjs').Watched['freezes']} */
  const freezes = []
  const offs = [on((message) => {
    if (message.sessionId !== sessionId) return
    if (message.method === 'Runtime.bindingCalled' && message.params.name === FREEZE_BINDING) freezes.push(JSON.parse(message.params.payload))
    if (message.method === 'Runtime.consoleAPICalled') {
      const said = message.params.args.map(({ value, description }) => String(value ?? description)).join(' ').split('\n')[0]
      if (SKIP_LINE.test(said)) errors.push(said)
    }
    if (message.method !== 'Runtime.exceptionThrown') return
    const { exception, text } = message.params.exceptionDetails
    // The first line alone: a stack names the page's address, which holds the puzzle's link.
    errors.push(String(exception?.description ?? exception?.className ?? text).split('\n')[0])
  })]
  for (const domain of ['Page', 'Runtime']) await send(`${domain}.enable`)
  await send('Runtime.addBinding', { name: FREEZE_BINDING })
  await send('Page.bringToFront')

  // Runs `fn` in the page with `arg`, both sent as text: it can use nothing of the module it is written in.
  /** @type {<A, R>(fn: (arg: A) => R, arg?: A) => Promise<Awaited<R>>} */
  const run = async (fn, arg) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: `(${fn})(${JSON.stringify(arg)})`, awaitPromise: true, returnByValue: true })
    if (exceptionDetails) throw new Error(String(exceptionDetails.exception?.description ?? exceptionDetails.text).split('\n')[0])
    return result.value
  }
  /** @type {(type: string, x: number, y: number, more?: Record<string, unknown>) => Promise<any>} */
  const mouse = (type, x, y, more = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...more })
  const press = (x, y, button = 'left') => mouse('mousePressed', x, y, { button, buttons: button === 'left' ? 1 : 2, clickCount: 1 })
  const release = (x, y, button = 'left') => mouse('mouseReleased', x, y, { button, clickCount: 1 })
  return {
    run,
    errors,
    freezes,
    async startProfile () {
      await send('Profiler.enable')
      await send('Profiler.setSamplingInterval', { interval: SAMPLE_US })
      await send('Profiler.start')
    },
    /** @returns {Promise<import('./limits.mjs').Profile>} */
    stopProfile: async () => (await send('Profiler.stop')).profile,
    // Opens another tab over this one for the time of `use`.
    async hidden (/** @type {() => Promise<void>} */ use) {
      const over = await sendTo('Target.createTarget', { url: 'about:blank' })
      try { await use() } finally {
        await sendTo('Target.closeTarget', { targetId: over.targetId })
        await send('Page.bringToFront')
      }
    },
    mouse,
    press,
    release,
    goto: (/** @type {string} */ url) => send('Page.navigate', { url }),
    // `source` runs at the start of every later page of the tab, before the page's own scripts.
    atStart: (/** @type {string} */ source) => send('Page.addScriptToEvaluateOnNewDocument', { source }),
    // Answers a request whose address matches `pattern` with `body`, so it never leaves the machine.
    async answer (/** @type {string} */ pattern, /** @type {string} */ body) {
      offs.push(on((message) => {
        if (message.sessionId !== sessionId || message.method !== 'Fetch.requestPaused') return
        send('Fetch.fulfillRequest', { requestId: message.params.requestId, responseCode: 200, body: Buffer.from(body).toString('base64') }).catch(() => {}) // the page is gone
      }))
      await send('Fetch.enable', { patterns: [{ urlPattern: pattern }] })
    },
    async click (/** @type {number} */ x, /** @type {number} */ y) {
      await mouse('mouseMoved', x, y)
      await press(x, y)
      await release(x, y)
    },
    async key (/** @type {string} */ key, /** @type {string} */ code, /** @type {number} */ windowsVirtualKeyCode, /** @type {number} */ modifiers = 0) {
      const event = { key, code, windowsVirtualKeyCode, modifiers }
      await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event, text: modifiers ? undefined : key })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event })
    },
    async close () {
      for (const off of offs) off()
      await sendTo('Target.closeTarget', { targetId })
    }
  }
}
