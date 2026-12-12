/**
 * Crear un grupo de Último en pie (Etapa 6, artefacto 55, elegido el 11 de diciembre de 2026):
 *   · Temporada · variante C: cada edición es una tarjeta con su nombre grande y una cuenta
 *     regresiva a la derecha. Si la elegida es la en curso, debajo van los chips de arranque.
 *   · Cómo se juega · variante B: dos pares de tarjetas con dibujo (General / Del grupo y
 *     Normal / Difícil). Difícil se apaga mientras la elección sea la general.
 *   · Vidas · artefacto 58, variante A (Contador), elegida el 11 de diciembre de 2026: «−» número
 *     «+», con los corazones del grupo debajo. De 1 a 5 (060); la pastilla «N vidas» solo si no son 5.
 * Las ediciones las decide la base (`temporadas_para_grupo`, 057/059); la cuenta regresiva,
 * la regla pura `cuentaRegresiva` (packages/reglas/src/grupo-uep.ts).
 */
import { cuentaRegresiva, VIDAS_GRUPO } from "@jaffett23/reglas";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { G, Path, Rect, Text as SvgText } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { localeApp, t } from "@/textos";
import { Corazones } from "@/ui/Corazones";
import { useAhora } from "@/ui/reloj";
import type { DificultadUep, EleccionUep, TemporadaParaGrupo } from "./datos";

const mesAno = new Intl.DateTimeFormat(localeApp, { month: "long", year: "numeric" });

/** «2026-27 · Vuelta 2» en las ligas de dos ediciones; si no, el nombre de la temporada. */
export const nombreEdicion = (o: { nombre: string; edicion: number | null; ediciones: number }) =>
  o.ediciones > 1 && o.edicion ? `${o.nombre} · ${t.uep.vuelta} ${o.edicion}` : o.nombre;

/** La cifra grande y su rótulo chico: «ya / en curso», «4 / semanas». */
export function textoCuenta(empieza: string | null, ahora: number): { cifra: string; rotulo: string } {
  if (!empieza) return { cifra: "—", rotulo: t.gruposUep.paraArrancar };
  const c = cuentaRegresiva(empieza, new Date(ahora));
  if (c.unidad === "ya") return { cifra: t.gruposUep.ya, rotulo: t.gruposUep.enCurso };
  const uno = c.valor === 1;
  const unidad = c.unidad === "dias" ? (uno ? t.gruposUep.dia : t.gruposUep.dias) : c.unidad === "semanas" ? (uno ? t.gruposUep.semana : t.gruposUep.semanas) : t.gruposUep.meses;
  return { cifra: String(c.valor), rotulo: unidad };
}

function Pildora({ texto, tono }: { texto: string; tono: "lista" | "pend" | "curso" }) {
  const fondo = tono === "lista" ? "rgba(24,160,88,0.14)" : tono === "pend" ? color.ambarVelo : color.azulVelo;
  const tinta = tono === "lista" ? color.verde : tono === "pend" ? color.ambarTinta : color.azulTinta;
  return <View style={[e.pild, { backgroundColor: fondo }]}><Text style={[e.pildTexto, { color: tinta }]}>{texto}</Text></View>;
}

