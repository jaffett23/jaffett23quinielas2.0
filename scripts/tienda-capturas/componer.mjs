import { createRequire } from "node:module"; import { readFileSync, mkdirSync } from "node:fs";
const R=process.cwd(); const require=createRequire(R+"/package.json");
const {chromium}=require("playwright"); const sharp=require("sharp");
const fuente=(r)=>readFileSync(`${R}/node_modules/@expo-google-fonts/${r}`).toString("base64");
const src=readFileSync(R+"/scripts/tienda-apple.mjs","utf8");
// Reutiliza las prendas del script de encabezados (mismo dibujo, mismos colores inventados).
const bloque=src.slice(src.indexOf("const JERSEY"),src.indexOf("const CSS"));
const V23=/VEINTITRES_TRAZO =\s*"([^"]+)"/.exec(readFileSync(R+"/apps/movil/src/marca/veintitres.ts","utf8"))[1];
const make=new Function("V23",bloque+"; return {jersey,casco,prenda,ambiente};")(V23);
const {prenda}=make;
const PANT=[
 ["liga","Dos números bastan","Predice el marcador de cada partido.","bastan"],
 ["inicio","Todas tus ligas, a un vistazo","NFL, Liga MX, LaLiga, Premier, Serie A y Champions.","vistazo"],
 ["vivo","Mira cómo se mueven tus puntos","Sigue la jornada mientras se juega.","puntos"],
 ["pronos","Gánale a Pronos","El rival que llena su quiniela con un modelo estadístico.","Pronos"],
 ["grupo","La jornada de todos, lado a lado","Arma tu grupo y invita con un código.","lado a lado"],
 ["yo","Tu Blobatar, tus Chispas","Se ganan jugando. Sin costo, sin apuestas y sin premios.","Chispas"],
];
const CSS=`@font-face{font-family:B;src:url(data:font/ttf;base64,${fuente("bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf")})}
@font-face{font-family:D;font-weight:600;src:url(data:font/ttf;base64,${fuente("dm-sans/600SemiBold/DMSans_600SemiBold.ttf")})}
@font-face{font-family:D;font-weight:700;src:url(data:font/ttf;base64,${fuente("dm-sans/700Bold/DMSans_700Bold.ttf")})}
*{box-sizing:border-box;margin:0}body{margin:0}
.l{position:relative;overflow:hidden;width:603px;height:1311px;font-family:D,sans-serif}
.t{position:absolute;left:0;right:0;top:64px;text-align:center;padding:0 40px}
h1{font-family:B;font-weight:800;letter-spacing:-.03em;line-height:1;font-size:50px}
p{font-weight:600;font-size:19px;margin-top:14px;line-height:1.25}
.tel{position:absolute;left:50%;top:312px;transform:translateX(-50%);width:482px;border-radius:66px;padding:13px;background:#0C0B12;box-shadow:0 40px 90px rgba(30,0,60,.35),inset 0 0 0 2px #3a3945}
.pan{position:relative;width:456px;height:991px;border-radius:54px;overflow:hidden;background:#fff}
.pan img{display:block;width:456px}
.tira{height:51px;overflow:hidden;position:relative}
.tira div{width:456px;height:1px;overflow:hidden;transform-origin:top;transform:scaleY(51)}
.tira img{margin-top:0}
.isla{position:absolute;left:50%;top:13px;width:124px;height:36px;margin-left:-62px;border-radius:20px;background:#000}
.hora{position:absolute;left:42px;top:17px;font:700 17px D;color:#0C0B12}
.ico{position:absolute;right:38px;top:19px;display:flex;gap:6px;align-items:center}
.ind{position:absolute;left:50%;bottom:9px;width:150px;height:5px;margin-left:-75px;border-radius:3px;background:rgba(12,11,18,.85)}
.deco{position:absolute;inset:0}
`;
const status=`<div class="hora">9:41</div><div class="ico"><svg width="19" height="13" viewBox="0 0 19 13" fill="#0C0B12"><rect x="0" y="8" width="3.4" height="5" rx="1"/><rect x="5.2" y="5.5" width="3.4" height="7.5" rx="1"/><rect x="10.4" y="3" width="3.4" height="10" rx="1"/><rect x="15.6" y="0" width="3.4" height="13" rx="1"/></svg><svg width="26" height="13" viewBox="0 0 26 13"><rect x=".5" y=".5" width="22" height="12" rx="3.6" fill="none" stroke="#0C0B12" opacity=".4"/><rect x="2" y="2" width="19" height="9" rx="2.4" fill="#0C0B12"/><rect x="23.5" y="4.3" width="2" height="4.4" rx="1" fill="#0C0B12" opacity=".4"/></svg></div>`;
// MARCO=android (Google Play, 7 dic 2026): cámara perforada en vez de la isla, la barra de estado
// de Android y la barra de gestos fina. El dibujo de la pantalla es el mismo.
const ANDROID=process.env.MARCO==="android";
const statusAndroid=`<div class="hora" style="left:40px;top:16px;font-size:16px">9:41</div><div class="ico" style="right:36px;top:18px;gap:7px"><svg width="16" height="13" viewBox="0 0 16 13" fill="#0C0B12"><path d="M8 13L0 4.3C2.2 2.3 5 1 8 1s5.8 1.3 8 3.3z"/></svg><svg width="14" height="13" viewBox="0 0 14 13" fill="#0C0B12"><path d="M14 0v13H0z"/></svg><svg width="9" height="15" viewBox="0 0 9 15"><rect x="2.5" y="0" width="4" height="2" rx=".6" fill="#0C0B12"/><rect x="0" y="1.6" width="9" height="13.4" rx="1.8" fill="#0C0B12"/></svg></div>`;
function telefono(img){
  const marco=ANDROID?`<div style="position:absolute;left:50%;top:16px;width:22px;height:22px;margin-left:-11px;border-radius:50%;background:#000;box-shadow:inset 0 0 0 3px #1c1b24"></div>${statusAndroid}<div class="ind" style="width:110px;height:4px;margin-left:-55px;bottom:10px"></div>`:`<div class="isla"></div>${status}<div class="ind"></div>`;
  return `<div class="tel"${ANDROID?' style="border-radius:58px"':''}><div class="pan"${ANDROID?' style="border-radius:46px"':''}><div class="tira"><div><img src="${img}" style="margin-top:0"></div></div><img src="${img}" style="position:absolute;left:0;top:51px">${marco}</div></div>`;}
