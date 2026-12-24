"""Açık Dünya: eşyaları diyar başına tek sayfada toplar, zeminleri kodlar (wild.mjs ve ground'dan sonra)."""
import json
import os

from PIL import Image

OUT = os.environ.get('OUT', '/tmp/g3')
DST = os.path.join(os.path.dirname(__file__), '../../../arena/src/assets/lands')
os.makedirs(DST, exist_ok=True)
SETS = {'garden': 'g', 'keep': 'k', 'sky': 's', 'ash': 'a', 'common': ''}


def load(d):
    return [(d, p) for p in json.load(open(f'{OUT}/lands/{d}/props.json'))]


def shelves(items, W):
    """Raf dizilimi: büyükten küçüğe, sığan ilk rafa."""
    rows, pos = [], []
    for d, p in items:
        w, h = p['w'] + 4, p['h'] + 4
        if w > W:
            return None
        s = next((s for s in rows if s[2] + w <= W and h <= s[1]), None)
        if not s:
            s = [sum(q[1] for q in rows), h, 0]
            rows.append(s)
        pos.append((d, p, s[2] + 2, s[0] + 2))
        s[2] += w
    return sum(s[1] for s in rows), pos


table = {}
for name, k in SETS.items():
    items = load(name) + ([q for q in load('paths') if q[1]['n'].startswith(f'path_{k}')] if k else [])
    items.sort(key=lambda q: -q[1]['h'])
    best = None
    for W in (1024, 1280, 1536, 1792, 2048):
        r = shelves(items, W)
        if r and r[0] <= 2048 and (best is None or W * r[0] < best[0]):
            best = (W * r[0], W, *r)
    _, W, H, pos = best
    im, t = Image.new('RGBA', (W, H)), {}
    for d, p, x, y in pos:
        im.paste(Image.open(f"{OUT}/lands/{d}/{p['n']}.png").convert('RGBA'), (x, y))
        n = 'path' + p['n'][-1] if p['n'].startswith('path_') else p['n']
        t[n] = [x, y, p['w'], p['h'], round(p['ax'], 1), round(p['ay'], 1)]
    im.save(f"{DST}/{name}{'_land' if k else ''}.webp", quality=86, method=6)
    table[name] = t
    print(name, W, H)
json.dump({'px': 1.6, 'sheets': table}, open(f'{DST}/props.json', 'w'), separators=(',', ':'))
for i, n in enumerate(['garden', 'keep', 'sky', 'ash']):
    Image.open(f'{OUT}/ground{i}.ppm').save(f'{DST}/{n}_floor.webp', quality=70, method=6)