export function TarjetasTemporada({ opciones, valor, alElegir }: { opciones: TemporadaParaGrupo[]; valor: number | null; alElegir: (i: number) => void }) {
  const ahora = useAhora();
  return (
    <View style={e.tarjetas}>
      {opciones.map((o, i) => {
        const on = valor === i;
        const cuenta = textoCuenta(o.empieza, ahora);
        const curso = o.tipo === "en_curso";
        const rango = o.primera != null && o.ultima != null ? `${t.uep.j}${o.primera} ${t.gruposUep.jornadaA} ${t.uep.j}${o.ultima}` : null;
        return (
          <Pressable key={`${o.temporada_id}-${o.edicion}`} onPress={() => alElegir(i)} style={[e.tarjeta, on && e.tarjetaOn]}
            accessibilityRole="button" accessibilityState={{ selected: on }}
            accessibilityLabel={`${nombreEdicion(o)}, ${cuenta.cifra} ${cuenta.rotulo}`} testID={`temporada-${o.tipo}`}>
            <View style={e.tarjetaFila}>
              <Text style={e.tarjetaNombre} numberOfLines={1}>{nombreEdicion(o)}</Text>
              <View style={e.cuenta}>
                <Text style={e.cuentaCifra}>{cuenta.cifra}</Text>
                <Text style={e.cuentaRotulo}>{cuenta.rotulo}</Text>
              </View>
            </View>
            <View style={e.meta}>
              <Text style={e.metaTexto}>{o.empieza ? mesAno.format(new Date(o.empieza)) : ""}{rango ? ` · ${rango}` : ""}</Text>
              {curso ? <Pildora texto={t.gruposUep.enCurso} tono="curso" />
                : o.calendario ? <Pildora texto={t.gruposUep.calendarioListo} tono="lista" />
                : <Pildora texto={t.gruposUep.calendarioPendiente} tono="pend" />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Cómo se juega · tarjetas con dibujo ────────────────────────────────────

const CUERPO = "M10 4 L13 3 Q16 6.5 19 3 L22 4 L29 9.5 L25.5 14 L23 12.5 L23 29 L9 29 L9 12.5 L6.5 14 L3 9.5 Z";
function Playera({ x, y, c1, c2 }: { x: number; y: number; c1: string; c2: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(0.75)`}>
      <Path d={CUERPO} fill={c1} stroke="rgba(12,11,18,0.2)" strokeWidth={1} />
      <Path d="M13 3 Q16 6.5 19 3" fill="none" stroke={c2} strokeWidth={2} />
    </G>
  );
}
function Caja({ x, y, texto, tono }: { x: number; y: number; texto: string; tono: string }) {
  return (
    <G>
      <Rect x={x} y={y} width={36} height={16} rx={8} fill="#fff" stroke={tono} strokeWidth={1.2} />
      <SvgText x={x + 18} y={y + 11} fontSize={8} fontWeight="800" textAnchor="middle" fill={color.tinta}>{texto}</SvgText>
    </G>
  );
}
type Dibujo = EleccionUep | DificultadUep;
/** Lo que pasa, dibujado: a dónde va tu elección, y qué le pasa a un equipo usado. Colores de ejemplo, sin escudos. */
function DibujoOpcion({ tipo, on }: { tipo: Dibujo; on: boolean }) {
  const tono = on ? color.magenta : color.tinta3;
  return (
    <Svg width={110} height={58} viewBox="0 0 110 58" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {tipo === "general" ? (
        <>
          <Playera x={4} y={16} c1="#FFD200" c2="#0B2A5B" />
          <Path d="M32 29 C48 29 50 12 64 12 M32 29 C48 29 50 46 64 46" fill="none" stroke={tono} strokeWidth={1.6} strokeDasharray="3 3" />
          <Caja x={66} y={4} texto={t.gruposUep.pais} tono={tono} /><Caja x={66} y={38} texto={t.gruposUep.grupo} tono={tono} />
        </>
      ) : tipo === "propia" ? (
        <>
          <Playera x={4} y={0} c1="#FFD200" c2="#0B2A5B" /><Playera x={4} y={30} c1="#D50032" c2="#FFFFFF" />
          <Path d="M32 12 H64 M32 42 H64" fill="none" stroke={tono} strokeWidth={1.6} strokeDasharray="3 3" />
          <Caja x={66} y={4} texto={t.gruposUep.pais} tono={tono} /><Caja x={66} y={34} texto={t.gruposUep.grupo} tono={tono} />
        </>
      ) : tipo === "normal" ? (
        <>
          <G opacity={0.38}><Playera x={36} y={6} c1="#FFD200" c2="#0B2A5B" /></G>
          <Rect x={62} y={30} width={22} height={22} rx={8} fill="#fff" stroke={tono} />
          <G transform="translate(67 34) scale(0.55)">
            <Rect x={4} y={10} width={16} height={11} rx={3} fill={tono} />
            <Path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke={tono} strokeWidth={2.4} />
          </G>
        </>
      ) : (
        <>
          <Playera x={36} y={6} c1="#FFD200" c2="#0B2A5B" />
          <Rect x={60} y={30} width={34} height={20} rx={10} fill={on ? color.rojo : color.tinta3} />
          <SvgText x={77} y={44} fontSize={10} fontWeight="800" textAnchor="middle" fill="#fff">−1 ♥</SvgText>
        </>
      )}
    </Svg>
  );
}

function Opcion<T extends Dibujo>({ valor, titulo, sub, on, apagada, alElegir }: { valor: T; titulo: string; sub: string; on: boolean; apagada?: boolean; alElegir: (v: T) => void }) {
  return (
    <Pressable onPress={() => alElegir(valor)} disabled={apagada} style={[e.opcion, on && e.opcionOn, apagada && e.apagada]}
      accessibilityRole="button" accessibilityState={{ selected: on, disabled: !!apagada }} accessibilityLabel={`${titulo}. ${sub}`} testID={`como-${valor}`}>
      <DibujoOpcion tipo={valor} on={on} />
      <Text style={e.opcionTitulo}>{titulo}</Text>
      <Text style={e.opcionSub}>{sub}</Text>
    </Pressable>
  );
}

export function ComoSeJuega({ eleccion, dificultad, alCambiar }: {
  eleccion: EleccionUep; dificultad: DificultadUep; alCambiar: (v: { eleccion: EleccionUep; dificultad: DificultadUep }) => void;
}) {
  const propia = eleccion === "propia";
  return (
    <>
      <Text style={e.etiqueta}>{t.gruposUep.eleccion}</Text>
      <View style={e.opciones}>
        <Opcion valor="general" titulo={t.gruposUep.general} sub={t.gruposUep.generalSub} on={!propia} alElegir={() => alCambiar({ eleccion: "general", dificultad: "normal" })} />
        <Opcion valor="propia" titulo={t.gruposUep.propia} sub={t.gruposUep.propiaSub} on={propia} alElegir={() => alCambiar({ eleccion: "propia", dificultad })} />
      </View>
      <Text style={e.etiqueta}>{t.gruposUep.dificultad}</Text>
      <View style={e.opciones}>
        <Opcion valor="normal" titulo={t.gruposUep.normal} sub={t.gruposUep.normalSub} on={propia && dificultad === "normal"} apagada={!propia} alElegir={() => alCambiar({ eleccion, dificultad: "normal" })} />
        <Opcion valor="dificil" titulo={t.gruposUep.dificil} sub={t.gruposUep.dificilSub} on={propia && dificultad === "dificil"} apagada={!propia} alElegir={() => alCambiar({ eleccion, dificultad: "dificil" })} />
      </View>
      <Text style={e.nota}>{!propia ? t.gruposUep.dificilNecesita : dificultad === "dificil" ? t.gruposUep.lineaDificil : t.gruposUep.lineaNormal}</Text>
    </>
  );
}

export const textoVidas = (n: number) => `${n} ${n === 1 ? t.gruposUep.vida : t.gruposUep.vidasPlural}`;

/** El contador de vidas (artefacto 58 · A): al crear y en «Administrar». */
export function ContadorVidas({ valor, alCambiar, ocupado }: { valor: number; alCambiar: (n: number) => void; ocupado?: boolean }) {
  const menos = valor > VIDAS_GRUPO.min && !ocupado;
  const mas = valor < VIDAS_GRUPO.max && !ocupado;
  return (
    <View style={e.contador}
      accessible accessibilityRole="adjustable" accessibilityLabel={t.gruposUep.vidas} accessibilityValue={{ min: VIDAS_GRUPO.min, max: VIDAS_GRUPO.max, now: valor, text: textoVidas(valor) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(ev) => { if (ev.nativeEvent.actionName === "increment" && mas) alCambiar(valor + 1); if (ev.nativeEvent.actionName === "decrement" && menos) alCambiar(valor - 1); }}>
      <Pressable onPress={() => menos && alCambiar(valor - 1)} disabled={!menos} style={[e.paso, !menos && e.pasoApagado]} hitSlop={4} accessibilityLabel={t.gruposUep.unaMenos} testID="vidas-menos">
        <Text style={e.pasoTexto}>−</Text>
      </Pressable>
      <View style={e.contadorValor}>
        <Text style={e.contadorCifra} testID="vidas-valor">{valor}</Text>
        <Corazones vidas={valor} base={valor} tamano={15} />
      </View>
      <Pressable onPress={() => mas && alCambiar(valor + 1)} disabled={!mas} style={[e.paso, !mas && e.pasoApagado]} hitSlop={4} accessibilityLabel={t.gruposUep.unaMas} testID="vidas-mas">
        <Text style={e.pasoTexto}>+</Text>
      </Pressable>
    </View>
  );
}

/** Las pastillas de un grupo de Último en pie: «Del grupo», «Difícil» y «N vidas» si no son 5. Nada para el general normal de 5. */
export function PastillasUep({ eleccion, dificultad, temporada, enEspera, vidas }: { eleccion: EleccionUep; dificultad: DificultadUep; temporada?: string | null; enEspera?: boolean; vidas?: number | null }) {
  return (
    <>
      {enEspera && temporada ? <View style={[e.pild, { backgroundColor: color.ambarVelo }]}><Text style={[e.pildTexto, { color: color.ambarTinta }]}>{temporada}</Text></View> : null}
      {eleccion === "propia" ? <View style={e.pild}><Text style={e.pildTexto}>{t.gruposUep.propia}</Text></View> : null}
      {dificultad === "dificil" ? <View style={[e.pild, e.pildDificil]}><Text style={[e.pildTexto, { color: "#fff" }]}>{t.gruposUep.dificil}</Text></View> : null}
      {vidas != null && vidas !== VIDAS_GRUPO.omision ? (
        <View style={[e.pild, e.pildVidas]} testID="pastilla-vidas"><Corazones vidas={1} base={1} tamano={9} /><Text style={[e.pildTexto, { color: color.rojoTinta }]}>{textoVidas(vidas)}</Text></View>
      ) : null}
    </>
  );
}

export const estiloCrearUep = StyleSheet.create({
  pild: { alignSelf: "flex-start", height: 20, paddingHorizontal: 8, borderRadius: radio.pildora, backgroundColor: color.velo, justifyContent: "center" },
  pildTexto: { fontFamily: fuente.textoNegro, fontSize: 10, color: color.tinta2 },
  pildDificil: { backgroundColor: "#1B1530" },
  pildVidas: { backgroundColor: color.rojoVelo, flexDirection: "row", alignItems: "center", gap: 3 },
});

const e = StyleSheet.create({
  ...estiloCrearUep,
  tarjetas: { gap: 8 },
  tarjeta: { borderWidth: 1.5, borderColor: "transparent", borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: color.velo, gap: 4 },
  tarjetaOn: { borderColor: color.magenta, backgroundColor: "#FDEAF4" },
  tarjetaFila: { flexDirection: "row", alignItems: "center", gap: 10 },
  tarjetaNombre: { flex: 1, minWidth: 0, fontFamily: fuente.titulo, fontSize: 16, letterSpacing: -0.3, color: color.tinta },
  cuenta: { alignItems: "flex-end" },
  cuentaCifra: { fontFamily: fuente.titulo, fontSize: 18, lineHeight: 20, color: color.tinta, fontVariant: ["tabular-nums"] },
  cuentaRotulo: { fontFamily: fuente.textoNegro, fontSize: 9.5, color: color.tinta2 },
  meta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  metaTexto: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta2 },
  etiqueta: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3, marginBottom: -4 },
  opciones: { flexDirection: "row", gap: 8 },
  opcion: { flex: 1, minWidth: 0, borderWidth: 1.5, borderColor: "transparent", borderRadius: 18, paddingTop: 10, paddingBottom: 9, paddingHorizontal: 8, backgroundColor: color.velo, alignItems: "center", gap: 4 },
  opcionOn: { borderColor: color.magenta, backgroundColor: "#FDEAF4" },
  apagada: { opacity: 0.38 },
  opcionTitulo: { fontFamily: fuente.titulo, fontSize: 14, color: color.tinta, letterSpacing: -0.1 },
  opcionSub: { fontFamily: fuente.texto, fontSize: 10.5, color: color.tinta2, textAlign: "center" },
  nota: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2 },
  contador: { flexDirection: "row", alignItems: "center", gap: 8, padding: 8, borderRadius: 20, backgroundColor: color.velo },
  paso: { width: 44, height: 44, borderRadius: 14, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", shadowColor: "#1E0A32", shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  pasoApagado: { opacity: 0.35, shadowOpacity: 0, elevation: 0 },
  pasoTexto: { fontFamily: fuente.titulo, fontSize: 22, lineHeight: 26, color: color.tinta },
  contadorValor: { flex: 1, alignItems: "center", gap: 4 },
  contadorCifra: { fontFamily: fuente.titulo, fontSize: 30, lineHeight: 32, letterSpacing: -1, color: color.tinta, fontVariant: ["tabular-nums"] },
});
