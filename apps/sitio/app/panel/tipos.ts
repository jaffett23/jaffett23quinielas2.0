/** Lo que contestan las funciones `admin_*` (migración 024). */
export type Estado = { usuario: string | null; es_admin: boolean; aal: string; pendientes: number | null; incidencias?: number | null };
export type FilaBandeja = { id: number; tipo: "reclamo" | "reporte"; motivo: string; creado_en: string; atendido_en: string | null; de: string | null; contra: string | null; grupo: string | null; reclamos_30: number; reportantes_7d?: number; prioridad?: boolean };
export type Caso = {
  id: number; tipo: "reclamo" | "reporte"; motivo: string; detalle: string | null; creado_en: string; atendido_en: string | null; nota: string | null; atendido_por: string | null;
  retrato: { puesto?: number; inactivo?: boolean; miembros?: number; publico?: boolean; unido_en?: string; modalidad?: string; imagen?: string | null; portada?: string | null } | null;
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
  imagen: string | null; portada: string | null;
  imagenes: { id: string; estado: string; url: string | null; por: string | null; categorias: unknown; creado_en: string }[];
};
export type FilaCuenta = { id: string; usuario: string; correo: string | null; pais: string; alta: string; es_ia: boolean; suspendida_hasta: string | null; borrado: boolean };
/** Una sola por cuenta (098 y 099): cuentan en todo, solo se distinguen de quien llegó por las redes. */
export type Etiqueta = "tester" | "amigo" | "familia";
export type Cuenta = {
  id: string; usuario: string; correo: string | null; pais: string; alta: string; ultima_entrada: string | null; es_ia: boolean; es_admin: boolean; tester?: boolean; etiqueta?: Etiqueta | null; llegada?: string | null;
  suspendida_hasta: string | null; suspension_motivo: string | null; borrado_el: string | null; ligas: string[]; grupos: { id: string; nombre: string; administra: boolean }[];
  predicciones: number; reportes_hechos: number; reportes_recibidos: number; expulsiones_hechas: number; expulsiones_sufridas: number; bloqueada_por?: number; bloquea_a?: number;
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
  hora_fijada?: boolean; hora_fuente?: "espn" | "panel" | null; hora_proveedor?: string | null;
};

// ── Entrega 3: contenido y moneda (migración 027) ───────────────────────────
export type Senal = { usuario_id: string; usuario: string; ganado: number; mediana: number; veces: number; desde: string };
export type Chispas = {
  ahora: string;
  totales: { emitidas_7: number; gastadas_7: number; emitidas_30: number; gastadas_30: number; ajustes_30: number };
  circulacion: { chispas: number; cuentas: number };
  dias: { dia: string; emitidas: number; gastadas: number }[];
  por_motivo: { motivo: string; chispas: number; asientos: number }[];
  senales: Senal[];
  saldos: { id: string; usuario: string; chispas: number }[];
  recientes: { id: number; cuenta: string; usuario: string; monto: number; motivo: string; referencia: string; fecha: string }[];
};
export type Libro = {
  id: string; usuario: string; es_ia: boolean; chispas: number; coin: number; ganado_7: number; senal: Senal | null;
  movimientos: { id: number; monto: number; origen: string; motivo: string; fecha: string; detalle: string | null }[];
};
export type FilaArticulo = {
  id: number; clave: string; tipo: string; ranura: string | null; rareza: string; precio: number | null; obtencion: string; activo: boolean;
  tienen: number; regaladas: number; puestos: number; compras_30: number;
} & Partial<CamposPieza>;
export type Articulo = Omit<FilaArticulo, "regaladas" | "puestos" | "compras_30"> & { creada_en?: string | null; creada_por?: string | null;
  quienes: { usuario: string; desde: string; regalada_por: string | null; puesta: boolean; comprada: boolean }[];
  historial: { accion: string; fecha: string; por: string | null; motivo: string | null; usuario: string | null; precio_antes: number | null; precio: number | null }[];
};
export type Reto = {
  tipo: string; ambito: "jornada" | "semana"; monedas: number; activo: boolean; cobrados_7: number; cobrados_30: number; perdidos_30: number;
  chispas_7: number; chispas_30: number; abiertos_otro_monto: number;
  historial: { fecha: string; por: string | null; motivo: string | null; antes: number; monedas: number; activo: boolean }[];
};
export type Noticia = {
  id: number; liga: string; liga_nombre: string; titular: string; fuente: string; url: string; imagen_url: string | null; credito: string | null;
  publicada_en: string; oculta_en: string | null; oculta_por: string | null; bloqueada_por: string | null;
};
export type Fuente = { id: number; liga: string; liga_nombre: string; fuente: string; url: string; activa: boolean; ultima: string | null; en_7d: number };
export type Noticias = {
  ligas: { clave: string; nombre: string; en_24h: number; fuentes: number }[];
  noticias: Noticia[]; fuentes: Fuente[];
  bloqueos: { palabra: string; creada_en: string; por: string | null; notas: number }[];
};

