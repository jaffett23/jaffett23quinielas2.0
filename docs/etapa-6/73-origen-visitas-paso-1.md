# 73 · De dónde llega la gente · paso 1

Cambio 1 de producto del plan de marketing (artefacto 70, §«Producto»). Pedido por Braulio al validar
el plan el 18 de diciembre de 2026. **Este paso no construye nada**: propone cómo se mide y espera
la validación de D1 a D9 antes de escribir la migración y el código.

Sin pantalla nueva: todo es servidor, una tabla y dos llamadas. El corte del lunes es quien lo lee.

## Por qué ahora

El corte cero (`/mnt/project-files/marketing/cortes/semana-00.md`) sabe que hay 0 cuentas nuevas,
pero el día que haya diez no sabrá si vinieron del video de Navidad, del Canal de WhatsApp o de un
grupo de aficionados. Sin esa cifra, la recalibración del 11 de enero y la decisión de en qué gastar
los 2,000 pesos se toman a ojo. La v1 lo resolvió con su migración 065; la v2 no la tiene.

## Lo que ya existe en la v2

| Pieza | Hoy | Lo que le falta |
|---|---|---|
| `apps/sitio/proxy.ts` | `/app` manda un iPhone a la App Store y lo demás a la app web | no lee `?r=` ni pone cookie |
| `apps/sitio/lib/app-destino.ts` | `ANDROID_A_PLAY = false` hasta que Play publique la 2.x | la ficha no lleva campaña |
| `crear_perfil` (app, `sesion/acciones.ts`) | crea el perfil en web, iOS y Android | no avisa de dónde vino |
| `visitas` (076) | una fila por persona y día **con sesión** | no ve a quien todavía no tiene cuenta |

## Las decisiones

> **Cambiada el 29 de diciembre de 2026** (`decisiones.md` §28): el conteo sigue sin nombres, pero la cuenta que se
> crea en la web guarda su red (099, aviso v11).

**D1 · Se cuenta, no se identifica.** Igual que la 065 de la v1: una tabla `conteo_origen` con día
(de México), origen, evento, detalle y un número. **No guarda quién**: ni usuario, ni IP, ni aparato.
Así no es un dato personal y no obliga a reaceptar términos. **Sí toca una línea del aviso:** la sección 7 dice que el sitio usa una sola cookie, la de la sesión, y la `jf_origen` sería la segunda. Va en el mismo cambio menor que la línea de WhatsApp (paso 1 en `75-whatsapp-aviso-paso-1.md`): propia, sin datos personales, 30 días. Lo que se
pierde es saber si los que llegaron de TikTok siguen jugando a la semana; se aproxima con los activos
del corte contra las altas de la semana. Migración **080** o la siguiente libre (la 079 la tomó el enlace de grupo).

**D2 · El enlace es `jaffett23.com/app?r=<origen>`.** Corto, porque va en bios, historias y
mensajes. El vocabulario fijo para el trimestre:

| Código | Dónde va |
|---|---|
| `ig` | bio y publicaciones de Instagram |
| `igh` | sticker de enlace en historias de Instagram |
| `igh-personal` | sticker de enlace en historias de la cuenta personal de Braulio (pedido el 18 dic 2026, 20:18 CDMX) |
| `fb-personal` | publicaciones de la cuenta personal de Braulio en Facebook, fuera de los grupos (misma forma que `igh-personal`) |
| `fb` | página de Facebook (publicaciones y Reels) |
| `fbg` | grupos de aficionados de Facebook (los comentarios de Braulio) |
| `tt` | TikTok (bio) |
| `wac` | Canal de WhatsApp |
| `wa` | chats de WhatsApp Business (cuando el aviso lo permita) |
| `yt` | YouTube |
| `inv` | reservado para «Invitar con Chispas» (cambio 3) |
| `pauta-…` | cada anuncio pagado, con su nombre (`pauta-ligamx-1`) |

La forma es la de la v1: minúsculas, cifras, `_` y `-`, de 1 a 32. Lo que no tiene forma no cuenta
y no rompe nada.

**D3 · El `?r=` vale en todas las páginas públicas, no solo en `/app`.** Hay videos que mandarán al
simulador de la NFL o a `/quiniela-liga-mx`. El proxy amplía su `matcher` a la portada, las páginas
por liga, los simuladores y `/app`. En cualquiera de ellas, con un `?r=` válido, pone la cookie
`jf_origen` (30 días) y suma una **visita**.

