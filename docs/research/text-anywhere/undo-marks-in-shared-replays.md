# Text Anywhere's undo marks in a shared replay

Date: 2026-12-06. Question: Text Anywhere's undo marks (`undo-marker.md`: per note gesture a group `gs, ds, sl:r1c1, pe:ß1, ds, ge`,
plus the player's selection put back inside the group, sent through `app.act`) must stay in the saved progress, because a reload
rebuilds the undo stack from it. Can they be scrubbed from the copy a solver shares, and how? Read from the recorded SudokuPad
(0.616.0, `~/.cache/sudokupad-scripts/live/`) and run on it through the harness: `npm run look -- --eval
docs/research/text-anywhere/undo-marks-scrub-probe.js` from the repo root, plus two short `--eval` checks described below.

**Verdict: yes, for the replay file, by wrapping one static method.** The replay file is built by
`FeatureReplaySave.createPayload` (reached as `Framework.features.replaysave.constructor.createPayload`), which takes the encoded
replay as a string, so a wrapper can decode it, scrub it, re-encode it and hand it on, while saved progress never passes through
it. The safe scrub "hollows" each mark group to a bare `gs, ge` and moves the dropped entries' time onto that `ge`: in 32 runs it
played back to the same board, the same selection, the same Undo chain and the same total time as the original. Dropping the
groups outright also needs the Undo and Redo entries that hit them dropped, and a model of SudokuPad's undo got one run in 32
wrong. Nothing in SudokuPad lets a listener change what is shared; a method has to be replaced. The other ways the replay leaves
the page (the stream tool's clone view, the Project 9x9 embed, Download All Replays and a server research upload) carry the marks
and are not covered by that wrapper.

## Findings

1. **Every path that sends the replay out of the page.** All but two take `Framework.app.getReplay()` (the app's prototype
   method; the app holds no own copy), which returns `Replay.encode(app.puzzle)` and ignores its options:
   - **Replay file** (`FeatureReplaySave`, `Framework.features.replaysave`). `handleOpenDialog` builds the payload with
     `createPayload(getPuzzleId(), app.getReplay())` and keeps it as `payload`; the dialog's Save File downloads that string. It is
     opened from the settings button Replay Save/Load, the Save Replay link the solved and no-errors dialogs get, and Project 9x9's
     Get Replay button. Load File, a dropped file and `loadPayload` read it back through `puzzle.loadProgress({replay})`.
   - **Download All Replays** (`handleDownloadReplays` on the same feature) zips every `progress_*` key of localStorage as it is:
     the saved form, marks included, with no `getReplay` call to hook.
   - **Stream tool clone view** (`Framework.features.streamtool`). The host's `sendSync` puts `app.getReplay()` in a WebSocket
     message, and `handleHostAct`, on the puzzle's `act` event, relays every act as it happens, marks included.
   - **Project 9x9 embed** (`FeatureProject9x9`): `msgPuzzlestatus` and the completed event `postMessage` `app.getReplay()` to the
     parent frame.
   - **Server upload.** The solved counter (`solvedCounterInc`) sends only the elapsed time and the puzzle id. After it, `replayTest`
     posts `replay` plus `puzzle.getProgress()` (the saved form) to `/admin/createlink` under a `replay/...` short id, but only when
     `/assets/replaytest.config.json` names today's date or this puzzle; the code calls it temporary research testing.
   - **Not replays:** Create Short URL and gifting post the puzzle only; the replay GIF is an image; the replay tool, the blank
     screenshot, the conflict checker and the debug feature read `getReplay` only inside the page.
   - **No replay link** exists in the client: no URL or query parameter loads a replay. A link to a replay would be the server's
     `replay/...` short id from `replayTest`, whose serving is not visible here.

   So there is one serializer, `Replay.encode`, and saved progress shares it: `Puzzle.getProgress` calls
   `app.getReplay({noStates: true})`, the only caller that passes an argument.

2. **The stored format.** `puzzle.replayStack` holds one string per logged act, `type[:arg]/dt`. `dt` is the time since the
   previous logged act in units of `Puzzle.logTimeResolutionMs` (50 ms); `logReplayAct` takes it from the act's own `/dt` when there
   is one, which is how a replay played back keeps its times. `up:N` (unpause) also subtracts its argument, the paused time, from
   the total (`Puzzle.replayLength`). `Replay.encode` returns JSON `{puzzleId, type: 'clzw', rows, cols, version, data}`, where `data`
   is the entries in a compact form (one letter per type from `Replay.actA`, cell arguments of `sl`, `hl` and `ds` as padded hex cell
   numbers, `_dt` for the time; `Replay.replayA2C`), compressed by `loadFPuzzle.compressPuzzle` (the puzzle loader's base64
   codec). `Replay.decode` reverses it. Saved progress is `progress_<puzzle id>` = JSON `{puzzleId, time, replay, shortid?}` with
   `replay` that same string; the file is `{format: 'replay_v1.0', puzzle, replay}` with `replay` the same object, parsed. The two
   differ only in the wrapper. In the harness the encoded replay had no `puzzleId` key (the recorded puzzle's id is unset), which
   the file does not need: it carries the puzzle itself.

3. **What a filter must do, and where it goes.**
   - **No listener can do it.** The `act` event fires after the entry is logged, and nothing fires between `getReplay` and the
     payload. A method has to be replaced.
   - **The narrowest is `createPayload`.** It is a static on the feature's constructor, called only from `handleOpenDialog`, which
     looks it up at call time, so replacing the property takes effect; wrapping the bound `handleOpenDialog` on the instance would
     not, since the settings button holds its own bound copy. Checked: with the wrapper in place `handleOpenDialog` passed it the
     replay as a string, the payload came out scrubbed, and the saved progress written right after still held the mark
     (`getReplay` was called once with no argument and once with `{noStates: true}`).
   - **Not `getReplay` or `Replay.encode`.** Both also feed saved progress. Telling progress apart by `{noStates: true}` would work in
     this version, but the replay tool and the replay GIF index `replay.actions` by `replayStack.length`, so a scrubbed `getReplay`
     would desynchronise them.
   - **Hollowing (recommended).** For each `gs`...`ge` group holding a `pe:ß` entry, keep `gs` and `ge`, drop the entries between,
     and add their `dt` to the `ge`. Every Undo and Redo in the replay still pops the same units, so no other entry moves. The
     selection after the group is the restored one, so the inner `ds` and `sl` can go. In the probe, 2 scripted and 30 seeded runs of
     digits, marks, Undo, Redo and selections: all 32 played to the same board, selection and Undo chain as the original, with no
     mark left and the same `replayLength`. What stays in the shared copy is one empty group per mark, an Undo step that changes
     nothing.
   - **Removing.** Dropping the whole group also means dropping every `ud` or `rd` that popped one, and knowing which takes a model of
     `execUndo` and `execRedo`: a unit is a whole group, selection entries above it ride along, a lone top `ds` undoes alone, and
     selections made while Redo is full are counted and undone first (`undoSelection`). The probe's model matched in 31 runs and
     played seed 23 to a different board. Time dropped at the very end is lost unless moved back onto the last kept entry.
   - **Balance matters.** With one `ge` lost, the open group swallowed the next acts into one Undo step (4 Undo boards became 3).
     A filter that keeps or drops `gs` and `ge` in pairs avoids it.

4. **How the player takes an edited replay.** There is no checksum and no length field: the JSON holds type, size, version and
   the compressed string, and `Puzzle.replayLength` sums the entries. An entry whose type is not in `Replay.actA` (`zz:1/3`) was
   silently dropped by the encoding; an unknown act at playback is logged as an error and not applied. A `pe` entry with no
   argument threw out of `loadReplay`. A data string cut in half decoded to an empty replay with no error, and one changed
   character decoded to a different, shorter replay, so a scrub bug fails quietly rather than loudly. `Replay.fixReplay` trims
   trailing `up`, `sl` and `ds` entries on every load. Loading a replay in a page replays it with `speed: -1`; `saveProgress` does
   nothing while it plays.

## Open items

- **The clone view and the research upload are not covered** by the `createPayload` wrapper. The clone view relays each act live,
  so scrubbing it means wrapping the stream tool's `sendMsg` (dropping mark acts, and hollowing the `sendSync` replay); not tried.
  `replayTest` sends the saved form and would need `fetch` wrapped; whether its config is ever on was not seen (the file is not in
  the recording).
- **The Project 9x9 embed** posts `app.getReplay()` to its parent frame; only Project 9x9 pages run it, and it was not looked at
  further.
- **Download All Replays** ships the saved form, marks included. It reads localStorage directly; scrubbing it would mean wrapping
  the bound handler's helpers. It is the player's own backup, so leaving the marks may be right; that is Chris's call.
- **Hollow groups are still steps.** A viewer of a scrubbed file sees an Undo press that does nothing where a note was undone. Not
  checked: how the replay tool and GIF show an empty group.
- **Not run:** the Tampermonkey install, a real Save File download and a reload of it through Load File, a pause inside a mark
  group, and Color by Digit's groups on the same page. The model in the removing scrub was not debugged past seed 23.
