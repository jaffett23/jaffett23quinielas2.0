/**
 * El medidor de consultas a API-Sports, solo para quien administra. Un arco por
 * API (futbol y NFL se cuentan aparte): lo gastado hoy contra el cupo del plan,
 * el ritmo al que cerraría el día y las últimas dos semanas.
 */
import { useQuery } from "@tanstack/react-query";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { supabase } from "@/datos";
import { color, fuente, radio } from "@/tema";
import { idioma, t } from "@/textos";
import { restante, useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import { medir, type Medida, type Nivel, type RespuestaConsumo } from "@jaffett23/reglas";

const TONO: Record<Nivel, string> = { bien: color.azul, atento: "#E8A100", alto: color.rojo };
// En español los miles no se agrupan por debajo de 10,000 si no se pide.
const cifra = new Intl.NumberFormat(idioma === "es" ? "es-MX" : "en-US", { useGrouping: "always" } as Intl.NumberFormatOptions);

export function useConsumo() {
  return useQuery({
    queryKey: ["admin", "consumo"],
    refetchInterval: 60_000,
    queryFn: async (): Promise<RespuestaConsumo | null> => {
      const { data, error } = await supabase.rpc("consumo_api");
      if (error) throw error;
      return (data as RespuestaConsumo | null) ?? null;
    },
  });
}

/** Medio círculo de 180°: el riel gris y, encima, lo gastado. */
function Arco({ parte, tono }: { parte: number; tono: string }) {
  const r = 52, cx = 60, cy = 60;
  const punto = (p: number) => { const a = Math.PI * (1 - p); return `${cx + r * Math.cos(a)} ${cy - r * Math.sin(a)}`; };
  const p = Math.min(1, Math.max(0, parte));
  return (
    <Svg width={120} height={66} viewBox="0 0 120 66">
      <Path d={`M ${punto(0)} A ${r} ${r} 0 0 1 ${punto(1)}`} stroke="rgba(20,10,40,0.09)" strokeWidth={10} fill="none" strokeLinecap="round" />
      {p > 0 ? <Path d={`M ${punto(0)} A ${r} ${r} 0 0 1 ${punto(Math.max(p, 0.012))}`} stroke={tono} strokeWidth={10} fill="none" strokeLinecap="round" /> : null}
    </Svg>
  );
}

function Tarjeta({ m, rotulo }: { m: Medida; rotulo: string }) {
  const tono = TONO[m.nivel];
  const tope = Math.max(m.maximo, 1);
  return (
    <View style={e.api} testID={`medidor-${m.api}`}>
      <Text style={e.rotulo}>{rotulo}</Text>
      <View style={e.arco}>
        <Arco parte={m.parte} tono={tono} />
        <View style={e.centro}>
          <Text style={e.usadas}>{cifra.format(m.usadas)}</Text>
          <Text style={e.tenue}>{t.admin.de} {cifra.format(m.limite)}</Text>
        </View>
      </View>
      <Text style={[e.parte, { color: tono }]}>{(m.parte * 100).toFixed(m.parte < 0.1 ? 1 : 0)}%</Text>
      <View style={e.fila}><Text style={e.tenue}>{t.admin.ritmo}</Text><Text style={e.dato}>~{cifra.format(m.ritmo)}</Text></View>
      <View style={e.fila}><Text style={e.tenue}>{t.admin.maximo}</Text><Text style={e.dato}>{cifra.format(m.maximo)}</Text></View>
      <View style={e.barras} accessibilityLabel={t.admin.historia}>
        {m.historia.map((d) => <View key={d.dia} style={[e.barra, { height: Math.max(2, (d.usadas / tope) * 26), backgroundColor: d.usadas / m.limite >= 0.85 ? color.rojo : color.tinta3 }]} />)}
      </View>
      {m.plan ? <Text style={e.plan}>{t.admin.plan} {m.plan}{m.vence ? ` · ${t.admin.vence} ${new Intl.DateTimeFormat(idioma, { day: "numeric", month: "short" }).format(new Date(m.vence))}` : ""}</Text> : null}
    </View>
  );
}

export function Medidor() {
  const consumo = useConsumo();
  const ahora = useAhora();
  const r = consumo.data;
  if (!r) return null; // sin permiso de administración la base contesta null
  const futbol = medir(r, "futbol"), americano = medir(r, "americano");
  if (!futbol && !americano) return null;
  return (
    <Vidrio style={e.caja}>
      <View style={e.cabeza}>
        <Text style={e.titulo}>{t.admin.consultas}</Text>
        <Text style={e.tenue}>{t.admin.reinicia} {restante(new Date(r.reinicia).getTime() - ahora)}</Text>
      </View>
      <View style={e.apis}>
        {futbol ? <Tarjeta m={futbol} rotulo={t.admin.futbol} /> : null}
        {americano ? <Tarjeta m={americano} rotulo={t.admin.americano} /> : null}
      </View>
    </Vidrio>
  );
}

const e = StyleSheet.create({
  caja: { padding: 16, borderRadius: radio.tarjeta, gap: 12, width: "100%" },
  cabeza: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  titulo: { fontFamily: fuente.titulo, fontSize: 17, color: color.tinta, letterSpacing: -0.3 },
  apis: { flexDirection: "row", gap: 14 },
  api: { flex: 1, minWidth: 0, alignItems: "center", gap: 4 },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3 },
  arco: { width: 120, height: 66, marginTop: 4 },
  centro: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center" },
  usadas: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, letterSpacing: -0.5, fontVariant: ["tabular-nums"] },
  parte: { fontFamily: fuente.titulo, fontSize: 15, fontVariant: ["tabular-nums"], marginBottom: 2 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  fila: { alignSelf: "stretch", flexDirection: "row", justifyContent: "space-between", gap: 6 },
  dato: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta, fontVariant: ["tabular-nums"] },
  barras: { alignSelf: "stretch", height: 28, flexDirection: "row", alignItems: "flex-end", gap: 3, marginTop: 6 },
  barra: { flex: 1, maxWidth: 12, borderRadius: 2 },
  plan: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta3, marginTop: 2 },
});
