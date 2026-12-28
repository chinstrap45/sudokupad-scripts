// Not a check itself. The Tampermonkey test installs each script from raw.githubusercontent.com, which now and then answers 503 for a
// moment (#2189). A file that answers 429 or 5xx, or whose connection drops, is asked for again after a growing pause; any other answer is
// the answer. Past the last try the failure is an `Outage` naming the host, so the test can say the script was not run for that reason.

import { setTimeout as wait } from 'node:timers/promises'

// The pause before each new ask: six tries in all, about half a minute of waiting at most.
export const RETRY_PAUSES_MS = [1000, 2000, 4000, 8000, 16000]

export class Outage extends Error {
  /** @param {string} host @param {string} last what the last try came to @param {number} tries */
  constructor (host, last, tries) {
    super(`${host} is out: ${last}, after ${tries} tries`)
    this.name = 'Outage'
    this.host = host
  }
}

/** @param {number} status */
const refused = (status) => status === 429 || status >= 500

/**
 * @param {string} url
 * @param {RequestInit} [init]
 * @param {{ fetch?: (url: string, init?: RequestInit) => Promise<Pick<Response, 'status' | 'ok' | 'text'>>, sleep?: (ms: number) => Promise<unknown>, pauses?: number[] }} [seams] a test's answers and clock
 * @returns {Promise<Pick<Response, 'status' | 'ok' | 'text'>>}
 */
export async function fetchRetrying (url, init, { fetch = globalThis.fetch, sleep = wait, pauses = RETRY_PAUSES_MS } = {}) {
  let last = ''
  for (let i = 0; i <= pauses.length; i++) {
    if (i > 0) await sleep(pauses[i - 1])
    try {
      const response = await fetch(url, init)
      if (!refused(response.status)) return response
      last = `answered ${response.status}`
    } catch (e) {
      last = `connection failed (${e instanceof Error ? e.message : e})`
    }
  }
  throw new Outage(new URL(url).host, last, pauses.length + 1)
}
