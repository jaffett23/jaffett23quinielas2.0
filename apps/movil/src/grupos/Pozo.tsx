/**
 * Pozo Social (040) · variante B con la píldora de la C.
 *   PildoraPozo → en la cabecera del grupo: cuánto hay en el bote. Abre la hoja.
 *   FranjaPozo  → dentro de la pestaña Jornada, encima de la tabla: el estado en un renglón.
 *   celdaPozo   → la columna de la tabla: quién entró y lo que cobra (o cobraría). Solo la cifra: la estrella va en la cabecera.
 *   HojaPozo    → armar, entrar, salir, cancelar y ver el reparto.
 * Solo Chispas ganadas jugando. El reparto es el de @jaffett23/reglas, el mismo que paga la base.
 */
import { POZO, repartirPozo, repartoDe } from "@jaffett23/reglas";
import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { textoDiaCorto, textoHora } from "@/liga/fechas";
import { useNombre } from "@/persona/datos";
import { Cara } from "@/persona/Persona";
import { color, fuente, radio } from "@/tema";
import { idioma, t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Chispa } from "@/ui/Chispa";
import { Vidrio } from "@/ui/Vidrio";
import { type EnPozoGrupo, type GrupoPozo, useCancelarPozo, useCrearPozo, useEntrarPozo, useSalirPozo } from "./datos";
import { Hoja } from "./Piezas";

const p = () => t.grupos.pozo;
const ordinal = (n: number) => (idioma === "en" ? `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}` : `${n}.º`);
const cuando = (iso: string | null) => (iso ? `${textoDiaCorto(iso)} ${textoHora(iso)}` : "");

export type FilaPozo = EnPozoGrupo & { premio: number; puesto: number };
export type VistaPozo = { bote: number; dentro: number; provisional: boolean; orden: FilaPozo[]; yo: FilaPozo | null };

/** El pozo vivo de la jornada con lo que cada quien cobra (repartido) o cobraría (en juego). null si no hay. */
export function vistaPozo(d: GrupoPozo | null | undefined, enVivo: Record<string, number>): VistaPozo | null {
  const z = d?.pozo;
  if (!z || z.estado === "cancelado") return null;
  const gente = z.dentro.map((x) => ({ ...x, puntos: z.estado === "repartido" ? x.puntos : enVivo[x.usuario] ?? x.puntos }));
  const premios = z.estado === "repartido" ? z.premios : z.estado === "cerrado" ? repartirPozo(z.cuota, gente) : {};
  const filas = gente.map((x) => ({ ...x, premio: premios[x.usuario] ?? 0, puesto: 1 + gente.filter((y) => y.puntos > x.puntos).length }));
  // Abierto, en el orden en que entraron; después, por cómo van.
  const orden = z.estado === "abierto" ? filas : [...filas].sort((a, b) => b.puntos - a.puntos || a.usuario.toLowerCase().localeCompare(b.usuario.toLowerCase()));
  return { bote: z.cuota * gente.length, dentro: gente.length, provisional: z.estado === "cerrado", orden, yo: orden.find((x) => x.soy_yo) ?? null };
}

function Monto({ n, tono = color.tinta, estrella = color.magenta, tamano = 13, signo }: { n: number; tono?: string; estrella?: string; tamano?: number; signo?: boolean }) {
  return (
    <View style={e.monto}>
      <Text style={[e.montoTexto, { color: tono, fontSize: tamano }]}>{signo ? "+" : ""}{n}</Text>
      <Chispa tono={estrella} tamano={Math.round(tamano * 0.95)} />
    </View>
  );
}

function Estado({ d }: { d: GrupoPozo }) {
  const z = d.pozo!;
  const [texto, fondo, tinta] = z.estado === "repartido" ? [p().repartido, color.velo, color.tinta2]
    : z.estoy ? [p().estasDentro, "#E1EEFC", "#0B4F92"]
    : z.estado === "abierto" ? [p().abierto, color.lima, color.limaTinta] : [p().enJuego, color.velo, color.tinta2];
  return <View style={[e.estado, { backgroundColor: fondo }]}><Text style={[e.estadoTexto, { color: tinta }]}>{texto}</Text></View>;
}

