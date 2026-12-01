"""Ridimensiona le texture delle facciate (png) e salva webp.  Uso: Blender -b --python resize_textures.py -- <in_dir> <out_dir> <w> <h>"""
import bpy, sys, os, glob
a = sys.argv[sys.argv.index('--') + 1:]; src, dst, W, H = a[0], a[1], int(a[2]), int(a[3])
os.makedirs(dst, exist_ok=True)
for p in sorted(glob.glob(os.path.join(src, 'fac_*.png'))):
    name = os.path.basename(p)[:-4]
    im = bpy.data.images.load(p)
    noncolor = name.endswith(('_nrm', '_orm'))
    im.colorspace_settings.name = 'Non-Color' if noncolor else 'sRGB'
    if tuple(im.size) != (W, H): im.scale(W, H)
    im.file_format = 'WEBP'
    im.save(filepath=os.path.join(dst, name + '.webp'), quality=90)
    bpy.data.images.remove(im)
    print('ok', name)
