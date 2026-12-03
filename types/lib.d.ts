// The types lib/'s JSDoc shares, and the SudokuPad global it reads. A lib module is a global script, so these are global too.

declare const Framework: any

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
  whenPresent (fn: () => unknown): Promise<unknown>
  run<T> (fn: () => T, fallback?: () => T): T
  bind (handler: (...args: any[]) => unknown, fallback?: () => unknown): (...args: any[]) => any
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
}

interface SettingsRow {
  name: string
  key: string
  read: Reader
  fallback?: unknown
  dialog?: boolean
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

type PageWindow = Window & typeof globalThis
