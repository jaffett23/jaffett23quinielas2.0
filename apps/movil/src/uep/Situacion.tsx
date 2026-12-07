/**
 * Tu situación en Último en pie, arriba de todo: qué te toca hacer o cómo va tu
 * equipo. Un estado a la vez, del más urgente al más tranquilo.
 */
import { marchaEleccion } from "@jaffett23/reglas";
import { StyleSheet, Text, View } from "react-native";
import { textoDia, textoHora } from "@/liga/fechas";
import { EnVivo } from "@/liga/EnVivo";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Cierre } from "@/ui/Cierre";
import { Prenda } from "@/ui/Prenda";
import { useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import type { Uep } from "./datos";

type Tono = "neutro" | "falta" | "bien" | "riesgo" | "fuera";

function Caja({ tono, children }: { tono: Tono; children: React.ReactNode }) {
  return <Vidrio style={[e.caja, TONO[tono]]}><View style={e.fila}>{children}</View></Vidrio>;
}

/** Por qué estás fuera: la jornada y el equipo con que caíste. Lo usa también «Volver» (Coin). */
export function detalleFuera(d: Uep): string {
  const caida = d.historial.find((h) => !h.anulada && marchaEleccion(h) === "fallo");
  return caida ? `${t.uep.caiste} ${caida.jornada} ${t.uep.con} ${caida.equipo.nombre}.` : t.uep.sinVidas;
}

export function Situacion({ d }: { d: Uep }) {
  const ahora = useAhora();
  const vidas = d.yo.vidas;
  const vidasTexto = `${vidas} ${vidas === 1 ? t.uep.vida : t.uep.vidas}`;

  if (!d.jornada) {
    return (
      <Caja tono="neutro">
        <View style={e.texto}>
          <Text style={e.titulo}>{t.uep.temporadaTerminada}</Text>
          <Text style={e.detalle}>{d.yo.puesto ? `${t.uep.terminaste} ${d.yo.puesto}.º ${t.uep.con} ${vidasTexto}.` : t.uep.noJugaste}</Text>
        </View>
      </Caja>
    );
  }
  if (d.yo.fuera) {
    return (
      <Caja tono="fuera">
        <View style={e.texto}>
          <Text style={e.titulo}>{t.uep.estasFuera}{d.yo.puesto ? ` · ${d.yo.puesto}.º ${t.uep.de} ${d.yo.jugadores}` : ""}</Text>
          <Text style={e.detalle}>{detalleFuera(d)}</Text>
        </View>
      </Caja>
    );
  }

  const partido = d.eleccion ? d.partidos.find((p) => p.partido_id === d.eleccion!.partido_id) : undefined;
  if (!partido) {
    const quedan = d.partidos.some((p) => p.estatus === "programado" && new Date(p.inicia_en).getTime() > ahora);
    if (!quedan) {
      return <Caja tono="riesgo"><View style={e.texto}><Text style={e.titulo}>{t.uep.noElegiste}</Text><Text style={e.detalle}>{t.uep.pierdesUna}</Text></View></Caja>;
    }
    return (
      <Caja tono="falta">
        <View style={e.texto}>
          <Text style={e.titulo}>{t.uep.eligeAntes} {d.cierra_en ? `${textoDia(d.cierra_en)}, ${textoHora(d.cierra_en)}` : ""}</Text>
          <Text style={e.detalle}>{t.uep.sinEleccion}</Text>
        </View>
        {d.cierra_en ? <Cierre hasta={d.cierra_en} /> : null}
      </Caja>
    );
  }

  const esLocal = partido.local.id === d.eleccion!.equipo_id;
  const mio = esLocal ? partido.local : partido.visitante, rival = esLocal ? partido.visitante : partido.local;
  const mios = esLocal ? partido.goles_local : partido.goles_visitante, suyos = esLocal ? partido.goles_visitante : partido.goles_local;
  const marcha = marchaEleccion({ estatus: partido.estatus, mios, suyos });
  const prenda = <Prenda deporte={d.deporte} c1={mio.c1} c2={mio.c2} patron={mio.patron} tamano={40} />;
  const marcador = `${partido.local.nombre} ${partido.goles_local ?? 0}–${partido.goles_visitante ?? 0} ${partido.visitante.nombre}`;

  if (marcha === "por_jugar") {
    return (
      <Caja tono="neutro">
        {prenda}
        <View style={e.texto}>
          <Text style={e.titulo}>{mio.nombre}</Text>
          <Text style={e.detalle}>{esLocal ? t.uep.recibeA : t.uep.visitaA} {rival.nombre} · {textoDia(partido.inicia_en)}, {textoHora(partido.inicia_en)}</Text>
          <Text style={e.detalle}>{t.uep.puedesCambiar}</Text>
        </View>
      </Caja>
    );
  }
  if (marcha === "anulada") {
    return <Caja tono="neutro">{prenda}<View style={e.texto}><Text style={e.titulo}>{t.uep.anulada}</Text><Text style={e.detalle}>{t.uep.anuladaDetalle}</Text></View></Caja>;
  }
  if (marcha === "va_ganando" || marcha === "en_riesgo") {
    return (
      <Caja tono={marcha === "va_ganando" ? "bien" : "riesgo"}>
        {prenda}
        <View style={e.texto}>
          <Text style={e.titulo}>{marcador}</Text>
          <View style={e.vivo}><EnVivo minuto={partido.minuto} /><Text style={e.detalle}>· {marcha === "va_ganando" ? t.uep.vaGanando : mios === suyos ? t.uep.empataRiesgo : t.uep.vaPerdiendoRiesgo}</Text></View>
        </View>
      </Caja>
    );
  }
  return (
    <Caja tono={marcha === "gano" ? "bien" : "riesgo"}>
      {prenda}
      <View style={e.texto}>
        <Text style={e.titulo}>{marcador}</Text>
        <Text style={e.detalle}>{marcha === "gano" ? `${t.uep.gano} ${mio.nombre}: ${t.uep.conservas} ${vidasTexto}.` : t.uep.noGano}</Text>
      </View>
    </Caja>
  );
}

const TONO = StyleSheet.create({
  neutro: {},
  falta: { borderWidth: 1.5, borderStyle: "dashed", borderColor: "#BDB8C6" },
  bien: { borderWidth: 1.5, borderColor: color.verde },
  riesgo: { borderWidth: 1.5, borderColor: color.rojo },
  fuera: { opacity: 0.85 },
});

const e = StyleSheet.create({
  caja: { padding: 14, borderRadius: radio.tarjeta },
  fila: { flexDirection: "row", alignItems: "center", gap: 12 },
  texto: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, letterSpacing: -0.2 },
  detalle: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2 },
  vivo: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
});
