import bpy, numpy as np, math, random, sys
from mathutils import Vector
def lin(h,a=1):
    h=h.lstrip('#'); h=''.join(x*2 for x in h) if len(h)==3 else h; c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(a,)
def limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def escena(res,samples,exp=0):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples
    s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03
    s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.max_bounces=6; s.cycles.sample_clamp_indirect=6; s.cycles.caustics_reflective=False; s.cycles.caustics_refractive=False
    s.render.resolution_x,s.render.resolution_y=res; s.render.resolution_percentage=100
    s.view_settings.view_transform='AgX'
    try: s.view_settings.look='AgX - Medium High Contrast'
    except Exception as e: print(e)
    s.view_settings.exposure=exp; s.render.image_settings.file_format='PNG'; return s
def mat(nombre,color,rug=.5,metal=0,sss=0,coat=0,emi=None,fuerza=0,sheen=0):
    m=bpy.data.materials.new(nombre); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(color) if isinstance(color,str) else color
    b.inputs['Roughness'].default_value=rug; b.inputs['Metallic'].default_value=metal
    b.inputs['Subsurface Weight'].default_value=sss
    if sss: b.inputs['Subsurface Radius'].default_value=(.35,.25,.2); b.inputs['Subsurface Scale'].default_value=.5
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    b.inputs['Sheen Weight'].default_value=sheen
    if emi: b.inputs['Emission Color'].default_value=lin(emi); b.inputs['Emission Strength'].default_value=fuerza
    return m
def malla(nombre,v,f,m=None,suave=True):
    me=bpy.data.meshes.new(nombre); me.from_pydata([tuple(x) for x in v],[],[tuple(x) for x in f]); me.update()
    if suave: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new(nombre,me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    return o
def ico(sub,r=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=r); o=bpy.context.object
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o
def coords(o):
    a=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
def pon(o,a): o.data.vertices.foreach_set('co',a.ravel()); o.data.update()
def colores(o,c):
    at=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT'); at.data.foreach_set('color',np.c_[c,np.ones(len(c))].ravel())
def usa_col(m):
    n=m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name='Col'
    m.node_tree.links.new(n.outputs['Color'],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
def bump(m,escala,fuerza,tipo='noise'):
    t=m.node_tree; n=t.nodes.new('ShaderNodeTexNoise' if tipo=='noise' else 'ShaderNodeTexVoronoi'); n.inputs['Scale'].default_value=escala
    g=t.nodes.new('ShaderNodeTexCoord'); t.links.new(g.outputs['Object'],n.inputs['Vector'])
    b=t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=fuerza; b.inputs['Distance'].default_value=.02
    t.links.new(n.outputs[0],b.inputs['Height']); t.links.new(b.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
def caras():
    p=(1+5**.5)/2
    V=np.array([(0,a,b*p) for a in(1,-1) for b in(1,-1)]+[(a,b*p,0) for a in(1,-1) for b in(1,-1)]+[(b*p,0,a) for a in(1,-1) for b in(1,-1)],float)
    V/=np.linalg.norm(V[0]); T=[]
    for i in range(12):
        for j in range(i):
            for k in range(j):
                if min(V[i]@V[j],V[j]@V[k],V[i]@V[k])>.4: c=V[i]+V[j]+V[k]; T.append(c/np.linalg.norm(c))
    return V,np.array(T)
def balon(pent,hexes,costura='#15151c',sub=8,rug=.32):
    """hexes: lista de colores que se reparten entre los 20 hexágonos."""
    P,H=caras(); o=ico(sub); X=coords(o)
    s=np.c_[X@P.T/0.9393, X@H.T/0.9149]  # distancias de las caras del icosaedro truncado
    orden=np.partition(s,-2,axis=1); d=orden[:,-1]-orden[:,-2]; k=s.argmax(1)
    pal=np.array([lin(pent)[:3]]*12+[lin(hexes[i%len(hexes)])[:3] for i in range(20)])
    c=pal[k]; t=np.clip(d/.022,0,1)[:,None]; c=c*t+np.array(lin(costura)[:3])*(1-t)
    r=1-.030*np.exp(-(d/.022)**2)+.012*np.clip(d/.25,0,1)**.6
    pon(o,X*r[:,None]); colores(o,c)
    m=mat('balon','#ffffff',rug,coat=.35); usa_col(m); bump(m,140,.12); o.data.materials.append(m); return o
def tubo(pts,r,m,cerrada=False):
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=6; cu.resolution_u=16; cu.use_fill_caps=True
    s=cu.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u=cerrada
    for b,p in zip(s.bezier_points,pts): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
    o=bpy.data.objects.new('t',cu); bpy.context.collection.objects.link(o); cu.materials.append(m); return o
def ovoide(col='#7a3216'):
    o=ico(8); X=coords(o); x=X[:,0]; rr=np.sqrt(np.clip(1-x*x,0,1))
    perfil=np.clip(1-np.abs(x)**1.75,0,1)**.86   # puntas de balón, no de huevo
    ang=np.arctan2(X[:,2],X[:,1]); L=1.62; R=.95
    Y=np.c_[x*L,np.cos(ang)*perfil*R,np.sin(ang)*perfil*R]
    dz=np.abs((ang+np.pi/4)%(np.pi/2)-np.pi/4)*perfil*R   # costuras en 0, 90, 180 y 270
    g=np.exp(-(dz/.012)**2); Y[:,1:]*=(1-.022*g)[:,None]
    c=np.tile(np.array(lin(col)[:3]),(len(X),1)); arriba=ang>-10
    ax=np.abs(Y[:,0]); w=np.clip(1-np.abs(ax-1.02)/.085,0,1); w=np.clip(w*12,0,1)*(np.sin(ang)>-.05)
    c=c*(1-w[:,None])+np.array(lin('#f4f1ea')[:3])*w[:,None]; c*=(1-.75*g)[:,None]
    pon(o,Y); colores(o,c); m=mat('cuero','#fff',.42,coat=.15); usa_col(m); bump(m,46,.55,'v'); o.data.materials.append(m)
    b=mat('agujeta','#f7f5ef',.6); partes=[o]
    f=lambda x:(max(1-abs(np.clip(x/L,-1,1))**1.75,0))**.86*R
    partes.append(tubo([(x,0,f(x)+.028) for x in np.linspace(-.5,.5,7)],.026,b))
    for x in np.linspace(-.44,.44,8):
        z=f(x); partes.append(tubo([(x,-.17,z*math.cos(.17/z)+.012),(x,-.09,z+.03),(x,0,z+.052),(x,.09,z+.03),(x,.17,z*math.cos(.17/z)+.012)],.03,b))
    e=bpy.data.objects.new('eje',None); bpy.context.collection.objects.link(e)
    for p in partes: p.parent=e
    return e
def luz(pos,mira,color,w,tam):
    l=bpy.data.lights.new('l','AREA'); l.energy=w; l.color=lin(color)[:3]; l.size=tam; l.shape='DISK'; o=bpy.data.objects.new('l',l); o.location=pos
    o.rotation_euler=(Vector(mira)-Vector(pos)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); return o
def camara(pos,mira,lente,foco=None,f=2.8):
    c=bpy.data.cameras.new('c'); c.lens=lente; o=bpy.data.objects.new('c',c); o.location=pos
    o.rotation_euler=(Vector(mira)-Vector(pos)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); bpy.context.scene.camera=o
    if foco: c.dof.use_dof=True; c.dof.focus_distance=foco; c.dof.aperture_fstop=f
    return o
def mundo(color,f=1):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=lin(color); b.inputs[1].default_value=f
