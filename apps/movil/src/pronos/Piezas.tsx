/**
 * Pronos · las piezas de la variante A (el duelo).
 *   Duelo         → la temporada: tus puntos contra los suyos, jornadas ganadas y racha.
 *   TarjetaPartido → media anchura: tu marcador (lima) | el suyo (tinta); el real
 *                   arriba, con la hora o el minuto. Lo de Pronos se abre cuando el
 *                   partido empieza: antes, candado.
 *   RejillaPartidos → las tarjetas de dos en dos, para que los retos queden cerca.
 *   Retos         → los retos de quiniela con su avance y sus Chispas, y «De visita»
 *                   (Último en pie) en su propio grupo, con la prenda de tu equipo.
 *   Resumen       → lo que Pronos escribe al cerrar la jornada.
 */
import { calificar, dueloDe, marchaDeVisita, seLoLleva } from "@jaffett23/reglas";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { EnVivo } from "@/liga/EnVivo";
import { textoDiaCorto, textoHora } from "@/liga/fechas";
import { Chispa } from "@/ui/Chispa";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Blobatar } from "@/ui/Blobatar";
import { Prenda } from "@/ui/Prenda";
import { Vidrio } from "@/ui/Vidrio";
import type { RetoUep } from "@/uep/datos";
import type { PartidoPronos, Pronos, Reto } from "./datos";

const NOCHE = "#14122B";

export function Duelo({ d, yo }: { d: Pronos; yo: string }) {
  const cuenta = dueloDe(d.temporada.jornadas);
  const jugadas = d.temporada.jornadas.length;
  const gano = d.temporada.mios > d.temporada.suyos, pierdo = d.temporada.mios < d.temporada.suyos;
  return (
    <Vidrio style={e.duelo}>
      <View testID="pronos-duelo" accessibilityLabel={`${t.pronos.temporada}: ${t.pronos.tu} ${d.temporada.mios}, Pronos ${d.temporada.suyos}`}>
        <Text style={e.liga}>{t.pronos.temporada} · {d.liga.nombre}</Text>
        <View style={e.marcador}>
          <View style={e.lado}>
            <Blobatar usuario={yo} tamano={44} />
            <Text style={e.nombre} numberOfLines={1}>{t.pronos.tu}</Text>
          </View>
          <View style={e.cifras}>
            <Text style={[e.cifra, gano && e.cifraMia]}>{d.temporada.mios}</Text>
            <Text style={e.guion}>–</Text>
            <Text style={[e.cifra, pierdo && e.cifraSuya]}>{d.temporada.suyos}</Text>
          </View>
          <View style={e.lado}>
            <Blobatar usuario="Pronos" esIa tamano={44} />
            <Text style={e.nombre} numberOfLines={1}>Pronos</Text>
          </View>
        </View>
        {jugadas > 0 ? (
          <View style={e.cuenta}>
            <Text style={e.tenue}><Text style={e.fuerte}>{cuenta.ganadas}</Text> {t.pronos.ganadas} · <Text style={e.fuerte}>{cuenta.empatadas}</Text> {t.pronos.empatadas} · <Text style={e.fuerte}>{cuenta.perdidas}</Text> {t.pronos.perdidas}</Text>
            {cuenta.racha && cuenta.racha.largo > 1 ? (
              <View style={[e.racha, cuenta.racha.de === "mia" ? e.rachaMia : e.rachaSuya]}>
                <Text style={[e.rachaTexto, cuenta.racha.de === "suya" && { color: "#fff" }]}>{cuenta.racha.de === "mia" ? t.pronos.rachaTuya : t.pronos.rachaSuya} {cuenta.racha.largo} {t.pronos.seguidas}</Text>
              </View>
            ) : null}
          </View>
        ) : <Text style={[e.tenue, { textAlign: "center" }]}>{d.pronos?.juega ? t.pronos.sinDuelo : t.pronos.aunNoJuega}</Text>}
      </View>
    </Vidrio>
  );
}

