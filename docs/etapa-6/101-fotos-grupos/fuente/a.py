import sys; sys.path.insert(0,'/tmp/f'); from comun import *
L={
 'liga-mx':dict(giro=(20, 8, 33),pent='#0b7a43',hexes=['#ffffff','#ffffff','#d8202f','#ffffff'],a='#19c46b',b='#ff3348',cielo='#0a1a14',luces=['#fff3d6','#29d67e','#ff4458','#ffffff'],extra='confeti',conf=['#0fae5b','#ffffff','#e3273a']),
 'laliga':dict(giro=(-14, 30, 12),pent='#c8102e',hexes=['#ffffff','#ffc21a','#ffffff'],a='#ff5a1f',b='#ffc21a',cielo='#5a1a10',luces=['#ffd36b','#ff9a3c','#ffe9b8','#ff5a3c'],extra='polvo',conf=['#ffd36b']),
 'premier':dict(giro=(48, -22, 70),pent='#1b2a6b',hexes=['#ffffff','#ffffff','#e4213b','#ffffff'],a='#7fa8ff',b='#ff4a63',cielo='#141b33',luces=['#e8f0ff','#9fc0ff','#ffffff','#ff6b80'],extra='lluvia',conf=['#dfe9ff']),
 'serie-a':dict(giro=(10, -38, 100),pent='#0a55c8',hexes=['#ffffff','#2f9bf0','#ffffff'],a='#1f8bff',b='#38e0b0',cielo='#062a5c',luces=['#bfe4ff','#3aa5ff','#ffffff','#54e0c0'],extra='polvo',conf=['#cfeaff']),
 'champions':dict(giro=(64, 14, 20),pent='#c9d3e6',hexes=['#101d5c','#101d5c','#1d3aa8'],a='#4f7bff',b='#b04dff',cielo='#04061c',luces=['#dfe7ff','#5a7dff','#a56bff','#ffffff'],extra='confeti',conf=['#e9eefc','#aab8dc','#5a7dff']),
 'nfl':dict(ov=1,a='#6fa8ff',b='#ff5148',cielo='#0a1430',luces=['#f2f7ff','#7fb0ff','#ffffff','#ff6157'],extra='nieve',conf=['#ffffff']),
}
def cesped(nieve=False,seco=False):
    rng=np.random.default_rng(3); n=5200; T=2.4; V=[];F=[]
    for i in range(n):
        x,y=rng.uniform(-T/2,T/2,2); h=rng.uniform(.16,.34); a=rng.uniform(0,6.28); w=rng.uniform(.010,.019); l=rng.uniform(.02,.17); d=rng.uniform(0,6.28)
        dx,dy=math.cos(a)*w,math.sin(a)*w; lx,ly=math.cos(d)*l,math.sin(d)*l; k=len(V)
        V+=[(x-dx,y-dy,0),(x+dx,y+dy,0),(x+dx*.8+lx*.35,y+dy*.8+ly*.35,h*.6),(x-dx*.8+lx*.35,y-dy*.8+ly*.35,h*.6),(x+lx,y+ly,h)]
        F+=[(k,k+1,k+2,k+3),(k+3,k+2,k+4)]
    m=mat('pasto','#2f7a22',.45); t=m.node_tree; o=t.nodes.new('ShaderNodeNewGeometry'); r=t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color=lin('#1d5a18'); r.color_ramp.elements[1].color=lin('#5fae38')
    t.links.new(o.outputs['Random Per Island'],r.inputs[0]); t.links.new(r.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color'])
    t.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value=0
    base=malla('mata',V,F,m,False); base.location=(0,-50,-20)
    for ix in range(-9,10):
        for iy in range(-2,16):
            q=bpy.data.objects.new('g',base.data); q.location=(ix*T,iy*T,-1.0+(-.1)); q.rotation_euler=(0,0,rng.integers(4)*math.pi/2); bpy.context.collection.objects.link(q)
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,60,-1.1)); bpy.context.object.data.materials.append(mat('suelo','#123510',.9))
    # la raya de cal: se pinta sobre el pasto con puntas blancas
