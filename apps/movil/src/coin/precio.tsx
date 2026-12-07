/** El precio en Coin dentro de un botón dorado: la moneda, la cifra y, en promoción, el normal tachado. */
import { StyleSheet, Text } from "react-native";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Coin } from "@/ui/Coin";

export function precioEnBoton(p: { precio: number; normal: number }) {
  return {
    texto: String(p.precio),
    icono: <Coin tamano={17} />,
    alFinal: p.normal > p.precio ? <Text style={e.tachado}>{p.normal}</Text> : undefined,
    etiqueta: `${p.precio} ${t.coin.nombre}`,
  };
}


const e = StyleSheet.create({
  tachado: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.oroTinta, opacity: 0.6, textDecorationLine: "line-through" },
});
