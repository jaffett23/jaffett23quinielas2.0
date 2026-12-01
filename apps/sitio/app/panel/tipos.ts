/** Lo que contestan las funciones `admin_*` (migración 024). */
export type Estado = { usuario: string | null; es_admin: boolean; aal: string; pendientes: number | null; incidencias?: number | null };
export type FilaBandeja = { id: number; tipo: "reclamo" | "reporte"; motivo: string; creado_en: string; atendido_en: string | null; de: string | null; contra: string | null; grupo: string | null; reclamos_30: number };
export type Caso = {
  id: number; tipo: "reclamo" | "reporte"; motivo: string; detalle: string | null; creado_en: string; atendido_en: string | null; nota: string | null; atendido_por: string | null;
  retrato: { puesto?: number; inactivo?: boolean; miembros?: number; publico?: boolean; unido_en?: string; modalidad?: string } | null;
  de: { id: string; usuario: string; alta: string } | null;
  contra: { id: string; usuario: string; alta: string; reclamos_30: number; expulsiones_30: number; ultimas: { usuario: string; motivo: string; fecha: string; reclamo: boolean }[] } | null;
  grupo: { id: string; nombre: string; publico: boolean; archivado: boolean; administra: string | null; miembros: number } | null;
  expulsion: { id: number; motivo: string; fecha: string; vetado: boolean } | null;
  choca: boolean;
};
export type FilaGrupo = { id: string; nombre: string; liga: string; modalidad: string; publico: boolean; archivado: boolean; creado_en: string; administra: string | null; miembros: number; expulsiones: number };
export type Grupo = {
  id: string; nombre: string; liga: string; modalidad: string; publico: boolean; codigo: string; archivado_en: string | null; creado_en: string; administra: string | null;
  miembros: { usuario: string; unido_en: string; administra: boolean }[];
  movimientos: { id: number; usuario: string; por: string | null; motivo: string; fecha: string; vetado: boolean; reclamo: boolean }[];
};
export type FilaCuenta = { id: string; usuario: string; correo: string | null; pais: string; alta: string; es_ia: boolean; suspendida_hasta: string | null; borrado: boolean };
export type Cuenta = {
  id: string; usuario: string; correo: string | null; pais: string; alta: string; ultima_entrada: string | null; es_ia: boolean; es_admin: boolean;
  suspendida_hasta: string | null; suspension_motivo: string | null; borrado_el: string | null; ligas: string[]; grupos: { id: string; nombre: string; administra: boolean }[];
  predicciones: number; reportes_hechos: number; reportes_recibidos: number; expulsiones_hechas: number; expulsiones_sufridas: number;
};
export type FilaAuditoria = { id: number; accion: string; por: string | null; fecha: string; motivo: string | null; grupo: string | null; usuario: string | null };
/** A partir de cuántos reclamos en 30 días un administrador de grupo queda «a revisar». */
export const UMBRAL_REVISAR = 2;

// ── Entrega 2: operación (migración 026) ────────────────────────────────────
import type { RespuestaConsumo } from "@jaffett23/reglas";
export type Incidencia = { clave: string; tipo: string; titulo: string; detalle: string | null; liga: string | null; partido_id: number | null; desde: string; correo: boolean };
export type LigaSalud = {
  clave: string; nombre: string; ultima: { en: string; modo: string; ms: number; partidos: number | null; cambios: number | null; error: string | null } | null;
  ultima_buena: string | null; fallas_24h: number; corridas_24h: number; en_juego: number; proximo: string | null; fijados: number;
};
export type Salud = {
  ahora: string; consumo: RespuestaConsumo; incidencias: Incidencia[]; ligas: LigaSalud[];
  pronos: { llenados_24h: number; con_voz_24h: number; por_llenar_48h: number; sin_linea_48h: number; ultimo: string | null };
  noticias: { ultima: string | null; en_24h: number };
  otros: { retos_pagados_24h: number; logros_24h: number; cuentas_por_borrar: number };
};
export type FilaPartido = { id: number; inicia_en: string; estatus: string; minuto: string | null; local: string; visitante: string; goles_local: number | null; goles_visitante: number | null; marcador_fijado: boolean; jornada_fijada: boolean; calificado_en: string | null };
export type Partidos = { liga: string; jornada: number; jornadas: { id: number; nombre: string; numero: number; partidos: number }[]; partidos: FilaPartido[] };
export type Partido = FilaPartido & {
  liga: string; liga_nombre: string; deporte: string; marcador_max: number; jornada: { id: number; nombre: string; tipo: string }; penales: "local" | "visitante" | null;
  actualizado_en: string; externo: string | null; predicciones: number; elecciones_uep: number; jornadas: { id: number; nombre: string }[];
  historial: { accion: string; fecha: string; motivo: string | null; por: string | null }[];
};
