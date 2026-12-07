# Coin, corazones extra y accesorios de pago · paso 1, descubrimiento

Tema 3 de la Etapa 6 (orden fijado por Braulio el 7 de diciembre de 2026). Escrito el 7 de
diciembre de 2026, **sin código, sin SQL y sin diseño**: espera validación antes del paso 2.

Lo que se dice aquí se comprobó en el repositorio (`main` 3200734), en la base `jaffett23-v2`
(lectura del 7 de diciembre de 2026, 18:30 UTC) y en las páginas de Apple, Google, Expo y npm
citadas al final. Lo que no se pudo comprobar lleva «sin verificar».

---

## 0. En diez líneas

1. **La base está limpia:** cero asientos `comprada`, cero vidas compradas, `vida_extra` apagada.
   No hay nada que migrar ni que respetar de usuarios reales.
2. **Hay una trampa de diseño en lo que ya existe:** `comprar_articulo` (004) **gasta primero
   lo comprado** al comprar un accesorio de Chispas. Si Coin se asienta como `comprada` sin
   tocar eso, comprar una gorra de 60 Chispas se comería 60 Coin. Choca con la regla
   «Chispas y Coin son dos monedas distintas».
3. **La librería:** `expo-iap` 6.7.2 (de OpenIAP; Expo la recomienda en su guía junto con
   RevenueCat). StoreKit 2 y Play Billing 8. Es nativa: pide compilación.
4. **Comisión:** 15 % en las dos tiendas para quien vende menos de un millón de dólares al año,
   **pero hay que inscribirse** (Apple: Small Business Program; Google: el nivel de 15 %).
   Sin inscripción, 30 %.
5. **Apple prohíbe que la moneda comprada caduque** y exige poder restaurar lo restaurable.
6. **El recibo se valida en el servidor** y solo entonces se asienta; la llave es el
   identificador de la transacción de la tienda.
7. **El reembolso de algo ya gastado** no cabe en «el saldo nunca baja de cero». Hay que
   decidir qué pasa.
8. **«Sin premios» se sostiene** si Coin no entra a pozos, no se canjea y no hay azar. Pero hay
   tres cadenas sutiles (corazón → logro, corazón → retos, resucitar) que conviene cerrar.
9. **Fiscal:** Apple retiene ISR a personas físicas en México y aplica la tasa más alta si no
   tiene tu RFC. Antes del primer peso hay que dar de alta la actividad ante el SAT.
10. **Antes de construir, una pregunta de fondo:** con solo dos usos, ¿hace falta una moneda?
    Ver §9.1. Mi recomendación cambia el plan si la aceptas.

---

## 1. Qué hay hoy

### En la base (leído el 7 de diciembre de 2026)

| Pieza | Estado |
|---|---|
| `monedas_libro.origen` | `ganada` o `comprada`. **0 asientos `comprada`.** |
| `monedas_saldo` | `ganadas` y `compradas` aparte. **Suma de `compradas`: 0.** 1 cuenta con Chispas (20). |
| `articulos` | 42 activos (los accesorios, todos en Chispas o de logro) + `vida_extra` (id 43, tipo `vida`, raro, 300, **apagada**). No hay columna de moneda: el precio es siempre Chispas. |
| `uep_estado.vidas_compradas` | Existe desde 008, **por edición** (`edicion_id`). Suma: 0. `recalcular_uep` ya hace `vidas = 5 + vidas_compradas − perdidas`. |
| `comprar_articulo` (004, nunca reescrita) | Gasta **primero `compradas`** y luego `ganadas`. Excluye `tipo = 'vida'`. |
| `admin_libro` (027) | Ya enseña `'coin' = monedas_saldo.compradas`. |
| `admin_ajustar_chispas` (027) | Solo mueve `ganadas`, tope ±1,000. No hay ajuste de Coin. |
| Pozo (040) | Solo mira `ganadas`. Bien. |
| Personas reales | 30 perfiles no IA. |

### En la app

- `ui/Corazones.tsx` ya pinta los comprados **en azul, después de los rojos**; el primero que se
  pierde es el último comprado.
