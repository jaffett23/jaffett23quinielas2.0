/**
 * Los paquetes de Coin (artefacto 44, compra B; elegida el 7 de diciembre de 2026). En la hoja del
 * corazón van en lista, con el que alcanza marcado; en el monedero, en una fila de tres. Pagar y
 * gastar son dos «sí» distintos: al volver de la tienda sube tu saldo y el corazón pide el suyo.
 */
import { paqueteQueAlcanza } from "@jaffett23/reglas";
import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { useSesion } from "@/sesion/Sesion";
import { asentar, color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Coin } from "@/ui/Coin";
import type { Monedero } from "./datos";
import { comprarPaquete, limpiaCompra, tiendaDisponible, useCompra, usePrecios } from "./tienda";

/** `falta` pinta la lista de la hoja del corazón; sin él, la fila del monedero. */
export function Paquetes({ paquetes, falta }: { paquetes: Monedero["paquetes"]; falta?: number }) {
  const cuenta = useSesion().sesion?.user.id;
  const compra = useCompra();
  const { precios, cargando, fallo, reintentar } = usePrecios(paquetes.map((p) => p.clave));
  if (!tiendaDisponible || !cuenta || compra.paso === "pendiente") return null;
  if (fallo) return <Boton papel="claro" texto={t.coin.reintentar} alPulsar={reintentar} testID="paquetes-reintentar" />;

  // La tienda manda: un paquete que todavía no vende no se enseña.
  const visibles = precios ? paquetes.filter((p) => precios[p.clave]) : cargando ? paquetes : [];
  if (!visibles.length) return null;
  const alcanza = falta == null ? null : paqueteQueAlcanza(falta, visibles)?.clave;
  const cobrando = compra.paso === "cobrando" ? compra.clave : null;
  const lista = falta != null;

  return (
    <View style={lista ? e.lista : e.fila} testID="paquetes">
      {visibles.map((p) => {
        const precio = precios?.[p.clave];
        const marcado = p.clave === alcanza;
        const inactivo = !precio || cobrando != null;
        return (
          <Pressable key={p.clave} disabled={inactivo} testID={`paquete-${p.clave}`}
            onPress={() => { void Haptics.selectionAsync().catch(() => {}); comprarPaquete(p.clave, cuenta); }}
            accessibilityRole="button" accessibilityLabel={`${t.coin.comprar} ${p.coin} ${t.coin.nombre}${precio ? `, ${precio}` : ""}`}
            accessibilityState={{ disabled: inactivo, busy: cobrando === p.clave }}
            style={({ pressed }) => [lista ? e.renglon : e.columna, marcado && e.alcanza, pressed && e.pulsado, cobrando != null && cobrando !== p.clave && e.apagado]}>
            <View style={lista ? e.cantidad : e.cantidadColumna}>
              <Coin tamano={lista ? 20 : 24} />
              <Text style={lista ? e.cifra : e.cifraColumna}>{p.coin}</Text>
            </View>
            <View style={[e.precio, !lista && e.precioColumna, marcado && e.precioMarcado]}>
              {!precio || cobrando === p.clave ? <ActivityIndicator size="small" color={marcado ? color.fondo : color.tinta2} />
                : <Text style={[e.precioTexto, marcado && e.precioTextoMarcado]} numberOfLines={1} adjustsFontSizeToFit>{precio}</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Cómo terminó: llegó, falta que se acredite o no se completó. Se borra al cerrar la hoja. */
export function EstadoCompra({ visible }: { visible: boolean }) {
  const compra = useCompra();
  useEffect(() => { if (!visible) limpiaCompra(); }, [visible]);
  if (compra.paso === "libre" || compra.paso === "cobrando") return null;
  if (compra.paso === "listo") {
    return (
      <Animated.View entering={FadeIn.duration(180)} style={[e.estado, e.bien]} accessibilityLiveRegion="polite" testID="compra-listo">
        <Animated.View entering={ZoomIn.springify().damping(asentar.damping).stiffness(asentar.stiffness)}><Coin tamano={28} /></Animated.View>
        <View style={e.estadoTextos}><Text style={e.estadoTitulo}>+{compra.coin} {t.coin.nombre}</Text><Text style={[e.estadoTexto, e.bienTexto]}>{t.coin.yaEnSaldo}</Text></View>
      </Animated.View>
    );
  }
  if (compra.paso === "pendiente") {
    return (
      <>
        <Animated.View entering={FadeIn.duration(180)} style={[e.estado, e.espera]} accessibilityLiveRegion="polite" testID="compra-pendiente">
          <ActivityIndicator color={color.ambarTinta} />
          <View style={e.estadoTextos}><Text style={e.estadoTitulo}>{t.coin.pagoPendiente}</Text><Text style={[e.estadoTexto, e.esperaTexto]}>{t.coin.pagoPendienteNota}</Text></View>
        </Animated.View>
        <Boton papel="claro" texto={t.coin.entendido} alPulsar={limpiaCompra} testID="compra-entendido" />
      </>
    );
  }
  return (
    <Animated.View entering={FadeIn.duration(180)} style={[e.estado, e.mal]} accessibilityLiveRegion="polite" testID="compra-fallo">
      <Text style={e.equis}>✕</Text>
      <View style={e.estadoTextos}><Text style={e.estadoTitulo}>{t.coin.noSeCompleto}</Text><Text style={[e.estadoTexto, e.malTexto]}>{t.coin.sinCobro}</Text></View>
    </Animated.View>
  );
}

const e = StyleSheet.create({
  lista: { gap: 8 },
  fila: { flexDirection: "row", gap: 6 },
  renglon: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 54, paddingVertical: 9, paddingHorizontal: 13, borderRadius: 18, backgroundColor: color.fondo, borderWidth: 2, borderColor: color.linea },
  columna: { flex: 1, minWidth: 0, alignItems: "center", gap: 8, paddingTop: 12, paddingBottom: 8, paddingHorizontal: 6, borderRadius: 18, backgroundColor: color.fondo, borderWidth: 1, borderColor: color.linea },
  alcanza: { borderColor: color.oro, shadowColor: color.oroCanto, shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
  pulsado: { transform: [{ scale: 0.98 }], backgroundColor: color.oroVelo },
  apagado: { opacity: 0.45 },
  cantidad: { flex: 1, flexDirection: "row", alignItems: "center", gap: 7 },
  cantidadColumna: { alignItems: "center", gap: 3 },
  cifra: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, letterSpacing: -0.4, fontVariant: ["tabular-nums"] },
  cifraColumna: { fontFamily: fuente.titulo, fontSize: 19, color: color.tinta, letterSpacing: -0.4, fontVariant: ["tabular-nums"] },
  precio: { minWidth: 82, height: 34, paddingHorizontal: 11, alignItems: "center", justifyContent: "center", borderRadius: radio.casilla, backgroundColor: color.velo },
  precioColumna: { alignSelf: "stretch", minWidth: 0, paddingHorizontal: 6 },
  precioMarcado: { backgroundColor: color.tinta },
  precioTexto: { fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta, fontVariant: ["tabular-nums"] },
  precioTextoMarcado: { color: color.fondo },
  estado: { flexDirection: "row", alignItems: "center", gap: 11, padding: 13, borderRadius: 18 },
  estadoTextos: { flex: 1, minWidth: 0, gap: 1 },
  estadoTitulo: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  estadoTexto: { fontFamily: fuente.texto, fontSize: 12.5 },
  bien: { backgroundColor: color.verdeVelo }, bienTexto: { color: color.verdeTinta },
  espera: { backgroundColor: color.ambarVelo }, esperaTexto: { color: color.oroTinta },
  mal: { backgroundColor: color.rojoVelo }, malTexto: { color: color.rojoTinta },
  equis: { width: 28, textAlign: "center", fontFamily: fuente.textoNegro, fontSize: 18, color: color.rojoTinta },
});