function titulo(t,acento,color,ac){return t.replace(acento,`<span style="color:${ac}">${acento}</span>`);}
const decoPrendas=(op)=>[ [2,360,-14,0],[538,330,12,1],[0,1120,10,2],[540,1130,-12,3],[534,740,8,4],[4,760,-9,5] ].map(([x,y,g,i])=>`<span style="position:absolute;left:${x}px;top:${y}px;transform:rotate(${g}deg);opacity:${op}">${prenda(i+3,58)}</span>`).join("");
const VAR={
 a:(img,t,s,ac)=>`<div class="l" style="background:#fff;color:#0C0B12"><div class="deco" style="background:radial-gradient(60% 40% at 12% 0%,rgba(239,48,147,.30),transparent 62%),radial-gradient(60% 40% at 95% 100%,rgba(92,176,255,.42),transparent 64%)"></div><div class="deco">${decoPrendas(.9)}</div><div class="t"><h1>${titulo(t,ac,0,"#EF3093")}</h1><p style="color:#5b5868">${s}</p></div>${telefono(img)}</div>`,
 b:(img,t,s,ac)=>`<div class="l" style="background:#EF3093;color:#fff"><div class="deco" style="background:radial-gradient(60% 50% at 50% 38%,rgba(255,255,255,.24),transparent 70%),radial-gradient(45% 35% at 0% 100%,rgba(92,30,214,.5),transparent 70%),radial-gradient(45% 35% at 100% 0%,rgba(255,140,90,.45),transparent 70%)"></div><div class="deco" style="filter:saturate(0) brightness(3)">${decoPrendas(.22)}</div><div class="t"><h1>${titulo(t,ac,0,"#D8FF5E")}</h1><p style="opacity:.92">${s}</p></div>${telefono(img)}</div>`,
 c:(img,t,s,ac)=>`<div class="l" style="background:#0C0B12;color:#fff"><div class="deco" style="background:radial-gradient(70% 40% at 50% 105%,rgba(239,48,147,.55),transparent 70%),radial-gradient(40% 30% at 5% 0%,rgba(31,134,234,.4),transparent 70%),radial-gradient(40% 30% at 98% 5%,rgba(216,255,94,.16),transparent 70%)"></div><div class="deco">${decoPrendas(.85)}</div><div class="t"><h1>${titulo(t,ac,0,"#D8FF5E")}</h1><p style="color:#c9c6d4">${s}</p></div>${telefono(img)}</div>`,
};
const sal=process.argv[2]||"marca/tienda-apple/capturas"; mkdirSync(sal,{recursive:true});
// Tamaño final en píxeles (por omisión 1206 × 2622, el iPhone de 6.3"). Apple pidió además 6.5"
// (1284 × 2778) y conviene 6.9" (1320 × 2868): el dibujo es el mismo, a otra escala, y lo que
// sobra se recorta por abajo, donde el teléfono ya va cortado. VARIANTES=c saca solo la C.
const ANCHO=Number(process.env.ANCHO||1206), ALTO=Number(process.env.ALTO||2622);
const ESC=ANCHO/603, VH=Math.ceil(ALTO/ESC);
const VARIANTES=(process.env.VARIANTES||"abc").split("");
const nav=await chromium.launch();
for(const [i,[clave,t,s,ac]] of PANT.entries()) for(const v of VARIANTES){
  const img="data:image/png;base64,"+readFileSync(`marca/tienda-apple/capturas/pantallas/${clave}.png`).toString("base64");
  const pg=await nav.newPage({viewport:{width:603,height:VH},deviceScaleFactor:ESC});
  await pg.setContent(`<style>${CSS}</style><body>${VAR[v](img,t,s,ac)}`); await pg.evaluate(()=>document.fonts.ready); await pg.waitForTimeout(300);
  const png=await pg.screenshot({type:"png"});
  const f=`${sal}/${i+1}-${clave}-${v}.png`;
  const info=await sharp(png).resize(ANCHO,ALTO,{fit:"cover",position:"top"}).flatten({background:"#fff"}).removeAlpha().png({compressionLevel:9}).toFile(f);
  console.log(f,info.width,"x",info.height,info.channels); await pg.close();
}
await nav.close();
