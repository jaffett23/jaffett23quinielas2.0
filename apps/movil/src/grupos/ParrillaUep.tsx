/**
 * Elegir equipo dentro de un grupo con su propio Último en pie (artefacto 87 · B, 22 dic 2026).
 * Todos los equipos de la jornada, por parejas y en orden de inicio. Tocar uno lo sube a la
 * cabecera con «Voy con…»; al confirmar, la parrilla se recoge en un renglón que después dice
 * cómo va tu partido. Aquí solo se ve lo del grupo: nada de la elección del país, salvo copiarla.
 *
 * Qué se puede tocar lo decide `tocables` (packages/reglas); en Difícil solo se marca el vetado
 * (Memoria). La base vuelve a validar todo en `elegir_uep_grupo`.
 */
import { marchaEleccion, tocables } from "@jaffett23/reglas";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { EnVivo } from "@/liga/EnVivo";
import { textoDiaCorto, textoHora } from "@/liga/fechas";
import { color, fuente, gelatina, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Cierre } from "@/ui/Cierre";
import { Prenda } from "@/ui/Prenda";
import { useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import { type EquipoUep, type PartidoUep, useUep } from "@/uep/datos";
import { useElegirEnGrupo, useTablero } from "@/uep/datos-tableros";
import { errorUep } from "@/uep/errores";
import { Castigo, equipoPorId } from "@/uep/Tableros";
import type { Grupo } from "./datos";

type Lado = { p: PartidoUep; eq: EquipoUep; rival: EquipoUep; local: boolean };

/** El equipo dentro de los partidos de la jornada, con su rival y si es local. */
function ladoDe(partidos: PartidoUep[], equipo: number | null): Lado | null {
  const p = equipo == null ? undefined : partidos.find((x) => x.local.id === equipo || x.visitante.id === equipo);
  if (!p) return null;
  const local = p.local.id === equipo;
  return { p, eq: local ? p.local : p.visitante, rival: local ? p.visitante : p.local, local };
}
const contraQuien = (x: Lado) => `${x.local ? t.uep.recibeA : t.uep.visitaA} ${x.rival.nombre}`;
const cuando = (x: Lado) => `${textoDiaCorto(x.p.inicia_en)} · ${textoHora(x.p.inicia_en)}`.replace(/ /g, "\u00a0");
const TONO_FORMA: Record<string, string> = { G: color.verde, P: color.rojo };

/** `alMarcar`: «Voy con…» sale en la cabecera; con la NFL hay que rodar para llegar a los últimos y la pantalla la trae de vuelta. */
export function ParrillaUep({ g, alMarcar }: { g: Grupo; alMarcar: () => void }) {
  const ahora = useAhora();
  const uep = useUep(g.liga_clave);
  const tablero = useTablero(g.liga_clave, g.id);
  const elegir = useElegirEnGrupo(g.liga_clave);
  const [marcado, setMarcado] = useState<number | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const d = uep.data, tb = tablero.data;

  if (uep.isPending || tablero.isPending) return <Vidrio style={e.renglon}><View style={e.cargando}><ActivityIndicator color={color.magenta} /></View></Vidrio>;
  if (!d || !tb) return uep.isError || tablero.isError ? <Renglon titulo={t.aviso.sinConexion} /> : null;
  if (tb.estado === "fuera") return <Renglon titulo={t.uep.estasFuera} detalle={t.uep.sinVidas} />;
  if (tb.estado !== "jugando" || !d.jornada) return null;
  // El grupo arranca después de la jornada que se juega: todavía no hay qué elegir.
  if (tb.jornada_id !== d.jornada.id) return g.arranca ? <Renglon titulo={`${t.gruposUep.arrancaEn} ${g.arranca.nombre}`} /> : null;

  const partidos = d.partidos;
  const abierto = (p: PartidoUep) => p.estatus === "programado" && new Date(p.inicia_en).getTime() > ahora;
  const abiertos = partidos.filter(abierto);
  const libres = new Set(tocables(abiertos.flatMap((p) => [p.local.id, p.visitante.id]), (tb.usados ?? []).map((u) => u.equipo_id), tb.dificultad, tb.vetado));
  const castigo = tb.castigo
    ? <Castigo repitio={equipoPorId(partidos, tb.castigo.repitio)} jornada={tb.castigo.jornada} vetado={equipoPorId(partidos, tb.castigo.vetado)} /> : null;
  const mio = ladoDe(partidos, tb.elegido?.equipo_id ?? null);
  const decidido = !!mio && !abierto(mio.p);

  if (mio && (decidido || !cambiando)) {
    return <>{castigo}<Elegido x={mio} deporte={d.deporte} decidido={decidido} alCambiar={() => { setAviso(null); setMarcado(mio.eq.id); setCambiando(true); }} /></>;
  }
  if (abiertos.length === 0) return <>{castigo}<Renglon titulo={t.uep.noElegiste} detalle={t.uep.pierdesUna} /></>;

  // Lo marcado se suelta solo si su partido empieza mientras se piensa.
  const x = marcado != null && libres.has(marcado) ? ladoDe(partidos, marcado) : null;
  const pais = d.eleccion && libres.has(d.eleccion.equipo_id) ? ladoDe(partidos, d.eleccion.equipo_id) : null;
  const marcar = (id: number) => { if (Platform.OS !== "web") void Haptics.selectionAsync(); setAviso(null); setMarcado(id); alMarcar(); };
  const confirmar = () => {
    if (!x) return;
    if (x.eq.id === mio?.eq.id) { setCambiando(false); return; }
    setAviso(null);
    elegir.mutate({ grupo: g.id, partido: x.p.partido_id, equipo: x.eq.id }, {
      onSuccess: () => { setCambiando(false); setMarcado(null); },
      onError: (err) => { setAviso(errorUep(err)); setCambiando(true); },
    });
  };
  const celda = (eq: EquipoUep, p: PartidoUep) => {
    const libre = libres.has(eq.id), on = x?.eq.id === eq.id, vetado = tb.vetado === eq.id && !libre;
    const usado = !libre && !vetado ? tb.usados?.find((u) => u.equipo_id === eq.id) : undefined;
    return (
      <Pressable key={eq.id} onPress={() => marcar(eq.id)} disabled={!libre} style={[e.celda, on && e.celdaOn]} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: !libre }}
        accessibilityLabel={`${eq.nombre}, ${cuando({ p } as Lado)}${vetado ? `, ${t.gruposUep.vetado}` : ""}${usado ? `, ${t.uep.usadoEn} ${t.uep.j}${usado.jornada}` : ""}`} testID={`parrilla-${eq.id}`}>
        <View style={[e.celdaDentro, !libre && e.apagada]}>
          <Prenda deporte={d.deporte} c1={eq.c1} c2={eq.c2} patron={eq.patron} tamano={32} />
          <Text style={[e.abrev, on && { color: color.magentaTinta }]} numberOfLines={1}>{eq.abrev}</Text>
        </View>
        {vetado ? (
          <View style={e.candado} testID={`parrilla-vetado-${eq.id}`}>
            <Svg width={10} height={10} viewBox="0 0 24 24"><Rect x={4} y={10} width={16} height={11} rx={3} fill="#fff" /><Path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#fff" strokeWidth={2.4} /></Svg>
          </View>
        ) : null}
      </Pressable>
    );
  };
  const pares: PartidoUep[][] = [];
  for (let i = 0; i < partidos.length; i += 2) pares.push(partidos.slice(i, i + 2));

  return (
    <>
      {castigo}
      <Vidrio style={e.caja}>
        {x ? (
          <View style={e.arriba}>
            <View style={e.fila}>
              <Prenda deporte={d.deporte} c1={x.eq.c1} c2={x.eq.c2} patron={x.eq.patron} tamano={46} />
              <View style={e.texto}>
                <Text style={e.titulo} numberOfLines={1}>{x.eq.nombre}</Text>
                <Text style={e.detalle}>{contraQuien(x)} · {cuando(x)}</Text>
                <View style={e.datos}>
                  <Text style={e.detalle}>{d.deporte === "futbol" ? (x.eq.puesto ? `${x.eq.puesto}.º` : "") : `${x.eq.g}-${x.eq.p}${x.eq.e ? `-${x.eq.e}` : ""}`}</Text>
                  <View style={e.forma}>{x.eq.forma.split("").map((r, i) => <View key={i} style={[e.punto, { backgroundColor: TONO_FORMA[r] ?? color.tinta3 }]} />)}</View>
                </View>
              </View>
            </View>
            <Boton texto={`${t.gruposUep.voyCon} ${x.eq.nombre}`} alPulsar={confirmar} ocupado={elegir.isPending} testID="parrilla-confirmar" />
          </View>
        ) : (
          <View style={e.cabeza}>
            <Text style={e.pregunta}>{t.gruposUep.conQuienVas}</Text>
            {d.cierra_en ? <Cierre hasta={d.cierra_en} /> : null}
          </View>
        )}
        {aviso ? <Text style={e.aviso} accessibilityLiveRegion="polite">{aviso}</Text> : null}
        <View style={e.rejilla} accessibilityRole="radiogroup" accessibilityLabel={t.gruposUep.conQuienVas}>
          {pares.map((par) => (
            <View key={par[0]!.partido_id} style={e.par}>
              {par.map((p) => <View key={p.partido_id} style={e.partido}>{celda(p.local, p)}{celda(p.visitante, p)}</View>)}
              {par.length === 1 ? <View style={e.hueco} /> : null}
            </View>
          ))}
        </View>
        {!x && pais ? (
          <Pressable onPress={() => marcar(pais.eq.id)} style={e.copiar} accessibilityRole="button" accessibilityLabel={`${t.gruposUep.laDeMiPais}: ${pais.eq.nombre}`} testID="parrilla-pais">
            <Text style={e.copiarTexto}>{t.gruposUep.laDeMiPais}</Text>
            <Text style={e.copiarEquipo} numberOfLines={1}>{pais.eq.nombre}</Text>
            <Prenda deporte={d.deporte} c1={pais.eq.c1} c2={pais.eq.c2} patron={pais.eq.patron} tamano={22} />
          </Pressable>
        ) : null}
      </Vidrio>
    </>
  );
}

