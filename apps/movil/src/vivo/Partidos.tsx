/**
 * En vivo · los partidos.
 *   Escenario  → un partido grande a la vez: el marcador real y debajo «Tú» en
 *                lima, cifra bajo cifra; la probabilidad de antes del partido,
 *                mi puesto en vivo en mi grupo y lo último que pasó.
 *   Fichas     → la tira para saltar entre los partidos en juego.
 *   FilaHoy    → un partido por empezar o terminado, con «Tú» igual de visible.
 *   Siguiente  → la cuenta atrás cuando no hay nada en juego.
 * Los puntos salen del motor de reglas: lo asegurado, lo que sigue vivo y lo perdido.
 */
import { contarPuntos, estadoMarcador, estadoResultado, type Estado, marchaEleccion } from "@jaffett23/reglas";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Anotaciones, Datos, Estadisticas, Eventos } from "@/liga/DetallePartido";
import { EnVivo } from "@/liga/EnVivo";
import { textoDia, textoHora } from "@/liga/fechas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { useNombre } from "@/persona/datos";
import { Cara } from "@/persona/Persona";
import { Blobatar } from "@/ui/Blobatar";
import { Prenda } from "@/ui/Prenda";
import { restante, useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import Svg, { Path } from "react-native-svg";
import type { GrupoVivo, PartidoVivo } from "./datos";

const conMarcador = (p: PartidoVivo) => p.goles_local != null && p.goles_visitante != null;
const tengo = (p: PartidoVivo) => p.mi_local != null && p.mi_visitante != null;

/** Los tres puntos del partido: local, visitante y resultado. */
export function estadosDe(p: PartidoVivo): Estado[] {
  const final = p.estatus === "final";
  const cierra = (e: Estado): Estado => (final && e === "vivo" ? "perdido" : e);
  return [
    cierra(estadoMarcador(p.goles_local, p.mi_local)),
    cierra(estadoMarcador(p.goles_visitante, p.mi_visitante)),
    estadoResultado(p.goles_local, p.goles_visitante, p.mi_local, p.mi_visitante, final, p.penales),
  ];
}

/** «Tú»: las dos casillas en lima. Sin llenar, punteadas. */
export function Tu({ p, chico }: { p: PartidoVivo; chico?: boolean }) {
  const lleno = tengo(p);
  // Con marcadores de dos cifras (NFL) la casilla se ensancha, igual que la cifra real de arriba.
  const ancha = !chico && p.marcador_max > 20;
  const caja = [e.tuCaja, chico && e.tuCajaChica, ancha && e.tuCajaAncha, !lleno && e.tuVacia];
  const cifra = [e.tuCifra, chico && e.tuCifraChica, !lleno && e.tuCifraVacia];
  return (
    <View style={e.tu} accessibilityLabel={lleno ? `${t.vivo.tu} ${p.mi_local}–${p.mi_visitante}` : `${t.vivo.tu}: ${t.vivo.sinLlenar}`} testID={`tu-${p.partido_id}`}>
      <View style={caja}><Text style={cifra}>{lleno ? p.mi_local : "·"}</Text></View>
      <Text style={[e.tuRotulo, chico && e.tuRotuloChico]}>{t.vivo.tu}</Text>
      <View style={caja}><Text style={cifra}>{lleno ? p.mi_visitante : "·"}</Text></View>
    </View>
  );
}

function PuntosVivo({ p }: { p: PartidoVivo }) {
  if (!tengo(p)) return <Text style={e.tenue}>{t.vivo.noLlenaste}</Text>;
  const estados = estadosDe(p), c = contarPuntos(estados), final = p.estatus === "final";
  // En juego, el resultado cuenta si hoy coincide: es lo que llevas, aunque pueda perderse.
  const llevaResultado = !final && conMarcador(p) && Math.sign(p.goles_local! - p.goles_visitante!) === Math.sign(p.mi_local! - p.mi_visitante!);
  const llevas = final ? p.puntos ?? c.asegurados : c.asegurados + (llevaResultado ? 1 : 0);
  return (
    <View style={e.puntos}>
      <View style={e.luces}>
        {estados.map((x, i) => {
          const si = x === "logrado" || (i === 2 && llevaResultado);
          return <View key={i} style={[e.luz, si && e.luzSi, x === "perdido" && e.luzNo]} />;
        })}
      </View>
      <Text style={e.puntosTexto}>
        {final ? t.vivo.ganaste : t.vivo.llevas} <Text style={e.fuerte}>{llevas}</Text> {t.vivo.de3}{!final && c.enJuego > llevas ? ` · ${c.enJuego} ${t.vivo.posibles}` : ""}
      </Text>
    </View>
  );
}

function Uep({ p }: { p: PartidoVivo }) {
  if (!p.uep) return null;
  const mios = p.uep === "local" ? p.goles_local : p.goles_visitante, suyos = p.uep === "local" ? p.goles_visitante : p.goles_local;
  const marcha = marchaEleccion({ estatus: p.estatus, mios, suyos });
  const empata = p.estatus === "en_curso" && mios != null && mios === suyos;
  const [texto, fondo, tinta] = p.estatus !== "en_curso" ? [t.vivo.uepJuega, color.velo, color.tinta2]
    : marcha === "va_ganando" ? [t.vivo.uepGana, "#DDF3E6", "#0E6B39"]
    : empata ? [t.vivo.uepEmpata, "#FCEFCB", "#7A5200"]
    : [t.vivo.uepPierde, "#FDE7E8", color.rojoTinta];
  return (
    <View style={[e.uep, { backgroundColor: fondo }]} testID={`uep-${p.partido_id}`}>
      <Text style={[e.uepCorazon, { color: tinta }]}>♥</Text>
      <Text style={[e.uepTexto, { color: tinta }]}>{texto} · {p.uep === "local" ? p.local : p.visitante}</Text>
    </View>
  );
}

function Probabilidad({ p }: { p: PartidoVivo }) {
  const pr = p.detalle?.prediccion;
  if (!pr) return null;
  const tramo = (n: number, fondo: string) => (n > 0 ? <View style={{ flex: n, backgroundColor: fondo }} /> : null);
  return (
    <View style={e.prob} testID="vivo-probabilidad" accessibilityLabel={`${t.vivo.probabilidad}, ${t.vivo.antesDelPartido}: ${p.local} ${pr.local}%, ${t.vivo.empate} ${pr.empate}%, ${p.visitante} ${pr.visitante}%`}>
      <View style={e.entre}><Text style={e.rotulo}>{t.vivo.probabilidad}</Text><Text style={e.tenue}>{t.vivo.antesDelPartido}</Text></View>
      <View style={e.barra}>{tramo(pr.local, color.azul)}{tramo(pr.empate, color.tinta3)}{tramo(pr.visitante, color.magenta)}</View>
      <View style={e.entre}>
        <Text style={e.tenue}>{p.local} <Text style={e.fuerte}>{pr.local}%</Text></Text>
        <Text style={e.tenue}>{t.vivo.empate} <Text style={e.fuerte}>{pr.empate}%</Text></Text>
        <Text style={e.tenue}>{p.visitante} <Text style={e.fuerte}>{pr.visitante}%</Text></Text>
      </View>
    </View>
  );
}

function FranjaGrupo({ g, alAbrir }: { g: GrupoVivo; alAbrir: () => void }) {
  const cambio = g.antes - g.puesto;
  const nombre = useNombre();
  return (
    <Pressable onPress={alAbrir} style={e.grupo} accessibilityRole="button" accessibilityLabel={`${g.nombre}: ${t.vivo.puesto} ${g.puesto}`} testID="vivo-grupo">
      <View style={e.entre}>
        <Text style={e.rotulo} numberOfLines={1}>{g.nombre}</Text>
        <Text style={[e.cambio, cambio > 0 && { color: "#0E6B39" }, cambio < 0 && { color: color.rojoTinta }]}>
          {cambio > 0 ? `▲ ${t.vivo.subes} ${cambio}` : cambio < 0 ? `▼ ${t.vivo.bajas} ${-cambio}` : t.vivo.igual}
        </Text>
      </View>
      {g.cerca.map((c) => (
        <View key={c.usuario} style={[e.cerca, c.soy_yo && e.cercaYo]}>
          <Text style={[e.cercaPuesto, c.soy_yo && e.cercaTextoYo]}>{c.puesto}</Text>
          <Cara usuario={c.usuario} semilla={c.semilla} esIa={c.es_ia} tamano={20} sinToque />
          <Text style={[e.cercaNombre, c.soy_yo && e.cercaTextoYo]} numberOfLines={1}>{nombre(c.usuario)}</Text>
          {c.vivo > 0 ? <Text style={e.cercaVivo}>+{c.vivo}</Text> : null}
          <Text style={[e.cercaTotal, c.soy_yo && e.cercaTextoYo]}>{c.total}</Text>
        </View>
      ))}
    </Pressable>
  );
}

export function Fichas({ partidos, elegido, alElegir }: { partidos: PartidoVivo[]; elegido: number; alElegir: (id: number) => void }) {
  if (partidos.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.fichas} accessibilityRole="tablist">
      {partidos.map((p) => {
        const si = p.partido_id === elegido;
        return (
          <Pressable key={p.partido_id} onPress={() => alElegir(p.partido_id)} style={[e.ficha, si && e.fichaSi]} accessibilityRole="tab" accessibilityState={{ selected: si }} testID={`ficha-${p.partido_id}`}>
            <Text style={[e.fichaTexto, si && e.fichaTextoSi]}>{p.local} {p.goles_local ?? 0}–{p.goles_visitante ?? 0} {p.visitante}</Text>
            {p.uep ? <Text style={[e.fichaCorazon, si && e.fichaTextoSi]}>♥</Text> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Escenario({ p, grupo, alAbrir, alGrupo }: { p: PartidoVivo; grupo: GrupoVivo | undefined; alAbrir: () => void; alGrupo: (id: string) => void }) {
  const d = p.detalle, nfl = p.deporte !== "futbol", ancha = p.marcador_max > 20;
  const equipo = (nombre: string, c1: string | null, c2: string | null, patron: string | null) => (
    <View style={e.equipo}>
      <Prenda deporte={p.deporte} c1={c1} c2={c2} patron={patron} tamano={44} />
      <Text style={e.equipoNombre} numberOfLines={2}>{nombre}</Text>
    </View>
  );
  const hayEventos = nfl ? (d?.anotaciones?.length ?? 0) > 0 : (d?.eventos?.length ?? 0) > 0;
  return (
    <Vidrio style={e.escenario}>
      <View testID={`escenario-${p.partido_id}`} style={e.columna}>
        <View style={e.entre}><Text style={e.liga}>{p.liga}</Text><EnVivo minuto={p.minuto} /></View>
        <Pressable onPress={alAbrir} accessibilityRole="button" accessibilityLabel={`${p.local_nombre} ${p.goles_local ?? 0}, ${p.visitante_nombre} ${p.goles_visitante ?? 0}. ${t.vivo.verPartido}`} testID="escenario-abrir">
          <View style={e.duelo}>
            {equipo(p.local_nombre, p.local_color1, p.local_color2, p.local_patron)}
            <View style={e.centro}>
              <View style={e.real}>
                <Text style={[e.realCifra, ancha && e.realCifraAncha]}>{p.goles_local ?? 0}</Text>
                <Text style={e.realGuion}>–</Text>
                <Text style={[e.realCifra, ancha && e.realCifraAncha]}>{p.goles_visitante ?? 0}</Text>
              </View>
              <Tu p={p} />
            </View>
            {equipo(p.visitante_nombre, p.visitante_color1, p.visitante_color2, p.visitante_patron)}
          </View>
        </Pressable>
        <PuntosVivo p={p} />
        <Uep p={p} />
        <Probabilidad p={p} />
        {grupo ? <FranjaGrupo g={grupo} alAbrir={() => alGrupo(grupo.id)} /> : null}
        {hayEventos
          ? nfl ? <Anotaciones anotaciones={(d!.anotaciones ?? []).slice(-5)} p={p} deporte={p.deporte} /> : <Eventos eventos={(d!.eventos ?? []).slice(-6)} p={p} deporte={p.deporte} vivo />
          : <Text style={e.tenue}>{t.vivo.sinEventos}</Text>}
        {nfl ? (d?.datos?.length ? <Datos datos={d.datos.slice(0, 3)} p={p} /> : null) : (d?.estadisticas?.length ? <Estadisticas estadisticas={d.estadisticas.slice(0, 3)} p={p} /> : null)}
        <Pressable onPress={alAbrir} style={e.ver} accessibilityRole="button" testID="escenario-ver"><Text style={e.verTexto}>{t.vivo.verPartido}</Text></Pressable>
      </View>
    </Vidrio>
  );
}

/** Lo que sigue, con su cuenta atrás. */
export function Siguiente({ p, alAbrir }: { p: PartidoVivo; alAbrir: () => void }) {
  const ahora = useAhora();
  const ms = new Date(p.inicia_en).getTime() - ahora;
  return (
    <Vidrio style={e.escenario}>
      <Pressable onPress={alAbrir} accessibilityRole="button" testID="vivo-siguiente" style={e.columna}>
        <View style={e.entre}><Text style={e.liga}>{t.vivo.siguiente} · {p.liga}</Text><Text style={e.tenue}>{textoDia(p.inicia_en)} · {textoHora(p.inicia_en)}</Text></View>
        <View style={e.duelo}>
          <View style={e.equipo}><Prenda deporte={p.deporte} c1={p.local_color1} c2={p.local_color2} patron={p.local_patron} tamano={44} /><Text style={e.equipoNombre} numberOfLines={2}>{p.local_nombre}</Text></View>
          <View style={e.centro}>
            {/* Pasada la hora sin que el proveedor lo marque en juego, no se enseña un 00:00:00 congelado. */}
            <Text style={e.tenue}>{ms > 0 ? t.vivo.empiezaEn : t.vivo.porEmpezar}</Text>
            {ms > 0 ? <Text style={e.cuenta}>{restante(ms)}</Text> : <Text style={e.silbatazo}>{t.vivo.silbatazo}</Text>}
            <Tu p={p} />
          </View>
          <View style={e.equipo}><Prenda deporte={p.deporte} c1={p.visitante_color1} c2={p.visitante_color2} patron={p.visitante_patron} tamano={44} /><Text style={e.equipoNombre} numberOfLines={2}>{p.visitante_nombre}</Text></View>
        </View>
        {!tengo(p) ? <View style={e.llenar}><Text style={e.llenarTexto}>{t.vivo.llenar}</Text></View> : null}
        <Uep p={p} />
      </Pressable>
    </Vidrio>
  );
}

export function FilaHoy({ p, alAbrir, mio }: { p: PartidoVivo; alAbrir: () => void; mio?: boolean }) {
  const final = p.estatus === "final";
  return (
    <Pressable onPress={alAbrir} style={e.fila} accessibilityRole="button" testID={`hoy-${p.partido_id}`}>
      <View style={e.filaEquipos}>
        <View style={e.filaEquipo}><Prenda deporte={p.deporte} c1={p.local_color1} c2={p.local_color2} patron={p.local_patron} tamano={20} /><Text style={e.filaNombre} numberOfLines={1}>{p.local_nombre}</Text>{final ? <Text style={e.filaGoles}>{p.goles_local}</Text> : null}</View>
        <View style={e.filaEquipo}><Prenda deporte={p.deporte} c1={p.visitante_color1} c2={p.visitante_color2} patron={p.visitante_patron} tamano={20} /><Text style={e.filaNombre} numberOfLines={1}>{p.visitante_nombre}</Text>{final ? <Text style={e.filaGoles}>{p.goles_visitante}</Text> : null}</View>
        <View style={e.filaPie}>
          {mio ? <View style={e.mio} accessibilityLabel={t.vivo.deTusEquipos}><Svg width={9} height={9} viewBox="0 0 24 24"><Path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2 6.4 20.2l1.1-6.3L2.9 9.5l6.3-.9z" fill={color.limaTinta} /></Svg></View> : null}
          <Text style={e.tenue}>{p.liga} · {final ? t.vivo.final : `${textoDia(p.inicia_en)} ${textoHora(p.inicia_en)}`}{p.uep ? " · ♥" : ""}</Text>
        </View>
      </View>
      <View style={e.filaTu}>
        <Tu p={p} chico />
        {final && tengo(p) ? <Text style={e.filaPuntos}>+{p.puntos ?? contarPuntos(estadosDe(p)).asegurados}</Text> : !tengo(p) && !final ? <Text style={e.filaLlenar}>{t.vivo.llenar}</Text> : null}
      </View>
    </Pressable>
  );
}

const e = StyleSheet.create({
  escenario: { padding: 14, borderRadius: 24 },
  filaPie: { flexDirection: "row", alignItems: "center", gap: 5 },
  mio: { width: 15, height: 15, borderRadius: 8, backgroundColor: color.lima, alignItems: "center", justifyContent: "center" },
  columna: { gap: 12 },
  entre: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  liga: { fontFamily: fuente.textoNegro, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta2 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  fuerte: { fontFamily: fuente.textoNegro, color: color.tinta },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta, flexShrink: 1 },
  duelo: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 6 },
  equipo: { flex: 1, alignItems: "center", gap: 6, paddingTop: 4 },
  equipoNombre: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta, textAlign: "center" },
  centro: { alignItems: "center", gap: 6 },
  real: { flexDirection: "row", alignItems: "center", gap: 8 },
  realCifra: { width: 40, textAlign: "center", fontFamily: fuente.titulo, fontSize: 40, lineHeight: 44, color: color.tinta, letterSpacing: -1, fontVariant: ["tabular-nums"] },
  realCifraAncha: { width: 62, fontSize: 36 },
  realGuion: { width: 26, textAlign: "center", fontFamily: fuente.titulo, fontSize: 24, color: color.tinta3 },
  tu: { flexDirection: "row", alignItems: "center", gap: 0 },
  tuCaja: { width: 40, height: 36, borderRadius: 11, backgroundColor: color.lima, alignItems: "center", justifyContent: "center" },
  tuCajaAncha: { width: 62 },
  tuCajaChica: { width: 30, height: 28, borderRadius: 9 },
  tuVacia: { backgroundColor: "#F4FBD9", borderWidth: 1.5, borderStyle: "dashed", borderColor: "#A9C24A" },
  tuCifra: { fontFamily: fuente.titulo, fontSize: 21, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  tuCifraChica: { fontSize: 16 },
  tuCifraVacia: { color: "#6E8226" },
  tuRotulo: { width: 34, textAlign: "center", fontFamily: fuente.textoNegro, fontSize: 10, letterSpacing: 0.6, textTransform: "uppercase", color: color.limaTinta },
  tuRotuloChico: { width: 26, fontSize: 9 },
  puntos: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  luces: { flexDirection: "row", gap: 4 },
  luz: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: color.tinta3 },
  luzSi: { backgroundColor: color.limaTinta, borderColor: color.limaTinta },
  luzNo: { backgroundColor: color.velo, borderColor: "transparent" },
  puntosTexto: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta2 },
  uep: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: radio.pildora, alignSelf: "center" },
  uepCorazon: { fontSize: 12 },
  uepTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5 },
  prob: { gap: 5 },
  barra: { flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: color.velo },
  grupo: { gap: 3, padding: 10, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.7)", borderWidth: 1, borderColor: color.linea },
  cambio: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta2 },
  cerca: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 3, paddingHorizontal: 6, borderRadius: 10 },
  cercaYo: { backgroundColor: "#FDEAF4" },
  cercaPuesto: { width: 16, fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  cercaNombre: { flex: 1, fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta },
  cercaVivo: { fontFamily: fuente.textoNegro, fontSize: 11, color: "#0E6B39", fontVariant: ["tabular-nums"] },
  cercaTotal: { minWidth: 24, textAlign: "right", fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta, fontVariant: ["tabular-nums"] },
  cercaTextoYo: { color: color.magentaTinta },
  ver: { alignSelf: "center", paddingVertical: 8, paddingHorizontal: 14, minHeight: 36, justifyContent: "center" },
  verTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.magentaTinta },
  fichas: { gap: 6, paddingHorizontal: 2 },
  ficha: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, minHeight: 36, borderRadius: radio.pildora, backgroundColor: color.velo },
  fichaSi: { backgroundColor: color.tinta },
  fichaTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta, fontVariant: ["tabular-nums"] },
  fichaTextoSi: { color: "#fff" },
  fichaCorazon: { fontSize: 11, color: color.rojo },
  silbatazo: { fontFamily: fuente.titulo, fontSize: 17, color: color.tinta, letterSpacing: -0.3, textAlign: "center" },
  cuenta: { fontFamily: fuente.titulo, fontSize: 26, color: color.tinta, letterSpacing: -0.5, fontVariant: ["tabular-nums"] },
  llenar: { alignSelf: "center", paddingHorizontal: 16, minHeight: 40, justifyContent: "center", borderRadius: radio.pildora, backgroundColor: color.magenta },
  llenarTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: "#fff" },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
  filaEquipos: { flex: 1, minWidth: 0, gap: 4 },
  filaEquipo: { flexDirection: "row", alignItems: "center", gap: 7 },
  filaNombre: { flex: 1, fontFamily: fuente.textoFuerte, fontSize: 13.5, color: color.tinta },
  filaGoles: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, fontVariant: ["tabular-nums"] },
  filaTu: { alignItems: "center", gap: 4 },
  filaPuntos: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.limaTinta },
  filaLlenar: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: color.magentaTinta },
});
