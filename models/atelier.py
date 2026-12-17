"""Blender 5.3 • Nederland3D. Run from repository root with --background --python models/atelier.py."""
import bpy
import bmesh
import runpy
import random
from math import cos, sin, tau, pi
from mathutils import Vector, Matrix
from pathlib import Path

root = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.view_settings.view_transform = 'Standard'
random.seed(134)
materials = {}
ink, tyre, rim, glass, reflection = '182835', '212431', 'bac8ce', '24455c', '4b7f95'
white, ivory, light, red, yellow, blue = 'f7f9ee', 'ffe9bc', 'fff8bd', 'f03d29', 'ffbd04', '104493'


def material(hexcode):
    if hexcode not in materials:
        m = bpy.data.materials.new('#' + hexcode)
        m.diffuse_color = [((int(hexcode[i:i+2],16)/255 + .055)/1.055)**2.4 for i in [0,2,4]] + [1]
        m.roughness = .28 if hexcode in (glass, reflection) else .7
        materials[hexcode] = m
    return materials[hexcode]


def begin(name):
    global bm, slots, current
    current = name
    bm = bmesh.new()
    slots = []


def point(x,y,z):
    return Vector((x,-z,y))


def add(obj, color, center=(0,0,0), size=(1,1,1), tilt=0, smooth=False):
    if color not in slots:
        slots.append(color)
    for f in obj.faces:
        f.material_index = slots.index(color)
        f.smooth = smooth
    rot = Matrix.Rotation(tilt,3,'Y')
    for v in obj.verts:
        x,z,y = v.co
        v.co = point(*center) + rot @ Vector((x*size[0], z*size[2], y*size[1]))
    obj.verts.index_update()
    vs = [bm.verts.new(v.co) for v in obj.verts]
    for f in obj.faces:
        face = bm.faces.new([vs[v.index] for v in f.verts])
        face.material_index = f.material_index
        face.smooth = f.smooth
    obj.free()


def box(c,x,y,z,w,h,d,r=0,tilt=0):
    a=bmesh.new()
    bmesh.ops.create_cube(a,size=1)
    bmesh.ops.scale(a,vec=(w,d,h),verts=list(a.verts))
    if r:
        bmesh.ops.bevel(a,geom=list(a.edges)+list(a.verts),offset=min(r,.46*min(w,h,d)),segments=2,profile=.55,affect='EDGES')
    add(a,c,(x,y,z),tilt=tilt)


def roundel(c,x,y,z,diameter,length,n=10,vertical=False):
    a=bmesh.new()
    bmesh.ops.create_cone(a,cap_ends=True,segments=n,radius1=diameter/2,radius2=diameter/2,depth=length)
    if not vertical:
        bmesh.ops.rotate(a,matrix=Matrix.Rotation(pi/2,3,'X'),verts=list(a.verts))
    add(a,c,(x,y,z))


def leaf(c,x,y,z,w,h,d,n=1):
    a=bmesh.new()
    bmesh.ops.create_icosphere(a,subdivisions=n,radius=.55)
    for v in a.verts:
        v.co *= random.uniform(.91,1.08)
    add(a,c,(x,y,z),(w,h,d),smooth=True)


def loft(c,sections):
    # Horizontal cross-sections with chamfered corners, from sill to roof.
    a=bmesh.new()
    prev=None
    for y,back,front,w,r in sections:
        ring=[a.verts.new(point(x,y,z)) for x,z in [(back+r,w),(front-r,w),(front,w-r),(front,r-w),(front-r,-w),(back+r,-w),(back,r-w),(back,w-r)]]
        if prev is None:
            a.faces.new(ring[::-1])
        else:
            for i in range(8):
                a.faces.new((prev[i-1],prev[i],ring[i],ring[i-1]))
        prev=ring
    a.faces.new(prev)
    bmesh.ops.recalc_face_normals(a,faces=list(a.faces))
    add(a,c)


def finish(position,scale=(1,1,1)):
    mesh=bpy.data.meshes.new(current)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(current,mesh)
    scene.collection.objects.link(obj)
    for c in slots:
        mesh.materials.append(material(c))
    obj.location=point(*position)
    obj["web_scale"]=scale


def wheels(locations,radius,width):
    for x in locations:
        for s in (-1,1):
            roundel(tyre,x,radius,s*(width-.14),2*radius,.36,12)
            roundel(rim,x,radius,s*(width+.055),1.25*radius,.06)
            roundel('52616c',x,radius,s*(width+.095),.61*radius,.04)


