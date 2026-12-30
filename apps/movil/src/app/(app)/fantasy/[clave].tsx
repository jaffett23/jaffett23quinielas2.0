/**
 * JAFFETT23 · Fantasy por dentro (artefacto 50, elegido el 8 dic 2026)
 * ---------------------------------------------------------------------------
 * Plantilla: la cancha (Armar A). Antes de la jornada enseña precios y el presupuesto; con la
 * jornada en juego se vuelve la cancha viva (En vivo A): puntos en píldora lima, candado en el
 * que ya cerró y oscuro el que ya terminó. Los que no han jugado se siguen moviendo: cada
 * jugador cierra con su partido. Al tocar a uno que ya juega (o ya terminó) se abre su ficha
 * de puntos sobre la cancha, con el recibo de lo que sumó (artefacto 56, elegido el 11 dic 2026).
 * En la tarjeta del presupuesto, los cuatro retos que lo suben, con su avance en vivo (artefacto 59 · B,
 * elegido el 12 dic 2026); la tarjeta se queda también con la jornada en juego.
 * La Champions con eliminatorias (artefacto 64 · A, elegido el 14 dic 2026): sello «Fuera» o «Descansa»
 * en la playera, la píldora «Libres» antes de cada ronda, el tope de la ronda en el mercado y «Más de 40»
 * en ida y vuelta. Una ronda puede traer dos partidos por equipo: el jugador suma los dos.
 * Tus jornadas pasadas (artefacto 88 · A «La cancha recuerda», elegido el 22 dic 2026): una fila de jornadas sobre
 * la cancha; al elegir una cerrada, la cancha enseña el once que contó con los puntos de cada uno (la C en quien dobló,
 * apagada si nadie dobló; la banca apagada; la flecha en quien entró), sus retos y lo que subió el presupuesto.
 * Tocar a un jugador abre su recibo de esa jornada. Solo lo tuyo y sin las jornadas ajustadas (086).
 * Antes de su partido (artefacto 90 · A «El panel crece», elegido el 22 dic 2026): al tocar a un jugador que aún no
 * juega, el panel de abajo suma su próximo partido (con los dos lugares en la tabla y qué tan difícil es) y cómo viene.
 * Tabla: tu lugar con los tres primeros (Tabla C), de la edición o de la jornada.
 * Todo lo valida Postgres (fantasy_guardar); aquí solo se adelanta para no hacer esperar.
 */
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { FANTASY, avanceRetos, porteriaEnLaRonda, reciboJugador, validarPlantilla, type FilaRecibo, type JugadoVivo, type JugadorPlantilla } from "@jaffett23/reglas";
import { aPlantilla, costo, desdeGuardada, gafetesPorOmision, ids, intercambiar, mismo, poner, porEquipo, vacio, type Borrador, type Lugar } from "@/fantasy/borrador";
import { Cancha, type Vista } from "@/fantasy/Cancha";
import { FichaPuntos, type Marcador } from "@/fantasy/FichaPuntos";
import { codigoFantasy, useGuardarPlantilla, useJornadaVivo, useJugadorEdicion, useMercado, useMiFantasy, useMisJornadas, useTablaFantasy, useTemporada, type Ambito, type CifraVivo, type JugadorMercado, type PartidoJornada } from "@/fantasy/datos";
import { ChipsJornadas, LogrosJornada } from "@/fantasy/Jornadas";
import { AntesDelPartido, FichaMercado, type Proximo } from "@/fantasy/AntesDelPartido";
import { useLigaEquipos } from "@/liga/datos";
import { Mercado } from "@/fantasy/Mercado";
import { Presupuesto } from "@/fantasy/Presupuesto";
import { RetosPresupuesto } from "@/fantasy/RetosPresupuesto";
import { Tabla } from "@/fantasy/Tabla";
import { textoDiaCorto, textoHora, llaveDia } from "@/liga/fechas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { useCoin } from "@/coin/vende";
import { Coin } from "@/ui/Coin";
import { useFuncion } from "@/ui/funciones";
import { Luces } from "@/ui/Luces";
import { Prenda } from "@/ui/Prenda";
import { useAhora } from "@/ui/reloj";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";
import { useJalar } from "@/ui/recarga";

