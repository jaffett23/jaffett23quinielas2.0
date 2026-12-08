/**
 * Widget mediano de Android. Variante C «Mixto» (8 de diciembre de 2026, docs/etapa-6/49-widgets.html):
 * la liga que cierra antes y, al lado, tus puntos de la jornada. Android no tiene una cuenta atrás
 * nativa en el widget, así que enseña la HORA del cierre (siempre exacta) en vez de la cuenta.
 * Glance solo entiende un subconjunto de Compose: Row, Column, Box, Text y medidas fijas.
 */
import { Box, Column, Row, Text } from "@expo/ui/jetpack-compose";
import { background, cornerRadius, fillMaxSize, height, padding, paddingAll, size, width } from "@expo/ui/jetpack-compose/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { PropsWidgets } from "@jaffett23/reglas";

export const NOMBRE = "JornadaAndroid";
/** La hora del cierre de cada liga, ya en la zona y el idioma del teléfono («sáb 13:00»). */
export type PropsWidgetAndroid = PropsWidgets & { hora: Record<string, string> };

const JornadaAndroid = (p: PropsWidgetAndroid, _env: WidgetEnvironment) => {
  "widget";
  /* espejo:colores */ const C = { magenta: "#EF3093", magentaTinta: "#C81F78", tinta: "#0C0B12", tinta2: "#5F5C6B" }; /* fin */
  const l = p.ligas[0];
  const hora = l && l.cierre != null ? (p.hora[l.clave] ?? "—") : l && l.faltan === 0 ? p.t.listo : "—";
  const faltan = l ? p.t.faltan.replace("{n}", String(l.faltan)).replace("{m}", String(l.partidos)) : "";

  return (
    <Row verticalAlignment="center" modifiers={[fillMaxSize(), background("#FFFFFF"), cornerRadius(26), paddingAll(14)]}>
      <Column modifiers={[width(150)]}>
        <Row verticalAlignment="center">
          <Box contentAlignment="center" modifiers={[size(18, 18), background(C.magenta), cornerRadius(6)]}>
            <Text color="#FFFFFF" style={{ fontSize: 10, fontWeight: "bold" }}>23</Text>
          </Box>
          <Text color={C.tinta2} style={{ fontSize: 12, fontWeight: "bold" }} maxLines={1} modifiers={[padding(6, 0, 0, 0)]}>{l ? l.nombre : p.t.sinLigas}</Text>
        </Row>
        <Text color={C.magentaTinta} style={{ fontSize: 12, fontWeight: "bold" }} modifiers={[padding(0, 10, 0, 0)]}>{p.t.cierra}</Text>
        <Text color={C.tinta} style={{ fontSize: 22, fontWeight: "bold" }} maxLines={1}>{hora}</Text>
        <Text color={C.tinta2} style={{ fontSize: 12 }} maxLines={1}>{faltan}</Text>
      </Column>
      <Box modifiers={[width(1), height(72), background("#140A281A")]} />
      <Column modifiers={[padding(12, 0, 0, 0)]}>
        <Text color={C.tinta2} style={{ fontSize: 12, fontWeight: "bold" }} maxLines={1}>{p.t.tuJornada}</Text>
        <Text color={C.tinta} style={{ fontSize: 30, fontWeight: "bold" }}>{`${l ? l.mios : 0}`}</Text>
        <Text color={C.tinta2} style={{ fontSize: 12 }} maxLines={1}>{`${p.t.pronos} ${l ? l.pronos : 0}`}</Text>
      </Column>
    </Row>
  );
};

export default createWidget<PropsWidgetAndroid>(NOMBRE, JornadaAndroid);
