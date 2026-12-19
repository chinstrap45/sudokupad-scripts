import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { dropReasons, HISTORY_TITLE, DROP_TITLE, lastScore, mergeParts, publishScore, scoreOf, shardPlants } from './score.mjs'

const outcome = (file, family, verdict, runs = []) => ({ mutant: { file, family }, verdict, runs })
const score = ({ caught = 2, missed = 8, plantCatches = 40, hunts = 70 } = {}) => ({
  scripts: { 'a.user.js': { relational: { caught, missed, unreachable: 3, 'load-error': 1 } } },
  plants: { caught: plantCatches, hunts }
})

test('a score counts each script and family by verdict, and the plant hunts that caught', () => {
  const mutants = [outcome('a.user.js', 'relational', 'caught'), outcome('a.user.js', 'relational', 'missed'), outcome('a.user.js', 'deletion', 'load-error'), outcome('b.user.js', 'deletion', 'unreachable')]
  assert.deepEqual(scoreOf({ outcomes: mutants, plantRuns: [{ caught: true }, { caught: false }, { caught: true }] }), {
    scripts: {
      'a.user.js': { relational: { caught: 1, missed: 1, unreachable: 0, 'load-error': 0 }, deletion: { caught: 0, missed: 0, unreachable: 0, 'load-error': 1 } },
      'b.user.js': { deletion: { caught: 0, missed: 0, unreachable: 1, 'load-error': 0 } }
    },
    plants: { caught: 2, hunts: 3 }
  })
})

describe('the drop decision', () => {
  test('no earlier score and plants at half or more is no drop', () => {
    assert.deepEqual(dropReasons(score({ plantCatches: 30, hunts: 60 }), null), [])
  })

  test('planted-bug catches under half are a drop, 29 of 60', () => {
    assert.match(dropReasons(score({ plantCatches: 29, hunts: 60 }), null).join(), /29 of 60/)
  })

  test('a caught share of fuzzed mutants below the last score is a drop; unreachable and load errors are not fuzzed', () => {
    assert.match(dropReasons(score({ caught: 1, missed: 9 }), score({ caught: 2, missed: 8 })).join(), /1 of 10 .*2 of 10/)
    assert.deepEqual(dropReasons(score({ caught: 2, missed: 8 }), score({ caught: 1, missed: 4 })), [])
    assert.deepEqual(dropReasons(score({ caught: 3, missed: 7 }), score({ caught: 2, missed: 8 })), [])
  })
})

test('a score in which no mutant was fuzzed or no plant hunted is broken, not a score', () => {
  assert.throws(() => dropReasons(score({ caught: 0, missed: 0 }), null), /no mutant/)
  assert.throws(() => dropReasons(score({ plantCatches: 0, hunts: 0 }), null), /no planted bug/)
})

describe('the parts of one run', () => {
  const files = ['a.user.js', 'b.user.js']
  const mutants = (file) => ({ kind: 'mutants', files: [file], outcomes: [outcome(file, 'deletion', 'missed')] })
  const plants = (ids) => ({ kind: 'plants', runs: ids.map((plant) => ({ plant, caught: true })) })
  const want = { files, plantIds: ['p', 'q'] }

  test('every script and every plant makes a whole run', () => {
    const merged = mergeParts([mutants('a.user.js'), plants(['q']), mutants('b.user.js'), plants(['p'])], want)
    assert.equal(merged.outcomes.length, 2)
    assert.equal(merged.plantRuns.length, 2)
  })

  test('a missing script or plant throws, naming it, so a part of a run is never recorded as a score', () => {
    assert.throws(() => mergeParts([mutants('a.user.js'), plants(['p', 'q'])], want), /b\.user\.js/)
    assert.throws(() => mergeParts([mutants('a.user.js'), mutants('b.user.js'), plants(['p'])], want), /\bq\b/)
  })

  test('the shards of the plants cover each plant once', () => {
    const all = ['a', 'b', 'c', 'd', 'e']
    assert.deepEqual([...shardPlants(all, '1/2'), ...shardPlants(all, '2/2')].sort(), all)
    for (const bad of ['0/2', '3/2', '2', 'a/b']) assert.throws(() => shardPlants(all, bad), /--shard/)
  })
})

