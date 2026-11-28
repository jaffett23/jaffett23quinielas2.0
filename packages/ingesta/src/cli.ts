/**
 * npm run ingesta -w @jaffett23/ingesta -- [ligas…] [--salida dir] [--aplicar]
 *
 * Sin ligas, todas. --salida escribe una carga JSON por liga (para revisar o
 * aplicar a mano). --aplicar la manda a `ingesta_liga` y luego corre
 * `calificar`, con SUPABASE_URL y SUPABASE_SECRET_KEY: la llave secreta,
 * nunca la publicable, porque esas funciones solo las ejecuta service_role.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { cargaDe } from "./cargar.ts";
import { LIGAS } from "./ligas.ts";

const args = process.argv.slice(2);
const opcion = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const salida = opcion("--salida");
const aplicar = args.includes("--aplicar");
const pedidas = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--salida");
const ligas = pedidas.length ? LIGAS.filter((l) => pedidas.includes(l.clave)) : LIGAS;
if (pedidas.length && ligas.length !== pedidas.length) throw new Error(`Liga desconocida. Hay: ${LIGAS.map((l) => l.clave).join(", ")}`);

async function rpc(fn: string, cuerpo: unknown) {
  // Las llaves sb_secret_ no son JWT: viajan solas en `apikey`, sin Authorization.
  const url = process.env.SUPABASE_URL, llave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !llave) throw new Error("--aplicar necesita SUPABASE_URL y SUPABASE_SECRET_KEY");
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: llave, "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
  return r.json();
}

if (salida) await mkdir(salida, { recursive: true });
for (const liga of ligas) {
  const c = await cargaDe(liga);
  const vigente = c.temporadas.find((t) => t.vigente)?.nombre ?? "—";
  console.log(`${liga.clave.padEnd(10)} ${String(c.partidos.length).padStart(4)} partidos · ${String(c.jornadas.length).padStart(3)} jornadas · ${String(c.equipos.length).padStart(3)} equipos · vigente ${vigente}`);
  if (salida) await writeFile(join(salida, `${liga.clave}.json`), JSON.stringify(c));
  if (aplicar) console.log("  ", JSON.stringify(await rpc("ingesta_liga", { p: c })));
}
if (aplicar) console.log("calificar", JSON.stringify(await rpc("calificar", {})));
