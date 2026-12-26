// What UI Tweaks writes into the page that another script reads: the halo's layer in the board's SVG, the two styles its options write, and the order of the two groups of marks
// the halo is drawn in.
export const UI_TWEAKS_STYLE_ID = 'ui-tweaks-style'
// The halo's rule is a style of its own, so a drag of Halo size or strength rewrites it and nothing else.
export const UI_TWEAKS_HALO_STYLE_ID = 'ui-tweaks-halo-style'
export const UI_TWEAKS_STYLE_IDS = [UI_TWEAKS_STYLE_ID, UI_TWEAKS_HALO_STYLE_ID]
export const HALO_LAYER_ID = 'ui-tweaks-halo-layer'
// The board's two groups of marks, in the order SudokuPad draws them (the corner marks, then the center marks over them).
export const MARK_GROUPS = ['cell-pencilmarks', 'cell-candidates']
// The halo's layer holds the center marks' halo and then the corner marks'; every halo lies under every mark.
export const HALO_GROUP_ORDER = [...MARK_GROUPS].reverse()
