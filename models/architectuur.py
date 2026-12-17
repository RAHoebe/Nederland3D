"""Parametric Dutch architecture kit, invoked from atelier.py. X along street or nave, Y up, Z across."""
import bmesh
from math import sin, cos, pi, tau

brick='a85739'
sand='e2c197'
slate='404d60'
copper='487e76'
gold='ffbe36'
coal='253844'


def prism_x(c, start, end, profile):
    # Extrude an arbitrary YZ cross section, for ridges and closed gables.
    a=bmesh.new()
    a0=[a.verts.new(point(start,y,z)) for y,z in profile]
    a1=[a.verts.new(point(end,y,z)) for y,z in profile]
    a.faces.new(a0)
    a.faces.new(a1)
    for i in range(len(a0)):
        a.faces.new((a0[i-1],a0[i],a1[i],a1[i-1]))
    bmesh.ops.recalc_face_normals(a,faces=list(a.faces))
    add(a,c)


def front(c,x,y,z,poly,depth=.12):
    a=bmesh.new()
    a0=[a.verts.new(point(x+u,y+v,z-depth/2)) for u,v in poly]
    a1=[a.verts.new(point(x+u,y+v,z+depth/2)) for u,v in poly]
    a.faces.new(a0);a.faces.new(a1)
    for i in range(len(a0)):
        a.faces.new((a0[i-1],a0[i],a1[i],a1[i-1]))
    bmesh.ops.recalc_face_normals(a,faces=list(a.faces))
    add(a,c)


def taper(c,x,y,z,r1,r2,h,n=8):
    a=bmesh.new()
    bmesh.ops.create_cone(a,cap_ends=True,segments=n,radius1=r1,radius2=r2,depth=h)
    add(a,c,(x,y,z))


def lancet(x,y,z,side,w,h):
    for inset,c in enumerate([sand,'413334','294760']):
        a=w*.5-inset*.16
        b=h-inset*.31
        front(c,x,y+inset*.14,z+side*(.06+inset*.11),
              [(-a,0),(a,0),(a,b-a*1.6),(.82*a,b-.85*a),(0,b),(-.82*a,b-.85*a),(-a,b-a*1.6)])
    for k in (-1,1):
        box('bfa780',x+k*w*.138,y+h*.41,z+side*.37,.105,h*.74,.1)
        box(sand,x+k*w*.14,y+h*.75,z+side*.38,.1,w*.44,.12,tilt=k*.67)
    roundel(sand,x,y+h-.96,z+side*.38,.77,.13,12)
    roundel('375471',x,y+h-.96,z+side*.46,.46,.08,12)
    box(sand,x,y+.05,z+side*.28,w+.39,.26,.74)
    box('7f8e93',x,y+h*.41,z+side*.4,w-.49,.09,.07)


def nave():
    begin('kerkschip')
    box(brick,0,6,0,24,12,10)
    box('754738',0,.76,0,24,1.52,10.22)
    prism_x(brick,-12,12,[(11.7,-5),(11.7,5),(18,0)])
    prism_x(slate,-12.18,12.18,[(11.95,-5.43),(11.95,5.43),(18.5,0)])
    box('536472',0,18.48,0,24.5,.32,.4)
    for s in (-1,1):
        for y in (1.65,11.63):box(sand,0,y,5.12*s,24.13,.32,.39)
        for k in range(4):
            x=k*6-9
            lancet(x,2.1,s*5.01,s,3.54,8.9)
            # Slate dormer, projecting hood and a tiny leaded opening.
            box(coal,x,14.2,s*3.65,1.05,1.42,1.4)
            box('829eab',x,14.33,s*4.38,.67,.93,.12)
            front(slate,x,14.89,s*3.89,[(-.86,0),(.86,0),(0,1.23)],1.26)
        for k in range(5):
            x=k*6-12
            for y,h,d in [(1.31,2.62,1.81),(5.16,5.19,1.25),(9.51,3.49,.95)]:
                box('9d4e34',x,y,s*5.34,.73,h,d)
                box(sand,x,y+h/2,s*5.34,.84,.29,d+.19)
        for x in (-12.09,12.09):
            box(sand,x,6.41,s*3.84,.39,12.76,.42)
            box(coal,x,6.12,s*1.58,.26,7.53,1.89)
            box(sand,x,6.12,s*1.58,.32,7.53,.145)
    finish((-33,0,48),(24,18.5,10))


