"""Export the local meshes from an edited Nederland3D.blend. Keep object names and origins."""
import json
from pathlib import Path
import bpy
from mathutils import Color


def hexcode(material):
    rgb = Color(material.diffuse_color[:3]).from_scene_linear_to_srgb()
    r,g,b = [min(255,max(0,round(v*255))) for v in rgb]
    return (r<<16) | (g<<8) | b


def export(obj):
    scale=obj["web_scale"]
    mesh=obj.data
    mesh.calc_loop_triangles()
    palette=[hexcode(m) for m in mesh.materials]
    vertices=[]; indices=[]; lookup={}
    for tri in mesh.loop_triangles:
        color=palette[tri.material_index]
        for i in tri.vertices:
            v=mesh.vertices[i]
            x,z,y=v.co
            nx,nz,ny=v.normal if tri.use_smooth else tri.normal
            key=(round(x/scale[0],4),round(y/scale[1],4),round(-z/scale[2],4),
                 round(nx*scale[0],3),round(ny*scale[1],3),round(-nz*scale[2],3),color)
            if key not in lookup:
                lookup[key]=len(lookup)
                vertices.extend(key)
            indices.append(lookup[key])
    print(obj.name,len(indices)//3,'triangles')
    return [vertices,indices]


models={obj.name:export(obj) for obj in sorted(bpy.context.scene.objects,key=lambda obj:obj.name)
        if obj.type=='MESH' and 'web_scale' in obj}
if len(models)<33:
    raise RuntimeError('Open models/Nederland3D.blend before exporting.')
Path(__file__).with_name('modellen.json').write_text(json.dumps(models,separators=(',',':')),encoding='utf8')
