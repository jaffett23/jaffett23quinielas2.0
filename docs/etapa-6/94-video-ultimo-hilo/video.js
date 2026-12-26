// «La guerra»: una partida real del motor convertida en video. dibuja(c,t) es una función pura del segundo t,
// así la misma pieza sirve para esta página y para exportar a 1080 × 1920. Se dibuja en un lienzo de 540 × 960.
window.Video=(()=>{
const {HILO,creaHilo,avanzaHilo}=window.Hilo,TAU=Math.PI*2,C=270,Y=398,R=214;
const cl=x=>Math.max(0,Math.min(1,x)),sale=x=>1-(1-cl(x))**3,mez=(a,b,q)=>a+(b-a)*q,sua=x=>{x=cl(x);return x*x*(3-2*x)};
const azar=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const con=(h,a)=>`rgba(${[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join()},${a})`;
const JER='M11 4L3.5 8l2.7 6.3 3.3-1.3V28h13V13l3.3 1.3L28.5 8 21 4c-.9 2.1-2.7 3.1-5 3.1S11.9 6.1 11 4z',MAN='M3.5 8l2.7 6.3 3.3-1.3V8.2L11 4zM28.5 8l-2.7 6.3-3.3-1.3V8.2L21 4z';
const jer=new Path2D(JER),man=new Path2D(MAN);
function playera(c,q,x,y,l,a=1,borde='rgba(255,255,255,.35)'){c.save();c.globalAlpha*=a;c.translate(x-l/2,y-l/2);c.scale(l/32,l/32);c.save();c.clip(jer);c.fillStyle=q.c1;c.fillRect(0,0,32,32);c.fillStyle=q.c2;
 if(q.p=='rayas')for(const k of[9.5,16,22.5])c.fillRect(k-1.7,0,3.4,32);else c.fill(man);c.restore();c.strokeStyle=borde;c.lineWidth=.8;c.stroke(jer);c.restore()}
function letra(c,t,x,y,px,col,max=480){c.font=`800 ${px}px "Bricolage Grotesque","Arial Black",sans-serif`;c.textAlign='center';const w=c.measureText(t).width;if(w>max)c.font=c.font.replace(px+'px',px*max/w+'px');c.fillStyle=col;c.fillText(t,x,y)}
function robotito(c,x,y,l){c.save();c.translate(x-l/2,y-l/2);c.scale(l/32,l/32);c.fillStyle='#EF3093';c.beginPath();c.roundRect(2,13,28,9,3);c.fill();c.fillStyle='#262B5C';c.beginPath();c.roundRect(4,7,24,20,7);c.fill();c.fillStyle='#12162F';c.beginPath();c.roundRect(6.5,9.5,19,15,5);c.fill();c.fillStyle='#FF5FA8';c.fillRect(11,14,2,5);c.fillRect(19,14,2,5);c.restore()}

// Pronos se dibuja en SVG: sus cuadros se preparan una vez y se comparten
const CPS=15,CIERRE=4,cuadros=[];
function pronos(t){const k=Math.max(0,Math.min(CPS*CIERRE-1,Math.floor(t*CPS)));
 if(!cuadros[k]){const s=k/CPS,i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 800" width="560" height="800">'+window.Pronos(s,{x:270,y:560,s:1.15,tl:[[0,'salta','sorpresa'],[.35,'senala','pilla'],[1.45,'arriba','feliz'],[2.9,'fiesta','feliz']],brinco:.5})+'</svg>');cuadros[k]=i}
 return cuadros[k]}
const listo=()=>{for(let k=0;k<CPS*CIERRE;k++)pronos(k/CPS);return Promise.all(cuadros.map(i=>i.decode().catch(()=>{})))};

function crea(semilla,eq,o={}){
 // se juega entera y se guarda cada paso; los hilos se comparten entre pasos mientras no cambian
 const e=creaHilo(semilla,eq.map(()=>'solo')),pasos=[],hechos=[];
 const foto=()=>pasos.push(e.bolas.map(b=>({x:b.x,y:b.y,vivo:b.vivo,n:b.hilos.length,h:b.hilos.slice()})));foto();
 while(!e.fin){for(const v of avanzaHilo(e))hechos.push({...v,g:e.paso/120});foto()}
 const G=e.paso/120,gana=e.gana,LEN=1,FAC=.4; // el último segundo va a 40 % de velocidad
 const aJuego=t=>t<G-LEN?t:Math.min(G,G-LEN+(t-(G-LEN))*FAC),aVideo=g=>g<G-LEN?g:G-LEN+(g-(G-LEN))/FAC;
 for(const h of hechos)h.t=aVideo(h.g);
 const FIN=aVideo(G),PR=FIN+1.5,DUR=PR+CIERRE,fuera=hechos.filter(h=>h.tipo=='fuera');
 // las salidas que caen casi juntas comparten letrero
 const avisos=[];for(const f of fuera.slice(0,-1)){const u=avisos.at(-1);if(u&&f.t-u.t<1.3){u.q.push(f.bola);u.cae.push(f.t)}else avisos.push({t:f.t,q:[f.bola],cae:[f.t]})}
 // el peor momento de quien gana, dentro del último segundo
 let apuro={t:1e9,n:3};for(let p=Math.max(0,pasos.length-1-120*LEN);p<pasos.length-1;p++){const n=pasos[p][gana].n;if(n<apuro.n)apuro={t:aVideo(p/120),n}}
 const duelo=fuera.at(-2).t,otro=fuera.at(-1).bola;

 function arena(c,t,x,y,r){
  const g=aJuego(t),b=pasos[Math.min(pasos.length-1,Math.floor(g*120))],z=r/165;
  c.save();c.lineCap='round';c.beginPath();c.arc(x,y,r-1.5*z,0,TAU);c.fillStyle='#0C0B12';c.fill();
  b.forEach((p,i)=>{if(!p.vivo)return;const col=eq[i].d,po=p.n<6,px=x+p.x*r,py=y+p.y*r,gr=c.createRadialGradient(px,py,0,px,py,r*1.5);
   gr.addColorStop(0,con(col,1));gr.addColorStop(1,con(col,po?.85:.32));c.strokeStyle=gr;c.lineWidth=(po?2.2:.9)*z;c.beginPath();for(const h of p.h){c.moveTo(px,py);c.lineTo(x+h.x*r,y+h.y*r)}c.stroke()});
  c.beginPath();c.arc(x,y,r-1.5*z,0,TAU);c.strokeStyle='#fff';c.lineWidth=2*z;c.stroke();
  let n=0;for(const h of hechos){n++;const d=t-h.t;if(d<0)break;if(d>1.3)continue;
   if(h.tipo=='corte'&&d<.7){c.fillStyle=con(eq[h.bola].d,1-d/.7);for(let k=0;k<3;k++){const a=azar(n*7+k)*TAU,s=(.08+azar(n*3+k)*.3)*d;c.fillRect(x+(h.x+Math.cos(a)*s)*r,y+(h.y+Math.sin(a)*s)*r,2.6*z,2.6*z)}}
   if(h.tipo=='fuera'){const col=eq[h.bola].d;c.strokeStyle=con(col,1-d/1.3);c.lineWidth=4*z*(1-d/1.3);c.beginPath();c.arc(x+h.x*r,y+h.y*r,sale(d/1.1)*1.15*r,0,TAU);c.stroke();
    c.fillStyle=con(col,1-d/1.3);for(let k=0;k<54;k++){const a=azar(n+k*13)*TAU,s=(.12+azar(n*5+k)*.75)*sale(d);c.fillRect(x+(h.x+Math.cos(a)*s)*r,y+(h.y+Math.sin(a)*s)*r,3*z,3*z)}}}
  b.forEach((p,i)=>{if(!p.vivo)return;const q=eq[i],px=x+p.x*r,py=y+p.y*r,l=HILO.radio*r*1.06,gr=c.createRadialGradient(px,py,l*.8,px,py,l*2.1);
   gr.addColorStop(0,con(q.d,.6));gr.addColorStop(1,con(q.d,0));c.fillStyle=gr;c.beginPath();c.arc(px,py,l*2.1,0,TAU);c.fill();
   c.save();c.beginPath();c.arc(px,py,l,0,TAU);c.fillStyle=q.robot?'#262B5C':q.c1;c.fill();c.clip();
   if(q.robot){c.fillStyle='#EF3093';c.fillRect(px-l,py-l*.25,l*2,l*.6);c.fillStyle='#12162F';c.fillRect(px-l*.62,py-l*.58,l*1.24,l*1.16);c.fillStyle='#FF5FA8';for(const s of[-1,1])c.fillRect(px+s*l*.28-l*.09,py-l*.26,l*.18,l*.48)}
   else{c.fillStyle=q.c2;if(q.p=='rayas')for(const k of[-.62,0,.62])c.fillRect(px+(k-.155)*l,py-l,l*.31,l*2);else c.fillRect(px-l,py+l*.3,l*2,l*.36)}
   c.restore();c.beginPath();c.arc(px,py,l,0,TAU);c.strokeStyle=q.d;c.lineWidth=1.6*z;c.stroke()});
  c.restore();return b}

 function titulo(c,t,vis){
  if(t>=FIN){const p=.86+.14*sale((t-FIN)/.25);c.save();c.translate(C,104);c.scale(p,p);playera_(c,gana,0,-50,46);letra(c,'Ganó '+eq[gana].n,0,18,52,eq[gana].d);letra(c,'con el último hilo',0,50,27,'#fff');c.restore();return}
  const a=avisos.findLast(a=>t>=a.t&&t<a.cae.at(-1)+1.7);
  if(a){const d=t-a.t,p=1.25-.25*sale(d/.18),ya=a.q.filter((_,i)=>t>=a.cae[i]),n=ya.map(i=>eq[i].n);c.save();c.globalAlpha=vis*cl((a.cae.at(-1)+1.7-t)*4);c.translate(C,136);c.scale(p,p);if(n.length>1){letra(c,['','','Dos','Tres','Cuatro','Cinco'][n.length]+' fuera',0,-8,54,'#fff');letra(c,n.join(' · '),0,26,22,'#C9C5D3')}else letra(c,n[0]+', fuera',0,0,52,eq[a.q[0]].d);c.restore();return}
  // el conteo dura un parpadeo: el letrero se queda hasta el final
  if(t>=apuro.t){letra(c,eq[gana].n+(apuro.n==1?' se quedó en 1 hilo':' se quedó en '+apuro.n+' hilos'),C,134,44,eq[gana].d);return}
  if(t>=duelo){letra(c,eq[gana].n+' o '+eq[otro].n,C,114,46,'#fff');letra(c,'Solo queda uno',C,147,25,'#C9C5D3');return}
  letra(c,'Gana el último hilo',C,116,50,'#fff');letra(c,o.gancho,C,150,25,'#C9C5D3')}
 const playera_=(c,i,x,y,l,a,bo)=>eq[i].robot?robotito(c,x,y,l):playera(c,eq[i],x,y,l,a,bo);

 function marcador(c,b){const n=eq.length,por=n>4?4:n,an=n>4?96:112,x0=C-(por-1)*an/2;
  eq.forEach((q,i)=>{const p=b[i],x=x0+(i%por)*an,y=n>4?640+(i/por|0)*58:654;c.save();c.globalAlpha=p.vivo?1:.28;
   if(n>4){playera_(c,i,x-20,y,34);letra(c,p.vivo?p.n:'–',x+20,y+10,29,q.d)}
   else{playera_(c,i,x,y,50);letra(c,p.vivo?p.n:'Fuera',x,y+(p.vivo?62:56),p.vivo?38:23,q.d);letra(c,q.n,x,y+84,17,'#C9C5D3',104)}c.restore()})}
 const direccion=(c,t,y)=>{const a=sale((t-12)/.3);if(a<=0)return;c.save();c.globalAlpha=a;c.translate(C,y+(1-a)*14);c.fillStyle='#EF3093';c.beginPath();c.roundRect(-150,-25,300,50,25);c.fill();letra(c,'jaffett23.com · gratis',0,9,26,'#fff');c.restore()};

 function dibuja(c,t){t=Math.max(0,Math.min(DUR-.001,t));
  c.fillStyle='#000';c.fillRect(0,0,540,960);
  const k=sua((t-PR)/.5); // la arena se encoge hasta caber en el teléfono
  // un golpe seco de cámara en cada salida y un acercamiento lento en el duelo
  let sx=0,sy=0;for(const f of fuera){const d=t-f.t;if(d>=0&&d<.35){const m=9*(1-d/.35);sx+=Math.sin(d*90)*m;sy+=Math.cos(d*77)*m}}
  const zo=1+.03*sua((t-duelo)/6)*(1-k);
    const X=mez(C,372,k)+sx,Y1=mez(Y,398,k)+sy,r=mez(R,104,k)*zo;
  if(k>0){c.save();c.globalAlpha=k;const w=250,h=500,x=372-w/2,y=170;c.fillStyle='#2A2833';c.beginPath();c.roundRect(x-7,y-7,w+14,h+14,44);c.fill();
   const f=c.createLinearGradient(x,y,x+w,y+h);f.addColorStop(0,'#FBD3E6');f.addColorStop(.45,'#fff');f.addColorStop(1,'#D3E7FF');c.fillStyle=f;c.beginPath();c.roundRect(x,y,w,h,38);c.fill();
   letra(c,'Último hilo',x+78,y+62,23,'#0C0B12',130);
   eq.slice(0,4).forEach((q,i)=>{const ex=x+42+i*55;c.fillStyle='rgba(255,255,255,.9)';c.beginPath();c.roundRect(ex-24,y+350,48,56,13);c.fill();playera_(c,i,ex,y+378,34,1,'rgba(10,0,20,.3)')});
   const pu=1+.035*Math.sin(Math.max(0,t-PR)*7);c.translate(x+w/2,y+450);c.scale(pu,pu);c.fillStyle='#EF3093';c.beginPath();c.roundRect(-105,-23,210,46,14);c.fill();letra(c,'Jugar',0,8,22,'#fff');c.restore()}
  // dentro del teléfono la partida vuelve a empezar
  const b=arena(c,k<1?t:t-PR,X,Y1,r);
  if(k<1){c.save();c.globalAlpha=1-k;marcador(c,b);c.restore();c.save();c.globalAlpha=1-k;titulo(c,t,1-k);c.restore()}
  if(k>0){const im=pronos(t-PR),e=sale((t-PR)/.4);if(im.complete&&im.naturalWidth)c.drawImage(im,mez(-300,-58,e),250,308,440);
   c.save();c.globalAlpha=k;const u=t-PR<1.35;letra(c,u?'¿Tú a quién le vas?':'Juega gratis en nuestra app',C,128,u?48:38,'#fff');c.restore()}
  direccion(c,t,784);
 }
 return{dibuja,apuro,DUR,FIN,PR,G,gana,avisos,duelo,otro,eq,hechos,aVideo}}
return{crea,listo}})();