function Renglon({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return <Vidrio style={e.renglon}><View style={e.texto}><Text style={e.tituloChico}>{titulo}</Text>{detalle ? <Text style={e.detalle}>{detalle}</Text> : null}</View></Vidrio>;
}

/** La parrilla recogida: tu equipo, y después cómo va o cómo quedó. */
function Elegido({ x, deporte, decidido, alCambiar }: { x: Lado; deporte: string; decidido: boolean; alCambiar: () => void }) {
  const quieto = useReducedMotion();
  const escala = useSharedValue(quieto ? 1 : 0.6);
  useEffect(() => { escala.value = withSpring(1, gelatina); }, [escala, x.eq.id]);
  const salto = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));
  const { p, local } = x;
  const mios = local ? p.goles_local : p.goles_visitante, suyos = local ? p.goles_visitante : p.goles_local;
  const marcha = marchaEleccion({ estatus: p.estatus, mios, suyos });
  const vivo = marcha === "va_ganando" || marcha === "en_riesgo";
  const empata = marcha === "en_riesgo" && mios === suyos;
  const conMarcador = vivo || marcha === "gano" || marcha === "fallo";
  const borde = marcha === "va_ganando" || marcha === "gano" ? color.verde : empata ? color.ambar : marcha === "en_riesgo" || marcha === "fallo" ? color.rojo : null;
  const detalle = vivo ? (marcha === "va_ganando" ? t.uep.vaGanando : empata ? t.uep.empataRiesgo : t.uep.vaPerdiendoRiesgo)
    : marcha === "gano" ? t.gruposUep.sigues : marcha === "fallo" ? t.uep.menosUna : `${contraQuien(x)} · ${cuando(x)}`;
  return (
    <Vidrio style={borde ? [e.renglon, { borderWidth: 1.5, borderColor: borde }] : e.renglon}>
      <Animated.View style={salto}><Prenda deporte={deporte} c1={x.eq.c1} c2={x.eq.c2} patron={x.eq.patron} tamano={42} /></Animated.View>
      <View style={e.texto} testID="parrilla-elegido">
        <Text style={e.tituloChico} numberOfLines={1}>{conMarcador ? `${p.local.nombre} ${p.goles_local ?? 0}–${p.goles_visitante ?? 0} ${p.visitante.nombre}` : x.eq.nombre}</Text>
        <View style={e.datos}>{vivo ? <EnVivo minuto={p.minuto} /> : null}<Text style={[e.detalle, { flexShrink: 1 }]}>{detalle}</Text></View>
      </View>
      {decidido ? null : <Pressable onPress={alCambiar} style={e.cambiar} accessibilityRole="button" accessibilityLabel={`${t.gruposUep.cambiar}: ${x.eq.nombre}`} testID="parrilla-cambiar"><Text style={e.cambiarTexto}>{t.gruposUep.cambiar}</Text></Pressable>}
    </Vidrio>
  );
}

