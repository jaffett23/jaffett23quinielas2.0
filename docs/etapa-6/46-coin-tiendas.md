# 46 · Coin · los productos en las tiendas, paso a paso

Etapa 6, tema 3, paso 5. Escrito el 7 de diciembre de 2026. Esta guía la ejecuta Braulio en las
consolas. Claude no tiene acceso a ellas.

**Ningún secreto va al chat ni al repositorio.** La llave JSON de Google y el token de Pub/Sub se
pegan directo en Vercel.

## Lo que ya está hecho

- El servidor ya sabe validar compras y recibir avisos de las dos tiendas: `/api/coin/validar`,
  `/api/coin/apple` y `/api/coin/google` (paso 3, main `aac9f51`).
- La base ya tiene los tres paquetes en `coin_productos`: `coin_10`, `coin_20` y `coin_30`.
  **Los ids de producto en las tiendas tienen que ser exactamente esos.**

## Precios decididos (7 de diciembre de 2026, MXN con IVA)

| Producto | Coin | Precio | Equivale a |
|---|---|---|---|
| `coin_10` | 10 | $100 | 1 corazón |
| `coin_20` | 20 | $180 | 2 corazones, −10 % |
| `coin_30` | 30 | $240 | 3 corazones, −20 % |

**Sin verificar:** que Apple tenga exactamente $100.00, $180.00 y $240.00 entre sus escalones de
pesos. Desde 2023 Apple ofrece unos 900 precios por país, pero no se pudo consultar la lista de
México desde aquí. Si alguno no existe, elige el escalón más cercano. Que un precio termine en 9
($99, $179, $239) es aceptable: lo que importa es que el descuento por volumen se siga viendo.
Google deja escribir cualquier precio dentro de su rango.

---

## A. Apple · App Store Connect

### A1. Acuerdo y cobro (una sola vez)

1. **Negocios › Acuerdos.** Firma el *Acuerdo de apps de pago* y llena la cuenta bancaria y los
   formularios fiscales. Sin este acuerdo no se puede vender nada.
2. **Small Business Program.** Inscríbete en
   https://developer.apple.com/app-store/small-business-program/. Con él la comisión baja de 30 % a
   15 %. No es automático. La comisión de 15 % aplica desde que Apple aprueba la inscripción.
3. **Impuestos en México.** Apple retiene el ISR a las personas físicas. Si no tiene tu RFC,
   aplica la tasa más alta. Revisa que tu RFC esté en los formularios fiscales.

### A2. Los tres productos

App Store Connect › tu app › **Monetización › Compras dentro de la app** › «+».

Para cada uno de los tres:

| Campo | `coin_10` | `coin_20` | `coin_30` |
|---|---|---|---|
| Tipo | Consumible | Consumible | Consumible |
| Nombre de referencia | Coin 10 | Coin 20 | Coin 30 |
| Id del producto | `coin_10` | `coin_20` | `coin_30` |
| Precio (México como país base) | $100 | $180 | $240 |
| Nombre visible (es-MX) | 10 Coin | 20 Coin | 30 Coin |
| Descripción (es-MX) | Para corazones extra y piezas de tu Blobatar. | Igual | Igual |
| Nombre visible (en-US) | 10 Coin | 20 Coin | 30 Coin |
| Descripción (en-US) | For extra hearts and Blobatar items. | Igual | Igual |

- **Disponibilidad:** los mismos países que la app. Los precios de los demás países los ajusta
  Apple solo, a partir del de México.
- **Captura para la revisión:** la hoja del corazón con el botón dorado. Hay una a 390 px en
  `/mnt/project-files/etapa-6/coin-paso-4/uep-uephueco.png`. Apple la pide, pero no la publica.
- **Notas para la revisión** (en inglés): «Coin is a consumable virtual currency. It buys extra
  lives in the Last One Standing game mode and avatar items. It never buys points, has no cash
  value and gives no prizes. To test: Último en pie (Last One Standing) › tap "+♥" next to the
  lives.»
- **Los productos se mandan a revisión junto con la versión 2.1.0** (paso 6). Apple no revisa
  la primera compra dentro de la app sin una versión que la use.

### A3. Avisos del servidor

App Store Connect › tu app › **Información de la app › Notificaciones del servidor de App Store**:

- **URL de producción:** `https://jaffett23.com/api/coin/apple`
- **URL de Sandbox:** la misma, `https://jaffett23.com/api/coin/apple`
- **Versión:** 2 (V2). La ruta no entiende la V1.

Con eso llegan `ONE_TIME_CHARGE` (acredita) y `REFUND` (reembolsa). El botón «Solicitar
notificación de prueba» manda un `TEST`; la ruta lo recibe y lo ignora con un 200.

### A4. La variable en Vercel

Vercel › proyecto `jaffett23-v2` › **Settings › Environment Variables** › Production:

- `APPLE_APP_ID`: el **Apple ID** numérico de la app. Está en App Store Connect › Información de
  la app › General. No es secreto.

### A5. Cuenta de prueba

App Store Connect › **Usuarios y acceso › Sandbox › Testers**. Crea una cuenta con un correo que
no sea de Apple ID real. En el iPhone: Ajustes › App Store › Cuenta de Sandbox. Las compras de
Sandbox se acreditan marcadas «de prueba» en `/panel/coin`.

---

## B. Google · Play Console y Google Cloud

