/**
 * La tabla de Fantasy (artefacto 50 · Tabla C, elegida el 8 dic 2026): los tres primeros con su
 * Blobatar, tu lugar en grande y los que tienes cerca. Sin desempate: con los mismos puntos se
 * comparte el lugar (rank() en fantasy_tabla).
 * Tocar a alguien (artefacto 81 · A, 21 dic 2026) abre su Mini cancha pegada a su fila; tocarte a
 * ti lleva a tu Plantilla (D7).
 */
import { useRef, useState, type Ref } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type HostInstance } from "react-native";
import { useSesion } from "@/sesion/Sesion";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Blobatar } from "@/ui/Blobatar";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";
import { CuadroJornada, type Ancla } from "./CuadroJornada";
import type { Ambito, FilaTablaFantasy, TablaFantasy } from "./datos";

type Props = {
  tabla: TablaFantasy | undefined; cargando: boolean; ambito: Ambito; alAmbito: (a: Ambito) => void;
  jornada: { id: number; nombre: string } | null; deJornada: boolean; alDeJornada: (v: boolean) => void;
  temporada: number | undefined; alTuPlantilla: () => void;
};

const miles = (n: number) => n.toLocaleString("en-US");

export function Tabla({ tabla, cargando, ambito, alAmbito, jornada, deJornada, alDeJornada, temporada, alTuPlantilla }: Props) {
  const { sesion } = useSesion();
  const yo = sesion?.user.id;
  const nodos = useRef(new Map<string, HostInstance>());
  const [abierto, setAbierto] = useState<{ fila: FilaTablaFantasy; ancla: Ancla | null } | null>(null);
  const guardar = (id: string) => (v: HostInstance | null) => { if (v) nodos.current.set(id, v); else nodos.current.delete(id); };
  const tocar = (f: FilaTablaFantasy) => {
    if (f.usuario_id === yo) { alTuPlantilla(); return; }
    const nodo = nodos.current.get(f.usuario_id);
    if (!nodo) { setAbierto({ fila: f, ancla: null }); return; }
    nodo.measureInWindow((x, y, ancho, alto) => setAbierto({ fila: f, ancla: { x, y, ancho, alto } }));
  };
  return (
    <View style={e.caja}>
      <Segmento<Ambito> opciones={[["pais", t.fantasy.pais], ["amigos", t.fantasy.amigos]]} valor={ambito} alCambiar={alAmbito} />
      {jornada ? (
        <View style={e.chips} accessibilityRole="tablist">
          <Chip texto={t.fantasy.edicion} activo={!deJornada} alPulsar={() => alDeJornada(false)} />
          <Chip texto={jornada.nombre} activo={deJornada} alPulsar={() => alDeJornada(true)} />
        </View>
      ) : null}
      {cargando ? <ActivityIndicator color={color.magenta} style={{ marginTop: 24 }} /> : !tabla || tabla.total === 0 ? (
        <Text style={e.vacio}>{t.fantasy.sinTabla}</Text>
      ) : (
        <>
          <View style={e.podio}>
            {tabla.podio.slice(0, 3).map((f, i) => (
              <Podio key={f.usuario_id} ref={guardar(f.usuario_id)} f={f} primero={i === 0} mio={f.usuario_id === yo}
                tocado={abierto?.fila.usuario_id === f.usuario_id} alPulsar={() => tocar(f)} />
            ))}
          </View>
          {tabla.yo ? (
            <Vidrio style={e.lugar}>
              <Text style={e.lugarCifra} accessibilityLabel={`${tabla.yo.lugar} ${t.fantasy.de} ${tabla.total}`}>
                {miles(tabla.yo.lugar)}<Text style={e.lugarDe}> {t.fantasy.de} {miles(tabla.total)}</Text>
              </Text>
              <View style={e.lugarPuntos}><Text style={e.lugarPuntosTexto}>{tabla.yo.puntos} {t.fantasy.pts}</Text></View>
            </Vidrio>
          ) : null}
          {tabla.cerca.length ? (
            <Vidrio style={e.lista}>
              {tabla.cerca.map((f) => (
                <Fila key={f.usuario_id} ref={guardar(f.usuario_id)} f={f} mio={f.usuario_id === yo}
                  tocado={abierto?.fila.usuario_id === f.usuario_id} alPulsar={() => tocar(f)} />
              ))}
            </Vidrio>
          ) : null}
        </>
      )}
      <CuadroJornada temporada={temporada} fila={abierto?.fila ?? null} ancla={abierto?.ancla ?? null} alCerrar={() => setAbierto(null)} />
    </View>
  );
}

function Chip({ texto, activo, alPulsar }: { texto: string; activo: boolean; alPulsar: () => void }) {
  return (
    <Pressable onPress={alPulsar} style={[e.chip, activo && e.chipActivo]} accessibilityRole="tab" accessibilityState={{ selected: activo }}>
      <Text style={[e.chipTexto, activo && e.chipTextoActivo]}>{texto}</Text>
    </Pressable>
  );
}

