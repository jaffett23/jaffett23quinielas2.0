import sys; sys.path.insert(0,'/tmp/f'); from comun import *
INK='#15101f'
L={
 'liga-mx':dict(f='#0f8a4d',cuerpos=['#ff7ab6','#ffc53d','#5cb0ff'],buf=['#0b7a43','#ffffff','#d8202f'],gorro='sombrero',conf=['#ffffff','#e3273a','#ffd23f']),
 'laliga':dict(f='#ffb515',cuerpos=['#ff5d5d','#41d1ff','#ff7ab6'],buf=['#c8102e','#ffc21a','#c8102e'],gorro='lentes',conf=['#c8102e','#ffffff','#ff5d5d']),
 'premier':dict(f='#3a3fa8',cuerpos=['#2ed3b7','#ff7ab6','#ffc53d'],buf=['#ffffff','#e4213b','#ffffff','#1b2a6b'],gorro='lana',conf=['#ffffff','#9fc0ff','#ff6b80']),
 'serie-a':dict(f='#1583e6',cuerpos=['#ff8a4c','#9be15d','#ff7ab6'],buf=['#0b8f4d','#ffffff','#d8202f'],gorro='laurel',conf=['#ffffff','#bfe4ff','#f2c14e']),
 'champions':dict(f='#131c63',cuerpos=['#7c5cff','#5cb0ff','#ff7ab6'],buf=['#101d5c','#c9d3e6','#3f66ff'],gorro='corona',conf=['#e9eefc','#7f9dff','#f2c14e']),
 'nfl':dict(f='#c8452a',cuerpos=['#5cb0ff','#9be15d','#ffc53d'],buf=['#0d2350','#ffffff','#d2232a'],gorro='casco',conf=['#ffffff','#ffd9a0','#0d2350']),
}
RX,RY,RZ=1.0,.88,1.03
def yfr(x,z): return -RY*math.sqrt(max(0,1-(x/RX)**2-(z/RZ)**2))
def parche(contorno,m,sale=.012,cx=0,cz=0,n=7):
    V=[];F=[];k=len(contorno)
    for j in range(n):
        t=1-j/n
        for x,z in contorno: X=cx+x*t;Z=cz+z*t; V.append((X,yfr(X,Z)-sale*(1-t**6)-.004,Z))
    V.append((cx,yfr(cx,cz)-sale-.004,cz))
    for j in range(n-1):
        for i in range(k): a=j*k+i;b=j*k+(i+1)%k; F.append((a,b,b+k,a+k))
    F+=[((n-1)*k+i,(n-1)*k+(i+1)%k,n*k) for i in range(k)]
    return malla('p',V,F,m)
def elip(a,b,n=40): return [(a*math.cos(6.2832*i/n),b*math.sin(6.2832*i/n)) for i in range(n)]
def torno(perfil,m,n=96,rug=None):
    V=[];F=[];k=len(perfil)
    for i in range(n):
        a=2*math.pi*i/n
        for r,z in perfil: V.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(n):
        for j in range(k-1): a=i*k+j;b=((i+1)%n)*k+j; F.append((a,b,b+1,a+1))
    return malla('t',V,F,m)
def esfera(r,pos,m,esc=(1,1,1),sub=4):
    o=ico(sub,r); o.location=pos; o.scale=esc; o.data.materials.append(m); return o
