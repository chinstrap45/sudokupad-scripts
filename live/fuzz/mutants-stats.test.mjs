import assert from 'node:assert/strict'
import { describe, mock, test } from 'node:test'
import { mutantLoadProblem, mutantTables, mutantVerdict, outcomeOf, wrongMark } from './mutants-stats.mjs'
import { TIMED_OUT } from './time-limit.mjs'

const run = (caught, seconds, reached) => ({ caught, seconds, reached })

test('a mutant any seed caught is caught, even if another seed missed it', () => {
  assert.equal(mutantVerdict([run(false, 30, true), run(true, 4)]), 'caught')
})

test('a mutant no hunt ran the code of is unreachable, and one a hunt did run is missed', () => {
  assert.equal(mutantVerdict([run(false, 30, false), run(false, 30, false)]), 'unreachable')
  assert.equal(mutantVerdict([run(false, 30, false), run(false, 30, true)]), 'missed')
  assert.equal(mutantVerdict([run(false, 30)]), 'missed')
})

test('an invisible mutant no seed caught is invisible, whether or not a hunt ran it, and a catch or a load error outranks the marking', () => {
  assert.equal(mutantVerdict([run(false, 30, true)], { invisible: true }), 'invisible')
  assert.equal(mutantVerdict([run(false, 30, false)], { invisible: true }), 'invisible')
  assert.equal(mutantVerdict([run(false, 30, true), run(true, 4)], { invisible: true }), 'caught')
  assert.equal(mutantVerdict([], { loadError: true, invisible: true }), 'load-error')
})

test('a mutant no seed caught with a run past its time limit is timed out, and so is one whose load check was', () => {
  const timedOut = { ...run(false, 30), timedOut: true }
  assert.equal(mutantVerdict([run(false, 30, false), timedOut]), 'timed-out')
  assert.equal(mutantVerdict([timedOut, timedOut]), 'timed-out')
  // A seed that ran the code and finished is a miss, whatever another seed did.
  assert.equal(mutantVerdict([run(false, 30, true), timedOut]), 'missed')
  assert.equal(mutantVerdict([timedOut], { invisible: true }), 'timed-out')
  assert.equal(mutantVerdict([timedOut, run(true, 4)]), 'caught')
  assert.equal(mutantVerdict([], { timedOut: true }), 'timed-out')
})

test('an outcome takes its verdict from the mutant\'s own marking', () => {
  assert.equal(outcomeOf({ file: 'a.user.js', family: 'deletion', invisible: 'rel' }, [run(false, 30, true)]).verdict, 'invisible')
  assert.equal(outcomeOf({ file: 'a.user.js', family: 'deletion' }, [run(false, 30, true)]).verdict, 'missed')
})

test('a marking is called wrong only by a catch of a marked mutant that replays', () => {
  const marked = { id: 'm1', invisible: 'rel' }
  assert.match(wrongMark(marked, [run(true, 4)]), /m1.*\(rel\) is wrong/)
  assert.equal(wrongMark(marked, [{ ...run(true, 4), replayed: false }]), null)
  assert.equal(wrongMark(marked, [run(false, 30, true)]), null)
  assert.equal(wrongMark({ id: 'm2' }, [run(true, 4)]), null)
})

test('a mutant that crashed at load is a load error whatever its runs', () => {
  assert.equal(mutantVerdict([], { loadError: true }), 'load-error')
})

