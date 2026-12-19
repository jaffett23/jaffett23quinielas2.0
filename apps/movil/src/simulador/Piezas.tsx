/**
 * Las piezas del simulador (artefacto 62, elegidas el 14 de diciembre de 2026):
 * la fila «Mitades» (2A), la llave de una conferencia y la tabla del Tablero (1A).
 * Un toque elige; tocar otra vez regresa a lo automático; mantener presionado,
 * empate (D5). La fuente de cada partido se lee abajo: tú, tu quiniela o Fuerza 23.
 */
import * as Haptics from "expo-haptics";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { marcaTexto, porcentajeTexto, type Decision, type EquipoSimulador, type Marca, type Motivo, type PendienteSimulador, type SiembraNfl, type SimulacionEquipo } from "@jaffett23/reglas";
import { textoDiaCorto, textoHora } from "@/liga/fechas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Prenda } from "@/ui/Prenda";

export type Equipos = Record<string, EquipoSimulador>;

const luz = (hex: string | null | undefined) => {
  const n = parseInt((hex ?? "#B9B3C2").slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
/** El color con que se pinta al ganador: el primario, salvo que sea casi blanco. */
export function pintura(e: Pick<EquipoSimulador, "c1" | "c2"> | undefined): { fondo: string; tinta: string } {
  const fondo = (luz(e?.c1) > 0.92 ? e?.c2 : e?.c1) ?? color.tinta3;
  return { fondo, tinta: luz(fondo) > 0.6 ? color.tinta : "#FFFFFF" };
}

/** El casco viendo al centro: el de la izquierda, volteado. */
export function Casco({ e, tamano = 26, volteado = false }: { e: EquipoSimulador | undefined; tamano?: number; volteado?: boolean }) {
  return (
    <View style={volteado ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Prenda deporte="americano" c1={e?.c1} c2={e?.c2} patron={e?.patron} tamano={tamano} />
    </View>
  );
}

const vibrar = () => { if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {}); };

type FilaProps = {
  p: PendienteSimulador; d: Decision; equipos: Equipos; registros: Record<string, Marca>;
  quiniela: readonly [number, number] | undefined; porConfirmar: boolean;
  alElegir: (eleccion: string) => void; alEmpatar: () => void;
};

/** 2A · Mitades: cada equipo es medio renglón; el ganador se pinta con su color. */
export function FilaMitades({ p, d, equipos, registros, quiniela, porConfirmar, alElegir, alEmpatar }: FilaProps) {
  const empate = d.ganador == null;
  const tuyo = d.fuente !== "fuerza";
  const lado = (id: string, local: boolean) => {
    const eq = equipos[id];
    const gana = d.ganador === id;
    const pin = pintura(eq);
    return (
      <Pressable
        onPress={() => { vibrar(); alElegir(id); }}
        onLongPress={() => { vibrar(); alEmpatar(); }}
        delayLongPress={420}
        accessibilityRole="button"
        accessibilityState={{ selected: gana }}
        accessibilityLabel={t.simulador.gana(eq?.nombre ?? id)}
        accessibilityHint={t.simulador.empatan}
        style={({ pressed }) => [
          e.mitad, local && e.mitadDer, empate && e.mitadEmpate,
          gana && { backgroundColor: pin.fondo, borderColor: "transparent" },
          gana && tuyo && e.tuya, pressed && { transform: [{ scale: 0.98 }] },
        ]}
      >
        <Casco e={eq} tamano={30} volteado={!local} />
        <View style={[e.mitadTexto, local && { alignItems: "flex-end" }]}>
          <Text style={[e.nombre, gana && { color: pin.tinta }]} numberOfLines={1}>{eq?.corto ?? id}</Text>
          <Text style={[e.sub, gana && { color: pin.tinta, opacity: 0.75 }]} numberOfLines={1}>{local ? t.simulador.local : t.simulador.visita} · {marcaTexto(registros[id])}</Text>
        </View>
      </Pressable>
    );
  };
  const prob = Math.round((p.prob >= 0.5 ? p.prob : 1 - p.prob) * 100);
  return (
    <View>
      <View style={e.fila}>
        {lado(p.visita, false)}
        {lado(p.local, true)}
        <View style={e.hora} pointerEvents="none">
          <Text style={e.horaTexto}>{empate ? t.simulador.empate : porConfirmar ? t.simulador.horaPorConfirmar : `${textoDiaCorto(p.inicia_en)} ${textoHora(p.inicia_en)}`}</Text>
        </View>
      </View>
      <View style={e.fuente}>
        {d.fuente === "quiniela" && quiniela
          ? <Text style={e.fuenteQuiniela}>{t.simulador.quiniela(quiniela[1], quiniela[0])}</Text>
          : <Text style={e.fuenteTexto}>{d.fuente === "tu" ? t.simulador.tu : t.simulador.fuerza(prob)}</Text>}
        <Text style={e.fuenteTexto}>{equipos[p.visita]?.abrev} @ {equipos[p.local]?.abrev}</Text>
      </View>
    </View>
  );
}

function EquipoLlave({ id, n, equipos, registros, der, mio }: { id: string; n: number; equipos: Equipos; registros: Record<string, Marca>; der?: boolean; mio: boolean }) {
  const eq = equipos[id];
  return (
    <View style={[e.eqs, der && e.eqsDer]}>
      <Text style={e.siembra}>{n}</Text>
      <Casco e={eq} tamano={26} volteado={der} />
      <View style={[{ flexShrink: 1 }, der && { alignItems: "flex-end" }]}>
        <Text style={[e.eqsNombre, mio && { color: color.magentaTinta }]} numberOfLines={1}>{eq?.corto ?? id}</Text>
        <Text style={e.sub}>{marcaTexto(registros[id])}</Text>
      </View>
    </View>
  );
}

/** La llave chica de una conferencia: el 1 descansa; 7 en 2, 6 en 3, 5 en 4. */
export function LlaveConferencia({ sembrados, equipos, registros, mio }: { sembrados: string[]; equipos: Equipos; registros: Record<string, Marca>; mio: string | null }) {
  const s = sembrados;
  return (
    <View>
      <View style={e.bye}>
        {s[0] ? <EquipoLlave id={s[0]} n={1} equipos={equipos} registros={registros} mio={s[0] === mio} /> : null}
        <Text style={e.descansa}>{t.simulador.descansa}</Text>
      </View>
      {[[6, 1], [5, 2], [4, 3]].map(([a, b]) => (s[a!] && s[b!] ? (
        <View key={a} style={e.duelo}>
          <View style={{ flex: 1 }}><EquipoLlave id={s[a!]!} n={a! + 1} equipos={equipos} registros={registros} mio={s[a!] === mio} /></View>
          <Text style={e.arroba}>@</Text>
          <View style={{ flex: 1 }}><EquipoLlave id={s[b!]!} n={b! + 1} equipos={equipos} registros={registros} der mio={s[b!] === mio} /></View>
        </View>
      ) : null))}
    </View>
  );
}

type TablaProps = {
  conf: "AFC" | "NFC"; vista: "division" | "conferencia"; siembra: SiembraNfl; equipos: Equipos;
  probabilidades: Record<string, SimulacionEquipo>; mio: string | null; alElegirEquipo: (id: string) => void;
};

export function textoMotivo(m: Motivo | undefined, equipos: Equipos): string | null {
  if (!m) return null;
  const otros = m.sobre.map((id) => equipos[id]?.corto ?? id).join(", ");
  return t.simulador.arriba(otros, t.simulador.motivos[m.paso]);
}

/** La tabla por división o por conferencia. Tocar un equipo lo hace tuyo (el Medidor y la tarjeta de Inicio lo siguen). */
export function TablaSimulador({ conf, vista, siembra, equipos, probabilidades, mio, alElegirEquipo }: TablaProps) {
  const s = siembra[conf].sembrados;
  const punto = (id: string) => { const k = s.indexOf(id); return k === 0 ? color.lima : k > 0 ? color.verde : color.velo; };
  const fila = (id: string, raya = false) => {
    const motivo = textoMotivo(siembra.motivos[id], equipos);
    const esMio = id === mio;
    return (
      <View key={id}>
        {raya ? <Raya /> : null}
        <Pressable onPress={() => alElegirEquipo(id)} accessibilityRole="button" accessibilityState={{ selected: esMio }} style={[e.filaTabla, esMio && e.filaMia]}>
          <View style={e.filaEquipo}>
            <Casco e={equipos[id]} tamano={20} />
            <Text style={e.filaNombre} numberOfLines={1}>{equipos[id]?.corto ?? id}</Text>
          </View>
          <Text style={e.celda}>{marcaTexto(siembra.registros[id])}</Text>
          <Text style={[e.celda, e.celdaAncha]}>{porcentajeTexto(probabilidades[id]?.playoffs)}</Text>
          <View style={[e.punto, { backgroundColor: punto(id) }]} />
        </Pressable>
        {motivo ? <Text style={[e.motivo, esMio && e.filaMia]}>{motivo}</Text> : null}
      </View>
    );
  };
  const cabeza = (
    <View style={e.cabezaTabla}>
      <Text style={[e.cabezaTexto, { flex: 1, textAlign: "left" }]}>{t.simulador.equipo}</Text>
      <Text style={[e.cabezaTexto, e.celda]}>{t.simulador.proy}</Text>
      <Text style={[e.cabezaTexto, e.celda, e.celdaAncha]}>{t.simulador.clasifica}</Text>
      <View style={e.punto} />
    </View>
  );
  if (vista === "conferencia") {
    const orden = [...s, ...siembra[conf].fuera];
    return <View>{cabeza}{orden.map((id, k) => fila(id, k === 7))}</View>;
  }
  return (
    <View>
      {Object.entries(siembra.divisiones).filter(([d]) => d.startsWith(conf)).map(([d, ids]) => (
        <View key={d}>
          <Text style={e.division}>{d}</Text>
          {cabeza}
          {ids.map((id) => fila(id))}
        </View>
      ))}
    </View>
  );
}

export function Raya({ texto = t.simulador.fuera }: { texto?: string }) {
  return (
    <View style={e.raya} accessibilityElementsHidden>
      <View style={e.rayaLinea} /><Text style={e.rayaTexto}>{texto}</Text><View style={e.rayaLinea} />
    </View>
  );
}

const e = StyleSheet.create({
  fila: { flexDirection: "row", gap: 6, marginBottom: 6 },
  mitad: { flex: 1, minHeight: 58, flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 16, borderWidth: 1.5, borderColor: color.linea, backgroundColor: "#fff" },
  mitadDer: { flexDirection: "row-reverse" },
  mitadEmpate: { backgroundColor: color.velo, borderColor: color.ambar },
  mitadTexto: { flex: 1, minWidth: 0 },
  tuya: { borderWidth: 2.5, borderColor: color.lima },
  nombre: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  sub: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta3 },
  hora: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  horaTexto: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: color.tinta2, backgroundColor: "#fff", borderWidth: 1, borderColor: color.linea, borderRadius: radio.pildora, paddingHorizontal: 7, paddingVertical: 2, overflow: "hidden" },
  fuente: { flexDirection: "row", justifyContent: "space-between", marginHorizontal: 4, marginBottom: 10 },
  fuenteTexto: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta3 },
  fuenteQuiniela: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.limaTinta, backgroundColor: color.lima, borderRadius: radio.pildora, paddingHorizontal: 6, overflow: "hidden" },
  bye: { flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 10 },
  descansa: { marginLeft: "auto", fontFamily: fuente.textoNegro, fontSize: 12, color: color.limaTinta, backgroundColor: color.lima, borderRadius: radio.pildora, paddingHorizontal: 8, paddingVertical: 4, overflow: "hidden" },
  duelo: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, borderTopWidth: 1, borderTopColor: color.linea },
  arroba: { width: 18, textAlign: "center", fontFamily: fuente.texto, fontSize: 13, color: color.tinta3 },
  eqs: { flexDirection: "row", alignItems: "center", gap: 8 },
  eqsDer: { flexDirection: "row-reverse" },
  eqsNombre: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  siembra: { width: 14, textAlign: "center", fontFamily: fuente.titulo, fontSize: 13, color: color.tinta3 },
  division: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta, marginTop: 16, marginBottom: 4, marginHorizontal: 4 },
  cabezaTabla: { flexDirection: "row", alignItems: "center", paddingHorizontal: 4, paddingVertical: 6 },
  cabezaTexto: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta3 },
  filaTabla: { flexDirection: "row", alignItems: "center", paddingHorizontal: 4, paddingVertical: 8, borderTopWidth: 1, borderTopColor: color.linea, minHeight: 40 },
  filaMia: { backgroundColor: color.limaVelo },
  filaEquipo: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 },
  filaNombre: { fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta, flexShrink: 1 },
  celda: { width: 52, textAlign: "right", fontFamily: fuente.textoMedio, fontSize: 13.5, color: color.tinta, fontVariant: ["tabular-nums"] },
  celdaAncha: { width: 70 },
  punto: { width: 9, height: 9, borderRadius: 5, marginLeft: 8 },
  motivo: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, paddingHorizontal: 4, paddingBottom: 6, paddingLeft: 32 },
  raya: { flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 4 },
  rayaLinea: { flex: 1, borderTopWidth: 2, borderStyle: "dashed", borderColor: color.magenta },
  rayaTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.magentaTinta },
});
