/**
 * Tu Coin en Yo (artefacto 44, tienda C con el «+» del saldo que abre los paquetes; elegida el 7
 * de diciembre de 2026):
 *   - SaldoCoin: la píldora dorada junto a la de Chispas. Tocarla abre el monedero.
 *   - HojaMonedero: el saldo grande, los paquetes (cuando la tienda del teléfono exista) y el
 *     libro: cada Coin sabe de dónde vino y en qué se fue.
 *   - Vitrina: arriba de la tienda, las piezas de Coin en una fila que se desliza. Si no hay
 *     ninguna a la venta, no está.
 */
import { PIEZA } from "@jaffett23/reglas";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Hoja } from "@/grupos/Piezas";
import { textoDia, textoHora } from "@/liga/fechas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { BlobatarGrande } from "@/ui/BlobatarGrande";
import { Boton } from "@/ui/Boton";
import { Coin } from "@/ui/Coin";
import { Vidrio } from "@/ui/Vidrio";
import { type Yo, useEquipar } from "@/yo/datos";
import { precioEnBoton } from "./precio";
import { type ArticuloCoin, type AsientoCoin, codigoCoin, type Monedero, useComprarConCoin } from "./datos";
import { tiendaDisponible } from "./tienda";

export function Tienes({ saldo }: { saldo: number }) {
  return (
    <View style={e.tienes} accessibilityLabel={`${t.coin.tienes} ${saldo} ${t.coin.nombre}`} testID="coin-tienes">
      <Text style={e.tienesTexto}>{t.coin.tienes}</Text><Coin tamano={13} /><Text style={e.tienesCifra}>{saldo}</Text>
    </View>
  );
}

/**
 * Los paquetes. Los precios los pone la tienda del teléfono en la moneda de quien compra, así
 * que sin tienda (la web, o un teléfono sin la compilación 2.1.0) no se enseña ninguno.
 */
export function Paquetes(_: { falta?: number }) {
  // Paso 6 (expo-iap): el paquete que alcanza para `falta` irá marcado (paqueteQueAlcanza).
  return null;
}

export function SaldoCoin({ saldo, alPulsar }: { saldo: number; alPulsar: () => void }) {
  return (
    <Pressable onPress={alPulsar} accessibilityRole="button" accessibilityLabel={`${saldo} ${t.coin.nombre}. ${t.coin.abrir}`} hitSlop={6}
      style={[e.saldo, saldo === 0 && e.saldoVacio]} testID="yo-saldo-coin">
      <Coin tamano={16} />
      <Text style={e.saldoCifra}>{saldo}</Text>
      {tiendaDisponible ? <View style={e.mas}><Text style={e.masTexto}>+</Text></View> : null}
    </Pressable>
  );
}

function rotulo(a: AsientoCoin): { que: string; donde: string | null } {
  if (a.motivo === "compra_tienda") {
    const [producto = "", tienda = ""] = (a.detalle ?? "").split(" · ");
    return { que: `${t.coin.motivo.compra_tienda} ${producto.replace(/\D/g, "")}`, donde: t.coin.tiendas[tienda] ?? null };
  }
  if (a.motivo === "corazon") return { que: `${t.coin.motivo.corazon} · ${t.coin.ligas[a.detalle ?? ""] ?? a.detalle ?? ""}`, donde: null };
  if (a.motivo === "articulo") return { que: t.yo.articulo[a.detalle as keyof typeof t.yo.articulo] ?? a.detalle ?? t.coin.motivo.articulo, donde: null };
  return { que: t.coin.motivo[a.motivo] ?? a.motivo, donde: null };
}

