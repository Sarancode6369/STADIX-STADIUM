"""Makes the smaller downloads from the baked crowd files.

  people.pack       the full crowd, gzipped
  people-lite.pack  only the light mesh of each person, gzipped (used on slow links and weak devices)
  people-lite.json  its manifest
  walk.pack         walking and talking loops, gzipped
  t<i>.lite.webp    half-size clothing textures

Run from the project root after crowd-bake.py or visitor-bake.py:  python3 tools/optimize-assets.py
Needs Pillow.
"""
import copy, gzip, json, pathlib
from PIL import Image

CROWD = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'crowd'
ATTRIBUTES = {'position': 12, 'normal': 4, 'uv': 8, 'cloth': 1, 'joints': 4, 'weights': 4}


def pack(name, data):
    (CROWD / name).write_bytes(gzip.compress(data, 9, mtime=0))
    print(f'{name}: {len(data):,} -> {(CROWD / name).stat().st_size:,} bytes')


manifest = json.loads((CROWD / 'people.json').read_text())
blob = (CROWD / 'people.bin').read_bytes()
pack('people.pack', blob)

lite, out = copy.deepcopy(manifest), bytearray()


def take(start, length):
    out.extend(b'\0' * (-len(out) % 4))  # typed arrays must start on a 4-byte boundary
    offset = len(out)
    out.extend(blob[start:start + length])
    return offset


for person in lite['people']:
    lod = person['lods'][1]
    n = lod['vertices']
    for key, size in ATTRIBUTES.items():
        lod[key] = take(lod[key], n * size)
    lod['index'] = take(lod['index'], lod['indexCount'] * 2)
    person['lods'] = [lod, lod]
    person['anim'] = take(person['anim'], manifest['bones'] * 3 * len(manifest['clips']) * manifest['frames'] * 8)

(CROWD / 'people-lite.json').write_text(json.dumps(lite, separators=(',', ':')))
pack('people-lite.pack', bytes(out))
pack('walk.pack', (CROWD / 'walk.bin').read_bytes())

for i in range(len(manifest['people'])):
    image = Image.open(CROWD / f't{i}.webp').convert('RGBA')
    small = image.resize((image.width // 2, image.height // 2), Image.LANCZOS)
    small.save(CROWD / f't{i}.lite.webp', 'WEBP', quality=82, method=6)
print('lite textures:', sum(p.stat().st_size for p in CROWD.glob('t*.lite.webp')), 'bytes, full:',
      sum(p.stat().st_size for p in CROWD.glob('t*.webp') if '.lite.' not in p.name), 'bytes')