// ── Imágenes de grupo (031) ─────────────────────────────────────────────────
export type ImagenFila = {
  id: string; grupo_id: string; grupo: string; publico: boolean; estado: "aprobada" | "rechazada"; url: string | null; por: string | null;
  categorias: { marcadas?: string[]; cifras?: Record<string, number>; motivo?: string } | null; creado_en: string; rechazos_7d: number; vetada_hasta: string | null;
};
export type ImagenReportada = { grupo_id: string; grupo: string; publico: boolean; url: string | null; portada: string | null; reportes: number; ultimo: string; administra: string | null };
/** Las cuentas que ya tienen Coin (admin_coin_cuentas, 095): por saldo, con quien debe y quien ya la gastó. */
export type CoinCuentas = {
  circulacion: number; con_saldo: number;
  filas: { id: string; usuario: string; saldo: number; deuda: number; compras: number; comprado: number; de_prueba: number; ultima: string | null }[];
};
/** Coin de una cuenta (admin_coin, 051). */
export type CoinCuenta = {
  id: string; usuario: string; saldo: number; deuda: number; reembolsos_90: number;
  compras: { id: number; tienda: "apple" | "google"; producto: string; coin: number; entorno: "produccion" | "pruebas"; estado: "acreditada" | "reembolsada"; comprada_en: string; reembolsada_en: string | null }[];
  movimientos: { id: number; monto: number; motivo: string; referencia: string; fecha: string; detalle: string | null }[];
};

// ── Tablero (076) ───────────────────────────────────────────────────────────
/** Lo que contesta `admin_tablero()`. Las series son de 30 días de Ciudad de México, la última es hoy. */
export type Tablero = {
  ahora: string; hoy: string;
  registradas: { total: number; antes: number; nuevas_7d: number; de_v1: number; testers?: number; amigos?: number; familia?: number; paises: { codigo: string; nombre: string; n: number }[]; serie: number[] };
  activas: { hoy: number; hoy_antes: number; semana: number; semana_antes: number; mes: number; dia_promedio: number; vuelven: number; serie: number[]; con_visitas_desde: string | null };
  predicciones: { semana: number; semana_antes: number; llenaron: number; llenaron_antes: number; serie: number[] };
  grupos: { total: number; nuevos_7d: number; miembros_promedio: number | null };
  juegos: { uep: number; uep_vivas: number; fantasy: number };
  avisos: { personas: number; ios: number; android: number };
};

// ── Quien llega (085) ───────────────────────────────────────────────────────
/** Lo que contesta `admin_embudo()`: una fila por semana de llegada, la más nueva primero, y los pasos de 28 días. */
export type SemanaEmbudo = {
  semana: string; completa: boolean; nuevas: number; testers?: number; amigos?: number; familia?: number; jugaron: number; pronto: number; volvieron: number;
  juega_y_vuelve: number; segunda: number; gente: number; otro: number;
};
export type Embudo = { semanas: SemanaEmbudo[]; pasos: Record<string, number>; pasos_desde: string | null; visitas_desde: string | null };

