/**
 * La notificación fija del partido en Android (D8). Variante C «Línea de tiempo con el marcador
 * más grande», elegida por Braulio el 8 de diciembre de 2026 (docs/etapa-6/49-widgets.html).
 * Plegada: prendas, marcador, minuto y tus puntos. Desplegada: el marcador grande, la línea del
 * partido (cuánto va) y tu marcador. La pinta la app; el servidor solo le manda los datos
 * (push de datos de Expo) y la app la redibuja (fuera/tarea.ts).
 *
 * Lo que no se pudo traer del artefacto: los goles marcados sobre la línea (las props no traen
 * los eventos) y la prenda dibujada (Glance no dibuja trazos: va un círculo con sus dos colores).
 */
import { Box, Column, LinearProgressIndicator, Row, Text } from "@expo/ui/jetpack-compose";
import { background, cornerRadius, fillMaxWidth, height, padding, size } from "@expo/ui/jetpack-compose/modifiers";
import { createCustomNotification, type CustomNotificationEnvironment } from "expo-widgets";
// Todo ya resuelto por la app (vistaNoti, packages/reglas/src/widgets.ts): la notificación solo dibuja.
import type { VistaNoti } from "@jaffett23/reglas";

export const NOMBRE = "NotiPartido";
export const CANAL = "partido";

const NotiPartido = (p: VistaNoti, _env: CustomNotificationEnvironment) => {
  "widget";
  /* espejo:colores */ const C = { magenta: "#EF3093", magentaTinta: "#C81F78", tinta: "#0C0B12", tinta2: "#5F5C6B" }; /* fin */
  const PISTA = "#EEF1F6";

  const Prenda = ({ e, t }: { e: VistaNoti["local"]; t: number }) => (
    <Box contentAlignment="center" modifiers={[size(t, t), background(e.c2), cornerRadius(t / 2)]}>
      <Box modifiers={[size(t - 6, t - 6), background(e.c1), cornerRadius((t - 6) / 2)]} />
    </Box>
  );

  return {
    collapsed: (
      <Row verticalAlignment="center" modifiers={[fillMaxWidth(), padding(0, 4, 0, 4)]}>
        <Prenda e={p.local} t={22} />
        <Text color={C.tinta} style={{ fontSize: 22, fontWeight: "bold" }} modifiers={[padding(8, 0, 8, 0)]}>{`${p.gl}–${p.gv}`}</Text>
        <Prenda e={p.visitante} t={22} />
        <Text color={C.magentaTinta} style={{ fontSize: 13, fontWeight: "bold" }} modifiers={[padding(14, 0, 10, 0)]}>{p.minuto}</Text>
        <Text color={p.tono} style={{ fontSize: 16, fontWeight: "bold" }}>{p.cifra}</Text>
      </Row>
    ),
    expanded: (
      <Column modifiers={[fillMaxWidth(), padding(0, 4, 0, 4)]}>
        <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
          <Prenda e={p.local} t={28} />
          <Text color={C.tinta} style={{ fontSize: 15, fontWeight: "bold" }} modifiers={[padding(8, 0, 0, 0)]}>{p.local.abrev}</Text>
          <Text color={C.tinta} style={{ fontSize: 34, fontWeight: "bold" }} modifiers={[padding(16, 0, 16, 0)]}>{`${p.gl}–${p.gv}`}</Text>
          <Text color={C.tinta} style={{ fontSize: 15, fontWeight: "bold" }} modifiers={[padding(0, 0, 8, 0)]}>{p.visitante.abrev}</Text>
          <Prenda e={p.visitante} t={28} />
        </Row>
        <LinearProgressIndicator progress={p.avance} color={C.magenta} trackColor={PISTA} modifiers={[fillMaxWidth(), height(4), padding(0, 10, 0, 10)]} />
        <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
          <Text color={C.tinta} style={{ fontSize: 13, fontWeight: "bold" }} modifiers={[padding(0, 0, 12, 0)]}>{p.linea}</Text>
          <Text color={C.magentaTinta} style={{ fontSize: 13, fontWeight: "bold" }} modifiers={[padding(0, 0, 12, 0)]}>{p.minuto}</Text>
          <Text color={p.tono} style={{ fontSize: 20, fontWeight: "bold" }}>{p.cifra}</Text>
        </Row>
      </Column>
    ),
  };
};

export default createCustomNotification<VistaNoti>(NOMBRE, NotiPartido);
