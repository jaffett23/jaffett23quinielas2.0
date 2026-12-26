// node armar.mjs · saca motor.js del motor de verdad (packages/reglas), sin tipos, para que el prototipo juegue con las mismas reglas
import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { blobatarSvg, semillaDeUsuario } from "../../../packages/reglas/src/blobatar-svg.ts";
const ts = readFileSync(new URL("../../../packages/reglas/src/ultimo-hilo.ts", import.meta.url), "utf8");
const js = stripTypeScriptTypes(ts).replace(/^export /gm, "");
const sale = [...ts.matchAll(/^export (?:function|const) (\w+)/gm)].map((m) => m[1]);
const cara = blobatarSvg(semillaDeUsuario("Jaffett"), [], { chico: true, id: "yo" });
writeFileSync(new URL("./motor.js", import.meta.url), `// Generado por armar.mjs desde packages/reglas/src/ultimo-hilo.ts. No editar.\nwindow.Hilo=(()=>{\n${js}\nreturn {${sale.join(",")}};\n})();\nwindow.CARA=${JSON.stringify(cara)};\n`);
