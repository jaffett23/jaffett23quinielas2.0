/**
 * Lo que lee y escribe Fantasy (migraciones 055 y 066: la Champions con eliminatorias). Postgres decide todo: precios, presupuesto,
 * cierres por jugador, cambios y su cobro en Coin. La app enseña y pregunta.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PartidoJugado, Posicion } from "@jaffett23/reglas";
import { supabase } from "@/datos";

/** En una eliminatoria (066): su equipo ya quedó fuera, o descansa en el Playoff. */
export type Sello = "fuera" | "descansa";
export type EquipoFantasy = { id: number; abrev: string; c1: string | null; c2: string | null; patron: string | null };
export type JugadorMercado = {
  id: number; nombre: string; posicion: Posicion; dorsal: number | null; precio: number;
  equipo: EquipoFantasy; puntos: number; cerrado: boolean; estado?: Sello | null;
};
export type RetosFantasy = { seis_titulares: number; mas_de_25: number; muro_o_goleada: number; juego_limpio: number; total: number; umbral?: number };
export type MiFantasy = {
  activo: boolean;
  jornada: { id: number; numero: number; nombre: string; abierta: boolean; tipo?: string } | null;
  presupuesto: number; presupuesto_tope: number; cambio_coin: number;
  /** 066: tope por equipo de la ronda, umbral de «Más de N» y hasta cuándo son libres los cambios. */
  tope?: number; umbral?: number; libres_hasta?: string | null;
  cambios: { primera: boolean; hechos: number; pagados: number; gratis: number; coin: number; antes: number[] | null };
  plantilla: { titulares: number[]; banca: number[]; capitan: number; vice: number; cerrados: number[]; estados?: Record<string, Sello> } | null;
  vivo: { puntos: number; once: number[]; entraron: { sale: number; entra: number }[]; capitan_dobla: number | null; retos: RetosFantasy; cerrada: boolean } | null;
  total: number;
};
export type FilaTablaFantasy = { usuario_id: string; usuario: string; puntos: number; lugar: number; blobatar?: { semilla: number | null; equipados: { puestos?: string[] } | null } };
export type TablaFantasy = { total: number; podio: FilaTablaFantasy[]; yo: { puntos: number; lugar: number } | null; cerca: FilaTablaFantasy[] };
/** Una ficha de la Mini cancha (082): su posición, sus puntos y su estado. Nunca quién es. */
export type FichaAjena = { pos: Posicion; puntos: number | null; estado: "jugo" | "juega" | "falta" | "sin"; capitan?: boolean };
export type JornadaAjena = {
  jornada: { id: number; numero: number; nombre: string; tipo: string }; puntos: number; cerrada: boolean;
  once: FichaAjena[]; banca: FichaAjena[];
};
export type PartidoJornada = {
  id: number; inicia_en: string; estatus: string; minuto: string | null; local_id: number; visitante_id: number;
  goles_local: number | null; goles_visitante: number | null;
};
/** Las cifras de un jugador en su partido: su recibo en la ficha (artefacto 56) y los retos en vivo (59). */
export type CifraVivo = {
  jugador_id: number; partido_id: number; titular: boolean; puntos: number; minutos: number;
  goles: number; asistencias: number; atajadas: number; penales_atajados: number; penales_fallados: number;
  amarillas: number; rojas: number; autogoles: number; recibidos_en_cancha: number;
};
export type Ambito = "pais" | "amigos";

const llamar = async <R,>(fn: string, args?: Record<string, unknown>): Promise<R> => {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as R;
};

/** La edición vigente de la liga (Liga MX: un torneo por temporada). */
export function useTemporada(liga: string) {
  return useQuery({
    queryKey: ["fantasy", liga, "temporada"], staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("temporadas").select("id, nombre, ligas!inner(clave, nombre)").eq("ligas.clave", liga).eq("vigente", true).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const l = data.ligas as unknown as { nombre: string };
      return { id: data.id as number, nombre: data.nombre as string, liga: l.nombre };
    },
  });
}

/** Las ligas con Fantasy: temporada vigente con precios cargados (9 dic 2026: LaLiga de prueba). */
export type LigaFantasy = { clave: string; liga: string; liga_id: number; orden: number; temporada: number; nombre: string };
export function useLigasFantasy(activo: boolean) {
  return useQuery({
    queryKey: ["fantasy", "ligas"], staleTime: 30 * 60_000, enabled: activo,
    queryFn: async (): Promise<LigaFantasy[]> => {
      const { data, error } = await supabase.from("temporadas")
        .select("id, nombre, ligas!inner(id, clave, nombre, orden), fantasy_precios(temporada_id)")
        .eq("vigente", true).limit(1, { foreignTable: "fantasy_precios" });
      if (error) throw error;
      type Fila = { id: number; nombre: string; ligas: { id: number; clave: string; nombre: string; orden: number }; fantasy_precios: unknown[] };
      return ((data ?? []) as unknown as Fila[]).filter((f) => f.fantasy_precios.length > 0)
        .sort((a, b) => a.ligas.orden - b.ligas.orden)
        .map((f) => ({ clave: f.ligas.clave, liga: f.ligas.nombre, liga_id: f.ligas.id, orden: f.ligas.orden, temporada: f.id, nombre: f.nombre }));
    },
  });
}

