# 75 · WhatsApp (y la cookie del origen) en el aviso de privacidad · paso 1

Cambio 6 del plan de marketing (artefacto 70). Pedido al validar el plan el 18 de diciembre de 2026:
WhatsApp Business entra como canal en tres capas, y las dos últimas (conversar con la cuenta y las
listas de difusión) esperan a que el aviso de privacidad lo diga. **Este paso no toca
`packages/legal`**: propone el texto y espera la validación de D1 a D6.

## Qué necesita aviso y qué no

| Capa | Datos que vemos | ¿Necesita aviso? |
|---|---|---|
| **Canal** «Pronos · Jaffett23» | Ninguno: quien lo sigue no nos enseña su número ni su nombre (así funcionan los Canales de WhatsApp) | **No.** Arranca en la semana 1 |
| **Cuenta de WhatsApp Business** (contestar a quien escribe) | Número, nombre del perfil de WhatsApp y los mensajes | **Sí** |
| **Listas de difusión** (avisos a quien pidió recibirlos) | Lo mismo, más que pediste recibirlos | **Sí**, y es una finalidad nueva |
| **Gmail para la prueba de Android** (cambio 2, elegido 21 dic 2026) | El correo de Google que alguien deja para entrar a la prueba cerrada, ligado a su cuenta hasta que la app salga a producción | **Sí**: dato nuevo, solo de quien lo pide |
| **Cookie `jf_origen`** (cambio 1, origen de las visitas) | Solo el código de la red (`tt`, `ig`…) y el día, en tu navegador | Una línea en «Cookies» (hoy dice que solo hay una) |

## Las decisiones

**D1 · WhatsApp va en una sección propia, no dentro de los datos de la cuenta.** Lo que llega por
WhatsApp **no se liga a tu cuenta de Jaffett23**: no se busca tu usuario por tu número ni se guarda
el número en la base. Así, quien solo juega no ve cambiar nada de lo suyo, y quien escribe por
WhatsApp tiene sus reglas en un solo lugar.

**D2 · La difusión es solo a quien la pide, y se sale con una palabra.** Nunca agregamos a nadie
por haber escrito una duda. Para entrar se escribe «ALTA» (o se toca el botón del mensaje de
bienvenida); para salir, «BAJA». Es además la regla de WhatsApp: una lista de difusión solo le llega
a quien tiene guardado nuestro número.

**D3 · Se corrige una frase que hoy quedaría falsa.** La sección 3 dice «No usamos tus datos para
publicidad». Con la difusión, a quien la pidió le mandamos novedades de la propia app. Propuesta:
«No usamos los datos de tu cuenta para publicidad, no los vendemos y no hacemos perfiles para
terceros. Las novedades por WhatsApp solo te llegan si las pides (sección 11).»

**D4 · Meta entra como encargado.** WhatsApp Business es de Meta: trata el número y los mensajes
para entregarlos. Va en la tabla de la sección 4.

**D5 · Plazos.** Conversaciones: **1 año** desde el último mensaje (lo justo para atender un
reporte o una duda que regresa). Lista de difusión: hasta que pidas la baja, o 1 año sin abrir nada
(no se puede medir en WhatsApp sin herramientas extra, así que en la práctica: hasta la baja, y una
limpieza manual cada año).

**D6 · Cambio menor o material.** La tabla de la sección 10 llama material a «una finalidad nueva,
un tipo de dato nuevo». Esto es las dos cosas, pero **solo para quien decide escribirnos por
WhatsApp**, que recibe el aviso en el mensaje de bienvenida antes de que se trate nada.

- **Recomiendo: menor (v6).** A nadie que solo juega le cambia nada; el aviso llega a quien escribe
  justo cuando escribe. Hay precedente: la v5 (15 dic) agregó «los días en que abres la app» como
  menor. Se anuncia con el aviso de la app y queda la versión al pie.
- **La otra: material.** Mueve `MATERIAL_DESDE` y `config.terminos_material_desde`, y las 28 cuentas
  reales ven «Actualizamos los términos» una vez. Hoy cuesta poco (28 personas), pero toca a los 16
  verificadores de Android justo la semana en que queremos que jueguen sin tropiezos.

## El texto propuesto

### Sección 3 · la frase final (cambia)

> No usamos los datos de tu cuenta para publicidad, no los vendemos y no hacemos perfiles para
> terceros. Las novedades por WhatsApp solo te llegan si las pides (sección 11).

### Sección 4 · una fila nueva en la tabla

| Proveedor | Para qué |
|---|---|
| Meta (WhatsApp) | Solo si nos escribes por WhatsApp: entregar los mensajes entre tú y Jaffett23. Recibe tu número, tu nombre de perfil de WhatsApp y los mensajes |

