// The SudokuPad globals the scripts read, and Tampermonkey's. A member is listed when lib/ or a script reads it, so a misspelt one fails
// the check, on `Framework` itself and on a parameter or variable typed as one of these; what a member holds is SudokuPad's, and stays `any`.

interface SudokuPadApp {
  act: any
  changeTool: any
  constructor: any
  controlPressed: any
  currentPuzzle: any
  deselect: any
  extractPuzzleMeta: any
  getToolNames: any
  grid: any
  isDragging: any
  off: any
  on: any
  preRestartSavedProgress: any
  prevTool: any
  puzzle: { cells: Record<string, any>[], rows: any, cols: any, constructor: any, [member: string]: any }
  refreshControls: any
  resize: any
  select: any
  svgRenderer: any
  tool: any
  tools: any
  xyToRCExact: any
}

// An interface so the tools project (types/tools/) can add the members only live/ and test/ reach.
interface SudokuPadFramework {
  LocalDataPrefix: any
  addControlButton: any
  addGroup: any
  addSetting: any
  addTool: any
  app: SudokuPadApp
  closeDialog: any
  features: any
  getApp (): Promise<SudokuPadApp>
  getData (key: string): any
  getSetting: any
  removeControlButton: any
  removeData (key: string): any
  setData (key: string, value: unknown): any
  setSetting: any
  saveSettings: any
  settingGroups: any
  settingsOpts: { name?: string, content?: string }[]
  settingsInitialized: any
  showDialog: any
}

declare const Framework: SudokuPadFramework

// SudokuPad's puzzle loader, which Puzzle History's Find missing titles reads a puzzle with.
declare const PuzzleLoader: any

// SudokuPad's replay codec: Puzzle History reads a saved progress's replay with `Replay.decode`, which gives `{ actions: string[] }`.
declare const Replay: any

// SudokuPad's puzzle tools and renderer, which Puzzle History's pictures and Large Puzzle Tools' minimap draw a board with.
declare const PuzzleTools: any
declare const SvgRenderer: any

// SudokuPad's conflict checker: Large Puzzle Tools' quick checks wrap its `check` (`src/large-puzzle-tools/quick-checks.js`), and its live test counts the full checks.
declare const Checker: any

// SudokuPad's pen and letter tools, which pen-tool-extras and ui-tweaks reach.
declare const ToolPen: { tool: any }
declare const ToolLetter: { tool: any }

// Tampermonkey's. No script reads GM_info, which is absent without Tampermonkey.
declare const GM_info: any

// Tampermonkey's storage for one script, which `@grant` gives Puzzle History.
declare function GM_getValue (key: string, fallback?: unknown): any
declare function GM_setValue (key: string, value: unknown): void
declare function GM_deleteValue (key: string): void
declare function GM_listValues (): string[]
// Tampermonkey's menu, which `@grant` gives the Megapack: absent where the manager has none.
declare function GM_registerMenuCommand (name: string, handler: () => void): unknown

// One of SudokuPad's own cell objects (`app.puzzle.cells`), whose members are SudokuPad's.
type SudokuCell = any
