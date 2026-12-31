/**
 * @jaffett23/legal · los textos legales de la v2 (términos, privacidad y reglas), en español
 * e inglés, y su versión. Los pintan la app (pantalla `legal/[cual]`) y el sitio (/terminos,
 * /privacidad, /reglas). Un cambio MATERIAL mueve `MATERIAL_DESDE`: quien aceptó antes de esa
 * fecha tiene que aceptar de nuevo (y la base lo comprueba con `config.terminos_material_desde`).
 */
import { conCoin } from "./coin.ts";
import { en } from "./en.ts";
import { es } from "./es.ts";
import type { Cual, Idioma, TextoLegal } from "./tipos.ts";

export * from "./tipos.ts";

export const VERSION = "2026-12-v11";
/** v3 (cambio menor, 11 dic 2026): las reglas oficiales por juego y las de Fantasy (artefacto 57 · B).
 *  v4 (cambio menor, 14 dic 2026): «Más de 25» sube +3 y no +6 (pedido de Braulio); tope +12 por jornada.
 *  v5 (cambio menor, 15 dic 2026): el aviso de privacidad dice que se anota el día en que abres la app (076, tablero del panel).
 *  v6 (cambio menor, 21 dic 2026, docs/etapa-6/75): mensajes por WhatsApp, Messenger e Instagram (sección 11), Meta como
 *      encargado, el Gmail de la prueba de Android y la cookie del origen (jf_origen). Menor por decisión de Braulio (D6).
 *  v7 (cambio menor, 22 dic 2026, docs/etapa-6/decisiones.md §21 · D5): los primeros pasos de quien llega y la cuenta de pasos sin nombres (085).
 *  v8 (cambio menor, 26 dic 2026, docs/etapa-6/decisiones.md §24): el uso de los minijuegos, por día y modo (090).
 *  v9 (cambio menor, 29 dic 2026, §24): las Chispas por la primera victoria del día en Último hilo (093).
 *  v10 (cambio MATERIAL, docs/etapa-6/45-coin-legal.md): Coin, sus compras, reembolsos y datos. Se acepta de nuevo.
 *  v11 (29 dic 2026, docs/etapa-6/decisiones.md §28): la red de la que llega una cuenta creada en la web se guarda con ella (099).
 *      Dato nuevo, pero solo de cuentas que nacen aceptando este texto: a las de antes no se les guarda nada, y no se les pide aceptar otra vez.
 *      Dice también la etiqueta que pone el panel (tester, amigo o familia). */
export const VIGENTE_DESDE = "2026-12-29";
/** La fecha del último cambio material. La misma que `config.terminos_material_desde` en la base. */
export const MATERIAL_DESDE = "2026-12-29";

export const TEXTOS: Record<Idioma, Record<Cual, TextoLegal>> = { es: conCoin(es, "es"), en: conCoin(en, "en") };

export function textoLegal(cual: Cual, idioma: Idioma): TextoLegal {
  return TEXTOS[idioma][cual];
}

export const pieLegal = (idioma: Idioma) =>
  idioma === "en" ? `Version ${VERSION} · in force since ${VIGENTE_DESDE}` : `Versión ${VERSION} · vigente desde el ${VIGENTE_DESDE}`;
