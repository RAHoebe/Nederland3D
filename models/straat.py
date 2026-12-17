"""Lightweight city models. Local +X is the direction of travel. Legs are posed in Three.js."""
def person(x, y, coat, hair, riding=False):
    skin = 'eeb488' if coat != 'ed9040' else 'af7255'
    box(coat,x,y+.31,0,.33,.62,.49,.09,.19 if riding else 0)
    box(ink,x-.025,y+.02,0,.31,.16,.41,.035)
    roundel(skin,x+.028,y+.63,0,.19,.19,8,True)
    leaf(skin,x+.06,y+.815,0,.4,.46,.39,2)
    leaf(hair,x+.024,y+.956,0,.455,.28,.435,2)
    box(hair,x-.091,y+.851,0,.155,.235,.368,.036)
    if coat=='ed9040':
        box('43787c',x+.173,y+.94,0,.28,.046,.36,.02)
    for sign in (-1,1):
        for i in [0,1]:
            box(coat,x+(.121+.218*i if riding else .02*i),y+.394-i*(.13 if riding else .25),sign*.27,
                .147,.327 if riding else .29,.145,.034,-1.03 if riding else -.09)
        leaf(skin,x+(.51 if riding else .038),y+(.172 if riding else -.036),sign*.27,.15,.166,.14)
    if not riding:
        box('445b65',x-.193,y+.29,0,.197,.409,.371,.05)
        box('f0b547',x-.286,y+.258,0,.034,.106,.27)


for k, coat in enumerate(['da5342','207d94','ed9040','73884b']):
    begin('wandelaar'+str(k))
    person(0,.852,coat,'6d4035' if k%2 else '2b292a')
    finish((32+k*1.6,0,29))


def rod(c,a,b,width,z):
    import math
    dx,dy=b[0]-a[0],b[1]-a[1]
    box(c,(a[0]+b[0])/2,(a[1]+b[1])/2,z,math.hypot(dx,dy),width,width,0,-math.atan2(dy,dx))


for k, coat in enumerate(['ed9040','346e98']):
    begin('fiets'+str(k))
    for x in (-.643,.643):
        for j in range(14):
            a=tau*j/14
            box(tyre,x+.327*cos(a),.357+.327*sin(a),0,.166,.054,.056,0,-a-pi/2)
        for j in range(4):
            box('bfc6c3',x,.357,0,.635,.019,.019,0,j*pi/4)
        roundel(ink,x,.357,0,.121,.11,8)
    for a,b in [((-.643,.357),(-.12,.356)),((-.643,.357),(-.242,.848)),((-.12,.356),(-.242,.958)),
                ((-.12,.356),(.46,.79)),((-.242,.848),(.46,.81)),((.643,.357),(.348,1.14))]:
        rod('1a5259',a,b,.066,0)
    box(ink,-.22,.93,0,.31,.082,.209,.03)
    box(ink,.329,1.13,0,.071,.061,.649)
    box('934f35',-.685,.748,0,.5,.068,.258)
    box(light,.56,.852,0,.089,.092,.084)
    box(red,-.932,.718,0,.084,.085,.081)
    person(-.185,.965,coat,'4f3730',True)
    finish((40+k*3,0,28))


for k,c in enumerate(['20546a','96362a','f1e7c7']):
    begin('sloep'+str(k))
    loft(c,[(-.07,-2.16,2,.73,.32),(.49,-2.46,2.52,1.01,.57),(.66,-2.5,2.6,1.04,.63)])
    loft('e1c192',[(.66,-2.53,2.64,1.07,.6),(.73,-2.53,2.64,1.07,.6)])
    loft('82604b',[(.728,-2.3,2.32,.914,.607),(.76,-2.3,2.32,.914,.607)])
    for i in (-1.78,-.32,1.46):
        box('d09457',i,.81,0,.41,.14,1.82,.036)
    for z in (-1.026,1.026):
        for x in (-1.38,.21,1.4):
            leaf(white,x,.53,z,.211,.43,.207)
    box(ink,-2.55,.59,0,.49,.61,.523,.09)
    box('dbb991',-.46,1.01,0,.23,.38,.72,.07)
    leaf('285c72',-.67,1.18,.34,.54,.73,.51)
    leaf('efa971',-.65,1.65,.34,.4,.45,.4,2)
    leaf(ivory,-.66,1.788,.34,.43,.291,.44)
    if k==2:
        for i in (-1.86,1.29):
            for z in (-.91,.91):box(ink,i,1.38,z,.046,1.36,.046)
        box('3a8887',-.271,2.06,0,3.55,.12,2.1,.05)
    finish((35+k*6,0,34))

begin('schip')
loft('21495e',[(-.21,-11,11,1.65,1.15),(1.3,-12,12,2.38,1.69)])
box('b68459',-.27,1.38,0,20,.175,4.52)
box(ivory,-1,2.1,0,14.4,1.61,4.08,.14)
for i in range(-7,6):
    for sign in (-1,1):box(glass,i,2.36,2.05*sign,.88,.81,.083)
box('5f8c99',-1,2.96,0,14.9,.154,4.3)
box(white,4.09,3.65,0,3.77,1.44,3.34,.12)
box(glass,4.09,4,0,3.87,.646,3.39,.06)
box(white,4.09,4.47,0,4,.27,3.63)
roundel(ink,4,5.63,0,.16,2.37,8,True)
box(red,-9.6,2.6,0,1.31,2.38,1.27)
finish((9,0,40))

def wing(c,coords,sign,level):
    a=bmesh.new()
    sides=[]
    for y in (level,level+.35):
        sides.append([a.verts.new(point(x,y+.051*z,sign*z)) for x,z in coords])
    a.faces.new(sides[0])
    a.faces.new(sides[1])
    for i in range(len(coords)):
        a.faces.new([sides[0][i-1],sides[0][i],sides[1][i],sides[1][i-1]])
    bmesh.ops.recalc_face_normals(a,faces=list(a.faces))
    add(a,c)

begin('vliegtuig')
loft(white,[(-1.85,-10,11,.8,.66),(-1.04,-14,14,1.7,1.45),(0,-17.5,16.9,1.96,1.82),(.78,-17,16.25,1.85,1.72),(1.84,-13,13,.83,.76)])
box(glass,14.66,.936,0,2.32,.594,3.09,.24)
for sign in (-1,1):
    wing('d9e3eb',[(4,1),(-3.33,15.8),(-5.41,16.5),(-3,4),(-4.8,1)],sign,-.58)
    wing('318ac7',[(-12,1),(-15.53,6.45),(-17.22,6.52),(-15,.78)],sign,.61)
    leaf('3096c8',.5,-1.2,sign*5.6,5.1,2.61,2.5,2)
    leaf(ink,2.4,-1.2,sign*5.6,.88,1.94,1.94,2)
    for i in range(-11,13):box(glass,i,.47,1.918*sign,.5,.46,.14)
    box(red if sign>0 else '55c354',-4.1,.42,16.2*sign,1.15,.42,.394)
box('238bd4',-14.15,3.17,0,3.89,6.09,.568,.21,-.57)
box(white,-14.5,3.8,0,1.86,.646,.607)
finish((6,12,65))
