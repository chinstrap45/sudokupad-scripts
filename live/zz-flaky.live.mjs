import { test } from 'node:test'
import { existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
test('throwaway: fails once, then passes', () => {
  const mark = `${tmpdir()}/zz-flaky`
  if (existsSync(mark)) return
  writeFileSync(mark, '')
  throw new Error('flaky on purpose')
})
