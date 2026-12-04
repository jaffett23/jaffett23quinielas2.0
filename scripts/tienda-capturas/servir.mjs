import http from "node:http"; import { readFileSync, existsSync, statSync } from "node:fs"; import { join, extname } from "node:path";
const RAIZ="scripts/tienda-capturas/web";
const T={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".ttf":"font/ttf",".svg":"image/svg+xml",".ico":"image/x-icon",".webp":"image/webp"};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split("?")[0]).replace(/^\/app/,"")||"/";let f=join(RAIZ,p);
 if(!existsSync(f)||statSync(f).isDirectory())f=join(RAIZ,"index.html");
 r.writeHead(200,{"content-type":T[extname(f)]||"application/octet-stream"});r.end(readFileSync(f));}).listen(8099,()=>console.log("ok"));
