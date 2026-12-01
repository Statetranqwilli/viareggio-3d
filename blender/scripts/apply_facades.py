"""Viareggio 3D — applica le nuove facciate al modello della città.

  1. piano terra: taglia i muri delle facciate all'altezza del primo piano e assegna al pezzo
     in basso il materiale <tipo>_pt (portone, zoccolo, inferriate)
  2. cornicioni: aggiunge un cornicione in rilievo lungo il bordo alto di ogni muro
  3. texture: sostituisce le immagini fac_* con quelle generate da build_facades.py

Uso: Blender -b --python apply_facades.py -- <in.glb> <cartella_texture> <out.glb>
"""
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix

src, texdir, dst = sys.argv[sys.argv.index('--') + 1:][:3]
FLOOR = 3.356              # altezza di un piano nel modello (1 unità di V)
TYPES = ['fac_persiane', 'fac_balcone', 'fac_liberty', 'fac_moderno']

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

# un solo materiale "water" (l'import ne crea due)
water = bpy.data.materials.get('water')
for o in bpy.data.objects:
    if o.type == 'MESH':
        for i, m in enumerate(o.data.materials):
            if m and m.name.startswith('water.') and water: o.data.materials[i] = water

# ------------------------------------------------------------------ immagini nuove
def load(name, noncolor):
    p = os.path.join(texdir, name + '.webp')
    if not os.path.exists(p): return None
    old = bpy.data.images.get(name)
    if old: old.name = name + '__old'
    im = bpy.data.images.load(p); im.name = name
    im.colorspace_settings.name = 'Non-Color' if noncolor else 'sRGB'
    im.pack()
    return im

def retarget(mat, prefix_from, prefix_to):
    """nel materiale, sostituisce le immagini <prefix_from>_xxx con <prefix_to>_xxx"""
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image:
            base = n.image.name.replace('__old', '')
            if base.startswith(prefix_from + '_'):
                suffix = base[len(prefix_from) + 1:]
                im = bpy.data.images.get(prefix_to + '_' + suffix)
                if im: n.image = im

newmats = {}
for t in TYPES:
    for kind in ('', '_pt'):
        for sfx, nc in (('col', False), ('nrm', True), ('orm', True), ('emi', False)):
            load(f'{t}{kind}_{sfx}', nc)
    m = bpy.data.materials.get(t)
    if not m: continue
    retarget(m, t, t)
    pt = m.copy(); pt.name = t + '_pt'
    retarget(pt, t, t + '_pt')
    newmats[t] = pt
for im in list(bpy.data.images):
    if im.name.endswith('__old') and im.users == 0: bpy.data.images.remove(im)

cornice = bpy.data.materials.new('cornice'); cornice.use_nodes = True
bsdf = next(n for n in cornice.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bsdf.inputs['Base Color'].default_value = (0.80, 0.76, 0.68, 1); bsdf.inputs['Roughness'].default_value = 0.8
bsdf.inputs['Metallic'].default_value = 0.0

# ------------------------------------------------------------------ geometria
stats = dict(split=0, pt=0, cornices=0, flipped=0)

# poligoni degli edifici (coordinate mappa = x,y di Blender) per capire da che parte è l'interno
import json
WORLD = json.load(open(os.path.join(os.path.dirname(os.path.abspath(src)), '..', '..', 'world.json')))
CELL = 16; grid = {}
for idx, poly in enumerate(WORLD['buildings']):
    xs = [p[0] for p in poly]; ys = [p[1] for p in poly]
    for i in range(int(math.floor(min(xs) / CELL)), int(math.floor(max(xs) / CELL)) + 1):
        for j in range(int(math.floor(min(ys) / CELL)), int(math.floor(max(ys) / CELL)) + 1):
            grid.setdefault((i, j), []).append(idx)
def inside(x, y):
    for idx in grid.get((int(math.floor(x / CELL)), int(math.floor(y / CELL))), ()):
        poly = WORLD['buildings'][idx]; ins = False; j = len(poly) - 1
        for i in range(len(poly)):
            a, b = poly[i], poly[j]
            if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]: ins = not ins
            j = i
        if ins: return True
    return False
PROFILE = [(0.0, -0.34), (0.06, -0.30), (0.10, -0.20), (0.30, -0.08), (0.30, 0.06), (0.0, 0.06)]   # (sporgenza, quota rel.)

