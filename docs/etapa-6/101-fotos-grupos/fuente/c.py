import math,random,json,sys
import numpy as np
W,H=960,540
P=(1+5**.5)/2
V=np.array([(0,a,b*P) for a in(1,-1) for b in(1,-1)]+[(a,b*P,0) for a in(1,-1) for b in(1,-1)]+[(b*P,0,a) for a in(1,-1) for b in(1,-1)],float); V/=np.linalg.norm(V[0])
def rot(ax,ay,az):
    ax,ay,az=[math.radians(q) for q in(ax,ay,az)]; c,s=math.cos,math.sin
    return np.array([[c(az),-s(az),0],[s(az),c(az),0],[0,0,1]])@np.array([[c(ay),0,s(ay)],[0,1,0],[-s(ay),0,c(ay)]])@np.array([[1,0,0],[0,c(ax),-s(ax)],[0,s(ax),c(ax)]])
_n=0
def balon(cx,cy,r,claro,osc,sombra,g=(20,14,8)):
    global _n; _n+=1; Q=V@rot(*g).T; o=[]
    f=lambda p:(cx+p[0]*r,cy-p[1]*r)
    def arco(a,b,k=6):
        q=[];
        for i in range(k+1): p=a+(b-a)*i/k; q.append(p/np.linalg.norm(p))
        return q
    D=lambda pts,z=0:'M'+'L'.join('%.1f %.1f'%f(p) for p in pts)+('Z' if z else '')
    seam=[];pen=[]
    vec=[[j for j in range(12) if j!=i and Q[i]@Q[j]>.4] for i in range(12)]
    for i in range(12):
        for j in vec[i]:
            if i<j:
                a,b=Q[i]*2/3+Q[j]/3,Q[i]/3+Q[j]*2/3; q=[p for p in arco(a,b) if p[2]>-.02]
                if len(q)>1: seam.append(D(q))
        c=Q[i]
        if c[2]<-.35: continue
        u=np.cross(c,(0,1,0.1)); u/=np.linalg.norm(u); w=np.cross(c,u)
        vs=sorted([Q[i]*2/3+Q[j]/3 for j in vec[i]],key=lambda p:math.atan2(p@w,p@u)); pts=[]
        for k in range(5): pts+=arco(vs[k],vs[(k+1)%5])[:-1]
        # lo que cae atrás se pega al borde
        pts=[p if p[2]>0 else np.array([p[0],p[1],0])/np.hypot(p[0],p[1]) for p in pts]; pen.append(D(pts,1))
    return f'''<clipPath id="b{_n}"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath><circle cx="{cx}" cy="{cy}" r="{r}" fill="{claro}"/><g clip-path="url(#b{_n})"><path d="{''.join(pen)}" fill="{osc}"/><path d="{''.join(seam)}" stroke="{osc}" stroke-width="{r*.035:.1f}" fill="none"/><path d="M{cx-r*1.2} {cy-r*1.2}h{r*2.4}v{r*2.4}h{-r*2.4}ZM{cx-r*1.22} {cy-r*.22}a{r} {r} 0 1 0 {r*2} 0a{r} {r} 0 1 0 {-r*2} 0Z" fill-rule="evenodd" fill="{sombra}" opacity=".32"/></g>'''
def rayos(cx,cy,n,c,R=900,g=0,op=1):
    d=''
    for i in range(n): a=2*math.pi*i/n+g;b=a+math.pi/n; d+=f'M{cx} {cy}L{cx+R*math.cos(a):.0f} {cy+R*math.sin(a):.0f}L{cx+R*math.cos(b):.0f} {cy+R*math.sin(b):.0f}Z'
    return f'<path d="{d}" fill="{c}" opacity="{op}"/>'