type Pestana = "plantilla" | "tabla";
const SIN: Vista = { estado: "libre", puntos: null, hora: null };
const SIN_DESTINOS = new Set<string>();
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const aCifras = (c: CifraVivo) => ({
  minutos: c.minutos, goles: c.goles, asistencias: c.asistencias, atajadas: c.atajadas, penalesAtajados: c.penales_atajados,
  penalesFallados: c.penales_fallados, amarillas: c.amarillas, rojas: c.rojas, autogoles: c.autogoles, recibidosEnCancha: c.recibidos_en_cancha,
});
const queda = (p: PartidoJornada) => p.estatus === "en_curso" || p.estatus === "programado";

export default function Fantasy() {
  const { clave } = useLocalSearchParams<{ clave: string }>();
  // Cerrado para todos (funciones_activas, 055): un enlace viejo no abre la pantalla.
  const { activa, cargando } = useFuncion("fantasy");
  if (cargando) return null;
  if (!activa) return <Redirect href="/" />;
  return <Pantalla key={clave} clave={clave} />;
}

function Pantalla({ clave }: { clave: string }) {
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const ahora = useAhora();
  const [pestana, setPestana] = useState<Pestana>("plantilla");
  const [ambito, setAmbito] = useState<Ambito>("pais");
  const [deJornada, setDeJornada] = useState(false);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [elegido, setElegido] = useState<Lugar | null>(null);
  const [ficha, setFicha] = useState<Lugar | null>(null);
  const [mercadoAbierto, setMercadoAbierto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  // La jornada pasada que se mira (086); null: la de hoy.
  const [pasada, setPasada] = useState<number | null>(null);
  const { puedePagar } = useCoin();

  const temporada = useTemporada(clave);
  const tid = temporada.data?.id;
  const mia = useMiFantasy(tid);
  const mercado = useMercado(tid, mia.isPending ? undefined : mia.data?.jornada?.id ?? null);
  const guardar = useGuardarPlantilla(tid);
  const d = mia.data;
  const umbral = d?.vivo?.cerrada ? d.vivo.retos.umbral ?? d.umbral ?? FANTASY.umbralReto : d?.umbral ?? FANTASY.umbralReto;
  const tabla = useTablaFantasy(tid, ambito, deJornada ? d?.jornada?.id ?? null : null, pestana === "tabla");

  const jugadores = useMemo(() => new Map((mercado.data ?? []).map((j) => [j.id, j])), [mercado.data]);
  const reglas = useMemo(() => new Map<number, JugadorPlantilla>((mercado.data ?? []).map((j) => [j.id, { id: j.id, posicion: j.posicion, equipo: j.equipo.id, precio: j.precio }])), [mercado.data]);
  const guardada = useMemo(() => (d?.plantilla && reglas.size ? desdeGuardada(d.plantilla, reglas) : null), [d?.plantilla, reglas]);
  const b = borrador ?? guardada ?? vacio();
  const sucio = borrador != null && (!guardada || !mismo(borrador, guardada));
  const mios = ids(b);
  const jornada = useJornadaVivo(d?.jornada?.id, mios);

  // Tus jornadas pasadas (artefacto 88 · A): la cancha que contó, con lo que sumó cada uno.
  const historial = useMisJornadas(tid, pestana === "plantilla");
  // La de hoy no se repite en la fila aunque ya haya cerrado: sale como «hoy».
  const pasadas = useMemo(() => (historial.data?.jornadas ?? []).filter((x) => x.id !== d?.jornada?.id), [historial.data, d?.jornada?.id]);
  const vieja = pasadas.find((x) => x.id === pasada) ?? null;
  const delHistorial = useMemo(() => new Map<number, JugadorMercado>((historial.data?.jugadores ?? []).map((j) => [j.id,
    { ...j, dorsal: null, precio: 0, puntos: 0, cerrado: true, estado: null }])), [historial.data]);
  const bVieja = useMemo<Borrador | null>(() => {
    if (!vieja) return null;
    const h = (id: number) => ({ pos: delHistorial.get(id)?.posicion ?? ("MED" as const), id });
    return { titulares: vieja.once.map(h), banca: vieja.banca.map(h), capitan: vieja.capitan_dobla ?? vieja.capitan, vice: null };
  }, [vieja, delHistorial]);
  const jornadaVieja = useJornadaVivo(vieja?.id, vieja ? [...vieja.once, ...vieja.banca] : []);
  const vistaVieja = (id: number | null): Vista => {
    if (id == null || !vieja) return SIN;
    const enOnce = vieja.once.includes(id);
    const base = vieja.fichas[String(id)]?.puntos ?? 0;
    return {
      estado: "libre", hora: null, puntos: base * (enOnce && id === vieja.capitan_dobla ? 2 : 1),
      apagado: !enOnce, entro: enOnce && vieja.entraron.some((x) => x.entra === id),
    };
  };

  // Cerrado: lo dice la base (plantilla guardada y mercado); el reloj adelanta el candado al minuto.
  const cerrados = useMemo(() => {
    const s = new Set<number>(d?.plantilla?.cerrados ?? []);
    for (const j of mercado.data ?? []) if (j.cerrado) s.add(j.id);
    return s;
  }, [d?.plantilla?.cerrados, mercado.data]);
  // Sus partidos de la jornada (dos en una ronda de ida y vuelta). El que cuenta ahora: el que va, si no
  // el próximo, si no el último que jugó.
  const partidosDe = (id: number) => {
    const eq = jugadores.get(id)?.equipo.id;
    if (eq == null) return [];
    return (jornada.data?.partidos ?? []).filter((p) => p.local_id === eq || p.visitante_id === eq)
      .sort((a, b) => a.inicia_en.localeCompare(b.inicia_en));
  };
  const partidoDe = (id: number) => {
    const ps = partidosDe(id);
    return ps.find((p) => p.estatus === "en_curso") ?? ps.find((p) => p.estatus === "programado") ?? ps[ps.length - 1];
  };
  const sello = (id: number) => d?.plantilla?.estados?.[String(id)] ?? jugadores.get(id)?.estado ?? null;
  const empezo = (id: number) => {
    const p = partidoDe(id);
    return cerrados.has(id) || (!!p && (p.estatus === "en_curso" || p.estatus === "final" || (p.estatus === "programado" && new Date(p.inicia_en).getTime() <= ahora)));
  };
  const enVivo = !!jornada.data?.partidos.some((p) => p.estatus === "en_curso" || p.estatus === "final");
  const hoy = llaveDia(new Date(ahora).toISOString());

  const vista = (id: number | null): Vista => {
    if (id == null) return SIN;
    const s = sello(id);
    if (s) return { estado: "libre", puntos: enVivo ? 0 : null, hora: null, sello: s };
    const p = partidoDe(id);
    const hora = p && p.estatus === "programado" ? (llaveDia(p.inicia_en) === hoy ? textoHora(p.inicia_en) : textoDiaCorto(p.inicia_en)) : null;
    if (!empezo(id)) return { estado: "libre", puntos: null, hora };
    const c = jornada.data?.cifras.filter((x) => x.jugador_id === id) ?? [];
    const base = c.reduce((s, x) => s + x.puntos, 0);
    const doble = d?.vivo?.capitan_dobla === id ? 2 : 1;
    // Entre la ida y la vuelta, «espera»: ya cerró, pero aún le queda un partido.
    const ps = partidosDe(id);
    const estado = ps.some((x) => x.estatus === "en_curso") ? "jugando" : ps.some(queda) ? "espera" : "termino";
    return { estado, puntos: base * doble, hora: null };
  };

  // Los retos se miden sobre la plantilla guardada (la que paga la base); sin guardar, sobre la que armas.
  const retos = useMemo(() => {
    const titulares = guardada?.titulares ?? b.titulares, banca = guardada?.banca ?? b.banca;
    const ti = titulares.map((h) => h.id), ba = banca.map((h) => h.id);
    if (ti.some((x) => x == null) || !mercado.data) return null;
    const p = { titulares: ti as number[], banca: ba.filter((x): x is number => x != null), capitan: (guardada ?? b).capitan ?? -1, vice: (guardada ?? b).vice ?? -1 };
    const jugado = new Map<number, JugadoVivo>();
    let alguno = false;
    for (const id of [...p.titulares, ...p.banca]) {
      const j = jugadores.get(id);
      if (!j) return null;
      const ya = empezo(id);
      alguno ||= ya;
      const c = jornada.data?.cifras.filter((x) => x.jugador_id === id) ?? [];
      const minutos = c.reduce((s, x) => s + x.minutos, 0);
      const recibidos = c.reduce((s, x) => s + x.recibidos_en_cancha, 0);
      jugado.set(id, {
        posicion: j.posicion, titularEnSuPartido: c.some((x) => x.titular), puntos: c.reduce((s, x) => s + x.puntos, 0), minutos,
        goles: c.reduce((s, x) => s + x.goles, 0), tarjetas: c.reduce((s, x) => s + x.amarillas + x.rojas, 0),
        porteriaEnCero: porteriaEnLaRonda(c.map(aCifras)), recibidos, empezo: ya,
        termino: !partidosDe(id).some(queda),
      });
    }
    if (!alguno) return { avance: null };
    const a = avanceRetos(p, jugado, umbral);
    // Cerrada la jornada manda la base: lo que pagó.
    const r = d?.vivo?.cerrada ? d.vivo.retos : null;
    if (r) {
      const de01 = (x: number) => (x > 0 ? "logrado" as const : "perdido" as const);
      a.seisTitulares.estado = de01(r.seis_titulares); a.masDe25.estado = de01(r.mas_de_25);
      a.muroOGoleada.estado = de01(r.muro_o_goleada); a.juegoLimpio.estado = de01(r.juego_limpio);
      a.logrado = r.total * FANTASY.presupuestoPorPunto;
    }
    return { avance: a };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guardada, b, mercado.data, jugadores, jornada.data, cerrados, d?.vivo, ahora, umbral]);

  const abierta = !!d?.jornada?.abierta;
  // Antes de una ronda de eliminatoria, los cambios son libres hasta su primer partido (066).
  const libres = d?.libres_hasta && new Date(d.libres_hasta).getTime() > ahora ? d.libres_hasta : null;
  const libresTexto = libres ? (llaveDia(libres) === llaveDia(new Date(ahora).toISOString()) ? textoHora(libres) : `${textoDiaCorto(libres)} ${textoHora(libres)}`) : null;
  const tope = d?.tope ?? FANTASY.porEquipo;
  const antes = d?.cambios.antes && !libres ? new Set(d.cambios.antes) : null;
  const hechos = antes ? mios.filter((x) => !antes.has(x)).length : 0;
  const extra = Math.max(0, hechos - FANTASY.cambiosGratis);
  const pagar = Math.max(0, extra - (d?.cambios.pagados ?? 0));
  const gastado = costo(b, reglas);
  const presupuesto = d?.presupuesto ?? FANTASY.presupuestoInicial;
  const delEquipo = useMemo(() => porEquipo(b, reglas), [b, reglas]);

  const editar = (n: Borrador) => { setAviso(null); setBorrador(gafetesPorOmision(n, reglas)); };
  const toque = () => { if (Platform.OS !== "web") void Haptics.selectionAsync(); };

  // Los lugares a los que puede ir el elegido: de la banca a la cancha o al revés, si la formación aguanta.
  const destinos = useMemo(() => {
    const s = new Set<string>();
    const h = elegido ? b[elegido.lado][elegido.i] : undefined;
    if (!elegido || !h?.id) return s;
    const otro = elegido.lado === "titulares" ? "banca" : "titulares";
    b[otro].forEach((x, i) => {
      if (!x.id || empezo(x.id)) return;
      const ti = elegido.lado === "titulares" ? elegido.i : i, si = elegido.lado === "titulares" ? i : elegido.i;
      if (intercambiar(b, ti, si, reglas)) s.add(`${otro}:${i}`);
    });
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elegido, b, reglas, cerrados, jornada.data]);

  const alPulsar = (l: Lugar) => {
    // En una jornada pasada solo se mira: tocar abre (o cierra) el recibo de esa jornada.
    if (bVieja) {
      if (bVieja[l.lado][l.i]?.id == null) return;
      toque();
      setFicha((f) => (f && f.lado === l.lado && f.i === l.i ? null : l));
      return;
    }
    const h = b[l.lado][l.i]!;
    // El que ya juega (o ya terminó) no se mueve: se abre su ficha de puntos; tocarlo otra vez la cierra.
    if (h.id != null && empezo(h.id)) {
      setElegido(null); setAviso(null); toque();
      setFicha((f) => (f && f.lado === l.lado && f.i === l.i ? null : l));
      return;
    }
    setFicha(null);
    if (!abierta) return;
    setAviso(null);
    toque();
    if (elegido && elegido.lado === l.lado && elegido.i === l.i) { setElegido(null); return; }
    if (elegido && elegido.lado !== l.lado && destinos.has(`${l.lado}:${l.i}`)) {
      const ti = l.lado === "titulares" ? l.i : elegido.i, si = l.lado === "banca" ? l.i : elegido.i;
      const n = intercambiar(b, ti, si, reglas);
      if (n) { editar(n); setElegido(null); return; }
    }
    setElegido(l);
    if (h.id == null) setMercadoAbierto(true);
  };

  const abrev = useMemo(() => {
    const m = new Map((historial.data?.jugadores ?? []).map((j) => [j.equipo.id, j.equipo.abrev]));
    for (const j of mercado.data ?? []) m.set(j.equipo.id, j.equipo.abrev);
    return m;
  }, [mercado.data, historial.data]);
  const fichaId = ficha ? (bVieja ?? b)[ficha.lado][ficha.i]?.id ?? null : null;
  const fichaNodo = (() => {
    const j = fichaId != null ? (bVieja ? delHistorial.get(fichaId) : jugadores.get(fichaId)) : undefined;
    if (!ficha || fichaId == null || !j) return null;
    const fuente = bVieja ? jornadaVieja.data : jornada.data;
    const p = bVieja
      ? (fuente?.partidos ?? []).filter((x) => x.local_id === j.equipo.id || x.visitante_id === j.equipo.id).sort((a, z) => a.inicia_en.localeCompare(z.inicia_en)).at(-1)
      : partidoDe(fichaId);
    const capitan = bVieja ? vieja!.capitan_dobla === fichaId && vieja!.once.includes(fichaId) : d?.vivo?.capitan_dobla === fichaId;
    // Un recibo por partido (en ida y vuelta, los dos), juntados por concepto.
    const filas: FilaRecibo[] = [];
    for (const c of (fuente?.cifras ?? []).filter((x) => x.jugador_id === fichaId)) {
      const pc = fuente?.partidos.find((x) => x.id === c.partido_id);
      for (const f of reciboJugador(j.posicion, aCifras(c), { capitan, enJuego: pc?.estatus === "en_curso" })) {
        const igual = filas.find((x) => x.concepto === f.concepto && x.estado === f.estado);
        if (igual) { igual.valor += f.valor; igual.veces += f.veces; } else filas.push({ ...f });
      }
    }
    const marcador: Marcador | null = p && p.goles_local != null && p.goles_visitante != null && (p.estatus === "en_curso" || p.estatus === "final")
      ? { local: abrev.get(p.local_id) ?? "", visitante: abrev.get(p.visitante_id) ?? "", gl: p.goles_local, gv: p.goles_visitante, vivo: p.estatus === "en_curso", minuto: p.minuto }
      : null;
    return <FichaPuntos j={j} filas={filas} total={(bVieja ? vistaVieja : vista)(fichaId).puntos ?? 0} capitan={capitan} marcador={marcador} alCerrar={() => setFicha(null)} />;
  })();

  const sel = elegido ? b[elegido.lado][elegido.i] : undefined;
  const sale = sel?.id != null ? jugadores.get(sel.id) : undefined;
  // Se guarda lo mínimo para llenar los lugares vacíos que quedan (5 cada uno): así nunca te quedas sin cómo completar.
  const vacios = b.titulares.concat(b.banca).filter((h) => h.id == null).length - (sel && sel.id == null ? 1 : 0);
  const hasta = presupuesto - gastado + (sale?.precio ?? 0) - vacios * FANTASY.precioPiso;
  // El que aún no juega: su próximo partido en la jornada y lo que lleva en la edición (artefacto 90 · A).
  const antesDe = sale && !empezo(sale.id) && !sello(sale.id) ? sale : null;
  const ligaEquipos = useLigaEquipos(clave, !!antesDe || mercadoAbierto);
  const edicionJugador = useJugadorEdicion(tid, antesDe?.id ?? null);
  const proximoDe = (x: JugadorMercado): Proximo | null => {
    if (!d?.jornada) return null;
    const ps = partidosDe(x.id);
    const p = ps.find((y) => y.estatus === "programado");
    if (!p) return null;
    const local = p.local_id === x.equipo.id;
    return { partido: p, local, rivalAbrev: abrev.get(local ? p.visitante_id : p.local_id) ?? "", jornada: d.jornada.numero,
      vuelta: ps.length === 2 ? (ps[0] === p ? "ida" : "vuelta") : null };
  };
  const proximo = antesDe ? proximoDe(antesDe) : null;
  const gafeteFijo = (b.capitan != null && empezo(b.capitan)) || (b.vice != null && empezo(b.vice));

  const alElegirDelMercado = (j: JugadorMercado) => {
    if (!elegido) return;
    const n = poner(b, elegido, j.id, j.posicion);
    if (antes && !libres) {
      const nuevos = ids(n).filter((x) => !antes.has(x)).length;
      const ex = Math.max(0, nuevos - FANTASY.cambiosGratis);
      if (ex > FANTASY.cambiosCoin) { setMercadoAbierto(false); setAviso(t.fantasy.err.sin_cambios!); return; }
      const porPagar = Math.max(0, ex - (d?.cambios.pagados ?? 0));
      if (porPagar > 0 && !puedePagar(porPagar * (d?.cambio_coin ?? 0))) { setMercadoAbierto(false); setAviso(t.fantasy.err.coin_apagado!); return; }
    }
    editar(n);
    setMercadoAbierto(false);
    setElegido(null);
  };

  const ponerGafete = (cual: "capitan" | "vice") => {
    if (!sel?.id) return;
    const id = sel.id;
    const n = { ...b };
    if (cual === "capitan") { if (n.vice === id) n.vice = n.capitan; n.capitan = id; } else { if (n.capitan === id) n.capitan = n.vice; n.vice = id; }
    editar(n);
  };

  const alGuardar = () => {
    const p = aPlantilla(b);
    const errores = p ? validarPlantilla(p, reglas, presupuesto, tope) : [b.titulares.concat(b.banca).some((h) => h.id == null) ? "tamano" : "capitan"];
    if (errores.length) { setAviso((t.fantasy.err[errores[0]!] ?? t.aviso.algoFallo).replace("{n}", String(tope))); return; }
    guardar.mutate({ ...p!, precioCambio: pagar > 0 ? d!.cambio_coin : null }, {
      onSuccess: () => { setBorrador(null); setElegido(null); setAviso(null); },
      onError: (err) => {
        const c = Object.keys(t.fantasy.err).find((k) => codigoFantasy(err).includes(k));
        setAviso(c ? t.fantasy.err[c]!.replace("{n}", String(tope)) : t.aviso.algoFallo);
      },
    });
  };

  const jalar = useJalar(async () => { await Promise.all([mia.refetch(), mercado.refetch(), jornada.refetch(), pestana === "tabla" ? tabla.refetch() : null]); });

  const cargandoTodo = temporada.isPending || (!!tid && (mia.isPending || mercado.isPending));
  if (cargandoTodo) return <View style={e.pantalla}><Luces /><ActivityIndicator color={color.magenta} style={{ marginTop: margen.top + 80 }} /></View>;

  const once = d?.vivo?.once ?? b.titulares.map((h) => h.id).filter((x): x is number => x != null);
  const jugando = once.filter((x) => partidoDe(x)?.estatus === "en_curso").length;
  // Un eliminado (o el que descansa) no está por jugar: ya no tiene partido en la ronda.
  const porJugar = once.filter((x) => !empezo(x) && !sello(x)).length;
  const panel = pestana === "plantilla" && !vieja && abierta && (!!sel?.id || sucio);
  const elegirJornada = (id: number | null) => { setPasada(id); setFicha(null); setElegido(null); setMercadoAbierto(false); };

  // Las reglas de Fantasy, ya abiertas en su juego (artefacto 57 · B).
  const ayuda = (
    <Pressable onPress={() => router.push({ pathname: "/legal/[cual]", params: { cual: "reglas", juego: "fantasy" } })} hitSlop={10} style={e.ayuda}
      accessibilityRole="link" accessibilityLabel={t.fantasy.reglas} testID="fantasy-reglas">
      <Text style={e.ayudaTexto}>?</Text>
    </Pressable>
  );
  const equis = (
    <Pressable onPress={() => router.navigate("/")} hitSlop={12} style={e.equis} accessibilityRole="button" accessibilityLabel={t.liga.volver} testID="fantasy-cerrar">
      <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
    </Pressable>
  );

  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 12, paddingBottom: margen.bottom + (panel ? (antesDe ? 380 : 250) : 110) }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={e.columna}>
          <Vidrio style={e.cabeza}>
            {pestana === "tabla" ? (
              <>
                <Text style={e.titulo}>{t.fantasy.tabla}</Text>
                <Text style={e.sub}>{t.home.fantasy}{temporada.data ? ` · ${temporada.data.nombre}` : ""}</Text>
              </>
            ) : vieja ? (
              <View style={e.vivoFila}>
                <View style={e.vivoTexto}>
                  <Text style={e.titulo} numberOfLines={1}>{vieja.nombre}</Text>
                  {temporada.data ? <Text style={e.sub} numberOfLines={1}>{t.home.fantasy} · {temporada.data.nombre}</Text> : null}
                </View>
                <Text style={e.total} accessibilityLabel={`${vieja.puntos} ${t.fantasy.pts}`} testID="fantasy-total">{vieja.puntos}</Text>
              </View>
            ) : enVivo && d?.jornada ? (
              <View style={e.vivoFila}>
                <View style={e.vivoTexto}>
                  <Text style={e.titulo} numberOfLines={1}>{d.jornada.nombre}</Text>
                  <Text style={e.sub}>{jugando} {t.fantasy.jugando} · {porJugar} {t.fantasy.porJugar}</Text>
                </View>
                <Text style={e.total} accessibilityLabel={`${d.vivo?.puntos ?? 0} ${t.fantasy.pts}`} testID="fantasy-total">{d.vivo?.puntos ?? 0}</Text>
              </View>
            ) : (
              <>
                <Text style={e.titulo}>{t.fantasy.miPlantilla}</Text>
                {d?.jornada ? <Text style={e.sub}>{d.jornada.nombre} · {t.fantasy.cierraConCada}</Text> : null}
              </>
            )}
            {ayuda}
            {equis}
          </Vidrio>

          <Segmento<Pestana> opciones={[["plantilla", t.fantasy.plantilla], ["tabla", t.fantasy.tabla]]} valor={pestana} alCambiar={(v) => { setPestana(v); setElegido(null); setFicha(null); }} />

          {pestana === "tabla" ? (
            <Tabla tabla={tabla.data} cargando={tabla.isPending} ambito={ambito} alAmbito={setAmbito}
              jornada={d?.jornada ? { id: d.jornada.id, nombre: d.jornada.nombre } : null} deJornada={deJornada} alDeJornada={setDeJornada}
              temporada={tid} alTuPlantilla={() => setPestana("plantilla")} />
          ) : !mercado.data?.length ? (
            <Text style={e.vacio}>{t.fantasy.sinMercado}</Text>
          ) : !d?.jornada ? (
            <Text style={e.vacio}>{t.fantasy.sinJornada}</Text>
          ) : (
            <>
              {pasadas.length ? (
                <ChipsJornadas pasadas={pasadas} hoy={d.jornada ? { nombre: d.jornada.nombre } : null} elegida={vieja?.id ?? null} alElegir={elegirJornada} />
              ) : null}
              {vieja && bVieja ? (
                <>
                  <LogrosJornada j={vieja} />
                  <Cancha b={bVieja} jugadores={delHistorial} vista={vistaVieja} vivo={false} elegido={null} destinos={SIN_DESTINOS} alPulsar={alPulsar}
                    capitanApagado={vieja.capitan_dobla == null} ficha={ficha && fichaNodo ? { lugar: ficha, nodo: fichaNodo } : null} />
                </>
              ) : (
              <>
              <Presupuesto gastado={gastado} presupuesto={presupuesto} tope={d.presupuesto_tope}
                cambios={antes ? { hechos, pagados: d.cambios.pagados } : null} libres={libresTexto}
                porSumar={retos?.avance && !d.vivo?.cerrada ? retos.avance.logrado : 0}>
                {retos ? (
                  <RetosPresupuesto avance={retos.avance} restante={d.presupuesto_tope - presupuesto + (d.vivo?.cerrada ? retos.avance?.logrado ?? 0 : 0)} tope={d.presupuesto_tope}
                    cerrada={!!d.vivo?.cerrada} umbral={umbral} />
                ) : null}
              </Presupuesto>
              {aviso ? <Text style={e.aviso} accessibilityLiveRegion="polite" testID="fantasy-aviso">{aviso}</Text> : null}
              <Cancha b={b} jugadores={jugadores} vista={vista} vivo={enVivo} elegido={elegido} destinos={destinos} alPulsar={alPulsar}
                ficha={ficha && fichaNodo ? { lugar: ficha, nodo: fichaNodo } : null} />
              </>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {panel ? (
        <View style={[e.panelCaja, { bottom: margen.bottom + 92 }]} pointerEvents="box-none">
          <Vidrio style={e.panel}>
            {sale ? (
              <View style={e.elegidoFila}>
                <Prenda deporte="futbol" c1={sale.equipo.c1} c2={sale.equipo.c2} patron={sale.equipo.patron} tamano={30} />
                <View style={e.elegidoTexto}>
                  <Text style={e.elegidoNombre} numberOfLines={1}>{sale.nombre}</Text>
                  <Text style={e.sub}>{t.fantasy.pos[sale.posicion]} · {sale.equipo.abrev} · {fmt(sale.precio)}</Text>
                </View>
                {elegido?.lado === "titulares" && !gafeteFijo ? (
                  <>
                    <Gafete letra={t.fantasy.letraCapitan} etiqueta={t.fantasy.capitan} activo={b.capitan === sale.id} alPulsar={() => ponerGafete("capitan")} testID="fantasy-capitan" />
                    <Gafete letra={t.fantasy.letraVice} etiqueta={t.fantasy.vice} activo={b.vice === sale.id} vice alPulsar={() => ponerGafete("vice")} testID="fantasy-vice" />
                  </>
                ) : null}
              </View>
            ) : null}
            {antesDe ? <AntesDelPartido j={antesDe} proximo={proximo} tabla={ligaEquipos.data?.posiciones} partidos={edicionJugador.data} /> : null}
            <View style={e.acciones}>
              {sale ? (
                <View style={e.accion}><Boton texto={t.fantasy.cambiar} papel="claro" alPulsar={() => setMercadoAbierto(true)} testID="fantasy-cambiar" /></View>
              ) : sucio ? (
                <View style={e.accion}><Boton texto={t.fantasy.deshacer} papel="claro" alPulsar={() => { setBorrador(null); setAviso(null); }} testID="fantasy-deshacer" /></View>
              ) : null}
              {sucio ? (
                <View style={e.accion}>
                  {pagar > 0 ? (
                    <Boton texto={`${t.fantasy.guardar} · ${pagar * d!.cambio_coin}`} papel="oro" icono={<Coin tamano={17} />} etiqueta={`${t.fantasy.guardar}, ${pagar * d!.cambio_coin} ${t.coin.nombre}`}
                      ocupado={guardar.isPending} alPulsar={alGuardar} testID="fantasy-guardar" />
                  ) : (
                    <Boton texto={t.fantasy.guardar} ocupado={guardar.isPending} alPulsar={alGuardar} testID="fantasy-guardar" />
                  )}
                </View>
              ) : null}
            </View>
          </Vidrio>
        </View>
      ) : null}

      {elegido ? (
        <Mercado visible={mercadoAbierto} alCerrar={() => setMercadoAbierto(false)} pos={b[elegido.lado][elegido.i]!.pos} sale={sale} hasta={hasta}
          mercado={mercado.data ?? []} enPlantilla={new Set(mios)} porEquipo={delEquipo} alElegir={alElegirDelMercado} tope={tope}
          ficha={(x) => <FichaMercado j={x} temporada={tid} proximo={proximoDe(x)} tabla={ligaEquipos.data?.posiciones} />} />
      ) : null}
    </View>
  );
}

function Gafete({ letra, etiqueta, activo, vice, alPulsar, testID }: { letra: string; etiqueta: string; activo: boolean; vice?: boolean; alPulsar: () => void; testID: string }) {
  return (
    <Pressable onPress={alPulsar} hitSlop={6} style={[e.gafete, activo && (vice ? e.gafeteViceActivo : e.gafeteActivo)]} accessibilityRole="button" accessibilityLabel={etiqueta} accessibilityState={{ selected: activo }} testID={testID}>
      <Text style={[e.gafeteTexto, activo && !vice && e.gafeteTextoActivo, activo && vice && e.gafeteTextoVice]}>{letra}</Text>
    </Pressable>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 10 },
  cabeza: { padding: 14, paddingRight: 44, borderRadius: radio.tarjeta, gap: 4 },
  titulo: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, letterSpacing: -0.4 },
  sub: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  vivoFila: { flexDirection: "row", alignItems: "center", gap: 10 },
  vivoTexto: { flex: 1, minWidth: 0, gap: 4 },
  total: { fontFamily: fuente.titulo, fontSize: 40, color: color.tinta, letterSpacing: -1.2, fontVariant: ["tabular-nums"] },
  ayuda: { position: "absolute", top: 41, right: 9, width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: color.magenta, alignItems: "center", justifyContent: "center" },
  ayudaTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.magenta, marginTop: -1 },
  equis: { position: "absolute", top: 9, right: 9, width: 26, height: 26, borderRadius: 13, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  aviso: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, textAlign: "center" },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
  panelCaja: { position: "absolute", left: 0, right: 0, alignItems: "center", paddingHorizontal: 14 },
  panel: { width: "100%", maxWidth: 520, padding: 12, borderRadius: radio.tarjeta, gap: 10, shadowColor: "#1E0A32", shadowOpacity: 0.16, shadowRadius: 22, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  elegidoFila: { flexDirection: "row", alignItems: "center", gap: 10 },
  elegidoTexto: { flex: 1, minWidth: 0, gap: 1 },
  elegidoNombre: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.tinta },
  acciones: { flexDirection: "row", gap: 8 },
  accion: { flex: 1 },
  gafete: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: color.linea, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  gafeteActivo: { backgroundColor: color.magenta, borderColor: color.magenta },
  gafeteViceActivo: { borderColor: color.magenta },
  gafeteTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta2 },
  gafeteTextoActivo: { color: "#fff" },
  gafeteTextoVice: { color: color.magenta },
});