type PropsFila = { f: FilaTablaFantasy; mio: boolean; tocado: boolean; alPulsar: () => void; ref?: Ref<HostInstance> };

function Podio({ f, primero, mio, tocado, alPulsar, ref }: PropsFila & { primero: boolean }) {
  return (
    <Pressable ref={ref} onPress={alPulsar} style={({ pressed }) => [e.podioToque, pressed && e.apretado]} accessibilityRole="button"
      accessibilityLabel={`${f.lugar}. ${f.usuario}${mio ? ` (${t.fantasy.tu})` : ""}, ${f.puntos} ${t.fantasy.pts}`} testID={`tabla-${f.usuario}`}>
    <Vidrio style={[e.podioCaja, primero ? e.podioPrimero : {}, mio ? e.podioMio : {}, tocado ? e.tocado : {}]}>
      <Text style={e.podioLugar}>{f.lugar}</Text>
      <Blobatar usuario={f.usuario} semilla={f.blobatar?.semilla} puestos={f.blobatar?.equipados?.puestos ?? []} tamano={40} quieto />
      <Text style={e.podioUsuario} numberOfLines={1}>{f.usuario}</Text>
      <Text style={e.podioPuntos}>{f.puntos}</Text>
    </Vidrio>
    </Pressable>
  );
}

function Fila({ f, mio, tocado, alPulsar, ref }: PropsFila) {
  return (
    <Pressable ref={ref} onPress={alPulsar} style={({ pressed }) => [e.fila, mio && e.filaMia, tocado && e.filaTocada, pressed && e.apretado]} accessibilityRole="button"
      accessibilityLabel={`${f.lugar}. ${f.usuario}${mio ? ` (${t.fantasy.tu})` : ""}, ${f.puntos} ${t.fantasy.pts}`} testID={`tabla-${f.usuario}`}>
      <Text style={e.filaLugar}>{f.lugar}</Text>
      <Blobatar usuario={f.usuario} tamano={30} quieto />
      <Text style={e.filaUsuario} numberOfLines={1}>{f.usuario}{mio ? <Text style={e.filaTu}> · {t.fantasy.tu}</Text> : null}</Text>
      <Text style={e.filaPuntos}>{f.puntos}</Text>
    </Pressable>
  );
}

const e = StyleSheet.create({
  caja: { gap: 10 },
  chips: { flexDirection: "row", gap: 6 },
  chip: { paddingHorizontal: 12, height: 30, borderRadius: radio.pildora, justifyContent: "center", backgroundColor: color.velo },
  chipActivo: { backgroundColor: color.tinta },
  chipTexto: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta2 },
  chipTextoActivo: { color: "#fff" },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
  podio: { flexDirection: "row", gap: 8 },
  podioToque: { flex: 1, minWidth: 0 },
  apretado: { transform: [{ scale: 0.98 }] },
  tocado: { borderColor: color.magenta, borderWidth: 2 },
  filaTocada: { backgroundColor: "rgba(239, 48, 147, 0.08)" },
  podioCaja: { flex: 1, minWidth: 0, alignItems: "center", gap: 4, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 20 },
  podioPrimero: { backgroundColor: "rgba(239, 48, 147, 0.10)", borderColor: "rgba(239, 48, 147, 0.35)" },
  podioMio: { borderColor: color.limaTinta },
  podioLugar: { position: "absolute", top: 7, left: 10, fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta2 },
  podioUsuario: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta, maxWidth: "100%" },
  podioPuntos: { fontFamily: fuente.titulo, fontSize: 17, color: color.tinta, fontVariant: ["tabular-nums"] },
  lugar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderRadius: radio.tarjeta },
  lugarCifra: { fontFamily: fuente.titulo, fontSize: 44, color: color.tinta, letterSpacing: -1.4, fontVariant: ["tabular-nums"] },
  lugarDe: { fontFamily: fuente.textoFuerte, fontSize: 14, letterSpacing: 0, color: color.tinta2 },
  lugarPuntos: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radio.pildora, backgroundColor: color.lima },
  lugarPuntosTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  lista: { borderRadius: radio.tarjeta, overflow: "hidden" },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.linea },
  filaMia: { backgroundColor: "rgba(216, 255, 94, 0.45)" },
  filaLugar: { width: 40, fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta2, fontVariant: ["tabular-nums"] },
  filaUsuario: { flex: 1, minWidth: 0, fontFamily: fuente.textoFuerte, fontSize: 14, color: color.tinta },
  filaTu: { color: color.tinta2 },
  filaPuntos: { fontFamily: fuente.titulo, fontSize: 17, color: color.tinta, fontVariant: ["tabular-nums"] },
});
