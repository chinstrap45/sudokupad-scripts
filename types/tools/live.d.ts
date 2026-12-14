// Members and page globals that only live/ and test/ reach. Only the tools project (tsconfig.tools.json) includes this file, so a script
// that reads one of them still fails its own check. What a SudokuPad member holds is SudokuPad's, and stays `any`.

interface SudokuPadApp {
  getReplay: any
  loadCTCPuzzle: any
  loadReplay: any
  restartPuzzle: any
  showMetaInfoUI: any
  timer: any
  xyToRC: any
}

interface SudokuPadFramework {
  addAuxButton: any
  addToolButton: any
  makeDataKey (key: string): string
  removeControlButton: any
  saveSettings: any
  settingsOpts: Array<{ content?: string }>
  throttledSaveSettings: any
}

// SudokuPad's own globals that a check reaches for.
declare const PuzzleLoader: any
declare const PuzzleTools: any
declare const Replay: any
declare const loadFPuzzle: any

// The DOM turns a number into its string, and the checks' planted art passes one.
interface Element {
  setAttribute (qualifiedName: string, value: number): void
}

// What a check's own page code keeps on `window` between two `evaluate` calls.
interface Window {
  firstRowHeights: number[]
  __added: string[]
  __backAt: number
  __clicks: string[]
  __closes: number
  __boardStyleReads: number
  __contextmenu: boolean[]
  __copyWatch: MutationObserver
  __countReleases: () => void
  __firstColor: string
  __writtenBeforeStart: number
  __fits: number
  __frames: any[] // each check keeps its own kind of sample here
  __fwAtIdle: string
  __fwAtInjection: string
  __ran?: string[]
  __getData: SudokuPadFramework['getData']
  __held: Array<[repeat: boolean, defaultPrevented: boolean]>
  __keptWatcher: MutationObserver
  __keptWrites: number
  __keydowns: boolean[]
  __lastNudgeAt: number
  __leakedMousedowns: number
  __maxWritesPerFrame: number
  __menuListener: (event: Event) => void
  __menuLog: boolean[]
  __menuLogged: boolean
  __menuPrevented: boolean[]
  __move: (point: number[], buttons: number) => void
  __noteMeasures: number
  __notesBefore: Element[]
  __palette: any
  __pickerAnimations: Promise<any>
  __pointer: number[]
  __press: { down?: number, up?: number }
  __pressLog: Array<[type: string, button: number, defaultPrevented: boolean]>
  __pressLogged: boolean
  __presses: Array<[type: string, button: number, defaultPrevented: boolean]>
  __prevented: Record<string, boolean[]>
  __probe: ProbeRecording & { on: boolean }
  __recordMenu: (defaultPrevented: boolean) => void
  __refits: number
  __swatchClicks: number
  __release: { lastMove?: number, up?: number }
  __releases: number
  __replay: any
  __rightLog: Array<[type: string, button: number, defaultPrevented: boolean]>
  __rightPresses: string[]
  __saved: boolean
  __selectCalls: number
  __startShownAtInjection: boolean
  __stockSelect: Function
  __stopWatching: () => void
  __ticked: number[]
  __undoKeys: number
  __watchingTab: boolean
  __wheels: boolean[]
  __writes: any[]
  cancelled: boolean[]
  // Chrome's own extensions page, which the Tampermonkey test drives.
  chrome: { developerPrivate: { updateExtensionConfiguration (config: { extensionId: string, userScriptsAccess: boolean }): Promise<void> } }
  dialogJustShown: any
  drawSaves: number
  dropSend: boolean
  failOnce: boolean
  handleOpacity: Promise<number>
  keyupInGap: boolean
  menuSeen: Array<{ closing: boolean, property: string, duration: string, easing: string, events: string, rowFills: string[] }>
  reached: string[]
  sameLoad: boolean
  slow: Promise<string>
  savedOns: boolean[]
  savedPalette: any
  seenMinus: boolean[]
  undoActs: number
}

// What live/redraw-probe.mjs records in the page.
interface ProbeRecording {
  handlerMs: Array<{ kind: string, ms: number }>
  mutations: Array<{ type: string, added: number, removed: number, where: string }>
}
