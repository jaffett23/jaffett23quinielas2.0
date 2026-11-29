/**
 * La previa de un partido (titular y desplegables, con el cara a cara) y los
 * mejores del partido. El titular sale de los porcentajes del proveedor con la
 * regla de `packages/reglas/src/previa.ts`; la pantalla siempre dice de quién
 * son. El «consejo» de apuestas del proveedor no se guarda ni se enseña.
 */
import { titularPrevia, traducirMotivoBaja } from "@jaffett23/reglas";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { color, fuente } from "@/tema";
import { idioma, t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import type { Baja, Detalle, Ficha, Figura, LiderJuego, Partido, Prediccion } from "./datos";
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

function CaraACara({ p, f, pr, bajas }: { p: Partido; f: Ficha; pr: Prediccion | null | undefined; bajas: Detalle["bajas"] }) {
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
  const ganados = previos.filter((x) => (x.cruzado ? x.gv > x.gl : x.gl > x.gv)).length, perdidos = previos.filter((x) => (x.cruzado ? x.gl > x.gv : x.gv > x.gl)).length;
  return (
    <>
      {d?.prediccion ? <Titular pr={d.prediccion} p={p} /> : null}
      {f ? <CaraACara p={p} f={f} pr={d?.prediccion} bajas={d?.bajas} /> : null}
      {d?.bajas ? (
        <Desplegable titulo={t.liga.bajas} resumen={`${p.local} ${d.bajas.local.length} · ${p.visitante} ${d.bajas.visitante.length}`} abierto={abierta === "bajas"} alTocar={() => alternar("bajas")} testID="previa-bajas">
          <View style={e.bajas}><ListaBajas lista={d.bajas.local} p={p} deporte={deporte} local /><ListaBajas lista={d.bajas.visitante} p={p} deporte={deporte} local={false} /></View>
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
  duda: { color: "#B87400" },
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
