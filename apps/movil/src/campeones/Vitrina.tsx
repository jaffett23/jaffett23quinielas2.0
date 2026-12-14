/**
 * La vitrina (la de la variante A, dentro de D3 · C): en Yo y en la ficha que ven los demás,
 * un estante con cada título. Sin títulos no se enseña nada: no hay estante vacío.
 */
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { type Titulo, useVitrina } from "./datos";
import { Copa } from "./Sello";

/** El anillo del país; el grupo lleva a dos personas; Último en pie y Fantasy, la copa. */
function Icono({ ti }: { ti: Titulo }) {
  const tinta = color.campeonTinta;
  if (ti.juego !== "quiniela") return <Copa tamano={22} />;
  if (ti.ambito === "grupo") return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={tinta} strokeWidth={2} strokeLinecap="round">
      <Circle cx={9} cy={8} r={3.2} /><Circle cx={16.5} cy={9} r={2.6} />
      <Path d="M3.5 19c.6-3.4 2.8-5 5.5-5s4.9 1.6 5.5 5M14.5 14.3c2.6-.4 5 1 5.6 4.7" />
    </Svg>
  );
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={tinta} strokeWidth={2} strokeLinejoin="round">
      <Circle cx={12} cy={15} r={5.5} /><Path d="M12 3.5l3 3-3 3-3-3z" />
    </Svg>
  );
}

/** «Apertura 2026» → «Apertura 26»: en la losa cabe mejor y se sigue leyendo. */
const corta = (temporada: string) => temporada.replace(/\b(19|20)(\d{2})\b/, "$2");

export function Vitrina({ usuario, conRotulo = true }: { usuario: string | null; conRotulo?: boolean }) {
  const titulos = useVitrina(usuario).data ?? [];
  if (titulos.length === 0) return null;
  return (
    <View style={e.caja} testID="vitrina">
      {conRotulo ? <Text style={e.rotulo}>{t.campeones.vitrina}</Text> : null}
      <View style={e.estante}>
        {titulos.map((ti, i) => {
          const arriba = ti.ambito === "grupo" ? ti.grupo ?? t.campeones.grupo : ti.liga_nombre;
          const abajo = ti.ambito === "grupo" ? `${ti.liga_nombre} · ${corta(ti.temporada)}` : corta(ti.temporada);
          return (
            <View key={`${ti.liga}-${ti.temporada}-${ti.ambito}-${i}`} style={e.losa} accessibilityLabel={`${t.campeones.campeon} · ${arriba} · ${ti.temporada}`}>
              <Icono ti={ti} />
              <Text style={e.losaTitulo} numberOfLines={1}>{arriba}</Text>
              <Text style={e.losaNota} numberOfLines={1}>{abajo}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  caja: { gap: 8 },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta2, paddingHorizontal: 4 },
  estante: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  losa: { width: "31.5%", minWidth: 96, flexGrow: 1, maxWidth: 170, alignItems: "center", gap: 3, paddingVertical: 12, paddingHorizontal: 8, borderRadius: radio.boton + 4, backgroundColor: color.campeonVelo, borderWidth: 1.5, borderColor: color.campeon },
  losaTitulo: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta, maxWidth: "100%" },
  losaNota: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, maxWidth: "100%" },
});