const e = StyleSheet.create({
  caja: { borderRadius: radio.tarjeta, paddingVertical: 12, paddingHorizontal: 10 },
  cabeza: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingHorizontal: 4, paddingBottom: 10 },
  pregunta: { flexShrink: 1, fontFamily: fuente.titulo, fontSize: 18, letterSpacing: -0.4, color: color.tinta },
  arriba: { gap: 10, paddingBottom: 10 },
  fila: { flexDirection: "row", alignItems: "center", gap: 12 },
  texto: { flex: 1, minWidth: 0, gap: 1 },
  titulo: { fontFamily: fuente.titulo, fontSize: 18, letterSpacing: -0.4, color: color.tinta },
  tituloChico: { fontFamily: fuente.titulo, fontSize: 17, letterSpacing: -0.3, color: color.tinta },
  detalle: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  datos: { flexDirection: "row", alignItems: "center", gap: 6 },
  forma: { flexDirection: "row", gap: 3 },
  punto: { width: 6, height: 6, borderRadius: 3 },
  aviso: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, textAlign: "center", paddingBottom: 8 },
  rejilla: { gap: 6 },
  par: { flexDirection: "row", gap: 6 },
  partido: { flex: 1, minWidth: 0, flexDirection: "row", padding: 2, borderRadius: 16, borderWidth: 1, borderColor: color.linea, backgroundColor: color.fondo },
  hueco: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: "transparent", padding: 2 },
  celda: { flex: 1, minWidth: 0, minHeight: 60, borderRadius: 13, borderWidth: 1.5, borderColor: "transparent", justifyContent: "center" },
  celdaOn: { borderColor: color.magenta, backgroundColor: "#FDEAF4" },
  celdaDentro: { alignItems: "center" },
  apagada: { opacity: 0.35 },
  abrev: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta },
  candado: { position: "absolute", top: 1, left: 1, width: 18, height: 18, borderRadius: 9, backgroundColor: "#1B1530", alignItems: "center", justifyContent: "center" },
  copiar: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, marginTop: 8, paddingHorizontal: 14, borderRadius: radio.boton, backgroundColor: color.velo },
  copiarTexto: { flex: 1, fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta },
  copiarEquipo: { flexShrink: 1, fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta },
  renglon: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: radio.tarjeta, paddingVertical: 10, paddingHorizontal: 12, minHeight: 64 },
  cargando: { flex: 1, alignItems: "center" },
  cambiar: { height: 44, paddingHorizontal: 14, borderRadius: radio.boton, backgroundColor: color.velo, justifyContent: "center" },
  cambiarTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta },
});
