// Members and page globals that only live/ and test/ reach. Only the tools project (tsconfig.tools.json) includes this file, so a script
// that reads one of them still fails its own check.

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
  throttledSaveSettings: any
}

declare const loadFPuzzle: any
declare const FeaturePuzzlePack: any
declare const FeatureReplaySave: any
declare const getPuzzleId: any
declare const Timer: any

// The DOM turns a number into its string, and the checks' planted art passes one.
interface Element {
  setAttribute (qualifiedName: string, value: number): void
}

// What a check's own page code keeps on `window` between two `evaluate` calls.
interface Window {
  __draws: number
  __mend: () => void
  __restore: () => void
  __restored?: number
  __wait: Promise<number>
  __change: () => void
  firstRowHeights: number[]
  __added: string[]
  __backAt: number
  __clicks: string[]
  __closes: number
  __boardStyleReads: number
  __textReads: number
  __records: number
  __checks: number
  __contextmenu: boolean[]
  __copyWatch: MutationObserver
  __countReleases: () => void
  __firstColor: string
  __writtenBeforeStart: number
  __fits: number
  __insideAtDraw: boolean[]
  __frames: any[] // each check keeps its own kind of sample here
  __fwAtIdle: string
  __injectedAt: string
  __ran?: string[]
  __getData: SudokuPadFramework['getData']
  __held: Array<[repeat: boolean, defaultPrevented: boolean]>
  __keptWatcher: MutationObserver
  __keptWrites: number
  __keydowns: boolean[]
  __lastNudgeAt: number
  __leakedMousedowns: number
  __lookups: number
  __maxWritesPerFrame: number
  __marked: () => number
  __menuListener: (event: Event) => void
  __menuLog: boolean[]
  __menuLogged: boolean
  __menuPrevented: boolean[]
  __move: (point: number[], buttons: number) => void
  __next: (type: string) => Promise<number>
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
  __recordMenu: (defaultPrevented: boolean) => void
  __refits: number
  __swatchClicks: number
  __release: { lastMove?: number, up?: number }
  __releases: number
  __replay: any
  __rightLog: Array<[type: string, button: number, defaultPrevented: boolean]>
  __rightPresses: string[]
  __saved: boolean
  __saves: number
  __sizes: number[]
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