- `ui/Chispa.tsx`: el icono. `DISENO.md` dice que Coin «sería el mismo en dorado».
- La tienda de Yo filtra `tipo <> 'vida'`. Ningún botón de compra con dinero en ninguna parte.
- `app.json`: versión 2.0.0, `runtimeVersion` por versión de la app. Ningún módulo de compras.

### En los documentos

- `ESTADO.md` §2 ya describe el tema y lo decidido el 4 de diciembre (dos corazones por
  temporada, de uno en uno; los accesorios de hoy se quedan en Chispas).
- `etapa-4/decisiones.md` dejó «una vida extra por edición, 300»: **lo sustituye** lo del 4 de
  diciembre.
- `etapa-1/03-viabilidad-legal-fiscal.md`: venta de moneda = riesgo medio, «solo si la moneda
  comprada sirve para cosméticos y vidas, no para pozos ni retos»; alta ante el SAT antes del
  primer ingreso; el plan de API-Sports debe permitir uso comercial.
- Términos (`packages/legal`): «Hoy el servicio es gratuito. Si alguna vez existiera una función
  de pago, sería opcional, se anunciaría con antelación…». Las Chispas «no se compran con
  dinero». Nada habla de Coin.

---

## 2. Lo que choca con lo que ya existe

| # | Choque | Por qué importa | Propuesta |
|---|---|---|---|
| 1 | `comprar_articulo` gasta `compradas` primero | Si Coin = `compradas`, un accesorio de Chispas se pagaría con Coin. Rompe «dos monedas distintas». | Cada artículo dice en qué moneda se paga y la función cobra **solo** en esa. Se reescribe en migración nueva. |
| 2 | `vidas_compradas` vive por **edición**; el tope es por **temporada** | En LaLiga, Premier y Serie A hay dos ediciones por temporada. Contar por fila dejaría comprar 2 + 2. | El tope suma todas las ediciones de la temporada, y lo valida Postgres. |
| 3 | El logro `corazon` (025) da una pieza legendaria por **terminar una edición con vidas** | Un corazón comprado puede comprar el logro. Una pieza «de logro» no se compra. | Recomiendo: si terminaste con vidas **solo** gracias a corazones comprados, no hay logro. (Decide Braulio.) |
| 4 | Los retos de Último en pie pagan Chispas por sobrevivir («De visita», 15) | Dinero → corazón → sigues vivo → ganas Chispas → entran a un pozo. Las Chispas no valen nada, así que no hay premio, pero es la cadena que un revisor buscaría. | Recomiendo **aceptarla**, escrita en los términos: el corazón no paga nada por sí mismo y los retos se ganan jugando. Alternativa más estricta: el reto no paga en la jornada en que un corazón comprado te salvó. |
| 5 | ¿Se puede comprar un corazón ya eliminado? | Sería **resucitar pagando**: pay-to-win puro en una tabla con podio. | Recomiendo: **solo con al menos una vida** y solo siendo oficial (los espectadores no tienen podio, no lo necesitan). |
| 6 | Los textos legales dicen que nada se compra | Es **cambio material**: obliga a reaceptar. | Términos, reglas y privacidad, en español e inglés, con `terminos_material_desde`. |
| 7 | La app web (`/app`) no tiene compras de tienda | En la web no existe StoreKit ni Play Billing. | En la web se ve el saldo y **se gasta**, pero no se compra. Sin enlaces a pagar fuera (Apple solo los permite en la tienda de EE. UU.). |
| 8 | `admin_ajustar_chispas` solo toca Chispas | Un error de la tienda o una compensación no tiene cómo resolverse. | Un ajuste de Coin aparte, con el mismo candado (±1,000, motivo, auditoría). |

---

## 3. La librería de compras

| | **expo-iap** | react-native-iap | RevenueCat (`react-native-purchases`) |
|---|---|---|---|
| Versión hoy | **6.7.2** (1 dic 2026) | 17.6.2 | 12.1.0 |
| Para | Expo (Expo Module + config plugin) | React Native sin Expo (Nitro Modules) | Cualquiera |
| Tiendas | StoreKit 2 · Play Billing 8 | Igual | Igual |
| Validación del recibo | **Tuya**, en tu servidor | Tuya | La hacen ellos |
| Costo | Gratis (MIT) | Gratis | Gratis hasta 2,500 USD al mes, luego 1 % |
| Datos personales | No salen | No salen | Pasan por RevenueCat: **encargado nuevo** en el aviso de privacidad |
| Expo lo recomienda | Sí, en su guía | No (su soporte para Expo terminó en la v15) | Sí, en su guía |