def bufanda(cs):
    V=[];F=[];C=[]; n=240;k=20
    for i in range(n):
        a=2*math.pi*i/n; q=cs[int(i/n*len(cs)*6)%len(cs)]; z0=-.46-.05*math.cos(a+1.57)
        for j in range(k):
            b=2*math.pi*j/k; r=.93+.13*math.cos(b); V.append((r*RX*math.cos(a),r*RY*1.02*math.sin(a),z0+.17*math.sin(b)+.012*math.sin(i*1.05))); C.append(lin(q)[:3])
    for i in range(n):
        for j in range(k): F.append((i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k))
    o=malla('buf',V,F); colores(o,np.array(C)); m=mat('lana','#fff',.85,sheen=.6); usa_col(m); bump(m,70,.7); o.data.materials.append(m)
    # la punta que cuelga
    V=[];F=[];C=[];n=60;w=.17
    for i in range(n+1):
        t=i/n; z=-.5-t*.62; x=.34+t*.10; y=yfr(min(x,.8),-.46)-.17-.05*math.sin(t*3)
        q=cs[int(t*7.99)%len(cs)]
        for s,d in((-1,0),(1,0),(1,.07),(-1,.07)): V.append((x+s*w,y+d,z)); C.append(lin(q)[:3])
        if i:
            a=i*4
            for j in range(4): F.append((a-4+j,a-4+(j+1)%4,a+(j+1)%4,a+j))
    F.append((n*4,n*4+1,n*4+2,n*4+3)); p=malla('punta',V,F,m,False); colores(p,np.array(C))
    fl=mat('fleco',cs[-1],.85)
    return [o,p]+[tubo([(.44+s,V[-1][1],-1.1),(.44+s*1.1,V[-1][1]-.02,-1.26)],.018,fl) for s in np.linspace(-.14,.14,7)]