def train(kind,front):
    begin(kind+('Front' if front else ''))
    double=kind=='ic'
    protos=kind=='valley'
    h=4.82 if double else 4.12
    paint='8154b8' if protos else yellow if double else white
    band=ink if protos else blue
    end=9.94 if front else 9.82
    shoulder=end-(1.85 if front else .22)
    box(ink,0,.72,0,18.9,.85,2.95,.19)
    for bogie in (-6.7,6.7):
        wheels([bogie-1,bogie+1],.46,1.37)
        box('42515c',bogie,.69,0,3.8,.47,3.23)
    box('61717f',0,.62,0,8.35,.76,3.15,.12)
    loft(paint,[(.75,-9.6,end-.18,1.48,.26),(1.2,-9.83,end,1.73,.27),
                (2.12,-9.83,end,1.77,.27),(h-.47,-9.83,shoulder,1.68,.22),(h,-9.6,shoulder-.15,1.31,.23)])
    box('647785',-.8,h,0,16.9,.14,2.5,.06)
    for u in (-5.85,4.6):
        box('acbac1',u,h+.13,0,3.5,.27,2.1,.12)
        for k in range(7):
            box('526270',u-.87+.29*k,h+.27,0,.115,.045,1.51)
    for s in (-1,1):
        for row in ([1.94,3.81] if double else [2.67]):
            z=s*(1.744 if row<3 else 1.706)
            box(band,-.65,row,z,17.4,1.21,.115)
            for i in range(10):
                u=-8.88+i*1.78
                if i in (1,8) or (front and i==9):continue
                box(glass,u,row,z+s*.068,1.49,.89,.06)
                box(reflection,u,row+.255,z+s*.101,1.46,.22,.025)
        for x in (-7.1,5.36):
            box(ink,x,2.34,s*1.82,1.61,2.61,.12)
            for e in (-1,1):
                box('50cda8' if protos else yellow,x+e*.39,2.34,s*1.9,.735,2.49,.08)
                box(glass,x+e*.39,2.69,s*1.949,.5,1.03,.024)
            box(rim,x,1.06,1.85*s,1.86,.13,.38)
        if protos:
            for i,c in enumerate(['62439c','7450be','675ec5','537bcb','369bd0','31bcb9','60cc92','9bd74e']):
                box(c,-8.32+i*2.19,1.49,s*1.78,2.19,.86,.06)
            box(white,-.69,3.49,s*1.72,17.65,.26,.12)
        elif not double:
            box(yellow,-.7,1.3,s*1.77,17.55,.47,.12)
        else:
            box('ffce32',-1,2.92,s*1.76,16.55,.28,.09)
    if front:
        # Rounded cab brow, swept windshield and recessed lamp surrounds.
        a='75d344' if protos else yellow
        loft(a,[(.89,7.77,9.91,1.42,.25),(1.56,7.77,10.06,1.76,.39),
                (2.23,7.77,10.02,1.77,.41),(h-.38,7.77,8.24,1.69,.29),(h+.04,7.82,8.1,1.33,.12)])
        loft(ink,[(2.24,7.98,10.08,1.775,.46),(h-.38,7.98,8.36,1.72,.29)])
        loft('32516a',[(2.48,9.47,9.99,1.39,.19),(h-.52,8.02,8.53,1.21,.17)])
        for s in (-1,1):
            box(ink,10.02,1.85,s*.97,.16,.51,.73,.075)
            box(light,10.116,1.89,s*.97,.083,.23,.49,.038)
            box(red,10.11,1.65,s*.97,.06,.085,.29)
        box(ink,9.92,1.13,0,.41,.61,.8,.14)
        box(light,8.5,h-.42,0,.21,.13,.4)
    for sign in ([-1] if front else [-1,1]):
        box(ink,sign*9.88,2.59,0,.48,3.07,2.93,.16)
        for dx in [-.15,0,.15]:box('414958',sign*(9.88+dx),2.57,0,.07,3.19,3.07)
    if not front:
        for s in (-1,1):
            box(ink,-2,h+.54,s*.63,2.36,.1,.1,tilt=.34)
            box(ink,-2,h+1.32,s*.63,2.36,.1,.1,tilt=-.34)
        box(ink,-3.12,h+1.71,0,.24,.1,2.23)
    finish((11 if front else -11,0,6*['ic','spr','valley'].index(kind)))



