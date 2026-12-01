import bpy, sys, math, collections
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
o=bpy.data.objects['Blocco_1_3']; me=o.data; uv=me.uv_layers.active.data; col=me.color_attributes['Color']
stats=collections.defaultdict(list); shown=collections.Counter()
for p in me.polygons:
    mn=me.materials[p.material_index].name
    if not (mn.startswith('fac_') or mn.startswith('shop') or mn.startswith('roof') or mn=='industrial'): continue
    ws=[o.matrix_world@me.vertices[v].co for v in p.vertices]; us=[uv[l].uv for l in p.loop_indices]
    # scale: world dist / uv dist along edges
    for i in range(len(ws)):
        j=(i+1)%len(ws); dw=(ws[j]-ws[i]); du=(us[j]-us[i])
        if abs(dw.z)>0.5 and abs(du.y)>1e-4: stats[mn+' h_per_v'].append(abs(dw.z/du.y))
        if abs(dw.z)<0.01 and du.length>1e-4: stats[mn+' w_per_u'].append(dw.length/du.length)
    if shown[mn]<2 and abs(p.normal.z)<0.1:
        shown[mn]+=1
        c=[tuple(round(x,2) for x in col.data[l].color) for l in p.loop_indices] if col.domain=='CORNER' else None
        print('POLY',mn,'z',[round(w.z,2) for w in ws],'uv',[(round(u.x,2),round(u.y,2)) for u in us],'col',c[:1] if c else col.domain)
for k,v in sorted(stats.items()):
    v=sorted(v); print(k, 'median', round(v[len(v)//2],3), 'n', len(v))
# heights of facade polys
zs=collections.Counter()
for p in me.polygons:
    mn=me.materials[p.material_index].name
    if mn.startswith('shop'):
        ws=[o.matrix_world@me.vertices[v].co for v in p.vertices]; zs[(round(min(w.z for w in ws),1),round(max(w.z for w in ws),1))]+=1
print('shop z ranges',zs.most_common(5))