// A fake gh: it keeps the issues and comments it is given, so a test reads what a run left behind.
function fakeGh ({ issues = [], comments = {} } = {}) {
  const calls = []
  /** @param {string} command @param {string[]} args @param {{ input?: string }} [options] */
  const runner = async (command, args, { input } = {}) => {
    calls.push({ args, input })
    const [group, verb] = args
    if (group === 'api') {
      const number = /issues\/(\d+)\/comments/.exec(args[1])[1]
      return { ok: true, output: JSON.stringify([comments[number] ?? []]) }
    }
    if (group === 'issue' && verb === 'list') {
      if (args.includes('--author')) return { ok: true, output: JSON.stringify(issues.filter((i) => i.bot)) }
      return { ok: true, output: issues.filter((i) => i.open).map((i) => `${i.number}\t${i.title}`).join('\n') }
    }
    if (group === 'issue' && verb === 'create') {
      const number = 100 + issues.length
      const title = args[args.indexOf('--title') + 1]
      issues.push({ number, title, open: true, bot: true })
      return { ok: true, output: `https://github.com/o/r/issues/${number}\n` }
    }
    if (group === 'issue' && verb === 'comment') (comments[args[2]] ??= []).push({ user: { login: 'github-actions[bot]' }, body: input })
    if (group === 'issue' && verb === 'close') issues.find((i) => String(i.number) === args[2]).open = false
    return { ok: true, output: '' }
  }
  const of = (verb) => calls.filter((c) => c.args[0] === 'issue' && c.args[1] === verb)
  return { runner, issues, comments, of }
}

describe('publishing a score', () => {
  const publish = (gh, current) => publishScore(current, { runUrl: 'https://run', sha: 'abc', report: 'TABLES' }, gh.runner)
  const titles = (gh) => gh.of('create').map((c) => c.args[c.args.indexOf('--title') + 1])

  test('the first run makes a closed history issue and records its score where the next run reads it', async () => {
    const gh = fakeGh()
    await publish(gh, score())
    assert.deepEqual(titles(gh), [HISTORY_TITLE])
    assert.equal(gh.issues[0].open, false)
    assert.deepEqual(await lastScore(gh.runner), score())
  })

  test('a drop files one bug issue, and the next drop comments on it while it is open', async () => {
    const gh = fakeGh()
    await publish(gh, score({ caught: 5, missed: 5 }))
    await publish(gh, score({ caught: 4, missed: 6 }))
    assert.deepEqual(titles(gh), [HISTORY_TITLE, DROP_TITLE])
    const filed = gh.of('create')[1]
    assert.equal(filed.args[filed.args.indexOf('--label') + 1], 'bug,needs-info')
    assert.match(filed.input, /4 of 10/)
    await publish(gh, score({ caught: 3, missed: 7 }))
    assert.deepEqual(titles(gh), [HISTORY_TITLE, DROP_TITLE])
    const drop = gh.issues.find((i) => i.title === DROP_TITLE)
    assert.match(gh.comments[drop.number][0].body, /3 of 10/)
  })

  test('a run with no drop files and comments nothing beyond its history entry', async () => {
    const gh = fakeGh()
    await publish(gh, score())
    await publish(gh, score())
    assert.deepEqual(titles(gh), [HISTORY_TITLE])
    assert.equal(gh.of('comment').length, 2)
  })

  test('a score another account wrote on the public history issue is not read', async () => {
    const gh = fakeGh()
    await publish(gh, score())
    gh.comments[100].push({ user: { login: 'stranger' }, body: gh.comments[100][0].body.replace('"caught":2', '"caught":9') })
    assert.deepEqual(await lastScore(gh.runner), score())
  })

  test('a failed gh call throws, so a run never passes with nothing recorded', async () => {
    await assert.rejects(publishScore(score(), { report: '' }, async () => ({ ok: false, output: '' })), /gh/)
  })
})