**Orden importante:** Google no deja crear productos hasta que se sube una versión que traiga la
librería de facturación de Google Play. Por eso **B2 y B3 esperan a que la 2.1.0 del paso 6 esté
en la pista de prueba interna**. B1, B4 y B5 se pueden hacer ya.

### B1. Cobro y comisión (una sola vez)

1. **Configuración › Perfil de pagos:** enlaza tu perfil de Google Payments con la cuenta de
   desarrollador.
2. **Comisión de 15 %:** Play Console › **Cuentas de desarrollador asociadas**. Arma el grupo de
   cuentas (solo la tuya) y toca **Revisar e inscribirse**. Sin inscripción, la comisión es de
   30 %. Aplica desde el día en que termina la inscripción, sobre el primer millón de dólares de
   cada año. **Sin verificar** si hoy cambia algo para México; revisa lo que diga la consola al
   inscribirte.

### B2. Los tres productos (después de subir la 2.1.0)

Play Console › tu app › **Monetizar › Productos › Productos integrados en la aplicación** ›
«Crear producto».

- Id: `coin_10`, `coin_20` y `coin_30`. Un id no se puede reutilizar nunca, ni después de borrar
  el producto.
- Nombre y descripción: los mismos de la tabla de Apple.
- Precio predeterminado: **MXN** $100, $180 y $240. Deja que Google convierta los demás países.
- Actívalos.

### B3. La cuenta de servicio (para que el servidor pregunte por cada compra)

1. En **Google Cloud Console**, usa el proyecto ligado a Play Console o crea uno nuevo, por
   ejemplo `jaffett23-pagos`. Habilita la **Google Play Android Developer API**.
2. **IAM › Cuentas de servicio › Crear:** por ejemplo `coin-servidor`. No le des roles de Cloud.
3. En esa cuenta, **Claves › Agregar clave › JSON.** Se descarga un archivo.
4. En **Play Console › Usuarios y permisos › Invitar usuario**, pega el correo de la cuenta de
   servicio (`coin-servidor@….iam.gserviceaccount.com`). Dale, solo para la app Jaffett23, estos
   permisos:
   - **Ver datos financieros, pedidos y respuestas a la encuesta de cancelación.**
   - **Administrar pedidos y suscripciones.**
5. En Vercel, Production: `GOOGLE_PLAY_CUENTA` = **el contenido completo** del JSON, pegado tal
   cual. Después **borra el archivo** de tu computadora.

Google tarda a veces hasta 24 horas en reconocer los permisos de una cuenta nueva. Mientras
tanto, la consulta contesta 401 o 403.

### B4. Avisos en tiempo real (Pub/Sub)

1. **Google Cloud › Pub/Sub › Temas › Crear tema:** `play-coin`.
2. En ese tema, **Permisos › Agregar principal:**
   `google-play-developer-notifications@system.gserviceaccount.com`, con el rol **Publicador de
   Pub/Sub**.
3. Inventa un token largo al azar, por ejemplo con `openssl rand -hex 32` en la Terminal de tu
   Mac. Guárdalo en Vercel, Production, como `GOOGLE_RTDN_TOKEN`.
4. **Suscripciones › Crear suscripción** en el tema `play-coin`:
   - Tipo de entrega: **Push**.
   - Endpoint: `https://jaffett23.com/api/coin/google?token=<el mismo token>`.
   - Sin autenticación de Pub/Sub: el token de la dirección cumple ese papel.
5. **Play Console › Monetizar › Configuración de la monetización › Notificaciones en tiempo
   real para desarrolladores:**
   - Activa las notificaciones.
   - Nombre del tema: `projects/<id-del-proyecto>/topics/play-coin`.
   - Tipo: **«Recibir todas las notificaciones de suscripciones y productos únicos»**. Así llegan
     las compras completadas (sirven para los pagos en efectivo, que se completan después) y las
     anuladas (reembolsos).
   - Toca **Enviar mensaje de prueba**. La ruta lo recibe y contesta 200.

### B5. Probadores

Play Console › **Configuración › Pruebas de licencia:** agrega tu cuenta de Google. Sus compras
no se cobran y se acreditan marcadas «de prueba».

---

## C. Después de configurar: lo que se revisa

Ya con la 2.1.0 en el teléfono (paso 6):

1. Compra `coin_10` con la cuenta de Sandbox o de prueba. En `/panel/coin` debe aparecer la
   compra «de prueba» con +10.
2. Compra un corazón y revisa que el libro diga −5 (o −10 sin promoción).
3. Pide el reembolso de prueba. Apple lo permite desde Sandbox; en Google, reembolsa la orden en
   Play Console › Administración de pedidos. Revisa que se retire el corazón y quede lo pendiente
   que corresponda.
4. En los registros de Vercel no debe haber `coin/validar configuracion` (si aparece, falta una
   variable) ni `coin/google no_autorizado` (si aparece, el token de la suscripción no coincide).

## D. Variables, en resumen

| Variable | Dónde se saca | ¿Secreta? |
|---|---|---|
| `APPLE_APP_ID` | App Store Connect › Información de la app | No |
| `GOOGLE_PLAY_CUENTA` | La llave JSON de la cuenta de servicio (B3) | **Sí** |
| `GOOGLE_RTDN_TOKEN` | La inventas tú (B4) | **Sí** |

Las tres van solo en **Production**. Después de agregarlas hay que **volver a desplegar**, porque
Vercel solo las lee al desplegar.
