/**
 * La previa de un partido (titular y desplegables, con el cara a cara) y los
 * mejores del partido. El titular sale de los porcentajes del proveedor con la
 * regla de `packages/reglas/src/previa.ts`; la pantalla siempre dice de quién
 * son. El «consejo» de apuestas del proveedor no se guarda ni se enseña.
 */
import { cuentaBajasNfl, titularPrevia, traducirMotivoBaja, unidadNfl, zonaNflEs, type BajaNfl, type UnidadNfl } from "@jaffett23/reglas";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { color, fuente, radio } from "@/tema";
import { idioma, t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import { type Baja, type BajasNfl, type Detalle, type Ficha, type Figura, type LiderJuego, type Partido, type Prediccion } from "./datos";
import { Previos, Titulo } from "./DetallePartido";

const prenda = (p: Partido, deporte: string, local: boolean, tamano: number) => local
  ? <Prenda deporte={deporte} c1={p.local_color1} c2={p.local_color2} patron={p.local_patron} tamano={tamano} />
  : <Prenda deporte={deporte} c1={p.visitante_color1} c2={p.visitante_color2} patron={p.visitante_patron} tamano={tamano} />;

// ── El titular y la barra ──────────────────────────────────────────────────

function Titular({ pr, p }: { pr: Prediccion; p: Partido }) {
  const tit = titularPrevia(pr);
  const equipo = tit.tipo === "parejo" ? "" : tit.lado === "local" ? p.local_nombre : p.visitante_nombre;
  const frase = tit.tipo === "favorito" ? `${equipo} ${t.liga.titFavorito} ${tit.de10} ${t.liga.titDe10}`
    : tit.tipo === "mejor" ? `${equipo} ${t.liga.titMejor} ${tit.de10} ${t.liga.titDe10}`
    : t.liga.titParejo;
  const tramo = (n: number, fondo: string) => (n > 0 ? <View style={{ flex: n, backgroundColor: fondo, alignItems: "center", justifyContent: "center" }}>{n >= 12 ? <Text style={e.tramo}>{n}%</Text> : null}</View> : null);
  return (
    <View style={e.titular} testID="previa-titular">
      <Text style={e.frase}>{frase}</Text>
      <View style={e.barra} accessibilityLabel={`${p.local} ${pr.local}%, ${t.liga.empate} ${pr.empate}%, ${p.visitante} ${pr.visitante}%`}>
        {tramo(pr.local, color.azul)}{tramo(pr.empate, color.tinta3)}{tramo(pr.visitante, color.magenta)}
      </View>
      <View style={e.barraPie}>
        <Text style={e.tenue}>{p.local} <Text style={e.fuerte}>{pr.local}%</Text></Text>
        <Text style={e.tenue}>{t.liga.empate} <Text style={e.fuerte}>{pr.empate}%</Text></Text>
        <Text style={e.tenue}>{p.visitante} <Text style={e.fuerte}>{pr.visitante}%</Text></Text>
      </View>
      <Text style={e.fuente}>{t.liga.segunProveedor}</Text>
    </View>
  );
}

// ── Cara a cara ────────────────────────────────────────────────────────────

function Fila({ a, rotulo, b, mayorGana = true, sufijo = "" }: { a: number | null; rotulo: string; b: number | null; mayorGana?: boolean; sufijo?: string }) {
  if (a == null || b == null) return null;
  const ga = mayorGana ? a > b : a < b, gb = mayorGana ? b > a : b < a;
  return (
    <View style={e.cara}>
      <Text style={[e.caraCifra, ga && e.gana]}>{a}{sufijo}</Text>
      <Text style={e.caraRotulo}>{rotulo}</Text>
      <Text style={[e.caraCifra, e.der, gb && e.gana]}>{b}{sufijo}</Text>
    </View>
  );
}

function Puntos({ forma, der }: { forma: string; der?: boolean }) {
  return (
    <View style={[e.puntos, der && { justifyContent: "flex-end" }]}>
      {forma.split("").map((x, i) => <View key={i} style={[e.punto, { backgroundColor: x === "G" ? color.verde : x === "P" ? color.rojo : color.tinta3 }]} />)}
    </View>
  );
}

function CaraACara({ p, f, pr, bajas }: { p: Partido; f: Ficha; pr: Prediccion | null | undefined; bajas: { local: Baja[]; visitante: Baja[] } | undefined }) {
  const l = f.equipos.local, v = f.equipos.visitante;
  return (
    <View style={e.bloque}>
      <Titulo texto={t.liga.caraACara} nota={`${p.local} · ${p.visitante}`} />
      <View>
        <Fila a={l?.puesto ?? null} rotulo={t.liga.posicion} b={v?.puesto ?? null} mayorGana={false} sufijo=".º" />
        {l?.forma || v?.forma ? (
          <View style={e.cara}><View style={e.caraLado}><Puntos forma={l?.forma ?? ""} /></View><Text style={e.caraRotulo}>{t.liga.ultimosCinco}</Text><View style={e.caraLado}><Puntos forma={v?.forma ?? ""} der /></View></View>
        ) : null}
        {pr ? (
          <>
            <Fila a={pr.forma[0]} rotulo={t.liga.cmpForma} b={pr.forma[1]} sufijo="%" />
            <Fila a={pr.ataque[0]} rotulo={t.liga.cmpAtaque} b={pr.ataque[1]} sufijo="%" />
            <Fila a={pr.defensa[0]} rotulo={t.liga.cmpDefensa} b={pr.defensa[1]} sufijo="%" />
          </>
        ) : null}
        {bajas ? <Fila a={bajas.local.length} rotulo={t.liga.bajas} b={bajas.visitante.length} mayorGana={false} /> : null}
      </View>
    </View>
  );
}

// ── Desplegables ───────────────────────────────────────────────────────────

function Desplegable({ titulo, resumen, abierto, alTocar, children, testID }: { titulo: string; resumen: string; abierto: boolean; alTocar: () => void; children: ReactNode; testID?: string }) {
  return (
    <View style={e.acorde}>
      <Pressable onPress={alTocar} style={e.acordeCab} accessibilityRole="button" accessibilityState={{ expanded: abierto }} testID={testID}>
        <Text style={e.acordeTitulo}>{titulo}</Text>
        <Text style={e.tenue} numberOfLines={1}>{resumen}  <Text style={e.masMenos}>{abierto ? "–" : "+"}</Text></Text>
      </Pressable>
      {abierto ? <View style={e.acordeCuerpo}>{children}</View> : null}
    </View>
  );
}

function ListaBajas({ lista, p, deporte, local }: { lista: Baja[]; p: Partido; deporte: string; local: boolean }) {
  return (
    <View style={e.bajasCol}>
      <View style={e.bajasCab}>{prenda(p, deporte, local, 16)}<Text style={e.abrev}>{local ? p.local : p.visitante}</Text></View>
      {lista.length === 0 ? <Text style={e.tenue}>{t.liga.sinBajas}</Text> : lista.map((b, i) => (
        <View key={`${b.jugador}-${i}`} style={e.baja}>
          <Text style={e.bajaNombre} numberOfLines={1}>{b.jugador}</Text>
          <Text style={[e.tenue, b.duda && e.duda]} numberOfLines={1}>{b.duda ? `${t.liga.enDuda} · ` : ""}{(idioma === "es" ? traducirMotivoBaja(b.motivo) : b.motivo) ?? ""}</Text>
        </View>
      ))}
    </View>
  );
}

export function Previa({ p, f, d, deporte }: { p: Partido; f: Ficha | undefined; d: Detalle | undefined; deporte: string }) {
  const [abierta, setAbierta] = useState<"bajas" | "previos" | null>(null);
  const alternar = (k: "bajas" | "previos") => setAbierta((a) => (a === k ? null : k));
  const previos = d?.previos ?? [];
  // Solo si las dos listas existen: una forma inesperada no debe tumbar la ficha.
  const bajasFutbol = Array.isArray(d?.bajas?.local) && Array.isArray(d?.bajas?.visitante) ? d!.bajas : undefined;
  const ganados = previos.filter((x) => (x.cruzado ? x.gv > x.gl : x.gl > x.gv)).length, perdidos = previos.filter((x) => (x.cruzado ? x.gl > x.gv : x.gv > x.gl)).length;
  return (
    <>
      {d?.prediccion ? <Titular pr={d.prediccion} p={p} /> : null}
      {f ? <CaraACara p={p} f={f} pr={d?.prediccion} bajas={bajasFutbol} /> : null}
      {d?.bajas_nfl ? <BloqueBajasNfl b={d.bajas_nfl} p={p} deporte={deporte} /> : null}
      {bajasFutbol ? (
        <Desplegable titulo={t.liga.bajas} resumen={`${p.local} ${bajasFutbol.local.length} · ${p.visitante} ${bajasFutbol.visitante.length}`} abierto={abierta === "bajas"} alTocar={() => alternar("bajas")} testID="previa-bajas">
          <View style={e.bajas}><ListaBajas lista={bajasFutbol.local} p={p} deporte={deporte} local /><ListaBajas lista={bajasFutbol.visitante} p={p} deporte={deporte} local={false} /></View>
        </Desplegable>
      ) : null}
      {previos.length > 0 ? (
        <Desplegable titulo={t.liga.entreEllos} resumen={`${p.local} ${ganados} · ${p.visitante} ${perdidos}`} abierto={abierta === "previos"} alTocar={() => alternar("previos")} testID="previa-previos">
          <Previos previos={previos} p={p} sinTitulo />
        </Desplegable>
      ) : null}
    </>
  );
}

// ── Las bajas de la NFL: frente a frente ───────────────────────────────────
// Decidido por Braulio el 7 de diciembre de 2026 (docs/etapa-6/decisiones.md, artefacto 41,
// variante C): un marcador de bajas por lado y las dos plantillas enfrentadas por unidad;
// cada baja es una píldora que se toca para ver su detalle. La lista de lesionados no llega
// aquí (la deja fuera la regla) y la decisión técnica cuenta.

const PUNTO: Record<BajaNfl["tipo"], string> = { fuera: color.rojo, duda: color.ambar, inactivo: color.tinta, tecnica: color.tinta3 };
const UNIDADES: UnidadNfl[] = ["ataque", "defensa", "especiales", "sin"];
const ORDEN_TIPO: Record<BajaNfl["tipo"], number> = { fuera: 0, duda: 1, inactivo: 2, tecnica: 3 };
const tx = t.liga.bajasNfl;
const apellido = (n: string) => n.split(" ").slice(1).join(" ") || n;
const zonaDe = (b: BajaNfl) => (idioma === "es" ? zonaNflEs(b.zona) : b.zona);

function textoBajaNfl(b: BajaNfl): string {
  return [tx.tipo[b.tipo], zonaDe(b), b.regreso ? `${tx.vuelve} ${b.regreso}` : null].filter(Boolean).join(" · ");
}

function LadoNfl({ lista, p, deporte, local }: { lista: BajaNfl[] | null; p: Partido; deporte: string; local: boolean }) {
  const c = cuentaBajasNfl(lista);
  const partes = lista == null ? [tx.sinDatos]
    : c.total === 0 ? [tx.sinBajas]
    : (["fuera", "duda", "inactivo", "tecnica"] as const).filter((k) => c[k] > 0).map((k) => `${c[k]} ${tx.cuenta[k]}`);
  return (
    <View style={[e.nflLado, !local && e.nflLadoDer]}>
      {prenda(p, deporte, local, 30)}
      <Text style={e.nflTotal}>{lista == null ? "–" : c.total}</Text>
      <View style={[e.nflSub, !local && { alignItems: "flex-end" }]}>{partes.map((x) => <Text key={x} style={e.nflSubTexto} numberOfLines={1}>{x}</Text>)}</View>
    </View>
  );
}

function BloqueBajasNfl({ b, p, deporte }: { b: BajasNfl; p: Partido; deporte: string }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const cl = cuentaBajasNfl(b.local), cv = cuentaBajasNfl(b.visitante);
  const tramos = (c: ReturnType<typeof cuentaBajasNfl>, tenue: boolean) => (["fuera", "duda", "inactivo", "tecnica"] as const)
    .filter((k) => c[k] > 0).map((k) => <View key={k} style={{ flex: c[k], backgroundColor: PUNTO[k], opacity: tenue ? 0.55 : 1 }} />);
  const pildoras = (lista: BajaNfl[] | null, lado: "l" | "v", u: UnidadNfl) => (lista ?? [])
    .filter((x) => unidadNfl(x.pos) === u).sort((a, z) => ORDEN_TIPO[a.tipo] - ORDEN_TIPO[z.tipo])
    .map((x) => {
      const id = `${lado}:${x.id ?? x.jugador}`, activo = elegido === id;
      return (
        <Pressable key={id} onPress={() => setElegido(activo ? null : id)} accessibilityRole="button" accessibilityState={{ expanded: activo }}
          accessibilityLabel={`${x.jugador}${x.pos ? `, ${x.pos}` : ""}, ${textoBajaNfl(x)}`}
          style={[e.pildora, x.tipo === "fuera" && { backgroundColor: color.rojoVelo }, x.tipo === "duda" && { backgroundColor: color.ambarVelo }, activo && e.pildoraActiva]}>
          <View style={[e.puntoNfl, { backgroundColor: PUNTO[x.tipo] }]} />
          {x.pos ? <Text style={e.pildoraPos}>{x.pos}</Text> : null}
          <Text style={e.pildoraNombre} numberOfLines={1}>{apellido(x.jugador)}</Text>
        </Pressable>
      );
    });
  const elegida = elegido ? [...(b.local ?? []).map((x) => ({ x, id: `l:${x.id ?? x.jugador}` })), ...(b.visitante ?? []).map((x) => ({ x, id: `v:${x.id ?? x.jugador}` }))].find((y) => y.id === elegido)?.x : undefined;
  const filas = UNIDADES.map((u) => ({ u, l: pildoras(b.local, "l", u), v: pildoras(b.visitante, "v", u) })).filter((f) => f.l.length || f.v.length);
  return (
    <View style={e.bloque} testID="previa-bajas-nfl">
      <Titulo texto={t.liga.bajas} nota={`${p.local} · ${p.visitante}`} />
      <View style={e.nflMarcador}>
        <View style={e.nflFila}>
          <LadoNfl lista={b.local} p={p} deporte={deporte} local />
          <Text style={e.nflVs}>{tx.vs}</Text>
          <LadoNfl lista={b.visitante} p={p} deporte={deporte} local={false} />
        </View>
        <View style={e.nflBarra}>{cl.total + cv.total > 0 ? <>{tramos(cl, false)}{tramos(cv, true)}</> : <View style={{ flex: 1, backgroundColor: color.linea }} />}</View>
      </View>
      {[["local", b.local, p.local_nombre], ["visitante", b.visitante, p.visitante_nombre]].filter(([, l]) => l == null).map(([k, , nombre]) => (
        <Text key={k as string} style={e.nflAviso}>{nombre as string}: {tx.noMando}</Text>
      ))}
      {filas.map((f) => (
        <View key={f.u}>
          <View style={e.nflUnidad}>
            <View style={[e.nflPilas, { justifyContent: "flex-end" }]}>{f.l.length ? f.l : <Text style={e.nflNinguna}>—</Text>}</View>
            <Text style={e.nflUnidadRot}>{tx.unidad[f.u]}</Text>
            <View style={e.nflPilas}>{f.v.length ? f.v : <Text style={e.nflNinguna}>—</Text>}</View>
          </View>
          {elegida && unidadNfl(elegida.pos) === f.u ? (
            <View style={e.nflDetalle}>
              <Text style={e.figuraNombre}>{elegida.jugador}{elegida.pos ? ` · ${elegida.pos}` : ""}</Text>
              <Text style={[e.tenue, { color: elegida.tipo === "fuera" ? color.rojoTinta : elegida.tipo === "duda" ? color.ambarTinta : color.tinta2 }]}>{textoBajaNfl(elegida)}</Text>
              {elegida.practica ? <Text style={e.tenue}>{tx.entreno[elegida.practica]} {tx.dia[elegida.dia ?? ""] ?? elegida.dia}</Text> : null}
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

// ── Los mejores del partido ────────────────────────────────────────────────

export function Mejores({ figuras, p, deporte }: { figuras: Figura[]; p: Partido; deporte: string }) {
  if (figuras.length === 0) return null;
  return (
    <View style={e.bloque}>
      <Titulo texto={t.liga.mejores} nota={t.liga.calificacion} />
      <View>
        {figuras.map((f, i) => (
          <View key={f.nombre} style={[e.figura, i > 0 && e.linea]}>
            {prenda(p, deporte, f.lado === "local", 28)}
            <View style={e.figuraTexto}>
              <Text style={e.figuraNombre} numberOfLines={1}>{f.nombre}</Text>
              <Text style={e.tenue} numberOfLines={1}>{f.lado === "local" ? p.local_nombre : p.visitante_nombre} · {f.minutos}'{f.goles ? ` · ${f.goles} ${f.goles === 1 ? t.liga.gol : t.liga.golesMin}` : ""}{f.asistencias ? ` · ${f.asistencias} ${f.asistencias === 1 ? t.liga.asist : t.liga.asists}` : ""}</Text>
            </View>
            <View style={[e.nota, i === 0 && e.notaOro]}><Text style={[e.notaTexto, i === 0 && e.notaTextoOro]}>{f.calificacion.toFixed(1)}</Text></View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function LideresJuego({ lideres, p, deporte }: { lideres: LiderJuego[]; p: Partido; deporte: string }) {
  if (lideres.length === 0) return null;
  const grupos = t.liga.grupoNfl as Record<string, string>;
  return (
    <View style={e.bloque}>
      <Titulo texto={t.liga.lideresJuego} />
      <View>
        {lideres.map((l, i) => (
          <View key={`${l.grupo}-${l.lado}`} style={[e.figura, i > 0 && e.linea]}>
            {prenda(p, deporte, l.lado === "local", 24)}
            <View style={e.figuraTexto}>
              <Text style={e.figuraNombre} numberOfLines={1}>{l.jugador}</Text>
              <Text style={e.tenue} numberOfLines={1}>{l.linea}</Text>
            </View>
            <Text style={e.grupoNfl}>{grupos[l.grupo] ?? l.grupo}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  bloque: { gap: 8 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  fuerte: { fontFamily: fuente.textoNegro, color: color.tinta },
  titular: { gap: 8, padding: 14, borderRadius: 18, backgroundColor: color.velo },
  frase: { fontFamily: fuente.titulo, fontSize: 17, lineHeight: 21, color: color.tinta, letterSpacing: -0.3 },
  barra: { flexDirection: "row", height: 22, borderRadius: 8, overflow: "hidden", gap: 2 },
  tramo: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: "#fff" },
  barraPie: { flexDirection: "row", justifyContent: "space-between" },
  fuente: { fontFamily: fuente.texto, fontSize: 10.5, color: color.tinta3 },
  cara: { flexDirection: "row", alignItems: "center", paddingVertical: 7, borderTopWidth: 1, borderTopColor: color.linea },
  caraLado: { width: 76 },
  caraCifra: { width: 76, fontFamily: fuente.textoFuerte, fontSize: 13.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  caraRotulo: { flex: 1, textAlign: "center", fontFamily: fuente.texto, fontSize: 12, color: color.tinta2 },
  der: { textAlign: "right" },
  gana: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta },
  puntos: { flexDirection: "row", gap: 4 },
  punto: { width: 8, height: 8, borderRadius: 4 },
  acorde: { borderRadius: 16, backgroundColor: color.velo, overflow: "hidden" },
  acordeCab: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  acordeTitulo: { fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta },
  masMenos: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta },
  acordeCuerpo: { paddingHorizontal: 14, paddingBottom: 12 },
  bajas: { flexDirection: "row", gap: 14 },
  bajasCol: { flex: 1, minWidth: 0, gap: 6 },
  bajasCab: { flexDirection: "row", alignItems: "center", gap: 6 },
  abrev: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta },
  baja: { gap: 1 },
  bajaNombre: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta },
  duda: { color: color.ambarTinta },
  nflMarcador: { gap: 10, padding: 12, borderRadius: 18, backgroundColor: color.velo },
  nflFila: { flexDirection: "row", alignItems: "center", gap: 8 },
  nflLado: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 },
  nflLadoDer: { flexDirection: "row-reverse" },
  nflTotal: { fontFamily: fuente.titulo, fontSize: 30, lineHeight: 32, color: color.tinta, fontVariant: ["tabular-nums"], letterSpacing: -0.6 },
  nflSub: { flex: 1, minWidth: 0 },
  nflSubTexto: { fontFamily: fuente.texto, fontSize: 10.5, lineHeight: 13, color: color.tinta2 },
  nflVs: { fontFamily: fuente.textoNegro, fontSize: 10, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3 },
  nflBarra: { flexDirection: "row", height: 6, gap: 2, borderRadius: 4, overflow: "hidden" },
  nflAviso: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 12, backgroundColor: color.velo },
  nflUnidad: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingVertical: 9, borderTopWidth: 1, borderTopColor: color.linea },
  nflPilas: { flex: 1, minWidth: 0, flexDirection: "row", flexWrap: "wrap", gap: 4 },
  nflUnidadRot: { width: 70, textAlign: "center", paddingTop: 5, fontFamily: fuente.textoNegro, fontSize: 9.5, letterSpacing: 0.6, textTransform: "uppercase", color: color.tinta3 },
  nflNinguna: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta3, paddingTop: 4 },
  nflDetalle: { gap: 2, marginBottom: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: color.velo },
  pildora: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%", paddingVertical: 4, paddingHorizontal: 7, borderRadius: radio.pildora, backgroundColor: color.fondo, borderWidth: 1, borderColor: color.linea },
  pildoraActiva: { borderColor: color.tinta },
  puntoNfl: { width: 7, height: 7, borderRadius: 4 },
  pildoraPos: { fontFamily: fuente.textoNegro, fontSize: 9.5, color: color.tinta2 },
  pildoraNombre: { flexShrink: 1, fontFamily: fuente.textoFuerte, fontSize: 11, color: color.tinta },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  figura: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  figuraTexto: { flex: 1, minWidth: 0 },
  figuraNombre: { fontFamily: fuente.textoFuerte, fontSize: 13.5, color: color.tinta },
  nota: { minWidth: 40, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 10, backgroundColor: color.velo, alignItems: "center" },
  notaOro: { backgroundColor: color.lima },
  notaTexto: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta, fontVariant: ["tabular-nums"] },
  notaTextoOro: { color: color.limaTinta },
  grupoNfl: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.5, textTransform: "uppercase", color: color.tinta3 },
});