/**
 * Qué liga de Fantasy está jugando y cuándo empieza su próximo partido (pedido el 21 dic 2026): el
 * orden de Inicio y su contador, como en las quinielas. Una sola lectura para todas.
 */
export type CalendarioFantasy = Record<number, { vivo: boolean; proximo: string | null }>;
export function useCalendarioFantasy(ligas: number[]) {
  const clave = ligas.slice().sort((a, b) => a - b).join(",");
  return useQuery({
    queryKey: ["fantasy", "calendario", clave], enabled: ligas.length > 0, refetchInterval: 60_000,
    queryFn: async (): Promise<CalendarioFantasy> => {
      const { data, error } = await supabase.from("partidos").select("liga_id, inicia_en, estatus")
        .in("liga_id", ligas).in("estatus", ["en_curso", "programado"])
        .gte("inicia_en", new Date(Date.now() - 6 * 3_600_000).toISOString())
        .order("inicia_en").limit(400);
      if (error) throw error;
      const r: CalendarioFantasy = Object.fromEntries(ligas.map((l) => [l, { vivo: false, proximo: null }]));
      const ahora = Date.now();
      for (const p of (data ?? []) as { liga_id: number; inicia_en: string; estatus: string }[]) {
        const c = r[p.liga_id]; if (!c) continue;
        if (p.estatus === "en_curso") c.vivo = true;
        else if (!c.proximo && Date.parse(p.inicia_en) > ahora) c.proximo = p.inicia_en;
      }
      return r;
    },
  });
}

export function useMiFantasy(temporada: number | undefined) {
  return useQuery({
    queryKey: ["fantasy", temporada, "mia"], enabled: !!temporada,
    // Con la jornada en juego, cada 30 s (la ingesta recalcula cada 5 min; los cierres son al minuto).
    refetchInterval: (q) => { const d = q.state.data as MiFantasy | undefined; return d?.vivo && !d.vivo.cerrada ? 30_000 : 60_000; },
    queryFn: () => llamar<MiFantasy>("fantasy_mia", { p_temporada: temporada }),
  });
}

/**
 * El mercado cambia poco (precios fijos toda la edición): solo los cierres, y esos son DE UNA JORNADA. Por eso la
 * jornada va en la llave (30 dic 2026): sin ella, con la pantalla abierta al pasar de la 18 a la 19, los candados
 * de la 18 se quedaban puestos en la 19. Mientras llega el nuevo se ven los precios de antes, sin sus cierres.
 * `jornada` es undefined hasta que contesta fantasy_mia, y null si no hay jornada.
 */
export function useMercado(temporada: number | undefined, jornada: number | null | undefined) {
  return useQuery({
    queryKey: ["fantasy", temporada, "mercado", jornada], enabled: !!temporada && jornada !== undefined, staleTime: 60_000,
    placeholderData: (previo: JugadorMercado[] | undefined) => previo?.map((j) => ({ ...j, cerrado: false, estado: null })),
    queryFn: () => llamar<JugadorMercado[]>("fantasy_mercado", { p_temporada: temporada }),
  });
}

export function useTablaFantasy(temporada: number | undefined, ambito: Ambito, jornada: number | null, activa: boolean) {
  return useQuery({
    queryKey: ["fantasy", temporada, "tabla", ambito, jornada], enabled: !!temporada && activa, refetchInterval: 60_000,
    queryFn: () => llamar<TablaFantasy>("fantasy_tabla", { p_temporada: temporada, p_ambito: ambito, p_jornada: jornada }),
  });
}

/** La jornada en curso de otra persona, para la Mini cancha de la tabla (artefacto 81 · A, 082). */
export function useJornadaAjena(temporada: number | undefined, usuario: string | null) {
  return useQuery({
    queryKey: ["fantasy", temporada, "ajena", usuario], enabled: !!temporada && !!usuario,
    refetchInterval: (q) => ((q.state.data as JornadaAjena | null | undefined)?.once.some((f) => f.estado === "juega") ? 30_000 : false),
    queryFn: () => llamar<JornadaAjena | null>("fantasy_jornada_de", { p_usuario: usuario, p_temporada: temporada, p_jornada: null }),
  });
}

/** Una jornada tuya ya cerrada (086 · artefacto 88 · A): el once que contó, la banca y cada jugador con sus puntos sin doblar. */
export type JornadaPasada = {
  id: number; numero: number; nombre: string; tipo: string; puntos: number; sube: number;
  retos: RetosFantasy; entraron: { sale: number; entra: number }[];
  once: number[]; banca: number[]; capitan: number; vice: number; capitan_dobla: number | null;
  fichas: Record<string, { puntos: number; minutos: number }>;
};
export type JugadorPasado = { id: number; nombre: string; posicion: Posicion; equipo: EquipoFantasy };
export type MisJornadas = { jornadas: JornadaPasada[]; jugadores: JugadorPasado[] };