def gorro(t,cs):
    P=[]
    if t=='sombrero':
        paja=mat('paja','#f3c96b',.75,sheen=.3); bump(paja,60,.35)
        perf=[(0,1.02),(.16,1.0),(.27,.9),(.36,.62),(.47,.3),(.56,.14),(.8,.05),(1.15,.04),(1.42,.14),(1.56,.30),(1.6,.33),(1.58,.27),(1.42,.07),(1.15,-.03),(.6,-.02)]
        P.append(torno(perf,paja))
        for c,r,z,g in((cs[0],.545,.2,.055),(cs[2],.50,.30,.05)):
            o=tubo([(r*math.cos(a),r*math.sin(a),z) for a in np.linspace(0,6.283,16,endpoint=False)],g,mat('c',c,.6),True); P.append(o)
        P.append(tubo([(1.585*math.cos(a),1.585*math.sin(a),.32) for a in np.linspace(0,6.283,24,endpoint=False)],.045,mat('c',cs[2],.6),True))
        bl=mat('w','#ffffff',.6)
        for a in np.linspace(0,6.283,28,endpoint=False): P.append(esfera(.055,(1.3*math.cos(a),1.3*math.sin(a),.125),bl,sub=2))
        e=(0,.05,.70),(-.20,0,.05),.78
    elif t=='lana':
        V=[];F=[];C=[];n=180;k=26
        for i in range(n):
            a=2*math.pi*i/n
            for j in range(k):
                f=j/(k-1)*math.pi/2; r=1.0*math.cos(f)**.8; z=.92*math.sin(f); r*=1+.018*math.sin(a*36); V.append((r*math.cos(a),r*.9*math.sin(a),z)); C.append(lin('#e4213b' if z<.42 else '#ffffff' if z<.58 else '#1b2a6b')[:3])
        for i in range(n):
            for j in range(k-1): a=i*k+j;b=((i+1)%n)*k+j; F.append((a,b,b+1,a+1))
        o=malla('g',V,F); colores(o,np.array(C)); m=mat('l','#fff',.9,sheen=.6); usa_col(m); bump(m,60,.6); o.data.materials.append(m); P.append(o)
        V=[];F=[]
        for i in range(n):
            a=2*math.pi*i/n; q=1+.022*math.sin(a*45)
            for j in range(14): b=2*math.pi*j/14; r=(1.0+.075*math.cos(b))*q; V.append((r*math.cos(a),r*.9*math.sin(a),.03+.16*math.sin(b)))
        for i in range(n):
            for j in range(14): F.append((i*14+j,((i+1)%n)*14+j,((i+1)%n)*14+(j+1)%14,i*14+(j+1)%14))
        P.append(malla('d',V,F,mat('l2','#1b2a6b',.9,sheen=.6)))
        pm=mat('pm','#ffffff',.95,sheen=1); rng=np.random.default_rng(1); V=[];F=[]
        for i in range(2600):
            d=rng.normal(size=3); d/=np.linalg.norm(d); u=np.cross(d,rng.normal(size=3)); u/=np.linalg.norm(u); l=.27*rng.uniform(.85,1.08); q=len(V); V+=[d*.05+u*.012,d*.05-u*.012,d*l-u*.016,d*l+u*.016]; F.append((q,q+1,q+2,q+3))
        p=malla('pom',V,F,pm,False); p.location=(0,0,1.08); P.append(p); e=(0,.02,.42),(-.12,.10,0),.93
    elif t=='lentes':
        n=mat('n','#0b0b10',.08,coat=1);
        for s in(-1,1):
            c=[(abs(math.cos(a))**.6*np.sign(math.cos(a))*.29,abs(math.sin(a))**.6*np.sign(math.sin(a))*.21) for a in np.linspace(0,6.283,48,endpoint=False)]
            P.append(parche(c,n,.09,s*.34,.24)); P.append(tubo([(s*.34+x*1.04,yfr(s*.34+x,.24+z)-.045,.24+z*1.04) for x,z in c[::3]],.032,mat('mar','#c8102e',.25,coat=1),True))
        P.append(tubo([(-.07,yfr(0,.3)-.06,.3),(0,yfr(0,.3)-.08,.33),(.07,yfr(0,.3)-.06,.3)],.035,mat('mar','#c8102e',.25,coat=1)))
        return P
    elif t=='laurel':
        o=mat('oro','#f0b429',.28,1); hoja=[]
        for s in(-1,1):
            P.append(tubo([(s*.95*math.sin(a),-.84*math.cos(a),.0+.16*math.cos(a)) for a in np.linspace(.12,2.7,9)],.022,o))
            for i,a in enumerate(np.linspace(.16,2.6,9)):
                for lado in(-1,1):
                    V=[];F=[];l=.46
                    for q in range(9):
                        t_=q/8; w=.15*math.sin(math.pi*t_**.8)+.002
                        V+=[(t_*l,-w,.03*math.sin(3.14*t_)),(t_*l,0,.055*math.sin(3.14*t_)),(t_*l,w,.03*math.sin(3.14*t_))]
                        if q: b=q*3; F+=[(b-3,b,b+1,b-2),(b-2,b+1,b+2,b-1)]
                    h=malla('h',V,F,o); d=Vector((s*math.cos(a),.88*math.sin(a),.2+lado*.95)).normalized(); nrm=Vector((s*math.sin(a),-math.cos(a),.25)).normalized()
                    from mathutils import Matrix
                    y=nrm.cross(d).normalized(); z=d.cross(y); h.matrix_world=Matrix.Translation((s*.95*math.sin(a),-.84*math.cos(a),.16*math.cos(a)))@Matrix((d,y,z)).transposed().to_4x4(); P.append(h)
        e=(0,.03,.50),(-.10,0,0),.93
    elif t=='corona':
        o=mat('oro','#f2b632',.2,1); V=[];F=[];n=200
        for i in range(n):
            a=2*math.pi*i/n; t_=abs(((i/n*8)%1)*2-1); h=.26+.34*(t_**1.1)
            for r,z in((.70,0),(.70+.10*h,h),(.64+.10*h,h),(.64,0)): V.append((r*math.cos(a),r*.92*math.sin(a),z))
        for i in range(n):
            for j in range(4): F.append((i*4+j,((i+1)%n)*4+j,((i+1)%n)*4+(j+1)%4,i*4+(j+1)%4))
        P.append(malla('co',V,F,o,False)); P.append(tubo([(.72*math.cos(a),.665*math.sin(a),.03) for a in np.linspace(0,6.283,24,endpoint=False)],.055,o,True))
        g=mat('gema','#3f66ff',.05,coat=1); g2=mat('gema','#ffffff',.15,coat=1)
        for i in range(8):
            a=2*math.pi*i/8; P.append(esfera(.075,(.775*math.cos(a),.713*math.sin(a),.65),o,sub=3)); a+=math.pi/8; P.append(esfera(.07,(.725*math.cos(a),.67*math.sin(a),.17),g if i%2 else g2,sub=3))
        e=(0,0,.80),(-.14,.12,0),.92
    elif t=='casco':
        o=ico(7); X=coords(o); X=X*np.array([1.17,1.12,1.13]); m=mat('cas','#0d2350',.16,coat=1)
        c=np.tile(np.array(lin('#0d2350')[:3]),(len(X),1)); c[np.abs(X[:,0])<.17]=lin('#ffffff')[:3]; c[np.abs(X[:,0])<.09]=lin('#d2232a')[:3]
        pon(o,X); colores(o,c); usa_col(m); o.data.materials.append(m)
        import bmesh; b=bmesh.new(); b.from_mesh(o.data); fu=[v for v in b.verts if v.co.z<-.60 or (v.co.y<-.05 and v.co.z<.50-.10*abs(v.co.x) and (abs(v.co.x)<.86))]; bmesh.ops.delete(b,geom=fu,context='VERTS'); b.to_mesh(o.data); b.free()
        s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.09; P.append(o); g=mat('barra','#eceef3',.25,coat=1)
        for z,k in((-.41,1.0),(-.62,.97)): P.append(tubo([(1.12*math.sin(a),-.30-1.02*math.cos(a)*k+.02,z) for a in np.linspace(-1.35,1.35,11)],.045,g))
        for x in(-.30,.30): P.append(tubo([(x,-1.25,-.39),(x,-1.26,-.5),(x,-1.23,-.63)],.045,g))
        for s_ in(-1,1): P.append(esfera(.07,(s_*1.13,-.12,-.16),g,sub=3))
        e=(0,.03,.14),(0,0,0),1.0
    pv=bpy.data.objects.new('pg',None); bpy.context.collection.objects.link(pv)
    for p in P: p.parent=pv
    pv.location,pv.rotation_euler,k=e; pv.scale=(k,)*3; return [pv]