def bell():
    begin('klokkentoren')
    box('a45337',0,11.5,0,7,23,7)
    for y in (2,9,14,21.8,22.64):
        box(sand,0,y,0,7.52,.34,7.52)
    for s in (-1,1):
        for u in (-1,1):
            box('ad603c',3.3*u,11.5,3.3*s,.89,23,.89)
            box(sand,3.3*u,22.92,3.3*s,1.06,.53,1.06)
            taper(slate,3.3*u,24.15,3.3*s,.64,0,2.31)
        for k in (-1,1):
            x=k*1.26
            lancet(x,14.87,3.51*s,s,2.04,6.42)
            box(coal,3.58*s,17.69,x,.31,5.26,1.57)
            for j in range(9):
                box('675248',x,15.46+j*.43,3.93*s,1.58,.19,.15)
                box('675248',3.75*s,15.46+j*.43,x,.16,.19,1.64)
        roundel(gold,0,11.58,s*3.58,4.27,.23,24)
        roundel('193346',0,11.58,s*3.74,3.93,.19,24)
        for i in range(12):
            a=tau*i/12
            box(gold,1.64*cos(a),11.58+1.64*sin(a),s*3.87,.17,.23,.09)
        box(gold,-.53,11.95,s*3.91,.16,1.5,.12,tilt=1)
        box(gold,.49,12.18,s*3.91,.18,1.64,.12,tilt=-.68)
        box(coal,0,3.31,3.58*s,3.6,6.62,.28)
        box('754434',0,3.15,3.75*s,3.12,6.31,.13)
    taper(slate,0,24.6,0,4.88,2.41,3.5)
    taper('374657',0,32.46,0,2.45,.11,12.31)
    taper(gold,0,39.14,0,.1,.1,2.88)
    box(gold,0,39.7,0,1.52,.16,.19)
    leaf(gold,0,38.69,0,.83,.83,.83)
    finish((-12,0,48),(7,40.5,7))


def gate(water):
    begin('waterpoort' if water else 'stadspoort')
    radius=3.46 if water else 2.63
    offset=7.8 if water else 5.22
    n=16 if water else 8
    wall=10 if water else 13
    opening=offset-radius+.25
    spring=1.35 if water else 3.64
    crown=spring+opening*.84
    line=[(opening*cos(pi*j/20),spring+.84*opening*sin(pi*j/20)) for j in range(21)]
    front('a15035',0,0,0,line+[(-opening,crown+2.42),(opening,crown+2.42)],4.7)
    for side in (-1,1):
        for j in range(20):
            a=(j+.5)*pi/20
            box('dba77d',opening*cos(a),spring+.84*opening*sin(a),side*2.39,
                .45,opening*.18,.24,tilt=-a)
        x=side*offset
        for y,d,h,c in [(wall*.5,0,wall,brick),(.63,.19,1.28,'795548'),(2,.13,.29,sand),
                        (wall-1,.17,.37,sand),(wall,.23,.42,'80352a')]:
            roundel(c,x,y,0,(radius+d)*2,h,n,True)
        for k in range(8):
            phi=k*pi/4
            box(coal,x+sin(phi)*(radius-.1),wall*.65,cos(phi)*(radius-.1),.64,1.56,.64)

        if not water:
            taper(slate,x,18,0,3.1,.09,10,8)
            taper(gold,x,23.5,0,.08,.08,1.73)
            leaf(gold,x,23.54,0,.47,.48,.47)
        else:
            taper(slate,x,11.67,0,3.98,.12,3.32,8)
            taper(gold,x,13.63,0,.08,.08,.86)
    for i in range(-2,3):
        box(coal,i*opening*.37,crown+1.32,0,.46,1.17,4.84)
    box(sand,0,crown+2.49,0,offset*2,.24,5.07)
    if not water:
        prism_x('3a4655',-offset,offset,[(crown+2.63,-2.74),(crown+2.63,2.74),(crown+6.48,0)])
    else:
        for i in range(-4,5):box(brick,i*1.34,crown+3.01,-2,.78,1.01,.71)
    finish((18 if water else 1,0,48))


