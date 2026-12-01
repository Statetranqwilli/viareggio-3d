import bpy, sys
src, dst = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
# unify duplicate water material
w=bpy.data.materials.get('water')
for o in bpy.data.objects:
    if o.type=='MESH':
        for i,m in enumerate(o.data.materials):
            if m and m.name.startswith('water.') and w: o.data.materials[i]=w
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_image_format='WEBP', export_image_quality=85,
    export_meshopt_compression_enable=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False,
    export_yup=True, export_apply=False, export_materials='EXPORT', export_cameras=False, export_lights=False)