// ── La píldora de la cabecera ───────────────────────────────────────────────

export function PildoraPozo({ d, v, alAbrir }: { d: GrupoPozo | null | undefined; v: VistaPozo | null; alAbrir: () => void }) {
  if (!d) return null;
  if (v) {
    const gane = d.pozo?.estado === "repartido" && (v.yo?.premio ?? 0) > 0;
    const cifra = gane ? v.yo!.premio : v.bote || d.pozo!.cuota; // recién armado y vacío, enseña la cuota
    return (
      <Pressable onPress={alAbrir} hitSlop={8} style={e.pildora} accessibilityRole="button" accessibilityLabel={`${p().pozo}: ${cifra} ${t.yo.chispas}`} testID="pozo-pildora">
        <Monto n={cifra} tono="#fff" estrella={color.lima} signo={gane} />
      </Pressable>
    );
  }
  if (!d.puedo_armar) return null;
  return (
    <Pressable onPress={alAbrir} hitSlop={8} style={[e.pildora, e.pildoraHueca]} accessibilityRole="button" accessibilityLabel={p().armar} testID="pozo-pildora">
      <Chispa tono={color.magenta} tamano={12} /><Text style={e.pildoraHuecaTexto}>{p().pozo}</Text>
    </Pressable>
  );
}

// ── La franja de la pestaña Jornada ─────────────────────────────────────────

export function FranjaPozo({ d, v, humanos, admin, soyAdmin, alAbrir }: { d: GrupoPozo | null | undefined; v: VistaPozo | null; humanos: number; admin: string | null; soyAdmin: boolean; alAbrir: () => void }) {
  if (!d) return null;
  const z = d.pozo;
  if (!v || !z) {
    if (d.puedo_armar) return (
      <Pressable onPress={alAbrir} style={e.franjaHueca} accessibilityRole="button" testID="pozo-armar">
        <Chispa tono={color.magenta} tamano={14} /><Text style={e.franjaHuecaTexto}>{p().armar}</Text>
      </Pressable>
    );
    if (z?.estado === "cancelado" && z.motivo === "pocos" && d.empezo) return <Text style={e.nota} testID="pozo-cancelado">{p().canceladoPocos}</Text>;
    // Sin pozo, que se sepa que existe: quien administra ve por qué no puede armarlo y los demás, quién lo arma.
    if (!d.activo || !d.soy_miembro) return null;
    if (soyAdmin) return d.empezo ? <Text style={e.nota} testID="pozo-sin">{p().sinPozoEmpezo}</Text> : null;
    return d.empezo ? null : <Text style={e.nota} testID="pozo-sin">{p().sinPozo}{admin ? ` (${admin})` : ""}.</Text>;
  }
  const pct = repartoDe(v.dentro);
  let uno: ReactNode, dos: ReactNode, derecha: ReactNode;
  if (z.estado === "repartido") {
    const premio = v.yo?.premio ?? 0;
    uno = <Text style={e.franjaUno}>{p().pozoRepartido}</Text>;
    dos = !v.yo ? <View style={e.renglon}><Text style={e.franjaDos}>{p().pozo} </Text><Monto n={v.bote} tamano={11.5} tono={color.tinta2} /></View>
      : premio > 0 ? <View style={e.renglon}><Text style={e.franjaDos}>{p().teTocaron} </Text><Monto n={premio} tamano={11.5} tono={color.tinta2} /><Text style={e.franjaDos}> {p().porQuedar} {ordinal(v.yo.puesto)}</Text></View>
      : <Text style={e.franjaDos}>{p().noTeToco}</Text>;
    derecha = premio > 0 ? <View style={[e.estado, { backgroundColor: color.lima }]}><Text style={[e.estadoTexto, { color: color.limaTinta }]}>+{premio}</Text></View> : <Estado d={d} />;
  } else {
    uno = v.dentro === 0 ? <View style={e.renglon}><Text style={e.franjaUno}>{p().nuevo} · </Text><Monto n={z.cuota} tamano={15} /></View>
      : <View style={e.renglon}><Text style={e.franjaUno}>{p().pozo} </Text><Monto n={v.bote} tamano={15} /></View>;
    dos = z.estado === "abierto"
      ? <Text style={e.franjaDos} numberOfLines={1}>{v.dentro} {p().de} {humanos} {p().dentro} · {p().cierra} {cuando(d.cierra)}</Text>
      : <Text style={e.franjaDos} numberOfLines={1}>{pct.length === 1 ? p().todoAlPrimero : pct.join(" · ")} {p().entreLos} {v.dentro} {p().queEntraron}</Text>;
    derecha = z.estado === "abierto" && !z.estoy && d.soy_miembro
      ? <View style={e.entrar}><Text style={e.entrarTexto}>{p().entrarCon} </Text><Monto n={z.cuota} tono="#fff" estrella="#fff" tamano={12} /></View>
      : <Estado d={d} />;
  }
  return (
    <Pressable onPress={alAbrir} accessibilityRole="button" accessibilityLabel={p().abrir} testID="pozo-franja">
      <Vidrio style={e.franja}><View style={e.franjaTexto}>{uno}{dos}</View>{derecha}</Vidrio>
    </Pressable>
  );
}

