// `open` (a fuzz's `openTarget`) with every target it gives tracked until its `close` has finished, or until the open fails. The fuzz's time limit returns while the list
// it was running still goes on: `allClosed` resolves once every page asked for so far is closed.
export function trackClosing (open) {
  const closing = []
  return {
    async open (...args) {
      let closed
      // Counted from the call, so `allClosed` also waits for a page still opening.
      closing.push(new Promise((resolve) => { closed = resolve }))
      let target
      try {
        target = await open(...args)
      } catch (error) {
        closed()
        throw error
      }
      const close = target.close
      target.close = async () => {
        try {
          await close()
        } finally {
          closed()
        }
      }
      return target
    },
    allClosed: () => Promise.all(closing)
  }
}
