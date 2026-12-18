/**
 * Las piezas del simulador (artefacto 62, elegidas el 14 de diciembre de 2026):
 * la fila «Mitades» (2A), la llave de una conferencia y la tabla del Tablero (1A).
 * Un toque elige; tocar otra vez regresa a lo automático; mantener presionado,
 * empate (D5). La fuente de cada partido se lee abajo: tú, tu quiniela o Fuerza 23.
 */
import * as Haptics from "expo-haptics";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { marcaTexto, porcentajeTexto, type Cruce, type LadoCruce, type LlaveNfl, type Decision, type EquipoSimulador, type Marca, type Motivo, type PendienteSimulador, type SiembraNfl, type SimulacionEquipo } from "@jaffett23/reglas";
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
export function pintura(e: EquipoSimulador | undefined): { fondo: string; tinta: string } {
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

type LlaveProps = {
  llave: LlaveNfl; siembra: SiembraNfl; equipos: Equipos; elegidos: Record<string, LadoCruce>;
  alTocar: (clave: string, lado: LadoCruce) => void;
};

/**
 * La llave completa para elegir (18 dic 2026): las dos conferencias lado a lado y el
 * Super Bowl abajo, igual que la web en un teléfono. Tocar un equipo lo hace avanzar;
 * tocarlo otra vez regresa al favorito.
 */
export function LlaveCompleta({ llave, siembra, equipos, elegidos, alTocar }: LlaveProps) {
  const cruces: Record<string, Cruce> = Object.fromEntries(llave.cruces.map((c) => [c.clave, c]));
  const lugar = (conf: "AFC" | "NFC", id: string) => siembra[conf].sembrados.indexOf(id) + 1;
  const caja = (c: Cruce | undefined, conf: "AFC" | "NFC" | null) => {
    if (!c) return null;
    const lado = (id: string, l: LadoCruce) => {
      const eq = equipos[id];
      const gana = c.ganador === id;
      const pin = pintura(eq);
      return (
        <Pressable
          onPress={() => { vibrar(); alTocar(c.clave, l); }}
          accessibilityRole="button" accessibilityState={{ selected: gana }} accessibilityLabel={t.simulador.gana(eq?.nombre ?? id)}
          style={({ pressed }) => [e.ll, gana && { backgroundColor: pin.fondo }, pressed && { transform: [{ scale: 0.97 }] }]}
        >
          {conf ? <Text style={[e.llN, gana && { color: pin.tinta, opacity: 0.7 }]}>{lugar(conf, id)}</Text> : null}
          <View style={gana ? e.llCasco : undefined}><Casco e={eq} tamano={20} /></View>
          <Text style={[e.llNombre, gana && { color: pin.tinta }]} numberOfLines={1}>{eq?.corto ?? id}</Text>
        </Pressable>
      );
    };
    return <View key={c.clave} style={[e.llCruce, elegidos[c.clave] && e.llTuyo]}>{lado(c.local, "local")}{lado(c.visita, "visita")}</View>;
  };
  const conferencia = (conf: "AFC" | "NFC") => {
    const uno = siembra[conf].sembrados[0];
    return (
      <View style={e.llConf}>
        <Text style={e.llConfNombre}>{conf}</Text>
        <Text style={e.llRonda}>{t.simulador.rondas.comodines}</Text>
        {uno ? (
          <View style={e.llBye}>
            <Text style={e.llN}>1</Text><Casco e={equipos[uno]} tamano={20} />
            <Text style={[e.llNombre, { flexShrink: 1 }]} numberOfLines={1}>{equipos[uno]?.corto}</Text>
          </View>
        ) : null}
        {[1, 2, 3].map((i) => caja(cruces[`${conf}-c${i}`], conf))}
        <Text style={e.llRonda}>{t.simulador.rondas.divisional}</Text>
        {[1, 2].map((i) => caja(cruces[`${conf}-d${i}`], conf))}
        <Text style={e.llRonda}>{t.simulador.rondas.conferencia}</Text>
        {caja(cruces[`${conf}-f`], conf)}
      </View>
    );
  };
  const campeon = equipos[llave.campeon];
  const pc = pintura(campeon);
  return (
    <View style={{ gap: 12 }}>
      <View style={e.llDos}>{conferencia("AFC")}{conferencia("NFC")}</View>
      <View style={e.llSb}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={e.llRonda}>{t.simulador.rondas.super_bowl}</Text>
          {caja(cruces.sb, null)}
        </View>
        {campeon ? (
          <View style={[e.llCampeon, { backgroundColor: pc.fondo }]}>
            <View style={e.llCasco}><Casco e={campeon} tamano={40} /></View>
            <Text style={[e.llCampeonNombre, { color: pc.tinta }]} numberOfLines={2}>{campeon.nombre}</Text>
            <Text style={[e.llCampeonSub, { color: pc.tinta }]}>{t.simulador.campeon}</Text>
          </View>
        ) : null}
      </View>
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
  llDos: { flexDirection: "row", gap: 8 },
  llConf: { flex: 1, minWidth: 0, gap: 6 },
  llConfNombre: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, textAlign: "center" },
  llRonda: { fontFamily: fuente.textoFuerte, fontSize: 11, color: color.tinta3, textAlign: "center", marginTop: 4 },
  llCruce: { gap: 3, padding: 4, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.92)", borderWidth: 1, borderColor: color.linea },
  llTuyo: { borderWidth: 2.5, borderColor: color.lima },
  ll: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 6, borderRadius: 10 },
  llN: { width: 11, textAlign: "center", fontFamily: fuente.titulo, fontSize: 12, color: color.tinta3 },
  llNombre: { flexShrink: 1, fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta },
  llCasco: { backgroundColor: "#fff", borderRadius: 99, padding: 2 },
  llBye: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 10, borderRadius: 14, backgroundColor: color.velo },
  llSb: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  llCampeon: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 18 },
  llCampeonNombre: { fontFamily: fuente.titulo, fontSize: 16, textAlign: "center", letterSpacing: -0.3 },
  llCampeonSub: { fontFamily: fuente.textoFuerte, fontSize: 11, opacity: 0.8 },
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