/** La celda de la columna «Pozo» en la tabla de la jornada. */
export function celdaPozo(d: GrupoPozo | null | undefined, v: VistaPozo | null, usuario: string): ReactNode {
  const f = v?.orden.find((x) => x.usuario === usuario);
  if (!f || !d?.pozo) return null;
  if (f.premio > 0) {
    return d.pozo.estado === "repartido"
      ? <View style={[e.chip, e.chipGanado]}><Text style={[e.chipTexto, { color: color.limaTinta }]}>+{f.premio}</Text></View>
      : <View style={[e.chip, e.chipPosible]}><Text style={[e.chipTexto, { color: color.magentaTinta }]}>{f.premio}</Text></View>;
  }
  return <Chispa tono={d.pozo.estado === "abierto" ? color.magenta : color.tinta3} tamano={13} />;
}
export const notaPozo = (d: GrupoPozo | null | undefined, v: VistaPozo | null) =>
  !v || !d?.pozo ? null : d.pozo.estado === "abierto" ? p().marcaNota : d.pozo.estado === "cerrado" ? p().posibleNota : null;

// ── La hoja ─────────────────────────────────────────────────────────────────

const ERRORES = (): Record<string, string> => ({ saldo_insuficiente: p().errSaldo, ya_cerro: p().errCerro, ya_empezo: p().errCerro, ya_hay_pozo: p().errYaHay, pozo_apagado: p().errApagado, no_eres_miembro: p().noMiembro });
const falla = (err: unknown) => {
  const m = String((err as { message?: string })?.message ?? ""), mapa = ERRORES();
  return mapa[Object.keys(mapa).find((k) => m.includes(k)) ?? ""] ?? t.aviso.algoFallo;
};

function Barras({ cuota, dentro }: { cuota: number; dentro: number }) {
  const pct = repartoDe(dentro);
  if (!pct.length) return <Text style={e.nota}>{p().reparteUno}.</Text>;
  return (
    <View style={e.barras}>
      {pct.map((x, i) => (
        <View key={i} style={e.barraFila}>
          <Text style={e.barraLugar}>{ordinal(i + 1)}</Text>
          <View style={e.barraRiel}><View style={[e.barraLlena, { width: `${x}%` }]} /></View>
          <View style={e.barraMonto}><Monto n={Math.floor((x * cuota * dentro) / 100)} tamano={12.5} /></View>
        </View>
      ))}
    </View>
  );
}

