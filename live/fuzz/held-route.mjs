// A route still in flight, for `close.live.mjs` and `close-child.mjs`.

// Routes `pattern` on `target` (a page or a context) to a handler that holds its request until `release()`. Like Playwright's recording router, it then asks
// the page for the request's headers before it answers with `method`: the call that rejects once the page has gone. `inFlight` resolves when a request is held.
export async function holdRoute (target, pattern, method = 'abort') {
  let release, entered
  const released = new Promise((resolve) => { release = resolve })
  const inFlight = new Promise((resolve) => { entered = resolve })
  await target.route(pattern, async (route) => {
    entered()
    await released
    await route.request().headersArray()
    await route[method]()
  })
  return { release, inFlight }
}
