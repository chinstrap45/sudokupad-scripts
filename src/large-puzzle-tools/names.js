// A plain string constant on its own line, which guardId matches.
export const SCRIPT_ID = 'large-puzzle-tools'
export const SCRIPT_NAME = 'Large Puzzle Tools'
export const CLASS_PREFIX = 'large-puzzle-tools-'
// UI Tweaks' own ids, which the minimap reads to redraw when the halo or a size changes: the halo's layer in the board's SVG and the two styles the options write
// (test/large-puzzle-tools.test.js checks them against UI Tweaks').
export const HALO_LAYER_ID = 'ui-tweaks-halo-layer'
export const UI_TWEAKS_STYLE_IDS = ['ui-tweaks-style', 'ui-tweaks-halo-style']
// The attribute that switches off a mark SudokuPad drew once its copy is in a tile (mark-tiles.js), and the layer the tiles sit in. The minimap ignores a change to the attribute.
export const TILED_ATTR = 'data-large-puzzle-tools-tiled'
export const TILES_ID = `${CLASS_PREFIX}tiles`