test('mutantTables gives each script a table of families, a total, and a median over the fuzzed mutants only, and names a script with no mutant', () => {
  const o = (file, family, verdict, runs) => ({ mutant: { file, family }, verdict, runs })
  const lines = mutantTables([
    o('a.user.js', 'relational', 'caught', [run(true, 4), run(false, 30, true)]),
    o('a.user.js', 'relational', 'missed', [run(false, 30, true), run(false, 30, true)]),
    o('a.user.js', 'deletion', 'unreachable', [run(false, 30, false), run(false, 30, false)]),
    o('a.user.js', 'deletion', 'load-error', []),
    o('a.user.js', 'deletion', 'invisible', [run(false, 30, true), run(false, 30, true)]),
    o('a.user.js', 'deletion', 'timed-out', [{ ...run(false, 30), timedOut: true }, run(false, 30, false)]),
    o('b.user.js', 'conditional', 'caught', [{ ...run(true, 2), timedOut: true }]),
    o('b.user.js', 'conditional', 'caught', [run(true, 2), run(true, 6)])
  ], { files: ['a.user.js', 'b.user.js', 'c.user.js'], families: ['relational', 'conditional', 'deletion'], budget: 30 })
  assert.deepEqual(lines, [
    'a.user.js',
    'family      mutants  caught  missed  invisible  unreachable  load-error  timed-out  seeds caught  median',
    '----------  -------  ------  ------  ---------  -----------  ----------  ---------  ------------  ------',
    'relational  2        1       1       0          0            0           0          1/4           > 30 s',
    'deletion    4        0       0       1          1            1           1          -             -',
    'total       6        1       1       1          1            1           1          1/4           > 30 s',
    '1 sweep runs timed out',
    '',
    'b.user.js',
    'family       mutants  caught  missed  invisible  unreachable  load-error  timed-out  seeds caught  median',
    '-----------  -------  ------  ------  ---------  -----------  ----------  ---------  ------------  ------',
    'conditional  2        2       0       0          0            0           0          3/3           2 s',
    'total        2        2       0       0          0            0           0          3/3           2 s',
    '',
    'c.user.js: no mutants sampled',
    ''
  ])
})

