/**
 * Los textos legales con Coin (docs/etapa-6/45-coin-legal.md). ESCRITOS, SIN PUBLICAR: ni la app
 * ni el sitio importan este archivo, así que nada de esto se ve hasta el día del encendido.
 *
 * No es una copia de los textos: son los cambios que se aplican encima de `es.ts` y `en.ts`. Así
 * esos dos se pueden seguir corrigiendo por su lado. Si alguien reescribe una frase que aquí se
 * reemplaza, `coin.test.ts` falla y dice cuál.
 *
 * El día que se encienda Coin, en `index.ts`:
 *   1. `TEXTOS = { es: conCoin(es, "es"), en: conCoin(en, "en") }`
 *   2. `VERSION` nueva, y `VIGENTE_DESDE` y `MATERIAL_DESDE` con la fecha (cambio material).
 *   3. En la base, `config.terminos_material_desde` con la misma fecha.
 */
import type { Bloque, Cual, Idioma, Seccion, TextoLegal } from "./tipos.ts";

type Textos = Record<Cual, TextoLegal>;

/** Lo que cambia, en un idioma. `frases`: [sección, texto de hoy, texto con Coin]. */
type Cambios = {
  terminos: { coin: Seccion; frases: [string, string, string][]; marcas: string };
  privacidad: { datos: string[][]; uso: string; tiendas: string[]; plazo: string[] };
  reglas: { frases: [string, string, string][]; corazon: string; cambiosFantasy: string; chispas: string };
};