def fan(col,cs,pos,esc,giro=0,g=None,ojos=0,brazos='arriba',seed=0,band=None):
    P=[]; o=ico(6); X=coords(o); rng=np.random.default_rng(seed)
    a=np.arctan2(X[:,2],X[:,0]); bul=1+.03*np.sin(3*a+rng.uniform(0,6))*(np.hypot(X[:,0],X[:,2]))**3+.018*np.sin(5*a+rng.uniform(0,6))*(np.hypot(X[:,0],X[:,2]))**3
    X=X*bul[:,None]*np.array([RX,RY,RZ]); X[:,0]*=1+.07*np.clip(-X[:,2],0,1); pon(o,X); o.data.materials.append(mat('gel',col,.22,sss=.35,coat=.8)); P.append(o)
    ink=mat('ink',INK,.12,coat=1); w=mat('w','#ffffff',.3,emi='#ffffff',fuerza=.6); ch=mat('ch','#ff5d8f',.4)
    ey=.0 if g=='casco' else .10
    if g!='lentes':
        for s in(-1,1):
            P.append(parche(elip(.115,.175),ink,.05,s*.30,ey+.04)); P.append(esfera(.045,(s*.30+.035,yfr(s*.30,ey+.1)-.055,ey+.12),w,(1,.5,1),3))
            P.append(esfera(.022,(s*.30-.04,yfr(s*.30,ey-.02)-.055,ey-.03),w,(1,.5,1),2))
    for s in(-1,1): P.append(parche(elip(.11,.06),ch,.008,s*.56,ey-.13))
    c=[(.21*math.cos(t),-.0+(.03 if math.sin(t)>0 else .24)*math.sin(t)) for t in np.linspace(0,6.283,48,endpoint=False)]
    P.append(parche(c,mat('boca','#3a0a22',.4),.02,0,ey-.13)); P.append(parche([(x*.55,z*.42) for x,z in elip(.21,.2)],mat('len','#ff6f9f',.35,coat=.6),.03,0,ey-.26))
    P+=bufanda(cs)
    if g: P+=gorro(g,cs)
    for s in(-1,1): P.append(tubo([(s*.36,-.1,-.9),(s*.38,-.14,-1.16),(s*.40,-.2,-1.24),(s*.52,-.46,-1.25)],.055,ink))
    for s in(-1,1):
        if brazos=='arriba' : pts=[(s*.93,-.12,-.18),(s*1.26,-.22,.05),(s*1.34,-.25,.48)]
        elif brazos=='uno' and s==1: pts=[(s*.93,-.12,-.18),(s*1.30,-.22,.10),(s*1.30,-.25,.62)]
        else: pts=[(s*.93,-.12,-.22),(s*1.24,-.24,-.30),(s*1.30,-.3,-.62)]
        P.append(tubo(pts,.05,ink)); P.append(esfera(.095,pts[-1],ink,sub=3))
        if band and brazos=='uno' and s==1:
            x,y,z=pts[-1]; P.append(tubo([(x,y,z-.35),(x+.02,y,z+.4),(x+.04,y,z+1.25)],.028,mat('palo','#f4e9d8',.5)))
            V=[];F=[];C=[];nx=40;nz=24
            for i in range(nx+1):
                for j in range(nz+1): V.append((x+.04+i/nx*1.0,y+.07*math.sin(i/nx*7),z+.62+j/nz*.62+.03*math.sin(i/nx*5))); C.append(lin(band[min(len(band)-1,int(i/(nx+1)*len(band)))])[:3])
            for i in range(nx):
                for j in range(nz): q=i*(nz+1)+j; F.append((q,q+nz+1,q+nz+2,q+1))
            b=malla('ban',V,F); colores(b,np.array(C)); m=mat('tela','#fff',.7,sheen=.4); usa_col(m); b.data.materials.append(m); P.append(b)
    e=bpy.data.objects.new('fan',None); bpy.context.collection.objects.link(e)
    for p in P: p.parent=e
    e.location=pos; e.scale=(esc,)*3; e.rotation_euler=(0,0,giro); return e
