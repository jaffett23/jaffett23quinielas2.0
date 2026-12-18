/**
 * Yo · la tienda y vestir al Blobatar, por ranura (cabeza, cara, cuello, mano,
 * marco, efecto y fondo): va una pieza en cada una. Cada accesorio se ve puesto
 * sobre TU Blobatar antes de comprarlo. Cuatro casos: lo llevas puesto, lo tienes,
 * te alcanza o te faltan Chispas; y los de logro, que no se compran: se ganan.
 * Comprar pide confirmar: las Chispas no se devuelven. El precio y si te alcanza
 * los decide Postgres; aquí solo se enseña.
 */
import { PIEZA, RANURAS, type Ranura } from "@jaffett23/reglas";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { BlobatarGrande } from "@/ui/BlobatarGrande";
import { Boton } from "@/ui/Boton";
import { nombrePieza } from "@/ui/piezas";
import { Vidrio } from "@/ui/Vidrio";
import { type Articulo, codigoDe, useComprar, useEquipar, useTienda, type Yo } from "./datos";
import type { Monedero } from "@/coin/datos";
import { Vitrina } from "@/coin/Monedero";

const nombreDe = (a: Articulo) => nombrePieza(a.clave, a.nombre);
const comoDe = (a: Articulo) => t.yo.como[a.clave as keyof typeof t.yo.como] ?? "";
/** Cómo se vería: lo que llevas, más este en su ranura (lo que la ocupaba se quita). */
const vistaCon = (puestos: string[], a: Articulo) => [...puestos.filter((c) => PIEZA[c]?.ranura !== a.ranura), a.clave];

export function Tienda({ y, monedero }: { y: Yo; monedero?: Monedero | null }) {
  const tienda = useTienda(true);
  const comprar = useComprar();
  const equipar = useEquipar();
  const [porComprar, setPorComprar] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  if (tienda.isPending) return <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />;
  if (tienda.isError) return <Text style={e.error}>{t.aviso.sinConexion}</Text>;
  const { articulos, chispas } = tienda.data;
  const refrescar = () => void tienda.refetch();
  return (
    <View style={e.grupo} testID="yo-tienda">
      {monedero ? <Vitrina y={y} m={monedero} /> : null}
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite" testID="tienda-aviso">{aviso}</Text> : null}
      {RANURAS.map((r) => ({ r, lista: articulos.filter((a) => a.ranura === r) })).filter((x) => x.lista.length).map(({ r, lista }) => (
      <View key={r} style={e.ranura} testID={`ranura-${r}`}>
      <Text style={e.ranuraTitulo}>{t.yo.ranura[r as Ranura]}</Text>
      <View style={e.rejilla}>
        {lista.map((a) => {
          const logro = a.obtencion !== "tienda", falta = a.precio != null ? a.precio - chispas : 0;
          const ocupado = (comprar.isPending && comprar.variables === a.id) || (equipar.isPending && equipar.variables?.clave === a.clave);
          return (
            <Vidrio key={a.id} style={a.puesto ? { ...e.tarjeta, ...e.puesta } : e.tarjeta}>
              <View testID={`articulo-${a.clave}`} style={e.dentro}>
                <BlobatarGrande usuario={y.usuario} semilla={y.semilla} puestos={vistaCon(y.equipados, a)} tamano={92} quieto />
                <Text style={e.rareza}>{a.puesto ? t.yo.puesto : a.tengo ? t.yo.loTienes : logro ? t.yo.porLogro : t.yo.rareza[a.rareza]}</Text>
                <Text style={e.nombre} numberOfLines={1}>{nombreDe(a)}</Text>
                {a.tengo ? (
                  <Boton papel={a.puesto ? "claro" : "oscuro"} texto={a.puesto ? t.yo.quitarse : t.yo.ponerse} ocupado={ocupado} testID={`equipar-${a.clave}`}
                    alPulsar={() => { setAviso(null); equipar.mutate({ clave: a.clave, puesto: !a.puesto, usuario: y.usuario }, { onSuccess: refrescar, onError: () => setAviso(t.aviso.algoFallo) }); }} />
                ) : logro ? <Text style={e.nota}>{comoDe(a)}</Text>
                : falta > 0 ? <View style={e.falta}><Text style={e.faltaTexto} testID={`falta-${a.clave}`}>{t.yo.teFaltan} {falta}</Text><Text style={e.nota}>{a.precio} {t.yo.chispas}</Text></View>
                : porComprar === a.id ? (
                  <View style={e.confirma}>
                    <Text style={e.nota}>{t.yo.comprarPor} {a.precio}?</Text>
                    <Boton texto={t.yo.confirmar} ocupado={ocupado} testID={`confirmar-${a.clave}`}
                      alPulsar={() => comprar.mutate(a.id, {
                        onSuccess: () => { setPorComprar(null); refrescar(); },
                        onError: (err) => { setPorComprar(null); setAviso(codigoDe(err).includes("saldo_insuficiente") ? t.yo.errSaldo : t.yo.errCompra); },
                      })} />
                    <Boton papel="texto" texto={t.yo.cancelar} alPulsar={() => setPorComprar(null)} />
                  </View>
                ) : <Boton texto={`${t.yo.comprar} · ${a.precio}`} alPulsar={() => { setAviso(null); setPorComprar(a.id); }} testID={`comprar-${a.clave}`} />}
              </View>
            </Vidrio>
          );
        })}
      </View>
      </View>
      ))}
    </View>
  );
}

const e = StyleSheet.create({
  grupo: { gap: 16 },
  ranura: { gap: 8 },
  ranuraTitulo: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta, paddingHorizontal: 6 },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tarjeta: { flexBasis: "47%", flexGrow: 1, borderRadius: 22, padding: 12 },
  puesta: { borderWidth: 2, borderColor: color.tinta },
  dentro: { alignItems: "center", gap: 5 },
  rareza: { fontFamily: fuente.textoNegro, fontSize: 10, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta2 },
  nombre: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, letterSpacing: -0.2, marginBottom: 2 },
  nota: { fontFamily: fuente.texto, fontSize: 11.5, lineHeight: 15.5, color: color.tinta2, textAlign: "center" },
  falta: { alignItems: "center", gap: 1, paddingVertical: 8, paddingHorizontal: 10, borderRadius: radio.campo, backgroundColor: color.velo, alignSelf: "stretch" },
  faltaTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta },
  confirma: { alignSelf: "stretch", gap: 4 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, paddingHorizontal: 6 },
});