const ES: Cambios = {
  terminos: {
    frases: [
      ["que-es",
        "Hoy el servicio es gratuito. Si alguna vez existiera una función de pago, sería opcional, se anunciaría con antelación y nunca consistiría en cobrar por participar en una quiniela ni daría ventaja en las tablas.",
        "**Jugar es gratis.** Lo único de pago es **Coin**, y es opcional (sección 5). Nunca se cobra por entrar a una quiniela, a un grupo ni a un pozo, y Coin nunca da puntos en la quiniela ni cambia tus predicciones."],
      ["baja",
        "No hay dinero de por medio en ninguna dirección, así que tampoco hay reembolsos que reclamar.",
        "Si eliminamos una cuenta por un incumplimiento grave (fraude con compras o reembolsos, cuentas múltiples, automatización), su Coin y lo comprado con él se pierden sin reembolso."],
      ["disponibilidad", "Jaffett23 se ofrece tal como está y de forma gratuita.", "Jugar en Jaffett23 es gratis, y el servicio se ofrece tal como está."],
      ["disponibilidad",
        "Es la consecuencia honesta de un servicio gratuito sin compromiso de disponibilidad, y preferimos decirlo antes que después.",
        "Es la consecuencia honesta de un servicio sin compromiso de disponibilidad, y preferimos decirlo antes que después. Tampoco se devuelve un corazón comprado si una caída te impidió elegir equipo."],
      ["responsabilidad", "Jaffett23 es un juego gratuito.", "Jugar en Jaffett23 es gratis."],
    ],
    marcas: "Cuando compras Coin, el cobro lo hace la tienda de tu teléfono con sus propias condiciones de compra; lo que recibes y cómo se usa lo deciden estos términos.",
    coin: { id: "coin", titulo: "5. Coin y compras", bloques: [
      { p: "**Coin** es la moneda que se compra dentro de la app de iPhone o de Android, con la tienda de tu teléfono (App Store o Google Play). Hoy sirve para tres cosas: **corazones extra en Último en pie** (como mucho dos por temporada en cada liga), **cambios extra en Fantasy** (como mucho dos por jornada) y **piezas para tu Blobatar** que tengan su precio en Coin." },
      { lista: [
        "**No es dinero.** No se convierte en dinero, no se vende, no se transfiere entre cuentas y no se cambia por Chispas ni las Chispas por Coin. No entra a pozos ni a grupos, no compra puntos ni predicciones y no da ningún premio.",
        "**No caduca.** Se queda en tu cuenta mientras la tengas.",
        "**Precio y pago.** Pagas el precio que te enseña la tienda al momento de comprar, en tu moneda y con impuestos incluidos. El cobro lo hace Apple o Google: Jaffett23 no ve ni guarda tu tarjeta ni tus datos de pago.",
        "**Entrega.** El Coin se suma a tu saldo cuando la tienda confirma el pago. Un pago pendiente (por ejemplo, en efectivo) se suma cuando se complete. Si tu Coin no llegó, escríbenos con el comprobante de la tienda.",
        "**Gastarlo es definitivo.** Lo que compras con Coin no se devuelve en Coin. Un corazón no se compra mientras se juega el partido de tu equipo. Si el precio cambió entre que lo viste y lo tocaste, no se cobra y te enseñamos el nuevo.",
        "**Reembolsos.** Los decide la tienda donde pagaste, con sus propias reglas, y se piden ahí. Si la tienda te reembolsa una compra, quitamos el Coin de esa compra. Si ya lo gastaste, quitamos los corazones y las piezas que compraste con Coin después de esa compra, empezando por lo más reciente; un cambio de Fantasy ya hecho no se deshace. Si aun así falta, queda un saldo pendiente que se cobra de tu siguiente compra, y mientras exista no puedes gastar Coin.",
        "**Si borras tu cuenta,** pierdes tu Coin y lo que compraste con él, sin reembolso. La app te lo recuerda antes de borrarla.",
        "**Si algún día cerramos el servicio,** lo avisaremos con al menos 60 días de anticipación y dejaremos de vender Coin desde ese aviso. Podrás seguir usando tu saldo hasta el cierre.",
        "Nada de esto limita los derechos que te da la Ley Federal de Protección al Consumidor. Puedes acudir a la Procuraduría Federal del Consumidor (Profeco).",
      ] },
    ] },
  },
  privacidad: {
    datos: [
      ["Tus compras de Coin", "Las confirma la tienda: número de la transacción, paquete, fecha, país de la tienda y, en el App Store, el precio y la moneda. No recibimos tu tarjeta, tu nombre ni tu cuenta de Apple o Google"],
      ["Tu saldo y tu libro de Coin", "Se generan cuando compras y gastas Coin"],
    ],
    uso: "Acreditar tus compras de Coin, atender los reembolsos que decida la tienda y frenar el fraude con ellos.",
    tiendas: ["Apple y Google", "Iniciar sesión si eliges su botón, entregar las notificaciones del sistema y cobrar las compras de Coin. La compra la haces con tu cuenta de Apple o Google. Con ella les mandamos el identificador de tu cuenta de Jaffett23, un número que no te identifica fuera de la app, para que la compra vuelva a tu cuenta y a nadie más"],
    plazo: ["Compras de Coin", "Mientras tengas tu cuenta. Al borrarla, el registro de cada compra se conserva 5 años sin tu usuario, por obligaciones fiscales y para atender reembolsos"],
  },
  reglas: {
    frases: [["como",
      "Nadie paga por jugar y nadie gana nada con valor económico. Lo que se gana es el lugar en las tablas y los reconocimientos.",
      "Nadie paga por jugar y nadie gana nada con valor económico. Lo que se gana es el lugar en las tablas y los reconocimientos. Lo único de pago es Coin: es opcional y nunca da puntos en la quiniela."]],
    corazon: "**Corazón extra.** Con Coin puedes comprar un corazón más, de uno en uno y como mucho dos por temporada en cada liga. Se suma a tus vidas de la edición en curso. Si ya estabas fuera, vuelves con una vida y las jornadas que pasaste fuera ya no cuentan en tu contra. No se compra mientras se juega el partido de tu equipo. Los corazones comprados cuentan en la tabla de tu país, no en las de los grupos. Pronos no compra. El logro «Corazón en pie» solo se gana sin corazones comprados.",
    cambiosFantasy: "**Cambios extra.** Con Coin puedes hacer hasta 2 cambios más por jornada. Ves el precio antes de guardar y se cobra al guardar. Si deshaces el cambio, no se devuelve; si lo rehaces en esa jornada, no se cobra otra vez. Los puntos que llegan con esos cambios cuentan igual en todas las tablas. Pronos no compra.",
    chispas: "Las Chispas no se compran: lo que se compra es Coin, otra moneda, que se explica en los términos.",
  },
};