R=lambda x,y,w,h,c,e='':f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{c}" {e}/>'
C=lambda x,y,r,c,e='':f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{c}" {e}/>'
def ligamx():
    s=R(0,0,W,H,'#0c7a47')+rayos(480,262,18,'#12905a')
    s+=C(480,258,172,'#ffd23f')+balon(480,258,138,'#fff6e4','#d4213a','#0a4a2c')
    # pirámide escalonada
    for i in range(6):
        w=1010-i*128; s+=R(480-w/2,508-i*24,w,60,['#7d1230','#93163a'][i%2])
    s+=R(425,388,110,160,'#d4213a')+''.join(R(425,392+i*18,110,7,'#ff7a5c') for i in range(9))
    # agaves
    for x,e in((120,1.15),(842,1.15),(255,.7),(712,.7)):
        for k in range(-4,5):
            a=k*.34; l=130*e; X=x+l*math.sin(a); Y=545-l*math.cos(a)*.95; w=15*e
            s+=f'<path d="M{x-w*math.cos(a):.0f} 550Q{x+l*.5*math.sin(a)-w*1.3:.0f} {545-l*.5*math.cos(a):.0f} {X:.0f} {Y:.0f}Q{x+l*.5*math.sin(a)+w*1.3:.0f} {545-l*.5*math.cos(a):.0f} {x+w*math.cos(a):.0f} 550Z" fill="{"#7fd08a" if k%2 else "#4fb573"}"/>'
    # papel picado
    s+='<path d="M0 26Q240 66 480 40T960 26" stroke="#fff6e4" stroke-width="4" fill="none"/>'
    col=['#fff6e4','#ff4f8b','#ffd23f','#ff6a3d']
    for i in range(9):
        x=14+i*106; t=(x+44)/960; y=26+math.sin(t*math.pi*2)*18+10*math.sin(t*math.pi); c=col[i%4]
        fl=''.join(f'l7.33 {12 if j%2==0 else -12}' for j in range(12)); fl=f'M{x} {y}h88v72'+''.join(f'l-7.33 {12 if j%2==0 else -12}' for j in range(12))+'Z'
        h=f'M{x+44} {y+14}l12 12-12 12-12-12Z'+''.join(f'M{x+a} {y+b}a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z' for a,b in((12,16),(66,16),(12,46),(66,46),(39,56)))+f'M{x+20} {y+28}h8v8h-8ZM{x+60} {y+28}h8v8h-8Z'
        s+=f'<path d="{fl}{h}" fill="{c}" fill-rule="evenodd"/>'
    return s
def laliga():
    s=R(0,0,W,H,'#ffbe1b')+rayos(480,300,20,'#ffcf4d')
    cx,cy=480,262
    def dov(r0,r1,n,cs,a0=-205,a1=25):
        o=''
        for i in range(n):
            a=math.radians(a0+(a1-a0)*i/n);b=math.radians(a0+(a1-a0)*(i+1)/n); p=lambda r,q:f'{cx+r*math.cos(q):.1f} {cy+r*math.sin(q):.1f}'
            o+=f'<path d="M{p(r0,a)}L{p(r1,a)}A{r1} {r1} 0 0 1 {p(r1,b)}L{p(r0,b)}A{r0} {r0} 0 0 0 {p(r0,a)}Z" fill="{cs[i%2]}"/>'
        return o
    for dx in(-392,392):
        s+=f'<g transform="translate({cx+dx} 340) scale(.62) translate({-cx} {-cy})">'+C(cx,cy,196,'#e8562a')+R(cx-181,cy+80,362,300,'#e8562a')+dov(188,250,17,['#f08a1d','#ffe2a0'])+''.join(R(x,cy+100,74,230,'#f08a1d')+R(x-9,cy+88,92,24,'#ffe2a0') for x in(cx-254,cx+180))+'</g>'
    s+=C(cx,cy,196,'#7a0f22')+R(cx-181,cy+80,362,300,'#7a0f22')
    s+=dov(188,250,17,['#c8102e','#fff1d6'])
    s+=''.join(R(x,cy+104,74,230,'#c8102e')+R(x-9,cy+88,92,24,'#fff1d6')+R(x-9,cy+232,92,60,'#fff1d6') for x in(cx-254,cx+180))
    s+=balon(cx,cy+4,136,'#fff6e4','#c8102e','#7a0f22',(-14,30,12))
    s+=R(0,470,W,80,'#7a0f22')
    # azulejos
    for i in range(16):
        x=i*62-16; s+=f'<path d="M{x+31} 480l27 27-27 27-27-27Z" fill="{"#ffbe1b" if i%2 else "#fff1d6"}"/>'+C(x+31,507,9,'#c8102e')
    return s
