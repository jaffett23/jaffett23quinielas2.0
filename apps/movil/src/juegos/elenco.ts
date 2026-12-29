/** Quiénes juegan en Último hilo: los equipos de tus ligas, los países y Pronos. */
import { HILO, quienesHilo, rivalesHilo, tintesHilo, type ModoHilo, type QuienHilo } from "@jaffett23/reglas";
import { useMemo } from "react";
import { useSesion } from "@/sesion/Sesion";
import { t } from "@/textos";
import { useEquipos } from "@/vivo/datos";
import { PAISES, type ClavePais } from "./paises";

export type Pelota = { id: string; sigla: string; nombre: string; c1: string; c2: string; patron: string; deporte: string };
export type GrupoPelotas = { clave: string; nombre: string; pelotas: Pelota[] };
/** Lo que se escoge antes de jugar. */
export type Ajustes = { modo: ModoHilo; cuantas: number; pronos: boolean; grupo: string; tuya: string };
/** `null` es Pronos: rueda con su propia pelota, menos en «Elige y mira», donde escoge un equipo. */
export type Elenco = { pelotas: (Pelota | null)[]; tintes: string[]; quien: QuienHilo[]; dePronos: number | null; modo: ModoHilo };

const PAIS = "paises";

/** Tus ligas primero (la de tu favorito, antes); los países, al final y siempre. */
export function useGrupos(): { grupos: GrupoPelotas[]; cargando: boolean } {
  const equipos = useEquipos();
  const pais = useSesion().perfil?.pais_codigo ?? "MX";
  const lista = equipos.data?.equipos;
  const grupos = useMemo(() => {
    const ligas = new Map<string, GrupoPelotas>();
    for (const q of lista ?? []) {
      const g = ligas.get(q.liga_clave) ?? { clave: q.liga_clave, nombre: q.liga, pelotas: [] };
      g.pelotas.push({ id: String(q.id), sigla: q.abreviatura, nombre: q.nombre, c1: q.color1 ?? "#B9B3C2", c2: q.color2 ?? "#FFFFFF", patron: q.patron ?? "liso", deporte: q.deporte });
      ligas.set(q.liga_clave, g);
    }
    const claves = (Object.keys(PAISES) as ClavePais[]).sort((a, b) => Number(b === pais) - Number(a === pais));
    const paises = claves.map((c): Pelota => {
      const [c1, c2, patron] = PAISES[c], [sigla, nombre] = t.hilo.paises[c];
      return { id: c, sigla, nombre, c1, c2, patron, deporte: "futbol" };
    });
    return [...[...ligas.values()].filter((g) => g.pelotas.length >= HILO.minBolas), { clave: PAIS, nombre: t.hilo.deTuPais, pelotas: paises }];
  }, [lista, pais]);
  return { grupos, cargando: equipos.isPending };
}

/** Lo último que escogiste, mientras la app siga abierta. */
let ultimos: Ajustes | null = null;
export const recordar = (a: Ajustes) => { ultimos = a; };

/** Ajustes que sí se pueden jugar con estos grupos: si algo ya no existe, toma lo primero. */
export function ajustesValidos(a: Partial<Ajustes> | null, grupos: GrupoPelotas[]): Ajustes {
  const b = a ?? ultimos, g = grupos.find((x) => x.clave === b?.grupo) ?? grupos[0]!;
  return {
    modo: b?.modo ?? "mira", cuantas: Math.min(b?.cuantas ?? 4, HILO.maxBolas, g.pelotas.length), pronos: b?.pronos ?? true,
    grupo: g.clave, tuya: (g.pelotas.find((p) => p.id === b?.tuya) ?? g.pelotas[0]!).id,
  };
}

export function armarElenco(a: Ajustes, grupos: GrupoPelotas[]): Elenco {
  const lista = grupos.find((g) => g.clave === a.grupo)!.pelotas;
  const tuya = lista.find((p) => p.id === a.tuya)!;
  const pelotas: (Pelota | null)[] = [tuya, ...rivalesHilo(lista, tuya, a.cuantas - 1)];
  const dePronos = a.pronos ? pelotas.length >> 1 : null;
  if (dePronos !== null && a.modo !== "mira") pelotas[dePronos] = null;
  return { pelotas, tintes: tintesHilo(pelotas), quien: quienesHilo(a.modo, pelotas.length, 0, dePronos), dePronos, modo: a.modo };
}
