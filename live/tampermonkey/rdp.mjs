// A client for the little of Firefox's remote debugging protocol the Tampermonkey test needs: Playwright cannot reach a
// `moz-extension://` page, and this can (docs/adr/0014-firefox-tampermonkey-is-driven-over-remote-debugging.md). A packet is
// `<length>:<json>`, the length in bytes. A request names an actor in `to`; the reply names it in `from`, and an actor answers
// its requests in order. A packet with a `type` is an event, not a reply.

import { connect } from 'node:net'

const TIMEOUT_MS = 30000

/** @typedef {{ actor: string, url?: string, title?: string }} Tab a tab's descriptor, as `listTabs` gives it */
/** @typedef {{ resolve: (packet: any) => void, reject: (error: Error) => void, done?: boolean }} Waiter */

// Connects to the debugging server on 127.0.0.1:`port`. Each wait for a packet fails after `timeoutMs`.
/** @param {number} port @param {{ timeoutMs?: number }} [options] */
export async function connectRdp (port, { timeoutMs = TIMEOUT_MS } = {}) {
  /** @type {Map<string, Waiter[]>} the requests each actor has yet to answer, oldest first */
  const asked = new Map()
  /** @type {Map<string, Waiter>} the evaluations waiting, by resultID */
  const awaited = new Map()
  /** @type {Map<string, any>} results that arrived before anything waited for them */
  const early = new Map()
  /** @type {Error | undefined} */
  let lost

  const wait = (what, register) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { waiter.done = true; reject(new Error(`Firefox debugging: timed out after ${timeoutMs} ms waiting for ${what}`)) }, timeoutMs)
    /** @type {Waiter} */
    const waiter = {
      resolve: (packet) => { clearTimeout(timer); resolve(packet) },
      reject: (error) => { clearTimeout(timer); reject(error) }
    }
    register(waiter)
  })
  const queue = (actor, waiter) => asked.set(actor, [...asked.get(actor) ?? [], waiter])

  const take = (packet) => {
    if (packet.type === 'evaluationResult') {
      const waiter = awaited.get(packet.resultID)
      awaited.delete(packet.resultID)
      if (waiter) waiter.resolve(packet)
      else early.set(packet.resultID, packet)
    } else if (packet.type === undefined) {
      // A request that timed out stays in line, so its late reply is not taken for the next one's.
      asked.get(packet.from)?.shift()?.resolve(packet)
    }
  }
  const fail = (error) => {
    lost ??= error
    for (const waiter of [...asked.values()].flat().concat([...awaited.values()])) if (!waiter.done) waiter.reject(lost)
    asked.clear()
    awaited.clear()
  }

  const socket = connect(port, '127.0.0.1')
  let pending = Buffer.alloc(0)
  socket.on('data', (chunk) => {
    pending = Buffer.concat([pending, chunk])
    for (;;) {
      const colon = pending.indexOf(':')
      if (colon < 0) return
      const end = colon + 1 + Number(pending.toString('latin1', 0, colon))
      if (!Number.isInteger(end)) return socket.destroy(new Error('Firefox debugging: not a packet'))
      if (pending.length < end) return
      const packet = JSON.parse(pending.toString('utf8', colon + 1, end))
      pending = pending.subarray(end)
      take(packet)
    }
  })
  socket.on('error', fail)
  socket.on('close', () => fail(new Error('Firefox debugging: the connection closed')))
  // The server speaks first, as `root`.
  await wait('the greeting of root', (waiter) => queue('root', waiter)).catch((error) => { socket.destroy(); throw error })

  /** @param {string} to @param {string} type @param {object} [params] @returns {Promise<any>} */
  const request = async (to, type, params) => {
    if (lost) throw lost
    const reply = wait(`${type} from ${to}`, (waiter) => queue(to, waiter))
    const json = JSON.stringify({ to, type, ...params })
    socket.write(`${Buffer.byteLength(json)}:${json}`)
    const packet = await reply
    if (packet.error) throw new Error(`Firefox debugging: ${to} answered ${type} with ${packet.error}: ${packet.message}`)
    return packet
  }

  return {
    request,
    /** @returns {Promise<Tab[]>} */
    listTabs: async () => (await request('root', 'listTabs')).tabs,
    // The console actor of a tab, which `evaluate` takes.
    /** @param {string} tab a tab descriptor's actor */
    consoleActor: async (tab) => /** @type {string} */ ((await request(tab, 'getTarget')).frame.consoleActor),
    // Moves a tab to `url`, which may be a page a web page or Playwright cannot open, without waiting for it to load.
    /** @param {string} tab a tab descriptor's actor @param {string} url */
    navigate: async (tab, url) => { await request(tab, 'navigateTo', { url, waitForLoad: false }) },
    // The value of the JavaScript expression `expression` in that tab, carried as JSON.
    /** @param {string} consoleActor @param {string} expression @returns {Promise<any>} */
    async evaluate (consoleActor, expression) {
      const { resultID } = await request(consoleActor, 'evaluateJSAsync', { text: `JSON.stringify((${expression}))` })
      const event = early.get(resultID) ?? await wait(`the result of an evaluation in ${consoleActor}`, (waiter) => awaited.set(resultID, waiter))
      early.delete(resultID)
      if (event.hasException) throw new Error(`Firefox debugging: ${consoleActor} threw ${event.exceptionMessage}`)
      let { result } = event
      // A long string comes as a grip, read with a request of its own.
      if (result?.type === 'longString') result = (await request(result.actor, 'substring', { start: 0, end: result.length })).substring
      return typeof result === 'string' ? JSON.parse(result) : undefined
    },
    close: () => socket.destroy()
  }
}
