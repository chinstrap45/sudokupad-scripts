import test from 'node:test'
import assert from 'node:assert/strict'
import { CHANGES_PREFIX, INDEX_KEY, NOTES_PREFIX } from './note-keys.js'

// Every installed copy has saved under these names, so a change to one loses a solver's notes.
test('the note keys are the ones notes are saved under', () => {
  assert.deepEqual([NOTES_PREFIX, CHANGES_PREFIX, INDEX_KEY], ['TextAnywhere_notes_', 'TextAnywhere_changes_', 'TextAnywhere_index'])
})
