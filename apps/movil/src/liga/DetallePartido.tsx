/**
 * El detalle de un partido dentro de la ficha: eventos, estadísticas,
 * alineaciones y enfrentamientos previos en el futbol; anotaciones por cuarto y
 * datos del partido en la NFL. Solo nombres y números: ni fotos ni escudos.
 */
import { traducirAnotacion, traducirTipoAnotacion } from "@jaffett23/reglas";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { color, fuente } from "@/tema";
import { idioma, t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import type { Alineacion, Anotacion, Dato, Estadistica, Evento, Partido, Previo } from "./datos";

type Equipos = { p: Partido; deporte: string };
const prenda = (p: Partido, deporte: string, local: boolean, tamano: number) => local
  ? <Prenda deporte={deporte} c1={p.local_color1} c2={p.local_color2} patron={p.local_patron} tamano={tamano} />
  : <Prenda deporte={deporte} c1={p.visitante_color1} c2={p.visitante_color2} patron={p.visitante_patron} tamano={tamano} />;

export function Titulo({ texto, nota }: { texto: string; nota?: string }) {
  return <View style={e.titulo}><Text style={e.rotulo}>{texto}</Text>{nota ? <Text style={e.tenue}>{nota}</Text> : null}</View>;
}
export function Vacio({ texto }: { texto: string }) {
  return <View style={e.vacio}><Text style={e.vacioTexto}>{texto}</Text></View>;
}

// ── Eventos ────────────────────────────────────────────────────────────────

function Icono({ tipo }: { tipo: Evento["tipo"] }) {
  if (tipo === "amarilla" || tipo === "roja") return <View style={[e.tarjeta, { backgroundColor: tipo === "roja" ? color.rojo : "#F5C518" }]} />;
  if (tipo === "cambio") return (
    <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
      <Path d="M3 5.5h9M9.5 3L12 5.500 9.500 8" stroke={color.verde} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M13 10.5H4M6.5 8L4 10.500 6.500 13" stroke={color.rojo} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
  if (tipo === "var") return <Text style={e.var}>VAR</Text>;
  const fallado = tipo === "penal_fallado";
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16">
      <Circle cx={8} cy={8} r={6.2} fill={fallado ? "none" : tipo === "autogol" ? color.rojo : color.tinta} stroke={fallado ? color.tinta3 : "none"} strokeWidth={1.6} />
      {fallado ? <Path d="M4 4l8 8" stroke={color.tinta3} strokeWidth={1.6} strokeLinecap="round" /> : <Circle cx={8} cy={8} r={2.2} fill="#fff" />}
    </Svg>
  );
}

const minuto = (ev: Evento) => (ev.x ? `${ev.m}+${ev.x}'` : `${ev.m}'`);
function notaDe(ev: Evento): string | null {
  if (ev.dt) return t.liga.cuerpoTecnico;
  if (ev.tipo === "cambio") return ev.jugador ? `${t.liga.sale} ${ev.jugador}` : null;
  if (ev.tipo === "autogol") return t.liga.autogol;
  if (ev.tipo === "penal") return t.liga.penal;
  if (ev.tipo === "penal_fallado") return t.liga.penalFallado;
  if (ev.tipo === "gol" && ev.otro) return `${t.liga.asistencia} ${ev.otro}`;
  return null;
}

export function Eventos({ eventos, p, deporte, vivo }: Equipos & { eventos: Evento[]; vivo: boolean }) {
  if (eventos.length === 0) return null;
  const goles = eventos.filter((x) => x.tipo === "gol" || x.tipo === "penal" || x.tipo === "autogol").length;
  return (
    <View style={e.bloque}>
      <Titulo texto={t.liga.eventos} nota={vivo ? t.liga.ultimoArriba : `${goles} ${goles === 1 ? t.liga.gol : t.liga.golesMin}`} />
      <View>
        {eventos.slice().reverse().map((ev, i) => {
          // En un cambio el protagonista es quien entra.
          const nombre = ev.tipo === "cambio" ? ev.otro ?? ev.jugador : ev.jugador;
          const nota = notaDe(ev);
          return (
            <View key={i} style={[e.evento, i > 0 && e.linea]}>
              <Text style={e.minuto}>{minuto(ev)}</Text>
              <View style={e.icono}><Icono tipo={ev.tipo} /></View>
              <View style={e.eventoTexto}>
                <Text style={e.eventoNombre} numberOfLines={1}>{nombre ?? "—"}</Text>
                {nota ? <Text style={e.tenue} numberOfLines={1}>{nota}</Text> : null}
              </View>
              <View style={e.eventoEquipo}>{prenda(p, deporte, ev.lado === "local", 16)}<Text style={e.abrev}>{ev.lado === "local" ? p.local : p.visitante}</Text></View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ── Estadísticas ───────────────────────────────────────────────────────────

export function Estadisticas({ estadisticas, p }: { estadisticas: Estadistica[]; p: Partido }) {
  if (estadisticas.length === 0) return null;
  const rotulos = t.liga.estadistica as Record<string, string>;
  return (
    <View style={e.bloque}>
      <Titulo texto={t.liga.estadisticas} nota={`${p.local} · ${p.visitante}`} />
      <View style={e.estadisticas}>
        {estadisticas.map((s) => {
          const total = s.l + s.v || 1;
          return (
            <View key={s.c} style={e.est}>
              <Text style={[e.estCifra, s.l > s.v && e.estMas]}>{s.l}{s.u}</Text>
              <View style={e.estMedio}>
                <Text style={e.tenue}>{rotulos[s.c] ?? s.c}</Text>
                <View style={e.estBarras}>
                  <View style={[e.estRiel, { justifyContent: "flex-end" }]}><View style={{ width: `${(s.l / total) * 100}%`, backgroundColor: s.l > s.v ? color.azul : color.tinta3, borderRadius: 3 }} /></View>
                  <View style={e.estRiel}><View style={{ width: `${(s.v / total) * 100}%`, backgroundColor: s.v > s.l ? color.magenta : color.tinta3, borderRadius: 3 }} /></View>
                </View>
              </View>
              <Text style={[e.estCifra, e.estDer, s.v > s.l && e.estMas]}>{s.v}{s.u}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ── Alineaciones ───────────────────────────────────────────────────────────

function Once({ a, p, deporte, local }: Equipos & { a: Alineacion; local: boolean }) {
  return (
    <View style={e.once}>
      <View style={e.onceCab}>{prenda(p, deporte, local, 18)}<Text style={e.abrev}>{local ? p.local : p.visitante}</Text>{a.formacion ? <Text style={e.tenue}>{a.formacion}</Text> : null}</View>
      {a.once.map((j, i) => (
        <View key={`${j.n}-${j.nombre}`} style={[e.jugador, i > 0 && j.fila !== a.once[i - 1]!.fila && e.jugadorLinea]}>
          <Text style={e.dorsal}>{j.n ?? ""}</Text><Text style={e.jugadorNombre} numberOfLines={1}>{j.nombre}</Text>
        </View>
      ))}
      {a.dt ? <Text style={[e.tenue, e.dt]} numberOfLines={1}>{t.liga.dt} {a.dt}</Text> : null}
    </View>
  );
}

export function Alineaciones({ alineaciones, p, deporte }: Equipos & { alineaciones: { local: Alineacion; visitante: Alineacion } | null | undefined }) {
  if (!alineaciones) return <View style={e.bloque}><Titulo texto={t.liga.alineaciones} /><Vacio texto={t.liga.sinAlineaciones} /></View>;
  return (
    <View style={e.bloque}>
      <Titulo texto={t.liga.alineaciones} nota={t.liga.titulares} />
      <View style={e.onces}><Once a={alineaciones.local} p={p} deporte={deporte} local /><Once a={alineaciones.visitante} p={p} deporte={deporte} local={false} /></View>
    </View>
  );
}

// ── Entre ellos ────────────────────────────────────────────────────────────

export function Previos({ previos, p, sinTitulo }: { previos: Previo[]; p: Partido; sinTitulo?: boolean }) {
  if (previos.length === 0) return null;
  return (
    <View style={e.bloque}>
      {sinTitulo ? null : <Titulo texto={t.liga.entreEllos} />}
      <View>
        {previos.map((x, i) => {
          const casa = x.cruzado ? p.visitante : p.local, fuera = x.cruzado ? p.local : p.visitante;
          return (
            <View key={x.fecha} style={[e.previo, i > 0 && e.linea]}>
              <Text style={e.previoFecha}>{x.fecha.slice(0, 4)}</Text>
              <Text style={[e.previoEquipo, { textAlign: "right" }, x.gl > x.gv && e.gano]}>{casa}</Text>
              <Text style={e.previoMarcador}>{x.gl}–{x.gv}</Text>
              <Text style={[e.previoEquipo, x.gv > x.gl && e.gano]}>{fuera}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ── NFL ────────────────────────────────────────────────────────────────────

// El proveedor escribe las anotaciones en inglés; en español se traducen por sus partes.
const enEspanol = idioma === "es";

export function Anotaciones({ anotaciones, p, deporte }: Equipos & { anotaciones: Anotacion[] }) {
  if (anotaciones.length === 0) return null;
  const cuartos = t.liga.cuartos as readonly string[];
  return (
    <View style={e.bloque}>
      <Titulo texto={t.liga.anotaciones} />
      <View>
        {anotaciones.map((a, i) => (
          <View key={i}>
            {i === 0 || a.cuarto !== anotaciones[i - 1]!.cuarto ? <Text style={e.cuarto}>{cuartos[a.cuarto] ?? ""}</Text> : null}
            <View style={[e.evento, e.linea]}>
              <Text style={e.minuto}>{a.reloj ?? ""}</Text>
              <View style={e.tipoAnotacion}><Text style={e.tipoTexto}>{enEspanol ? traducirTipoAnotacion(a.tipo) : a.tipo}</Text></View>
              <View style={e.eventoTexto}>
                <Text style={e.eventoNombre} numberOfLines={1}>{a.jugador ?? "—"}</Text>
                {a.texto ? <Text style={e.tenue} numberOfLines={3}>{enEspanol ? traducirAnotacion(a.texto) : a.texto}</Text> : null}
              </View>
              <View style={e.eventoEquipo}>{prenda(p, deporte, a.lado === "local", 16)}{a.ml != null ? <Text style={e.abrev}>{a.ml}–{a.mv}</Text> : null}</View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Datos({ datos, p }: { datos: Dato[]; p: Partido }) {
  if (datos.length === 0) return null;
  const rotulos = t.liga.dato as Record<string, string>;
  return (
    <View style={e.bloque}>
      <Titulo texto={t.liga.estadisticas} nota={`${p.local} · ${p.visitante}`} />
      <View>
        {datos.map((d, i) => (
          <View key={d.c} style={[e.dato, i > 0 && e.linea]}>
            <Text style={e.datoCifra}>{d.l}</Text><Text style={[e.tenue, e.datoRotulo]}>{rotulos[d.c] ?? d.c}</Text><Text style={[e.datoCifra, e.estDer]}>{d.v}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  bloque: { gap: 8 },
  titulo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 22 },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  vacio: { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#BDB8C6" },
  vacioTexto: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  evento: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 7 },
  minuto: { width: 40, fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  icono: { width: 18, alignItems: "center" },
  tarjeta: { width: 10, height: 14, borderRadius: 2.5 },
  var: { fontFamily: fuente.textoNegro, fontSize: 8, color: color.tinta2 },
  eventoTexto: { flex: 1, minWidth: 0 },
  eventoNombre: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta },
  eventoEquipo: { flexDirection: "row", alignItems: "center", gap: 4 },
  abrev: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.tinta, fontVariant: ["tabular-nums"] },
  estadisticas: { gap: 9 },
  est: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  estCifra: { width: 40, fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2, fontVariant: ["tabular-nums"] },
  estMas: { fontFamily: fuente.titulo, color: color.tinta },
  estDer: { textAlign: "right" },
  estMedio: { flex: 1, alignItems: "center", gap: 4 },
  estBarras: { flexDirection: "row", gap: 3, alignSelf: "stretch" },
  estRiel: { flex: 1, height: 6, borderRadius: 3, backgroundColor: color.velo, flexDirection: "row" },
  onces: { flexDirection: "row", gap: 12 },
  once: { flex: 1, minWidth: 0 },
  onceCab: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  jugador: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 3 },
  jugadorLinea: { borderTopWidth: 1, borderTopColor: color.linea, marginTop: 3, paddingTop: 6 },
  dorsal: { width: 20, textAlign: "right", fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta3, fontVariant: ["tabular-nums"] },
  jugadorNombre: { flex: 1, fontFamily: fuente.textoMedio, fontSize: 12.5, color: color.tinta },
  dt: { marginTop: 8 },
  previo: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
  previoFecha: { width: 38, fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  previoEquipo: { flex: 1, fontFamily: fuente.textoMedio, fontSize: 12.5, color: color.tinta2 },
  previoMarcador: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta, fontVariant: ["tabular-nums"], minWidth: 40, textAlign: "center" },
  gano: { fontFamily: fuente.textoNegro, color: color.tinta },
  cuarto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.tinta, paddingTop: 8, paddingBottom: 2 },
  tipoAnotacion: { minWidth: 46, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6, backgroundColor: color.velo, alignItems: "center" },
  tipoTexto: { fontFamily: fuente.textoNegro, fontSize: 10, color: color.tinta },
  dato: { flexDirection: "row", alignItems: "center", paddingVertical: 7 },
  datoCifra: { width: 70, fontFamily: fuente.titulo, fontSize: 14, color: color.tinta, fontVariant: ["tabular-nums"] },
  datoRotulo: { flex: 1, textAlign: "center" },
});