def wing():
    begin('kloostervleugel')
    box('a25b40',0,3.89,0,24,7.78,8)
    box('734635',0,.32,0,24,.64,8.21)
    prism_x(brick,-12,12,[(7.76,-4),(7.76,4),(12,0)])
    prism_x('a94731',-12.31,12.31,[(7.88,-4.41),(7.88,4.41),(12.48,0)])
    box('e17c49',0,12.48,0,24.77,.27,.25)
    for s in (-1,1):
        box(sand,0,7.67,s*4.12,24.27,.38,.48)
        for k in range(8):
            x=k*3-10.5
            for y in (2.19,5.76):
                box(sand,x,y,4.05*s,1.82,2.72,.23)
                box('24455c',x,y,4.2*s,1.44,2.4,.15)
                box(ivory,x,y,4.3*s,.104,2.48,.13)
                box(ivory,x,y+.45,4.3*s,1.61,.12,.12)
            if k%2==0:
                box(ivory,x,9.27,3.08*s,1.54,1.72,1.16)
                box(coal,x,9.32,3.71*s,1.11,1.36,.1)
                box('445161',x,10.2,3.13*s,1.95,.23,1.38)
    finish((-34,0,65),(24,12.48,8))

def entrance():
    begin('entree')
    box('dcd6c7',0,.1,.63,4.32,.2,1.52)
    box('334558',0,1.68,0,3.98,3.12,.29)
    for s in (-1,1):
        for x in (.68,1.61):
            box('24455c',x*s,1.63,.19,1.21 if x<1 else .53,2.77,.12)
            box('699aab',x*s,2.35,.27,1.21 if x<1 else .53,.58,.06)
        box('d3d9d3',1.98*s,1.7,.32,.16,3.4,.74)
        box('e9b955',s*.19,1.45,.32,.061,.74,.121)
    box('274858',0,3.33,.81,4.77,.28,2.14)
    box('fff8bd',0,3.17,1.73,3.93,.074,.15)
    finish((-14,0,63))


def terrace(i):
    begin('rijwoning'+str(i))
    brick=['bd6144','815044','cf9061'][i]
    tile=['b84b2f','3a4b5a','596675'][i]
    box(brick,0,2.99,0,6,5.98,9.4)
    box('69473d',0,.25,0,6.03,.51,9.58)
    prism_x(brick,-3,3,[(5.97,-4.7),(5.97,4.7),(9.1,0)])
    prism_x(tile,-3.02,3.02,[(6,-5.1),(6,5.1),(9.4,0)])
    box('653d2e',0,9.42,0,6.01,.18,.24)
    box(brick,2.33,8.52,-1.34,.83,2.64,.8)
    box(coal,2.33,9.89,-1.34,1,.14,1.01)
    for s in (-1,1):
        box('ebe7d1',0,5.9,s*4.86,6.02,.36,.48)
        for k in range(1,11):
            box('d77146' if not i else '667382',0,6+k*.303,s*(5.14-k*.45),6.02,.067,.088)
        if i!=1:
            for x in (-1.35,1.35):
                box('274362',x,7.36,3.22*s,2.44,.17,1.44)
                for k in range(5):box('40729c',x,7.23+k*.24,s*(3.46-k*.33),2.33,.15,.336)
        else:
            box(white,0,7.26,s*3.22,4,1.65,1.71)
            box(coal,0,8.14,s*3.22,4.31,.16,1.96)
            box(glass,0,7.31,s*4.11,3.72,1.24,.15)
            box(white,0,7.29,s*4.23,.14,1.29,.1)
        for x,y,w in [(-1.3,4.47,2.05),(1.3,4.47,2.05),(.83,1.83,3.19)]:
            box('f1e4c7',x,y,s*4.76,w+.3,1.95,.23)
            box(glass,x,y,s*4.9,w,1.72,.13)
            box('7296ad',x,y+.6,s*4.99,w,.48,.06)
            box(white,x,y,s*5.04,.094,1.74,.06)
            box(white,x,y+.31,s*5.04,w,.09,.06)
            box('ded3bf',x,y-.97,s*4.88,w+.39,.14,.56)
        box('e4d7b6',-1.78,1.38,s*4.81,1.51,2.76,.24)
        box(['274952','7d3e2e','265441'][i],-1.78,1.29,s*4.97,1.19,2.58,.15)
        box('abc3b7',-1.78,1.89,s*5.07,.75,.91,.08)
        box(gold,-1.78,1.19,s*5.07,.49,.09,.08)
        box('394957',-1.78,2.86,s*5.1,1.97,.16,1.32)
        box('537341',.87,.42,s*5.26,3.28,.82,.71,.12)
    finish((i*8,0,64),(6,9.4,9.4))


nave()
bell()
gate(True)
gate(False)
wing()
entrance()
for index in range(3):
    terrace(index)