def go(clave,out,res,samples):
    c=L[clave]; limpia(); escena(res,samples,.35); mundo(c['cielo'],.55); random.seed(7); cesped()
    if c.get('ov'):
        e=ovoide(); e.rotation_euler=(math.radians(30),math.radians(-22),math.radians(18)); e.scale=(1.02,)*3; e.location=(0,0,.12)
    else:
        b=balon(c['pent'],c['hexes']); b.rotation_euler=[math.radians(q) for q in c['giro']]; b.scale=(1.08,)*3; b.location=(0,0,.05)
    # tribuna curva: miles de puntos de luz fuera de foco
    q=[]
    for k,col in enumerate(c['luces']+c['conf'][:1]): q.append(mat(f'e{k}','#000000',emi=col,fuerza=[7,6,5,6,3][k%5]))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(0,-60,-30)); sem=bpy.context.object.data
    datos=[]
    for m in q: d=sem.copy(); d.materials.append(m); datos.append(d)
    for i in range(420):
        a=random.uniform(-1.05,1.05); piso=random.random(); R=44+piso*16; z=1.0+piso*7.0+.25
        o=bpy.data.objects.new('p',random.choice(datos)); o.location=(math.sin(a)*R,math.cos(a)*R-6,z); s=random.uniform(.05,.16); o.scale=(s,)*3; bpy.context.collection.objects.link(o)
    tri=mat('trib',c['cielo'],.8,emi=c['a'],fuerza=.035); V=[];F=[]
    for i in range(49):
        a=-1.3+2.6*i/48
        for R,z in((42,-1),(42,.6),(62,8.4)): V.append((math.sin(a)*R,math.cos(a)*R-6,z))
        if i: k=i*3; F+=[(k-3,k,k+1,k-2),(k-2,k+1,k+2,k-1)]
    malla('trib',V,F,tri)
    # torres de luz
    foco=mat('foco','#000',emi=c['luces'][0],fuerza=8)
    for a in(-.62,-.27,.27,.62):
        for i in range(3):
            for j in range(2):
                o=malla('f',[(-.4,0,-.4),(.4,0,-.4),(.4,0,.4),(-.4,0,.4)],[(0,1,2,3)],foco,False); o.location=(math.sin(a)*60+(i-1)*1.9,math.cos(a)*60,9.3+j*1.9)
    # luces sobre el balón
    luz((-5.5,3.6,3.2),(0,0,.1),c['a'],900,2.2); luz((5.5,3.2,2.6),(0,0,.1),c['b'],760,2.2)
    luz((-2.2,-5,5.5),(0,0,0),'#fff4e6',820,3); luz((0,5,7),(0,0,.5),c['luces'][0],700,3)
    camara((0,-8.2,-.12),(0,0,.12),58,7.35,.15)
    # lo que cae
    x=c['extra']; ms=[mat(f'c{i}',k,.5,emi=k,fuerza=.9 if x in('nieve','polvo') else .22) for i,k in enumerate(c['conf'])]
    n={'confeti':110,'polvo':70,'lluvia':260,'nieve':240}[x]
    for i in range(n):
        y=random.uniform(-5,5); an=(y+8.6)*.42; p=(random.uniform(-an,an),y,random.uniform(-.9,2.6))
        if abs(p[0])<1.15 and p[1]<1 and x!='nieve' and p[2]<1.35: continue
        if x=='confeti':
            w,h=.05,.085; o=malla('k',[(-w,-h,0),(w,-h,.012),(w,h,-.012),(-w,h,0)],[(0,1,2,3)],random.choice(ms),False); o.rotation_euler=[random.uniform(0,6.28) for _ in range(3)]
        elif x=='lluvia':
            l=random.uniform(.16,.42); w=.0032; o=malla('k',[(-w,0,0),(w,0,0),(w+.03*l,0,l),(-w+.03*l,0,l)],[(0,1,2,3)],ms[0],False)
        else:
            r=random.uniform(.008,.024) if x=='nieve' else random.uniform(.004,.011); o=bpy.data.objects.new('k',datos[0]); o=malla('k',[(r,0,0),(0,r,0),(-r,0,0),(0,-r,0),(0,0,r),(0,0,-r)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(1,0,5),(2,1,5),(3,2,5),(0,3,5)],ms[0])
        o.location=p
    bpy.context.scene.render.filepath=out; bpy.ops.render.render(write_still=True)
cl,res,s=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); go(cl,f'/tmp/f/a-{cl}.png',(res,res*9//16),s)
