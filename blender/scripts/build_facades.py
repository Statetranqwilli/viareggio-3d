"""Viareggio 3D — generatore di facciate.

Costruisce in 3D un modulo di facciata (1 piano x 2 campate = 6.4 x 3.2 m) per ogni tipo,
lo renderizza con Cycles in vista ortografica e produce le texture per il gioco:
  <nome>_col  colore (albedo con ombre morbide e occlusione già "cotte")
  <nome>_nrm  normal map (spazio tangente, OpenGL)
  <nome>_orm  R = maschera tinta intonaco, G = rugosità, B = metallicità
  <nome>_emi  finestre illuminate di notte

Uso:  Blender -b --python build_facades.py -- <cartella_output> [solo_questo_tipo]
"""
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Vector, Matrix, Euler

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(ARGS[0] if ARGS else 'facades_out')
ONLY = ARGS[1] if len(ARGS) > 1 else None
os.makedirs(OUT, exist_ok=True)
W, H = 6.4, 3.2                      # modulo: 2 campate x 1 piano
RES = (2048, 1024)
FAST = os.environ.get('FAST') == '1'

# ------------------------------------------------------------------ scena
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.refresh_devices()
        for d in prefs.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception as e:
        print('GPU non disponibile, uso CPU', e)
    sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = RES
    sc.render.resolution_percentage = 50 if FAST else 100
    sc.render.film_transparent = False
    sc.render.filter_size = 1.2
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0
    sc.view_settings.gamma = 1
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.render.image_settings.color_mode = 'RGB'
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = W; cam.clip_end = 100
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co)
    co.location = (W / 2, -30, H / 2); co.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = co
    world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
    bg = world.node_tree.nodes.get('Background') or world.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (0.55, 0.6, 0.66, 1); bg.inputs[1].default_value = 0.7
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.2; sun.angle = math.radians(4)
    so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
    frm = Vector((-0.38, -0.72, 0.58)).normalized()          # luce da sinistra, davanti, in alto
    so.rotation_euler = (-frm).to_track_quat('-Z', 'Y').to_euler()
    tile = bpy.data.collections.new('tile')                    # il modulo vero e proprio
    sc.collection.children.link(tile)
    return sc, tile

# ------------------------------------------------------------------ materiali
SPECS = {}   # nome -> dict(color, rough, metal, tint, emi, bump, noise, image, grooves)

def spec(name, color, rough=0.8, metal=0.0, tint=0.0, emi=(0, 0, 0), bump=0.0, noise=0.0, image=None, grooves=0.0):
    SPECS[name] = dict(color=color, rough=rough, metal=metal, tint=tint, emi=emi, bump=bump, noise=noise, image=image, grooves=grooves)

MATS = {}    # (nome, modo) -> materiale

