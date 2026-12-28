/**
 * El corazón extra de Último en pie (artefacto 44, corazón A + la tarjeta de la B cuando estás
 * fuera, compra B; elegidos el 7 de diciembre de 2026):
 *   - Hueco: la píldora «+♥» justo después de tus vidas, donde quedará el comprado. Late suave.
 *     Si no hay nada que comprar (tope, partido en juego, Coin apagado), no está.
 *   - TarjetaVolver: cuando estás fuera, la tarjeta grande con «Volver».
 *   - HojaCorazon: el corazón, cuántos van, el precio en el botón y tu saldo. Si no te alcanza,
 *     cuánto falta y, en el teléfono, los paquetes: al volver de la tienda sube el saldo y el
 *     corazón pide su propia confirmación.
 * Postgres decide si se puede y cobra el precio que se enseñó (comprar_corazon).
 */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from "react-native-reanimated";
import { Hoja } from "@/grupos/Piezas";
import { asentar, color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Coin, Corazon } from "@/ui/Coin";
import { Corazones } from "@/ui/Corazones";
import { Vidrio } from "@/ui/Vidrio";
import { codigoCoin, type EstadoCorazon, useComprarCorazon, useMonedero } from "./datos";
import { Tienes } from "./Monedero";
import { EstadoCompra, Paquetes } from "./Paquetes";
import { precioEnBoton } from "./precio";

export function Hueco({ alPulsar }: { alPulsar: () => void }) {
  const late = useSharedValue(0);
  useEffect(() => {
    late.value = withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 }), withTiming(0, { duration: 1000 })), -1);
  }, [late]);
  const anillo = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - late.value), transform: [{ scale: 1 + late.value * 0.35 }] }));
  return (
    <Pressable onPress={alPulsar} hitSlop={10} accessibilityRole="button" accessibilityLabel={t.coin.corazonExtra} testID="uep-hueco" style={e.hueco}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, e.anillo, anillo]} />
      <Text style={e.huecoMas}>+</Text>
      <Corazon tamano={14} />
    </Pressable>
  );
}

export function TarjetaVolver({ estado, detalle, alPulsar }: { estado: EstadoCorazon; detalle: string; alPulsar: () => void }) {
  return (
    <Vidrio style={e.heroe}>
      <View style={e.heroeDentro} testID="uep-volver">
        <Corazon tamano={56} mas />
        <Text style={e.heroeTitulo}>{t.uep.estasFuera}</Text>
        <Text style={e.detalle}>{detalle}</Text>
        <View style={e.ancho}>
          <Boton papel="azul" texto={t.coin.volver} alPulsar={alPulsar} testID="uep-volver-boton" etiqueta={`${t.coin.volver} · ${estado.precio} ${t.coin.nombre}`}
            alFinal={<View style={e.fila}><Text style={e.volverPunto}>·</Text><Coin tamano={16} /><Text style={e.volverCifra}>{estado.precio}</Text></View>} />
        </View>
      </View>
    </Vidrio>
  );
}

type PropsHoja = { visible: boolean; alCerrar: () => void; liga: string; nombre: string; vidas: number; compradas: number; estado: EstadoCorazon };