const EN: Cambios = {
  terminos: {
    frases: [
      ["que-es",
        "Today the service is free. If a paid feature ever existed, it would be optional, announced in advance, would never consist of charging to take part in a pick'em and would give no advantage in the rankings.",
        "**Playing is free.** The only paid thing is **Coin**, and it is optional (section 5). You are never charged to join a pick'em, a group or a pot, and Coin never gives points in the pick'em or changes your predictions."],
      ["baja",
        "No money is involved in either direction, so there are no refunds to claim either.",
        "If we delete an account for a serious breach (fraud with purchases or refunds, multiple accounts, automation), its Coin and whatever was bought with it are lost without a refund."],
      ["disponibilidad", "Jaffett23 is offered as is and free of charge.", "Playing Jaffett23 is free, and the service is offered as is."],
      ["disponibilidad",
        "It is the honest consequence of a free service with no availability commitment, and we prefer to say so up front.",
        "It is the honest consequence of a service with no availability commitment, and we prefer to say so up front. A purchased heart is not returned either if an outage kept you from picking a team."],
      ["responsabilidad", "Jaffett23 is a free game.", "Playing Jaffett23 is free."],
    ],
    marcas: "When you buy Coin, the charge is made by your phone's store under its own purchase terms; what you receive and how it is used is decided by these terms.",
    coin: { id: "coin", titulo: "5. Coin and purchases", bloques: [
      { p: "**Coin** is the currency you buy inside the iPhone or Android app, through your phone's store (App Store or Google Play). Today it is used for three things: **extra hearts in Last One Standing** (at most two per season in each league), **extra transfers in Fantasy** (at most two per round) and **pieces for your Blobatar** that are priced in Coin." },
      { lista: [
        "**It is not money.** It cannot be turned into money, sold or transferred between accounts, and it is not exchanged for Chispas, nor Chispas for Coin. It does not go into pots or groups, does not buy points or predictions and gives no prize.",
        "**It does not expire.** It stays in your account for as long as you have it.",
        "**Price and payment.** You pay the price the store shows you at the time of purchase, in your currency and with taxes included. The charge is made by Apple or Google: Jaffett23 does not see or store your card or your payment details.",
        "**Delivery.** Coin is added to your balance when the store confirms the payment. A pending payment (for example, in cash) is added when it is completed. If your Coin did not arrive, write to us with the store's receipt.",
        "**Spending it is final.** What you buy with Coin is not returned as Coin. A heart cannot be bought while your team's match is being played. If the price changed between when you saw it and when you tapped, you are not charged and we show you the new one.",
        "**Refunds.** They are decided by the store where you paid, under its own rules, and requested there. If the store refunds a purchase, we remove that purchase's Coin. If you already spent it, we remove the hearts and pieces you bought with Coin after that purchase, starting with the most recent; a Fantasy transfer already made is not undone. If that is still not enough, an outstanding balance remains that is charged from your next purchase, and while it exists you cannot spend Coin.",
        "**If you delete your account,** you lose your Coin and what you bought with it, without a refund. The app reminds you before deleting it.",
        "**If we ever shut down the service,** we will announce it at least 60 days in advance and stop selling Coin from that notice on. You will be able to keep using your balance until the shutdown.",
        "None of this limits the rights given to you by Mexico's Federal Consumer Protection Law. You can turn to the Federal Consumer Protection Agency (Profeco).",
      ] },
    ] },
  },
  privacidad: {
    datos: [
      ["Your Coin purchases", "The store confirms them: transaction number, pack, date, store country and, on the App Store, the price and currency. We do not receive your card, your name or your Apple or Google account"],
      ["Your Coin balance and ledger", "Generated when you buy and spend Coin"],
    ],
    uso: "Credit your Coin purchases, handle the refunds the store decides and stop fraud with them.",
    tiendas: ["Apple and Google", "Sign-in if you choose their button, delivering system notifications and charging for Coin purchases. You make the purchase with your Apple or Google account. With it we send them your Jaffett23 account identifier, a number that does not identify you outside the app, so that the purchase comes back to your account and no one else's"],
    plazo: ["Coin purchases", "For as long as you have your account. When you delete it, the record of each purchase is kept for 5 years without your username, for tax obligations and to handle refunds"],
  },
  reglas: {
    frases: [["como",
      "Nobody pays to play and nobody wins anything of monetary value. What you win is your place in the rankings and the awards.",
      "Nobody pays to play and nobody wins anything of monetary value. What you win is your place in the rankings and the awards. The only paid thing is Coin: it is optional and never gives points in the pick'em."]],
    corazon: "**Extra heart.** With Coin you can buy one more heart, one at a time and at most two per season in each league. It is added to your lives in the current edition. If you were already out, you come back with one life and the rounds you spent out no longer count against you. It cannot be bought while your team's match is being played. Purchased hearts count in your country's ranking, not in the groups'. Pronos does not buy. The «Corazón en pie» achievement is only earned without purchased hearts.",
    cambiosFantasy: "**Extra transfers.** With Coin you can make up to 2 more transfers per round. You see the price before saving and are charged when you save. If you undo the transfer, it is not returned; if you make it again in that round, you are not charged again. Points that come from those transfers count the same in every ranking. Pronos does not buy.",
    chispas: "Chispas cannot be bought: what you buy is Coin, a different currency, explained in the terms.",
  },
};

