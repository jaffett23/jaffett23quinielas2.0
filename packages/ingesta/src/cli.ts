/**
 * npm run ingesta -- [ligas…] [--salida dir] [--aplicar] [--vivo]
 *
 * Sin ligas, todas. --salida escribe una carga JSON por liga para revisarla.
 * --aplicar la manda a la base y califica (SUPABASE_URL y SUPABASE_SECRET_KEY).
 * --vivo hace lo mismo que la tarea programada: solo lo que está en juego.
 * --fantasy-historia <temporada> · --fantasy-precios <origen> <destino> [--aplicar]: fantasy-carga.ts.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { baseDelEntorno } from "./base.ts";
import { cargaDe } from "./cargar.ts";
import { correr } from "./corrida.ts";
import { LIGAS } from "./ligas.ts";
import { historiaFantasy, preciosFantasy } from "./fantasy-carga.ts";

const args = process.argv.slice(2);
const opcion = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const salida = opcion("--salida");
const pedidas = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--salida");

if (opcion("--fantasy-historia")) {
  console.log(await historiaFantasy(baseDelEntorno(), Number(opcion("--fantasy-historia"))));
} else if (opcion("--fantasy-precios")) {
  const i = args.indexOf("--fantasy-precios");
  console.log(await preciosFantasy(baseDelEntorno(), Number(args[i + 1]), Number(args[i + 2]), args.includes("--aplicar")));
} else if (args.includes("--aplicar") || args.includes("--vivo")) {
  const r = await correr(baseDelEntorno(), args.includes("--vivo") ? "vivo" : pedidas.length ? "manual" : "completo", pedidas);
  for (const l of r.ligas) console.log(`${l.liga.padEnd(10)} ${l.error ? `ERROR ${l.error}` : `${l.partidos} partidos · ${l.cambios} cambios`} · ${l.ms} ms`);
  if (!r.ligas.length) console.log("Nada en juego ahora mismo.");
  console.log(`calificados ${r.calificados} · detalle: ${r.detalles.guardados} partidos en ${r.detalles.pedidos} peticiones · ${r.ms} ms`);
  if (r.ligaDatos.pedidos) console.log(`posiciones y líderes: ${r.ligaDatos.guardados} guardados en ${r.ligaDatos.pedidos} peticiones`);
  for (const err of r.ligaDatos.errores) console.log(`  ERROR liga ${err}`);
  if (r.simulacion.corrida) console.log(`simulador NFL: ${r.simulacion.pendientes} pendientes, ${r.simulacion.ms} ms`);
  if (r.simulacion.error) console.log(`  ERROR simulador NFL: ${r.simulacion.error}`);
  for (const [liga, x] of Object.entries(r.simulacionFutbol)) {
    if (x.corrida) console.log(`simulador ${liga}: ${x.pendientes} pendientes, ${x.ms} ms`);
    if (x.error) console.log(`  ERROR simulador ${liga}: ${x.error}`);
  }
  for (const c of r.consumo) console.log(`${c.api.padEnd(10)} ${c.usadas} de ${c.limite} hoy (${Math.round((c.usadas / c.limite) * 100)}%) · plan ${c.plan}`);
  for (const err of r.detalles.errores) console.log(`  ERROR detalle ${err}`);
  if (r.ligas.some((l) => l.error) || r.detalles.errores.length) process.exitCode = 1;
} else {
  const ligas = pedidas.length ? LIGAS.filter((l) => pedidas.includes(l.clave)) : LIGAS;
  if (salida) await mkdir(salida, { recursive: true });
  for (const liga of ligas) {
    const c = await cargaDe(liga);
    console.log(`${liga.clave.padEnd(10)} ${String(c.partidos.length).padStart(4)} partidos · ${String(c.jornadas.length).padStart(3)} jornadas · ${String(c.equipos.length).padStart(3)} equipos · vigente ${c.temporadas.find((t) => t.vigente)?.nombre ?? "—"}`);
    if (salida) await writeFile(join(salida, `${liga.clave}.json`), JSON.stringify(c));
  }
}