**Recomiendo `expo-iap`.** Razones:

- Es la que Expo nombra para proyectos con config plugins, que es lo nuestro.
- Lo que vendemos son **consumibles** (y, si aceptas §9.1, unos no consumibles). Lo que
  RevenueCat resuelve bien —suscripciones, renovaciones, analítica— aquí no se usa.
- **«Postgres decide, la app pregunta»**: con RevenueCat, quien decide si una compra es válida
  sería un tercero; con `expo-iap`, nuestro servidor valida y nuestra base asienta.
- No mete un encargado de datos nuevo al aviso de privacidad.

**Sin verificar:** que 6.7.2 compile limpio con Expo SDK 58 y React Native 0.88. Su
`peerDependencies` acepta cualquier versión de Expo; se confirma en la primera compilación de
desarrollo. Tampoco verifiqué qué versión exacta de Play Billing trae 6.7.2 (`openiap-google`
4.4.1); las versiones anteriores ya usaban la 8.x, que es la que Google exige desde el 31 de
agosto de 2026 para apps nuevas y actualizaciones.

**En Expo Go no funciona ninguna**: hace falta la app de desarrollo (que ya usamos con
`npm run movil`).

---

## 4. Lo que piden Apple y Google

### Apple (App Review Guidelines, leídas el 7 de diciembre de 2026)

- **3.1.1:** desbloquear funciones o vender monedas de juego **tiene que ir por compra dentro
  de la app**. «Any credits or in-game currencies purchased via in-app purchase **may not
  expire**, and you should make sure you have a **restore mechanism** for any restorable
  in-app purchases.»
- **3.1.1, cajas de botín:** si algo se compra al azar, hay que publicar las probabilidades.
  **Aquí no habrá azar**: cada cosa se compra sabiendo qué es.
- **5.3.3:** «Apps may not use in-app purchase to purchase credit or currency for use in
  conjunction with **real money gaming** of any kind.» Nuestro caso no es dinero real, **pero
  la app está declarada con Gambling: Sí** y el pozo existe. Por eso Coin **nunca** puede
  tocar un pozo ni una cuota: es lo que nos separa de 5.3.3.
- **5.3.1 y 5.3.2** (ya los cumple la v1): los concursos los patrocina el desarrollador y las
  reglas dicen que Apple no participa.
- **Operativo:** la primera compra dentro de la app **se manda a revisión junto con una versión
  nueva** de la app. Hace falta el *Paid Applications Agreement* firmado en App Store Connect,
  con banco y datos fiscales.
- **Comisión:** 30 %, o **15 % con el App Store Small Business Program** (menos de un millón
  de dólares de ganancias el año anterior). **No es automático:** se solicita, y la tasa entra
  15 días después del fin del mes fiscal en que Apple aprueba.

### Google Play (Centro de ayuda, leído el 7 de diciembre de 2026)

- Bienes digitales y monedas **tienen que ir por Google Play Billing**.
- Play Billing **8 o posterior** obligatorio para apps nuevas y actualizaciones desde el 31 de
  agosto de 2026.
- **Una compra que no se confirma (*acknowledge* o *consume*) en 3 días se reembolsa sola.**
  Es una red de seguridad útil: si nuestro servidor no asentó, Google devuelve el dinero.
- Para crear productos en la consola, Play pide antes un paquete con el permiso de compras
  subido a alguna pista (la prueba cerrada sirve).
- **Comisión en México:** México está en la tabla de «mercados restantes»: **15 % del primer
  millón de dólares al año para quien está inscrito en el nivel de 15 %**, 30 % de ahí para
  arriba. Los cambios del 30 de junio y 30 de septiembre de 2026 (10 % + 5 % de facturación)
  son solo para EE. UU., Reino Unido, el EEE, Japón y Australia; para el resto, «hasta que se
  extiendan». **También hay que inscribirse.**