/** Tu historial en la edición: solo lo tuyo, solo lo cerrado, sin las jornadas ajustadas (086). */
export function useMisJornadas(temporada: number | undefined, activa: boolean) {
  return useQuery({
    queryKey: ["fantasy", temporada, "mis-jornadas"], enabled: !!temporada && activa, staleTime: 5 * 60_000,
    // Con la pantalla abierta, la jornada que se acaba de cerrar entra sola a la fila.
    refetchInterval: 5 * 60_000,
    queryFn: () => llamar<MisJornadas>("fantasy_mis_jornadas", { p_temporada: temporada }),
  });
}

/** Lo que jugó un jugador en la edición, partido por partido (artefacto 90 · A): la forma y la temporada. Lectura pública (055). */
export function useJugadorEdicion(temporada: number | undefined, jugador: number | null) {
  return useQuery({
    queryKey: ["fantasy", temporada, "jugador", jugador], enabled: !!temporada && jugador != null, staleTime: 10 * 60_000,
    queryFn: async (): Promise<PartidoJugado[]> => {
      const { data, error } = await supabase.from("fantasy_cifras")
        .select("puntos, minutos, titular, goles, asistencias, atajadas, recibidos_en_cancha, partidos!inner(inicia_en, estatus, jornadas!inner(numero, temporada_id))")
        .eq("jugador_id", jugador!).eq("partidos.jornadas.temporada_id", temporada!);
      if (error) throw error;
      type Fila = { puntos: number; minutos: number; titular: boolean; goles: number; asistencias: number; atajadas: number; recibidos_en_cancha: number;
        partidos: { inicia_en: string; estatus: string; jornadas: { numero: number } } };
      return ((data ?? []) as unknown as Fila[]).filter((f) => f.partidos.estatus === "final").map((f) => ({
        jornada: f.partidos.jornadas.numero, inicia_en: f.partidos.inicia_en, puntos: f.puntos, minutos: f.minutos, titular: f.titular,
        goles: f.goles, asistencias: f.asistencias, atajadas: f.atajadas, recibidos: f.recibidos_en_cancha,
      }));
    },
  });
}

/** Los partidos de la jornada y las cifras de tus catorce en ellos (lectura pública, 055). */
export function useJornadaVivo(jornada: number | undefined, mios: number[]) {
  const clave = mios.slice().sort((a, b) => a - b).join(",");
  return useQuery({
    queryKey: ["fantasy", "jornada", jornada, clave], enabled: !!jornada,
    refetchInterval: (q) => ((q.state.data as { partidos: PartidoJornada[] } | undefined)?.partidos.some((p) => p.estatus === "en_curso") ? 30_000 : 120_000),
    queryFn: async () => {
      const { data: partidos, error } = await supabase.from("partidos").select("id, inicia_en, estatus, minuto, local_id, visitante_id, goles_local, goles_visitante").eq("jornada_id", jornada!);
      if (error) throw error;
      const ids = (partidos ?? []).filter((p) => p.estatus === "en_curso" || p.estatus === "final").map((p) => p.id as number);
      let cifras: CifraVivo[] = [];
      if (ids.length && mios.length) {
        const r = await supabase.from("fantasy_cifras").select(
          "jugador_id, partido_id, titular, puntos, minutos, goles, asistencias, atajadas, penales_atajados, penales_fallados, amarillas, rojas, autogoles, recibidos_en_cancha",
        ).in("partido_id", ids).in("jugador_id", mios);
        if (r.error) throw r.error;
        cifras = (r.data ?? []) as CifraVivo[];
      }
      return { partidos: (partidos ?? []) as PartidoJornada[], cifras };
    },
  });
}

export type Guardado = { titulares: number[]; banca: number[]; capitan: number; vice: number; precioCambio: number | null };

export function useGuardarPlantilla(temporada: number | undefined) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: (g: Guardado) => llamar<MiFantasy>("fantasy_guardar", {
      p_temporada: temporada, p_titulares: g.titulares, p_banca: g.banca, p_capitan: g.capitan, p_vice: g.vice, p_precio_cambio: g.precioCambio,
    }),
    onSuccess: (mia) => { consultas.setQueryData(["fantasy", temporada, "mia"], mia); },
    onSettled: () => {
      for (const k of [["fantasy", temporada], ["coin"]]) void consultas.invalidateQueries({ queryKey: k });
    },
  });
}

/** El código que levantó Postgres (presupuesto, jugador_cerrado…), para traducirlo. */
export const codigoFantasy = (err: unknown) => String((err as { message?: string })?.message ?? "");