def bus():
    begin('bus')
    box(ink,0,.61,0,11.8,.61,2.77,.25)
    box('ffca0b',0,1.98,0,12.25,2.89,2.87,.32)
    box(ink,0,2.31,0,12.34,1.66,2.94,.18)
    box('e7edec',-.5,3.54,0,9.2,.43,2.41,.2)
    box('738a93',-2.95,3.75,0,2.77,.21,1.95,.1)
    for i in range(10): box(ink,-4+i*.25,3.86,0,.12,.04,1.45)
    wheels([-3.8,3.61],.59,1.47)
    for s in (-1,1):
        for i in range(8):
            x=-5.15+1.47*i
            if s==1 and i in (3,7):
                box(ink,x,1.64,1.49,1.47,2.58,.11)
                for k in (-1,1): box(glass,x+k*.35,1.71,1.56,.59,2.24,.05)
                box(yellow,x,.45,1.59,1.46,.11,.17)
            else:
                box(glass,x,2.26,1.48*s,1.36,1.33,.034)
                box(reflection,x,2.62,1.505*s,1.34,.29,.02)
        box('3676a7',-2.76,1.38,1.45*s,6.21,.19,.085)
        box(ink,5.6,2.92,1.67*s,.14,.12,.68)
        box(ink,5.6,2.66,1.94*s,.19,.57,.23,.08)
        box(light,6.13,1.11,s*1.03,.11,.28,.45,.05)
        box(red,-6.11,1.04,s*1.01,.12,.65,.25)
    box('26465d',6.18,2.05,0,.065,1.53,2.59)
    box(ink,6.19,2.96,0,.11,.46,2.51)
    for i in range(15): box('ffc64c',6.26,2.96,-1.03+i*.148,.02,.13+(i%3)*.06,.094)
    box(ink,6.135,.91,0,.1,.47,1.67)
    box(yellow,6.21,.85,0,.05,.22,.59)
    finish((-14,0,18))


