// Pronos en muñequito, «el de siempre»: copia de marketing/serie-explica/06-lideres-liga-mx/fuente/robot.js.
window.Pronos=(()=>{const D=Math.PI/180,cl=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,q)=>a+(b-a)*q,pr=(t,a,d)=>cl((t-a)/d),back=x=>1+2.7*(x-1)**3+1.7*(x-1)**2;
const NAVY='#262B5C',NAVY2='#1B2046',PANT='#12162F',AZUL='#3A4180',NEON='#FF5FA8';
const POSE={
 stand:()=>[5,2,-5,2,-14,-6,14,6,0,0,0,0],
 run:f=>{const s=Math.sin(f),c=Math.cos(f);return[40*s,10+75*cl(c),-40*s,10+75*cl(-c),-42*s,80,42*s,80,8,-9*Math.abs(s),0,0]},
 fiesta:f=>[14,16,-14,-16,-140+8*Math.sin(f*2),-12,140-8*Math.sin(f*2),12,0,-64*Math.abs(Math.sin(f)),0,0],
 podio:f=>[8,4,-8,-4,-142+6*Math.sin(f*2),-12,142-6*Math.sin(f*2),12,0,0,4*Math.sin(f),0],
 triste:()=>[5,2,-5,2,-6,4,6,-4,4,0,13,0],
 mareado:f=>[9,6,-9,-6,-30+10*Math.sin(f),-30,30+10*Math.sin(f),30,5*Math.sin(f),0,13*Math.sin(f+.6),0],
 senala:f=>[5,2,-5,2,-20,-30,112+4*Math.sin(f),6,0,0,-3,0],
 arriba:f=>[5,2,-5,2,-20,-30,152+4*Math.sin(f),8,0,0,-9,0],
 piensa:f=>[5,2,-5,2,-30,80,26,142+5*Math.sin(f),0,0,-7,1],
 hombros:()=>[5,2,-5,2,-38,-88,38,88,0,0,9,0],
 brazos:()=>[5,2,-5,2,-26,112,26,-112,0,0,0,1],
 jura:()=>[5,2,-5,2,-24,128,58,118,0,0,0,1],
 salta:()=>[24,50,-24,50,-120,-20,120,20,0,0,0,0]};
function caraP(e,num,t){const c=NEON,ey=-8,ex=34,st=`stroke="${c}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
 if(num)return `<text y="24" text-anchor="middle" font-family="IX" font-size="${num.length>2?58:74}" fill="${c}">${num}</text>`;
 const pest=(t%2.6)<.11&&['normal','piensa'].includes(e);
 const o={normal:s=>`<ellipse cx="${s*ex}" cy="${ey}" rx="9" ry="${pest?2.5:13}" fill="${c}"/>`,feliz:s=>`<path d="M${s*ex-14} ${ey+6}q14 -22 28 0" ${st}/>`,x:s=>`<path d="M${s*ex-11} ${ey-11}l22 22m0 -22l-22 22" ${st}/>`,pilla:s=>s<0?`<path d="M${-ex-13} ${ey}h26" ${st}/>`:`<ellipse cx="${ex}" cy="${ey}" rx="9" ry="13" fill="${c}"/>`,piensa:s=>`<ellipse cx="${s*ex+9*Math.sin(t*2.6)}" cy="${ey-9}" rx="8" ry="${pest?2.5:11}" fill="${c}"/>`,sorpresa:s=>`<circle cx="${s*ex}" cy="${ey}" r="13" ${st}/>`}[e];
 const b={normal:`<path d="M-15 24h30" ${st}/>`,feliz:`<path d="M-24 20q24 28 48 0" ${st}/>`,x:`<path d="M-22 30q11 -14 22 0t22 0" ${st}/>`,pilla:`<path d="M-16 24q18 12 32 -8" ${st}/>`,piensa:`<path d="M-4 27h20" ${st}/>`,sorpresa:`<ellipse cy="28" rx="9" ry="12" ${st}/>`}[e];return o(-1)+o(1)+b}
// tl: [[t, pose, cara, número?], …] · la pose se mezcla con la anterior en .24 s y la pantalla parpadea al cambiar
function R(t,o){const tl=o.tl;let k=0;while(k<tl.length-1&&t>=tl[k+1][0])k++;const[t0,po,cara,num]=tl[k],f=o.f??t*5,B=POSE[po](f);let V=B;
 if(k){const A=POSE[tl[k-1][1]](f),q=back(pr(t,t0,.26));V=B.map((b,i)=>i==11?b:lerp(A[i],b,q))}
 const cam=k&&(tl[k-1][2]!=cara||tl[k-1][3]!=num)?pr(t,t0,.16):1;
 let[L1,B1,L2,B2,A1,C1,A2,C2,lean,dy,cabR,fr]=V;const s=o.s||1.3,resp=po=='run'?0:2.4*Math.sin(t*4.2);
 const pt=(a,l)=>[Math.sin(a*D)*l,Math.cos(a*D)*l];
 const pierna=(a,b,sg)=>{const p=pt(a,80),q=pt(a-b,78),X=p[0]+q[0],Y=p[1]+q[1];return `<g transform="translate(${sg*28} 14)"><path d="M0 0L${p[0]} ${p[1]}L${X} ${Y}" stroke="${NAVY}" stroke-width="29" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="${p[0]}" cy="${p[1]}" r="17" fill="${NAVY2}"/><circle cx="${p[0]}" cy="${p[1]}" r="8" fill="#E8357F"/><g transform="translate(${X} ${Y}) rotate(${-(a-b)*.8})"><path d="M-26 22v-14q0 -20 26 -20t${po=='run'?38:26} 20v14z" fill="${AZUL}"/><rect x="-28" y="18" width="${po=='run'?68:56}" height="9" rx="4" fill="#B9BED0"/></g></g>`};
 const brazo=(a,c,sg)=>{const e=pt(a,58),h=pt(a+c,54),X=e[0]+h[0],Y=e[1]+h[1];return `<g transform="translate(${sg*58} ${-120+resp})"><path d="M0 0L${e[0]} ${e[1]}" stroke="${NAVY}" stroke-width="24" stroke-linecap="round"/><path d="M${e[0]} ${e[1]}L${X} ${Y}" stroke="${NAVY}" stroke-width="32" stroke-linecap="round"/><circle cx="${e[0]}" cy="${e[1]}" r="14" fill="${NAVY2}"/><circle cx="${X}" cy="${Y}" r="16" fill="#B9BED0"/></g>`};
 const br=brazo(A1,C1,-1)+brazo(A2,C2,1);
 const torso=`<g transform="translate(0 ${resp*.5})"><rect x="-56" y="-150" width="112" height="152" rx="30" fill="${NAVY}"/><path d="M-56 -98h112v20h-112z" fill="#E8357F"/><rect x="-28" y="-60" width="56" height="44" rx="9" fill="none" stroke="${NAVY2}" stroke-width="5"/></g><path d="M-48 2h96l-14 34q-34 14 -68 0z" fill="${NAVY2}"/>`;
 const gol_=(o.golpe||[]).reduce((a,h)=>{const b=t-h;return b>0&&b<.5?a+16*Math.exp(-b*8)*Math.cos(b*38):a},0);
 const cab=`<g transform="translate(${-gol_*.8} ${-244+resp}) rotate(${cabR-gol_})"><rect x="-16" y="72" width="32" height="30" fill="#8E96A3"/><g transform="rotate(${7*Math.sin(t*6)*(o.ant??.5)+gol_} 0 -78)"><path d="M0 -78v-46" stroke="#8E96A3" stroke-width="8"/><circle cy="-132" r="${14+2.5*Math.max(0,Math.sin(t*7))}" fill="${NEON}"/></g>
  <path d="M-104 0C-104 -134 104 -134 104 0" stroke="${NAVY2}" stroke-width="15" fill="none"/><rect x="-96" y="-78" width="192" height="156" rx="50" fill="${NAVY}"/><rect x="-79" y="-62" width="158" height="124" rx="38" fill="${PANT}" stroke="#E8357F" stroke-width="6"/><path d="M-62 -32q4 -18 30 -18" stroke="#fff" stroke-width="7" opacity=".28" fill="none" stroke-linecap="round"/>
  ${[-1,1].map(q=>`<rect x="${q*108-17}" y="-38" width="34" height="76" rx="15" fill="${NAVY2}"/><rect x="${q*123-7}" y="-26" width="14" height="52" rx="7" fill="#E8357F"/>`).join('')}<g transform="scale(1 ${Math.max(.05,cam)})">${caraP(cara,num,t)}</g>
  ${o.corona>0?`<g transform="translate(0 ${-72-(1-Math.min(1,o.corona))*520}) scale(1.15)">${corona(0,0,1)}</g>`:''}</g>`;
 return `<g transform="translate(${o.x} ${o.y+dy*(o.brinco??1)}) scale(${s*(o.dir||1)} ${s}) rotate(${o.rot||0})">${pierna(L2,B2,-1)}${pierna(L1,B1,1)}<g transform="rotate(${lean})">${fr?'':br}${torso}${cab}${fr?br:''}</g></g>`}
return R})();