function Gente({ v, estado }: { v: VistaPozo; estado: "abierto" | "cerrado" | "repartido" }) {
  const nombre = useNombre();
  if (!v.orden.length) return <Text style={e.nota}>{p().nadie}</Text>;
  return (
    <ScrollView style={e.gente} showsVerticalScrollIndicator={false}>
      {v.orden.map((f, i) => (
        <View key={f.usuario} style={[e.persona, i > 0 && e.linea, f.soy_yo && e.yo]}>
          {estado !== "abierto" ? <Text style={e.puesto}>{f.puesto}</Text> : null}
          <Cara usuario={f.usuario} semilla={f.semilla} tamano={24} sinToque />
          <Text style={[e.quien, f.soy_yo && e.textoYo]} numberOfLines={1}>{nombre(f.usuario)}</Text>
          <View style={{ flex: 1 }} />
          {f.premio > 0 ? <View style={[e.chip, estado === "repartido" ? e.chipGanado : e.chipPosible]}>
            <Monto n={f.premio} tamano={11} tono={estado === "repartido" ? color.limaTinta : color.magentaTinta} estrella={estado === "repartido" ? color.limaTinta : color.magenta} signo={estado === "repartido"} /></View> : null}
          {estado !== "abierto" ? <Text style={e.pts}>{f.puntos} {p().sinPts}</Text> : <Chispa tono={color.magenta} />}
        </View>
      ))}
    </ScrollView>
  );
}

type PropsHoja = { visible: boolean; alCerrar: () => void; grupo: string; jornadaId: number | null; jornadaNombre: string; humanos: number; d: GrupoPozo | null | undefined; v: VistaPozo | null };