def car(i):
    begin('car'+str(i))
    if i==8:
        box('26323d',0,.8,0,13.3,.55,2.47)
        box('ebf2ed',-1.6,2.76,0,10.36,3.38,2.83,.18)
        for s in (-1,1):
            box('29729c',-1.61,2.58,s*1.42,10.26,.68,.05)
            box(yellow,-1.61,1.32,s*1.42,10.26,.14,.05)
            box(red,-6.83,.9,s*1.03,.14,.37,.45)
        box('d8442e',5.39,2.5,0,3.15,3.41,2.84,.32)
        box(glass,5.71,2.78,0,2.59,1.31,2.88,.18)
        for j in range(4):box(ink,6.98,1.14+.2*j,0,.09,.11,1.98)
        for s in (-1,1):box(light,6.97,1.01,1.12*s,.13,.36,.39)
        wheels([-5.98,-4.75,-3.52,3.02,5.47],.56,1.42)
    else:
        paint=['fc6c45','138eab','f1f3eb','f9ba16','2f5481','a1b9c8','ca3741','375555'][i]
        SUV=i%2
        box(ink,0,.42,0,4.52,.37,1.96,.14)
        loft(paint,[(.4,-2.36,2.38,.98,.18),(.78,-2.48,2.47,1.08,.24),
                    (1.04,-2.4,2.34,1.05,.21),(1.21,-2.19,1.6,.91,.19)])
        rear=-2.25 if SUV else -1.87
        h=1.8 if SUV else 1.63
        loft('244357',[(1.05,rear,1.61,1,.17),(h,rear+.49,.81,.82,.16)])
        box(paint,(rear+1.32)/2,h,0, .85-rear-.46,.14,1.65,.068)
        for s in (-1,1):
            box(ink,-.31,1.39,s*.905,.16,h-.98,.15)
            box(paint,1.18,1.24,s*1.071,.31,.16,.29)
            box(light,2.436,.91,s*.66,.105,.23,.48)
            box(red,-2.42,.84,s*.69,.16,.24,.53)
            if SUV:box(ink,-.31,h+.106,s*.65,1.91,.094,.1)
        box(ink,2.45,.65,0,.08,.28,.95)
        for s in (-1,1):box('ffcf37',2.509*s,.62,0,.047,.16,.49)
        wheels([-1.53,1.55],.394,1.03)
    finish((0 if i==8 else -18+(i%4)*6,0,30 if i==8 else 22+i//4*4))


def house(i):
    begin('huis'+str(i))
    brick=['bd6343','e5a464','a24532','f0d7aa'][i]
    tile=['ba472e','43586a','a83e26','d66939'][i]
    line=['e86236','647384','cd5134','f6854b'][i]
    box(brick,0,3,0,6,6,10)
    box('724837',0,.25,0,6.06,.5,10.07)
    for s in (-1,1):
        # Pitched clay roof with raised courses, ridge, fascia and gutters.
        box(tile,s*1.52,7.53,0,4.63,.32,10.48,tilt=s*pi/4)
        for k in range(1,10):
            t=k*.324
            box(line,s*(t+.13),9.14-t,0,.078,.073,10.52)
        box(ink,s*3.13,5.98,0,.24,.22,10.48)
        box(brick,0,6.1,s*4.92,4.21,4.21,.16,tilt=pi/4)
        for side in (-1,1):
            box(ivory,side*1.56,7.49,s*5.25,4.61,.21,.15,tilt=side*pi/4)
        if i==2:
            for j in range(4):
                box(brick,0,6.42+.82*j,s*5.31,5.93-j*1.54,.9,.42)
                box(ivory,0,6.85+.82*j,s*5.31,6.08-j*1.54,.15,.57)
        for x,y,w in [(-1.48,4.46,1.7),(1.48,4.46,1.7),(1.02,1.82,2.64),(0,7.09,1.13)]:
            z=5.56 if y>6 and i==2 else 5.075
            h=1.36 if y>6 else 1.92
            box(ivory,x,y,s*z,w+.26,h+.25,.22)
            box(glass,x,y,s*(z+.13),w,h,.09)
            box('6096a5',x,y+h*.32,s*(z+.18),w,h*.31,.038)
            box(white,x,y,s*(z+.21),.09,h,.05)
            box(white,x,y+h*.15,s*(z+.21),w,.088,.05)
            box('f1d6b3',x,y-h*.51,s*(z+.14),w+.39,.14,.46)
        box(ivory,-1.65,1.47,s*5.09,1.64,2.95,.18)
        box(['265356','4f615f','164c49','974539'][i],-1.65,1.38,s*5.21,1.35,2.76,.12)
        box('608294',-1.65,2.27,s*5.28,1.09,.61,.05)
        box(yellow,-1.65,1.1,s*5.28,.45,.07,.07)
        box('6d514a',.91,.74,s*5.51,2.64,.42,.49)
        box('4e9241',.91,1.01,s*5.5,2.55,.29,.51)
        for k in range(5):leaf('fb5952' if k%2 else 'ffbb26',k*.49,1.21,s*5.52,.26,.31,.29)
        for u in (-2.51,1.27):
            box(ivory,s*3.03,4.66,u,.15,1.66,1.62)
            box(glass,s*3.13,4.66,u,.09,1.47,1.42)
        if i%2==0:
            box('e4d7b6',s*1.85,7.07,.23,1.63,1.95,3.12)
            box(ink,s*1.85,8.08,.23,1.95,.22,3.45)
            box(glass,s*2.7,7.21,.23,.14,1.34,2.76)
            box(white,s*2.79,7.21,.23,.09,1.39,.14)
    roundel(line,0,9.12,0,.42,10.61,8)
    box(brick,.96,8.61,-2.71,1.03,2.54,.94)
    box(ink,.96,9.94,-2.71,1.21,.22,1.16)
    finish((26+8*i,0,0),(6,9,10))


def tree(i):
    begin('boom'+str(i))
    roundel('794535',0,2.36,0,.61,4.72,7,True)
    leaves=[('36794c','529c42','84be38','afd849'),('207558','368944','60ac45','8bce49'),
            ('b45767','d48187','ffafb6','ffd5bc')][i]
    for j in (-1,1):
        box('754231',j*.83,3.46,0,.35,3.23,.33,tilt=j*.63)
    for j in range(7):
        a=tau*j/7
        leaf(leaves[j%2],1.84*cos(a),4.78+.48*random.random(),1.86*sin(a),3.7,3.73,3.38)
    for j in range(6):
        a=tau*j/6+.45
        leaf(leaves[1+j%2],1.69*cos(a),6.4+.67*random.random(),1.64*sin(a),3.81,4.22,3.8,2)
    leaf(leaves[2],.1,8.03,.15,4.36,4.45,4.31,2)
    for j in range(8):
        a=tau*j/8
        leaf(leaves[3],2.08*cos(a),7.65+.78*random.random(),2.13*sin(a),1.91,1.79,1.86)
    finish((27+i*9,0,13),(7.5,10,7.5))


def tower():
    begin('toren')
    brick,stone,slate,gold='996045','d8b27b','354457','ffc046'
    # Two square Gothic stages. The clock dials sit just below the lantern.
    for y,h,w in [(0,29,14.4),(29,27,12.3)]:
        box(brick,0,y+h/2,0,w,h,w)
        for t in (y+.85,y+3.1,y+h-1.6,y+h-.5):
            box(stone,0,t,0,w+.9,.48,w+.9)
        for sx in (-1,1):
            for sz in (-1,1):
                u=w*.48
                box('b37b51',sx*u,y+h/2,sz*u,1.98,h,1.98)
                for t in (4,13,h-2):
                    box(stone,sx*u,y+t,sz*u,2.29,.57,2.29)
                if y:
                    roundel(stone,sx*u,y+h+.46,sz*u,1.63,3.8,8,True)
                    box(slate,sx*u,y+h+2.7,sz*u,1.01,1.6,1.01)
        for i in range(4):
            angle=i*pi/2
            def facade(c,x,v,depth,width,height,thickness):
                box(c,x*cos(angle)-depth*sin(angle),v,depth*cos(angle)+x*sin(angle),
                    width if i%2==0 else thickness,height,thickness if i%2==0 else width)
            for x in (-3.35,0,3.35):
                top=y+h-7 if y==0 else y+h-10
                bottom=y+5
                d=w/2+.11
                facade('d2a470',x,(top+bottom)/2,d,2.91,top-bottom,.36)
                facade('423b38',x,(top+bottom)/2,d+.23,2.28,top-bottom-.31,.2)
                for j in range(5):
                    facade(stone,x,top+.51*j,d,2.85-.52*j,.54,.39)
                    if j<4: facade('423b38',x,top+.5*j,d+.24,2.23-.5*j,.51,.18)
                facade(stone,x,(top+bottom)/2+.35,d+.46,.21,top-bottom+1.1,.19)
            if y:
                for j in range(24):
                    a=tau*j/24
                    facade(gold,2.27*sin(a),50.34+2.27*cos(a),w/2+.67,.21,.25,.19)
                    if j<12:
                        facade(gold,-j*.12,50.34+j*.072,w/2+.78,.24,.21,.22)
                        facade(gold,j*.107,50.34+j*.127,w/2+.78,.22,.21,.24)
        if y:
            for i in range(2):
                for c,d,l in [(gold,5.48,12.98),(ink,5.1,13.23)]:
                    a=bmesh.new()
                    bmesh.ops.create_cone(a,cap_ends=True,segments=32,radius1=d/2,radius2=d/2,depth=l)
                    bmesh.ops.rotate(a,matrix=Matrix.Rotation(pi/2,3,'Y' if i else 'X'),verts=list(a.verts))
                    add(a,c,(0,50.34,0))
    roundel('674d42',0,65,0,9.21,18,8,True)
    for k in range(8):
        x,z=5.1*cos(k*pi/4),5.1*sin(k*pi/4)
        roundel(stone,x,65,z,1.14,18,7,True)
        roundel('b97f50',x,64,z,1.37,13.5,7,True)
        roundel(stone,x,74,z,1.58,2,7,True)
    for t,d in [(56.6,14.8),(58,12.6),(72.3,12.1),(74,13.42)]:
        roundel(stone,0,t,0,d,.84,8,True)
    for bottom,top,r1,r2 in [(74,77,6.6,3.6),(77,79,3.6,2.51),(79,83,2.51,2.5),
                              (83,85,2.54,4.14),(85,87,4.14,3.93),(87,91,3.93,.89),(91,95,.89,.12)]:
        a=bmesh.new()
        bmesh.ops.create_cone(a,cap_ends=True,segments=12,radius1=r1,radius2=r2,depth=top-bottom)
        add(a,slate,(0,(top+bottom)/2,0))
    roundel(gold,0,95.32,0,.26,6,8,True)
    box(gold,0,97,0,2.26,.24,.24)
    leaf(gold,0,94,0,1.29,1.1,1.29,2)
    finish((69,0,0))


tower()
for kind in ['ic','spr','valley']:
    for front in (False,True): train(kind,front)
bus()
for i in range(9): car(i)
for i in range(4): house(i)
for i in range(3): tree(i)
runpy.run_path(str(root/'architectuur.py'),init_globals=globals())
runpy.run_path(str(root/'straat.py'),init_globals=globals())
runpy.run_path(str(root/'export.py'))
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.overlay.show_overlays=False
        area.spaces.active.region_3d.view_distance=90
        area.spaces.active.region_3d.view_location=(21,-13,9)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Nederland3D.blend'),compress=True)
