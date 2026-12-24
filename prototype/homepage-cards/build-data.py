# PROTOTYPE for #1930, throwaway. Writes data.js from the pages in site/ and the sample page here, so round 3 shows the real text.
# Run in this folder: python3 build-data.py
import json, re
from pathlib import Path
SITE = Path('../../site')
index = (SITE / 'index.html').read_text()
ROWS = {re.search(r'<h2>(.*?)</h2>', s)[1]: s for s in re.findall(r'<section class="row".*?</section>', index, re.S)}
fix = lambda h: h.replace('"../docs/', '"../../docs/').replace('href="troubleshooting', 'href="../../site/troubleshooting')
def part(h, pattern):
    m = re.search(pattern, h, re.S)
    return fix(m[1]) if m else ''
out = {}
for name, row in ROWS.items():
    id = {'Penpa+ Redirect': 'penpa-redirect'}.get(name, name.lower().replace(' ', '-'))
    page = Path('ui-tweaks.html') if id == 'ui-tweaks' else SITE / f'{id}.html'
    if page.exists():
        h = page.read_text()
        d = {'lede': part(h, r'<p class="lede">(.*?)</p>'), 'show': part(h, r'(<div class="slideshow">.*?)\s*(?:<!-- /slideshow|<h2>)'),
             'features': part(h, r'(<ul class="features">.*?</ul>)'), 'notes': part(h, r'(<ul class="notes">.*?</ul>)'), 'written': True}
    else:
        text = re.search(r'</h2>(.*?)<p class="actions">', row, re.S)[1]
        d = {'lede': '', 'show': '<div class="one">' + part(row, r'(<img[^>]*>)') + '</div>', 'features': fix(text), 'notes': '', 'written': False}
    if not d['show']: d['show'] = '<div class="one">' + part(row, r'(<img[^>]*>)') + '</div>'
    out[id] = d
    print(id, d['written'], len(d['show']), len(d['features']), len(d['notes']))
Path('data.js').write_text('const TEXT = ' + json.dumps(out, indent=1) + '\nconst SLIDES_JS = ' + json.dumps((SITE / 'slides.js').read_text()) + '\n')