- **Ojo:** Android sigue en prueba cerrada esperando producción. Las compras se prueban ahí
  con cuentas de prueba de licencia, pero **nadie compra de verdad en Android hasta que la
  2.0.0 (o la siguiente) esté en producción**.

### Lo que ambas tiendas cobran y retienen en México

- Las dos tiendas cobran al comprador el IVA del bien digital y lo enteran ellas; tú recibes
  el neto. **Sin verificar para Google**; para Apple está en el Anexo C (fechado el 18 de
  noviembre de 2026).
- **Apple, a personas físicas residentes en México:** aplica IVA a su comisión, **retiene ISR**
  de lo que te paga y lo entera al SAT. **Si no le das tu RFC en App Store Connect, aplica la
  tasa más alta.**
- Google: **sin verificar** cómo retiene a desarrolladores mexicanos personas físicas.

---

## 5. Cómo quedaría en el libro

No es diseño todavía; es para que veas que la regla de la casa aguanta.

### El recorrido de una compra

1. La app pide el producto a la tienda (`expo-iap`). La tienda cobra.
2. La app manda el comprobante a **nuestro servidor** (una ruta de Next.js en Vercel, donde ya
   viven los secretos), nunca a Postgres directo.
3. El servidor **verifica con la tienda**:
   - Apple: la transacción firmada (JWS) con la librería oficial
     `@apple/app-store-server-library` (3.1.0) contra los certificados raíz de Apple.
   - Google: la API de Google Play Developer (`@googleapis/androidpublisher` 42.4.0) con una
     cuenta de servicio.
4. Si es válida, llama a **una función de Postgres** que asienta en una sola transacción. **La
   llave es el identificador de transacción de la tienda** (`transactionId` en Apple,
   `orderId`/`purchaseToken` en Google): la misma compra, mandada dos veces, se asienta una vez.
5. Solo entonces el servidor confirma y **la app cierra la transacción** (`finishTransaction`
   con `isConsumable`). Si el servidor falla, la transacción queda pendiente y se reintenta al
   abrir la app; en Google, si nunca se confirma, se reembolsa sola a los 3 días.
6. Los reembolsos llegan por aviso de la tienda: **App Store Server Notifications V2**
   (`REFUND`) y **Real-time Developer Notifications** de Google (por Pub/Sub) más su API de
   compras anuladas.

### Lo que se guarda

- Una tabla de **compras de tienda**: tienda, identificador de transacción, producto, precio y
  moneda que la tienda reporta, fecha, estado (válida, reembolsada) y el asiento que generó.
  **No** se guarda tarjeta ni nada del pago: la tienda no lo da.
- Coin en su propio libro (o en `monedas_libro` con su moneda explícita, ver §9.2), con las
  mismas reglas: asientos inmutables, llave contra doble pago, saldo que nunca baja de cero,
  ajustes de ±1,000 como mucho.

### El reembolso de lo ya gastado

Es el único punto donde la regla actual no alcanza. Alguien compra 100 Coin, compra un corazón,
y pide reembolso a Apple. Apple se lo da (no nos pregunta). El saldo no puede bajar de cero.

| Opción | Qué pasa |
|---|---|
| **A. Quitar lo comprado** (recomendada) | Se asienta el reembolso por lo que haya de saldo; si no alcanza, se retira lo comprado con ese dinero: el accesorio sale del inventario y el corazón **que aún no se haya perdido** se descuenta. Si ya se perdió, queda anotado y la cuenta no puede comprar de nuevo hasta que un ajuste lo resuelva. |
| B. Deuda | El saldo de Coin puede quedar en negativo (rompe la regla de hoy) y la siguiente compra la salda. |
| C. Aceptar la pérdida | Se asienta hasta cero y ya. Simple, pero es la puerta al abuso. |

Además: **tres reembolsos en 90 días** encienden la señal de abuso del panel (sugerencia).

---

## 6. «Sin premios» y lo legal

