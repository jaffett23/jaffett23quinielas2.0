import assert from "node:assert/strict";
import { test } from "node:test";
import { correoResumen, destinatarios, type Resumen } from "./panel-correo.ts";

const base: Resumen = {
  config: { activo: true, a: ["Braulio.RL@jaffett23.com", "braulio.rl@jaffett23.com", "no es correo"] },
  tablero: {
    ahora: "2026-12-19T14:00:00Z", hoy: "2026-12-19",
    registradas: { total: 31, antes: 30, nuevas_7d: 1, de_v1: 26, paises: [{ codigo: "MX", nombre: "México", n: 27 }], serie: Array(30).fill(31) },
    activas: { hoy: 1, hoy_antes: 2, semana: 7, semana_antes: 7, mes: 9, dia_promedio: 2, vuelven: 5, serie: Array(30).fill(1), con_visitas_desde: "2026-12-16" },
    predicciones: { semana: 80, semana_antes: 60, llenaron: 5, llenaron_antes: 4, serie: Array(30).fill(3) },
    grupos: { total: 9, nuevos_7d: 1, miembros_promedio: 3 }, juegos: { uep: 3, uep_vivas: 2, fantasy: 2 }, avisos: { personas: 5, ios: 3, android: 2 },
  },
  casos_total: 1,
  casos: [{ tipo: "reporte", motivo: "imagen", creado_en: "2026-12-18T10:00:00Z", vence_en: "2026-12-20T10:00:00Z", grupo: "Los <b>pibes</b>", contra: null }],
  incidencias: [{ titulo: "LaLiga sin ingesta", desde: "2026-12-19T13:00:00Z" }],
  cupo: [{ api: "futbol", usadas: 1863, limite: 7500 }],
  pronos: { gastado: 1.234, tope: 20, puede: true, pct: 6, llamadas_mes: 40 },
};

test("solo a las direcciones válidas de la configuración, sin repetir", () => {
  assert.deepEqual(destinatarios(base.config), ["braulio.rl@jaffett23.com"]);
  assert.deepEqual(destinatarios({ activo: false, a: ["x@y.com"] }), []);
  assert.deepEqual(destinatarios(null), []);
});

test("el correo trae las diez tarjetas, lo pendiente y escapa lo que escribió la gente", () => {
  const c = correoResumen(base, "https://jaffett23.com/panel/tablero");
  assert.match(c.asunto, /7 activas en 7 días · 2 pendientes/);
  assert.equal((c.html.match(/text-transform:uppercase/g) ?? []).length, 10);
  assert.ok(c.html.includes("Los &lt;b&gt;pibes&lt;/b&gt;") && !c.html.includes("<b>pibes"));
  assert.ok(c.html.includes("$1.23 de $20.00"));
  assert.ok(c.texto.includes("Registradas: 31 (+1)"));
});
