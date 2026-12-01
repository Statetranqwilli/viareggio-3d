import bpy,sys
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
n=sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH'); print('IMPORT OK faces',n,'images',len(bpy.data.images))
im=bpy.data.images['fac_liberty_col']; print('IMG',im.size[:], im.has_data or im.pixels[0])