export function HojaPozo({ visible, alCerrar, grupo, jornadaId, jornadaNombre, humanos, d, v }: PropsHoja) {
  const crear = useCrearPozo(), entrar = useEntrarPozo(), salir = useSalirPozo(), cancelar = useCancelarPozo();
  const [cuota, setCuota] = useState(50);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirma, setConfirma] = useState(false);
  const cerrar = () => { setAviso(null); setConfirma(false); alCerrar(); };
  const error = { onError: (err: unknown) => setAviso(falla(err)) };
  const z = d?.pozo ?? null;
  const paso = (delta: number) => setCuota((c) => Math.min(POZO.cuotaMaxima, Math.max(POZO.cuotaMinima, c + delta)));

  let cuerpo: ReactNode = null;
  if (d && (!v || !z)) {
    cuerpo = d.puedo_armar && jornadaId != null ? (
      <>
        <Text style={e.titulo}>{p().armarTitulo} · {jornadaNombre}</Text>
        <Text style={e.sub}>{p().armarSub}</Text>
        <View style={e.campo}>
          <Text style={e.etiqueta}>{p().cuota}</Text>
          <View style={e.paso}>
            <Pressable onPress={() => paso(-POZO.paso)} disabled={cuota <= POZO.cuotaMinima} style={[e.pasoBoton, cuota <= POZO.cuotaMinima && e.apagado]} hitSlop={8} accessibilityRole="button" accessibilityLabel={p().menos} testID="pozo-menos"><Text style={e.pasoSigno}>–</Text></Pressable>
            <View style={e.pasoCifra} testID="pozo-cuota"><Monto n={cuota} tamano={20} /></View>
            <Pressable onPress={() => paso(POZO.paso)} disabled={cuota >= POZO.cuotaMaxima} style={[e.pasoBoton, cuota >= POZO.cuotaMaxima && e.apagado]} hitSlop={8} accessibilityRole="button" accessibilityLabel={p().mas} testID="pozo-mas"><Text style={e.pasoSigno}>+</Text></Pressable>
          </View>
        </View>
        <View style={e.campo}>
          <Text style={e.etiqueta}>{p().comoReparte}</Text>
          <Text style={e.regla}>{p().reparteTres}</Text>
          <Text style={e.regla}>{p().reparteDos}</Text>
          <Text style={e.regla}>{p().reparteUno}</Text>
        </View>
        <Boton texto={p().armarBoton} ocupado={crear.isPending} alPulsar={() => { setAviso(null); crear.mutate({ grupo, jornada: jornadaId, cuota }, error); }} testID="pozo-crear" />
      </>
    ) : <Text style={e.sub}>{z?.estado === "cancelado" && z.motivo === "pocos" ? p().canceladoPocos : p().errApagado}</Text>;
  } else if (d && v && z) {
    const faltan = z.cuota - d.saldo;
    const estado = z.estado as "abierto" | "cerrado" | "repartido";
    cuerpo = (
      <>
        <View style={e.cab}><Text style={e.titulo}>{p().pozo} · {jornadaNombre}</Text><Estado d={d} /></View>
        {estado === "repartido" && v.yo ? (
          <View style={[e.resultado, v.yo.premio > 0 ? e.resultadoGano : null]} testID="pozo-resultado">
            <Text style={e.resultadoTexto}>{p().quedaste} {ordinal(v.yo.puesto)} {p().de} {v.dentro}</Text>
            {v.yo.premio > 0 ? <><Monto n={v.yo.premio} tamano={26} tono={color.limaTinta} estrella={color.limaTinta} signo /><Text style={e.resultadoTexto}>{p().yaEnSaldo}</Text></> : <Text style={e.resultadoTexto}>{p().noTeToco}</Text>}
          </View>
        ) : (
          <>
            <View style={e.bote} testID="pozo-bote"><Monto n={v.bote} tamano={38} /></View>
            <Text style={e.pie}>{estado === "abierto" ? `${v.dentro} ${p().de} ${humanos} ${p().dentro} · ${p().cierra} ${cuando(d.cierra)}` : `${v.dentro} ${p().dentro} · ${p().seReparte}`}</Text>
          </>
        )}
        {estado !== "repartido" ? <Barras cuota={z.cuota} dentro={v.dentro} /> : null}
        {estado === "cerrado" && v.yo ? (
          <View style={e.vas} testID="pozo-vas">
            {v.yo.premio > 0
              ? <><Text style={e.vasTexto}>{p().vas} {ordinal(v.yo.puesto)}. {p().siTerminara} </Text><Monto n={v.yo.premio} tamano={13} tono="#0B4F92" estrella="#0B4F92" /></>
              : <Text style={e.vasTexto}>{p().vas} {ordinal(v.yo.puesto)}. {p().sinPremio}</Text>}
          </View>
        ) : null}
        <Text style={e.etiqueta}>{estado === "abierto" ? p().yaEntraron : estado === "cerrado" ? p().asiVa : p().comoQuedo}</Text>
        <Gente v={v} estado={estado} />
        {estado === "abierto" && !z.estoy ? (
          d.soy_miembro ? (
            <>
              <Boton texto={`${p().entrarCon} ${z.cuota}`} icono={<Chispa tono="#fff" tamano={15} />} deshabilitado={faltan > 0 || !d.activo} ocupado={entrar.isPending}
                alPulsar={() => { setAviso(null); entrar.mutate(z.id, error); }} testID="pozo-entrar" />
              <Text style={e.bajo} testID="pozo-saldo">{!d.activo ? p().errApagado : faltan > 0 ? `${p().teFaltan} ${faltan} ${t.yo.chispas} ${p().paraEntrar}` : `${p().tienes} ${d.saldo} · ${p().teQuedarian} ${d.saldo - z.cuota}`}</Text>
            </>
          ) : <Text style={e.bajo}>{p().noMiembro}</Text>
        ) : null}
        {estado === "abierto" && z.estoy ? <Boton papel="claro" texto={p().salirme} ocupado={salir.isPending} alPulsar={() => { setAviso(null); salir.mutate(z.id, error); }} testID="pozo-salir" /> : null}
        {estado === "abierto" && z.soy_admin ? (
          confirma ? (
            <View style={e.confirma}>
              <Text style={e.confirmaTexto}>{p().cancelarSeguro}</Text>
              <View style={e.renglonBotones}>
                <View style={{ flex: 1 }}><Boton papel="claro" texto={p().no} alPulsar={() => setConfirma(false)} /></View>
                <View style={{ flex: 1 }}><Boton papel="oscuro" texto={p().siCancelar} ocupado={cancelar.isPending} alPulsar={() => cancelar.mutate(z.id, { ...error, onSuccess: cerrar })} testID="pozo-cancelar-si" /></View>
              </View>
            </View>
          ) : <Boton papel="texto" texto={p().cancelar} alPulsar={() => setConfirma(true)} testID="pozo-cancelar" />
        ) : null}
      </>
    );
  }
  return (
    <Hoja visible={visible} alCerrar={cerrar} testID="hoja-pozo">
      {cuerpo}
      {aviso ? <Text style={e.error} testID="pozo-error">{aviso}</Text> : null}
      <Text style={e.legal}>{p().soloChispas}</Text>
    </Hoja>
  );
}