- **Lo que protege no cambia:** no hay premio. Coin compra cosas **dentro** de la app, no se
  canjea por dinero, bienes ni servicios, no se transfiere y no entra a pozos ni cuotas. Con
  eso, vender Coin no convierte nada en sorteo ni en apuesta (Ley Federal de Juegos y
  Sorteos). La etapa 1 lo calificó de riesgo medio con esas condiciones, y se cumplen.
- **La reforma a esa ley** que anunció el gobierno en noviembre de 2026 apunta a casinos y
  apuestas en línea y a su publicidad. No encontré nada aprobado ni propuesto sobre monedas
  virtuales o compras dentro de videojuegos. Se revisa otra vez antes del lanzamiento.
- **Sin azar**, nunca: nada de sobres, cofres ni ruletas con Coin.
- **Coin no caduca** (Apple) y **se pierde al borrar la cuenta** pasados los 14 días de gracia:
  hay que decirlo en los términos y en la pantalla de borrar cuenta.
- **No se reembolsa por nosotros:** los reembolsos los decide la tienda. Los términos lo dicen.
- **Términos, reglas y privacidad:** cambio **material**. Privacidad: agregar los datos de la
  compra (identificador de transacción, producto, precio). Con `expo-iap`, **sin encargado
  nuevo**: Apple y Google cobran como vendedores.
- **Edad:** la app ya es 18+, calculado con la fecha de nacimiento. Nada que cambiar; las
  tiendas piden declarar que hay compras dentro de la app.
- **PROFECO:** el precio que ve la persona es el que pone la tienda, con impuestos incluidos.
  En la app no se escribe un precio a mano: se enseña el que devuelve la tienda.

---

## 7. Lo fiscal

- Con sueldos y salarios no se pueden recibir estos ingresos. **Antes del primer peso** hay
  que dar de alta una actividad adicional como persona física (la etapa 1 ya lo dijo). Qué
  régimen conviene lo decide un contador.
- **Darle a Apple tu RFC** en App Store Connect; sin él, retiene la tasa más alta de ISR.
- Firmar los acuerdos de pago: *Paid Applications Agreement* (Apple) y el perfil de pagos de
  comerciante (Google), con cuenta bancaria. Lo hace Braulio.
- **API-Sports:** la etapa 1 pidió un plan comercial el día que la app tenga ingresos. **Sin
  verificar** si el plan Pro actual lo permite; se revisan sus términos antes de vender.

---

## 8. Lo que pide compilación nativa

- `expo-iap` es un módulo nativo con config plugin → **compilación nueva**: 2.1.0, con su propio
  `runtimeVersion`. Las OTA de la 2.0.0 siguen llegando a quien no actualice.
- La app vieja **no debe ver** el botón de comprar: el saldo de Coin y el botón en Último en
  pie se esconden si el módulo no está (igual que con `reto_uep` y la 048).
- **Junto con los widgets (tema 4):** el acuerdo es una sola compilación. Eso significa que
  **Coin no sale al público hasta que la parte nativa de los widgets esté lista**. Dos maneras:
  - **Recomendada:** construir ya todo lo que no es nativo de Coin (base, servidor, pantallas
    con la compra simulada, panel, textos legales) y, en paralelo, el descubrimiento y diseño
    de los widgets. Se compila una vez cuando las dos partes nativas estén listas.
  - Alternativa: compilar Coin solo y dejar los widgets para otra compilación. Más rápido para
    Coin, una compilación más.
- Android: la compilación sirve para la prueba cerrada, pero **las ventas en Android esperan a
  producción** en Play.

---

## 9. Lo que te toca decidir

### 9.1 La pregunta de fondo: ¿moneda o compra directa?

Lo decidido el 4 de diciembre es una moneda, Coin. Con lo que encontré, **lo pongo en duda
antes de construirlo**, porque hoy Coin tiene solo dos usos:

