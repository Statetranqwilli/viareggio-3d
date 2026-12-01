"""Sostituisce le immagini dentro un .glb senza toccare la geometria (compatibile con EXT_meshopt_compression).

Uso: python3 glb_swap_images.py <in.glb> <out.glb> <cartella> [prefisso...]
Per ogni immagine del glb il cui nome è <nome> e per cui esiste <cartella>/<nome>.webp
(e il nome inizia con uno dei prefissi, se dati), i byte vengono sostituiti.
"""
import json, struct, sys, os

src, dst, folder = sys.argv[1:4]
prefixes = tuple(sys.argv[4:]) or ('',)
b = open(src, 'rb').read()
assert b[:4] == b'glTF'
jl = struct.unpack('<I', b[12:16])[0]
g = json.loads(b[20:20 + jl])
off = 20 + jl
bl, bt = struct.unpack('<II', b[off:off + 8]); assert bt == 0x004E4942
BIN = b[off + 8: off + 8 + bl]

views = g['bufferViews']
repl = {}   # indice view -> nuovi byte
for im in g.get('images', []):
    name = im.get('name', '')
    p = os.path.join(folder, name + '.webp')
    if name.startswith(prefixes) and os.path.exists(p):
        repl[im['bufferView']] = open(p, 'rb').read()
        im['mimeType'] = 'image/webp'
        print('sostituisco', name, views[im['bufferView']]['byteLength'] // 1024, '->', len(repl[im['bufferView']]) // 1024, 'KB')

# raccoglie tutti gli intervalli di byte del buffer 0 (dati reali, anche quelli compressi meshopt)
ranges = []   # (vecchio offset, lunghezza, chi lo usa)
for i, v in enumerate(views):
    ext = v.get('extensions', {}).get('EXT_meshopt_compression')
    if ext and ext.get('buffer', 0) == 0:
        ranges.append((ext.get('byteOffset', 0), ext['byteLength'], ('ext', i)))
    elif v.get('buffer', 0) == 0 and not ext:
        ranges.append((v.get('byteOffset', 0), v['byteLength'], ('view', i)))

out = bytearray(); newpos = {}
for o, n, who in sorted(ranges, key=lambda r: r[0]):
    replaced = who[0] == 'view' and who[1] in repl
    data = repl[who[1]] if replaced else BIN[o:o + n]
    key = ('r', who[1]) if replaced else (o, n)        # intervalli identici condivisi restano condivisi
    if key not in newpos:
        while len(out) % 16: out.append(0)
        newpos[key] = len(out); out += data
    pos = newpos[key]
    v = views[who[1]]
    if who[0] == 'ext':
        v['extensions']['EXT_meshopt_compression']['byteOffset'] = pos
    else:
        v['byteOffset'] = pos; v['byteLength'] = len(data)
while len(out) % 4: out.append(0)
g['buffers'][0]['byteLength'] = len(out)

js = json.dumps(g, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
total = 12 + 8 + len(js) + 8 + len(out)
with open(dst, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, total))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(out), 0x004E4942)); f.write(out)
print('scritto', dst, total // 1024, 'KB (prima', len(b) // 1024, 'KB)')