const e = StyleSheet.create({
  monto: { flexDirection: "row", alignItems: "center", gap: 2 },
  montoTexto: { fontFamily: fuente.titulo, fontVariant: ["tabular-nums"] },
  renglon: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  estado: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radio.pildora },
  estadoTexto: { fontFamily: fuente.textoNegro, fontSize: 10.5 },
  pildora: { flexDirection: "row", alignItems: "center", gap: 4, height: 28, paddingHorizontal: 11, borderRadius: radio.pildora, backgroundColor: color.tinta },
  pildoraHueca: { backgroundColor: "transparent", borderWidth: 1.2, borderStyle: "dashed", borderColor: color.magenta },
  pildoraHuecaTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.magentaTinta },
  franja: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 18 },
  franjaTexto: { flex: 1, minWidth: 0, gap: 1 },
  franjaUno: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta },
  franjaDos: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  franjaHueca: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 44, borderRadius: 18, borderWidth: 1.2, borderStyle: "dashed", borderColor: color.magenta },
  franjaHuecaTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.magentaTinta },
  entrar: { flexDirection: "row", alignItems: "center", height: 34, paddingHorizontal: 12, borderRadius: radio.boton, backgroundColor: color.magenta },
  entrarTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: "#fff" },
  chip: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 8 },
  chipTexto: { fontFamily: fuente.titulo, fontSize: 11, fontVariant: ["tabular-nums"] },
  chipGanado: { backgroundColor: color.lima },
  chipPosible: { borderWidth: 1, borderColor: color.magenta },
  nota: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, paddingHorizontal: 6 },
  titulo: { fontFamily: fuente.titulo, fontSize: 19, color: color.tinta, letterSpacing: -0.3, flexShrink: 1 },
  sub: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2 },
  cab: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  campo: { gap: 6 },
  etiqueta: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3 },
  regla: { fontFamily: fuente.textoMedio, fontSize: 13, color: color.tinta },
  paso: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 6, borderRadius: radio.campo, backgroundColor: color.velo },
  pasoBoton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  pasoSigno: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta },
  pasoCifra: { flex: 1, alignItems: "center" },
  apagado: { opacity: 0.35 },
  bote: { alignItems: "center", marginTop: 2 },
  pie: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, textAlign: "center", marginTop: -6 },
  barras: { gap: 6 },
  barraFila: { flexDirection: "row", alignItems: "center", gap: 8 },
  barraLugar: { width: 26, fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.tinta2 },
  barraRiel: { flex: 1, height: 8, borderRadius: 4, backgroundColor: color.velo, overflow: "hidden" },
  barraLlena: { height: 8, borderRadius: 4, backgroundColor: color.magenta },
  barraMonto: { width: 64, alignItems: "flex-end" },
  vas: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", padding: 12, borderRadius: 14, backgroundColor: "#E1EEFC" },
  vasTexto: { fontFamily: fuente.textoFuerte, fontSize: 13, color: "#0B4F92" },
  resultado: { alignItems: "center", gap: 2, padding: 14, borderRadius: 18, backgroundColor: color.velo },
  resultadoGano: { backgroundColor: color.lima },
  resultadoTexto: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.limaTinta },
  gente: { maxHeight: 176 },
  persona: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 7, paddingHorizontal: 6 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  yo: { backgroundColor: "#FDEAF4", borderRadius: 12 },
  textoYo: { color: color.magentaTinta, fontFamily: fuente.textoNegro },
  puesto: { width: 16, textAlign: "right", fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2 },
  quien: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta, flexShrink: 1 },
  pts: { fontFamily: fuente.textoMedio, fontSize: 11.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  bajo: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, textAlign: "center", marginTop: -4 },
  confirma: { padding: 12, borderRadius: 16, backgroundColor: "#FDE7E8", gap: 10 },
  confirmaTexto: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.rojoTinta },
  renglonBotones: { flexDirection: "row", gap: 8 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, textAlign: "center" },
  legal: { fontFamily: fuente.texto, fontSize: 10.5, color: color.tinta3, textAlign: "center" },
});