| | **A. Coin como moneda** (lo decidido) | **B. Compra directa** (recomendada) | C. Coin «a la medida» |
|---|---|---|---|
| Qué se compra en la tienda | Paquetes de Coin | El corazón (consumible) y cada accesorio (no consumible) | Paquetes de Coin del tamaño exacto de un corazón o un accesorio |
| Saldo que custodiar | Sí, y no puede caducar | **No** | Casi nunca sobra |
| Reembolso de lo gastado | Complejo (§5) | **Simple:** se retira el corazón no usado o el accesorio | Medio |
| Restaurar compras | Solo el saldo en el servidor | **Los accesorios se restauran** con la tienda, como pide Apple | Igual que A |
| Cambiar precios | En la base, sin tienda | En las consolas de cada tienda | En la base |
| Accesorios nuevos | Una fila en `articulos` | Una fila + un producto en cada tienda (Apple lo revisa) | Una fila |
| Crecer a otros usos | Fácil | Cada uso nuevo es un producto nuevo | Fácil |
| Lo que ve la persona | «Compra Coin, luego compra» | «Compra este corazón» | «Compra Coin, luego compra» |
| Riesgo legal y de revisión | Medio (moneda en app con Gambling: Sí) | **Bajo** | Medio |

**Por qué recomiendo B:** con dos usos, la moneda solo añade saldo que custodiar para siempre,
el problema del reembolso de lo gastado, saldos huérfanos que empujan a comprar más (un patrón
oscuro que Apple y PROFECO miran) y la palabra «moneda» en una app marcada con Gambling: Sí.
La compra directa hace lo mismo con la mitad de piezas. Si un día Coin tiene más usos (la
Etapa 6 menciona anuncios, minijuegos y el jersey), se agrega entonces; la tabla de compras de
tienda sirve igual.

**Si prefieres A**, el plan de abajo funciona igual: cambia el paso 3 (libro de Coin y la
reescritura de `comprar_articulo`).

### 9.2 Solo si eliges A: dónde vive Coin

- **Libro propio** (recomendado): `coin_libro` y `coin_saldo`, cada asiento ligado a su compra
  de tienda. `monedas_saldo.compradas` se queda en cero con un candado. Separa las monedas de
  verdad, como dice la regla.
- O reutilizar `monedas_libro` con `origen = 'comprada'` como Coin, reescribiendo
  `comprar_articulo` para que no mezcle.

### 9.3 Precios

- **El corazón.** Etapa 4 sugirió 300 (en Coin). Si eliges B, es un precio en pesos. **Sin
  verificar** los escalones exactos de MXN en las dos tiendas; se eligen en sus consolas y
  la tienda calcula el resto de los países.
- **Si eliges A:** cuánto Coin por peso y qué paquetes. Mi sugerencia: pocos paquetes y que
  uno alcance **exacto** para un corazón, sin sobrantes forzados.
- Los accesorios de pago: rareza y precio.

### 9.4 El catálogo

- Cuáles son los **accesorios nuevos** de pago, cuántos para empezar y en qué ranuras. Ninguno
  de los 42 de hoy cambia. Los dibuja el paso 2 junto con la tienda.

### 9.5 Las reglas sueltas (§2)

| # | Pregunta | Recomiendo |
|---|---|---|
| 1 | ¿Se compra un corazón con cero vidas? | **No.** Solo con al menos una, y siendo oficial. |
| 2 | ¿Cuándo se puede comprar? | En cualquier momento de la edición **menos mientras se juega tu partido**: con una vida y tu equipo perdiendo, comprar en el minuto 80 sería un seguro pagado viendo el marcador. Entre el inicio de tu partido y su resultado, el botón no está. |
| 3 | ¿El logro `corazon` cuenta corazones comprados? | **No**, si sin ellos habrías caído. |
| 4 | ¿Los retos de Último en pie pagan si un corazón comprado te salvó? | **Sí**, y se escribe en los términos. |
| 5 | ¿Pronos compra corazones? | **No.** Compite igual que cualquiera, y nadie le paga. |
| 6 | ¿El corazón comprado se nota en la tabla? | **Sí**, ya se pinta azul. Se queda. |
| 7 | Reembolso de lo gastado | Opción A de §5. |

### 9.6 Lo que solo puede hacer Braulio