describe('mutantLoadProblem', () => {
  const PLANT = { id: 'm1' }
  const page = (errors = []) => ({ snapshot: async () => ({ errors, notices: [] }), close: async () => {} })
  // A fake `openTarget` that opens the page `mutated` gives (or throws) with the plant, and the one `unmutated` gives without it, recording the options of every open.
  /** @param {() => any} mutated @param {() => any} [unmutated] */
  const opener = (mutated, unmutated = () => page()) => {
    const opened = []
    const open = async (options) => {
      opened.push(options)
      return options.plant ? mutated() : unmutated()
    }
    return Object.assign(open, { opened })
  }
  const boom = (message) => () => { throw new Error(message) }

  test('a mutant whose page loads clean has no problem, and no control is opened', async () => {
    const open = opener(() => page())
    assert.equal(await mutantLoadProblem(open, PLANT), null)
    assert.deepEqual(open.opened, [{ plant: PLANT }])
  })

  test('a crash signal the unmutated page does not show is the problem, as one line', async () => {
    const open = opener(() => page(['boom']))
    assert.equal(await mutantLoadProblem(open, PLANT), 'page error or console error: boom')
    assert.deepEqual(open.opened, [{ plant: PLANT }, {}])
  })

  test('of several crash signals, the first one the unmutated page does not show is the problem', async () => {
    const open = opener(() => page(['shared', 'own']), () => page(['shared']))
    assert.equal(await mutantLoadProblem(open, PLANT), 'page error or console error: own')
  })

  test('crash signals the unmutated page shows too are the harness crashing: it throws and is not a load error of the mutant', async () => {
    const open = opener(() => page(['release noise']), () => page(['release noise']))
    await assert.rejects(mutantLoadProblem(open, PLANT), /harness failure.*same crash signals.*release noise/)
  })

  test('a mutant that fails to open, while the unmutated scripts open, is a load error with its own message', async () => {
    const open = opener(boom('no free cells'))
    assert.equal(await mutantLoadProblem(open, PLANT), 'no free cells')
    assert.deepEqual(open.opened, [{ plant: PLANT }, {}])
  })

  const unreadable = (closed) => ({ snapshot: async () => { throw new Error('no mode in its title') }, close: async () => { closed.push('mutant closed') } })

  test('a mutant whose page cannot be read is a load error with the read\'s message: its page is closed and the unmutated scripts are read', async () => {
    const calls = []
    const control = { snapshot: async () => { calls.push('control read'); return { errors: [], notices: [] } }, close: async () => { calls.push('control closed') } }
    const open = opener(() => unreadable(calls), () => control)
    assert.equal(await mutantLoadProblem(open, PLANT), 'no mode in its title')
    assert.deepEqual(open.opened, [{ plant: PLANT }, {}])
    assert.deepEqual(calls, ['mutant closed', 'control read', 'control closed'])
  })

  test('unmutated scripts whose page cannot be read either are the harness\'s failure', async () => {
    const open = opener(() => unreadable([]), () => unreadable([]))
    await assert.rejects(mutantLoadProblem(open, PLANT), /harness failure.*no mode in its title/)
  })

  test('whatever is thrown, opening or reading the mutant\'s page, comes back as a non-empty load error', async () => {
    for (const [thrown, message] of [[new Error(''), 'Error'], ['boom', 'boom'], [undefined, 'threw no value']]) {
      const fail = async () => { throw thrown }
      assert.equal(await mutantLoadProblem(opener(fail), PLANT), message)
      assert.equal(await mutantLoadProblem(opener(() => ({ ...page(), snapshot: fail })), PLANT), message)
    }
  })

  const never = () => new Promise(() => {})
  const stuck = { snapshot: never, close: never }

  test('a mutant whose page never opens is timed out, after the unmutated scripts open', async () => {
    const open = opener(never)
    assert.equal(await mutantLoadProblem(open, PLANT, { limitMs: 50 }), TIMED_OUT)
    assert.deepEqual(open.opened, [{ plant: PLANT }, {}])
  })

  test('a mutant whose page opens and never answers is timed out, even when it does not close either', async () => {
    assert.equal(await mutantLoadProblem(opener(() => stuck), PLANT, { limitMs: 50 }), TIMED_OUT)
  })

  test('a mutant whose page cannot be read and never closes is timed out', async () => {
    assert.equal(await mutantLoadProblem(opener(() => ({ ...unreadable([]), close: never })), PLANT, { limitMs: 50 }), TIMED_OUT)
  })

  test('a mutant whose page answers but never closes is timed out', async () => {
    assert.equal(await mutantLoadProblem(opener(() => ({ ...page(), close: never })), PLANT, { limitMs: 50 }), TIMED_OUT)
  })

  test('a mutant whose crashed page cannot be read and cannot be closed is a load error, not a harness failure', async () => {
    const crashed = { snapshot: async () => { throw new Error('Target crashed') }, close: async () => { throw new Error('Target crashed') } }
    assert.equal(await mutantLoadProblem(opener(() => crashed), PLANT), 'Target crashed')
  })

  test('a mutant whose page was read but cannot be closed is timed out', async () => {
    const closeFails = { ...page(), close: async () => { throw new Error('Target crashed') } }
    assert.equal(await mutantLoadProblem(opener(() => closeFails), PLANT), TIMED_OUT)
  })

  test('a page that does not close gets the close limit, not the load limit', async () => {
    const started = Date.now()
    assert.equal(await mutantLoadProblem(opener(() => ({ ...page(), close: never })), PLANT, { limitMs: 5000, closeLimitMs: 50 }), TIMED_OUT)
    assert.ok(Date.now() - started < 2000)
  })

  test('a page that does not close is given ten seconds by default, whatever the load limit', async () => {
    mock.timers.enable({ apis: ['setTimeout'] })
    try {
      let settled = false
      const run = mutantLoadProblem(opener(() => ({ ...page(), close: never })), PLANT, { limitMs: 120000 }).then((v) => { settled = true; return v })
      for (let i = 0; i < 20; i++) await Promise.resolve()
      mock.timers.tick(9999)
      for (let i = 0; i < 20; i++) await Promise.resolve()
      assert.equal(settled, false)
      mock.timers.tick(1)
      assert.equal(await run, TIMED_OUT)
    } finally {
      mock.timers.reset()
    }
  })

  test('a timed-out mutant restarts the browser before the control opens', async () => {
    const events = []
    const open = async (options) => {
      events.push(options.plant ? 'mutant' : 'control')
      return options.plant ? { snapshot: never, close: never } : page()
    }
    const problem = await mutantLoadProblem(open, PLANT, { limitMs: 50, onTimeout: () => { events.push('restart') } })
    assert.equal(problem, TIMED_OUT)
    assert.deepEqual(events, ['mutant', 'restart', 'control'])
  })

  test('an unmutated page that opens and never answers, when the mutant has a crash signal, is the harness\'s failure', async () => {
    await assert.rejects(mutantLoadProblem(opener(() => page(['own']), () => ({ ...page(), snapshot: never })), PLANT, { limitMs: 50 }), /unmutated scripts timed out/)
  })

  test('unmutated scripts that never open are the harness\'s failure, not a timed-out mutant', async () => {
    await assert.rejects(mutantLoadProblem(opener(never, never), PLANT, { limitMs: 50 }), /harness failure.*timed out/)
  })

  test('a failure to open the unmutated scripts share is the harness crashing: it throws and is not a load error of the mutant', async () => {
    await assert.rejects(mutantLoadProblem(opener(boom('browser closed'), boom('browser closed')), PLANT), /harness failure.*browser closed/)
  })
})
