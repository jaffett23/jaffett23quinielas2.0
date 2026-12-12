/**
 * La lista corta de tableros arriba de los partidos (artefacto 55): «Tu país», que vale también
 * para tus grupos generales, y un tablero por cada grupo con elección propia. Tocar uno hace que
 * los partidos de abajo elijan para él. «La de mi país» copia tu elección general con un toque.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Corazones } from "@/ui/Corazones";
import { Prenda } from "@/ui/Prenda";
import { Vidrio } from "@/ui/Vidrio";
import { estiloCrearUep, PastillasUep } from "@/grupos/CrearUep";
import type { MiGrupo } from "@/grupos/datos";
import type { EquipoUep, PartidoUep } from "./datos";
import type { TableroGrupo } from "./datos-tableros";

export type Elegido = { partido_id: number; equipo_id: number } | null;

/** El equipo elegido y su rival, buscados en los partidos de la jornada. */
export function equipoDe(partidos: PartidoUep[], e: Elegido): { eq: EquipoUep; rival: EquipoUep } | null {
  if (!e) return null;
  const p = partidos.find((x) => x.partido_id === e.partido_id);
  if (!p) return null;
  return p.local.id === e.equipo_id ? { eq: p.local, rival: p.visitante } : { eq: p.visitante, rival: p.local };
}
export const equipoPorId = (partidos: PartidoUep[], id: number | null | undefined): EquipoUep | null => {
  if (id == null) return null;
  for (const p of partidos) { if (p.local.id === id) return p.local; if (p.visitante.id === id) return p.visitante; }
  return null;
};

function Eleccion({ partidos, elegido, deporte }: { partidos: PartidoUep[]; elegido: Elegido; deporte: string }) {
  const x = equipoDe(partidos, elegido);
  if (!x) return <Text style={e.falta}>{t.uep.sinElegir}</Text>;
  return (
    <View style={e.eleccion}>
      <Prenda deporte={deporte} c1={x.eq.c1} c2={x.eq.c2} patron={x.eq.patron} tamano={22} />
      <Text style={e.equipo} numberOfLines={1}>{x.eq.nombre}</Text>
      <View style={estiloCrearUep.pild}><Text style={estiloCrearUep.pildTexto}>{t.uep.vs} {x.rival.abrev || x.rival.nombre}</Text></View>
    </View>
  );
}

type Props = {
  partidos: PartidoUep[]; deporte: string;
  pais: { vidas: number; compradas: number; elegido: Elegido; jugando: boolean };
  generales: MiGrupo[]; tableros: TableroGrupo[]; jornadaId: number | null;
  activo: string; alActivar: (id: string) => void;
  /** Copiar la elección del país a un tablero; null si no se puede. */
  copiable: (tg: TableroGrupo) => boolean; alCopiar: (tg: TableroGrupo) => void; copiando: string | null;
};

