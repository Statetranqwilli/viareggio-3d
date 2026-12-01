import bpy, bmesh, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
for o in bpy.context.scene.objects:
    if o.type!='MESH': continue
    me=o.data
    mats=[m.name for m in me.materials]
    print(f"OBJ {o.name:30s} verts {len(me.vertices):7d} faces {len(me.polygons):7d} mats {mats} uv {[u.name for u in me.uv_layers]} col {[c.name for c in me.color_attributes]}")
# detail facade sample
for o in bpy.context.scene.objects:
    if o.type=='MESH' and any(m and m.name.startswith('fac_liberty') for m in o.data.materials):
        me=o.data; uv=me.uv_layers.active.data
        for p in list(me.polygons)[:6]:
            ws=[o.matrix_world@me.vertices[v].co for v in p.vertices]
            us=[tuple(round(c,3) for c in uv[l].uv) for l in p.loop_indices]
            print('POLY n',[round(x,2) for x in p.normal],'z',[round(w.z,2) for w in ws],'uv',us, 'xy',[(round(w.x,1),round(w.y,1)) for w in ws])
        break