/** Los puntos de cada uno en un partido: lo calificado o, mientras se juega, lo que llevan. */
function puntosDe(p: PartidoPronos, local: number | null, visitante: number | null, guardados: number | null | undefined): number | null {
  if (guardados != null) return guardados;
  if (local == null || visitante == null || p.goles_local == null || p.goles_visitante == null) return null;
  if (p.estatus !== "en_curso" && p.estatus !== "final") return null;
  return calificar(p.goles_local, p.goles_visitante, local, visitante, p.penales).total;
}

function Candado() {
  return (
    <Svg width={15} height={15} viewBox="0 0 16 16" fill="none">
      <Rect x={3.2} y={7} width={9.6} height={6.6} rx={1.8} fill={color.tinta3} />
      <Path d="M5.4 7V5.2a2.600 2.600 0 0 1 5.200 0V7" stroke={color.tinta3} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

function Par({ a, b, tipo }: { a: number | null; b: number | null; tipo: "mio" | "suyo" }) {
  const vacio = a == null || b == null;
  const caja = [e.caja, tipo === "mio" ? e.cajaMia : e.cajaSuya, vacio && e.cajaVacia];
  const cifra = [e.cajaCifra, tipo === "suyo" && { color: "#fff" }, vacio && { color: "#6E8226" }];
  return (
    <View style={e.par}>
      <View style={caja}><Text style={cifra}>{vacio ? "·" : a}</Text></View>
      <View style={caja}><Text style={cifra}>{vacio ? "·" : b}</Text></View>
    </View>
  );
}

/**
 * Un partido en media anchura, para ir de dos en dos. Arriba los equipos; en
 * medio el estado (hora, minuto o marcador real); abajo tu marcador y el de
 * Pronos, y la columna de quien se lo llevó queda enmarcada. La razón de
 * Pronos se lee en la ficha, al tocar.
 */
export function TarjetaPartido({ p, deporte, alAbrir }: { p: PartidoPronos; deporte: string; alAbrir: () => void }) {
  const vivo = p.estatus === "en_curso", final = p.estatus === "final";
  const mios = puntosDe(p, p.mi_local, p.mi_visitante, p.puntos);
  const suyos = p.pronos ? puntosDe(p, p.pronos.local, p.pronos.visitante, p.pronos.puntos) : null;
  const quien = final ? seLoLleva(mios, suyos) : null;
  const sinLlenar = p.mi_local == null;
  const abierto = p.estatus === "programado" || p.estatus === "pospuesto";
  const real = p.goles_local != null && (vivo || final) ? `${p.goles_local}–${p.goles_visitante}` : null;
  const veredicto = quien === "yo" ? t.pronos.teLoLlevas : quien === "pronos" ? t.pronos.seLoLleva : quien ? t.pronos.parejos : "";
  return (
    <Pressable onPress={alAbrir} style={({ pressed }) => [e.tarjeta, pressed && { opacity: 0.6 }]} accessibilityRole="button" testID={`pronos-partido-${p.partido_id}`}
      accessibilityLabel={`${p.local_nombre} ${p.visitante_nombre}${real ? ` ${real}` : ""}. ${t.pronos.tu}: ${sinLlenar ? t.pronos.sinLlenar : `${p.mi_local}–${p.mi_visitante}`}. Pronos: ${p.pronos ? `${p.pronos.local}–${p.pronos.visitante}` : p.pronos_lleno ? t.pronos.yaLleno : abierto ? t.pronos.noHaLlenado : t.pronos.noJugo}. ${veredicto}`}>
      <View style={e.equipos}>
        <Prenda deporte={deporte} c1={p.local_color1} c2={p.local_color2} patron={p.local_patron} tamano={16} />
        <Text style={e.equiposTexto} numberOfLines={1}>{p.local} · {p.visitante}</Text>
        <Prenda deporte={deporte} c1={p.visitante_color1} c2={p.visitante_color2} patron={p.visitante_patron} tamano={16} />
      </View>
      <View style={e.estado}>
        {vivo ? <><EnVivo minuto={p.minuto} />{real ? <Text style={[e.realTexto, { color: color.magentaTinta }]}>{real}</Text> : null}</>
          : final ? <Text style={e.realTexto}>{real ?? t.pronos.corto.final}</Text>
          : <Text style={e.tenue}>{textoDiaCorto(p.inicia_en)} {textoHora(p.inicia_en)}</Text>}
      </View>
      <View style={e.dos}>
        <View style={[e.columna, quien === "yo" && e.gana]}>
          <Par a={p.mi_local} b={p.mi_visitante} tipo="mio" />
          <Text style={[e.pie, sinLlenar && abierto && e.pieLlenar]} numberOfLines={1}>{sinLlenar ? (abierto ? t.pronos.llenar : t.pronos.sinLlenar) : mios != null ? `+${mios}` : t.pronos.tu}</Text>
        </View>
        <View style={[e.columna, quien === "pronos" && e.gana]}>
          {p.pronos ? <Par a={p.pronos.local} b={p.pronos.visitante} tipo="suyo" />
            : p.pronos_lleno ? <View style={e.cerrado} testID={`candado-${p.partido_id}`}><Candado /></View>
            : <View style={e.cerrado}><Text style={e.cerradoTexto}>—</Text></View>}
          <Text style={e.pie} numberOfLines={1}>{p.pronos ? (suyos != null ? `+${suyos}` : "Pronos") : p.pronos_lleno ? t.pronos.corto.yaLleno : abierto ? t.pronos.corto.noHaLlenado : t.pronos.corto.noJugo}</Text>
        </View>
      </View>
    </Pressable>
  );
}

/** Los partidos de la jornada de dos en dos, en un solo vidrio con sus líneas. */
export function RejillaPartidos({ partidos, deporte, alAbrir }: { partidos: PartidoPronos[]; deporte: string; alAbrir: (id: number) => void }) {
  const filas: [PartidoPronos, PartidoPronos | undefined][] = [];
  for (let i = 0; i < partidos.length; i += 2) filas.push([partidos[i]!, partidos[i + 1]]);
  return (
    <Vidrio style={e.rejilla}>
      <View testID="pronos-partidos">
        {filas.map(([a, b], i) => (
          <View key={a.partido_id} style={[e.renglon, i > 0 && e.linea]}>
            <View style={e.celda}><TarjetaPartido p={a} deporte={deporte} alAbrir={() => alAbrir(a.partido_id)} /></View>
            <View style={e.divisor} />
            <View style={e.celda}>{b ? <TarjetaPartido p={b} deporte={deporte} alAbrir={() => alAbrir(b.partido_id)} /> : null}</View>
          </View>
        ))}
      </View>
    </Vidrio>
  );
}

/** El marcador de la jornada: lo que lleva cada quien con lo ya abierto. */
export function CintaJornada({ d }: { d: Pronos }) {
  let mios = 0, suyos = 0, hay = false;
  for (const p of d.partidos) {
    const a = puntosDe(p, p.mi_local, p.mi_visitante, p.puntos), b = p.pronos ? puntosDe(p, p.pronos.local, p.pronos.visitante, p.pronos.puntos) : null;
    if (a != null || b != null) hay = true;
    mios += a ?? 0; suyos += b ?? 0;
  }
  if (!hay) return null;
  const cerrada = d.jornada?.cerrada;
  const titulo = cerrada ? (mios > suyos ? t.pronos.jornadaTuya : mios < suyos ? t.pronos.jornadaSuya : t.pronos.jornadaPareja) : d.jornada?.nombre ?? "";
  return (
    <View style={[e.cinta, cerrada && mios > suyos && e.cintaMia, cerrada && mios < suyos && e.cintaSuya]} testID="pronos-cinta">
      <Text style={[e.cintaTitulo, cerrada && mios < suyos && { color: "#fff" }]}>{titulo}</Text>
      <Text style={[e.cintaCifras, cerrada && mios < suyos && { color: "#fff" }]}>{t.pronos.tu} {mios} · Pronos {suyos}</Text>
    </View>
  );
}

type EstadoReto = "abierto" | "logrado" | "perdido";

/** La Chispa con el monto; al cerrarse, «Cobrado» o «No logrado». */
function Premio({ monedas, estado }: { monedas: number; estado: EstadoReto }) {
  return (
    <View style={[e.premio, estado === "logrado" && e.premioCobrado]}>
      <Chispa tono={estado === "logrado" ? "#fff" : color.limaTinta} />
      <Text style={[e.premioTexto, estado === "logrado" && { color: "#fff" }]}>{monedas}</Text>
      {estado !== "abierto" ? <Text style={[e.premioEstado, estado === "logrado" && { color: "#fff" }]}>{estado === "logrado" ? t.pronos.cobrado : t.pronos.perdido}</Text> : null}
    </View>
  );
}

function Corazon({ tamano = 12 }: { tamano?: number }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 16 16">
      <Path d="M8 14.2 2.4 8.7A3.4 3.4 0 0 1 8 4a3.4 3.4 0 0 1 5.6 4.7Z" fill={color.rojo} />
    </Svg>
  );
}

/**
 * Los retos de la jornada (variante B del artefacto 42, 7 dic 2026): los de quiniela en su
 * lista y, si la liga tiene Último en pie en esta jornada, «De visita» en un grupo aparte, con
 * la prenda de tu equipo. Un tipo que la app no conoce no se enseña.
 */
export function Retos({ retos, uep, deporte, alAbrirUep }: { retos: Reto[]; uep?: RetoUep | null; deporte: string; alAbrirUep?: (liga: string) => void }) {
  const conocidos = retos.filter((r) => r.tipo in t.pronos.reto);
  if (!conocidos.length && !uep) return null;
  return (
    <View style={e.grupo} testID="pronos-retos">
      {conocidos.length ? (
        <>
          <Text style={e.rotulo}>{uep ? t.pronos.quiniela : t.pronos.retos}</Text>
          <Vidrio style={e.lista}>
            {conocidos.map((r, i) => {
              const texto = t.pronos.reto[r.tipo];
              const conBarra = r.estado === "abierto" && r.avance != null && r.meta != null && r.meta > 0 && r.tipo !== "ganale";
              return (
                <View key={r.tipo} style={[e.reto, i > 0 && e.linea, r.estado === "perdido" && { opacity: 0.55 }]} testID={`reto-${r.tipo}`}>
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <Text style={[e.retoTitulo, r.estado === "perdido" && e.tachado]}>{texto.titulo}</Text>
                    <Text style={e.tenue}>{texto.nota}</Text>
                    {conBarra ? (
                      <View style={e.avance}>
                        <View style={e.barra}><View style={[e.barraLlena, { width: `${Math.min(100, (r.avance! / r.meta!) * 100)}%` }]} /></View>
                        <Text style={e.avanceTexto}>{Math.min(r.avance!, r.meta!)}/{r.meta}</Text>
                      </View>
                    ) : r.estado === "abierto" && r.tipo === "ganale" && r.avance != null && r.meta != null
                      ? <Text style={e.avanceTexto}>{t.pronos.vas} {r.avance} · Pronos {t.pronos.va} {r.meta}</Text> : null}
                  </View>
                  <Premio monedas={r.monedas} estado={r.estado} />
                </View>
              );
            })}
          </Vidrio>
        </>
      ) : null}
      {uep ? (
        <>
          <View style={e.grupoUep}>
            <Corazon />
            <Text style={[e.rotulo, { paddingHorizontal: 0 }]}>{t.pronos.ultimoEnPie}</Text>
            <Text style={e.grupoNota} numberOfLines={1}>{uep.liga_nombre} · {uep.jornada.nombre}</Text>
          </View>
          <Vidrio style={e.lista}>
            <FilaDeVisita r={uep} deporte={deporte} alTocar={alAbrirUep ? () => alAbrirUep(uep.liga) : undefined} />
          </Vidrio>
        </>
      ) : null}
    </View>
  );
}

/** «De visita»: tu equipo (o el hueco), cómo va y las Chispas. Tocarla abre la liga en Último en pie. */
function FilaDeVisita({ r, deporte, alTocar }: { r: RetoUep; deporte: string; alTocar?: () => void }) {
  const el = r.eleccion;
  const marcha = el?.de_visita && el.estatus === "en_curso" && r.estado === "abierto" ? marchaDeVisita(el.mios, el.suyos) : null;
  // El marcador va local–visitante, como en todas partes.
  const marcador = el && el.mios != null && el.suyos != null ? (el.de_visita ? `${el.suyos}–${el.mios}` : `${el.mios}–${el.suyos}`) : "";
  const v = t.pronos.visita;
  const nota = !el ? (r.estado === "perdido" ? v.sinElegir : t.pronos.reto.de_visita.nota)
    : !el.de_visita ? `${el.nombre} ${v.enCasa}`
    : el.estatus === "en_curso" ? `${el.nombre}, ${v.deVisita} · ${el.minuto ? `${el.minuto}′ ` : ""}${marcador}`
    : el.estatus === "final" && marcador ? `${el.nombre} ${r.estado === "logrado" ? v.gano : el.mios! < el.suyos! ? v.perdio : v.empato} ${marcador}`
    : `${el.nombre}, ${v.deVisita}`;
  const tono = marcha === "gana" ? color.verde : marcha === "empata" ? color.ambarTinta : color.rojoTinta;
  return (
    <Pressable onPress={alTocar} disabled={!alTocar} accessibilityRole="link" accessibilityLabel={`${t.pronos.reto.de_visita.titulo}. ${nota}`}
      style={({ pressed }) => [e.reto, r.estado === "perdido" && { opacity: 0.55 }, pressed && { opacity: 0.7 }]} testID="reto-de_visita">
      {el ? <Prenda deporte={deporte} c1={el.c1} c2={el.c2} patron={el.patron} tamano={26} /> : <View style={e.hueco} />}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={[e.retoTitulo, r.estado === "perdido" && e.tachado]}>{t.pronos.reto.de_visita.titulo}</Text>
        <Text style={e.tenue}>{nota}</Text>
        {marcha ? (
          <View style={e.marcha}><View style={[e.marchaPunto, { backgroundColor: tono }]} /><Text style={[e.marchaTexto, { color: tono }]}>{v[marcha]}</Text></View>
        ) : null}
      </View>
      <Premio monedas={r.monedas} estado={r.estado} />
    </Pressable>
  );
}

export function Resumen({ r }: { r: NonNullable<Pronos["resumen"]> }) {
  return (
    <View style={e.resumen} testID="pronos-resumen">
      <View style={e.resumenCabeza}><Blobatar usuario="Pronos" esIa tamano={26} /><Text style={e.resumenRotulo}>{t.pronos.resumen}</Text></View>
      <Text style={e.resumenTitulo}>{r.titulo}</Text>
      <Text style={e.resumenCuerpo}>{r.cuerpo}</Text>
    </View>
  );
}

const e = StyleSheet.create({
  duelo: { padding: 16, borderRadius: 24 },
  liga: { fontFamily: fuente.textoNegro, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta2, textAlign: "center" },
  marcador: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginVertical: 10 },
  lado: { width: 76, alignItems: "center", gap: 4 },
  nombre: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  cifras: { flexDirection: "row", alignItems: "center", gap: 8 },
  cifra: { minWidth: 56, textAlign: "center", fontFamily: fuente.titulo, fontSize: 42, lineHeight: 46, color: color.tinta, letterSpacing: -1.2, fontVariant: ["tabular-nums"] },
  cifraMia: { color: "#3F5A0B" }, cifraSuya: { color: NOCHE },
  guion: { fontFamily: fuente.titulo, fontSize: 24, color: color.tinta3 },
  cuenta: { alignItems: "center", gap: 6 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  fuerte: { fontFamily: fuente.textoNegro, color: color.tinta },
  racha: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radio.pildora },
  rachaMia: { backgroundColor: color.lima }, rachaSuya: { backgroundColor: NOCHE },
  rachaTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.limaTinta },
  rejilla: { borderRadius: 20 },
  renglon: { flexDirection: "row", alignItems: "stretch" },
  celda: { flex: 1, minWidth: 0 },
  divisor: { width: 1, marginVertical: 10, backgroundColor: color.linea },
  tarjeta: { flex: 1, paddingVertical: 9, paddingHorizontal: 8, gap: 5 },
  equipos: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  equiposTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta, flexShrink: 1 },
  estado: { minHeight: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  dos: { flexDirection: "row", alignItems: "stretch", gap: 4 },
  columna: { flex: 1, minWidth: 0, alignItems: "center", gap: 3, paddingVertical: 5, borderRadius: 12, borderWidth: 1.5, borderColor: "transparent" },
  gana: { borderColor: color.tinta, backgroundColor: "rgba(255,255,255,0.7)" },
  par: { flexDirection: "row", gap: 3 },
  caja: { minWidth: 26, height: 28, paddingHorizontal: 3, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  cajaMia: { backgroundColor: color.lima }, cajaSuya: { backgroundColor: NOCHE },
  cajaVacia: { backgroundColor: "#F4FBD9", borderWidth: 1.5, borderStyle: "dashed", borderColor: "#A9C24A" },
  cajaCifra: { fontFamily: fuente.titulo, fontSize: 15, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  pie: { fontFamily: fuente.textoNegro, fontSize: 10, color: color.tinta2 },
  pieLlenar: { color: "#3F5A0B" },
  realTexto: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta, fontVariant: ["tabular-nums"] },
  cerrado: { height: 28, minWidth: 55, flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: color.velo },
  cerradoTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta2, fontVariant: ["tabular-nums"] },
  cinta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingHorizontal: 14, minHeight: 44, borderRadius: 16, backgroundColor: color.velo },
  cintaMia: { backgroundColor: color.lima }, cintaSuya: { backgroundColor: NOCHE },
  cintaTitulo: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta, flexShrink: 1 },
  cintaCifras: { fontFamily: fuente.titulo, fontSize: 14, color: color.tinta, fontVariant: ["tabular-nums"] },
  grupo: { gap: 8 },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta, paddingHorizontal: 6 },
  lista: { borderRadius: 20, paddingHorizontal: 4 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  reto: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 10 },
  retoTitulo: { fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta },
  tachado: { textDecorationLine: "line-through" },
  avance: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  barra: { flex: 1, height: 6, borderRadius: 3, backgroundColor: color.velo, overflow: "hidden" },
  barraLlena: { height: 6, borderRadius: 3, backgroundColor: color.limaTinta },
  avanceTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta2, fontVariant: ["tabular-nums"] },
  grupoUep: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 6, marginTop: 4 },
  grupoNota: { marginLeft: "auto", fontFamily: fuente.textoFuerte, fontSize: 11, color: color.tinta3, flexShrink: 1 },
  hueco: { width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, borderStyle: "dashed", borderColor: color.tinta3 },
  marcha: { flexDirection: "row", alignItems: "center", gap: 5 },
  marchaPunto: { width: 7, height: 7, borderRadius: 4 },
  marchaTexto: { fontFamily: fuente.textoNegro, fontSize: 11 },
  premio: { minWidth: 62, alignItems: "center", gap: 1, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 14, backgroundColor: color.lima },
  premioCobrado: { backgroundColor: color.verde },
  premioTexto: { fontFamily: fuente.titulo, fontSize: 16, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  premioEstado: { fontFamily: fuente.textoNegro, fontSize: 9, color: color.limaTinta },
  resumen: { padding: 16, borderRadius: 22, backgroundColor: NOCHE, gap: 8 },
  resumenCabeza: { flexDirection: "row", alignItems: "center", gap: 8 },
  resumenRotulo: { fontFamily: fuente.textoNegro, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: color.lima },
  resumenTitulo: { fontFamily: fuente.titulo, fontSize: 19, lineHeight: 23, color: "#fff", letterSpacing: -0.3 },
  resumenCuerpo: { fontFamily: fuente.texto, fontSize: 13.5, lineHeight: 19.5, color: "rgba(255,255,255,0.86)" },
});
