// The types lib/'s JSDoc shares. This file has no import or export, so they are global, and every lib module sees them.

type Rgb = number[]

// A saved-value reader: the value, or undefined for one it refuses.
type Reader = (data: any) => any

// Framework's saved-data calls, or a guarded store in their shape.
interface Store {
  getData (key: string): any
  setData (key: string, value: unknown): void
  removeData (key: string): void
  keep? (key: string, value: unknown): void
}

// A guard feature (lib/sudokupad.js).
interface Feature {
  label: string
  off: boolean
  skip (why: unknown, installed?: boolean): void
  // Hands over an undo to run, after the declared one, when the feature is turned off.
  onSkip (undo: () => void): void
  whenPresent (fn: () => unknown): Promise<unknown>
  // The fallback is any: `() => null` widens to any, which `noImplicitAny` refuses without a change to the built script, and the fallback's own result is handed back as it stands.
  run<T> (fn: () => T, fallback?: () => any): T
  bind (handler: (...args: any[]) => unknown, fallback?: () => unknown): (...args: any[]) => any
  // The arguments and result are SudokuPad's own method's, whatever it takes and gives.
  wrap (owner: Record<string, any>, method: string, body: (stock: any, ...args: any[]) => any): void
  runInDialog<T> (fn: () => T): T
}

interface FeatureDeclaration {
  label: string
  needs: Record<string, 'function' | 'array' | 'integer' | 'number' | 'object'>
  onSkip? (): void
  late?: boolean
}

interface OffReason {
  label: string
  why: any
}

// Colors #rrggbb by pen number.
type PenColors = Readonly<Record<string, string>>

interface ColorSet {
  colors: PenColors
  preset: string
  missing: readonly number[]
  fromPreset: string | null
}

interface SliderRange {
  min: number
  max: number
  step: number
  /** Shown after the value in a readout. */
  unit?: string
}

interface SettingsRow {
  name: string
  key: string
  read: Reader
  fallback?: unknown
  envelope?: {
    load (store: Store, row: { key: string, read: Reader }): { value: unknown }
    save (store: Store, key: string, data: unknown): void
  }
}

// lib/puzzle-index.js's record kind.
interface RecordKind {
  prefix?: string
  indexKey: string
  read?: Reader
  forget? (store: Store, puzzle: string): void
}

// What a settings dialog calls of SudokuPad: Framework itself, or a guard's stand-in for it (`dialogsFor`, lib/sudokupad.js).
type DialogFramework = Pick<SudokuPadFramework, 'closeDialog'> & {
  settingGroups: { name?: string }[]
  addGroup (group: unknown): unknown
  showDialog (options: unknown): unknown
  addSetting (entry: { tag: string, name: string, group: string, content: string, handler (press: PointerEvent): void }): unknown
}

interface CopyPaste {
  copied (): string
  copiedMessage?: string
  readers: Record<string, Reader>
  upgrade? (data: any): any
  apply (values: Record<string, any>): void
  report? (values: Record<string, any>, skipped: number, from?: string): string
  snapshot? (): () => void
}

// What a script gives lib/settings-dialog.js's showSettingsDialog.
interface SettingsDialog {
  prefix: string
  name: string
  version: string
  detailsPage?: string
  helpLabel?: string
  bodyId: string
  styleId?: string
  css?: string
  centerOverBoard?: boolean
  off: readonly string[]
  changed (): boolean
  save (): void
  snapshot (): () => void
  feature: Feature
  copyPaste: CopyPaste | false
  restore? (): void
  extraButtons?: { content: string, role?: string, handler: () => void }[]
  onClosed? (): void
}

type PageWindow = Window & typeof globalThis

// One change an undo mark carries (src/text-anywhere/undo-marks.js): the splices over a list of items, each with what it removed and what it added.
interface UndoChange extends Array<{ at: number, removed: any[], added: any[] }> {}

// What `createGuard` (lib/sudokupad.js) returns: every script's guard.
type Guard = ReturnType<typeof import('../lib/sudokupad.js').createGuard>

// A text note, pinned to the board (`at`) or fixed on the screen (`fixed`).
type TextNote = { kind?: string, text: string, color: number, size: number, opacity?: number, bg?: boolean, box?: number[], at?: number[], fixed?: number[], [key: symbol]: any }

// One run of a parsed line of a note's text (lib/note-markdown.js).
type Run = { text: string, bold?: boolean, italic?: boolean, strike?: boolean, underline?: boolean, code?: boolean, bullet?: boolean, level?: number, numbered?: boolean, checked?: boolean, header?: number, subtext?: boolean, fence?: boolean }

// One piece of a note's text: a fenced code block (`lines`), a list line (`runs`, its line `index`), a header or subtext line, or plain runs.
type Piece = { kind: string, block: boolean, empty: boolean, lines?: string[], runs?: Run[], index?: number }
