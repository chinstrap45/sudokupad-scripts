// PROTOTYPE, throwaway: three Logic Masters-native styles for List Tools (split button + add from menu + manage dialog). ?style=1|2|3, ?page=search|observe|puzzle
(function () {
  const STYLES = { 1: 'Menu box (like the left Menü)', 2: 'Site buttons, box menu', 3: 'Tab in the top menu' }
  const NOTES = {
    1: 'A lavender .box like the left "Menü" panel, docked bottom right: title, then the site\'s own bold white buttons. ▾ folds the list away; collapsed it is one box with the Random button.',
    2: 'Only the site\'s own button (white, black border, bold, 5px radius, #88f hover) floats in the corner, with the site\'s hard shadow. ▾ opens the list as a .box panel above it.',
    3: 'No floating widget: a "Random" tab joins the top menu (Startseite, Rätsel, ...). Click it for your last list; hover shows the site\'s own dropdown with every list, + Add and Manage. Unobserve and Next / Ignore go in a small box in the page.',
  }
  const p = new URLSearchParams(location.search)
  let style = STYLES[p.get('style')] ? p.get('style') : '1'
  let page = p.get('page') || 'search'
  let saved = ['Observation list', 'Easy classics', 'Unrated, played often']
  let last = 'Observation list', open = !!p.get('open'), folded = false, manage = false
  const css = document.createElement('style')
  css.textContent = `
  .lt * { box-sizing: border-box; }
  .lt-btn { font: bold 12px sans-serif; color: #000; background: #fff; border: 1px solid #000; border-radius: 5px; padding: 5px 10px; cursor: pointer; text-align: center; white-space: nowrap; }
  .lt-btn:hover:not(:disabled) { background: #88f; }
  .lt-btn.on { background: #ccf; }
  .lt-btn:disabled { color: #888; cursor: default; }
  .lt-btn.warn { color: #c00; }
  .lt-box { border: 1px solid #000; border-radius: 5px; box-shadow: 5px 5px 10px #000; background: #eef; padding: 8px 10px 10px; font: 12px sans-serif; }
  .lt-box h3 { font: bold 15px sans-serif; text-align: center; margin: 0 0 8px; }
  .lt-col { display: flex; flex-direction: column; gap: 5px; }
  .lt-row { display: flex; gap: 6px; align-items: center; }
  .lt-split { display: flex; } .lt-split .main { flex: 1; border-radius: 5px 0 0 5px; } .lt-split .caret { border-radius: 0 5px 5px 0; border-left: none; padding: 5px 8px; }
  .lt-corner { position: fixed; right: 16px; bottom: 16px; z-index: 50; display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
  .lt-shadow { box-shadow: 5px 5px 10px #000; }
  .lt-hint { font-size: 11px; color: #555; font-style: italic; }
  .lt-sep { border-top: 1px solid #000; margin: 3px 0; }
  .topmenu .lt-tab > a::after { content: ' ▾'; font-size: 80%; }
  .topmenu .lt-tab > ul { min-width: 190px; left: auto !important; right: 0; } .topmenu .lt-tab ul a { cursor: pointer; white-space: nowrap; padding: 3px 10px; }
  .lt-modal-back { position: fixed; inset: 0; background: #0006; z-index: 200; display: flex; align-items: center; justify-content: center; }
  .lt-modal { width: 480px; background: #fff; }
  .lt-modal input { font: 12px sans-serif; padding: 4px 6px; border: 1px solid #000; border-radius: 3px; }
  .lt-proto { position: fixed; left: 12px; bottom: 12px; background: #111; color: #fff; border-radius: 22px; padding: 6px 10px; display: flex; gap: 10px; align-items: center; font: 13px sans-serif; z-index: 300; box-shadow: 0 3px 10px #0006; }
  .lt-proto button, .lt-proto select { background: #333; color: #fff; border: none; border-radius: 12px; padding: 4px 10px; cursor: pointer; }
  .lt-note { position: fixed; left: 12px; bottom: 56px; width: 330px; background: #fffbe6; border: 1px solid #e0d48a; padding: 6px 10px; font: 12px sans-serif; z-index: 300; }
  .lt-toast { position: fixed; top: 40px; left: 50%; transform: translateX(-50%); background: #ffa; border: 1px solid #000; border-radius: 5px; padding: 6px 12px; font: bold 12px sans-serif; z-index: 300; display: none; }`
  document.head.append(css)
  const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k === 'class' ? e.className = v : k === 'value' ? e.value = v : e.setAttribute(k, v); e.append(...kids); return e }
  const btn = (label, on, cls = '') => el('button', { type: 'button', class: 'lt-btn ' + cls, onclick: on }, label)
  const toastEl = el('div', { class: 'lt-toast' }); document.body.append(toastEl)
  const toast = (t) => { toastEl.textContent = t; toastEl.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => { toastEl.style.display = 'none' }, 1800) }
  const go = (n) => { last = n; open = false; toast(`Would open a random unsolved puzzle from "${n}"`); render() }
  const addThis = () => { const n = prompt('Name for this search:', 'Killer 9x9'); if (n) { saved.push(n); toast(`Added "${n}"`); render() } }
  const ui = el('div', { class: 'lt' }); document.body.append(ui)
  document.addEventListener('click', (e) => { if (open && !ui.contains(e.target)) { open = false; render() } })
  function unobserve () {
    const b = btn('Unobserve all solveds', async () => {
      if (!confirm('Remove 3 solved puzzles from your observation list?')) return
      b.disabled = true
      for (let i = 1; i <= 3; i++) { await new Promise((r) => setTimeout(r, 700)); b.textContent = `Removing... ${i} of 3` }
      b.textContent = 'Removed 3 solved puzzles'; b.disabled = false
    }, 'warn')
    return b
  }
  const listButtons = () => saved.map((n) => btn(n, () => go(n), n === last ? 'on' : ''))
  const tail = () => [el('div', { class: 'lt-sep' }), page === 'puzzle' ? el('span', { class: 'lt-hint' }, 'Open a search to add it.') : btn('+ Add this search', addThis), btn('Manage lists...', () => { manage = true; open = false; render() })]
  const split = (cls = '') => el('div', { class: 'lt-split ' + cls }, btn(`Random: ${last}`, () => go(last), 'main'), btn(open ? '▴' : '▾', (e) => { e.stopPropagation(); open = !open; render() }, 'caret'))
  const pageBox = () => { const r = []; if (page === 'observe') r.push(unobserve()); if (page === 'puzzle') r.push(btn('Ignore', () => toast('Would ignore, then pick again')), btn('Next', () => toast('Would pick another'))); return r }
  let tab = null
  function render () {
    ui.replaceChildren()
    if (tab) { tab.remove(); tab = null }
    if (style === '1') {
      const c = el('div', { class: 'lt-corner' })
      const box = el('div', { class: 'lt-box lt-col', style: 'width:240px' }, el('h3', {}, 'Random'))
      if (open) box.append(...listButtons(), ...tail())
      box.append(split())
      if (pageBox().length) c.append(el('div', { class: 'lt-box lt-row' }, ...pageBox()))
      c.append(box); ui.append(c)
    }
    if (style === '2') {
      const c = el('div', { class: 'lt-corner' })
      if (pageBox().length) c.append(el('div', { class: 'lt-row' }, ...pageBox().map((b) => { b.classList.add('lt-shadow'); return b })))
      if (open) c.append(el('div', { class: 'lt-box lt-col', style: 'width:230px;background:#fff' }, el('h3', {}, 'Random from'), ...listButtons(), ...tail()))
      c.append(split('lt-shadow')); ui.append(c)
    }
    if (style === '3') {
      const ul = document.querySelector('.topmenu > ul')
      if (ul) {
        const sub = el('ul')
        for (const n of saved) sub.append(el('li', {}, el('a', { onclick: () => go(n) }, (n === last ? '✓ ' : '') + n)))
        sub.append(el('li', {}, el('a', { onclick: () => page === 'puzzle' ? toast('Open a search to add it') : addThis() }, '+ Add this search')), el('li', {}, el('a', { onclick: () => { manage = true; render() } }, 'Manage lists...')))
        tab = el('li', { class: 'lt-tab' }, el('a', { href: '#', title: `Random from ${last}`, onclick: (e) => { e.preventDefault(); go(last) } }, 'Random'), sub)
        ul.append(tab)
      }
      if (pageBox().length) ui.append(el('div', { class: 'lt-corner' }, el('div', { class: 'lt-box lt-row' }, ...pageBox())))
    }
    if (manage) {
      const box = el('div', { class: 'lt-box lt-modal lt-col' }, el('h3', {}, 'Random buttons'))
      saved.forEach((n, i) => box.append(el('div', { class: 'lt-row' }, el('input', { value: n, style: 'flex:1' }), btn('↑', () => { if (i) { [saved[i - 1], saved[i]] = [saved[i], saved[i - 1]]; render() } }), btn('↓', () => { if (i < saved.length - 1) { [saved[i + 1], saved[i]] = [saved[i], saved[i + 1]]; render() } }), Object.assign(btn('Remove', () => { saved.splice(i, 1); render() }), { disabled: i === 0 && n === 'Observation list' }))))
      box.append(el('div', { class: 'lt-sep' }), el('b', {}, 'Add'), el('div', { class: 'lt-row' }, el('input', { placeholder: 'Name', style: 'width:120px' }), el('input', { placeholder: 'Paste a search\'s permanent link', style: 'flex:1' }), btn('Add', () => toast('Would add'))), el('div', { style: 'text-align:right' }, btn('Done', () => { manage = false; render() })))
      ui.append(el('div', { class: 'lt-modal-back', onclick: (e) => { if (e.target === e.currentTarget) { manage = false; render() } } }, box))
    }
    bar.label.textContent = `${style} (${STYLES[style]})`; note.textContent = NOTES[style]; bar.page.value = page
  }
  const note = el('div', { class: 'lt-note' })
  const bar = { label: el('span'), page: el('select', {}, ...['search', 'observe', 'puzzle'].map((v) => el('option', { value: v }, { search: 'A search page', observe: 'Observation list', puzzle: 'Puzzle opened by Random' }[v]))) }
  const set = (k, v) => { const q = new URLSearchParams(location.search); q.set(k, v); history.replaceState(null, '', '?' + q) }
  const step = (d) => { const k = Object.keys(STYLES); style = k[(k.indexOf(style) + d + k.length) % k.length]; set('style', style); open = false; render() }
  bar.page.addEventListener('change', () => { page = bar.page.value; set('page', page); render() })
  document.body.append(note, el('div', { class: 'lt-proto' }, btn('←', () => step(-1)), bar.label, btn('→', () => step(1)), el('span', { style: 'opacity:.6' }, 'page:'), bar.page))
  for (const b of document.querySelectorAll('.lt-proto .lt-btn')) b.className = ''
  document.addEventListener('keydown', (e) => { if (e.target.closest('input,textarea,select')) return; if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1) })
  render()
})()
