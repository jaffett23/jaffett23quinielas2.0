/** Lo que lee una liga por dentro: una llamada por pantalla (migración 011). */
import type { BajaNfl } from "@jaffett23/reglas";
import { useOfrecerPush } from "@/avisos/Avisos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { supabase } from "@/datos";
import { useSesion } from "@/sesion/Sesion";
import { t } from "@/textos";
import type { Marca } from "./BarraJornadas";

export type JornadaCorta = { id: number; numero: number; nombre: string; tipo: "regular" | "eliminatoria" | "pretemporada" };
export type LigaAbierta = {
  liga_id: number; clave: string; nombre: string; deporte: string; marcador_max: number;
  temporada: string | null; en_curso: number | null; jornadas: JornadaCorta[]; puntos: number; puesto: number | null;
};
export type Estatus = "programado" | "en_curso" | "final" | "pospuesto" | "cancelado";
export type Partido = {
  partido_id: number; inicia_en: string; estatus: Estatus;
  goles_local: number | null; goles_visitante: number | null; penales: "local" | "visitante" | null; minuto: string | null;
  local: string; local_nombre: string; local_color1: string | null; local_color2: string | null; local_patron: string | null;
  visitante: string; visitante_nombre: string; visitante_color1: string | null; visitante_color2: string | null; visitante_patron: string | null;
  mi_local: number | null; mi_visitante: number | null; puntos: number | null;
  /** 033: jugado lejos de su jornada, y si la hora la fijó la segunda fuente o el panel. */
  fuera: "adelantado" | "aplazado" | null; hora_fijada: boolean;
};
export type LadoFicha = { puesto: number | null; g: number; e: number; p: number; forma: string };
export type OtroPronostico = { usuario: string; es_ia: boolean; semilla: number | null; local: number; visitante: number; puntos: number | null };
export type Ficha = {
  cerrado: boolean; estadio: string | null; ciudad: string | null;
  equipos: { local?: LadoFicha; visitante?: LadoFicha };
  otros: OtroPronostico[] | { llenaron: number } | null;
  reparto: { local: number; empate: number; visitante: number } | null;
  desglose: { local: number; visitante: number; resultado: number } | null;
};
export type Evento = { m: number; x: number | null; tipo: "gol" | "penal" | "autogol" | "penal_fallado" | "amarilla" | "roja" | "cambio" | "var"; lado: "local" | "visitante"; jugador: string | null; otro: string | null; dt: boolean };
export type Estadistica = { c: string; l: number; v: number; u: "" | "%" };
export type Alineacion = { formacion: string | null; dt: string | null; once: { n: number | null; nombre: string; pos: string | null; fila: number | null }[]; banca: { n: number | null; nombre: string }[] };
export type Previo = { fecha: string; cruzado: boolean; gl: number; gv: number };
export type Anotacion = { cuarto: number; reloj: string | null; tipo: string; lado: "local" | "visitante"; jugador: string | null; texto: string | null; ml: number | null; mv: number | null };
export type Dato = { c: string; l: string; v: string };
/** Lo que guarda la ingesta de un partido (migración 012). Todo es opcional: llega cuando existe. */
export type Detalle = {
  eventos?: Evento[]; estadisticas?: Estadistica[]; alineaciones?: { local: Alineacion; visitante: Alineacion } | null; previos?: Previo[];
  anotaciones?: Anotacion[]; datos?: Dato[];
  figuras?: Figura[]; prediccion?: Prediccion | null; bajas?: { local: Baja[]; visitante: Baja[] }; bajas_nfl?: BajasNfl; lideres?: LiderJuego[];
};
export type Figura = { nombre: string; lado: "local" | "visitante"; calificacion: number; minutos: number; goles: number; asistencias: number; tiros: number; pases: number };
export type Prediccion = { local: number; empate: number; visitante: number; forma: [number, number]; ataque: [number, number]; defensa: [number, number]; total: [number, number] };
export type Baja = { jugador: string; duda: boolean; motivo: string | null };
/** Las de la NFL (047, 049), en su propia llave: por lado, `null` si el proveedor no las mandó. */
export type BajasNfl = { local: BajaNfl[] | null; visitante: BajaNfl[] | null };
export type LiderJuego = { grupo: "pase" | "carrera" | "recepcion"; jugador: string; lado: "local" | "visitante"; linea: string };

type EquipoFila = { equipo: string; abrev?: string; nombre?: string; c1?: string | null; c2?: string | null; patron?: string | null; forma?: string };
export type Zona = "champions" | "europa" | "conference" | "descenso" | "liguilla" | "directo" | "playoff";
export type Posicion = EquipoFila & {
  puesto: number; g: number; e: number; p: number; casa: string | null; visita: string | null;
  // futbol
  pts?: number; pj?: number; gf?: number; gc?: number; dif?: number; zona?: Zona | null;
  // NFL
  conferencia?: "AFC" | "NFC"; division?: string; pf?: number; pc?: number; racha?: string | null;
};
export type Lider = EquipoFila & { jugador: string; cifra: number; pj: number | null };
export type TipoLider = "goles" | "asistencias" | "amarillas" | "rojas";
export type LigaEquipos = { posiciones: Posicion[]; actualizado_en: string | null; lideres: Partial<Record<TipoLider, Lider[]>> };
export type FilaTabla = {
  puesto: number; usuario_id: string; usuario: string; es_ia: boolean; semilla: number | null;
  jornada: number; total: number; soy_yo: boolean; jugadores: number;
};
export type Ambito = "pais" | "amigos";
export type Orden = "temporada" | "jornada";