def _node(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items(): setattr(n, k, v)
    return n

def make_mat(name, mode):
    s = SPECS[name]
    m = bpy.data.materials.new(f'{name}__{mode}'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = _node(nt, 'ShaderNodeOutputMaterial')
    tc = _node(nt, 'ShaderNodeTexCoord')
    # rilievo: rumore dell'intonaco + scanalature orizzontali (avvolgibili, bugnato)
    height = None
    if s['bump'] > 0:
        nz = _node(nt, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9.0; nz.inputs['Detail'].default_value = 8.0
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector']); height = nz.outputs['Fac']
    if s['grooves'] != 0:
        wv = _node(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='Z' if s['grooves'] > 0 else 'X')
        wv.inputs['Scale'].default_value = abs(s['grooves']); wv.inputs['Distortion'].default_value = 0 if s['grooves'] > 0 else 4
        nt.links.new(tc.outputs['Object'], wv.inputs['Vector'])
        if height is None: height = wv.outputs['Fac']
        else:
            add = _node(nt, 'ShaderNodeMath', operation='ADD'); nt.links.new(height, add.inputs[0]); nt.links.new(wv.outputs['Fac'], add.inputs[1]); height = add.outputs[0]
    normal = None
    if height is not None:
        bp = _node(nt, 'ShaderNodeBump'); bp.inputs['Strength'].default_value = max(s['bump'], 0.3 if s['grooves'] else 0)
        bp.inputs['Distance'].default_value = 0.02
        nt.links.new(height, bp.inputs['Height']); normal = bp.outputs['Normal']
    # colore base (con variazione di rumore)
    if s['image']:
        tex = _node(nt, 'ShaderNodeTexImage'); tex.image = s['image']; tex.interpolation = 'Cubic'
        nt.links.new(tc.outputs['UV'], tex.inputs['Vector']); col = tex.outputs['Color']
    else:
        rgb = _node(nt, 'ShaderNodeRGB'); rgb.outputs[0].default_value = (*s['color'], 1); col = rgb.outputs[0]
        if s['noise'] > 0:
            n2 = _node(nt, 'ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 3.0; n2.inputs['Detail'].default_value = 6
            nt.links.new(tc.outputs['Object'], n2.inputs['Vector'])
            mr = _node(nt, 'ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1 - s['noise']; mr.inputs['To Max'].default_value = 1 + s['noise'] * 0.5
            nt.links.new(n2.outputs['Fac'], mr.inputs['Value'])
            # colature verticali leggere
            n3 = _node(nt, 'ShaderNodeTexNoise'); n3.inputs['Scale'].default_value = 1.0; n3.inputs['Detail'].default_value = 3
            mp = _node(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (7, 1, 0.9)
            nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], n3.inputs['Vector'])
            mr2 = _node(nt, 'ShaderNodeMapRange'); mr2.inputs['From Min'].default_value = 0.45; mr2.inputs['From Max'].default_value = 0.75
            mr2.inputs['To Min'].default_value = 1.0; mr2.inputs['To Max'].default_value = 1 - s['noise'] * 0.45
            nt.links.new(n3.outputs['Fac'], mr2.inputs['Value'])
            mul = _node(nt, 'ShaderNodeMath', operation='MULTIPLY'); nt.links.new(mr.outputs[0], mul.inputs[0]); nt.links.new(mr2.outputs[0], mul.inputs[1])
            vm = _node(nt, 'ShaderNodeVectorMath', operation='SCALE'); nt.links.new(col, vm.inputs[0]); nt.links.new(mul.outputs[0], vm.inputs['Scale'])
            col = vm.outputs[0]
    if s.get('sky'):
        # riflesso del cielo: più chiaro in alto, banda diagonale
        sep = _node(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
        pw = _node(nt, 'ShaderNodeMath', operation='POWER'); pw.inputs[1].default_value = 1.6; nt.links.new(sep.outputs['Z'], pw.inputs[0])
        diag = _node(nt, 'ShaderNodeMath', operation='ADD'); nt.links.new(sep.outputs['X'], diag.inputs[0]); nt.links.new(sep.outputs['Z'], diag.inputs[1])
        band = _node(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        band.inputs['From Min'].default_value = 0.0; band.inputs['From Max'].default_value = 0.12
        sub = _node(nt, 'ShaderNodeMath', operation='PINGPONG'); sub.inputs[1].default_value = 0.35
        nt.links.new(diag.outputs[0], sub.inputs[0]); nt.links.new(sub.outputs[0], band.inputs['Value'])
        inv = _node(nt, 'ShaderNodeMath', operation='SUBTRACT'); inv.inputs[0].default_value = 1.0; nt.links.new(band.outputs[0], inv.inputs[1])
        mix = _node(nt, 'ShaderNodeMath', operation='MULTIPLY_ADD'); nt.links.new(inv.outputs[0], mix.inputs[0]); mix.inputs[1].default_value = 0.35; nt.links.new(pw.outputs[0], mix.inputs[2])
        lo = _node(nt, 'ShaderNodeRGB'); lo.outputs[0].default_value = (0.045, 0.06, 0.085, 1)
        hi = _node(nt, 'ShaderNodeRGB'); hi.outputs[0].default_value = (0.30, 0.38, 0.48, 1)
        mx = _node(nt, 'ShaderNodeMix', data_type='RGBA'); nt.links.new(mix.outputs[0], mx.inputs['Factor'])
        nt.links.new(lo.outputs[0], mx.inputs['A']); nt.links.new(hi.outputs[0], mx.inputs['B']); col = mx.outputs['Result']
    if mode == 'col':
        em = _node(nt, 'ShaderNodeEmission'); nt.links.new(col, em.inputs['Color']); nt.links.new(em.outputs[0], out.inputs['Surface'])
    elif mode == 'shade':
        df = _node(nt, 'ShaderNodeBsdfDiffuse'); df.inputs['Color'].default_value = (0.8, 0.8, 0.8, 1)
        if normal: nt.links.new(normal, df.inputs['Normal'])
        nt.links.new(df.outputs[0], out.inputs['Surface'])
    elif mode == 'nrm':
        geo = _node(nt, 'ShaderNodeNewGeometry')
        nsrc = normal if normal else geo.outputs['Normal']
        sep = _node(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(nsrc, sep.inputs[0])
        neg = _node(nt, 'ShaderNodeMath', operation='MULTIPLY'); neg.inputs[1].default_value = -1; nt.links.new(sep.outputs['Y'], neg.inputs[0])
        cmb = _node(nt, 'ShaderNodeCombineXYZ')
        nt.links.new(sep.outputs['X'], cmb.inputs['X']); nt.links.new(sep.outputs['Z'], cmb.inputs['Y']); nt.links.new(neg.outputs[0], cmb.inputs['Z'])
        enc = _node(nt, 'ShaderNodeVectorMath', operation='MULTIPLY_ADD')
        enc.inputs[1].default_value = (0.5, 0.5, 0.5); enc.inputs[2].default_value = (0.5, 0.5, 0.5)
        nt.links.new(cmb.outputs[0], enc.inputs[0])
        em = _node(nt, 'ShaderNodeEmission'); nt.links.new(enc.outputs[0], em.inputs['Color']); nt.links.new(em.outputs[0], out.inputs['Surface'])
    elif mode == 'orm':
        em = _node(nt, 'ShaderNodeEmission'); em.inputs['Color'].default_value = (s['tint'], s['rough'], s['metal'], 1)
        nt.links.new(em.outputs[0], out.inputs['Surface'])
    elif mode == 'emi':
        em = _node(nt, 'ShaderNodeEmission'); em.inputs['Color'].default_value = (*s['emi'], 1)
        nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m

def set_mode(mode):
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        for slot in o.material_slots:
            base = o.get('mat')
            if base is None: continue
            key = (base, mode)
            if key not in MATS: MATS[key] = make_mat(base, mode)
            slot.material = MATS[key]

# ------------------------------------------------------------------ geometria
TILE = None

def obj_from_bm(bm, name, mat, mods=()):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); TILE.objects.link(o)
    o['mat'] = mat; me.materials.append(None)
    for md in mods:
        if md == 'bevel':
            b = o.modifiers.new('bev', 'BEVEL'); b.width = 0.008; b.segments = 2; b.limit_method = 'ANGLE'
    return o

def box(name, x0, x1, y0, y1, z0, z1, mat, bevel=True, rot=None, pivot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = x0 + (v.co.x + 0.5) * (x1 - x0); v.co.y = y0 + (v.co.y + 0.5) * (y1 - y0); v.co.z = z0 + (v.co.z + 0.5) * (z1 - z0)
    if rot:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(pivot), matrix=Euler(rot).to_matrix())
    return obj_from_bm(bm, name, mat, ('bevel',) if bevel else ())

def uv_panel(name, x0, x1, z0, z1, y, mat):
    """pannello piatto con UV 0..1 (per la maiolica)"""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new()
    vs = [bm.verts.new((x0, y, z0)), bm.verts.new((x1, y, z0)), bm.verts.new((x1, y, z1)), bm.verts.new((x0, y, z1))]
    f = bm.faces.new(vs)
    if f.normal.y > 0: f.normal_flip()
    for l in f.loops:
        l[uvl].uv = ((l.vert.co.x - x0) / (x1 - x0), (l.vert.co.z - z0) / (z1 - z0))
    return obj_from_bm(bm, name, mat)

CUTTERS = []
def opening(x0, x1, z0, z1):
    CUTTERS.append((x0, x1, z0, z1))

def build_wall(mat='plaster', z0=0.0, z1=H):
    # lastra di muro spessa 0.3 m con i vani delle aperture (booleane)
    w = box('wall', 0, W, 0, 0.3, z0, z1, mat, bevel=False)
    for i, (a, b, c, d) in enumerate(CUTTERS):
        ct = box(f'cut{i}', a, b, -0.5, 0.25, c, d, 'plaster', bevel=False)
        TILE.objects.unlink(ct); bpy.context.scene.collection.objects.link(ct); ct.hide_render = True
        md = w.modifiers.new(f'b{i}', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = ct
    return w

# --- elementi -----------------------------------------------------------
def string_course(z0=0.0, h=0.2, out=0.05, mat='stone'):
    box('marcapiano', 0, W, -out, 0.05, z0, z0 + h, mat)
    box('marcapiano_g', 0, W, -out - 0.02, 0.0, z0 + h - 0.05, z0 + h, mat)

def window_frame(cx, w, z0, h, kind='wood', panes=2, curtain=None, transom=True):
    """serramento arretrato nel vano: telaio, vetri, eventuale tenda"""
    y = 0.16; f = 0.06
    fm = 'frame_white' if kind == 'wood' else 'alu'
    box('tel_l', cx - w / 2, cx - w / 2 + f, y, y + 0.06, z0, z0 + h, fm)
    box('tel_r', cx + w / 2 - f, cx + w / 2, y, y + 0.06, z0, z0 + h, fm)
    box('tel_t', cx - w / 2, cx + w / 2, y, y + 0.06, z0 + h - f, z0 + h, fm)
    box('tel_b', cx - w / 2, cx + w / 2, y, y + 0.06, z0, z0 + f, fm)
    if panes == 2: box('tel_m', cx - 0.03, cx + 0.03, y - 0.005, y + 0.06, z0, z0 + h, fm)
    if transom: box('tel_tr', cx - w / 2, cx + w / 2, y - 0.005, y + 0.06, z0 + h * 0.74, z0 + h * 0.74 + 0.045, fm)
    box('vetro', cx - w / 2 + f, cx + w / 2 - f, y + 0.03, y + 0.035, z0 + f, z0 + h - f, 'glass', bevel=False)
    if curtain:
        side, frac = curtain
        cw = (w - 2 * f) * frac
        x0 = cx - w / 2 + f if side == 'l' else cx + w / 2 - f - cw
        box('tenda', x0, x0 + cw, y + 0.025, y + 0.029, z0 + f, z0 + h - f, 'curtain', bevel=False)

def louvers(name, x0, x1, z0, z1, y, mat, angle=0.0, hinge=None):
    """anta di persiana a lamelle; angle = apertura attorno al cardine verticale"""
    objs = []
    t = 0.035
    objs.append(box(name + '_fl', x0, x0 + 0.05, y - t, y, z0, z1, mat))
    objs.append(box(name + '_fr', x1 - 0.05, x1, y - t, y, z0, z1, mat))
    objs.append(box(name + '_ft', x0, x1, y - t, y, z1 - 0.06, z1, mat))
    objs.append(box(name + '_fb', x0, x1, y - t, y, z0, z0 + 0.08, mat))
    objs.append(box(name + '_fm', x0, x1, y - t, y, (z0 + z1) / 2 - 0.055, (z0 + z1) / 2 + 0.055, mat))
    zz = z0 + 0.1
    bm = bmesh.new()
    while zz < z1 - 0.08:
        if abs(zz - (z0 + z1) / 2) > 0.062:
            r = bmesh.ops.create_cube(bm, size=1.0)
            vs = r['verts']
            for v in vs:
                v.co.x = (x0 + 0.05) + (v.co.x + 0.5) * (x1 - x0 - 0.1)
                v.co.y = (y - t / 2) + v.co.y * 0.012
                v.co.z = zz + v.co.z * 0.055
            bmesh.ops.rotate(bm, verts=vs, cent=Vector((0, y - t / 2, zz)), matrix=Matrix.Rotation(math.radians(-35), 3, 'X'))
        zz += 0.05
    objs.append(obj_from_bm(bm, name + '_sl', mat))
    if angle and hinge is not None:
        for o in objs:
            o.data.transform(Matrix.Translation((-hinge[0], -hinge[1], 0)))
            o.data.transform(Matrix.Rotation(angle, 4, 'Z'))
            o.data.transform(Matrix.Translation((hinge[0], hinge[1], 0)))
    return objs

def shutters(cx, w, z0, h, state, mat='shutter'):
    """state: 'open' (aperte contro il muro), 'closed', 'ajar' (una socchiusa), 'half' (una chiusa)"""
    lw = w / 2
    if state == 'closed':
        louvers('pl', cx - lw, cx, z0, z0 + h, 0.12, mat); louvers('pr', cx, cx + lw, z0, z0 + h, 0.12, mat)
    elif state == 'half':
        louvers('pl', cx - w / 2 - lw - 0.005, cx - w / 2 - 0.005, z0, z0 + h, -0.04, mat)
        louvers('pr', cx, cx + lw, z0, z0 + h, 0.12, mat)
    else:
        louvers('pl', cx - w / 2 - lw - 0.005, cx - w / 2 - 0.005, z0, z0 + h, -0.04, mat)
        if state == 'ajar':
            louvers('pr', cx + w / 2 + 0.005, cx + w / 2 + lw + 0.005, z0, z0 + h, -0.04, mat, angle=math.radians(-55), hinge=(cx + w / 2, -0.04))
        else:
            louvers('pr', cx + w / 2 + 0.005, cx + w / 2 + lw + 0.005, z0, z0 + h, -0.04, mat)

def surround(cx, w, z0, h, b=0.13, out=0.035, mat='stone', head='flat', sill=True):
    box('cor_l', cx - w / 2 - b, cx - w / 2, -out, 0.02, z0, z0 + h, mat)
    box('cor_r', cx + w / 2, cx + w / 2 + b, -out, 0.02, z0, z0 + h, mat)
    if head == 'flat':
        box('cor_t', cx - w / 2 - b, cx + w / 2 + b, -out, 0.02, z0 + h, z0 + h + b, mat)
    elif head == 'cornice':
        box('cor_t', cx - w / 2 - b, cx + w / 2 + b, -out, 0.02, z0 + h, z0 + h + b, mat)
        box('cor_tc', cx - w / 2 - b - 0.08, cx + w / 2 + b + 0.08, -out - 0.07, 0.02, z0 + h + b, z0 + h + b + 0.09, mat)
    elif head == 'tympanum':
        box('cor_t', cx - w / 2 - b, cx + w / 2 + b, -out, 0.02, z0 + h, z0 + h + b, mat)
        for s in (-1, 1):
            box('timp', cx - (w / 2 + b + 0.1) * 0.5 * 1.08, cx + (w / 2 + b + 0.1) * 0.5 * 1.08, -out - 0.05, 0.02, z0 + h + b + 0.08, z0 + h + b + 0.16, mat,
                rot=(0, s * math.radians(17), 0), pivot=(cx + s * (w / 2 + b + 0.1) * 0.5, 0, z0 + h + b + 0.12))
    if sill:
        box('davanzale', cx - w / 2 - b - 0.06, cx + w / 2 + b + 0.06, -0.09, 0.2, z0 - 0.08, z0, mat)

def arch_head(cx, w, z0, rise=0.22, b=0.14, mat='stone'):
    """arco ribassato sopra la finestra (stile Liberty), con chiave di volta"""
    n = 9
    R = (w * w / 4 + rise * rise) / (2 * rise); zc = z0 + rise - R
    for i in range(n):
        a0 = -math.asin(w / 2 / R) + i * 2 * math.asin(w / 2 / R) / n
        a1 = a0 + 2 * math.asin(w / 2 / R) / n
        am = (a0 + a1) / 2
        x = cx + math.sin(am) * (R + b / 2); z = zc + math.cos(am) * (R + b / 2)
        L = (R + b) * (a1 - a0) + 0.01
        box('arco', x - L / 2, x + L / 2, -0.04, 0.02, z - b / 2, z + b / 2, mat, rot=(0, am, 0), pivot=(x, 0, z))
    box('chiave', cx - 0.09, cx + 0.09, -0.08, 0.02, z0 + rise - 0.02, z0 + rise + b + 0.1, mat)
    return zc, R

def railing(cx, w, z0, h=1.0, mat='iron', style='bars'):
    box('corrimano', cx - w / 2, cx + w / 2, -0.62, -0.56, z0 + h - 0.04, z0 + h, mat)
    box('base_r', cx - w / 2, cx + w / 2, -0.62, -0.56, z0 + 0.1, z0 + 0.13, mat)
    n = int(w / 0.12)
    for i in range(n + 1):
        x = cx - w / 2 + i * w / n
        box('sbarra', x - 0.012, x + 0.012, -0.6, -0.576, z0, z0 + h, mat, bevel=False)
    if style == 'liberty':
        for i in range(n):
            x = cx - w / 2 + (i + 0.5) * w / n
            box('ricciolo', x - 0.04, x + 0.04, -0.6, -0.58, z0 + h * 0.62, z0 + h * 0.7, mat, rot=(0, math.radians(45), 0), pivot=(x, -0.59, z0 + h * 0.66))

def balcony(cx, w, z0, depth=0.65, mat='stone', style='bars'):
    box('balcone', cx - w / 2, cx + w / 2, -depth, 0.05, z0 - 0.14, z0, mat)
    for s in (-1, 1):
        box('mensola', cx + s * (w / 2 - 0.15) - 0.06, cx + s * (w / 2 - 0.15) + 0.06, -depth + 0.1, 0.0, z0 - 0.4, z0 - 0.14, mat)
    railing(cx, w - 0.04, z0, mat='iron', style=style)

def pot(x, z0, y=-0.4):
    box('vaso', x - 0.13, x + 0.13, y - 0.13, y + 0.13, z0, z0 + 0.22, 'terracotta')
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.2)
    for v in bm.verts: v.co += Vector((x, y, z0 + 0.36))
    obj_from_bm(bm, 'pianta', 'leaves')

def door(cx, w, z0, h, mat='wood', panels=True, fanlight=False):
    y = 0.14
    box('porta', cx - w / 2, cx + w / 2, y, y + 0.05, z0, z0 + h, mat)
    if panels:
        for s in (-1, 1):
            for zz in (0.25, 1.15):
                box('formella', cx + s * w / 4 - w / 4 + 0.08, cx + s * w / 4 + w / 4 - 0.08, y - 0.025, y, z0 + zz, z0 + zz + 0.75, mat)
        box('porta_m', cx - 0.02, cx + 0.02, y - 0.03, y, z0, z0 + h, mat)
    box('maniglia', cx + 0.05, cx + 0.11, y - 0.06, y, z0 + 1.05, z0 + 1.09, 'brass')
    if fanlight:
        box('soprapporta', cx - w / 2, cx + w / 2, y + 0.02, y + 0.03, z0 + h + 0.03, z0 + h + 0.42, 'glass', bevel=False)
        for i in range(5):
            a = math.radians(-60 + i * 30)
            box('raggio', cx - 0.012, cx + 0.012, y - 0.01, y + 0.02, z0 + h + 0.05, z0 + h + 0.4, 'iron', bevel=False, rot=(0, a, 0), pivot=(cx, 0, z0 + h + 0.05))

def grate(cx, w, z0, h, mat='iron'):
    n = int(w / 0.13)
    for i in range(1, n):
        x = cx - w / 2 + i * w / n
        box('inf_v', x - 0.012, x + 0.012, -0.04, -0.016, z0, z0 + h, mat, bevel=False)
    for zz in (0.15, h / 2, h - 0.15):
        box('inf_h', cx - w / 2, cx + w / 2, -0.045, -0.02, z0 + zz - 0.015, z0 + zz + 0.015, mat, bevel=False)

def roller(cx, w, z0, h, down=0.35):
    """avvolgibile: cassonetto + tapparella abbassata di una frazione"""
    y = 0.1
    box('tapparella', cx - w / 2, cx + w / 2, y, y + 0.02, z0 + h * (1 - down), z0 + h, 'roller', bevel=False)

def plinth(h=0.75, mat='plinth', gaps=(), out=0.04):
    xs = [0.0]
    for a, b in sorted(gaps): xs += [a, b]
    xs.append(W)
    for i in range(0, len(xs), 2):
        a, b = xs[i], xs[i + 1]
        if b - a < 0.01: continue
        box('zoccolo', a, b, -out, 0.05, 0, h, mat)
        if h > 0.6: box('zoccolo_c', a, b, -out - 0.02, 0.05, h - 0.05, h, mat)

def pilaster(x, w=0.4, mat='plaster_band'):
    box('lesena', x - w / 2, x + w / 2, -0.06, 0.05, 0, H, mat)

def majolica_image(name, motif=0):
    """fregio di maiolica in stile Chini: fiori stilizzati su fondo crema, ripetibile"""
    w, h = 512, 128
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.zeros((h, w, 4), np.float32); img[..., 3] = 1
    cream = np.array([0.86, 0.80, 0.62]); blue = np.array([0.10, 0.22, 0.52]); ochre = np.array([0.80, 0.52, 0.10])
    green = np.array([0.18, 0.42, 0.25]); turq = np.array([0.15, 0.50, 0.55])
    img[..., :3] = cream
    border = (yy < 8) | (yy > h - 9)
    img[border, :3] = blue
    cell = w / 4
    cx = (xx % cell) - cell / 2; cy = yy - h / 2
    r = np.sqrt(cx * cx + cy * cy); a = np.arctan2(cy, cx)
    petals = r < (34 + 10 * np.cos(a * (6 if motif == 0 else 8)))
    img[petals, :3] = ochre if motif == 0 else turq
    img[r < 14, :3] = blue
    img[r < 6, :3] = ochre
    leaf = (np.abs(cy) < 10 - np.abs(np.abs(cx) - 46) * 0.6) & (np.abs(cx) > 36) & (np.abs(cx) < 62)
    img[leaf, :3] = green
    im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=True)
    im.pixels.foreach_set(img[::-1].ravel())
    im.pack()
    return im

# ------------------------------------------------------------------ palette
def palette():
    spec('plaster', (0.80, 0.80, 0.79), rough=0.92, tint=1.0, bump=0.35, noise=0.10)
    spec('plaster_band', (0.84, 0.84, 0.83), rough=0.9, tint=1.0, bump=0.2, noise=0.05)
    spec('rustic', (0.80, 0.80, 0.79), rough=0.92, tint=1.0, bump=0.3, noise=0.08, grooves=2.6)
    spec('stone', (0.86, 0.83, 0.75), rough=0.75, bump=0.25, noise=0.05)
    spec('plinth', (0.56, 0.55, 0.52), rough=0.8, bump=0.5, noise=0.08)
    spec('frame_white', (0.86, 0.86, 0.83), rough=0.45)
    spec('alu', (0.56, 0.57, 0.58), rough=0.35, metal=0.7)
    spec('glass', (0.07, 0.09, 0.12), rough=0.05, emi=(1.0, 0.70, 0.40)); SPECS['glass']['sky'] = True
    spec('curtain', (0.52, 0.50, 0.46), rough=0.95, emi=(1.0, 0.82, 0.58), grooves=-9.0)
    spec('shutter', (0.07, 0.21, 0.11), rough=0.5)
    spec('shutter_brown', (0.26, 0.15, 0.08), rough=0.55)
    spec('iron', (0.035, 0.035, 0.04), rough=0.45, metal=0.6)
    spec('brass', (0.6, 0.45, 0.15), rough=0.3, metal=0.9)
    spec('wood', (0.24, 0.12, 0.05), rough=0.6, bump=0.15, noise=0.08)
    spec('wood_green', (0.08, 0.19, 0.12), rough=0.55, bump=0.1)
    spec('roller', (0.66, 0.64, 0.59), rough=0.6, grooves=12.0)
    spec('terracotta', (0.55, 0.24, 0.12), rough=0.8)
    spec('leaves', (0.12, 0.32, 0.12), rough=0.9, bump=0.8)

# ------------------------------------------------------------------ tipi di facciata
B1, B2 = 1.6, 4.8   # centri delle due campate

def fac_persiane():
    string_course(0.0, 0.18)
    for cx, st, cur in ((B1, 'ajar', ('l', 0.45)), (B2, 'closed', None)):
        w, z0, h = 1.05, 0.95, 1.7
        opening(cx - w / 2, cx + w / 2, z0, z0 + h)
        window_frame(cx, w, z0, h, curtain=cur); surround(cx, w, z0, h, head='flat'); shutters(cx, w, z0, h, st)
    build_wall()

def fac_balcone():
    string_course(0.0, 0.18)
    w, z0, h = 1.05, 0.95, 1.7
    opening(B1 - w / 2, B1 + w / 2, z0, z0 + h)
    window_frame(B1, w, z0, h, curtain=('r', 0.5)); surround(B1, w, z0, h, head='cornice'); shutters(B1, w, z0, h, 'open')
    w2, z2, h2 = 1.15, 0.2, 2.45
    opening(B2 - w2 / 2, B2 + w2 / 2, z2, z2 + h2)
    window_frame(B2, w2, z2, h2, curtain=('l', 0.35)); surround(B2, w2, z2, h2, head='cornice', sill=False)
    shutters(B2, w2, z2, h2, 'half'); balcony(B2, 2.2, z2); pot(B2 - 0.75, z2); pot(B2 + 0.8, z2, y=-0.35)
    build_wall()

def fac_liberty():
    string_course(0.0, 0.24, out=0.07, mat='stone')
    box('marcapiano_d', 0, W, -0.1, 0.0, 0.17, 0.24, 'stone')
    pilaster(0.0)
    for cx, st, motif in ((B1, 'open', 0), (B2, 'ajar', 1)):
        w, z0, h = 1.0, 0.85, 1.6
        opening(cx - w / 2, cx + w / 2, z0, z0 + h + 0.12)
        window_frame(cx, w, z0, h + 0.1, curtain=('l', 0.4) if motif else None)
        surround(cx, w, z0, h, b=0.15, head=None, sill=True)
        arch_head(cx, w + 0.02, z0 + h)
        for s in (-1, 1):
            box('mensolina', cx + s * (w / 2 + 0.05) - 0.06, cx + s * (w / 2 + 0.05) + 0.06, -0.1, 0.02, z0 - 0.3, z0 - 0.08, 'stone')
        shutters(cx, w, z0, h, st)
        im = majolica_image(f'maj{motif}', motif)
        spec(f'majolica{motif}', (1, 1, 1), rough=0.2, image=im)
        uv_panel('maiolica', cx - 0.6, cx + 0.6, 0.31, 0.49, -0.022, f'majolica{motif}')
        box('maj_cornice', cx - 0.65, cx + 0.65, -0.02, 0.0, 0.28, 0.52, 'stone', bevel=True)
    build_wall()

def fac_moderno():
    box('fascia', 0, W, -0.02, 0.05, 0.0, 0.12, 'plaster_band')
    for cx, down, cur in ((B1, 0.12, None), (B2, 0.48, ('r', 0.5))):
        w, z0, h = 1.45, 0.95, 1.45
        opening(cx - w / 2, cx + w / 2, z0, z0 + h)
        window_frame(cx, w, z0, h, kind='alu', panes=2, curtain=cur, transom=False)
        roller(cx, w, z0, h, down)
        box('cassonetto', cx - w / 2, cx + w / 2, 0.06, 0.1, z0 + h - 0.12, z0 + h, 'roller', bevel=False)
        surround(cx, w, z0, h, b=0.07, out=0.02, mat='plaster_band', head='flat')
    build_wall()

# piani terra --------------------------------------------------------------
def ground(door_mat, win_style='grate', rustic=False, arch=False, modern=False, shutter='shutter'):
    dw, dh = (1.4, 2.25 if arch else 2.5) if not modern else (1.3, 2.3)
    gap = [(B1 - dw / 2 - 0.2, B1 + dw / 2 + 0.2)]
    plinth(0.5 if modern else 0.75, gaps=gap, out=0.03 if modern else 0.04)
    # portone
    opening(B1 - dw / 2, B1 + dw / 2, 0.0, dh + (0.42 if arch else 0))
    if modern:
        window_frame(B1, dw, 0.0, dh, kind='alu', panes=2, transom=False)
        box('pensilina', B1 - 1.0, B1 + 1.0, -0.8, 0.05, dh + 0.25, dh + 0.33, 'alu')
    else:
        door(B1, dw, 0.0, dh, mat=door_mat, fanlight=arch)
        if arch:
            arch_head(B1, dw + 0.02, dh + 0.06, rise=0.36, b=0.16)
            surround(B1, dw, 0.0, dh + 0.06, b=0.16, head=None, sill=False)
        else:
            surround(B1, dw, 0.0, dh, b=0.16, head='cornice', sill=False)
    # finestra
    w, z0, h = (1.05, 1.15, 1.5) if not modern else (1.45, 1.0, 1.4)
    opening(B2 - w / 2, B2 + w / 2, z0, z0 + h)
    window_frame(B2, w, z0, h, kind='alu' if modern else 'wood', curtain=('l', 0.5), transom=not modern)
    if modern:
        roller(B2, w, z0, h, 0.3)
        surround(B2, w, z0, h, b=0.07, out=0.02, mat='plaster_band')
    else:
        surround(B2, w, z0, h, head='flat')
        grate(B2, w, z0, h)
        shutters(B2, w, z0, h, 'open', mat=shutter)
    build_wall('rustic' if rustic else 'plaster')

FACADES = {
    'fac_persiane': fac_persiane,
    'fac_balcone': fac_balcone,
    'fac_liberty': fac_liberty,
    'fac_moderno': fac_moderno,
    'fac_persiane_pt': lambda: ground('wood'),
    'fac_balcone_pt': lambda: ground('wood_green', shutter='shutter'),
    'fac_liberty_pt': lambda: ground('wood', rustic=True, arch=True),
    'fac_moderno_pt': lambda: ground('alu', modern=True),
}

# ------------------------------------------------------------------ render e composizione
def replicate(sc, tile, vertical=True):
    """copie del modulo attorno (sinistra/destra/sopra/sotto) per ombre e occlusione continue"""
    for dx in (-W, 0, W):
        for dz in ((-H, 0, H) if vertical else (0,)):
            if dx == 0 and dz == 0: continue
            e = bpy.data.objects.new(f'inst{dx}_{dz}', None); e.instance_type = 'COLLECTION'; e.instance_collection = tile
            e.location = (dx, 0, dz); sc.collection.objects.link(e)

def render_mode(sc, mode, path):
    set_mode(mode)
    sc.cycles.samples = (64 if FAST else 256) if mode == 'shade' else (8 if FAST else 24)
    sc.cycles.max_bounces = 4 if mode == 'shade' else 0
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path, check_existing=False)
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a)
    a = a.reshape(im.size[1], im.size[0], 4)[..., :3].copy()
    bpy.data.images.remove(im)
    return a

def save(name, arr, colorspace, size=None, quality=90):
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=True)
    im.colorspace_settings.name = colorspace
    rgba = np.concatenate([arr.astype(np.float32), np.ones((h, w, 1), np.float32)], axis=2)
    im.pixels.foreach_set(rgba.ravel())
    if size and (w, h) != size: im.scale(*size)
    for ext, fmt in (('webp', 'WEBP'), ('png', 'PNG')):
        im.filepath_raw = os.path.join(OUT, f'{name}.{ext}'); im.file_format = fmt
        im.save(filepath=im.filepath_raw, quality=quality)
    bpy.data.images.remove(im)

def build(name):
    global TILE
    SPECS.clear(); MATS.clear(); CUTTERS.clear()
    sc, TILE = reset()
    palette()
    FACADES[name]()
    replicate(sc, TILE, vertical=not name.endswith('_pt'))
    tmp = os.path.join(OUT, '_tmp'); os.makedirs(tmp, exist_ok=True)
    A = {m: render_mode(sc, m, os.path.join(tmp, f'{name}_{m}.exr')) for m in ('col', 'shade', 'nrm', 'orm', 'emi')}
    col, shade, nrm, orm, emi = A['col'], A['shade'][..., 0] / 0.8, A['nrm'] * 2 - 1, A['orm'], A['emi']
    # normalizza l'illuminazione sul muro libero (intonaco piatto)
    wall = (orm[..., 0] > 0.5) & (np.abs(nrm[..., 0]) < 0.05) & (np.abs(nrm[..., 1]) < 0.05)
    ref = np.median(shade[wall]) if wall.any() else np.median(shade)
    s = np.clip(shade / max(ref, 1e-4), 0, 1.25)
    final = col * (0.5 + 0.5 * s)[..., None]
    nrm_enc = np.clip(nrm * 0.5 + 0.5, 0, 1)
    nrm_enc[..., 2] = np.clip(nrm_enc[..., 2], 0.5, 1)
    save(f'{name}_col', np.clip(final, 0, 1), 'sRGB')
    save(f'{name}_nrm', nrm_enc, 'Non-Color')
    save(f'{name}_orm', np.clip(orm, 0, 1), 'Non-Color', size=(1024, 512))
    save(f'{name}_emi', np.clip(emi, 0, 1), 'sRGB', size=(1024, 512))
    # anteprima con una tinta pastello, per controllo
    tint = np.array([0.95, 0.82, 0.62])
    prev = final * (1 + (tint - 1) * orm[..., 0:1])
    save(f'_preview_{name}', np.clip(prev, 0, 1), 'sRGB', size=(1024, 512))
    print('FATTO', name)

for n in FACADES:
    if ONLY and n != ONLY: continue
    build(n)
