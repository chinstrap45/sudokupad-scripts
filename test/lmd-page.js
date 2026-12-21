'use strict'
// A Logic Masters puzzle page cut to what Puzzle History reads: the setter's own text, what follows it, then the facts beside them.
const LEVEL_4 = '<img src="/Raetselportal/bilder/level4.png" alt="4" title="schweres Rätsel">'
// The setter's own guess, shown until players have rated the puzzle.
const estimate = (level) => `<img src="/Raetselportal/bilder/ulevel${level}.png" alt="${level}" title="Vom Rätselautor geschätzt">`
const lmdPage = ({ text = '', level = LEVEL_4, after = '' } = {}) => `<!DOCTYPE html><meta charset="utf-8"><div class="centercolumn"><div class="rp_html">
${text}</div>
<!-- HTML-Code des Raetsels: Ende -->
${after}</div><div class="rightcolumn"><div class="box"><table><tr><td>Difficulty:<td>${level}<tr><td>Rating:<td>96&nbsp;%</table></div></div>`
const anchor = (href) => `<a href="${href}">play</a>`

module.exports = { lmdPage, anchor, estimate }