export function Tableros({ partidos, deporte, pais, generales, tableros, jornadaId, activo, alActivar, copiable, alCopiar, copiando }: Props) {
  return (
    <View style={e.lista} accessibilityRole="radiogroup">
      <Pressable onPress={() => alActivar("pais")} accessibilityRole="radio" accessibilityState={{ checked: activo === "pais" }} accessibilityLabel={t.gruposUep.tuPais} testID="tablero-pais">
        <Vidrio style={activo === "pais" ? [e.tablero, e.activo] : e.tablero}>
          <View style={e.fila}><Text style={e.nombre} numberOfLines={1}>{t.gruposUep.tuPais}</Text><Corazones vidas={pais.vidas} compradas={pais.compradas} tamano={13} /></View>
          {generales.length > 0 ? <Text style={e.vale} numberOfLines={1}>{t.gruposUep.valeTambien} {generales.map((g) => g.nombre).join(", ")}</Text> : null}
          <Eleccion partidos={partidos} elegido={pais.elegido} deporte={deporte} />
        </Vidrio>
      </Pressable>
      {tableros.map((tg) => {
        const tb = tg.tablero;
        const mismaJornada = !!tb && tb.jornada_id === jornadaId;
        const elegido = tb && mismaJornada ? tb.elegido : null;
        const on = activo === tg.grupo.id;
        return (
          <Pressable key={tg.grupo.id} onPress={() => alActivar(tg.grupo.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={tg.grupo.nombre} testID={`tablero-${tg.grupo.id}`}>
            <Vidrio style={on ? [e.tablero, e.activo] : e.tablero}>
              <View style={e.fila}>
                <Text style={e.nombre} numberOfLines={1}>{tg.grupo.nombre}</Text>
                {tg.grupo.uep_dificultad === "dificil"
                  ? <View style={[estiloCrearUep.pild, estiloCrearUep.pildDificil]}><Text style={[estiloCrearUep.pildTexto, { color: "#fff" }]}>{t.gruposUep.dificil}</Text></View>
                  : <View style={estiloCrearUep.pild}><Text style={estiloCrearUep.pildTexto}>{t.gruposUep.normal}</Text></View>}
                <PastillasUep eleccion="general" dificultad="normal" vidas={tg.grupo.uep_vidas} />
                {tb?.vidas != null ? <Corazones vidas={tb.vidas} base={tb.vidas_total ?? tg.grupo.uep_vidas ?? 5} tamano={13} /> : null}
              </View>
              {tb?.estado === "fuera" ? <Text style={e.falta}>{t.uep.fuera}</Text>
                : elegido ? <Eleccion partidos={partidos} elegido={elegido} deporte={deporte} />
                : tb?.estado === "jugando" && mismaJornada ? (
                  <View style={e.eleccion}>
                    <Text style={[e.falta, { flex: 1 }]}>{t.uep.sinElegir}</Text>
                    {copiable(tg) ? (
                      <Pressable onPress={() => alCopiar(tg)} disabled={copiando === tg.grupo.id} style={[e.mini, e.miniClaro]} accessibilityRole="button" accessibilityLabel={`${t.gruposUep.laDeMiPais}: ${tg.grupo.nombre}`} testID={`copiar-${tg.grupo.id}`}>
                        <Text style={e.miniTexto}>{t.gruposUep.laDeMiPais}</Text>
                      </Pressable>
                    ) : null}
                    {!on ? <View style={e.mini}><Text style={[e.miniTexto, { color: "#fff" }]}>{t.gruposUep.elegirAqui}</Text></View> : null}
                  </View>
                ) : null}
            </Vidrio>
          </Pressable>
        );
      })}
    </View>
  );
}

/** El castigo de Difícil (Memoria): te enteras al empezar el partido del repetido. */
export function Castigo({ repitio, jornada, vetado }: { repitio: EquipoUep | null; jornada: number; vetado: EquipoUep | null }) {
  return (
    <View style={e.castigo} testID="uep-castigo" accessibilityLiveRegion="polite">
      <Text style={e.castigoCorazon}>−1</Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={e.castigoTitulo}>{t.gruposUep.repetiste}{repitio ? ` ${repitio.nombre}` : ""} {t.gruposUep.enLa} {t.uep.j}{jornada}</Text>
        <Text style={e.castigoTexto}>{t.gruposUep.castigo} {vetado ? vetado.nombre : ""} {t.gruposUep.vetadoEsta}</Text>
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  lista: { gap: 8 },
  tablero: { borderRadius: 20, paddingVertical: 10, paddingHorizontal: 12, gap: 6, borderWidth: 1.5, borderColor: "transparent" },
  activo: { borderColor: color.magenta },
  fila: { flexDirection: "row", alignItems: "center", gap: 8 },
  nombre: { flex: 1, minWidth: 0, fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta },
  vale: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta2 },
  eleccion: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 26 },
  equipo: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta, flexShrink: 1 },
  falta: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.ambarTinta },
  mini: { height: 28, paddingHorizontal: 12, borderRadius: radio.pildora, backgroundColor: color.magenta, justifyContent: "center" },
  miniClaro: { backgroundColor: color.velo },
  miniTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.tinta },
  castigo: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: "#1B1530" },
  castigoCorazon: { fontFamily: fuente.titulo, fontSize: 20, color: color.rojo, fontVariant: ["tabular-nums"] },
  castigoTitulo: { fontFamily: fuente.textoNegro, fontSize: 13, color: "#fff" },
  castigoTexto: { fontFamily: fuente.texto, fontSize: 12, color: "rgba(255,255,255,0.75)" },
});
