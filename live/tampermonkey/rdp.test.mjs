import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { connectRdp } from './rdp.mjs'

const packet = (body) => {
  const json = JSON.stringify(body)
  return Buffer.from(`${Buffer.byteLength(json)}:${json}`)
}
const GREETING = { from: 'root', applicationType: 'browser' }
const portOf = (server) => /** @type {import('node:net').AddressInfo} */ (server.address()).port

// A fake debugging server: it greets, then hands `onRequest` each request with a `send` that writes raw bytes.
async function fakeServer (t, onRequest) {
  const sockets = []
  const server = createServer((socket) => {
    sockets.push(socket)
    // Each write leaves at once, so a split packet arrives split.
    socket.setNoDelay(true)
    const send = (bytes) => socket.write(bytes)
    send(packet(GREETING))
    let text = ''
    socket.on('data', (chunk) => {
      text += chunk
      let match
      while ((match = /^(\d+):/.exec(text)) && text.length >= match[0].length + Number(match[1])) {
        const end = match[0].length + Number(match[1])
        const request = JSON.parse(text.slice(match[0].length, end))
        text = text.slice(end)
        onRequest(request, send, socket)
      }
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)))
  const client = await connectRdp(portOf(server), { timeoutMs: 300 })
  t.after(() => {
    client.close()
    for (const socket of sockets) socket.destroy()
    server.close()
  })
  return client
}

test('a packet split across reads is parsed, inside its length and inside a multi-byte character', async (t) => {
  const client = await fakeServer(t, (request, send) => {
    const bytes = packet({ from: 'root', tabs: [{ actor: 'tab1', title: 'é ✓' }] })
    const inside = bytes.indexOf('é') + 1
    const cuts = [bytes.subarray(0, 1), bytes.subarray(1, inside), bytes.subarray(inside)]
    cuts.forEach((part, i) => setTimeout(() => send(part), i * 20))
  })
  assert.deepEqual(await client.listTabs(), [{ actor: 'tab1', title: 'é ✓' }])
})

test('two packets in one read are each parsed, and each reply goes to the request of its actor', async (t) => {
  const asked = []
  const client = await fakeServer(t, (request, send) => {
    asked.push(request)
    if (asked.length < 2) return
    // Answered in the other order, both in one write.
    send(Buffer.concat([packet({ from: 'b', value: 'for b' }), packet({ from: 'a', value: 'for a' })]))
  })
  const replies = await Promise.all([client.request('a', 'ping'), client.request('b', 'ping')])
  assert.deepEqual(replies.map((r) => r.value), ['for a', 'for b'])
})

test('an event is not taken for the reply to a request', async (t) => {
  const client = await fakeServer(t, (request, send) => {
    send(packet({ from: 'root', type: 'tabListChanged' }))
    send(packet({ from: 'root', tabs: [] }))
  })
  assert.deepEqual(await client.listTabs(), [])
})

test('an evaluationResult is matched by its resultID, even one that arrives with the reply', async (t) => {
  let n = 0
  const held = []
  const client = await fakeServer(t, (request, send) => {
    const resultID = `id-${++n}`
    held.push({ resultID, text: request.text })
    send(packet({ from: request.to, resultID }))
    if (held.length < 2) return
    send(Buffer.concat(held.reverse().map((h) => packet({ from: request.to, type: 'evaluationResult', resultID: h.resultID, result: JSON.stringify(h.text) }))))
  })
  const [a, b] = await Promise.all([client.evaluate('console1', 'first'), client.evaluate('console1', 'second')])
  assert.match(a, /first/)
  assert.match(b, /second/)
})

test('evaluate reads a long string whole, and a value that is not there as undefined', async (t) => {
  const long = JSON.stringify('x'.repeat(30))
  const client = await fakeServer(t, (request, send) => {
    if (request.type === 'substring') return send(packet({ from: request.to, substring: long.slice(request.start, request.end) }))
    send(packet({ from: request.to, resultID: request.text }))
    const result = request.text.includes('long') ? { type: 'longString', actor: 'str1', length: long.length, initial: long.slice(0, 5) } : { type: 'undefined' }
    send(packet({ from: request.to, type: 'evaluationResult', resultID: request.text, result }))
  })
  assert.equal(await client.evaluate('console1', 'long'), 'x'.repeat(30))
  assert.equal(await client.evaluate('console1', 'nothing'), undefined)
})

test('evaluate throws what the page threw', async (t) => {
  const client = await fakeServer(t, (request, send) => {
    send(packet({ from: request.to, resultID: 'r' }))
    send(packet({ from: request.to, type: 'evaluationResult', resultID: 'r', hasException: true, exceptionMessage: 'Error: no button' }))
  })
  await assert.rejects(client.evaluate('console1', 'x()'), /console1.*Error: no button/)
})

test('an error reply rejects the request, naming the actor', async (t) => {
  const client = await fakeServer(t, (request, send) => send(packet({ from: request.to, error: 'noSuchActor', message: 'gone' })))
  await assert.rejects(client.request('tab9', 'getTarget'), /tab9.*noSuchActor/)
})

test('a missing reply rejects with a timeout naming the actor, and its late reply is not taken by the next request', async (t) => {
  let n = 0
  const client = await fakeServer(t, (request, send) => {
    if (++n === 2) send(Buffer.concat([packet({ from: request.to, value: 'late' }), packet({ from: request.to, value: 'second' })]))
  })
  await assert.rejects(client.request('tab7', 'ping'), /timed out.*tab7/)
  assert.equal((await client.request('tab7', 'ping')).value, 'second')
})

test('a missing evaluationResult rejects with a timeout naming the actor', async (t) => {
  const client = await fakeServer(t, (request, send) => send(packet({ from: request.to, resultID: 'r' })))
  await assert.rejects(client.evaluate('console5', '1'), /timed out.*console5/)
})

test('a connection that drops rejects the request that waits', async (t) => {
  const client = await fakeServer(t, (request, send, socket) => socket.destroy())
  await assert.rejects(client.request('root', 'listTabs'), /closed/)
})

test('consoleActor asks the tab descriptor for its target', async (t) => {
  const client = await fakeServer(t, (request, send) => {
    assert.equal(request.type, 'getTarget')
    send(packet({ from: request.to, frame: { consoleActor: `${request.to}-console` } }))
  })
  assert.equal(await client.consoleActor('tab1'), 'tab1-console')
})

test('navigate asks the tab descriptor to go, without waiting for the load', async (t) => {
  const asked = []
  const client = await fakeServer(t, (request, send) => {
    asked.push(request)
    send(packet({ from: request.to }))
  })
  await client.navigate('tab1', 'moz-extension://u/options.html')
  assert.deepEqual(asked, [{ to: 'tab1', type: 'navigateTo', url: 'moz-extension://u/options.html', waitForLoad: false }])
})

test('connectRdp rejects when nothing listens', async () => {
  const server = createServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)))
  const port = portOf(server)
  await new Promise((resolve) => server.close(resolve))
  await assert.rejects(connectRdp(port, { timeoutMs: 300 }), /ECONNREFUSED/)
})
