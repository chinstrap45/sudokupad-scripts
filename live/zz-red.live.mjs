import { test } from 'node:test'
test('throwaway: always red', () => { throw new Error('red on purpose') })
