import bpy,sys
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
for o in list(bpy.data.objects)[:3]: print('OBJ',o.name,o.type,'parent',o.parent.name if o.parent else None,[round(x,3) for x in o.matrix_world.to_euler()],tuple(round(x,2) for x in o.matrix_world.translation))