def premier():
    random.seed(4); s=R(0,0,W,H,'#2b3a9c')
    s+=''.join(f'<path d="M{x} {y}l{-l*.3:.0f} {l}" stroke="{c}" stroke-width="5" stroke-linecap="round"/>' for x,y,l,c in [(random.uniform(0,1100),random.uniform(-40,460),random.uniform(26,70),random.choice(['#5468d6','#7f97ff','#a9c0ff'])) for _ in range(120)])
    # azoteas
    for i,x in enumerate((-30,95,215,665,785,905)):
        h=[150,118,132,126,150,120][i]; s+=f'<path d="M{x} 470V{470-h+40}L{x+60} {470-h}L{x+120} {470-h+40}V470Z" fill="{["#1a236b","#202b80"][i%2]}"/>'+R(x+82,470-h-14,20,46,'#1a236b')+R(x+30,470-h+62,22,26,'#ffd98a')+R(x+68,470-h+62,22,26,'#ffd98a')
    s+=R(0,462,W,80,'#1f9d63')+''.join(R(i*120,462,60,80,'#27b072') for i in range(8))
    s+='<ellipse cx="480" cy="478" rx="180" ry="17" fill="#15784a"/>'
    # paraguas
    cx,y=480,236; s+=R(cx-6,70,12,190,'#0f1546')+f'<path d="M{cx} 44V80" stroke="#0f1546" stroke-width="12" stroke-linecap="round"/>'
    s+=balon(cx,362,112,'#ffffff','#1a236b','#0f1546',(48,-22,70))
    xs=[-262,-170,-62,62,170,262]; cs=['#e4213b','#ffffff','#e4213b','#ffffff','#e4213b']
    for i in range(5):
        a,b=xs[i],xs[i+1]; m=(a+b)/2; k=lambda q:f'{cx+q*.98:.0f} {y-150+ (abs(q)/262)**2*26:.0f}'
        s+=f'<path d="M{cx} 66Q{cx+a*.94:.0f} {84+abs(a)*.05:.0f} {cx+a} {y}Q{cx+m:.0f} {y-34} {cx+b} {y}Q{cx+b*.94:.0f} {84+abs(b)*.05:.0f} {cx} 66Z" fill="{cs[i]}"/>'
    return s
def seriea():
    s=R(0,0,W,H,'#1683e8')+rayos(480,210,20,'#2f97f5')
    s+=C(480,206,166,'#ffd98a')+balon(480,206,134,'#ffffff','#0a3f96','#0a2f70',(10,-38,100))
    s+=''.join(f'<path d="M{x} {y}h{w}a20 20 0 0 0 0-40a34 34 0 0 0-60-12a26 26 0 0 0-46 16a18 18 0 0 0-{w-106} 36Z" fill="#fff" opacity=".9"/>' for x,y,w in((70,150,150),(760,120,150)))
    # anfiteatro: tres pisos de arcos, con la parte rota
    crema,som,osc='#ffe9c4','#f0c68a','#8a4a24'
    pisos=[(338,78,404),(416,72,424),(488,70,440)]
    s+=f'<path d="M150 338L176 262H300L330 300 372 306 398 338Z" fill="{som}"/>'+''.join(R(190+i*40,278,18,26,osc) for i in range(3))
    for j,(y,h,a) in enumerate(pisos):
        s+=R(480-a,y,2*a,h,crema)+R(480-a-8,y,2*a+16,11,som)
        n=11;
        for i in range(n):
            t=(i+.5)/n*2-1; x=480+a*math.sin(t*1.35)/math.sin(1.35)*.97; w=54*math.cos(t*1.12)
            s+=f'<path d="M{x-w/2:.1f} {y+h}V{y+22+w/2:.1f}A{w/2:.1f} {w/2:.1f} 0 0 1 {x+w/2:.1f} {y+22+w/2:.1f}V{y+h}Z" fill="{osc}"/>'
    s+=''.join(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}"/>' for x,y,rx,ry,c in((58,420,34,130,'#0b7a4a'),(8,450,30,120,'#0d9157'),(902,420,34,130,'#0b7a4a'),(954,450,30,120,'#0d9157')))
    return s
