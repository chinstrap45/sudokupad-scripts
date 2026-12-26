// Changes tried in the second halo audit (docs/research/large-puzzle-speed.md § The second halo audit), made in the built text of a script as halo-audit.mjs loads it: WHAT_IF=<name>,<name>.
// Probes of what a change would save, not finished fixes. A text that is not found once throws, so a later version of the scripts cannot pass for a tried change.
const TRIES = {
  // Entered digits take the halo as their own see-through stroke, and get no copies.
  'digits-own-stroke': ['ui-tweaks.user.js', [
    ['["cell-givens", "cell-values", "cell-candidates", "cell-pencilmarks"]', '["cell-givens", "cell-candidates", "cell-pencilmarks"]'],
    // eslint-disable-next-line no-template-curly-in-string
    ['return `${texts.join(", ")} { stroke: none !important; }', 'return `#svgrenderer #cell-values text { stroke: rgb(from var(--puzzle-outlines) r g b / ${strength / 100}) !important; stroke-width: ${size}px !important; stroke-linejoin: round !important; stroke-linecap: round !important; paint-order: stroke !important; }\n${texts.join(", ")} { stroke: none !important; }']
  ]],
  // The copies under the texts keep only the styles the halo's own rule does not set.
  'short-copies': ['ui-tweaks.user.js', [['for (const [at, name] of PAINT_STYLES.entries())', 'for (const [at, name] of PAINT_STYLES.entries()) if (at < 3 || copiedOver)']]],
  // Attributes read by name, which leaves no `Attr` node on each element.
  'no-attr-nodes': ['ui-tweaks.user.js', [['[...part.attributes].map(({ name, value }) =>', 'part.getAttributeNames().map((name) => ({ name, value: part.getAttribute(name) })).map(({ name, value }) =>']]],
  // A Save that leaves the halo on, or off, makes no copies: a size it changes is a change of page style, which is looked at anyway.
  'save-keeps-copies': ['ui-tweaks.user.js', [['      watchHaloCopies(Boolean(next[MARK_HALO]) && !digitHalo.off, digitHalo);\n      applyLetterKeys', '      if ((Boolean(next[MARK_HALO]) && !digitHalo.off) !== (document.getElementById(HALO_LAYER_ID) !== null)) watchHaloCopies(Boolean(next[MARK_HALO]) && !digitHalo.off, digitHalo);\n      applyLetterKeys']]],
  // A look over the page after a style change asks one text of each kind, not every text.
  'look-by-kind': ['ui-tweaks.user.js', [['const looks = reading.text(group, text);\n        if (reading.restyled)', 'const kind = kindOf(text, group);\n        if (seen.has(id + kind)) continue;\n        seen.add(id + kind);\n        const looks = reading.text(group, text);\n        if (reading.restyled)'], ['function isRestyled() {', 'function isRestyled() {\n    const seen = new Set();']]],
  // The copies do not have SudokuPad's class for a conflict, so its check neither takes it off them nor has the script put it back.
  'no-conflict-class': ['ui-tweaks.user.js', [['part.removeAttribute("id");', 'part.removeAttribute("id"); part.classList.remove("conflict");']]],
  // An attribute of the board that is back at its value from before the batch of records is no change, for every element and not only for the board's root.
  'put-back-is-no-change': ['ui-tweaks.user.js', [
    ['if (type === "attributes" && target === watchedBoard && !rootBefore.has(attributeName)) rootBefore.set(attributeName, oldValue);', `if (type === "attributes") {
        let before = partBefore.get(target);
        if (!before) partBefore.set(target, before = new Map());
        if (!before.has(attributeName)) before.set(attributeName, oldValue);
      }
      if (type === "attributes" && target === watchedBoard && !rootBefore.has(attributeName)) rootBefore.set(attributeName, oldValue);`],
    ['const rootBefore =', 'const partBefore = new Map();\n    const rootBefore ='],
    ['if (rootPutBack(record)) continue;', 'if (rootPutBack(record) || partPutBack(record)) continue;'],
    ['const { wasThere, passingStyle, rootPutBack } =', 'const { wasThere, passingStyle, rootPutBack, partPutBack } ='],
    ['rootPutBack: (', `partPutBack: ({ type, target, attributeName }) => {
        const was = type === "attributes" ? partBefore.get(target)?.get(attributeName) : null;
        return was !== null && was !== undefined && was === target.getAttribute(attributeName);
      },
      rootPutBack: (`]
  ]],
  // A tile's copies carry only the styles that differ from a plain text's.
  'short-tile-copies': ['large-puzzle-tools.user.js', [['return COPIED_STYLES.map((name) => `${name}:${computed.getPropertyValue(name)}`).join(";");', `
    if (!window.__plain) {
      const svg = document.body.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "svg"));
      const text = window.getComputedStyle(svg.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "text")));
      window.__plain = new Map(COPIED_STYLES.map((name) => [name, text.getPropertyValue(name)]));
      svg.remove();
    }
    const own = ["display", "opacity", "transform", "transform-origin", "transform-box", "alignment-baseline", "baseline-shift"];
    const parent = element.tagName === "tspan" ? window.getComputedStyle(element.parentElement) : null;
    return COPIED_STYLES.filter((name) => computed.getPropertyValue(name) !== (parent && !own.includes(name) ? parent.getPropertyValue(name) : window.__plain.get(name))).map((name) => \`\${name}:\${computed.getPropertyValue(name)}\`).join(";");`]]]
}

/** @param {string} file @param {string} code */
export function whatIf (file, code) {
  for (const name of (process.env.WHAT_IF ?? '').split(',').filter(Boolean)) {
    const [of, swaps] = TRIES[name]
    if (of !== file) continue
    for (const [from, to] of swaps) {
      if (code.split(from).length !== 2) throw new Error(`${name}: not found once in ${file}: ${from}`)
      code = code.replace(from, () => to)
    }
  }
  return code
}