**D4 · La visita dice a dónde fue.** `detalle` es uno de cuatro: `tienda_apple` (un iPhone en `/app`),
`tienda_google` (un Android en `/app`, el día que `ANDROID_A_PLAY` vuelva a `true`), `app_web` (`/app`
en lo demás) y `pagina` (cualquier otra página pública). Los rastreadores que pintan la tarjeta del
enlace (WhatsApp, Facebook, TikTok…) no cuentan.

**D5 · Una visita por origen, por navegador y por día.** La cookie guarda el origen y el día; si ya
contó ese mismo origen hoy, no suma otra vez. La v1 contaba cada recarga. No impide que alguien
abra el enlace mil veces sin cookies (para eso habría que recordar quién, que es justo lo que no se
quiere); la cifra que importa, el alta, sí está protegida (D6).

**D6 · El alta se cuenta al crear el perfil.** Justo después de `crear_perfil`, la app llama
`contar_origen('alta', …)`. La base solo lo acepta **con sesión, con un perfil creado hace menos de
una hora y una sola vez por cuenta** (una columna `perfiles.origen_contado boolean`, que dice *que*
contó, nunca *qué* origen). `detalle` = `web`, `app_ios` o `app_android`.

- **En la web** (`jaffett23.com/app`, mismo dominio) la app lee la cookie `jf_origen`: el alta queda
  ligada a la red que la trajo.
- **En la app instalada** la cookie no cruza (otro almacén). El alta cuenta como `directo · app_ios`
  o `directo · app_android`, y lo que trajo cada red se lee en la tienda (D7).

**D7 · Las tiendas cuentan lo suyo.** `/app` agrega la campaña al saltar a la tienda:

- **App Store:** `?pt=<proveedor>&ct=<origen>&mt=8`. App Store Connect → Analíticas → Fuentes →
  Campañas da vistas de la ficha, descargas y sesiones por campaña. Necesita **el número de
  proveedor** de la cuenta de desarrollador (es público, va escrito en cada enlace de campaña; se
  copia de App Store Connect → Analíticas → Fuentes → «Generar un enlace de campaña»). Va en la
  variable `APP_STORE_PROVEEDOR` de Vercel; sin ella, la ficha sale sin campaña, como hoy.
- **Google Play** (cuando vuelva `ANDROID_A_PLAY`): `&referrer=utm_source%3D<origen>%26utm_medium%3Dsocial`.
  Play Console → Adquisición de usuarios lo desglosa por campaña UTM (sin verificar todavía en tu
  consola: se comprueba con el primer enlace).

El corte suma a mano las dos fuentes, como en la v1.

**D8 · El último enlace gana.** La cookie se reescribe con cada `?r=` válido. Para decidir dónde
poner el dinero, lo que importa es el enlace que convenció, no el primero que se vio hace tres
semanas.

**D9 · Lo lee el corte del lunes, no una pantalla.** El corte saca de `conteo_origen` las visitas y
altas de la semana por origen. Quien administra puede leer la tabla (RLS); nadie más. Una tarjeta en
el Tablero del panel queda para después de la 078 (hoy sin aplicar, de otro hilo).

## Cómo viaja

| Pieza | Viaja por | Cuándo surte efecto |
|---|---|---|
| 080 (tabla, `contar_origen`, `perfiles.origen_contado`) | SQL Editor (Braulio) | al aplicarla |
| proxy, cookie, campaña de la App Store | Vercel (push a `main`) | al desplegar, minutos |
| llamada de alta en la app web | el build del sitio (exporta `/app`) | al desplegar |
| llamada de alta en iOS y Android | OTA production 2.0.0 y 2.1.0 | al publicar la OTA |

Ninguna compilación nueva. Ningún texto visible nuevo.

## Pruebas previstas (paso 2)

- `packages/reglas`: `origenDe` (forma), `destinoConCampana` (App Store y Play), qué cuenta como
  rastreador y la regla de «una visita por origen y día».
- Ensayo de la 080 en una transacción que se deshace: visita válida e inválida, alta sin sesión,
  alta de un perfil viejo, alta repetida, anon sin lectura, admin con lectura.
- En el navegador a 390 px: `jaffett23.com/simulador?r=tt` pone la cookie, registro de prueba en
  `/app` suma `tt · alta · web`, y la cuenta temporal se borra al terminar.

## Lo que necesito de Braulio

1. Validar D1 a D9 (o cambiar las que no).
2. El número de proveedor de App Store Connect, en la variable `APP_STORE_PROVEEDOR` de Vercel
   (Production). No es secreto, pero va ahí para no escribirlo en el código.
