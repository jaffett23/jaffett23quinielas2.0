/**
 * El tablero (artefacto 67 · A «Diez tarjetas», elegido el 15 de diciembre de 2026): diez
 * cifras con su cambio contra los 7 días anteriores y su tendencia. Una sola lectura,
 * `admin_tablero()` (076), que vuelve a pasar por `admin_ok()`. Las cuentas, en
 * lib/panel-tablero.ts; los textos, en lib/panel-textos.ts.
 *
 * Desde la 078 (artefacto 69 · 3 A, 18 dic 2026) cada tarjeta abre un cajón con las
 * personas detrás de la cifra (`?cajon=clave`), sin quitar las gráficas.
 */
import { CAJON } from "../../../../lib/panel-textos";
import { extrasDe } from "../../../../lib/panel-piezas";
import { llamar } from "../../../../lib/supabase-servidor";
import type { Embudo as DatosEmbudo, GenteMinijuegos, ListaCuentas, Minijuegos as DatosMinijuegos, PiezaBase, Tablero } from "../../tipos";
import { Cajon } from "./Cajon";
import { CajonMinijuegos } from "./CajonMinijuegos";
import { Embudo } from "./Embudo";
import { Minijuegos } from "./Minijuegos";
import { Vista } from "./Vista";

type Busqueda = { cajon?: string; otro?: string };

export default async function TableroPanel({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const def = q.cajon ? CAJON[q.cajon] : undefined;
  const elegido = def ? (q.otro === "1" && def.otro ? def.otro : def) : undefined;
  const juega = q.cajon === "minijuegos";
  const [t, lista, piezas, embudo, minijuegos, gente] = await Promise.all([
    llamar<Tablero>("admin_tablero"),
    elegido ? llamar<ListaCuentas>("admin_lista_cuentas", { p_filtro: elegido.filtro, p_orden: "ultima", p_pagina: 1, p_buscar: null }) : Promise.resolve(null),
    elegido || juega ? llamar<PiezaBase[]>("piezas_extra").catch(() => []) : Promise.resolve([]),
    // Sin la 085 aplicada, el tablero sigue saliendo sin esta sección.
    llamar<DatosEmbudo>("admin_embudo").catch(() => null),
    // Igual, sin la 090.
    llamar<DatosMinijuegos>("admin_minijuegos").catch(() => null),
    // Quiénes jugaron, solo con su cajón abierto. Sin la 096, el cajón lo dice.
    juega ? llamar<GenteMinijuegos>("admin_minijuegos_gente").catch(() => null) : Promise.resolve(null),
  ]);
  return (
    <>
      <Vista t={t} abierta={def ? q.cajon : undefined} />
      {minijuegos ? <Minijuegos d={minijuegos} abierta={juega} /> : null}
      {embudo ? <Embudo d={embudo} /> : null}
      {juega ? <CajonMinijuegos g={gente} extras={extrasDe(piezas)} /> : null}
      {def && elegido && lista ? <Cajon clave={q.cajon!} def={def} otro={q.otro === "1"} titulo={elegido.titulo} lista={lista} extras={extrasDe(piezas)} /> : null}
    </>
  );
}