- Alta de la actividad ante el SAT y RFC en App Store Connect.
- Firmar el *Paid Applications Agreement* (Apple) y el perfil de pagos (Google), con banco.
- **Inscribirse al 15 %** en las dos tiendas.
- Crear los productos en las dos consolas (el paso 5 deja la lista exacta).
- La llave de la API de App Store Server y la cuenta de servicio de Google: **van a Vercel, no
  al chat ni al repositorio**.
- Revisar los términos nuevos (o con un abogado).
- Si llega antes o después de los anuncios.

---

## 10. Propuesta de alcance y de pasos

**Entra en este tema:** comprar corazones extra de Último en pie (dos por temporada, de uno
en uno) y accesorios nuevos de pago; validación en el servidor; reembolsos; panel; textos
legales; productos en las dos tiendas.

**No entra:** anuncios, suscripciones, regalos entre personas, ventas en la web, compras con
azar, cualquier uso de Coin en pozos, cuotas, retos o la quiniela.

| Paso | Qué | Entrega | Espera |
|---|---|---|---|
| **1** | Descubrimiento (este documento) | `43-coin-paso-1.md` | **Tu validación de §9.1 y §9.5** |
| 2 | Diseño: artefacto con **tres variantes** de: el botón de comprar un corazón dentro de Último en pie, la tienda con los accesorios de pago, y la hoja de compra (confirmación, éxito, fallo). | `44-coin.html` | Tu elección |
| 3 | Base y servidor: migración 051 (compras de tienda, la función que asienta, el corazón con su tope por temporada, `comprar_articulo` sin mezclar, ajuste y reembolso), las reglas puras con pruebas en `packages/reglas`, y las rutas de Next.js que validan y reciben avisos. **El .sql y su ensayo van a `/mnt/project-files/` para que los corras en el SQL Editor.** | 051 + ensayo, rutas, pruebas | Que corras el ensayo |
| 4 | App y panel: las pantallas elegidas con la compra **simulada** (se prueba a 390 px en el navegador), textos es/en, el panel (compras, reembolsos, señal de abuso). Viaja por OTA **escondido** hasta que exista la compilación. | OTA `preview` | Tu prueba en el teléfono |
| 5 | Legal y tiendas: términos, reglas y privacidad (cambio material), la lista de productos para cada consola, las notas para App Review. | Textos + lista | Tu revisión y tus altas |
| 6 | Compilación 2.1.0 **junto con los widgets**: `expo-iap`, prueba con sandbox de Apple y cuentas de prueba de Google. | Compilación | Tu prueba con compras de prueba |
| 7 | Encender: `funciones_activas`, una fila. | — | Tu sí, ya con SAT y acuerdos firmados |

Mientras esperas validación no se escribe código ni SQL.

---

## Fuentes (consultadas el 7 de diciembre de 2026)

- [App Review Guidelines de Apple](https://developer.apple.com/app-store/review/guidelines/) (3.1.1 y 5.3)
- [App Store Small Business Program](https://developer.apple.com/app-store/small-business-program/)
- [Anexo C de Apple para México, 18 de noviembre de 2026](https://developer.apple.com/support/downloads/terms/exhibits/Exhibits-to-Schedule-2-and-3-Spanish-Mexico.pdf)
- [Comisiones de Google Play](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)
- [Versiones obligatorias de Play Billing](https://developer.android.com/google/play/billing/deprecation-faq)
- [Guía de compras dentro de la app de Expo](https://docs.expo.dev/guides/in-app-purchases/)
- [expo-iap](https://hyochan.github.io/expo-iap) · [OpenIAP](https://openiap.dev/docs/setup/expo) · versiones en npm (6.7.2, 1 dic 2026)
- [Expo IAP vs RevenueCat](https://shipreactnative.com/blog/23-react-native-in-app-purchases-guide/) (blog de terceros)
- [Reforma a la Ley de Juegos y Sorteos](https://elintransigente.com/2026/10/22/mexico-que-plantea-la-reforma-a-la-ley-de-juegos-y-sorteos-que-regula-la-ludopatia-y-las-apuestas-en-linea/) · [El Imparcial, 26 nov 2026](https://www.elimparcial.com/mexico/2026/11/26/la-reforma-para-regular-publicidad-de-casinos-virtuales-ayudara-a-la-economia-familiar-asegura-sheinbaum/)