const CAMBIOS: Record<Idioma, Cambios> = { es: ES, en: EN };

function seccion(t: TextoLegal, id: string): Seccion {
  const s = t.secciones.find((x) => x.id === id);
  if (!s) throw new Error(`Falta la sección «${id}» en «${t.titulo}»`);
  return s;
}

/** Reemplaza una frase dentro de los párrafos de una sección. Tiene que estar una sola vez. */
function reemplaza(t: TextoLegal, [id, de, a]: [string, string, string]) {
  const con = seccion(t, id).bloques.filter((b): b is { p: string } => "p" in b && b.p.includes(de));
  if (con.length !== 1) throw new Error(`«${t.titulo}» › ${id}: ya no está la frase «${de.slice(0, 60)}…»`);
  con[0]!.p = con[0]!.p.replace(de, () => a);
}

/** El primer bloque de una clase en una sección: su lista o su tabla. */
function bloque<K extends "lista" | "tabla">(t: TextoLegal, id: string, clase: K): Extract<Bloque, Record<K, unknown>> {
  const b = seccion(t, id).bloques.find((x) => clase in x);
  if (!b) throw new Error(`«${t.titulo}» › ${id}: falta la ${clase}`);
  return b as Extract<Bloque, Record<K, unknown>>;
}

/** Agrega una frase al último párrafo de una sección. */
function alFinal(t: TextoLegal, id: string, frase: string) {
  const b = seccion(t, id).bloques.at(-1);
  if (!b || !("p" in b)) throw new Error(`«${t.titulo}» › ${id}: ya no termina en un párrafo`);
  b.p += ` ${frase}`;
}

/** Los tres textos de un idioma con Coin encendido. No toca los originales. */
export function conCoin(base: Textos, idioma: Idioma): Textos {
  const t = structuredClone(base), c = CAMBIOS[idioma];

  for (const f of c.terminos.frases) reemplaza(t.terminos, f);
  alFinal(t.terminos, "marcas", c.terminos.marcas);
  const i = t.terminos.secciones.indexOf(seccion(t.terminos, "chispas")) + 1;
  t.terminos.secciones.splice(i, 0, structuredClone(c.terminos.coin));
  // Las que siguen se recorren un número; sus identificadores no cambian.
  t.terminos.secciones.forEach((s, n) => { s.titulo = s.titulo.replace(/^\d+\./, `${n + 1}.`); });

  bloque(t.privacidad, "datos", "tabla").tabla.filas.push(...c.privacidad.datos.map((f) => [...f]));
  bloque(t.privacidad, "para-que", "lista").lista.push(c.privacidad.uso);
  const encargados = bloque(t.privacidad, "encargados", "tabla").tabla.filas;
  const k = encargados.findIndex((f) => f[0] === c.privacidad.tiendas[0]);
  if (k < 0) throw new Error(`Falta la fila «${c.privacidad.tiendas[0]}» en el aviso de privacidad`);
  encargados[k] = [...c.privacidad.tiendas];
  bloque(t.privacidad, "plazos", "tabla").tabla.filas.push([...c.privacidad.plazo]);

  for (const f of c.reglas.frases) reemplaza(t.reglas, f);
  bloque(t.reglas, "ultimo-en-pie", "lista").lista.push(c.reglas.corazon);
  bloque(t.reglas, "fantasy-cambios", "lista").lista.push(c.reglas.cambiosFantasy);
  alFinal(t.reglas, "chispas", c.reglas.chispas);
  return t;
}