export function HojaCorazon({ visible, alCerrar, liga, nombre, vidas, compradas, estado }: PropsHoja) {
  const comprar = useComprarCorazon(liga);
  const [aviso, setAviso] = useState<string | null>(null);
  // Lo que quedó al comprar: la respuesta de Postgres trae tus vidas; la pantalla de atrás tarda un momento en releerse.
  const [hecho, setHecho] = useState<{ vidas: number; compradas: number; numero: number } | null>(null);
  const cerrar = () => { alCerrar(); setAviso(null); comprar.reset(); };
  const falta = estado.precio - estado.saldo;
  const paquetes = useMonedero(visible && falta > 0).data?.paquetes ?? [];
  const numero = hecho?.numero ?? Math.min(estado.compradas + 1, estado.tope);

  return (
    <Hoja visible={visible} alCerrar={cerrar} alTerminarDeCerrar={() => setHecho(null)} testID="hoja-corazon">
      <View style={e.cab}>
        <Corazon tamano={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={e.titulo}>{t.coin.corazonExtra}</Text>
          <Text style={e.sub} numberOfLines={1}>{numero} {t.coin.de} {estado.tope} · {nombre}</Text>
        </View>
      </View>

      {hecho ? (
        <View style={e.listo} testID="corazon-listo">
          <Text style={e.listoTitulo}>{hecho.vidas} {hecho.vidas === 1 ? t.uep.vida : t.uep.vidas}</Text>
          <Animated.View entering={ZoomIn.springify().damping(asentar.damping).stiffness(asentar.stiffness)}><Corazones vidas={hecho.vidas} compradas={hecho.compradas} tamano={24} /></Animated.View>
          <Tienes saldo={estado.saldo} />
          <View style={e.ancho}><Boton papel="oscuro" texto={t.coin.listo} alPulsar={cerrar} testID="corazon-cerrar" /></View>
        </View>
      ) : (
        <>
          <View style={e.vista}>
            <Corazones vidas={vidas} compradas={compradas} tamano={22} />
            <Latido />
          </View>
          <EstadoCompra visible={visible} />
          {estado.deuda > 0 ? <Text style={e.error}>{t.coin.err.coin_con_deuda}</Text>
            : falta > 0 ? (
              <>
                <View style={e.falta} testID="corazon-falta"><Text style={e.faltaTexto}>{t.coin.teFaltan} {falta}</Text><Coin tamano={14} /></View>
                <Paquetes paquetes={paquetes} falta={falta} />
              </>
            ) : (
              <Boton papel="oro" {...precioEnBoton(estado)} ocupado={comprar.isPending} testID="corazon-comprar"
                alPulsar={() => {
                  setAviso(null);
                  comprar.mutate(estado.precio, {
                    onSuccess: (r) => setHecho({ vidas: r.vidas ?? vidas + 1, compradas: compradas + 1, numero }),
                    onError: (err) => { const c = codigoCoin(err); setAviso(t.coin.err[Object.keys(t.coin.err).find((k) => c.includes(k)) ?? ""] ?? t.aviso.algoFallo); },
                  });
                }} />
            )}
          {aviso ? <Text style={e.error} accessibilityLiveRegion="polite" testID="corazon-aviso">{aviso}</Text> : null}
          <Tienes saldo={estado.saldo} />
        </>
      )}
    </Hoja>
  );
}

/** El corazón por comprar, junto a tus vidas: aparece con un rebote y queda latiendo. */
function Latido() {
  const escala = useSharedValue(0.6);
  useEffect(() => { escala.value = withSpring(1, asentar); }, [escala]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));
  return <Animated.View style={estilo}><Corazon tamano={26} /></Animated.View>;
}

const e = StyleSheet.create({
  hueco: { flexDirection: "row", alignItems: "center", gap: 1, height: 22, paddingLeft: 5, paddingRight: 7, borderRadius: radio.pildora, backgroundColor: color.azulVelo },
  anillo: { borderRadius: radio.pildora, borderWidth: 2, borderColor: color.azul },
  huecoMas: { fontFamily: fuente.textoNegro, fontSize: 13, lineHeight: 15, color: color.azul },
  heroe: { borderRadius: radio.tarjeta, padding: 18, borderWidth: 1.5, borderColor: "rgba(31,134,234,0.35)", backgroundColor: "rgba(31,134,234,0.06)" },
  heroeDentro: { alignItems: "center", gap: 6 },
  heroeTitulo: { fontFamily: fuente.titulo, fontSize: 19, color: color.tinta, letterSpacing: -0.3, marginTop: 2 },
  detalle: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, textAlign: "center" },
  ancho: { alignSelf: "stretch", marginTop: 6 },
  fila: { flexDirection: "row", alignItems: "center", gap: 4 },
  volverPunto: { fontFamily: fuente.textoNegro, fontSize: 15, color: "#fff", opacity: 0.7 },
  volverCifra: { fontFamily: fuente.textoNegro, fontSize: 15, color: "#fff" },
  cab: { flexDirection: "row", alignItems: "center", gap: 12 },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, letterSpacing: -0.3 },
  sub: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2 },
  vista: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 6 },
  falta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, height: 44, borderRadius: radio.campo, backgroundColor: color.velo },
  faltaTexto: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, textAlign: "center" },
  listo: { alignItems: "center", gap: 8, paddingTop: 4 },
  listoTitulo: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, letterSpacing: -0.4 },
});