### Sección 2 · una fila nueva en la tabla de datos

| Dato | De dónde sale |
|---|---|
| Correo de Google para la prueba de Android | Solo si pides entrar a la prueba desde la app web en Android. Sirve para agregarte a la lista de verificadores de Google Play y se borra cuando la app salga en la tienda |

### Sección 5 · una fila nueva en la tabla de plazos

| Dato | Plazo |
|---|---|
| Correo para la prueba de Android | Hasta que la app salga a producción en Google Play, o hasta que borres tu cuenta |

### Sección 7 · Cookies (se reescribe)

> La app no usa cookies. El sitio jaffett23.com usa dos, propias y necesarias: la de tu sesión, para
> que no tengas que volver a entrar en cada página, que dura mientras la sesión esté abierta; y la
> del origen, que guarda solo de qué red llegaste (por ejemplo, «tt» si fue TikTok) durante 30 días,
> para contar cuánta gente trae cada red. No sabe quién eres y no se liga a tu cuenta. No tenemos
> píxeles de seguimiento, cookies de terceros ni publicidad, y por eso no verás un aviso pidiéndote
> permiso.

### Sección 11 · nueva: «Si nos escribes por WhatsApp»

> Jaffett23 tiene una cuenta de WhatsApp Business y un Canal. Seguir el Canal no nos da ningún dato
> tuyo: no vemos tu número ni tu nombre.
>
> Si escribes a la cuenta, tratamos tu número, tu nombre de perfil de WhatsApp y los mensajes que
> nos mandes, solo para contestarte. No los ligamos a tu cuenta de Jaffett23 ni los guardamos en
> nuestra base.
>
> Si escribes «ALTA», te sumamos a la lista de novedades: cierres de jornada, resultados de Pronos y
> lo nuevo de la app, como mucho tres mensajes a la semana. Escribe «BAJA» cuando quieras y no te
> llega nada más.
>
> Las conversaciones se guardan un año desde el último mensaje; la lista, hasta que pidas la baja.
> Los mensajes los entrega Meta, dueña de WhatsApp, con sus propias condiciones. Para ejercer tus
> derechos sobre estos datos, escríbenos por ahí mismo o a ayuda@jaffett23.com.

### En inglés (mismo sentido, la traducción manda el español)

> **11. If you message us on WhatsApp.** Jaffett23 has a WhatsApp Business account and a Channel.
> Following the Channel gives us no data about you: we can't see your number or your name. If you
> message the account, we process your number, your WhatsApp profile name and your messages only to
> reply. We don't link them to your Jaffett23 account or store them in our database. If you write
> «ALTA», we add you to the updates list (matchday deadlines, Pronos results and app news, at most
> three messages a week). Write «BAJA» anytime and nothing else arrives. Conversations are kept for
> one year after the last message; the list, until you opt out. Messages are delivered by Meta,
> owner of WhatsApp, under its own terms.

## Cómo viaja (paso 2, al validar)

- `packages/legal/src/es.ts` y `en.ts`: secciones 3, 4, 7 y la 11 nueva; `VERSION` 2026-12-v6 y
  `VIGENTE_DESDE` del día de publicación (si D6 = material, también `MATERIAL_DESDE` y una
  migración que mueva `config.terminos_material_desde`, más la lista de «Lo principal» de
  `terminosNuevos` en `es.ts`/`en.ts`).
- El sitio (`/privacidad`) se publica en minutos con Vercel; la app lo recibe por OTA production
  2.0.0 y 2.1.0.
- La ficha de datos de las tiendas **no cambia**: lo de WhatsApp no lo recoge la app.
- El mensaje de bienvenida de WhatsApp Business enlaza a `jaffett23.com/privacidad#whatsapp`.

## Ajuste del 21 de diciembre de 2026: también Messenger e Instagram

El post fijado de Facebook («Buscamos aficionados con Android», 21 dic) pide escribir **por mensaje**
para recibir el enlace de la prueba. Eso es una conversación por Messenger (y lo mismo por mensaje
directo de Instagram), con el mismo tipo de datos que WhatsApp: nombre de perfil, mensajes y el Gmail
que la persona mande. Propuesta: la sección 11 se llama **«Si nos escribes por WhatsApp, Messenger
o Instagram»**, con el mismo texto para los tres, y Meta queda como encargado una sola vez. El Gmail
que llegue así sigue la regla de la prueba de Android: solo para agregarlo a la lista y se borra al
salir a producción.

## Lo que necesito de Braulio

1. Validar D1 a D6, en especial **menor o material** (D6). El Gmail de la prueba de Android (elegido el 21 dic) cuenta igual: lo da solo quien lo pide, en ese momento, y caduca solo.
2. Confirmar el tope de **tres mensajes a la semana** por difusión (es una promesa del aviso).
