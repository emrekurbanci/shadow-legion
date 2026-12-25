# kullanim: ally.py <OUT> → ally.mjs ve loom.mjs ciktilarini arena/src/assets/allies icine koyar
# OUT/<id>.json + OUT/<id>0.webp (kayipsiz) ve OUT/loom/<id>.png
import glob
import json
import os
import sys

import numpy as np
from PIL import Image

src = sys.argv[1]
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../arena/src/assets/allies')
os.makedirs(dst, exist_ok=True)
for j in sorted(glob.glob(f'{src}/*.json')):
    name = os.path.basename(j)[:-5]
    d = json.load(open(j))
    json.dump(d, open(f'{dst}/{name}.json', 'w'), separators=(',', ':'))
    for i in range(d['n']):
        im = Image.open(f'{src}/{name}{i}.webp').convert('RGBA')
        im.save(f'{dst}/{name}{i}.webp', 'WEBP', quality=74, alpha_quality=62, method=6)
    p = f'{src}/loom/{name}.png'
    if not os.path.exists(p):
        continue
    a = np.array(Image.open(p).convert('RGBA'))
    ys, xs = np.where(a[..., 3] > 12)
    a = a[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1].copy()
    # Ayaklar sise karisir
    f = np.clip((1 - np.linspace(0, 1, a.shape[0])) / 0.36, 0, 1) ** 1.25
    a[..., 3] = (a[..., 3] * f[:, None]).astype(np.uint8)
    Image.fromarray(a).save(f'{dst}/big_{name}.webp', 'WEBP', quality=78, alpha_quality=70, method=6)
