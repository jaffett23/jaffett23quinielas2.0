import { readFileSync, writeFileSync } from "node:fs";
const env = Object.fromEntries(readFileSync("apps/movil/.env","utf8").split("\n").filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")),l.slice(l.indexOf("=")+1)]));
const U=env.EXPO_PUBLIC_SUPABASE_URL,K=env.EXPO_PUBLIC_SUPABASE_LLAVE;
const g=async(p)=>{const r=await fetch(U+"/rest/v1/"+p,{headers:{apikey:K}});return r.json();};
const ahora=new Date().toISOString();
const out={ligas:await g("ligas?select=*&order=orden"),equipos:{},porLiga:{}};
for(const e of await g("equipos?select=*&limit=500")) out.equipos[e.id]=e;
for(const l of out.ligas){
  const ps=await g(`partidos?select=*&liga_id=eq.${l.id}&estatus=eq.programado&inicia_en=gte.${ahora}&order=inicia_en&limit=40`);
  const jid=ps[0]?.jornada_id; 
  const js=jid?await g(`jornadas?select=*&id=eq.${jid}`):[];
  const jornadas=await g(`jornadas?select=id,numero,nombre,tipo&temporada_id=eq.${js[0]?.temporada_id}&order=numero`);
  out.porLiga[l.clave]={partidos:ps.filter(p=>p.jornada_id===jid),jornada:js[0],jornadas, proximos:ps.slice(0,8).map(p=>[p.id,p.jornada_id,p.inicia_en])};
  console.log(l.clave, ps.length, "jornada", js[0]?.numero, js[0]?.nombre, "partidos en ella:", out.porLiga[l.clave].partidos.length, ps[0]?.inicia_en);
}
const en=await g("partidos?select=id,liga_id,estatus,inicia_en&estatus=eq.en_curso");
console.log("en curso:", en.length);
const D=out;
D.finales={};
for(const c of ["laliga","premier","serie-a","nfl","liga-mx"]){
  const js=D.porLiga[c].jornadas; const act=D.porLiga[c].jornada; const ant=[...js].reverse().find(j=>j.numero<act.numero); 
  const ps=await g(`partidos?select=*&jornada_id=eq.${ant.id}&estatus=eq.final&order=inicia_en`);
  D.finales[c]={jornada:ant,partidos:ps}; console.log(c,ant.nombre,ps.length);
}
D.hoy=await g("partidos?select=*&id=in.(1915,520,1283,1914,915,1279)");
writeFileSync("scripts/tienda-capturas/datos.json",JSON.stringify(D));
