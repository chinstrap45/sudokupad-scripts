// Puzzle History's restore dialog as the other scripts see it. Once it is answered, here or in another window, its page only waits to load what is saved now, and saves nothing itself.
export const RESTORE_DIALOG_CLASS = 'puzzle-history-restore'
export const RESTORE_ANSWERED = 'data-answered'
export const restoreAnswered = () => document.querySelector(`dialog.${RESTORE_DIALOG_CLASS}[${RESTORE_ANSWERED}]`) !== null