/** Un partido admite marcador mientras no empieza: lo confirma Postgres al guardar. */
export const abierto = (p: Pick<Partido, "estatus" | "inicia_en">, ahora: number) =>
  (p.estatus === "programado" || p.estatus === "pospuesto") && new Date(p.inicia_en).getTime() > ahora;

export function useLiga(clave: string | undefined) {
  return useQuery({
    enabled: !!clave,
    queryKey: ["liga", clave],
    queryFn: async (): Promise<LigaAbierta | null> => {
      const { data, error } = await supabase.rpc("liga_abierta", { p_liga: clave });
      if (error) throw error;
      return (data as LigaAbierta | null) ?? null;
    },
  });
}

/**
 * Tus puntos de cada jornada anterior a la que se juega, para el menú de jornadas. Salen de
 * `puntajes_jornada`, donde Postgres ya los sumó. Una jornada que no llenaste no lleva número.
 */
export function useMisPuntos(jornadas: JornadaCorta[] | undefined, activa: number | null | undefined) {
  const yo = useSesion().sesion?.user.id;
  const corte = jornadas?.findIndex((j) => j.id === activa) ?? -1;
  const pasadas = corte > 0 ? jornadas!.slice(0, corte).map((j) => j.id) : [];
  const { data, refetch } = useQuery({
    // Con la jornada en la llave, al pasar a la siguiente se vuelven a pedir.
    queryKey: ["mis-puntos", yo, activa, pasadas.length],
    enabled: !!yo && pasadas.length > 0,
    refetchInterval: 5 * 60_000,
    queryFn: async (): Promise<{ jornada_id: number; puntos: number }[]> => {
      const { data, error } = await supabase.from("puntajes_jornada").select("jornada_id, puntos").eq("usuario_id", yo!).in("jornada_id", pasadas);
      if (error) throw error;
      return data ?? [];
    },
  });
  const marcas = useMemo(() => new Map<number, Marca>((data ?? []).map((f) => [f.jornada_id, { texto: String(f.puntos), dicho: `${f.puntos} ${t.fantasy.pts}` }])), [data]);
  return { marcas, refetch };
}

export function useJornada(id: number | null) {
  return useQuery({
    queryKey: ["jornada", id],
    enabled: id != null,
    // Con un partido en juego se pregunta cada medio minuto; sin ninguno, cada minuto.
    refetchInterval: (q) => ((q.state.data as Partido[] | undefined)?.some((p) => p.estatus === "en_curso") ? 30_000 : 60_000),
    queryFn: async (): Promise<Partido[]> => {
      const { data, error } = await supabase.rpc("jornada_partidos", { p_jornada: id });
      if (error) throw error;
      return (data ?? []) as Partido[];
    },
  });
}

export function useFicha(partidoId: number | null) {
  return useQuery({
    queryKey: ["ficha", partidoId],
    enabled: partidoId != null,
    queryFn: async (): Promise<Ficha> => {
      const { data, error } = await supabase.rpc("ficha_partido", { p_partido: partidoId });
      if (error) throw error;
      return data as Ficha;
    },
  });
}

export function useDetalle(partidoId: number | null, vivo: boolean) {
  return useQuery({
    queryKey: ["detalle", partidoId],
    enabled: partidoId != null,
    refetchInterval: vivo ? 30_000 : false,
    queryFn: async (): Promise<Detalle> => {
      const { data, error } = await supabase.rpc("detalle_partido", { p_partido: partidoId });
      if (error) throw error;
      return (data ?? {}) as Detalle;
    },
  });
}

export function useLigaEquipos(clave: string, activa: boolean) {
  return useQuery({
    queryKey: ["liga", clave, "equipos"],
    enabled: activa,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<LigaEquipos | null> => {
      const { data, error } = await supabase.rpc("liga_equipos", { p_liga: clave });
      if (error) throw error;
      return (data as LigaEquipos | null) ?? null;
    },
  });
}

export function useTabla(clave: string, jornadaId: number | null, ambito: Ambito, orden: Orden, activa: boolean) {
  return useQuery({
    queryKey: ["tabla", clave, jornadaId, ambito, orden],
    enabled: activa && jornadaId != null,
    queryFn: async (): Promise<FilaTabla[]> => {
      const { data, error } = await supabase.rpc("tabla_liga", { p_liga: clave, p_jornada: jornadaId, p_ambito: ambito, p_orden: orden });
      if (error) throw error;
      return (data ?? []) as FilaTabla[];
    },
  });
}

/** Guardar un marcador. La pantalla lo enseña al instante y lo deshace si Postgres dice que no. */
export function useGuardar(jornadaId: number | null) {
  const consultas = useQueryClient();
  // Tras guardar un marcador es cuando se ofrecen las notificaciones (la base decide si toca).
  const ofrecer = useOfrecerPush();
  const llave = ["jornada", jornadaId];
  return useMutation({
    mutationFn: async (v: { partido: number; local: number; visitante: number }) => {
      const { error } = await supabase.rpc("guardar_prediccion", { p_partido: v.partido, p_local: v.local, p_visitante: v.visitante });
      if (error) throw error;
    },
    onMutate: async (v) => {
      await consultas.cancelQueries({ queryKey: llave });
      const antes = consultas.getQueryData<Partido[]>(llave);
      consultas.setQueryData<Partido[]>(llave, (lista) => lista?.map((p) => (p.partido_id === v.partido ? { ...p, mi_local: v.local, mi_visitante: v.visitante } : p)));
      return { antes };
    },
    onError: (_e, _v, contexto) => { if (contexto?.antes) consultas.setQueryData(llave, contexto.antes); },
    onSuccess: () => ofrecer(),
    onSettled: () => { void consultas.invalidateQueries({ queryKey: ["home"] }); },
  });
}
