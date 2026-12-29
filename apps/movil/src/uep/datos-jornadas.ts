/**
 * Las jornadas pasadas de Último en pie, para su menú (22 dic 2026): cómo te fue en cada una y, al
 * tocarla, sus partidos con tu elección. Todo es lectura; las marcas las decide `marcasUep` (reglas).
 */
import { marcasUep, marchaEleccion, type MarcaUep, type PasoUep } from "@jaffett23/reglas";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { supabase } from "@/datos";
import type { Grupo, UepGrupo } from "@/grupos/datos";
import type { Marca } from "@/liga/BarraJornadas";
import type { JornadaCorta } from "@/liga/datos";
import { t } from "@/textos";
import type { EquipoUep, FilaEnPie, PartidoUep, Uep } from "./datos";

const FIJO = { staleTime: 30 * 60_000 };
const marca = (m: MarcaUep): Marca => (m === "libra" ? { texto: "✓", dicho: t.uep.gano } : { texto: "−1", dicho: t.uep.menosUna, mal: true });
const pintar = (jornadas: Pick<JornadaCorta, "id" | "numero">[], marcas: Map<number, MarcaUep>) =>
  new Map(jornadas.flatMap((j): [number, Marca][] => { const m = marcas.get(j.numero); return m ? [[j.id, marca(m)]] : []; }));

type Menu = { jornadas: Pick<JornadaCorta, "id" | "numero" | "nombre">[]; marcas: Map<number, Marca> };

/** En tu país: desde tu primera elección de la edición hasta la que se juega. */
export function useMenuPais(d: Uep | null | undefined): Menu {
  const primera = d?.historial.length ? Math.min(...d.historial.map((h) => h.jornada)) : null;
  const hoy = d?.jornada ?? null;
  const { data } = useQuery({
    queryKey: ["uep-jornadas", d?.temporada_id, primera, hoy?.numero],
    enabled: !!hoy && primera != null && primera < hoy.numero,
    ...FIJO,
    queryFn: async () => {
      const { data, error } = await supabase.from("jornadas").select("id, numero, nombre").eq("temporada_id", d!.temporada_id).eq("tipo", "regular")
        .gte("numero", primera!).lt("numero", hoy!.numero).order("numero");
      if (error) throw error;
      return data ?? [];
    },
  });
  return useMemo(() => {
    const pasadas = data ?? [];
    const pasos: PasoUep[] = (d?.historial ?? []).map((h) => ({ numero: h.jornada, resultado: h.anulada ? "anulada" : h.resultado }));
    return { jornadas: hoy ? [...pasadas, hoy] : pasadas, marcas: pintar(pasadas, marcasUep(pasadas.map((j) => j.numero), pasos, 5 + (d?.yo.compradas ?? 0))) };
  }, [data, d, hoy]);
}

/**
 * En un grupo: desde que arrancó hasta la que se juega. Cada jornada pasada se pide una vez
 * (`grupo_uep`, la misma lectura de la pestaña «Jornada»). En Difícil no hay marcas: la base esconde
 * las elecciones pasadas (Memoria) y el menú no puede dar la pista.
 */
export function useMenuGrupo(g: Grupo | null | undefined): Menu & { mias: Map<number, FilaEnPie> } {
  const corte = g?.modalidad === "ultimo_en_pie" ? g.jornadas.findIndex((j) => j.id === g.en_curso) : -1;
  const jornadas = corte >= 0 ? g!.jornadas.slice(0, corte + 1) : [];
  const pasadas = jornadas.slice(0, -1);
  const memoria = g?.uep_dificultad === "dificil";
  const filas = useQueries({
    queries: pasadas.map((j) => ({
      queryKey: ["grupo", g?.id, "uep", j.id], enabled: !memoria && !!g?.soy_miembro, ...FIJO,
      queryFn: async (): Promise<UepGrupo | null> => {
        const { data, error } = await supabase.rpc("grupo_uep", { p_grupo: g!.id, p_jornada: j.id });
        if (error) throw error;
        return (data as UepGrupo | null) ?? null;
      },
    })),
  }).map((c) => c.data?.filas.find((f) => f.soy_yo) ?? null);
  const mias = new Map<number, FilaEnPie>();
  pasadas.forEach((j, i) => { const f = filas[i]; if (f) mias.set(j.id, f); });
  // Hasta tenerlas todas no se marca nada: un hueco por cargar parecería una vida perdida.
  if (!g || memoria || !pasadas.length || mias.size < pasadas.length) return { jornadas, marcas: new Map(), mias };
  const pasos = pasadas.flatMap((j): PasoUep[] => {
    const f = mias.get(j.id)!;
    if (!f.eligio) return [];
    const m = marchaEleccion({ estatus: f.estatus ?? "programado", mios: f.mios, suyos: f.suyos });
    return [{ numero: j.numero, resultado: m === "gano" || m === "fallo" || m === "anulada" ? m : null }];
  });
  // Quien entró a tiempo cuenta desde el arranque; quien llegó después, desde su primera elección.
  const desde = mias.get(pasadas[0]!.id)!.oficial ? pasadas[0]!.numero : null;
  return { jornadas, mias, marcas: pintar(pasadas, marcasUep(pasadas.map((j) => j.numero), pasos, g.uep_vidas ?? 5, desde)) };
}

type EquipoBase = { id: number; abreviatura: string; nombre_corto: string; color_primario: string | null; color_secundario: string | null; patron: string | null };
const EQUIPO = "id, abreviatura, nombre_corto, color_primario, color_secundario, patron";
const equipo = (x: EquipoBase): EquipoUep => ({ id: x.id, abrev: x.abreviatura, nombre: x.nombre_corto, c1: x.color_primario, c2: x.color_secundario, patron: x.patron, puesto: null, g: 0, e: 0, p: 0, forma: "" });

/** Los partidos de una jornada pasada (`uep_liga` solo trae los de la actual). */
export function usePartidosPasados(jornada: number | null) {
  return useQuery({
    queryKey: ["uep-partidos", jornada],
    enabled: jornada != null,
    staleTime: 60_000,
    queryFn: async (): Promise<PartidoUep[]> => {
      const { data, error } = await supabase.from("partidos")
        .select(`id, inicia_en, estatus, goles_local, goles_visitante, minuto, local:equipos!partidos_local_id_fkey(${EQUIPO}), visitante:equipos!partidos_visitante_id_fkey(${EQUIPO})`)
        .eq("jornada_id", jornada!).order("inicia_en").order("id");
      if (error) throw error;
      return ((data ?? []) as unknown as (Omit<PartidoUep, "partido_id" | "local" | "visitante"> & { id: number; local: EquipoBase; visitante: EquipoBase })[])
        .map(({ id, local, visitante, ...p }) => ({ ...p, partido_id: id, local: equipo(local), visitante: equipo(visitante) }));
    },
  });
}
