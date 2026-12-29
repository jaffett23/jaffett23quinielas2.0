/**
 * Las pestañas y su barra de abajo, para que el vidrio de la barra desenfoque también en Android.
 *
 * Android desenfoca una vista que se marca (`BlurTargetView`), y la barra no puede estar DENTRO de ella. Expo Router
 * dibuja la barra junto a las pantallas, así que en Android se marca todo el navegador, la barra que él pide solo
 * pasa sus datos (`Puente`) y la de verdad se dibuja encima, afuera.
 * Una sola vista marcada para todas las pantallas, y no una por pantalla: cada cambio de vista deja un oyente vivo
 * en la biblioteca nativa (BlurView 3.1.0, `destroy` no lo quita).
 * En iPhone y en la web el desenfoque no necesita nada de esto: la barra va donde la pone Expo Router.
 */
import { BlurTargetView } from "expo-blur";
import { type ComponentRef, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { BarraInferior, type BottomTabBarProps } from "./BarraInferior";
import { DESENFOCA, type Detras } from "./Vidrio";

type Datos = Pick<BottomTabBarProps, "state" | "navigateToTab">;
const AFUERA = Platform.OS === "android" && DESENFOCA;

/** Los datos de la barra viven fuera del estado de React de las pestañas: guardarlos ahí las volvería a dibujar,
 *  el navegador mandaría datos nuevos y no acabaría nunca. */
function crearBuzon() {
  let datos: Datos | null = null;
  const oyentes = new Set<() => void>();
  return {
    leer: () => datos,
    poner: (d: Datos | null) => { datos = d; for (const o of oyentes) o(); },
    escuchar: (o: () => void) => { oyentes.add(o); return () => { oyentes.delete(o); }; },
  };
}
type Buzon = ReturnType<typeof crearBuzon>;

/** Recibe cómo dibujar la barra (`null` = sin barra en esta pantalla) y devuelve las pestañas. */
export function ConBarra({ children }: { children: (barra: (datos: Datos | null) => ReactNode) => ReactNode }) {
  const detras = useRef<ComponentRef<typeof View>>(null);
  const [buzon] = useState(crearBuzon);
  if (!AFUERA) return children((d) => (d ? <BarraInferior state={d.state} navigateToTab={d.navigateToTab} /> : null));
  return (
    <View style={e.todo}>
      <BlurTargetView ref={detras} style={e.todo}>
        {children((d) => <Puente buzon={buzon} state={d?.state} navigateToTab={d?.navigateToTab} />)}
      </BlurTargetView>
      <BarraAfuera buzon={buzon} detras={detras} />
    </View>
  );
}

function Puente({ buzon, state, navigateToTab }: { buzon: Buzon } & Partial<Datos>) {
  useEffect(() => { buzon.poner(state && navigateToTab ? { state, navigateToTab } : null); }, [buzon, state, navigateToTab]);
  return null;
}

function BarraAfuera({ buzon, detras }: { buzon: Buzon; detras: Detras }) {
  const datos = useSyncExternalStore(buzon.escuchar, buzon.leer, buzon.leer);
  return datos ? <BarraInferior state={datos.state} navigateToTab={datos.navigateToTab} detras={detras} /> : null;
}

const e = StyleSheet.create({ todo: { flex: 1 } });
