/**
 * Android: la tarea que redibuja la notificación fija cuando llega el push de datos del servidor
 * (packages/ingesta/src/actividades.ts manda `{ tipo: "actividad", evento, terminar, props }`).
 * Se define al cargar el módulo, como pide expo-task-manager: la importa app/_layout.tsx para que
 * exista también cuando Android despierta la app sin pantalla. Solo con los módulos nativos.
 */
import { vistaNoti, type Props } from "@jaffett23/reglas";
import { t } from "@/textos";
import { enlaceDe, fueraDisponible } from "./base";

export const TAREA = "jaffett23-partido";
export const CANAL = "partido";
const QUINCE_MIN = 15 * 60_000;

type Aviso = { tipo?: string; evento?: "start" | "update" | "end"; terminar?: string | null; props?: Props };

/** El cuerpo llega distinto según cómo despertó la app: en `dataString`, en `body` o suelto. */
function avisoDe(x: unknown): Aviso | null {
  const d = (x as { data?: Record<string, unknown> } | null)?.data ?? {};
  for (const texto of [d.dataString, d.body]) {
    if (typeof texto === "string") { try { return JSON.parse(texto) as Aviso; } catch { /* sigue */ } }
  }
  return d as Aviso;
}

export async function redibujar(a: Aviso): Promise<void> {
  // Fantasy aún no tiene diseño en Android (artefacto 52 es de iOS): el servidor no la manda, y si llegara se ignora.
  if (a.tipo !== "actividad" || !a.props || a.props.tipo === "fantasy") return;
  const fabrica = (require("./android/NotiPartido") as typeof import("./android/NotiPartido")).default;
  const id = `partido-${a.props.partido_id}`;
  // Una a la vez: lo de otros partidos se quita.
  for (const n of await fabrica.getActive()) if (n.id !== id) await n.cancel();
  const actual = await fabrica.get(id);
  if (a.evento === "end" && a.terminar !== "final") { await actual?.cancel(); return; }
  const vista = vistaNoti(a.props, t.fuera.partido);
  const opciones = {
    channelId: CANAL, ongoing: !a.props.final, autoCancel: a.props.final, alertOnlyOnce: true, color: "#EF3093",
    url: enlaceDe(a.props.liga, a.props.partido_id, a.props.tipo),
    ...(a.props.final ? { timeoutAfter: QUINCE_MIN } : {}),
  };
  if (actual) await actual.update(vista, opciones);
  else await fabrica.post(vista, { id, ...opciones });
}

if (fueraDisponible) {
  const TaskManager = require("expo-task-manager") as typeof import("expo-task-manager");
  TaskManager.defineTask(TAREA, async ({ data, error }) => {
    if (error) return;
    const a = avisoDe(data);
    if (a) await redibujar(a).catch(() => {});
  });
}