for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    me = o.data
    # lavora in coordinate mondo (Z in alto): applica la trasformazione dell'oggetto
    if o.parent: o.matrix_world = o.matrix_world.copy(); o.parent = None
    me.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)
    mat_names = [m.name if m else '' for m in me.materials]
    fac_idx = {i: n for i, n in enumerate(mat_names) if n in TYPES}
    if not fac_idx: continue
    # slot per i materiali nuovi
    def slot(mat):
        for i, m in enumerate(me.materials):
            if m == mat: return i
        me.materials.append(mat); return len(me.materials) - 1
    pt_idx = {i: slot(newmats[n]) for i, n in fac_idx.items() if n in newmats}
    cor_idx = slot(cornice)

    bm = bmesh.new(); bm.from_mesh(me)
    uv = bm.loops.layers.uv.active
    col = bm.loops.layers.color.get('Color') or bm.loops.layers.float_color.get('Color')
    vcol = bm.verts.layers.color.get('Color') or bm.verts.layers.float_color.get('Color')

    walls = [f for f in bm.faces if f.material_index in fac_idx and abs(f.normal.z) < 0.2]
    # --- cornicioni (prima del taglio: un muro = una faccia alta)
    tops = []
    for f in walls:
        zs = [v.co.z for v in f.verts]; zt = max(zs); zb = min(zs)
        if zt - zb < 2.5: continue
        for e in f.edges:
            a, b = e.verts
            if abs(a.co.z - zt) < 0.02 and abs(b.co.z - zt) < 0.02 and (a.co - b.co).length > 0.5:
                n = Vector((f.normal.x, f.normal.y, 0))
                if n.length < 1e-3: continue
                n.normalize()
                c = (a.co + b.co) / 2
                if inside(c.x + n.x * 0.4, c.y + n.y * 0.4) and not inside(c.x - n.x * 0.4, c.y - n.y * 0.4):
                    n = -n; stats['flipped'] += 1
                tops.append((a.co.copy(), b.co.copy(), n, zt))
    for a, b, n, zt in tops:
        d = (b - a); d.z = 0; L = d.length; d.normalize()
        ext = PROFILE[3][0]
        A = a - d * ext; B = b + d * ext
        rings = []
        for P in (A, B):
            rings.append([bm.verts.new((P.x + n.x * off, P.y + n.y * off, zt + dz)) for off, dz in PROFILE])
        for k in range(len(PROFILE) - 1):
            v = [rings[0][k], rings[1][k], rings[1][k + 1], rings[0][k + 1]]
            try: f = bm.faces.new(v)
            except ValueError: continue
            f.material_index = cor_idx
            # normale verso l'esterno del profilo: N = n*dz - z*doff
            doff = PROFILE[k + 1][0] - PROFILE[k][0]; dz = PROFILE[k + 1][1] - PROFILE[k][1]
            want = Vector((n.x * dz, n.y * dz, -doff))
            if f.normal.dot(want) < 0: f.normal_flip()
            for l in f.loops:
                if uv: l[uv].uv = (0.0, 0.0)
                if col: l[col] = (1, 1, 1, 1)
        # testate laterali
        for ring, sgn in ((rings[0], -1), (rings[1], 1)):
            try:
                f = bm.faces.new(ring if sgn > 0 else list(reversed(ring)))
                f.material_index = cor_idx
                if f.normal.dot(d * sgn) < 0: f.normal_flip()
                for l in f.loops:
                    if uv: l[uv].uv = (0.0, 0.0)
                    if col: l[col] = (1, 1, 1, 1)
            except ValueError: pass
        stats['cornices'] += 1

    # --- taglio al primo piano
    groups = {}
    for f in walls:
        zb = min(v.co.z for v in f.verts)
        if zb > 1.0: continue                    # facciata sopra un negozio: niente piano terra
        groups.setdefault(round(zb, 2), []).append(f)
    for zb, faces in groups.items():
        zc = zb + FLOOR
        geom = list(set(faces) | {e for f in faces for e in f.edges} | {v for f in faces for v in f.verts})
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, zc), plane_no=(0, 0, 1), dist=0.01)
        stats['split'] += len(faces)
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        if f.material_index in pt_idx and abs(f.normal.z) < 0.2:
            zs = [v.co.z for v in f.verts]
            if min(zs) < 1.0 and max(zs) < min(zs) + FLOOR + 0.05:
                f.material_index = pt_idx[f.material_index]; stats['pt'] += 1
    bm.to_mesh(me); bm.free(); me.update()

print('STATS', stats)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_image_format='WEBP', export_image_quality=88,
    export_meshopt_compression_enable=False, export_vertex_color='ACTIVE', export_yup=True,
    export_materials='EXPORT', export_cameras=False, export_lights=False)
print('ESPORTATO', dst)