def go(clave,out,res,samples):
    c=L[clave]; limpia(); escena(res,samples,.25); bpy.context.scene.view_settings.view_transform='Standard'; bpy.context.scene.view_settings.exposure=-.35; mundo('#ffffff',.42); random.seed(5)
    # ciclorama del color de la liga
    V=[];F=[]
    for i,(y,z) in enumerate([(-12,-1.3),(1.5,-1.3)]+[(1.5+3*math.sin(a),1.7-3*math.cos(a)) for a in np.linspace(.1,1.57,14)]+[(4.5,14)]):
        V+=[(-30,y,z),(30,y,z)];
        if i: F.append((2*i-2,2*i-1,2*i+1,2*i))
    malla('ciclo',V,F,mat('fondo',c['f'],.7))
    A,B,C=c['cuerpos']; g=c['gorro']; b3=c['buf'][:3]
    dy={'sombrero':-.14,'lana':-.08,'corona':-.06}.get(g,0)
    fan(A,c['buf'],(0,-.5,.0+dy),1.02,0,g,seed=1,brazos='arriba' if g!='sombrero' else 'abajo')
    fan(B,c['buf'][::-1],(-2.75,1.0,.0),.95,math.radians(14),None,seed=2,brazos='arriba'); fan(C,c['buf'],(2.65,1.0,.0),.95,math.radians(-14),None,seed=3,brazos='uno',band=b3)
    ms=[mat('k',k,.45) for k in c['conf']]
    for i in range(170):
        y=random.uniform(-3.5,3); p=(random.uniform(-4.6,4.6),y,random.uniform(-1.0,3.0))
        if (abs(p[0])<1.45 and p[2]<1.75 and y<1) or (-.75<p[2]<1.15 and y<1.4): continue
        w,h=.05,.10; o=malla('k',[(-w,-h,0),(w,-h,.02),(w,h,-.02),(-w,h,0)],[(0,1,2,3)],random.choice(ms),False); o.rotation_euler=[random.uniform(0,6.28) for _ in range(3)]; o.location=p
    luz((-4.5,-6,6),(0,0,.2),'#fff3e4',900,3.2); luz((5.5,-5,2.5),(0,0,0),'#dfeaff',330,3); luz((0,3.8,6.5),(0,0,.3),'#ffffff',650,3)
    camara((0,-10.2,.85),(0,0,.27),55,9.6,.12)
    bpy.context.scene.render.filepath=out; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    cl,res,s=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); go(cl,f'/tmp/f/b-{cl}.png',(res,res*9//16),s)