def champions():
    random.seed(9); s=R(0,0,W,H,'#0b1250')
    s+=''.join(C(random.uniform(0,W),random.uniform(0,330),random.uniform(1.5,4),random.choice(['#8fa6ff','#ffffff','#5a72e8'])) for _ in range(80))
    for x,a,b in((60,300,420),(250,300,370),(710,590,660),(900,540,660)): s+=f'<path d="M{x-10} 440L{a} -20H{b}L{x+10} 440Z" fill="#6d86ff" opacity=".30"/>'
    for r,c in((226,'#1a2478'),(196,'#2a38a6'),(166,'#4d62e0')): s+=C(480,238,r,c)
    s+=balon(480,238,136,'#f3f6ff','#17226f','#0b1250',(64,14,20))
    # el estadio
    s+='<path d="M-20 420Q480 330 980 420V560H-20Z" fill="#1c2a94"/><path d="M-20 446Q480 368 980 446V560H-20Z" fill="#3a4fd0"/>'
    for f in range(3):
        for i in range(60):
            x=i*16.6+f*6; t=x/960; s+=C(x,436-84*4*t*(1-t)*.47+f*14+4,4.2,random.choice(['#c9d3ff','#8fa6ff','#ffffff','#b48cff','#1c2a94']))
    s+='<path d="M-20 500Q480 440 980 500V560H-20Z" fill="#12a06a"/><path d="M480 470V560" stroke="#d9ffe9" stroke-width="5"/><ellipse cx="480" cy="528" rx="120" ry="30" fill="none" stroke="#d9ffe9" stroke-width="5"/>'
    for x in(60,250,710,900): s+=R(x-26,398,52,26,'#f3f6ff','rx="5"')+R(x-4,424,8,60,'#0b1250')
    return s
def nfl():
    s=R(0,0,W,H,'#e4472f')+rayos(480,236,20,'#ef5b3c')+C(480,236,178,'#ffd9a0')
    s+=R(0,420,W,130,'#0d2350');
    for i in range(-9,10): s+=f'<path d="M{480+i*62} 420L{480+i*150} 545" stroke="#fff6e4" stroke-width="{5 if i%2==0 else 3}" opacity="{1 if i%2==0 else .5}"/>'
    s+=R(0,416,W,8,'#fff6e4')
    am='#ffc21a'; s+=R(468,372,24,90,'#d99a00')+R(456,440,48,34,'#fff6e4','rx="6"')
    s+=f'<path d="M284 40V366H676V40" stroke="{am}" stroke-width="22" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'
    s+=''.join(f'<path d="M{x} 44l26 10-26 12Z" fill="#0d2350"/>' for x in(295,687))
    b='#7a3216'
    s+=f'''<g transform="translate(480 212) rotate(-32)"><clipPath id="ov"><path d="M-168 0C-112-104 112-104 168 0C112 104-112 104-168 0Z"/></clipPath><path d="M-168 0C-112-104 112-104 168 0C112 104-112 104-168 0Z" fill="{b}"/><g clip-path="url(#ov)"><path d="M-170 14C-60 70 90 66 170-10V110H-170Z" fill="#5a2210"/><path d="M-104-100q-26 100 0 200M104-100q26 100 0 200" stroke="#fff6e4" stroke-width="20" fill="none"/></g><path d="M-58-26H58" stroke="#fff6e4" stroke-width="9" stroke-linecap="round"/>{''.join(f'<path d="M{x}-43v34" stroke="#fff6e4" stroke-width="9" stroke-linecap="round"/>' for x in(-44,-22,0,22,44))}</g>'''
    return s
F={'liga-mx':ligamx,'laliga':laliga,'premier':premier,'serie-a':seriea,'champions':champions,'nfl':nfl}
for k,f in F.items(): open(f'c-{k}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{f()}</svg>')