// ── Minijuegos (090) ────────────────────────────────────────────────────────
/** Lo que contesta `admin_minijuegos()`: los últimos 7 días de Ciudad de México y los 7 anteriores. La serie es de 30 días. */
export type Minijuegos = {
  hoy: string; desde: string | null; personas: number; personas_antes: number; personas_hoy: number;
  partidas: number; partidas_antes: number; segundos: number; segundos_antes: number; mediana: number; serie: number[];
  modos: { modo: string; personas: number; partidas: number; terminadas: number; segundos: number }[];
};
/** Lo que contesta `admin_minijuegos_gente()` (096): las personas detrás de «Jugaron», quien más jugó primero. */
export type GenteMinijuegos = {
  hoy: string; total: number;
  filas: { id: string; usuario: string; pais: string; partidas: number; segundos: number; ultimo: string; modos: { modo: string; partidas: number }[]; semilla: number | null; puestos: string[] }[];
};

// ── Seis mejoras del panel (078) ────────────────────────────────────────────
export type Presupuesto = { gastado: number; tope: number; puede: boolean; pct: number };
/** Lo que contesta `admin_campana()`: lo más viejo primero, seis de cada cosa como mucho. */
export type Campana = {
  casos_total: number;
  casos: { id: number; tipo: "reclamo" | "reporte"; motivo: string; creado_en: string; vence_en: string; de: string | null; contra: string | null; grupo: string | null }[];
  incidencias_total: number;
  incidencias: { clave: string; tipo: string; titulo: string; detalle: string | null; desde: string }[];
  pronos: Presupuesto | null;
};
export type FilaLista = {
  id: string; usuario: string; pais: string; alta: string; ultima: string | null; predicciones_30: number; grupos: number;
  avisos: boolean; es_ia: boolean; interna: boolean; tester?: boolean; etiqueta?: Etiqueta | null; llegada?: string | null; suspendida: boolean; borrado: boolean; semilla: number | null; puestos: string[];
};
/** Lo que contesta `admin_lista_cuentas()`: 48 por página, con los conteos de cada filtro. */
export type ListaCuentas = {
  filtro: string; orden: string; pagina: number; por_pagina: number; buscar: string | null; total: number;
  conteos: Record<string, number>; filas: FilaLista[];
  /** Por `llegada`: cuántas cuentas son y cuántas volvieron esta semana (099). */
  llegadas?: Record<string, { n: number; semana: number }>;
};
export type ConsumoPronos = Presupuesto & {
  mes: { llamadas: number; entrada: number; salida: number; cache_lectura: number; cache_escritura: number };
  por_uso: Record<string, { llamadas: number; costo: number }>;
  serie: { dia: string; costo: number }[];
  ultimas: { fecha: string; uso: string; modelo: string; entrada: number; salida: number; cache: number; costo: number; detalle: string | null }[];
  precios: Record<string, { entrada: number; salida: number; cache_lectura: number; cache_escritura: number }> | null;
  desde: string | null;
};
/** Una pieza del panel en la base (`piezas_extra()`, 078). */
export type PiezaBase = {
  clave: string; ranura: "cabeza" | "cara" | "cuello" | "mano" | "marco" | "efecto" | "fondo"; base: string | null; colores: Record<string, string> | null;
  dibujo: { svg: string; capa: "del" | "det" | "fon"; ancla: "cabeza" | "mano_der" | "mano_izq" | "fijo" } | null; nombre: { es: string; en: string };
};
/** Los campos que la 078 agregó a cada pieza del catálogo. */
export type CamposPieza = {
  nombre_es: string | null; nombre_en: string | null; base: string | null; colores: Record<string, string> | null;
  dibujo: PiezaBase["dibujo"]; orden: number | null; nueva: boolean;
};

/** La prueba cerrada de Android (080): quién dejó su Gmail y falta agregar a la lista de Play. */
export type PruebaAndroid = {
  estado: "prueba" | "tienda" | "apagado";
  agregadas: number;
  pendientes: { usuario_id: string; usuario: string; correo: string; pedido_en: string }[];
  /** 092: quien ya está en la lista de Play y cuándo le salieron las instrucciones. */
  agregadas_lista?: { usuario_id: string; usuario: string; correo: string; agregado_en: string; instrucciones_en: string | null }[];
};
