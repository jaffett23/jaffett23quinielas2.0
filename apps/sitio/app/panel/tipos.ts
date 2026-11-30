/** Lo que contestan las funciones `admin_*` (migración 024). */
export type Estado = { usuario: string | null; es_admin: boolean; aal: string; pendientes: number | null };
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
