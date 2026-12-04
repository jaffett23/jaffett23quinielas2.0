import { createRequire } from "node:module"; import { readFileSync, mkdirSync } from "node:fs";
const R=process.cwd(); const require=createRequire(R+"/package.json");
const {chromium}=require("playwright"); const sharp=require("sharp");
const fuente=(r)=>readFileSync(`${R}/node_modules/@expo-google-fonts/${r}`).toString("base64");
const src=readFileSync(R+"/scripts/tienda-apple.mjs","utf8");
const V23=/VEINTITRES_TRAZO =\s*"([^"]+)"/.exec(readFileSync(R+"/apps/movil/src/marca/veintitres.ts","utf8"))[1];
const {jersey,prenda}=new Function("V23",src.slice(src.indexOf("const JERSEY"),src.indexOf("const CSS"))+"; return {jersey,casco,prenda};")(V23);
const v23=(c,w)=>`<svg width="${w}" height="${w*691/1090}" viewBox="39 -677 1090 691"><path fill="${c}" d="${V23}"/></svg>`;
const CSS=`@font-face{font-family:B;src:url(data:font/ttf;base64,${fuente("bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf")})}
*{box-sizing:border-box;margin:0}.l{position:relative;overflow:hidden;width:900px;height:600px}.c{position:absolute;inset:0;display:grid;place-items:center}
.caja{font-family:B;font-weight:800;display:grid;place-items:center;background:#fff;border:2px solid rgba(20,10,40,.1);box-shadow:0 14px 34px rgba(20,10,40,.12);width:128px;height:150px;border-radius:34px;font-size:100px;color:#0C0B12}`;
const dec=(o)=>[[40,40,-14,0],[740,50,12,1],[60,440,10,2],[760,450,-12,3],[330,20,8,4],[560,500,-8,5]].map(([x,y,g,i])=>`<span style="position:absolute;left:${x}px;top:${y}px;transform:rotate(${g}deg);opacity:${o}">${prenda(i+3,110)}</span>`).join("");
const V={
 a:`<div class="l" style="background:#fff"><div class="c" style="background:radial-gradient(60% 90% at 12% 0%,rgba(239,48,147,.34),transparent 62%),radial-gradient(55% 90% at 92% 100%,rgba(92,176,255,.42),transparent 64%)"></div>${dec(.9)}<div class="c"><div style="display:flex;align-items:center;gap:26px;padding:30px 44px;border-radius:64px;background:rgba(255,255,255,.78);border:2px solid #fff;box-shadow:0 30px 80px rgba(60,20,90,.18)">${jersey("#1F86EA","#FFFFFF","rayas",150)}<span class="caja">2</span><span style="font:800 70px B;color:#8E8B99">–</span><span class="caja">1</span>${jersey("#EF3093","#FFFFFF","banda",150)}</div></div></div>`,
 b:`<div class="l" style="background:#EF3093"><div class="c" style="background:radial-gradient(50% 80% at 50% 45%,rgba(255,255,255,.28),transparent 70%),radial-gradient(40% 70% at 0% 100%,rgba(92,30,214,.5),transparent 70%),radial-gradient(40% 70% at 100% 0%,rgba(255,140,90,.45),transparent 70%)"></div><div style="filter:saturate(0) brightness(3)">${dec(.25)}</div><div class="c">${v23("#fff",470)}</div></div>`,
 c:`<div class="l" style="background:#0C0B12"><div class="c" style="background:radial-gradient(45% 80% at 50% 110%,rgba(239,48,147,.55),transparent 70%),radial-gradient(35% 60% at 8% 0%,rgba(31,134,234,.4),transparent 70%),radial-gradient(35% 60% at 94% 6%,rgba(216,255,94,.16),transparent 70%)"></div>${dec(.9)}<div class="c"><span style="width:260px;height:260px;border-radius:50%;background:#EF3093;display:grid;place-items:center;box-shadow:0 18px 40px rgba(239,48,147,.45)">${v23("#fff",180)}</span></div></div>`,
};
mkdirSync("marca/tienda-apple/clip",{recursive:true}); const nav=await chromium.launch();
for(const [k,h] of Object.entries(V)){const pg=await nav.newPage({viewport:{width:900,height:600},deviceScaleFactor:2});await pg.setContent(`<style>${CSS}</style><body>${h}`);await pg.evaluate(()=>document.fonts.ready);
 const i=await sharp(await pg.screenshot({type:"png"})).flatten({background:"#fff"}).removeAlpha().png({compressionLevel:9}).toFile(`marca/tienda-apple/clip/clip-${k}.png`);console.log(k,i.width,i.height,i.channels,(i.size/1024|0)+"KB");await pg.close();}
await nav.close();