function Libro({ libro }: { libro: AsientoCoin[] }) {
  if (!libro.length) return <Text style={e.vacio}>{t.coin.sinMovimientos}</Text>;
  return (
    <View style={e.libro} testID="coin-libro">
      {libro.map((a, i) => {
        const r = rotulo(a);
        return (
          <View key={i} style={[e.asiento, i > 0 && e.linea]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={e.asientoQue} numberOfLines={1}>{r.que}</Text>
              <Text style={e.asientoCuando}>{textoDia(a.fecha)} · {textoHora(a.fecha)}{r.donde ? ` · ${r.donde}` : ""}</Text>
            </View>
            <Text style={[e.monto, a.monto > 0 && e.montoMas]}>{a.monto > 0 ? "+" : "−"}{Math.abs(a.monto)}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function HojaMonedero({ visible, alCerrar, m }: { visible: boolean; alCerrar: () => void; m: Monedero }) {
  return (
    <Hoja visible={visible} alCerrar={alCerrar} testID="hoja-monedero">
      <View style={e.grande}>
        <Coin tamano={40} />
        <View style={{ flex: 1 }}>
          <Text style={e.grandeCifra} testID="monedero-saldo">{m.saldo}</Text>
          <Text style={e.grandeRotulo}>{t.coin.nombre}</Text>
        </View>
        {m.deuda > 0 ? <View style={e.deuda}><Text style={e.deudaCifra}>−{m.deuda}</Text><Text style={e.deudaTexto}>{t.coin.pendiente}</Text></View> : null}
      </View>
      <Paquetes />
      <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}><Libro libro={m.libro} /></ScrollView>
    </Hoja>
  );
}

/** Cómo se vería: lo que llevas, más esta en su ranura (lo que la ocupaba se quita). */
const vistaCon = (puestos: string[], a: ArticuloCoin) => [...puestos.filter((c) => PIEZA[c]?.ranura !== a.ranura), a.clave];

export function Vitrina({ y, m }: { y: Yo; m: Monedero }) {
  const comprar = useComprarConCoin();
  const equipar = useEquipar();
  const [porComprar, setPorComprar] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  if (!m.articulos.length) return null;
  return (
    <View style={e.vitrinaGrupo} testID="coin-vitrina">
      <View style={e.vitrinaCab}><Coin tamano={18} /><Text style={e.vitrinaTitulo}>{t.coin.nombre}</Text></View>
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite">{aviso}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.vitrina}>
        {m.articulos.map((a) => {
          const falta = a.precio - m.saldo;
          const ocupado = (comprar.isPending && comprar.variables?.articulo === a.id) || (equipar.isPending && equipar.variables?.clave === a.clave);
          return (
            <Vidrio key={a.id} style={a.puesto ? { ...e.pieza, ...e.puesta } : e.pieza}>
              <View style={e.piezaDentro} testID={`coin-articulo-${a.clave}`}>
                <BlobatarGrande usuario={y.usuario} semilla={y.semilla} puestos={vistaCon(y.equipados, a)} tamano={84} quieto />
                <Text style={e.rareza}>{a.puesto ? t.yo.puesto : a.tengo ? t.yo.loTienes : t.coin.nombre}</Text>
                <Text style={e.nombre} numberOfLines={1}>{t.yo.articulo[a.clave as keyof typeof t.yo.articulo] ?? a.clave}</Text>
                <View style={e.ancho}>
                  {a.tengo ? (
                    <Boton papel={a.puesto ? "claro" : "oscuro"} texto={a.puesto ? t.yo.quitarse : t.yo.ponerse} ocupado={ocupado}
                      alPulsar={() => { setAviso(null); equipar.mutate({ clave: a.clave, puesto: !a.puesto, usuario: y.usuario }, { onError: () => setAviso(t.aviso.algoFallo) }); }} />
                  ) : falta > 0 || m.deuda > 0 ? (
                    <View style={e.falta}><Text style={e.faltaTexto}>{m.deuda > 0 ? t.coin.pendiente : `${t.coin.teFaltan} ${falta}`}</Text></View>
                  ) : porComprar === a.id ? (
                    <View style={{ gap: 4 }}>
                      <Boton papel="oro" texto={t.yo.confirmar} etiqueta={`${t.yo.confirmar} · ${a.precio} ${t.coin.nombre}`} ocupado={ocupado} testID={`coin-confirmar-${a.clave}`}
                        alPulsar={() => comprar.mutate({ articulo: a.id, precio: a.precio }, {
                          onSuccess: () => setPorComprar(null),
                          onError: (err) => { setPorComprar(null); const c = codigoCoin(err); setAviso(t.coin.err[Object.keys(t.coin.err).find((k) => c.includes(k)) ?? ""] ?? t.yo.errCompra); },
                        })} />
                      <Boton papel="texto" texto={t.yo.cancelar} alPulsar={() => setPorComprar(null)} />
                    </View>
                  ) : <Boton papel="oro" {...precioEnBoton({ precio: a.precio, normal: a.precio })} alPulsar={() => { setAviso(null); setPorComprar(a.id); }} testID={`coin-comprar-${a.clave}`} />}
                </View>
              </View>
            </Vidrio>
          );
        })}
      </ScrollView>
    </View>
  );
}

const e = StyleSheet.create({
  tienes: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  tienesTexto: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2 },
  tienesCifra: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta, fontVariant: ["tabular-nums"] },
  saldo: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 34, paddingLeft: 9, paddingRight: 11, borderRadius: radio.pildora, backgroundColor: color.oroClaro },
  saldoVacio: { backgroundColor: color.oroVelo },
  saldoCifra: { fontFamily: fuente.titulo, fontSize: 19, color: color.oroTinta, fontVariant: ["tabular-nums"] },
  mas: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(110,74,0,0.16)", marginLeft: 1 },
  masTexto: { fontFamily: fuente.textoNegro, fontSize: 14, lineHeight: 16, color: color.oroTinta },
  grande: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: radio.tarjeta, backgroundColor: "#FFF0C2", borderWidth: 1, borderColor: "rgba(217,138,0,0.25)" },
  grandeCifra: { fontFamily: fuente.titulo, fontSize: 34, lineHeight: 38, color: color.oroTinta, letterSpacing: -1, fontVariant: ["tabular-nums"] },
  grandeRotulo: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.oroTinta, opacity: 0.8 },
  deuda: { alignItems: "flex-end" },
  deudaCifra: { fontFamily: fuente.titulo, fontSize: 18, color: color.rojoTinta },
  deudaTexto: { fontFamily: fuente.textoFuerte, fontSize: 11, color: color.rojoTinta },
  libro: { borderRadius: 18, borderWidth: 1, borderColor: color.linea, overflow: "hidden" },
  asiento: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  asientoQue: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta },
  asientoCuando: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta3 },
  monto: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, fontVariant: ["tabular-nums"] },
  montoMas: { color: color.verde },
  vacio: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, textAlign: "center", paddingVertical: 10 },
  vitrinaGrupo: { gap: 8 },
  vitrinaCab: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 6 },
  vitrinaTitulo: { fontFamily: fuente.titulo, fontSize: 17, color: color.oroTinta, letterSpacing: -0.3 },
  vitrina: { gap: 8, paddingHorizontal: 2, paddingBottom: 4 },
  pieza: { width: 156, borderRadius: 22, padding: 12, borderWidth: 1.5, borderColor: "rgba(242,176,30,0.7)", backgroundColor: "rgba(255,226,140,0.22)" },
  puesta: { borderWidth: 2, borderColor: color.tinta },
  piezaDentro: { alignItems: "center", gap: 5 },
  rareza: { fontFamily: fuente.textoNegro, fontSize: 10, letterSpacing: 0.8, textTransform: "uppercase", color: color.oroTinta },
  nombre: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, letterSpacing: -0.2, marginBottom: 2 },
  ancho: { alignSelf: "stretch" },
  falta: { alignItems: "center", paddingVertical: 12, paddingHorizontal: 8, borderRadius: radio.campo, backgroundColor: color.velo },
  faltaTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, paddingHorizontal: 6 },
});
