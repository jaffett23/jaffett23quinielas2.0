# Etapa 6 · decisiones

Los temas de después del lanzamiento, en el orden que Braulio fijó el 6 de diciembre de 2026
(`docs/ESTADO.md`). Cada pantalla o componente nuevo: artefacto con tres variantes, elección
de Braulio con su fecha, y entonces se construye.

## 1. Las bajas de la NFL

- **Paso 1 · qué manda el proveedor.** Medido el 7 de diciembre de 2026 y validado por
  Braulio el mismo día: `docs/proveedores/nfl-bajas.md`.
- **Paso 2 · el bloque en la previa.** Artefacto `41-bajas-nfl.html`, presentado el 7 de
  diciembre de 2026. **Decidido por Braulio el 7 de diciembre de 2026:**
  1. **Variante C · Frente a frente**: el marcador de bajas por lado y las dos plantillas
     enfrentadas por unidad (ataque, defensa, especiales), una píldora por jugador que se
     toca para ver su detalle. Sustituye a la fila «Bajas» del cara a cara.
  2. **Los inactivos por decisión técnica cuentan como baja**: entran al marcador y a las
     píldoras, con su propio color (gris).
  3. **La lista de lesionados no se enseña** (I.L., PUP y NFI fuera del bloque y del
     marcador).
  4. **Se pide la posición** con `/players`, una vez por semana y equipo (32 peticiones a la
     semana). Lo que no la traiga va en la fila «Sin posición».
  5. **Pronos usa las bajas como contexto** para su razón; el marcador sigue saliendo del
     modelo.
- **Paso 3 · construido el 7 de diciembre de 2026.**
  - Regla: `packages/reglas/src/bajas-nfl.ts` (lee el texto por partes, decide qué entra al
    partido por la semana, deja fuera la lista de lesionados, agrupa por unidad, traduce la
    zona). 9 pruebas sobre las respuestas reales de `docs/proveedores/muestras/`.
  - Ingesta (`detalles.ts`): bajas por equipo a 48 h, 24 h y 75 min; plantilla con posiciones
    cada 6 días por equipo; un equipo que llega vacío conserva lo guardado. Se guardan en
    `partido_detalle.datos.bajas_nfl` como `{ local, visitante }`; `null` en un lado es «el
    proveedor no las mandó». (La 047 las ponía en `bajas`, la llave del futbol, y la versión
    publicada se cerraba al abrir el partido; se corrigió el mismo día con la 049.)
  - Base: migración 047 (`nfl_posiciones` y `detalle_pendiente` con las columnas de la NFL).
  - App: `BloqueBajasNfl` en `liga/Previa.tsx`; en la NFL sustituye a la fila «Bajas» del cara
    a cara. Colores nuevos en `tema.ts`: `ambar`, `ambarTinta`, `rojoVelo`, `ambarVelo`.
  - Pronos: recibe cuántas bajas hay por lado y, en la NFL, hasta cinco nombres con posición y
    estatus, sin la decisión técnica. El marcador no cambia.
  - Probado en el navegador a 390 px con el arnés de `scripts/tienda-capturas` y cuatro escenas
    reales (Seahawks–Cowboys con y sin datos de Dallas, Steelers–Texans y Browns–Bengals):
    sin desborde y con el detalle al tocar. **Sin probar:** en el teléfono, y la ingesta contra
    la base hasta que se aplique la 047.
- **Cerrado el 7 de diciembre de 2026.** 047 y 049 aplicadas, OTA `production` `d44b7998`
  (iOS y Android, desde `69fbb54`). Braulio lo probó en el teléfono y funciona.

## 2. Los retos de Último en pie

- **Paso 1 · descubrimiento.** Presentado el 7 de diciembre de 2026:
  `docs/etapa-6/42-retos-uep-paso-1.md`. **Decidido por Braulio el 7 de diciembre de 2026:**
  1. **Se quedan tres retos de quiniela**: `ganale`, `cinco_resultados` y `todo_a_tiempo`.
     **`el_que_fallo` se apaga** (`activo = false`; los abiertos se resuelven como estaban) y
     su lugar lo toma un solo reto de Último en pie: **A · De visita** (elige a un visitante y
     sobrevive, por jornada). Monto inicial 15 Chispas, sin confirmar; se cambia en el panel.
     B, C, D, E, F y G no entran.
  2. **Los espectadores cobran «De visita».**
  3. **`chispas_doradas` cuenta todos los retos**; su texto pasa a «Cobra 10 retos».
  4. **«De visita» se ve en la pestaña de Pronos**, en la lista de retos (sustituye a uno de
     quiniela), además de dentro de Último en pie.
  - Consecuencia: como el reto nuevo sí sale en `pronos_pantalla`, la app tiene que conocerlo
    **antes** de que exista la fila. Orden: OTA que ignora tipos desconocidos y trae los
    textos (en `preview` y `production`), y después la migración 048.
- **Paso 2 · la pieza.** Artefacto `42-retos-uep.html`, presentado el 7 de diciembre de 2026.
  **Decidido por Braulio el 7 de diciembre de 2026:**
  1. **Variante B · En el partido**: en Último en pie, cada visitante elegible lleva su «+15» y
     un tinte lima (desaparecen si eliges a un local); en Pronos, la lista de retos se parte en
     «Quiniela» y «Último en pie», y «De visita» enseña la prenda de tu equipo.
  2. **15 Chispas.**
  3. **Elegir a un local lo pierde cuando empieza tu partido**, no al cerrar la jornada.
- **Paso 3 · construido el 7 de diciembre de 2026.**
  - Regla: `packages/reglas/src/retos-uep.ts` (`estadoDeVisita`, `fichaDeVisita`,
    `marchaDeVisita`), 7 pruebas.
  - Base: migración 048. `retos_tipos.juego`; `de_visita` (15, jornada, `uep`);
    `el_que_fallo` apagado una sola vez (queda en `auditoria`); `pronos_abierto` parchado
    para dar solo los de quiniela, así **ninguna app instalada recibe un tipo que no conoce**
    y la 048 se puede aplicar antes o después de la OTA; `resolver_retos` reescrito (crea
    cada reto en su juego y resuelve «De visita»); `avisos_generar` parchado («De visita»
    avisa solo al cobrar, por el interruptor de Último en pie, a `/uep/<liga>`);
    `reto_uep(liga, jornada)` para la app. Ensayo: `/mnt/project-files/ensayos/048-retos-uep-ensayo.sql`.
  - App: `Retos` (Pronos) parte la lista en «Quiniela» y «Último en pie»; `PartidoUep` pone
    la ficha «+15» y el tinte `limaVelo` en los visitantes elegibles. Sin la 048, `reto_uep`
    no existe, la app recibe null y se ve como hoy.
  - Probado en el navegador a 390 px con el arnés: Pronos sin elegir, en vivo, cobrado,
    local y sin Último en pie; Último en pie sin elegir, visitante, local y cobrado. Sin
    desborde. **Sin probar:** el ensayo de la 048 contra la base (el conector pidió una
    confirmación que no llegó) y el teléfono. OTA `preview` b280108c.
  - **Ensayo de la 048 corrido por Braulio el 7 de diciembre de 2026**: las siete
    comprobaciones en true; NFL Semana 13 «logrado» (49ers de visita, 33–23), Serie A J14
    «perdido» (Lazio de local), LaLiga y Premier J15 «abierto».
  - **Decidido por Braulio el 7 de diciembre de 2026: «De visita» no paga hacia atrás.** Solo
    existe en jornadas cuyo primer partido empieza después de aplicar la 048
    (`retos_tipos.desde`); `reto_uep` devuelve null en las que ya habían empezado.
  - **Probado por Braulio en el teléfono el 7 de diciembre de 2026: funciona.** Queda por
    comprobar en la base, después de la jornada 15 de la Premier (13 de diciembre), que el
    primer «De visita» se resuelva y pague.
  - **Comprobado en la base el 15 de diciembre de 2026; tema cerrado.** Cuatro jornadas con
    «De visita» (NFL Semana 14, Serie A J15, LaLiga J16, Premier J15): 14 elecciones de
    personas resueltas, 8 logradas (todas visitantes que ganaron) y 8 pagos de 15 Chispas,
    uno por logro; ningún local cobró y Pronos quedó fuera. De los 8 avisos de cobro, 2 se
    enviaron, 5 los frenó el tope de 3 al día y 1 no tenía aparato: es la regla de avisos.

## 3. Coin, los corazones extra y los accesorios de pago

- **Paso 1 · escrito el 7 de diciembre de 2026** (`43-coin-paso-1.md`), sin código. Espera
  validación de Braulio en dos puntos: si se vende una moneda (Coin) o compra directa del
  corazón y de cada accesorio (§9.1, recomendada la compra directa), y las reglas sueltas del
  corazón (§9.5). Librería propuesta: `expo-iap` con validación en nuestro servidor.
- **Decidido por Braulio el 7 de diciembre de 2026: Coin como moneda** (opción A del §9.1), lo
  del 4 de diciembre. Se venden paquetes de Coin y con Coin se compran los corazones y los
  accesorios nuevos. Quedan abiertos §9.2 (dónde vive Coin) y §9.5 (reglas del corazón).
- **Decidido por Braulio el 7 de diciembre de 2026 (§9.2 y §9.5):** Coin en su **libro
  propio**. No se compra un corazón mientras se juega tu partido; el logro «Corazón» no cuenta
  si sin los comprados habrías caído; los retos de Último en pie pagan aunque te haya salvado un
  corazón comprado; Pronos no compra; el comprado se ve azul; si la tienda reembolsa Coin ya
  gastada, **se pierde lo comprado con ella**. Abierta la regla 1 (comprar con cero vidas y
  siendo espectador).
- **Decidido por Braulio el 7 de diciembre de 2026 (regla 1):** el corazón lo compra
  **cualquiera, también con cero vidas y también siendo espectador**. Un oficial eliminado
  vuelve a la edición pagando (y al podio); lo limita el tope de dos por temporada. Paso 1
  **cerrado**: sigue el paso 2 (artefacto 44, tres variantes).
- **Paso 2 · artefacto `44-coin.html`, 7 de diciembre de 2026.** Tres variantes de cuatro
  piezas: la moneda (recomendada B, disco dorado con la Chispa calada; color nuevo `oro`), el
  corazón en Último en pie (recomendada A, la píldora «+♥» junto a las vidas, con la tarjeta
  grande de la B cuando estás fuera), la tienda (recomendada C, vitrina de Coin y monedero con
  el libro) y la compra cuando no alcanza (recomendada B, eliges paquete y confirmas). Espera
  la elección de Braulio.
- **Elegido por Braulio el 7 de diciembre de 2026 (artefacto 44):** moneda **B** (disco dorado
  con la Chispa calada, color `oro`); corazón **A** (píldora «+♥» junto a las vidas; fuera, la
  tarjeta «Volver»); tienda **C** (vitrina de Coin y monedero con el libro) pero **el «+» del
  saldo de Coin abre los paquetes**; compra **B** (eliges paquete y confirmas aparte). Aviso
  cuando se acredita un pago pendiente, fuera del tope de 3 al día: sí. En la web se ve el
  saldo y se gasta, sin paquetes: sí.
- **Precios propuestos por Braulio el mismo día (en dólares, por confirmar moneda base):**
  1 Coin ≈ 1 USD. Corazón: 10 Coin, con **50 % de descuento de lanzamiento** (5 Coin) porque
  las temporadas ya empezaron. Paquetes: 10 Coin a 10 USD, 20 Coin a 18 USD (−10 %), 100 Coin
  a 80 USD (−20 %). Abierto: moneda base (pesos o dólares), el paquete de 100 frente al tope
  de corazones y cuándo termina la promoción.
- **Precios cerrados por Braulio el 7 de diciembre de 2026, en pesos mexicanos** (precio base de
  las tiendas en MXN, IVA incluido): el corazón vale **10 Coin**; paquetes **10 Coin a $100**
  (un corazón), **20 Coin a $180** (dos, −10 %) y **30 Coin a $240** (tres, −20 %). El de 100
  Coin se descartó: no se alcanza a gastar con el tope. **Promoción de lanzamiento: el corazón
  a 5 Coin (−50 %) hasta que arranque la vuelta 2 de LaLiga, la Premier y la Serie A**; se ve
  tachado, sin cuenta regresiva. Sin verificar: que $100, $180 y $240 existan como escalones en
  las dos tiendas. **Paso 2 cerrado**; sigue el paso 3 (migración 051).
- **Paso 3 · base y servidor, 7 de diciembre de 2026.**
  - **Migración 051** (`supabase/migrations/051_coin.sql`): libro propio de Coin (`coin_libro`,
    inmutable, llave única por usuario, motivo y referencia; `coin_saldo` con deuda),
    `compras_tienda` (una fila por transacción de tienda), los paquetes en `coin_productos`, el
    corazón (`corazon_estado`, `comprar_corazon` con el precio que vio la persona) con **perdón**
    para quien ya estaba fuera, los accesorios de Coin (`articulos.moneda`, `comprar_con_coin`),
    `coin_acreditar` y `coin_reembolsar` (solo `service_role`), `admin_coin` y
    `admin_ajustar_coin` (±1,000, auditado). Las Chispas «compradas» quedan prohibidas por una
    restricción. Ensayo dentro de una transacción deshecha: **29 de 29 casos bien** (Braulio,
    SQL Editor, 19:29 UTC). **Aplicada por Braulio a las 19:31 UTC** y verificada con lectura:
    Coin apagado, permisos cerrados, y las vidas de Último en pie idénticas (9 filas, 40 vidas;
    la fórmula nueva da lo mismo en todas).
  - **Decidido al construir (avisado a Braulio, se cambia con una fila):** la promoción termina el
    **17 de enero de 2027, 16:00 UTC**, cuando arranca la J20 de LaLiga (la Premier empieza su
    vuelta 2 el 5 de enero). **Los corazones comprados cuentan solo en la tabla del país**: las
    tablas de Último en pie de los grupos ya los ignoraban y así se quedan.
  - **Reglas puras** en `packages/reglas/src/coin.ts` (precio con promoción, razón por la que no
    se puede comprar, perdón, vidas, plan de reembolso, acreditar con deuda), 14 pruebas.
  - **Rutas del sitio** (`apps/sitio/app/api/coin/`), con lo que decide en
    `apps/sitio/lib/coin-tiendas.ts` (11 pruebas) y lo que habla con las tiendas en
    `coin-servidor.ts`:
    - `POST /api/coin/validar`: la app manda la transacción firmada de StoreKit 2 o el token de
      Google con su sesión; se verifica con la tienda, se comprueba que la compra se hizo para
      esa cuenta (`appAccountToken` / `obfuscatedAccountIdAndroid` = id de la cuenta) y se
      acredita. Idempotente. En Google, además, se consume la compra.
    - `POST /api/coin/apple`: avisos V2 de Apple, firmados. `ONE_TIME_CHARGE` acredita (por si la
      app se cerró antes de avisar); `REFUND` y `REVOKE` reembolsan.
    - `POST /api/coin/google?token=…`: avisos de Google Play por Pub/Sub. Una compra completada
      acredita (sirve para las pendientes) y una anulada reembolsa.
    - Sandbox de Apple y las cuentas de prueba de Google se acreditan marcadas «pruebas»:
      App Review compra en Sandbox con la app de producción.
    - Probado: 30 pruebas del sitio en verde, `next build` limpio y las rutas a mano en local
      (sin sesión 401, firma falsa 400, token de Pub/Sub malo 401, aviso de prueba 200).
      **Sin probar**: una compra real de cada tienda; llega con la compilación del paso 6.
  - **Pendiente, anotado:** `REFUND_REVERSED` de Apple (Apple deshace un reembolso) solo queda en
    la bitácora; devolver lo retirado pide una función propia. `CONSUMPTION_REQUEST` (Apple
    pregunta si se usó lo comprado antes de reembolsar) no se contesta: contestarlo necesita la
    llave de la App Store Server API y es opcional.
  - **Variables que pone Braulio en Vercel antes del paso 6:** `APPLE_APP_ID` (el número de la
    app en App Store Connect, no es secreto), `GOOGLE_PLAY_CUENTA` (el JSON de una cuenta de
    servicio con acceso a pedidos en Play Console) y `GOOGLE_RTDN_TOKEN` (una cadena al azar que
    va también en la dirección del push de Pub/Sub).
- **Paso 4 · la app y el panel, 7 de diciembre de 2026** (validado el paso 3 por Braulio a las
  13:35 de CDMX). Todo escondido mientras `funciones_activas.coin` siga apagado: con Coin
  apagado, Último en pie y Yo se ven exactamente como antes (comprobado en el arnés).
  - **La moneda:** `ui/Coin.tsx` (disco dorado con la Chispa calada, variante B) y los colores
    `oro`, `oroTinta`, `oroCanto`, `oroClaro`, `oroVelo`, `azulVelo` y `azulTinta` en `tema.ts`.
    `Boton` gana los papeles `oro` y `azul`, `etiqueta` (lector de pantalla) y `alFinal`.
  - **Último en pie** (`coin/Corazon.tsx`): la píldora «+♥» late junto a tus vidas cuando se
    puede comprar (corazón A); cuando estás fuera, la tarjeta «Volver · 5» toma el lugar de tu
    situación (la de la B). La hoja enseña el corazón, «1 de 2 · liga», tus vidas con el nuevo,
    el botón dorado con el precio (y el normal tachado en la promoción) y tu saldo. Si no
    alcanza, «Te faltan N». Al comprar, tus vidas nuevas salen de la respuesta de Postgres.
  - **Yo** (`coin/Monedero.tsx`): la píldora dorada junto a las Chispas abre el monedero (saldo
    grande, lo pendiente por un reembolso y el libro con de dónde vino y en qué se fue cada
    Coin). La tienda lleva arriba la vitrina de Coin (tienda C), con «Te faltan N» y confirmar
    aparte; si no hay piezas de Coin a la venta, no aparece.
  - **Los paquetes no se enseñan todavía** (`coin/tienda.ts`, `tiendaDisponible = false`): sus
    precios los da la tienda del teléfono en la moneda de quien compra y eso llega con
    expo-iap en la compilación 2.1.0 (paso 6). El «+» del saldo aparece con ellos. En la web
    nunca hay paquetes.
  - **Panel** (`/panel/coin`): el saldo de una cuenta, lo pendiente por reembolsos, sus compras
    (tienda, producto, de prueba o no, reembolsada) y su libro, con el ajuste a mano de ±1,000
    auditado. Desde Chispas, «Ver su Coin».
  - **Probado** en el arnés a 390 px con Coin encendido solo ahí: el «+♥», la hoja, comprar,
    «Te faltan», «Volver», el monedero, la vitrina y confirmar; sin desbordes. Con Coin apagado,
    las dos pantallas iguales a hoy. 225 pruebas y 30 del sitio en verde, tipos y build limpios.
    **Sin probar en el teléfono**: hace falta encender Coin, y eso lo decide Braulio.
- **Paso 4 validado por Braulio** el 7 de diciembre de 2026 a las 13:50 de CDMX («Todo bien»).
- **Paso 5 · legal y tiendas, 7 de diciembre de 2026.** Dos documentos para validar:
  `45-coin-legal.md` (los cambios a términos, privacidad y reglas, que entran al código el día
  que se encienda Coin) y `46-coin-tiendas.md` (la guía para dar de alta los productos, los
  avisos de servidor y las variables). Hallazgo: los términos publicados prometen que una función
  de pago «nunca daría ventaja en las tablas», y un corazón comprado sí la da en la tabla de
  Último en pie del país. Se le preguntó a Braulio cómo resolverlo; la recomendación es cambiar
  los términos como cambio material y que la reaceptación coincida con el encendido.
- **Decidido por Braulio el 7 de diciembre de 2026 a las 13:54 de CDMX:** los términos se cambian
  el día que se encienda Coin, como cambio material, y ese día todos vuelven a aceptar. Hasta
  entonces los textos publicados no se tocan.
- **Documentos 45 y 46 validados por Braulio** el 28 de diciembre de 2026. En App Store Connect ya
  están el acuerdo de apps de pago (activo), los tres paquetes (`coin_10`, `coin_20`, `coin_30`,
  consumibles), la dirección de avisos y la cuenta de Sandbox. Google espera a que Android salga a
  producción: su perfil de pagos se enlaza una sola vez.
- **Paso 6 · la compra en la app, 28 de diciembre de 2026** (autorizado por Braulio a las 15:04 de
  CDMX). Es la compra **B** del artefacto 44. Sigue escondida mientras `coin` esté apagado.
  - **La tienda** (`coin/tienda.ts`; en la web, `tienda.web.ts`, sin paquetes): expo-iap se carga solo
    si el teléfono trae el módulo. La compra lleva el id de la cuenta; el comprobante va a
    `/api/coin/validar`, y **solo un 200 cierra la compra en la tienda**. Lo que quedó a medias se
    recupera al abrir la app y al volver a ella, y además se reintenta a los 15 s, 30 s, 60 s y 2 min.
  - **La pantalla** (`coin/Paquetes.tsx`): lista en la hoja del corazón, con el que alcanza en oro;
    fila de tres en el monedero. Estados: cobrando, «+10 Coin», «Pago pendiente» y «No se completó».
    El corazón pide su propia confirmación. Un paquete que la tienda todavía no vende no se enseña.
  - **Decidido al construir (se avisó a Braulio):** quien pagó y no se pudo confirmar ve «Pago
    pendiente», nunca «No se te cobró nada». La nota dice «Tu Coin llega cuando se acredite», sin el
    «Te avisamos» del artefacto: ese aviso está decidido, pero falta construirlo y necesita su
    migración. Los pagos en efectivo, que son los que lo necesitan, son de Google.
  - **Las reglas** (`leerValidacion`, `finDeCompra`) están en `packages/reglas/src/coin.ts` con su prueba.
  - **Probado** a 390 px en el arnés con una tienda simulada y el flujo real de expo-iap: comprar y
    luego confirmar el corazón, 502 que se acredita solo, sin red, cancelar, fallo, compra anulada y
    monedero. La compra real se probó el mismo día (abajo).
  - **Coin en cuentas elegidas** (elegido por Braulio el 28 de diciembre de 2026, 16:28 de CDMX):
    la migración 094 agrega `funciones_cuentas`; `funcion_activa` contesta sí a esas cuentas aunque
    el interruptor esté apagado, y la app suma `mis_funciones()`. Nace con la cuenta de Braulio.
    Sirve para probar en Sandbox y para la cuenta con la que Apple revise. Ensayo 16 de 16 en copia
    local; sin la 094, la app se comporta como antes. Lo que compre una cuenta de prueba es Coin de
    verdad en su saldo y sus corazones cuentan en la tabla: al terminar se ajusta desde el panel.
    094 aplicada por Braulio el mismo día; ensayo en producción 16 de 16.
  - **Primera compra real de prueba, 28 de diciembre de 2026, 16:56 de CDMX:** Braulio compró 10
    Coin desde TestFlight (2.1.0, canal `production`) con su Apple ID de siempre; quedó acreditada
    en la base dos segundos después, en el entorno de pruebas, y su saldo pasó a 10. La app bajada
    de la App Store no sirve para comprar de prueba. **Sin probar en el teléfono:** un pago
    pendiente, un reembolso y todo lo de Google.
  - **Precios definitivos en Apple (Braulio, 28 de diciembre de 2026): $99, $179 y $239**, en lugar
    de $100, $180 y $240. Los descuentos por volumen quedan en 9.6 % y 19.5 %. En Google, los mismos.
  - **Textos legales en el código, sin publicar** (28 de diciembre de 2026, con el «sigue» de Braulio):
    `packages/legal/src/coin.ts` guarda los cambios de `45-coin-legal.md` en los dos idiomas y
    `conCoin()` los aplica encima de los textos vigentes. Nada lo importa todavía. Incluyen los
    cambios extra de Fantasy, que faltaban en el documento 45 (validado por Braulio el mismo día). Faltan, porque
    los textos lo prometen, el aviso de Coin en «Borrar mi cuenta» y Coin en «Descargar mis datos».
  - **Panel › Coin, las cuentas que ya tienen Coin** (pedido de Braulio, 28 de diciembre de 2026): al
    entrar sale la lista por saldo, con lo que compró cada quien, lo que fue de prueba y lo que debe;
    tocar una abre su libro. También sale quien ya la gastó. Migración 095, `admin_coin_cuentas()`;
    ensayo 11 de 11 en copia local, aplicada por Braulio el mismo día. Probado a 1280 y 390 px contra esa copia.
  - **La versión que estrena Coin, 2.1.1** (28 de diciembre de 2026, con el «sigue con el punto 5» de
    Braulio; sin compilar): iOS 5 y Android 22. Apple revisa la primera compra consumible solo junto
    con una versión nueva. Frente a la 2.1.0 cambia en lo nativo solo una cosa: los enlaces `/g/` abren la app.
    - «Borrar mi cuenta» avisa cuánta Coin se pierde (`pierdeAlBorrar` en reglas) y «Descargar mis
      datos» incluye Coin (097, ensayo 9 de 9 en copia local, aplicada por Braulio el mismo día). El monedero enseñaba
      `fantasy_cambio` sin traducir: ya dice «Cambio en Fantasy». Probado a 390 px con cuentas inventadas.
    - **Compiladas el 28 de diciembre de 2026 (hora de CDMX)** desde d1784de: iOS 5 (Braulio, en su
      computadora) y Android 22 (en la nube, a pedido suyo). Revisadas por dentro: versión, canal
      `production`, dirección de la base, enlaces `/g/`, y en Android el permiso de cobro.
    - Textos: `marca/tienda-apple/notas-app-review-2.1.1.txt` y `ficha-2.1.1.txt`. Lanzamiento manual.
    - **Aprobada por Apple el 29 de diciembre de 2026** con los tres paquetes (Coin 10, 20 y 30), el mismo día que se mandó.
      `revision_tiendas` tuvo Coin encendido para la revisión (`funciones_cuentas`). Android 22, en la prueba cerrada.
    - **Encendido preparado** (29 de diciembre): textos legales v10 con Coin (cambio material),
      «Actualizamos los términos» explica Coin, y «Borrar mi cuenta» y la ayuda del sitio la mencionan.
      Donde no se vende (web, 2.0.0, Android sin paquetes en Play) y la cuenta no tiene Coin, no salen ni el
      saldo ni el «+♥» (`coin/vende.ts`, `ensenaCoin` y `alcanzaOCompra` en reglas). Los términos vigentes
      prometen anunciar con antelación una función de pago: por eso se recomienda publicar y avisar un día antes.
    - **«Avisar hoy, vender mañana»** (Braulio, en la tarjeta, 29 de diciembre, 11:20 CDMX). Publicado en main `c4f2fd6` y en OTA
      `production`: 2.1.0 `1efecf9c`, 2.0.0 `1dad25b8`, 2.1.1 iPhone `bdec584c` y 2.1.1 Android `afc7c103`. Esta última lleva además la
      barra de vidrio (§26, rama `claude/project-thread-5d9z1z`), que los probadores ya tenían y aún no está en main.
      La 2.0.0 sale otra vez de main: el código anterior enseñaría Coin ahí sin poder venderla. **Sin probar en un teléfono con 2.0.0.**
      Programado: `terminos_material_desde` el 29 a las 18:00 y `funciones_activas.coin` el 30 a las 18:00 (CDMX).
      Los dos cambios se hicieron a su hora: **Coin está a la venta en iPhone desde el 30 de diciembre de 2026, 18:00**, con la 2.1.1 ya
      pública en la App Store. Se apaga con `update funciones_activas set activa=false where clave='coin'`.
    - Límite conocido: una actualización se aplica en la segunda apertura. Quien abra una sola vez, o instale la 2.1.1 de cero, ve la
      primera vez los textos v9, sin Coin, que vienen dentro de la compilación. Se cierra con la siguiente compilación.

## 4. Widgets y Live Activities

- **7 de diciembre de 2026 · Braulio** pide trabajarlo en paralelo con Coin para que lo nativo de
  los dos entre en una sola compilación, la 2.1.0.
- **Paso 1 · alcance y viabilidad, 7 de diciembre de 2026:** `48-widgets-paso-1.md`. Hallazgos:
  `expo-widgets` 58.0.31 cubre widgets de iOS y Android, Live Activities de iOS (con reloj y
  CarPlay por la tarjeta chica) y notificaciones propias en Android; las Live Activities van
  directo a APNs con la `.p8` de la v1; la ingesta cada 5 minutos es el cuello de botella y se
  propone una pasada ligera cada minuto. Espera que Braulio decida D1–D10 antes del paso 2.
- **Paso 1 validado por Braulio el 8 de diciembre de 2026 a las 10:42 de CDMX:**
  - D1: el artefacto enseña las tres formas (un partido, tu jornada, uno y +2) y elige viéndolas.
  - D2: Último en pie tiene su propia Live Activity y gana el turno sobre la quiniela cuando
    te puede costar una vida.
  - D3: arranca sola al pitazo en iOS 17.2+; en 16.4–17.1, al abrir la app.
  - D4: séptimo interruptor «En vivo en tu pantalla», encendido de inicio. Cambia la regla
    «seis interruptores» de `CLAUDE.md` (se cambia al construirlo).
  - D5: las actualizaciones no cuentan para el tope de 3 avisos ni se callan de noche (no
    suenan); el arranque sí respeta el interruptor.
  - D6: **cada 30 segundos**, no cada minuto. «La tarjeta debe seguir corriendo el tiempo y
    reponer cada 30 segundos con lo consultado en vivo.» Cómo se hace: el cron de Vercel corre
    cada minuto y hace dos consultas ligeras separadas por 30 s; el minuto lo cuenta el
    teléfono (`Text` con `timer`) y cada consulta lo corrige. A Apple solo se manda push cuando
    lo consultado cambia lo que se ve (marcador, periodo, final, o el minuto se desfasó), para
    no agotar el presupuesto de actualizaciones. Costo estimado: unas 120 peticiones por hora y
    deporte con algo en juego; un sábado cargado quedaría cerca de 2,800 de 7,500 (sin
    verificar hasta medirlo).
  - D7: el artefacto presenta las opciones del widget.
  - D8: Android lleva la notificación fija del partido.
  - D9: en el reloj, solo la tarjeta chica; sin app de reloj.
  - D10: una compilación interna de prueba, la misma para Coin y widgets, antes de la de tienda.
- **Paso 2 · artefacto, 8 de diciembre de 2026:** `49-widgets.html`, tres variantes de la Live
  Activity de la quiniela (A un partido, B tu jornada, C uno y +2), de la de Último en pie
  (A semáforo, B corazones, C anillo), de los widgets (A cierra pronto, B tu jornada, C mixto)
  y de la notificación fija de Android (A marcador, B tus puntos, C línea de tiempo). Espera
  la elección de Braulio.
- **Elegido por Braulio el 8 de diciembre de 2026 a las 11:01 de CDMX** (compuesto en la sección
  «Lo elegido» de `49-widgets.html`):
  - Quiniela: la tarjeta de bloqueo de **A** (un partido, tu marcador, las tres casillas y
    «si terminara ahora») con la **Isla de C** (compacta: prenda, marcador y total de la jornada
    con punto lima; desplegada: marcador y «jornada N»; mínima: el total). El reloj, de A.
  - Último en pie: la tarjeta de **C sin el anillo del tiempo** (borde del color del estado,
    prenda, marcador, estado y minuto, vidas arriba), la **Isla compacta de B** (tus vidas y
    el marcador con el punto del estado) y la **desplegada de A**.
  - Widgets: **C, Mixto** (chico «cierra pronto» o Último en pie a elegir; mediano con cuenta
    atrás y tu jornada; bloqueo circular con tus puntos y rectangular con el cierre; Android
    mediano con los dos).
  - Android: **C, Línea de tiempo, con el marcador más grande** (40 cerrada, 52 desplegada).
- **Ajuste de Braulio, 8 de diciembre de 2026 a las 11:08 de CDMX:** en la Live Activity de la
  quiniela, la Isla compacta enseña **el minuto del partido** (punto lima y «38'») en lugar del
  total de la jornada, y la mínima también el minuto. La Isla desplegada es la de **A**. Todo lo
  demás, aprobado.
- **Paso 3 · base y servidor, 8 de diciembre de 2026** (validado el paso 2 por Braulio a las 11:08
  de CDMX, «todo lo demás, bien»). Nada se enciende solo: tres interruptores nuevos, apagados.
  - **Medido con peticiones reales:** el futbol acepta varias ligas en una sola consulta en vivo
    (`/fixtures?live=39-140-135-262-2`) y la NFL acepta `/games?live=all` (se filtra la liga 1).
    El minuto llega entero (`elapsed`), sin segundos: el teléfono cuenta y cada consulta corrige.
  - **Regla pura** `packages/reglas/src/actividad.ts` (13 pruebas): el turno de cada aparato,
    el reloj (futbol corre desde el minuto consultado más medio minuto; el añadido se suma; la NFL
    quieta), las props de cada tarjeta, la huella de lo que se ve y cuándo se manda (si cambió lo
    visible o el reloj se desfasó más de un minuto), la prioridad de APNs (10 arranque, gol y
    final; 5 lo demás) y el aviso de arranque (solo cifras).
  - **Migración 052** (`supabase/migrations/052_actividades.sql`), **aplicada por Braulio el 8 de
    diciembre de 2026 (~17:23 UTC)** y verificada (tablas con RLS y vacías, los tres interruptores
    apagados, `en_pantalla` existe, `yo_abierto` devuelve `pantalla`): interruptores
    `vivo_30s`, `actividades` y `actividad_android` (apagados); `preferencias_avisos.en_pantalla`
    (el séptimo, encendido de inicio; `cambiar_ajustes` con la llave `pantalla` y `yo_abierto`
    la lee); tablas `actividades_aparatos` y `actividades` sin acceso directo; funciones de la app
    (`actividad_aparato`, `actividad_token`, `actividad_cerrada`, `actividad_olvidar`) y del
    servidor (`actividades_candidatas`, `actividades_anotar`, `marcador_vivo`,
    `partidos_en_curso_ids`). `actividades` ya admite tipo `fantasy` por jornada (D12 del Fantasy).
    Ensayo: `ensayos/052-actividades-ensayo.sql` en la carpeta del proyecto, 20 de 20 en una copia
    local de la base con las 51 migraciones (y la 052 aplicada dos veces: idempotente).
  - **Servidor:** `vivo-ligero.ts` (la consulta: una petición por deporte con algo en juego, más
    una por lo que desaparece de la lista, que casi siempre es un final; un final se califica
    ya), `actividades.ts` (APNs por HTTP/2 con JWT ES256; Android por push de datos de Expo) y
    `vivo-30.ts`. Ruta `/api/cron/vivo`, cada minuto en `vercel.json`, con dos pasadas separadas
    por 30 s. Con `vivo_30s` apagado (o sin la 052) contesta al instante sin gastar cupo.
  - **Probado:** 180 pruebas de reglas, 65 de ingesta (11 nuevas), 30 del sitio, tipos limpios y
    `next build` con la ruta nueva. **Sin probar:** un envío real a Apple (faltan la llave en
    Vercel y la compilación con la extensión) y el push de datos de Android.
  - **Variables que pone Braulio en Vercel** (secretos, no van al chat): `APNS_LLAVE` (el texto de
    la `.p8` de la v1, la misma que no se revoca), `APNS_LLAVE_ID` (su Key ID) y `APNS_EQUIPO`
    (`7Q4P7USD7V`).

- **`vivo_30s` encendido, 8 de diciembre de 2026 (~18:00 UTC)**, por decisión de Braulio
  («Encender hoy y medir»). Al encenderlo apareció un error: con una sola liga en juego,
  API-Sports rechaza `live=<id>` (pide dos o más, o `all`). `parametroLive` lo resuelve (4bee3d1);
  desde las 18:02 UTC los marcadores se actualizan cada 30 s. El gasto del cupo se mide a las
  22:15 UTC y se decide si se queda encendido.
  - **Medido el 8 de diciembre de 2026, 22:10 UTC** (`consumo_api`): futbol 848 (85 a las 17:25;
    763 en 4 h 45 min, con 9 partidos de Champions entre las 17:45 y las 22:00); americano 203
    (sin NFL en la ventana). Días previos, sin consulta de 30 s: 7 dic 523 / 365, 6 dic 984 / 1,249,
    5 dic (sábado) 1,410 / 14. La consulta de cada minuto hace dos peticiones por deporte en
    juego, sin importar cuántos partidos ni ligas: **unas 120 por hora** de juego, y ninguna sin
    juego. Proyección de un sábado lleno (unas 14 h con futbol en juego, Europa y Liga MX):
    ~1,700 más el gasto normal de ~1,400 ≈ **3,100 de 7,500 (41 %)**. Domingo de NFL (~10.5 h):
    ~1,260 más ~1,250 ≈ **2,500 de 7,500 (33 %)**. Sin verificar con un sábado real.
  - **Medido el sábado 12 de diciembre de 2026** (revisión que pidió Braulio): futbol **1,863 de
    7,500 (25 %)** con 11 partidos entre las 13:00 y las 22:00 UTC (Liga MX en receso); americano
    46. El jueves 11, con la NFL del jueves, americano 671 (9 %). Cuadra con ~120 peticiones por
    hora de juego más el gasto normal. Se queda encendida.
- **Llaves de APNs en Vercel, 8 de diciembre de 2026 (~18:47 UTC):** Braulio puso `APNS_LLAVE`,
  `APNS_LLAVE_ID` y `APNS_EQUIPO` en Production (en el listado no aparecen en Preview; no hace
  falta, la tarea solo corre en producción). Hay despliegue de producción posterior. La ruta
  deja una línea por arranque en frío, `[vivo] APNs: lista | falta | invalida`, que firma un JWT
  de prueba sin red y nunca enseña la llave (`estadoApns`).
- **Paso 4 · la app, escrito el 8 de diciembre de 2026** (paso 3 validado por Braulio, «adelante
  con el paso 3 de Widgets»). Viaja en la compilación 2.1.0 junto con Coin; en la 2.0.0, por OTA,
  no hace nada: todo lo nativo se carga tarde y solo si existe el módulo `ExpoWidgets`.
  - **Dependencias:** `expo-widgets ~58.0.31`, `@expo/ui ~58.1.0`, `expo-task-manager ~58.0.15`, y
    un parche (`patches/@expo+ui+58.1.0.patch`, con `patch-package` en `postinstall`) que añade
    `showsHours` al reloj de SwiftUI: sin él, pasado el minuto 59 se leería «1:05:12».
  - **`app.json`:** el plugin de `expo-widgets` con el grupo `group.com.jaffett23.app`, push de
    Live Activities, actualizaciones frecuentes y cuatro widgets: `CierraPronto` (chico y
    rectangular del bloqueo), `UltimoEnPie` (chico), `TuJornada` (mediano y circular del
    bloqueo) y `JornadaAndroid` (4×2). El `prebuild` genera la extensión, los entitlements y las
    llaves del Info.plist (comprobado; las carpetas generadas no se suben).
  - **Migración 053** (`053_actividades_app.sql`, **sin aplicar**): `actividad_token_actual`
    (la app no puede leer de qué partido es una tarjeta que arrancó el servidor; el token se
    pega a la actividad abierta de ese tipo), `actividad_mia` (lo que el teléfono necesita para
    arrancar una tarjeta él mismo en iOS anterior a 17.2) y `duelos_jornada` (tus puntos y los de
    Pronos en la jornada en curso, para los widgets). Ensayo 18 de 18 en una copia local:
    `ensayos/053-actividades-app-ensayo.sql`.
  - **Reglas puras:** `packages/reglas/src/widgets.ts` (lo que enseña cada widget y la vista de la
    notificación fija de Android, 7 pruebas). La huella de `actividad.ts` cuenta el minuto en
    Android, porque allá no hay reloj que corra solo.
  - **La app** (`apps/movil/src/fuera/`): `ios/PartidoQuiniela`, `ios/PartidoUep`,
    `ios/CierraPronto`, `ios/UltimoEnPie`, `ios/TuJornada`, `android/Jornada`,
    `android/NotiPartido`; `registro.ios.ts` / `registro.android.ts` (token de arranque, tokens de
    cada tarjeta, arranque local, foto de los widgets); `tarea.android.ts` (el push de datos
    redibuja la notificación fija); `Fuera.tsx` se monta dentro de la sesión. Salir de la cuenta
    olvida el aparato. El 7.º interruptor «En vivo en tu pantalla» sale en Yo solo donde hay
    módulo nativo.
  - **Las funciones `'widget'` se convierten en texto** y no pueden importar: colores, textos y
    nombres de liga van copiados entre marcas `espejo:…`, y `fuera-espejo.test.ts` (dentro de
    `npm test`) falla si se separan de `tema.ts`, de `textos/` o de las reglas.
  - **Diferencias con el artefacto 49, a la vista de Braulio:** la prenda es la playera de SF
    Symbols en los dos colores del equipo (un widget no puede leer los PNG de la app sin
    copiarlos al grupo; se cambia por las prendas reales cuando estén en el grupo); el reloj de
    la Isla corre en m:ss; la tarjeta no lleva «J16» en la cabecera; las cifras van en SF Rounded
    (Nunito no llega a la extensión); el widget Android enseña la hora del cierre en vez de la
    cuenta atrás y la línea de tiempo no marca los goles; `CierraPronto` y `TuJornada` piden
    iOS 17 (la liga se elige al editar el widget); los widgets se actualizan cuando la app está
    abierta (y cada 5 minutos mientras siga abierta).
  - **Probado:** 188 de reglas, 68 de ingesta, 4 de legal y 3 de espejos; tipos limpios (salvo el
    error viejo de `BarraLateral`); exportación de iOS y de la web (en la web no entra ningún
    widget). **Sin probar:** todo lo que necesita la extensión compilada: se prueba en la
    compilación interna 2.1.0.

### Tarjetas repetidas y que no se quitan (14 de diciembre de 2026)

Braulio, 14 dic, 9:59 de CDMX: «en varias ocasiones las tarjetas salen repetidas y se tardan mucho
después de un partido en quitarse». Lo que enseñó la base:

- Su iPhone tenía **dos instalaciones** registradas: la de la compilación interna (vista por última
  vez el 11 dic, 22:40 UTC) y la de la 2.1.0 de TestFlight. El token de arranque de la vieja seguía
  vivo en Apple: el servidor arrancaba **dos tarjetas por partido** en el mismo teléfono.
- La de la instalación vieja no recibió nunca su token de actualización: 17 de 19 filas sin token
  desde el 12 dic. Sin token no hay actualización ni final: se quedaba en el primer minuto hasta
  que iOS la quitaba, horas después. Y dos tarjetas nuevas a la vez dejaban también a la buena sin
  entregar el suyo (6 de 17 sin token).
- **Arreglo:** la 061 (de cada persona y plataforma solo cuenta la instalación vista al último, y
  lo abierto de las demás se cierra) y, en la app, cuando aparece una tarjeta nueva las que ya se
  habían visto se terminan al momento (`engancharTarjetas`).

### Rediseño del partido fuera de la app · artefacto 60 (14 de diciembre de 2026, sin elegir)

Braulio, 14 dic, 9:59 y 10:01 de CDMX: en el reloj y el auto «no se entiende ni quién está
jugando»; en el teléfono, el equipo en una sola imagen, el reloj con segundos y el fondo con los
colores de los dos equipos en un degradado sutil, inspirado en Apple Sports, y una opción con
banderines o el nombre con color (51). Artefacto `60-partido-fuera.html`
(https://claude.ai/artifact/Ad5YStqeSZ2mNTTDZ9QihE): teléfono A Marcador (recomendada) /
B Dos aficiones / C Tablero; reloj y auto A Dos renglones (recomendada) / B Nombres en color /
C Imágenes y marcador; imagen playera / ficha / banderín. El reloj corre en el teléfono y se
detiene en 45:00 y 90:00 (el añadido lo pone el servidor). Falta: nombre corto en las props.

**Elegido por Braulio el 14 de diciembre de 2026 a las 11:23 de CDMX:** teléfono **B · Dos
aficiones**, reloj y auto **C · Imágenes y marcador**, imagen **banderín**, nombre corto en una
migración pequeña y entrega por OTA. Agregó: **se conserva el contorno de Último en pie** (verde
gana, ámbar empata, rojo pierde), solo en Último en pie, para saber si conservas o pierdes la vida.

Cómo quedó hecho (14 dic):
- **064** (`actividades_candidatas` manda `nombre` = `equipos.nombre_corto`, 146 de 146 con
  valor, el más largo de 13 letras). Hasta que se corra, las tarjetas enseñan la abreviatura.
- **Reloj:** `relojDe` da `tope` (45, 90, 105 o 120) y `anadido` («+3»). En iOS el teléfono
  cuenta con segundos hasta el tope (`timerInterval`, sin horas) y el añadido va aparte; el
  servidor ya no manda cada minuto a iOS (`conMinuto` solo en Android), solo cuando cambia el
  tope o el añadido, un gol o un desfase de más de un minuto.
- **Banderín en SwiftUI:** rectángulo del primario + `triangle.fill` estirado y volteado, franja
  del secundario arriba y la abreviatura en el color que contraste. Degradado: `background` con
  `linearGradient`.
- **El patrón del equipo, corregido el 14 dic** (Braulio, con captura de Juventus–Monza: «los
  banderines salen sin las rayas»). La primera versión lo había dejado fuera sin decirlo. Ahora
  cuerpo y punta se pintan con un `linearGradient` de cortes duros (cada color repetido seis
  veces): rayas y mitades a lo ancho, aros a lo alto, banda en diagonal. Las dos piezas son 22 %
  más anchas y se recortan a la del banderín (`clipped`), lo que también quita las muescas de la
  punta; cada pieza traduce la misma línea global a sus coordenadas (la punta, girada 180°, con
  los puntos volteados) para que las franjas casen. Con patrón, la abreviatura lleva una franja
  del primario detrás. Evaluado con el `ExpoWidgets.bundle` de la 2.1.0 (los cinco patrones);
  sin ver aún en el teléfono.
- **Envío de cada minuto también en iOS, decidido por Braulio el 14 dic, 14:20 CDMX** («me gusta
  el envío de cada minuto, sobre todo para actualizar el reloj y que esté lo más actualizado a lo
  real posible»). `SOLO_ANDROID_CON_MINUTO` se queda en `false`. Cada envío ya no recentra el
  reloj, porque eso lo hacía brincar hasta 30 s: `afinarDesde` (reglas) conserva el arranque y
  solo lo recorre lo justo para caber en la ventana de la lectura nueva. Así queda a 30 s o menos
  del minuto del proveedor y sin brincos. El retraso del propio proveedor no se puede medir desde
  aquí (sin verificar). Confirmado antes en su iPhone (captura Juventus–Monza, 14:13 CDMX): la
  tarjeta nueva, una por persona.
- **Tarjeta huérfana, 18 dic 2026** (captura de Braulio: Frosinone–Lazio en 0–0 y 45:00 con el
  partido 0–2 al medio tiempo). La quiniela arrancó a las 17:33 UTC; a las 17:36 Fantasy de la
  Serie A tomó el turno (es la regla elegida el 8 dic) y el servidor la soltó, pero el teléfono aún
  no mandaba el token de esa tarjeta: el «termina» no tuvo a dónde ir. Cuando el token llegó, ya
  no había quiniela abierta y se tiró. Desde entonces nada la actualizaba: el reloj llegó a su tope
  (45:00) y el marcador se quedó en 0–0. El +1 era correcto para el 0–0 que enseñaba (tus goles
  del local); con el 0–2 real son +2. Fantasy estaba bien: Calvani lleva 0 (+1 por jugar, −1 por
  el segundo gol recibido) y el «−1» es su último movimiento. Arreglo en dos lados:
  · Servidor (`ESPERA_TOKEN_MS`, 10 min): en iOS no se suelta el turno de una tarjeta que aún no
    manda su token; pasado el plazo se suelta como antes.
  · App (OTA): si el token llega y el servidor no tiene abierta ninguna de ese tipo, se pregunta
    otra vez a los 15 y a los 45 s (la fila se anota después del envío) y, si sigue sin haber, la
    tarjeta se quita en el teléfono.
- **El final no se retiraba, 18 dic 2026** (captura de Braulio a las 18:58 CDMX: Lecce 1–5 Inter
  en «Final», con el partido acabado a las 15:39). El final se mandaba como `update` con
  `dismissal-date` a 15 minutos, pero iOS solo respeta esa hora en un `end`: la tarjeta seguía
  activa hasta el límite de 8 horas de iOS. Era también lo de «se tardan mucho en quitarse» del 14
  dic. Ahora el final va como `end`, con su marcador y la misma hora de retiro (15 min). Android
  ya trataba `end` + «final» como final que se queda, sin cambio en la app. Solo servidor.
- **Tarjetas apiladas, 19 dic 2026** (captura de Braulio: cuatro de Fantasy a la vez, dos J16
  idénticas). En la base: desde ayer ninguna tarjeta de Fantasy de su iPhone tenía token. La app
  solo entregaba el token si había **una sola** tarjeta desconocida de ese tipo; con dos (por
  ejemplo, una huérfana de ayer más la nueva), ninguna lo entregaba. Sin token, el servidor no
  podía mandar ni el final ni el «termina», y cada vez que Fantasy volvía (entre partidos, o al
  pasar de LaLiga a la Serie A o la Premier) se apilaba otra. Arreglo en la app (OTA): de cada
  tipo se queda **una** tarjeta y las demás se quitan; la que queda entrega su token a la que el
  servidor tiene abierta de ese tipo (sirve cualquiera: cada envío reemplaza todo lo que enseña),
  y si el servidor no tiene ninguna de ese tipo, se quita también. Se vuelve a entregar en cada
  vuelta a la app. Lo único que puede quedar de otra tarjeta es el enlace al tocarla (otra liga
  de Fantasy), hasta el siguiente arranque.
- **Tarjeta chica de Fantasy** (pedida en la misma captura): centrada, «Fantasy · J16», el total
  grande con «pts» y cuántos juegan.
- **Probado:** 255 + 79 + 14 pruebas; las tres tarjetas se evaluaron con el `ExpoWidgets.bundle`
  de la 2.1.0 (todas las partes salen, con reloj, degradado y contorno). **Sin probar:** cómo
  se ve en el teléfono (el banderín con el triángulo del sistema y el degradado son lecturas mías).
- **Tarjeta «Final 0–0» vacía, 21 dic 2026** (captura de Braulio: una de quiniela sin equipos
  ni liga, «Final 0–0», encima de Chelsea–Aston Villa). A las 20:00 UTC empezaron a la vez
  Athletic–Betis (LaLiga J17) y Chelsea–Villa (Premier J16), y Braulio juega Fantasy en las dos.
  `fantasy_actividad` elegía la jornada en curso calculada más reciente, pero las dos se calculan
  en la misma pasada: el empate lo rompía Postgres. A los 3 minutos trajo la de LaLiga, la ingesta
  dio por desaparecida la de la Premier que estaba en pantalla y la retiró con props vacías **de
  quiniela** y 15 minutos de retiro; como el diseño viaja con las props, la tarjeta de Fantasy se
  volvió una de quiniela vacía. Arreglo: (1) la ingesta retira **al momento** lo que desaparece de
  los datos (prueba nueva); (2) 083: a igualdad, gana la jornada que ya está en pantalla, luego la
  calculada más reciente y luego el id. Sin cambio en la app.
- **Tarjetas de la NFL en blanco y trabadas, 25 dic 2026** (dos capturas de Braulio, 15:30 y 21:31
  CDMX). Eran tres fallas, vistas en la base y en el proveedor:
  1. **Entre cuartos la NFL llega con `short: null` y `long: "End of Period"`** (leído del proveedor
     con Seahawks–Rams, 21:32). Lo tomábamos por «programado»: el partido perdía su marcador en la
     app y la ingesta cerraba las tarjetas de todos a medio juego (Seahawks–Rams a las 19:53;
     Broncos–Bills a las 17:54). Lo cerrado no vuelve ese día. Arreglo: `estatusAmericano` lee también `long`, y un
     estado desconocido con marcador sigue en juego; el minuto queda «Q3 0:00».
  2. **La tarjeta que arranca el servidor no entregaba su token** si la app no se abría: iOS la
     despierta en segundo plano, pero sin pasar a «active» y sin aviso a JavaScript. Las dos últimas
     de Braulio nunca lo mandaron: ni marcador, ni final, ni retiro. Arreglo en la app (OTA): mientras
     corre, cada 5 s busca tarjetas nuevas y las engancha.
  3. **En blanco:** las dos ya habían pasado su `stale-date` (10 min sin noticias). El diseño con esos
     datos sale completo y no usa `isStale`. Arreglo: ningún envío lleva vencimiento.
  **Sin verificar en un teléfono:** que el vencimiento sea lo que las blanquea (contra: el 18 de
  diciembre una vencida se siguió viendo) y que iOS dé tiempo a entregar el token en segundo plano.
  Si alguien cierra la app deslizándola, puede que iOS no la despierte.
  Publicado en production 2.1.0 (`0661bca9`) con el visto bueno de Braulio, 25 dic 2026, 21:49 CDMX.
  **Visto en su iPhone el 26 dic 2026, 11:08 CDMX:** la de Fantasy J17 entregó su token, enseña lo mismo
  que la base (23 pts) y sigue completa más de 11 minutos después de su cierre (10:56:34). Falta ver una
  de la NFL que pase de un cuarto a otro.
- **La tarjeta de la quiniela sigue saliendo vacía, 26 dic 2026, 20:50 CDMX** (captura de Braulio,
  Vikings–Commanders). **El punto 3 de arriba estaba mal:** esta no llevaba vencimiento y salió igual.
  Lo que sí se comprobó:
  - El servidor la tenía al día (token, 24 envíos, 10–3, «Q3 11:28») y pasó de un cuarto a otro
    sin cerrarse: los puntos 1 y 2 sí quedaron resueltos.
  - El diseño que corre su iPhone (sacado de la actualización publicada en production) se calcula
    completo con esos datos, en claro y en oscuro, con JavaScriptCore, el motor de iOS.
  - En la captura no hay ni una pieza ni el tinte de fondo, y mide lo mínimo (64 pt): iOS no dibujó
    nada. La falla está en el dibujo nativo dentro del teléfono, cuyo registro no se puede leer.
  - La de Fantasy salió bien ese día (11:08). La de la quiniela usa piezas que esa no tiene: el
    banderín con punta (símbolo estirado, girado y recortado), el degradado de fondo, textos que se
    encogen, transparencias y cápsulas.
  **Cuál de ellas es, sin verificar.** La tarjeta de la quiniela va por ahora solo con piezas de la
  de Fantasy: ficha de dos colores en vez de banderín y sin degradado (se aparta de lo elegido el 14
  de diciembre; vuelve en cuanto se sepa). «Enviar diagnóstico», solo para quien administra, abre
  cuatro tarjetas de prueba: el diseño completo y una por pieza. La de Último en pie no se tocó.
  Publicado en production 2.1.0 (`ef0e12d4`) con el visto bueno de Braulio, 27 dic 2026, 8:21 CDMX.
  **Resultado, 27 dic 2026, 8:32 CDMX** (captura de Braulio): **las cuatro de prueba se dibujan
  completas**, también la del diseño del 14 de diciembre. Ninguna pieza por sí sola es la culpable. En
  la misma captura sale vacía y negra la de Último en pie de Coventry–Chelsea, que abrió el servidor a
  las 8:01, trece horas después de la última vez que se abrió la app. Así que tampoco es solo de la quiniela ni solo de la NFL.
  - Las de prueba las abrió la app en primer plano, sin enlace y sin envíos después; las vacías las
    abrió el servidor. Esa es la diferencia que queda.
  - Todas las vacías llevaban el diseño completo. La provisional todavía no se ha visto abierta por
    el servidor, así que se queda hasta verla: si sale, el peso del dibujo con la app cerrada cuenta.
  - Sospecha, **sin verificar**: iOS cierra la extensión que dibuja (memoria o tiempo) antes de que
    termine. Si es eso, el iPhone lo guardó en Ajustes › Privacidad y seguridad › Análisis y mejoras ›
    Datos de análisis. Es lo que se le pidió a Braulio.
  - Ese día su iPhone corría el canal `preview` (compilación interna 2.1.0), no TestFlight.
  - **8:59, la misma tarjeta ya se ve completa** (captura de Braulio: 0–1, MT), sin publicar nada en
    medio. La había abierto el servidor, con su enlace y con el diseño completo: nada de eso la
    impide. Falla a ratos y se puede recuperar con un envío posterior. La causa sigue sin encontrarse.
  **Causa encontrada, 28 dic 2026** (registros del iPhone que mandó Braulio y los del servidor):
  1. El 26 dic el iPhone se reinició cerca de las 20:16. iOS abrió Jaffett23 a los 10 segundos, y a
     esa hora la app hizo las peticiones de la versión **que venía dentro de la compilación** del 8 de
     diciembre: no llamó a `mi_ritmo`, `registrar_visita` ni `simulador_nfl`, que la actualización
     publicada sí llama en cada arranque. Lectura mía: recién encendido, sin desbloquear, el teléfono
     no deja leer la actualización guardada y expo-updates usa la de respaldo.
  2. Esa versión vuelve a guardar sus diseños de tarjeta, que llevan la falla de `_c` del 8 de
     diciembre. Evaluados hoy en JavaScriptCore: «_c is not defined» en Quiniela y Último en pie.
  3. La de Fantasy no existía en esa compilación: nadie la pisó y por eso siempre salió bien.
  4. El 27 dic a las 8:32:05 arrancó la actualización buena, guardó los diseños buenos, y el siguiente
     envío dibujó la tarjeta que estaba negra.
  - No fue memoria: iOS no cerró la extensión en ninguno de los dos registros (17 MB).
  - **La compilación 4 de tiendas (TestFlight) no tiene la falla:** sus diseños se dibujan con los datos de
    hoy. Tras un reinicio puede enseñar el diseño del 9 de diciembre hasta abrir la app de nuevo.
  - **Arreglo:** cambiar la interna (compilación 3) por la de TestFlight. Una OTA no lo corrige, porque
    el código que falla va dentro de la compilación. El banderín y el degradado vuelven, y se quitan la
    ficha provisional y las tarjetas de prueba.
    Publicado el 28 dic 2026 en `preview` (`5ced1169`) y, con el visto bueno de Braulio, en `production` 2.1.0 (`fec38bcc`).

## 5. Fantasy

Paso 1 en `47-fantasy-paso-1.md` (7 de diciembre de 2026). Tabla de precios de prueba con el
Apertura 2026 en `/mnt/project-files/etapa-6/fantasy/fantasy-liga-mx-precios.xlsx`.

### Lo que decidió Braulio el 8 de diciembre de 2026 a las 11:17 de CDMX (D4 corregida a las 11:21)

| # | Tema | Decisión |
|---|---|---|
| D1 | Liga | **Liga MX, Clausura 2027**, sola |
| D2 | Arranque | Apuntar a la **jornada 1** |
| D3 | Formato | **A**: una plantilla por persona y edición, con cambios por jornada |
| D4 | Plantilla y presupuesto | **11 + 3**, máximo 3 por equipo. **Ningún jugador cuesta más de 23.** El presupuesto de cada quien para armar su equipo **empieza en 150 y sube de 5 en 5 hasta 200**; el aumento se gana con **los retos con Pronos**, «para premiar la constancia» |
| D5 | Cambios | **2 por jornada, más 2 de paga** («no asegura ganar puntos ni perderlos; sigue siendo riesgo y estrategia») |
| D6 | Precios | Fijos toda la edición; los pone un cálculo y se corrigen en el panel |
| D7 | Puntos | La tabla de 47 §5.2 como punto de partida; se cierra en este paso |
| D8 | Desempate | Desarrollar más las tres ideas (abajo) |
| D9 | Coin | **Coin compra los 2 cambios extra de la semana**, como máximo. Cambia lo escrito en 47, que proponía que Coin nunca tocara Fantasy |
| D10 | Pozo | No en la primera versión |
| D11 | Pronos | Sí, **en un paso propio antes del estreno** |
| D12 | Live Activity | Sí, junto con las de la quiniela y Último en pie, en la misma compilación 2.1.0 |

### Cómo lo leo, hasta que Braulio diga otra cosa

- **El presupuesto (D4)** es de la edición: vuelve a 150 en cada torneo. Cada aumento es un
  asiento con llave, como las Chispas, para que no se cobre dos veces. Lo suben **solo los retos
  con Pronos** (+5 cada uno); diez llegan a 200. Propuesta de retos, para premiar la constancia
  y no la suerte de una semana: «Le ganaste a Pronos en la jornada», «Tres jornadas seguidas
  por encima de Pronos» y «Jugaste todas las jornadas del mes contra Pronos». Se cierran al
  definir los retos de Fantasy. Un aumento sirve para cambios nuevos; como los precios son
  fijos, nadie queda por encima de su tope.
- **Los cambios (D5 y D9)**: 2 gratis por jornada que no se acumulan; hasta 2 más, cada uno
  pagado con Coin. Precio por decidir (el corazón vale 10 Coin). Coin solo compra el cambio:
  no compra presupuesto, ni jugadores, ni puntos. **Los puntos que llegan con un cambio
  comprado cuentan en todas las tablas** (país, amigos y grupos): un solo puntaje por persona
  (decidido por Braulio el 8 de diciembre de 2026 a las 11:22 de CDMX). El contrapeso es el
  desempate de la edición, que cuenta los cambios de paga. Esto suma un
  tercer uso de Coin: `CLAUDE.md` y los términos de Coin (`45-coin-legal.md`) se actualizan
  el día que se encienda.
- **Pronos (D11)** arma su plantilla con 150 y se queda en 150 toda la edición: los retos que
  suben el tope son contra él.

### El precio por posición: lo que encontró la tabla de prueba

23 es el tope de cualquier jugador. Si además el mejor de **cada** posición vale 23, el mejor defensa (53 puntos) cuesta lo mismo que
Rondón (110): la plantilla óptima compra defensas de 8 puntos y gasta todo en el ataque. Con
**topes distintos por posición** el problema se va:

| Topes (POR · DEF · MED · DEL) | 150 | 175 | 200 | Defensas en la óptima con 200 |
|---|---|---|---|---|
| 23 · 23 · 23 · 23 (lo pedido) | 57 % | 72 % | 84 % | 8, 11 y 11 puntos |
| **17 · 16 · 21 · 23 (recomendado)** | **61 %** | **~78 %** | **94 %** | 44, 42 y 30 puntos |
| 15 · 13 · 19 · 23 | 69 % | ~90 % | 100 % | 53, 52 y 51 puntos |

El porcentaje es de los puntos de la mejor plantilla posible (782 en el Apertura). Con la
recomendada, subir de 150 a 200 vale unos 15 puntos por jornada: el presupuesto que se gana
jugando se nota, sin que con 200 todos acaben con la misma plantilla.

### D8 · El desempate, desarrollado

**En la tabla de la edición** (país, amigos y grupos):

| Orden | Criterio | Por qué | En contra |
|---|---|---|---|
| 1 | Más puntos | El juego | — |
| 2 | **Menos cambios hechos, contando los de paga** | Premia la plantilla bien pensada desde el principio y **compensa a Coin**: quien compró cambios pierde el empate | Castiga a quien llegó tarde y armó de cero (los cambios previos a su primera jornada no cuentan) |
| 3 | Mejor jornada | Premia el gran golpe; es fácil de explicar | Puede repetirse en tablas grandes |
| 4 | Quien completó su plantilla antes | Nunca empata: es un instante | Premia la prisa, no el juicio |

Otras dos que pesé y no recomiendo: **más jornadas ganadas en su tabla** (en una tabla de país
casi nadie gana una jornada, así que casi siempre empata) y **más puntos del capitán** (mide
una sola decisión y se cruza con el criterio 1).

**En la tabla de una jornada:**

| Orden | Criterio |
|---|---|
| 1 | Más puntos en la jornada |
| 2 | Más puntos del capitán en la jornada (la decisión de la semana) |
| 3 | Menos cambios esa jornada, contando los de paga |
| 4 | Quien dejó lista su plantilla antes del primer partido de la jornada |

**Recomiendo** los dos órdenes de arriba. Se escriben en `packages/reglas/src/tabla-fantasy.ts`,
con sus pruebas, como el desempate de la quiniela en `tabla.ts`.

### Lo que sigue en el paso 2

El artefacto `50-fantasy.html`, con tres variantes de armar la plantilla, la jornada en vivo y
la tabla. La migración de Fantasy será la **053** o posterior: la 052 es la de las actividades
(hilo de los widgets), que ya deja lugar a una Live Activity de Fantasy (`actividades.tipo =
'fantasy'`, por jornada).

### Paso 2 · lo elegido, 8 de diciembre de 2026 a las 12:43 de CDMX

En `50-fantasy.html` (sección «Lo elegido»):

- **Armar: A, la cancha.** Once prendas sobre la cancha de vidrio, la banca abajo, y arriba la
  tarjeta del presupuesto (lo que queda de tu tope, el riel con la marca de 150 y los diez
  escalones de 5) con los cambios: 2 fichas gratis y 2 de Coin punteadas en oro.
- **En vivo: A, la cancha viva, con dos ajustes de Braulio:** los puntos ganados van en una
  píldora **lima**, y el jugador cuyo partido ya terminó **se bloquea y se oscurece** (prenda
  oscurecida, nombre en tinta y un candado). Quien está jugando lleva el punto lima; quien no ha
  jugado, la hora de su partido.
- **Tabla: C, tu lugar, con un ajuste:** arriba, **los tres primeros con Blobatar, usuario y
  puntos**; luego tu puesto en grande con la curva, y los tres de arriba y de abajo.

Pendiente del visto bueno de Braulio para cerrar las reglas del paso 2: los topes por posición
(recomendado POR 17 · DEF 16 · MED 21 · DEL 23), el orden de desempate de arriba y los tres
retos con Pronos que suben el presupuesto.

### Las reglas que faltaban, 8 de diciembre de 2026 a las 12:53 de CDMX

- **Precios:** **el mejor de cada posición vale 23**, como en la tabla de prueba del 7 de
  diciembre (`fantasy-liga-mx-precios.xlsx`): precio = 5 + 18 × puntos ÷ puntos del mejor de su
  posición, redondeado a medio punto. Se descarta la recomendación de topes distintos por
  posición. El artefacto 50 ya usa esos precios.
- **Sin desempate.** Con los mismos puntos se comparte el lugar, también el podio: 1, 1, 3. Se
  descarta todo el desarrollo de D8 de arriba (incluido «menos cambios»). En la base, el lugar
  es `rank()`, no `row_number()`.
- **Los retos con Pronos que suben el presupuesto:** Braulio pidió proponerlos (abajo). Esperan
  su visto bueno.

### Propuesta: los retos con Pronos (+5 de presupuesto cada uno, hasta 200)

Pagan presupuesto, no Chispas. «Por encima de Pronos» es tener más puntos que él en la jornada:
empatar no cuenta. «Jugar» una jornada es tener la plantilla completa y válida al empezar su
primer partido. Diez aumentos llevan de 150 a 200; lo que se gane de más no suma.

| Reto | Se logra cuando | Cuántas veces por edición |
|---|---|---|
| **Primer duelo** | Le ganas a Pronos por primera vez en la edición | 1 |
| **Racha de tres** | Tres jornadas seguidas por encima de Pronos. La cuenta vuelve a cero al cobrarla | Hasta 5 |
| **Mes constante** | Juegas todas las jornadas del mes (calendario de CDMX) y le ganas en más de la mitad | Una por mes (4 en el Clausura) |
| **Mejor capitán** | Cada 4 jornadas, seguidas o no, en que tu capitán hizo más puntos que el de Pronos | Hasta 4 |
| **A la mitad** | Vas por encima de Pronos en la tabla de la edición al terminar la jornada 9 | 1 |

Simulado con 17 jornadas (5,000 torneos por perfil, ganarle al capitán de Pronos la mitad de
las veces): quien le gana a Pronos el **30 %** de las jornadas termina con unos **168**; el
**50 %**, con **179** (4 de cada 100 llegan a 200); el **65 %**, con **190** (26 de cada 100), y
el **80 %**, con **198** (73 de cada 100). Llegar a 200 exige constancia; nadie se queda en 150
si juega.

Pronos arma con 150, tiene los mismos 2 cambios gratis por jornada, nunca compra con Coin y no
sube su presupuesto.

- **Paso 5 · compilación interna 2.1.0 y prueba en el teléfono (8 de diciembre de 2026).**
  - **Compilaciones:** `expo-iap ~6.7.2` con su plugin entra en la misma 2.1.0 (el flujo de compra
    de Coin viaja por OTA). La versión sale del entorno (`app.config.js`: `VERSION_APP=2.1.0` en
    `preview`). Android preview desde la nube; iOS la lanzó Braulio en su computadora porque el
    perfil del target nuevo (`ExpoWidgetsTarget`) pide entrar con el Apple ID.
  - **Hallazgos en el iPhone, todos corregidos por OTA:**
    1. Widgets vacíos: un `null` en las props truena `updateTimeline` (UserDefaults no guarda
       `NSNull`). `sinNulos` antes de escribir.
    2. Live Activity negra y «Cierra pronto» en blanco: el React Compiler metía `_c(n)` en las
       piezas anidadas con Mayúscula (`Prenda`, `Reloj`, `Cuenta`…) y en la extensión `_c` no
       existe. Ahora son funciones en minúscula; `fuera-espejo.test.ts` lo vigila.
    3. Fondo de la Live Activity con `activityBackgroundTint` (no `containerBackground`); el
       degradado de «Cierra pronto» no pintaba: magenta liso.
    4. Cuenta atrás de más de un día: «2 d 3 h», escrita por el diseño con la hora de cada
       entrada (la app deja una por hora, tres días). El estilo relativo del sistema salía en
       inglés porque la extensión no declara idiomas: **pendiente para la compilación de
       tiendas** (localizaciones en el Info.plist de la extensión y su `CFBundleVersion`, que
       hoy dice 1 y la app 3).
    5. Una tarjeta vieja aún viva entregaba su token a la actividad nueva del servidor, y el
       partido nuevo se pintaba en la tarjeta vieja (dos Roma–Sporting). Ahora solo entrega la
       tarjeta que aparece por primera vez (`fuera:vistas`).
  - **D6 cambia (8 de diciembre de 2026):** el minuto ya no lo cuenta el teléfono. El servidor lo
    manda con cada minuto nuevo, en iOS como en Android, y se enseña quieto como lo da el
    proveedor: «38'», «90+4'». El reloj del sistema solo sabía «mm:ss», no distinguía el añadido
    («98:24» era 90+8) y en la Isla se cortaba («100:…»). Braulio había pedido el minuto en la
    Isla (ajuste de las 11:08).


### Los retos que suben el presupuesto, de Braulio, 8 de diciembre de 2026 a las 16:21 de CDMX

Sustituyen a la propuesta de los cinco retos con Pronos de arriba. Se miden cada jornada, con
los once titulares de tu plantilla (la banca no cuenta):

| # | Reto | Recompensa por jornada |
|---|---|---|
| 1 | **Once titulares:** tus once titulares fueron titulares en sus partidos | 1 |
| 2 | **Más de 25:** hiciste más de 25 puntos en la jornada | 2 → **1** desde el 14 dic 2026 (073) |
| 3 | **Muro o goleada:** no recibiste goles (tu portero con la portería en cero) o tus jugadores marcaron más de tres goles entre todos; lo que llegue primero, una sola vez | 1 |
| 4 | **Juego limpio:** ninguno de tus once vio tarjeta en la jornada | 1 |

Como mucho 5 por jornada; de 150 a 200 hacen falta 50, así que el tope se alcanza, como pronto,
en la jornada 10.

**Medido con los 153 partidos del Apertura 2026** (precios con el mejor de cada posición en 23,
capitán doble, sin cambios a lo largo del torneo; jornadas de 17 en que se cumple):

| Plantilla | Once titulares | Más de 25 | Muro o goleada | Juego limpio | Por jornada | Al final |
|---|---|---|---|---|---|---|
| La mejor posible con 150 | 0 | 12 | 5 | 10 | ~2.3 | ~189 |
| La mejor posible con 200 | 0 | 17 | 11 | 6 | ~3.0 | 200 |
| Al azar, jugadores habituales, 170 o menos (3,000) | 0.0 | 7.3 | 3.4 | 5.5 | ~1.4 | ~174 |

- **Once titulares** casi nunca sale por casualidad, pero sí se puede buscar: hay once jugadores
  (uno por puesto de un 4-4-2) que fueron titulares las 17 jornadas. Premia elegir fijos en vez
  de figuras que rotan, y usar los cambios cuando salen las alineaciones.
- **Más de 25** lo cumple casi siempre quien ya tiene presupuesto alto (17 de 17 con 200) y el
  43 % de las jornadas una plantilla común: el que va adelante sube más rápido.
- **Muro o goleada** y **Juego limpio** salen una de cada tres o cuatro jornadas.

**Cada punto sube el presupuesto 1, al momento, hasta 200** (decidido por Braulio el 8 de
diciembre de 2026 a las 16:31 de CDMX). Sustituye el «de 5 en 5» de D4. Con estas reglas se
cierra el paso 2; sigue el paso 3 (base, reglas puras con sus pruebas y la migración 055).

### Ajuste de los retos, 8 de diciembre de 2026 a las 16:36 de CDMX

Braulio: «El chiste es que los que jueguen consistentemente puedan obtener sus 200 de
presupuesto a media jornada».

- **Reto 1 pasa a «Seis titulares»:** al menos 6 de tus once titulares fueron titulares en sus
  partidos (antes, los once). Sigue valiendo 1.
- **Reto 3, la goleada es de 3 goles o más** entre tus once (antes, más de tres).
- **Ganarle a Pronos** queda fuera del presupuesto: será un reto que paga **Chispas**, aparte
  (se escribe con los retos de Chispas, en `retos_tipos`). Pesa más cuando ya tienes los 200.
- **La banca:** los retos se miden con los once que cuentan; quien entró de la banca por un
  titular sin minutos cuenta en su lugar (lectura mía, sin confirmar).

**Medido otra vez con el Apertura 2026** (3,000 plantillas al azar de jugadores habituales con
150, sin cambios en todo el torneo; con cambios, la gente llega antes):

| Cada punto sube | Por jornada | Llega a 200 (mediana) | El 25 % más constante | No llega |
|---|---|---|---|---|
| 1 | ~2.0 | nunca | nunca | 99 % |
| 2 | ~3.9 | J13 | J11 | 12 % |
| **3** | **~5.9** | **J9** | **J8** | **1 %** |

Con 1 por punto la meta no se cumple: el máximo es 5 por jornada y hacen falta 50. **Decidido por
Braulio el 8 de diciembre de 2026 a las 16:38 de CDMX: cada punto sube 3** (el peso de cada reto
queda igual: 3 · 6 · 3 · 3, máximo 15 por jornada; `presupuestoPorPunto` en
`packages/reglas/src/fantasy.ts`).
Los retos cumplidos por jornada: seis titulares 11.4 de 17, más de 25 6.4, muro o goleada 3.6,
juego limpio 5.6.

**Precio del cambio extra: 5 Coin cada uno** (decidido por Braulio el 8 de diciembre de 2026 a
las 16:38 de CDMX). Dos cambios extra en una semana cuestan 10 Coin, lo mismo que un corazón.
Vive en `config.fantasy` (`cambio_coin`), así que cambiarlo es un `update`.

### Los retos a la vista: artefacto 59 (12 de diciembre de 2026, sin elegir)

Braulio preguntó dónde se enseñan los retos que suben el presupuesto. Hoy, solo en la Live
Activity al cerrar la jornada y en Reglas oficiales; la tarjeta del presupuesto dibuja los 10
tramos lima sin decir qué los llena. Artefacto `59-fantasy-retos.html`
(https://claude.ai/artifact/DrnsKScQUvgKa8BLhYBGF2), con tres momentos (antes, en vivo, al cierre):

- **A · Tarjeta bajo el presupuesto** (recomendada): «Retos de la jornada +N de +15», los 4 retos
  con su medidor y su valor.
- **B · El presupuesto se abre**: fila de iconos y «+N esta jornada» que se despliega dentro de la
  tarjeta del presupuesto.
- **C · Pestaña Retos**: Plantilla · Retos · Tabla, con el presupuesto grande y el historial por
  jornada (C necesita una lectura nueva en una migración propia).

Para construir: regla pura `avanceRetos` (gemela de `retosJornada`), leer `fantasy_cifras.titular`;
viaja por OTA.

**Elegida B · El presupuesto se abre** (Braulio, 12 de diciembre de 2026, ~19:16 CDMX).

Cómo quedó hecho:

- `avanceRetos` en `packages/reglas/src/fantasy.ts`: por reto, el estado (logrado, va, perdido) y su
  avance. «Logrado» solo cuando ya no se cae (seis titulares al sexto, más de 25 al pasar de 25,
  3 goles o la portería en cero con el partido del portero terminado); «perdido» cuando ya no se
  alcanza (la primera tarjeta, o los titulares por saber ya no llegan a 6). Con todo terminado da
  lo mismo que `retosJornada`: prueba con 1000 jornadas al azar.
- `fantasy/RetosPresupuesto.tsx` dentro de la tarjeta del presupuesto: cuatro íconos y «+N esta
  jornada» (antes de empezar, «hasta +15»; en el tope, «Ya tienes 200»); al tocar se despliegan los
  cuatro con medidor y valor. Los tramos de lo logrado y aún no sumado se pintan en lima claro.
- **La tarjeta del presupuesto ya no se esconde con la jornada en juego** (antes desaparecía en
  vivo): los retos viven en ella.
- Cerrada la jornada manda la base: el estado sale de `fantasy_mia.vivo.retos` y el pie dice
  «Sumado al presupuesto: +N».
- La lectura suma la columna `titular` de `fantasy_cifras`. Sin migración; viaja por OTA.
- Probado a 390 px con datos simulados: antes, en vivo, cerrada y con el presupuesto en 200.

## 6. Tus equipos en En vivo

- **8 de diciembre de 2026 · Braulio** pide, en En vivo, un carrusel con los equipos más
  populares y un buscador al final para elegir favoritos, entendible con nombre e imagen y sin
  logotipo oficial.
- **Hallazgo antes del artefacto:** todos los equipos activos estaban en patrón `liso` y con
  los colores del proveedor, no los de la camiseta (Chivas roja con mangas azules, Juventus
  negra con mangas rosas). Nombres y colores salen de `packages/ingesta/src/identidades.json`
  y la ingesta los reescribe en cada pasada; el patrón no lo toca.
- **Paso 2 · artefacto `51-favoritos.html`** (https://claude.ai/artifact/Pd4wC51RP68DzCQY78D89Q),
  presentado el 8 de diciembre de 2026: A Vestidor, B Ficha, C Banderín.
- **Decidido por Braulio el 8 de diciembre de 2026 a las 16:25 de CDMX:**
  - D1: **A (Vestidor)**, con los nombres que usa la gente (Chivas, Pumas, Rayados…) y los
    colores curados.
  - D2: el apodo, los apodos de búsqueda y los colores viven donde la ingesta no los pise.
    Al construirlo se ajustó el cómo (ver abajo).
  - D3: tope de 3 por liga (`config.favoritos_por_liga`), sin tope total.
  - D4: «populares» = **conteo por país** de `equipos_favoritos`.
  - D5: los partidos de tus equipos llevan la marca lima y suben en «Por empezar»; el
    Escenario abre con tu equipo si juega. Sin pantalla nueva.
  - D6: la primera vez, el mismo carrusel con estrellas vacías; sin bienvenida.
- **Cómo se construye D2 (8 de diciembre de 2026).** En vez de columnas `prenda_c1/c2`, el
  nombre corto y los colores se curan en `identidades.json`, que es lo que la ingesta ya
  escribe: así la camiseta correcta sale en toda la app (partidos, Último en pie, widgets), no
  solo en el carrusel. El patrón y los apodos de búsqueda (`equipos.alias`) van en la base,
  que la ingesta no toca (migración 054). Las abreviaturas no cambian.
- **Construido el 8 de diciembre de 2026** (variante A): `apps/movil/src/vivo/MisEquipos.tsx`
  (carrusel con tus favoritos, un corte, los 12 más populares y «Buscar»; hoja arriba y de alto
  fijo como el selector de país), `packages/reglas/src/favoritos.ts` (buscador con apodos, tope y
  qué partidos suben; 6 pruebas) y la 054 (`equipos.alias`, `equipos_para_elegir`,
  `marcar_equipo_favorito`; la tabla queda de solo lectura para la app). Un partido es «de tus
  equipos» por nombre, así que marcar el Barcelona de LaLiga también marca sus partidos de la
  Champions. «Sigue» es siempre el partido más próximo; los de tus equipos suben en la lista.
  Sin semilla a mano (D4): mientras haya pocos favoritos, el empate se rompe por el conteo
  mundial, luego por el orden de las ligas y el nombre.
- **Probado el 8 de diciembre de 2026:** la 054 en una copia local de la base (001–054), 11 de 11:
  orden por país, tope al cuarto de una liga, quitar y volver a marcar, inserción directa
  rechazada por RLS, anónimo sin acceso, la Champions sin repetir clubes. La app en el
  navegador a 390 px con la base simulada: primera vez, con favoritos, el tope (tiembla y
  «Ya tienes 3 de Liga MX»), la búsqueda por apodo («pandilla» → Rayados) y el filtro por liga.
  **Sin probar:** el teléfono, y la 054 en producción (el ensayo lo corre Braulio en el SQL Editor).

### Paso 3 · la base (8 de diciembre de 2026)

`packages/reglas/src/fantasy.ts` (29 pruebas) y `supabase/migrations/055_fantasy.sql`, gemelas:
si cambia una, cambia la otra. **La 055 está aplicada** (Braulio, 8 de diciembre de 2026, ~22:48
UTC) y su ensayo (`/mnt/project-files/ensayos/055-fantasy-ensayo.sql`, un solo bloque que se
deshace con un raise) dio **55 de 55 en producción** a las 23:06 UTC.

Qué trae: `fantasy_jugadores` (con su id de API-Sports en `ids_proveedor`, entidad `jugador`),
`fantasy_precios` (fijos por edición; el panel corrige y el cálculo no pisa la corrección),
`fantasy_cifras` (las escribe la ingesta; los puntos los pone un disparador con la tabla §5.2),
`fantasy_plantillas` (una fila por jornada en que se guardó), `fantasy_presupuesto` (libro
inmutable con llave por jornada) y `fantasy_jornadas` (en vivo hasta que se cierra). La app:
`fantasy_guardar`, `fantasy_mia`, `fantasy_mercado`, `fantasy_tabla` (país, amigos o grupo de
Fantasy; `rank()`), `fantasy_plantilla_de`. El servidor: `fantasy_guardar_cifras`,
`fantasy_calcular_vivo`, `fantasy_calcular_jornada`, `fantasy_cargar_precios`,
`actividades_fantasy` (la Live Activity; las funciones de quiniela y Último en pie no se tocan).
El panel: `admin_fantasy_precio`, `admin_fantasy_posicion`. Interruptor `fantasy`, apagado.
Reglas en `config.fantasy` (150, 200, 3 por punto, 2 + 2 cambios, 5 Coin).

Lecturas mías, sin confirmar:
- **Cierre por jugador:** un jugador cuyo partido ya empezó no entra, no sale, no cambia entre
  titulares y banca, y no se le quita ni se le da el gafete. Quien llega tarde arma con los que
  faltan por jugar.
- **Un pospuesto o un aplazado fuera de la ventana** cuenta como «sin minutos» (entra la banca) y
  la jornada se cierra sin esperarlo; lo que sume después no cambia una jornada cerrada.
- **Cambios pagados:** se cobra solo lo que no se pagó antes en esa jornada; deshacer un cambio
  pagado no devuelve la Coin, y rehacerlo no la cobra otra vez. Si la tienda reembolsa esa
  Coin, el cambio no se deshace y lo que falte queda como deuda.
- **La plantilla ajena** solo enseña a los jugadores que ya cerraron, como el marcador de una
  quiniela.
- Solo jornadas regulares: la liguilla no cuenta.

**Paso 3 VALIDADO** por Braulio el 8 de diciembre de 2026 a las 17:10 de CDMX («Esta perfecto»),
con las cinco lecturas de arriba aceptadas: cierre por jugador, pospuesto = sin minutos, cambios
pagados (se pagan una vez por jornada, no se devuelven al deshacerlos y no se cobran otra vez al
rehacerlos; con un reembolso de la tienda el cambio se queda y la Coin faltante es deuda),
plantilla ajena solo con los que ya cerraron, y solo jornadas regulares.
- **Publicado el 8 de diciembre de 2026.** La 054 la aplicó Braulio (~22:43 UTC) y quedó
  verificada. OTA `preview` `beaddbfa` (2.1.0), que Braulio probó en el iPhone. OTA `production`
  (2.0.0), commit `114d723`: primero solo Android, `3c267ac8`, que Braulio probó en su
  teléfono; luego iOS, `be44affb`. La web la tiene desde que Vercel desplegó main.

### Paso 4 · ingesta y pantallas (8 de diciembre de 2026, sin validar)

**Ingesta** (`packages/ingesta/src/fantasy.ts`, main c399b7b): cada partido de la Liga MX guarda las cifras de
cada jugador (`fantasy_guardar_cifras`) y recalcula la jornada (`fantasy_calcular_vivo`). Los goles recibidos en la
cancha salen de los eventos (el proveedor no los da): 323 de 323 porteros de partido completo del Apertura cuadran
con el marcador final. `--fantasy-historia 6` cargó el Apertura: 559 jugadores, 6,866 cifras; 35 jugadores
cambiaron a la posición que más jugaron. `--fantasy-precios 6 <clausura> --aplicar` pone los precios cuando exista
la temporada del Clausura (prueba en seco: 4 jugadores en 23, uno por posición; 109 en 5).

**Pantallas** (`apps/movil/src/fantasy/`, `app/(app)/fantasy/[clave].tsx`), como se eligieron en el artefacto 50:

- Una sola pantalla con Plantilla y Tabla. La cancha es la misma para armar y en vivo: antes de que cierre, cada
  jugador enseña su precio; cerrado, candado y sus puntos en lima (el capitán, ya doble); terminado, además oscuro;
  el que aún no juega, su hora (o su día). Cada jugador cierra con su partido: los demás se siguen moviendo.
- Tocar un jugador lo elige y abre un panel abajo: C, V y Cambiar. Con uno elegido, los de la otra fila con los que
  puede intercambiarse (titular ↔ banca, si la formación aguanta) se marcan en lima; tocar uno los cambia.
- El mercado es una hoja con buscador, de la posición que se cambia, lo elegible primero. **«Hasta» guarda 5 por
  cada lugar vacío que quede**: al armar desde cero no te puedes quedar sin cómo completar (la prueba lo encontró:
  sin esa reserva, a la novena elección ya no alcanzaba para nadie).
- La primera plantilla arranca en 4-4-2 con portero, defensa y medio en la banca; con los once llenos, capitán y
  vice van a los dos más caros (se ven y se cambian con un toque).
- Guardar es magenta; si el cambio se paga, dorado con el total en Coin («Guardar · 5») y la app manda el precio que
  enseñó (`p_precio_cambio`): si la base cobra otra cosa, no cobra.
- Tabla C: País y Amigos, de la edición o de la jornada; podio con Blobatar (los empates comparten lugar), tu lugar
  en grande con tus puntos, y los que tienes cerca. Grupos espera a que existan grupos de Fantasy. El histograma y
  la flecha de lugares del artefacto necesitan datos que `fantasy_tabla` aún no da: quedan para una migración nueva.
- Inicio: la pestaña Fantasy se enciende con `funciones_activas.fantasy` y lleva a la Liga MX.

**Probado en el navegador a 390 px** (jugadores y precios reales del Apertura, respuestas de la base simuladas):
armar los 14 desde cero y guardar; intercambio titular ↔ banca; tres cambios con el tercero pagado («Guardar · 5»,
la llamada lleva `p_precio_cambio: 5`); cancha en vivo con terminados, en juego y por jugar; tocar un cerrado;
tabla País y Amigos; Inicio. **No probado:** contra la base real (Fantasy apagado y sin precios del Clausura) ni en
el teléfono.

**Live Activity de Fantasy:** es una pieza visual nueva (la tarjeta y la Isla), así que va primero como artefacto de
tres variantes antes de tocar `elegirTurno` y la ruta `/api/cron/vivo`.

**Paso 4 validado por Braulio (8 de diciembre de 2026, 17:58 de CDMX)** con un pedido para el mercado: filtrar por
equipo y acomodar de mayor a menor. Hecho: una fila de equipos (con su prenda y abreviatura, «Todos» al inicio) y el
orden por precio o por puntos de la edición, siempre de mayor a menor; lo que no se puede elegir se queda en su
lugar, apagado. Como el precio sale de los puntos del Apertura, hoy los dos órdenes casi coinciden; se separan con
los puntos del Clausura. Probado a 390 px.

### Live Activity de Fantasy · artefacto 52 (8 de diciembre de 2026)

`docs/etapa-6/52-fantasy-actividad.html` (https://claude.ai/artifact/YFbuDrXozxDRkavGxEFMx9), pedido por Braulio a las
18:05 de CDMX al validar el ajuste del mercado. Tres variantes de tarjeta, Isla compacta, desplegada y mínima, y
reloj: **A** total y capitán (recomendada), **B** tu once en miniatura, **C** tu lugar en vivo. Además, una decisión
aparte: el turno frente a la quiniela (recomendado: Fantasy lo toma mientras juega la Liga MX y tienes plantilla; la
quiniela lo recupera con un partido de otra liga; Último en pie lo sigue ganando cuando cuesta una vida).

**Elegido el 8 de diciembre de 2026 a las 18:15 de CDMX:** la tarjeta de la pantalla de bloqueo y la Isla desplegada
de **A** (total y capitán, lo último que sumó); la **Isla compacta, la mínima y el reloj llevan el anillo de B**
(se llena con los de tu once que ya terminaron, en lima, y los que juegan, en verde).

**El turno, elegido el mismo 8 de diciembre de 2026 por la tarde («Fantasy en Liga MX», la recomendada):** Fantasy se
queda la Isla mientras juega su liga y tienes plantilla; un partido en juego de **otra** liga que llenaste se la
devuelve a la quiniela, y Último en pie la sigue ganando cuando hay una vida en juego. Vive en `elegirTurno`
(`packages/reglas/src/actividad.ts`).

#### Cómo quedó hecho (9 de diciembre de 2026)

- **Base, migración 056** (`supabase/migrations/056_fantasy_actividad.sql`, aplicada por Braulio el 9 de diciembre de 2026 ~01:35 UTC; ensayo en producción 26/26 y verificada: funciones, columnas, permisos, Fantasy apagado): `fantasy_cifras` guarda lo
  último que cambió los puntos de cada jugador (`ultimo_delta`, `ultimo_motivo`, `ultimo_en`), calculado por el mismo
  disparador contra la fila anterior; si cambian varias cosas en una pasada, gana la que más pesa (roja, autogol,
  penales, gol, asistencia, amarilla, recibido, portería en cero, atajadas, minutos). `fantasy_actividad(usuario)`
  arma la jornada para la tarjeta (total ya con el capitán doble, de tu once cuántos juegan, faltan y terminaron, el
  capitán con su prenda, el último evento y, al cerrar, los retos y lo que subió el presupuesto). Va dentro de
  `actividades_candidatas()` en el campo `fantasy`. `actividades_anotar()` abre, reabre y cierra la fila de Fantasy
  por jornada; `actividad_token_actual()` acepta `fantasy`; `actividades_fantasy()` de la 055 se retira (nadie la
  leía). Ensayo: `/mnt/project-files/ensayos/056-fantasy-actividad-ensayo.sql`, 26/26 en la copia local.
- **Servidor** (`packages/ingesta/src/actividades.ts`): una jornada de Liga MX dura varios días. Cuando nadie de tu
  once está en la cancha pero aún faltan, la tarjeta se despide («entre partidos», motivo `turno`) y vuelve sola con
  el siguiente partido. Cuando ya no falta nadie, **espera a que la jornada se cierre** (la ingesta la cierra cada 5
  minutos) para que el final traiga los retos y el presupuesto; después se queda 15 minutos, como la de un partido.
  Si la quitas tú, no vuelve esa jornada. Abre la pantalla de Fantasy de la liga.
- **iOS** (`apps/movil/src/fuera/ios/FantasyJornada.tsx`): la tarjeta y la desplegada de A, la compacta, la mínima y
  el reloj con el anillo de B. El anillo son **once puntos, uno por jugador** (lima terminados, verde jugando,
  apagados los que faltan): `@expo/ui` no trae `trim` para dibujar un arco, y once puntos dicen «tu once» sin
  inventar una pieza. Probado evaluando el diseño compilado en cuatro momentos (arranca, en juego, roja del capitán
  en inglés, final con retos): sin nulos en las props y sin `_c`. **No probado en el teléfono**: hace falta la 056,
  Fantasy encendido y un partido de Liga MX en juego.

Lecturas mías, sin confirmar:

- **Android no la lleva todavía**: el artefacto 52 solo diseñó iOS. El servidor no se la manda a Android y la
  notificación fija la ignora. Si se quiere, va en su propio artefacto.
- **iOS 16.4–17.1 no la arranca desde la app** (allí la app arranca la del partido): Fantasy llega solo por el
  servidor (17.2 o más).
- El evento que enseña la tarjeta es el último de **tu once** (no de la banca), con el doble si es el capitán que
  dobla; los puntos de la tarjeta son los de `fantasy_jornadas`, así que la tarjeta arranca con el primer cálculo de
  la ingesta (cada 5 minutos), no con el pitazo.

**Live Activity validada por Braulio el 8 de diciembre de 2026 (~19:51 de CDMX).**

### Fantasy de prueba con LaLiga (decidido por Braulio el 8 de diciembre de 2026, ~19:51 de CDMX)

Para probar con partidos reales antes del Clausura, y aprovechando que en la app solo hay dos personas activas:

- **La edición es LaLiga 2026-27 desde la J16** (11–14 de diciembre). Precios de la **misma** temporada, J1–J15
  (151 partidos): la base nueva no tiene la anterior. 618 jugadores: 4 en 23 (Grimaldo, Valles, F. López, Raphinha),
  153 en 5; 44 corregidos a la posición que más jugaron.
- **Costo:** la historia, 8 peticiones (20 partidos por petición); los precios, 0; en vivo, 0 de más: el detalle de
  todo partido de LaLiga en juego ya se pedía, y las cifras salen de esa respuesta.
- **Qué cambió en el código:** la ingesta guarda cifras de toda liga cuya temporada vigente tenga precios (ya no solo
  la Liga MX): prender o apagar una liga de Fantasy es cargarle o no sus precios. El cálculo de precios ahora toma
  solo los jugadores de la liga de la temporada destino (antes tomaba todos: con dos ligas, habría puesto a la Liga MX
  precios de LaLiga). Inicio enseña una fila por liga con Fantasy.
- Probado a 390 px con los datos reales de LaLiga (Inicio, armar y el mercado). Coin sigue apagado: solo los 2
  cambios gratis. Con el Clausura se decide si LaLiga sigue o se apaga; cada temporada guarda lo suyo aparte.

### Premier y Serie A de prueba; la Champions espera (14 de diciembre de 2026)

Braulio pidió preparar Premier, Champions y Serie A (14 dic, 10:14 CDMX).

- **Premier 2026-27** (temporada 8): historia J1–J15 jugada, 149 partidos, 8 peticiones; 544 precios
  (4 en 23: Verbruggen, Haaland, Lewis-Potter, Groß). Abre en la J15 (le quedan partidos del lunes) y
  sigue con la J16.
- **Serie A 2026-27** (temporada 9): 148 partidos, 8 peticiones; 667 precios (Rabiot, Bremer, Mandas,
  Malen en 23). Abre en la J15 y sigue con la J16.
- **La Champions NO quedó prendida.** Dos razones:
  1. **Los equipos de la base son por liga**: el Real Madrid de la Champions (66) no es el de LaLiga
     (139). Un jugador tiene un solo `equipo_id`, y `fantasy_guardar_cifras` lo cambia al de cada
     partido que juega: con la Champions prendida, el equipo de 367 jugadores saltaría entre su liga y
     la Champions, y con él los cierres, el tope de 3 por equipo y el «por jugar». Se ve al cargar la
     historia (se deshizo volviendo a cargar LaLiga, Premier y Serie A). Arreglo: el equipo de cada
     jugador **por edición** (en `fantasy_precios`), una migración propia.
  2. **Solo cuentan jornadas regulares**: a la Champions le quedan dos (J7 19–20 ene y J8 27–28 ene);
     las eliminatorias no cuentan.
  Sus precios (965) se cargaron y se borraron; la historia (108 partidos, 6 peticiones) se queda.
- **Lo que cambió en la carga** (`fantasy-carga.ts`): la posición se corrige solo a los jugadores de la
  liga de la temporada (con la Champions, la historia de una copa cambiaba la posición de 37 de liga);
  los precios van solo a quien juega hoy en un equipo de la edición (se quitaron 7 de LaLiga y 9 de la
  Premier que se fueron a otra liga; el de LaLiga que está en una plantilla se quedó).
- Costo total: 55 peticiones de futbol (incluye volver a cargar LaLiga, Premier y Serie A); en vivo, 0
  de más.

### Champions con eliminatorias (elegido por Braulio el 14 de diciembre de 2026, 10:40 CDMX)

Braulio eligió que el Fantasy de la Champions cuente también las eliminatorias. Paso 1 (reglas) en
`63-fantasy-champions-paso-1.md`, con D1–D12 por validar: una jornada por ronda (ida y vuelta
juntas), edición desde la J7 con precios de J1–J6, cambios libres al empezar cada ronda, tope por
equipo 3 → 4 → 5 → 8, el eliminado suma 0, la prórroga cuenta y la tanda no, «Más de 40» en rondas de
ida y vuelta, «solo regulares» por liga en configuración, y el equipo por edición en la base. Hay que
tenerlo prendido antes del 19 de enero de 2027.

**D1–D12 validadas por Braulio el 14 de diciembre de 2026 a las 11:30 de CDMX**, con una sola
excepción: **D11 no va** (no se agrega apartado de Champions en Reglas oficiales). Artefacto 64
(`64-fantasy-champions.html`, https://claude.ai/artifact/4XjkCMJTE3WaPDkZKoKg4r) con D12: A · El sello
(recomendada), B · El riel de rondas, C · La tarjeta de ronda. **Elegida por Braulio: A · El sello
(14 de diciembre de 2026, ~12:45 de CDMX)**: sello «Fuera» o «Descansa» sobre la playera en gris,
píldora lima «Libres · <cierre>» en lugar de los puntos de cambios, y en el mercado fichas por
equipo con «n/tope» y los eliminados escondidos.

**Paso 3 · la base y las reglas (14 de diciembre de 2026).** Migración
`supabase/migrations/066_fantasy_champions.sql` (sin aplicar; la corre Braulio en el SQL Editor) y la
sección «La Champions» de `packages/reglas/src/fantasy.ts`, con sus pruebas:
- **Equipo por edición (D10):** `fantasy_precios.equipo_id`, llenado con el equipo con que se le vio
  jugar por última vez en esa edición (y un disparador para cada precio nuevo). `fantasy_equipo()` lo
  leen el cierre, lo jugado, el tope, el mercado y la Live Activity. `fantasy_guardar_cifras` ya no
  cambia el equipo del jugador con un partido de otra liga; sí el de esa edición. En producción, al
  aplicarla solo cambia una fila: D. Affengruber, que en LaLiga queda en Elche (hoy decía Fulham).
- **Qué cuenta (D9):** `config.fantasy.eliminatorias = ["champions"]`; `fantasy_cuenta()` reemplaza a
  «solo regulares» en la jornada abierta, el cálculo y la pasada en vivo.
- **La ventana de 4 días:** sí marca la vuelta de la Champions como aparte (ida y vuelta a una semana;
  la mediana cae en la ida). Para Fantasy, en una eliminatoria ningún partido va aparte
  (`fantasy_jornada_en_curso()` y cada función). **La quiniela sigue igual y sí se tropezaría:** entre
  la ida y la vuelta, su «jornada en curso» saltaría a la ronda siguiente. Queda dicho a Braulio; no
  se toca sin su visto bueno.
- **Cambios libres (D3):** `fantasy_libres_hasta()` = el inicio del primer partido de la ronda, si
  nadie ha empezado. En la ventana los cambios no cuentan; lo guardado queda en
  `fantasy_plantillas.base` y, al cerrar la ventana, los 2 gratis se cuentan contra eso.
- **Tope (D4):** `fantasy_tope()` por los equipos que juegan la jornada: más de 8 → 3, 8 → 4, 4 → 5,
  2 → 8. **Umbral (D8):** `fantasy_umbral()` 40 si hay más partidos que la mitad de los equipos (ida y
  vuelta), si no 25; los retos guardan `umbral`. La portería en cero se exige en cada partido jugado.
- **Fuera y Descansa (D5):** `fantasy_estado_equipo()`; en la primera eliminatoria (Playoff), los ocho
  primeros de la fase de liga descansan (3/1/0, diferencia, goles a favor: lectura mía, la UEFA usa
  más criterios; solo cambia la etiqueta). **Lectura mía:** a un eliminado se le conserva, pero no se
  le ficha (`eliminado`).
- `fantasy_mia` suma `tope`, `umbral`, `libres_hasta`, `jornada.tipo` y `plantilla.estados`;
  `fantasy_mercado` suma `estado` y el equipo de la edición.
- **Probado:** ensayo de 53 pruebas en Postgres 16 local, 53/53
  (`/mnt/project-files/ensayos/066-fantasy-champions-ensayo.sql`); la migración se aplica dos veces
  limpia; el ensayo de la 056 sigue 26/26 y el de la 055 solo cambia donde compara los retos completos
  (ahora llevan `umbral`) y en un permiso que en local se dio de más. Reglas: 271 pruebas.
- **Aplicada por Braulio el 14 de diciembre de 2026 (~19:50 UTC)**; ensayo en producción **53/53**.
  Verificado en solo lectura: 8 funciones nuevas, ningún precio sin equipo, Affengruber en Elche,
  `fantasy_plantillas.base`, sin restos del ensayo, permisos (anon no ejecuta). LaLiga, Premier y
  Serie A siguen con la misma jornada abierta, tope 3 y umbral 25. **Paso 3 validado por Braulio a
  las 13:52 de CDMX**, con las dos lecturas: el eliminado no se ficha y los ocho que descansan van por
  3/1/0, diferencia y goles a favor.
- **La quiniela, arreglada en la 069** (Braulio eligió «Sí, en su propia migración» el 14 de diciembre
  de 2026, 13:58 CDMX). `supabase/migrations/069_vuelta_no_va_aparte.sql` reescribe `marcar_ventanas`:
  en una jornada de eliminatoria ningún partido va aparte; en las regulares, igual que antes. Desmarca
  lo que ya estuviera marcado (hoy nada). Ensayo de 11 pruebas en Postgres local: 11/11 con la 069 y
  5 fallas sin ella (`/mnt/project-files/ensayos/069-vuelta-no-va-aparte-ensayo.sql`). Lectura mía: un
  partido de eliminatoria aplazado de verdad se queda en su ronda, que sigue en curso hasta que se
  juegue. **Aplicada por Braulio el 14 de diciembre de 2026** y verificada (ninguna eliminatoria aparte,
  anon no la ejecuta, sin restos del ensayo). (Los números 067, 068, 070 y 071 son de otros hilos.)
- **Paso 4 · la app (14 de diciembre de 2026, variante A · El sello).** Sin pantalla nueva: piezas
  dentro de la de Fantasy.
  - Sello «Fuera» / «Descansa» sobre la prenda en gris (`fantasy/Cancha.tsx`); el eliminado no suma ni
    cuenta en «por jugar».
  - Ventana de cambios libres: la píldora lima «Libres · hora» sustituye a los puntos de cambios
    (`Presupuesto.tsx`); en la ventana no hay tope de cambios ni aviso de Coin.
  - Mercado: fichas por equipo con `n/tope` (en rojo al llenarse), el tope sale de `fantasy_mia.tope`;
    los eliminados no salen.
  - «Más de {n}»: los retos leen el umbral de la jornada (25 o 40).
  - Ida y vuelta: cada jugador tiene dos partidos; el estado nuevo `espera` (jugó la ida, falta la
    vuelta), la portería en cero se pide en los dos y la ficha suma el recibo de ambos.
  - `fantasy-carga.ts`: los precios de la Champions usan el equipo de la edición (`equiposVistos`).
    **Cargados el 14 de diciembre de 2026 (14:15 CDMX), a pedido de Braulio:** 965 jugadores de 36
    equipos de la edición, ninguno sin equipo, de 5 a 23. La Champions sale en Inicio con la J7
    (19–20 ene), tope 3 y «Más de 25».
  - Probado a 390 px con datos simulados (Cuartos, RMA 4/4, ARS/INT/PSG fuera): píldora, sellos,
    espera y mercado bien. Pruebas: reglas 271, ingesta 80.
  - **OTA production 2.1.0 `01a2763d`** (14 dic 2026, 14:28 CDMX, con el OK de Braulio) y **paso 4
    VALIDADO por Braulio a las 14:56 de CDMX** («Listo»), junto con la tarjeta de retos del
    presupuesto y el «?» bajo la ✕.
  - **Penales de la tanda, comprobado** con la final de la Liga MX (API-Sports 1654581, 4-5 en
    penales): la tanda no entra en `penalty.saved`/`missed` ni en `goals.total` de nadie (Gudiño
    detuvo uno y quedó en `saved: null`). Así que en Fantasy una tanda no suma ni resta; la prórroga
    sí. Comprobado con un partido, no con uno de la Champions.
- **Liga MX Clausura 2027 con precios** (14 de diciembre de 2026, 15:05 CDMX, Braulio confirmó que la
  temporada ya existe): temporada 18, 17 jornadas, 153 partidos, J1 el 8 de enero (21:00 CDMX).
  Precios con la historia del Apertura (`--fantasy-precios 6 18 --aplicar`): 557 jugadores de los 18
  equipos, ninguno sin equipo, de 5 a 23 (Rangel, Brunetta, Rondón y Cuevas en 23). Jornada abierta
  J1, tope 3, «Más de 25». **Falta:** los fichajes de invierno que no jugaron el Apertura no tienen
  precio (la carga solo valora a quien tiene cifras); antes de la J1 hay que darles precio de piso y
  quitar a los que se fueron.
- **«Más de 25» sube +3, no +6** (pedido de Braulio el 14 de diciembre de 2026, 16:38 CDMX, con
  captura de la J17 de LaLiga). Vale 1 punto de reto como los otros tres; tope +12 por jornada. Base:
  `supabase/migrations/073_fantasy_mas25_vale_uno.sql` (valor en `config.fantasy.reto_mas25`, parche de
  `fantasy_resultado`; lo ya cobrado con 2 se corrige con un asiento de ajuste: hoy solo la J16 de
  Braulio, 159 → 156, y su plantilla cuesta 150). Reglas puras, tarjeta de retos y Reglas oficiales
  (v4, cambio menor: «+3» y «+12 por jornada»). Ensayo local 55/55 y la migración dos veces limpia
  (`/mnt/project-files/ensayos/073-mas25-vale-uno-ensayo.sql`). **Aplicada por Braulio el 14 dic 2026
  (~16:54 CDMX)** y verificada: config 1, función parchada, J16 con total 2, ajuste −3, presupuesto 156.
- **Primer cierre real del Fantasy, revisado el 15 de diciembre de 2026 (00:00 UTC).** LaLiga J16 cerró
  y abrió la J17; Premier y Serie A pasaron a su J16 (sin plantillas, nada que cerrar). La plantilla de
  Braulio: 32 puntos, igual al recálculo desde las cifras (31 de los once + 1 del capitán Pepelu, que
  jugó 25 minutos). Tres titulares sin minutos y la banca tampoco jugó: nadie entró, bien. Retos:
  Más de 25 y Muro (2 puntos, +6 tras la 073). La Live Activity de Fantasy salió en su iPhone
  (TestFlight) y terminó con la tarjeta final al cerrar la jornada (14 dic 21:57 UTC).
- **Goles y asistencias en vivo desde la lista de goles** (pedido de Braulio el 18 de diciembre de
  2026, 14:39 CDMX). La 2.ª asistencia de Lautaro (43') tardó ~6 min en la hoja del jugador. Ahora,
  mientras se juega, goles y asistencias son lo mayor entre la hoja y la lista de goles; al terminar
  manda la hoja (`packages/ingesta/src/fantasy.ts`, main 9205af9, prueba nueva). Comprobado en el
  Lecce–Inter: el gol de Geubbels (55') y la asistencia de N'Dri entraron en la primera pasada tras
  el gol (21:05:52 UTC). Lo que queda de espera es el ciclo de la ingesta de cifras (cada 5 min).
- **LaLiga J16 de Braulio en cero** (pedido suyo el 19 de diciembre de 2026, 12:17 CDMX, «para estar en
  igualdad con Benjamin»; eligió «Puntos y presupuesto» a las 12:21). Su J16 queda cerrada con 0 puntos
  y retos en 0; el libro recibe un ajuste de −6 (`igualdad_benjamin:jornada:75`): presupuesto 150, igual
  que Benjamin. Su plantilla de la J17 cuesta 154: se conserva, y el siguiente cambio la debe dejar en 150.

## LFA · pitch a la liga (9 de diciembre de 2026)

- **Contacto:** Gonzalo Sevilla, comisionado y Managing Director de la LFA Finsus (Récord, marzo de
  2026; Playbook, septiembre de 2026). Correo general `contacto@lfa.mx` (fuentes viejas; el dominio
  recibe correo). La liga no publica correo comercial.
- **Artefacto 54** (`54-lfa-pitch-variantes.html`): A Cristal, B Noche de estadio, C Informe.
  **Elegido por Braulio a las 10:25 de CDMX: A · Cristal.**
- **Decidido por Braulio a las 10:26 de CDMX:** sin cifras de usuarios en el deck. El Fantasy es
  el producto estelar y tendrá **dos versiones**: (1) presupuesto, un solo equipo con puntos, como
  el de LaLiga; (2) la tradicional, en grupos con draft.
- Deck de 14 diapositivas: https://claude.ai/artifact/TL8KyMv6SfMEMjoSn5S9nW. Propone Fantasy de
  presupuesto desde el arranque del 27 de febrero si los datos se acuerdan en enero.
- **Decidido por Braulio a las 10:52 de CDMX:** la liga con draft también va en **2027** (drafts
  de los grupos en febrero; pide las plantillas de los 10 equipos antes del arranque). El deck
  cierra con el correo de trabajo de Braulio.
  - **Probado en iOS y confirmado por Braulio el 9 de diciembre de 2026** («Listo todo bien»):
    tarjeta de bloqueo, Isla con el minuto, reloj y los tres widgets, también en el modo tintado
    de la pantalla de inicio (rellenos a media opacidad y píldoras sin fondo, OTA 01a25bf2). Las
    tarjetas de prueba del diagnóstico se quitaron (OTA 01a25c00).
  - **Android se prueba solo en la prueba cerrada de la 2.1.0** (decidido por Braulio el 9 de
    diciembre de 2026): `actividad_android` sigue apagado hasta entonces.

- **Paso 6 · compilación de tiendas 2.1.0 (9 de diciembre de 2026)**, validado por Braulio («Todo
  válido, sigamos con compilación en tienda, junto a Coin, aunque siga apagado»). iOS 2.1.0 (4),
  lanzada por Braulio en su computadora (perfil de tienda nuevo para `ExpoWidgetsTarget`),
  revisada por dentro (app y extensión en 2.1.0 · 4, extensión con es/en) y subida con
  `eas submit` (la fila de Expo tardó ~2 h detrás de otro proyecto); **enviada a revisión de
  Apple el 9 de diciembre de 2026 a las 22:00 UTC**. Android 2.1.0 (21) compilada en la nube y
  entregada a Braulio para la prueba cerrada. Número de compilación a mano desde aquí
  (`appVersionSource: local`). Coin va dentro y apagado.

## 7. Grupos de Último en pie: temporada, elección propia y modo Difícil

- **Pedido por Braulio el 11 de diciembre de 2026:** (1) elegir liga y temporada al crear un
  grupo, también una que aún no empieza (ej. Liga MX Apertura); (2) elegir si el grupo juega con
  la elección general o con una propia; (3) dificultad Normal (el usado se apaga) o Difícil
  (nada se apaga; repetir cuesta una vida y vetar al favorito disponible la jornada siguiente).
- **Paso 1 · artefacto** `55-grupos-uep.html` (https://claude.ai/artifact/1ZegEsp9cWSqW8GWKSHoR5),
  presentado el 11 de diciembre de 2026. Tres variantes por pieza: temporada A chips /
  B línea de tiempo / C tarjetas; elección A segmentos / B tarjetas con dibujo / C ajustes;
  Difícil A marcado / B tentación / C memoria. Recomendadas: A, B y A. Decisiones D1–D9 en el
  artefacto.
- **Paso 1 VALIDADO por Braulio el 11 de diciembre de 2026 (11:28 CDMX):**
  - **D1 · variantes:** temporada **C · tarjetas con cuenta regresiva**; elección **B · tarjetas
    con dibujo**; Difícil **C · Memoria** (los usados se ven y se eligen igual que los demás, sin
    marca ni confirmación; el repetido se descubre al empezar su partido).
  - **D2:** se ofrecen la edición en curso y la siguiente, nada más lejos.
  - **D3:** la temporada anunciada se da de alta **en el panel, a mano**.
  - **D4:** el repetido **no juega**: cuesta solo la vida del castigo, gane o pierda.
  - **D5:** «el favorito disponible» = el más probable de ganar según el proveedor entre los
    equipos que aún puedes usar (sin probabilidad: el mejor lugar en la tabla).
  - **D6:** el veto se fija **al empezar el partido del repetido** y no se mueve.
  - **D7:** «De visita» paga **solo por la elección general**.
  - **D8:** Pronos juega **solo en grupos generales**; en los grupos con elección propia no está.
  - **D9:** la quiniela no cambia: sus grupos siguen pasando de temporada en temporada.
- Consecuencias que se derivan (lecturas mías, se dicen al validar): con D8 cambia «Pronos está
  en todos los grupos» → en todos los generales; con D4 una jornada con repetido cuesta
  exactamente una vida; con Memoria, el historial de elecciones del grupo sigue a la vista
  (es lo que permite acordarse) y solo la pantalla de elegir no da pistas.
- **Paso 2 · la regla pura** (11 de diciembre de 2026): `packages/reglas/src/grupo-uep.ts` con
  14 pruebas (`grupo-uep.test.ts`): `configuracionValida`, `conPronos`, `pagaDeVisita`,
  `temporadasParaCrear` (en curso con jornadas por empezar + la siguiente, incluida la anunciada
  por su fecha aproximada), `cuentaRegresiva` (ya · días hasta 13 · semanas hasta 8 · meses),
  `esRepetida`, `costoDificil` (repetido = 1, gane o pierda; anulada = 0), `favoritoDisponible`
  (probabilidad del proveedor → lugar en la tabla → id menor; null con un solo libre o nadie;
  con todo usado mira a todos) y `tocables` (Normal apaga usados; Difícil solo el vetado, y
  nunca deja sin opción). Reglas 241/241, tsc limpio.
- **Paso 2 VALIDADO por Braulio el 11 de diciembre de 2026 (12:24 CDMX)**, con las tres
  consecuencias: (1) Pronos solo en grupos generales, de acuerdo; (2) el repetido cuesta una vida
  aunque pierda, sí; (3) **en Difícil también se esconde el historial de elecciones del grupo**.
  Lectura mía de (3): en un grupo Difícil nadie ve elecciones de jornadas cerradas, ni las
  propias ni las ajenas; las de la jornada en juego se ven mientras se juega (lo de hoy: lo
  ajeno al empezar el partido) y desaparecen al cerrarla. Se ven las vidas y la tabla.
- Hallazgos al leer el código: Difícil solo cabe con elección propia (la general es la del país,
  donde el usado se apaga); la Clausura 2027 todavía no existe en la base (hace falta una
  temporada «anunciada»); cambian cuatro reglas de CLAUDE.md (una elección por jornada, no
  repetir, arranque de un grupo y lo fijo de un grupo). Migración prevista: 057. Sin compilación.
- **Paso 3 · la 057** (11 de diciembre de 2026, `supabase/migrations/057_grupos_uep.sql`). **APLICADA por Braulio
  en producción el 11 de diciembre de 2026 (~20:45 UTC)**: comprobaciones 0 · 0 y todo `true`; ensayo en producción
  **37/37** (incluye que la app de hoy siga creando en LaLiga). Verificado después: 0 filas propias, 0 restos del ensayo.
  - Las elecciones propias viven en su tabla, `uep_elecciones_grupo`, y los castigos en
    `uep_vetos` (las dos con RLS y sin permisos: todo por funciones). Así nada de lo que lee
    `uep_elecciones` (el país, «De visita», Pronos, avisos, widgets, Yo) las ve: D7 y D8 salen
    solos, sin tocar esas funciones.
  - `grupos` gana `temporada_id`, `edicion`, `uep_eleccion` y `uep_dificultad` (check: Difícil
    exige propia). Los grupos de hoy quedan general/normal con su temporada.
  - Nuevas: `temporadas_para_grupo` (gemelo de `temporadasParaCrear`), `anunciar_temporada`
    (panel, `admin_ok`), `elegir_uep_grupo`, `uep_grupo_tablero` (en Difícil no manda usados;
    el repetido se descubre al empezar su partido), `uep_vidas_grupo`, `uep_veto_calcular`
    (gemelo de `favoritoDisponible`), `uep_fijar_vetos`, `uep_grupos_resolver`.
  - Reescritas: `crear_grupo` (misma puerta para la app de hoy), `editar_grupo` (Pronos no entra
    a un propio), `grupo_uep` (Memoria: en Difícil una jornada que no es la actual sale `oculta`),
    `mis_grupos`, `grupos_publicos`, `grupo_por_codigo`, `grupo_abierto` (la temporada del grupo,
    no la vigente), `uep_vivo_en_grupo`, `uep_desde_grupos` y `uep_pronos_vivo_en_grupo` (solo
    generales), `uep_asegurar_todas` (los grupos en espera arrancan solos).
  - Parches de una línea: `grupo_candados`, `calificar` (resuelve y fija vetos en cada corrida,
    aunque no haya partidos por calificar) y `admin_mover_partido`.
  - Probado en una copia local de la base (001–056 aplicadas): la 057 entra limpia dos veces y el
    ensayo da **36/36** (`supabase/ensayos/057-grupos-uep-ensayo.sql`; en producción suma uno más
    si LaLiga tiene una jornada de arranque abierta).
  - Pendiente para el paso 4: avisos de los tableros propios (hoy el aviso de «elegir» solo mira
    la elección general) y la ingesta de la temporada anunciada (la reconoce por el nombre exacto).
- **Paso 4 · la 058** (11 de diciembre de 2026, `supabase/migrations/058_avisos_uep_grupos.sql`). **APLICADA por Braulio
  en producción el 11 de diciembre de 2026 (~20:53 UTC)**: `avisos_parchado` y `avisos_cerrado` en `true`; ensayo en
  producción **6/6**, dentro del horario de avisos.
  - `avisos_generar` gana el bloque «2b»: el aviso de elegir de Último en pie también cuenta los
    tableros propios pendientes (el grupo ya arrancó, la jornada está en su rango, sigues con vida
    y aún no eliges ahí). Usa **la misma llave** (`uep:<jornada>`) que el aviso general, así que
    nunca sale doble: si ya te faltaba la general, el aviso es uno solo. Cuerpo: «te falta 1 grupo»
    / «te faltan N grupos» (y en inglés), destino `/uep/<liga>`, urgente (sale aunque se haya
    llegado al tope de 3, como el general).
  - Sin aviso de «cómo te fue» para los tableros propios: en Difícil delataría un repetido antes
    de tiempo (Memoria).
  - **La ingesta no cambia**: `ingesta_liga` busca la temporada por liga + nombre cuando no trae id
    del proveedor, así que una temporada anunciada desde el panel con el nombre exacto («Clausura
    2027») se adopta sola, con sus jornadas, el día que el proveedor la publique.
  - Probado en la copia local (001–057): la 058 entra limpia dos veces (el bloque queda una sola
    vez) y el ensayo da **6/6** (`supabase/ensayos/058-avisos-uep-grupos-ensayo.sql`).

- **Paso 4 VALIDADO por Braulio el 11 de diciembre de 2026** (058 aplicada, ensayo 6/6; «Sí, empieza el paso 5»).
- **Paso 5 · la app** (11 de diciembre de 2026, sin validar). Nada nativo: viaja por OTA.
  - **Hoja de crear** (`grupos/Hojas.tsx`, `grupos/CrearUep.tsx`): con Último en pie son 4 pasos. Paso 1: liga,
    juego y **temporada · C** (tarjetas con cuenta regresiva: «ya · en curso», días, semanas o meses; la pastilla
    dice en curso, calendario listo o pendiente); si es la en curso, debajo los chips de arranque. Paso 2
    **«¿Cómo se juega?» · B** (tarjetas con dibujo: General / Del grupo y Normal / Difícil; Difícil apagada con la
    general). Pasos 3 y 4, nombre y código, como hoy. El paso 1 rueda dentro de la hoja.
  - **Último en pie** (`app/(app)/uep/[clave].tsx`, `uep/Tableros.tsx`, `uep/datos-tableros.ts`): si tienes grupos
    con elección propia en esa liga, arriba de los partidos salen los tableros («Tu país», que dice para qué grupos
    generales vale, y uno por grupo propio con su dificultad y sus vidas). Tocar uno hace que los partidos elijan para
    él («Eligiendo para…»). **«La de mi país»** copia la elección general si su partido no ha empezado y el equipo se
    puede ahí. En Normal los usados se apagan con su «J3»; en **Difícil · Memoria** nada se marca (la base ni los
    manda) y solo el **vetado** sale rayado con candado y «favorito disponible»; arriba, la tarjeta del castigo
    («Repetiste a América en la J5 · −1 vida y Toluca vetado esta jornada»). «De visita» no sale en un tablero propio.
    Desde un grupo propio, «Elegir mi equipo» abre ya en su tablero.
  - **Grupo** (`app/(app)/grupo/[id].tsx`): pastillas de temporada, «Del grupo» y «Difícil»; en espera, la tarjeta
    «Esperando el calendario» con la cuenta regresiva y las 5 vidas, y solo la lista de miembros. En Difícil, la
    jornada pasada dice que sus elecciones no se ven.
  - **Mis grupos y catálogo**: las mismas pastillas (y la temporada, en ámbar, mientras espera).
  - **Panel** (`/panel/partidos`): «Anunciar una temporada» (liga, nombre exacto como lo publica el proveedor, fecha
    aproximada y motivo) → `anunciar_temporada`. Para la Liga MX la ingesta nombra «Clausura 2027» (mapeo.ts).
  - **Hallazgo y arreglo · 059** (`supabase/migrations/059_temporadas_para_grupo.sql`; **APLICADA por Braulio el 11 de diciembre de 2026 ~22:40 UTC**, verificada: LaLiga ofrece la 1.ª vuelta con 3 arranques y la 2.ª desde la J20): la 057
    medía el arranque de una edición con el primer partido de cualquiera de sus jornadas; dos partidos adelantados de
    la J23 de LaLiga (2 de diciembre) hicieron pasar la 2.ª vuelta por «en curso» y escondían la 1.ª (y su
    siguiente). Además el `limit 4` de los arranques no limitaba. La 059 mide con la primera jornada, sin partidos
    fuera de su ventana (033), y limita de verdad. Comprobado en solo lectura contra producción: LaLiga ofrece la
    1.ª vuelta (J17–J19) y la 2.ª (17 de enero); NFL, Premier y Serie A sin cambio de fondo; la Liga MX, nada hasta
    que se anuncie el Clausura.
  - **Probado** en el navegador a 390 px con respuestas simuladas (sin cuentas reales): la hoja con Premier (en curso
    y siguiente) y con un Clausura anunciado, el paso 2 en Difícil, los tres tableros (país, Difícil con castigo y
    vetado, Normal con usado) y el grupo en espera. **Sin probar**: escribir de verdad (crear y elegir) contra la
    base; eso queda para el iPhone con la OTA.

### Fantasy · los puntos de un jugador en vivo · artefacto 56 (11 de diciembre de 2026, elegido A dentro de B)

Pedido por Braulio: en la cancha, tocar a un jugador que ya juega y que se despliegue por qué lleva sus puntos.
`docs/etapa-6/56-fantasy-jugador.html` (https://claude.ai/artifact/UuksEVsCWkeusptbt2SWfz): **A** Recibo (hoja con
un renglón por concepto, recomendada), **B** Ficha sobre la cancha (píldoras y barra), **C** Minuto a minuto (línea de
tiempo con acumulado). A y B salen de `fantasy_cifras` (solo app); C pide guardar el id del jugador en los eventos.
Lo que aún puede sumar (portería en cero, el 60') se pinta punteado y no cuenta.

**Elegido por Braulio el 11 de diciembre de 2026 (~16:29 de CDMX):** «el formato de la A pero en ficha sobre la cancha
como B». El recibo de A (un renglón por concepto con su ícono, su detalle y su valor; el doble del capitán al final)
dentro de la ficha flotante de B, pegada al jugador con un pico que le apunta.

**Cómo quedó hecho** (solo app, viaja por actualización; sin base ni peticiones de más):

- `reciboJugador(pos, cifras, {capitan, enJuego})` y `totalRecibo` en `packages/reglas/src/fantasy.ts`: la suma de lo que
  cuenta es exactamente `puntosJugador` (doble con capitán), probado en mil casos al azar. Pendientes («va», solo con el
  partido en curso): llegar al 60' (+1) y la portería en cero (POR/DEF +4, MED +1) mientras no reciba gol. Portería
  perdida: tachada, en 0. Atajadas y recibidos se enseñan aunque aún no sumen (explican el cero).
- `useJornadaVivo` lee ahora todas las columnas de `fantasy_cifras` y el marcador del partido (lectura pública de la 055).
- `fantasy/FichaPuntos.tsx` (el contenido) y `Cancha.tsx` (la ficha flotante): se mide al jugador con `measureLayout`;
  en la mitad de abajo de la cancha y en la banca abre hacia arriba, en la de arriba hacia abajo. Cabecera: playera,
  nombre, posición y equipo, marcador con el minuto en vivo (o «Final») y el total grande, el mismo de la píldora.
- Tocar a un jugador que ya empezó abre su ficha (antes salía el aviso «Su partido ya empezó»); tocarlo otra vez o
  tocar la ficha la cierra; tocar a otro que ya juega cambia de ficha. Funciona también con la jornada ya cerrada.
  Con el partido empezado y sin cifras todavía dice «Aún sin cifras».
- Probado a 390 px en el arnés con datos simulados (capitán 18 = 2+4+3 y +9; portero 8 con penal atajado y la portería
  perdida; defensa en el 34' con dos pendientes; medio; suplente sin cifras; un jugador sin empezar no abre ficha).
  Falta verlo en el iPhone con la J16 real de LaLiga.


### Fantasy · las reglas oficiales · artefacto 57 (11 de diciembre de 2026, elegida B)

Pedido por Braulio (~16:51 de CDMX), al validar la ficha de puntos del artefacto 56 («Probada»): «actualizar e
incorporar las reglas del Fantasy a reglas». `docs/etapa-6/57-fantasy-reglas.html`
(https://claude.ai/artifact/1nzEMKJp9Jh2TjAdguXQeu): el texto propuesto de «12. Fantasy», sacado de §5 y cotejado
con la 055 y `packages/reglas/src/fantasy.ts`, y tres formas de enseñarlo: **A** una sección más en Reglas oficiales
(recomendada), **B** reglas por juego con selector y un «?» en Fantasy, **C** guía visual «Cómo se juega» dentro de
Fantasy más el texto de A. Propuesto como cambio **menor** (2026-12-v3, sin reaceptar); los cambios con Coin,
Pronos en Fantasy y los grupos de Fantasy quedan fuera del texto hasta que se enciendan.

**Elegida B · Reglas por juego** por Braulio el 11 de diciembre de 2026 (~16:57 de CDMX). Construido en la rama
`claude/project-thread-f90l4u` (sin pasar a `main` hasta que valide el texto, porque `main` publica jaffett23.com/reglas):
`packages/legal` lleva `juegos` y `juego` por sección (`seccionesDe`: las del juego y luego las de todos), las reglas
se numeran por juego (Quiniela 1–12, Último en pie 1, Fantasy 1–7; «Retos y Chispas» y «Si estas reglas cambian» van
en todos), Fantasy en es y en, términos §1 y §3 mencionan Fantasy, versión 2026-12-v3 (menor, sin reaceptar). App:
selector con `Segmento` y `?juego=` en `legal/[cual]`, tablas de cifras en fila (los puntos por posición) y un «?»
magenta en la cabecera de Fantasy. Sitio: /reglas agrupado por juego con índice (`#juego-fantasy`). Probado a 390 px en
la app (Fantasy, puntos, retos, cambio a Último en pie); el «?» y el sitio, solo con tipos.
**Validado y publicado** por Braulio el 11 de diciembre de 2026 (~17:13 de CDMX: «revisadas y aprobadas»). En `main`
(b51f6c6); jaffett23.com/reglas ya enseña la versión 2026-12-v3 agrupada por juego. OTA `production` para la 2.0.0 de
las tiendas (`VERSION_APP=2.0.0` en la línea de la orden, 84ef464d) y para la 2.1.0 (1db775a8), que la recibe cuando
esté instalada desde la tienda o la prueba cerrada.


## 8. Vidas por grupo de Último en pie

**Pedido el 11 de diciembre de 2026:** al crear o editar un grupo de Último en pie que no haya
empezado, poder variar el número de vidas.

**Paso 1 · artefacto 58** (`58-vidas-grupo-uep.html`, https://claude.ai/artifact/N14TipigCDaXHnxP5oqLjD),
presentado el 11 de diciembre de 2026, **sin elegir todavía**. Tres variantes del selector, que va
en «¿Cómo se juega?» debajo de la dificultad: A Contador (recomendada), B Corazones tocables,
C Atajos con nombre (1 Muerte súbita, 3 Corta, 5 Clásica, 8 Larga, 10 Maratón). Además: editar en
«Administrar» hasta el primer partido de la jornada de arranque, con el cambio en Movimientos;
corazones del total del grupo (más chicos desde 7); pastilla «N vidas» cuando no son 5.

Propuesto (D1–D7): rango 1–10 con elección del grupo y 1–5 con la general (con más de 5, el grupo
marcaría vivo a quien el país ya sacó); los corazones de Coin siguen solo en el país; Difícil sin
cambio (con 1 vida, repetir es quedar fuera); espectadores y Pronos (solo generales) con las N del
grupo. Base: migración 060 (`grupos.uep_vidas`, `crear_grupo` y `editar_grupo` con vidas,
`uep_vidas_grupo` y `uep_vidas_en_grupo` desde N). Abierto: un grupo general que arranca a media
edición ya hoy cuenta 5 desde su arranque aunque el país te haya quitado alguna (sin verificar en
la app); se revisa al construir.

**Elegido por Braulio el 11 de diciembre de 2026 (~17:23 de CDMX):**
- **D1 · A Contador** (− número +, con los corazones debajo).
- **D2 · de 1 a 5 en todos los grupos**, con elección general o propia (no 1–10). 5 por omisión.
- **D3 ·** se cambian hasta que empieza el primer partido de la jornada de arranque; en espera, siempre.
- **D4 ·** el cambio queda a la vista del grupo, en Movimientos.
- **D5 · no** (con 5 como máximo no hace falta encoger corazones).
- **D6 · pastilla «N vidas» solo cuando no son 5** (elegida en tarjeta aparte, 11 dic ~18:01 CDMX), también en el catálogo.
- **D7 ·** los corazones de Coin siguen contando solo en el país.

**Paso 2 · la base (060)**, escrito el 11 de diciembre de 2026: `grupos.uep_vidas` (1–5, 5 por
omisión, con check), tabla `grupo_cambios` (RLS sin políticas; la lee `grupo_abierto` en
«cambios»), `uep_vidas_editables(grupo)` (en espera, o antes del primer partido de la jornada de
arranque, adelantados incluidos), `crear_grupo(…, p_vidas)` y `editar_grupo(…, p_vidas)` (errores
`vidas_invalidas`, `grupo_empezado`; mandar el mismo valor no anota ni falla). Cuenta: propia = N −
fallos − repetidos − sin elegir; general = `greatest(0, vidas_desde − 5 + N)`, también en
`uep_vivo_en_grupo`, `uep_desde_grupos` y `uep_pronos_vivo_en_grupo`. Las lecturas mandan el total
(`uep_vidas` en mis grupos, públicos, código y grupo abierto; `vidas_total` en el tablero y la tabla).
Regla gemela en `grupo-uep.ts` (`vidasValidas`, `puedeCambiarVidas`, `vidasGeneral`, `vidasPropia`).
Ensayo en copia local: 35/35, y las de 057 (36/36) y 058 (6/6) siguen pasando con la 060 encima.

**060 APLICADA por Braulio el 12 de diciembre de 2026 (~00:10 UTC)** y verificada: fila de verificación
toda en true (0 grupos con vidas distintas de 5, `grupo_cambios` con RLS, firmas viejas fuera); ensayo en
producción 35/35 sin fallas; en solo lectura, la cuenta general ya recorta a N y los 2 grupos de Último
en pie siguen en 5.

**Paso 3 · la app**, hecho el 12 de diciembre de 2026 (OTA a preview):
- `grupos/CrearUep.tsx`: `ContadorVidas` (− número +, corazones del grupo debajo, «adjustable» para lector de
  pantalla) y la pastilla «N vidas» en `PastillasUep` (solo si no son 5, D6).
- Crear (`Hojas.tsx`): «Vidas» al final de «¿Cómo se juega?», 5 por omisión; `crear_grupo` con `p_vidas`.
- «Administrar» (`Interior.tsx`): el contador con «Guardar» aparte (un toque no anota un cambio cada vez); después
  del arranque, el renglón fijo «Fijas desde que empezó el grupo». Errores `vidas_invalidas` y `grupo_empezado`.
- Movimientos (`Sacar.tsx`): «X cambió las vidas de 5 a 3» junto a los «sacó a», por fecha.
- `Corazones` aprende `base` (las vidas del grupo): lista de Grupos, portada en espera, tabla del grupo y tableros.
- Probado a 390 px con datos simulados: crear (Del grupo, 5→3, «+» se apaga en 5), lista con «3 vidas» y «1 vida»,
  grupo en espera con 3 corazones, «Administrar» editable y fijo, Movimientos. Sin probar contra la base real.

**Paso 3 VALIDADO por Braulio el 14 de diciembre de 2026 (~9:48 de CDMX)** en su iPhone con la app interna
2.1.0 (preview): «Listo, funciona bien». Con eso quedan probados también, contra la base real, crear un grupo del
Clausura 2027 y el paso 5 de §7. Tema cerrado.

## 9. Simulador de postemporada

Pedido por Braulio el 14 de diciembre de 2026, con la Playoff Machine de ESPN como inspiración.

**Paso 1 · propuesta**, escrita el 14 de diciembre de 2026: `61-simulador-paso-1.md`. Recomienda la NFL
sola para esta temporada (Champions en enero y Liga MX en marzo, cada una con su fila), desempates
oficiales completos, relleno con tu quiniela → probabilidad del proveedor (en la NFL no existe: ver la corrección más abajo) → índice propio «Fuerza 23»
(nunca la línea del mercado ni el marcador de Pronos), probabilidad de clasificar por simulación en el
servidor (10,000 vueltas, `liga_datos` tipo `simulacion`, una migración nueva, la siguiente libre) y «Qué necesita tu equipo».
Sin compilación, sin Chispas y sin tabla. **Espera que Braulio valide D1–D10** antes del paso 2
(artefacto `62-simulador.html`).

**D1–D10 VALIDADAS por Braulio el 14 de diciembre de 2026 (14:18 de CDMX):** D1 solo NFL ahora · D2 desempates
oficiales · D3 relleno tu quiniela → proveedor → «Fuerza 23» · D4 tu quiniela rellena el simulador · D5 el empate
con pulsación larga · D6 el escenario en el teléfono y se comparte por enlace · D7 sin «clasificado» ni
«eliminado» · D8 pestaña «Liga» de la NFL siempre y tarjeta en Inicio de la semana 16 al Super Bowl · D9 sin
«Llevar a mi quiniela» en la primera versión · D10 sin reto ni quiniela de llave por ahora.

**Pedido nuevo con D8:** un apartado en la página web (`jaffett23.com`) para que quien no tiene la app haga sus
simulaciones y las comparta. Entra al artefacto del paso 2 con sus propias tres variantes. Sin cuenta: el
escenario vive en la dirección del enlace, igual que el de la app, así que la web abre los enlaces que se
comparten desde la app.

## 10. Campeones de temporada

Pedido por Braulio el 14 de diciembre de 2026, el día después de la Final del Apertura 2026:
«ser reconocido como ganador de una temporada debería ser uno de los pilares fundamentales de la
aplicación». La Liga MX pasó sola al Clausura 2027 y nadie vio a los ganadores.

**Artefacto 62** (presentación de 15 diapositivas): `docs/etapa-6/62-campeones/`
(https://claude.ai/artifact/41vinyEAVxuEetU4nNsYxN).

**Lo medido en la base ese día:**

- Apertura 2026 (temporada 6): campeón de México **Benhamin26** (123 puntos, 8 exactos, 17
  jornadas); 2.º brauliorobles23 (110, 12 exactos, el que más); 3.º Pronos23 (92). 11 personas
  en México; 2 le ganaron a Pronos. Grupo «Liga Mx» (5 personas): Benhamin26. Último en pie:
  la edición del Apertura no tuvo jugadores (se abrió el 4 dic). No hubo Fantasy.
- El anillo de campeón (025, `otorgar_logros`) se entrega con `not t.vigente and t.termina <
  current_date`, al primero de **cada** país y sin mínimo: le tocaría también a la cuenta de
  revisión de tiendas (ZZ, 4 puntos), a Perú (2) y a Colombia (1). Y depende de que la temporada
  siguiente ya esté cargada: la NFL coronaría en mayo. La Champions guarda como `termina` el fin
  de su fase de liga (27 ene).
- Primeros campeones que vienen: Último en pie edición 1 de Premier (3 ene), NFL (9 ene),
  LaLiga y Serie A (10 y 11 ene); quiniela NFL tras el Super Bowl (14 feb, sin confirmar por la
  NFL); Liga MX Clausura (mayo); ligas europeas (30 may); Champions (5 jun, Madrid).

**Propuesta:** cuatro títulos (país, grupo, Último en pie, Fantasy) y menciones sin pieza;
mínimo de 10 por país y 5 por grupo; cuentas internas fuera; Pronos con su lugar en el podio
pero sin título; coronación 12 h después del último partido, disparada por la última ronda (y
botón «Coronar» en el panel), con una tabla de campeones inmutable; oro como color nuevo solo
para campeones. Tres piezas con tres variantes: ceremonia (A Telón, B Hoja, **C Tu temporada**),
marca en las tablas (**A Sello**, B Aro dorado, C Defiende el título) y archivo (A Vitrina, B
Temporadas, **C Salón de la fama** con la vitrina de A). Recomendadas en negritas. D1 a D9 en
la diapositiva 14.

**062 · el anillo espera a la coronación:** pone el anillo detrás del interruptor
`anillo_automatico`, que nace apagado. Braulio eligió «Detenerlo hasta decidir» el 14 dic 2026
(10:40 de CDMX); aplicada ese día a las ~16:42 UTC y verificada: interruptor apagado, función
parchada, y `otorgar_logros()` corre sin error en un ensayo que se deshace (devolvió `{}`).

### Lo elegido, 14 de diciembre de 2026 (11:17 de CDMX)

- **D1 · Ceremonia:** primero **A Telón** y después **C Tu temporada**. Si alguien se salta
  «Tu temporada» desde el Telón, vuelve a salirle una segunda vez (la siguiente vez que abra la
  app); después ya no.
- **D2 · Tablas:** **A Sello** (píldora dorada «Campeón» bajo el nombre, todo el torneo siguiente).
- **D3 · Archivo:** **C Salón de la fama** dentro de cada liga.
- **D4 · Mínimos:** **5 personas por país y 3 por grupo** para que haya título (no 10 y 5).
- **D5 · Pronos:** «Pronos en su lugar». Lectura: conserva su lugar en el podio; el título y la
  pieza son de personas (como propuse). Si Braulio quiso decir que Pronos puede ser campeón, se
  corrige antes de la 063.
- **D6 · Cuándo:** 12 horas después del último partido.
- **D7 · El oro:** color nuevo del sistema, solo para campeones (entra a `tema.ts` y DISENO.md).
- **D8 · Piezas nuevas** para Último en pie y Fantasy, sin Chispas ni Coin: sí.
- **D9 · El aviso** de coronación **no cuenta** en el tope de 3 al día.
- **Regla nueva de Braulio:** Último en pie y Fantasy solo coronan una edición **jugada por
  completo**. Lectura: la edición abrió en su primera jornada (`arranca = primera` en UeP; en
  Fantasy, precios desde la jornada 1). Consecuencia medida hoy: las cinco ediciones 1 de UeP
  en curso arrancaron tarde (Premier J14, Serie A J15, LaLiga J16, NFL J18, Liga MX sin
  arrancar) y **no coronan en enero**; tampoco el Fantasy de prueba de LaLiga, Premier y Serie A.
  Los primeros campeones de UeP y Fantasy serán los de la edición 2 europea y el Clausura 2027.

### Paso 2 · la base (063), 14 de diciembre de 2026

`supabase/migrations/063_campeones.sql` y su gemelo `packages/reglas/src/campeones.ts` (8 pruebas).

- **Tablas:** `campeones` (el podio 1–3 de cada ámbito, con `titulo` en la persona campeona; un
  disparador impide editarlo), `coronaciones` (una por temporada y juego, `automatica` o
  `panel`) y `ceremonias` (Telón visto, «Tu temporada» terminada, saltos).
- **Cuentas internas:** `perfiles_privado.cuenta_interna` (marcada la de prueba de Braulio) más la
  de revisión: juegan, pero no coronan ni cuentan para el mínimo.
- **Coronar:** `temporada_lista_para_coronar` exige la última ronda terminada (Final en Liga MX y
  Champions, Super Bowl en la NFL, jornada 38 en las demás) y nada pendiente en la temporada, y
  suma 12 horas al último partido calificado. `coronar_quiniela` escribe los podios de país y de
  grupo y entrega anillo (país) y trofeo (grupo). `coronar_pendientes` es para la ingesta;
  `admin_coronar` para el panel (no espera las 12 horas).
- **Lecturas:** `mi_ceremonia` (la ceremonia que toca, con «Tu temporada»: puntos, lugar, mejor
  jornada y duelo con Pronos), `ceremonia_vista`, `campeones_liga` (el sello) y
  `salon_de_la_fama`.
- **Fuera de esta migración, a propósito:** la coronación de Último en pie y Fantasy (ninguna
  edición completa termina antes de mayo de 2027), el aviso de coronación y la llamada desde la
  ingesta (se conectan cuando la app tenga la ceremonia, para no coronar en silencio).
- **Ensayo:** 15 pruebas con los datos reales del Apertura, en
  `/mnt/project-files/ensayos/063-campeones-ensayo.sql` (copia en `docs/etapa-6/62-campeones/`).
  Corona por el panel; la prueba 1b comprueba que la vía automática espera.

Estado: **063 APLICADA por Braulio en el SQL Editor el 14 de diciembre de 2026; ensayo en
producción 15/15** (todo se deshizo). Lo que probó con los datos reales:

- La Final (partido 1921) se recalificó a las 12:17 UTC: la coronación automática del Apertura
  es posible desde el **15 de diciembre de 2026 00:17 UTC (14 de diciembre, 18:17 CDMX)**, y antes
  `coronar_pendientes` contesta `{"lista": false}`.
- Podio de México: 1.º Benhamin26 (campeón, 123), 2.º brauliorobles23 (110), 3.º Pronos23 (92);
  grupo «Liga Mx»: Benhamin26. Con Pronos primero (prueba 3), Pronos conserva su lugar y el título
  va a la primera persona.
- La ceremonia arranca en el telón; para brauliorobles23: 2.º de 12, duelo 7–5 contra Pronos,
  mejor jornada la 7 (12 puntos). Inmutabilidad, saltos y permisos, bien.

**Confirmado por Braulio el 14 de diciembre de 2026 (12:43 CDMX):** D5, Pronos ocupa su lugar en
el podio **sin título**; y «jugado por completo» = la edición arrancó en su primera jornada, así
que las ediciones de Último en pie y Fantasy que terminan en enero de 2027 **no coronan**.

**Todavía no se corona nada:** la ingesta no llama `coronar_pendientes` (a propósito, hasta que la
app tenga la ceremonia). Siguiente paso, al visto bueno: la app (telón, Tu temporada, sello,
salón de la fama).

### Paso 3 · la app, 14 de diciembre de 2026

Visto bueno de Braulio a las 12:44 de CDMX («Sí, empieza el paso 3»). Todo en `apps/movil/src/campeones/`:

- **`Ceremonia.tsx`** (D1): capa encima de las pestañas (por debajo de «Actualizamos los términos»).
  Telón con confeti, el campeón de tu país con halo de oro, la píldora «Campeón · temporada» y el
  resto del podio; botón «Tu temporada». Luego páginas tipo historias (barras arriba, tocar a la
  izquierda regresa y a la derecha avanza): tus cifras, tú contra Pronos (si hubo jornadas de los
  dos), el podio que sube con el resorte gelatina y los campeones de tus grupos, y «Eres campeón»
  con el anillo puesto si ganaste (país o grupo). La ✕ cuenta como salto (sale una vez más y ya);
  ver el Telón se anota en cuanto se pasa a «Tu temporada». Sin campeón en el país (no llegó al
  mínimo) no hay Telón ni podio. Con «reducir movimiento», sin confeti ni resortes.
- **`Sello.tsx` + `ConSello`** (D2): la píldora «Campeón» bajo el nombre en la tabla de la liga
  (podio y filas, país y amigos) y en las tablas de los grupos de quiniela (título del país o de
  ese grupo). Dura hasta que la liga corone la temporada siguiente.
- **`Salon.tsx`** (D3): entrada dorada arriba de la Tabla de cada liga, solo si ya hay una temporada
  coronada; abre una hoja con una tarjeta por temporada (podio de tu país, campeones de tus grupos
  y tu lugar).
- **`Vitrina.tsx`**: en Yo › Resumen y en la ficha de cualquier persona, un estante con cada título.
  Sin títulos no se enseña.
- **Oro de campeones** (D7): `campeon`, `campeonTinta`, `campeonVelo` en `tema.ts` y DISENO.md.
- **065** (`vitrina(p_usuario)` y `campeones_liga` con el usuario): **aplicada por Claude** el 14 dic
  2026 ~18:50 UTC vía execute_sql (solo funciones) y verificada (permisos solo `authenticated`).
- **Probado** a 390 px en el navegador con respuestas simuladas: Telón, las cuatro páginas, el
  camino de campeón (directo en «Tu temporada», «Eres campeón»), el sello en el podio de la tabla,
  la hoja del salón y la vitrina. Sin errores en la consola. **Sin probar:** el sello en la tabla
  de un grupo (mismo componente que la tabla de la liga) y la ceremonia en el teléfono.

OTA preview 0a68658f (main cd67712).

**Apertura 2026 CORONADO el 14 de diciembre de 2026 a las 19:49 UTC (13:49 CDMX)**, por pedido de
Braulio («ya corona ahora»), con `coronar_quiniela(6, 'panel')`: México (10 personas que compiten)
1.º Benhamin26 (campeón, 123), 2.º brauliorobles23 (110), 3.º Pronos23 (92); grupo «Liga Mx»
(5) Benhamin26 campeón. Benhamin26 recibió anillo y trofeo. Ese mismo día, OTA **production
2.1.0** 3a80eecd (main 10b71bb), también a su pedido. La 2.0.0 de las tiendas no trae la ceremonia.

### Paso 4 · coronar solo, el botón y el aviso, 14 de diciembre de 2026

Visto bueno de Braulio a las 13:58 de CDMX («Empieza con lo siguiente»).

- **Ingesta** (`packages/ingesta/src/corrida.ts`): en cada pasada, después de los pozos y antes de
  los avisos, llama `coronar_pendientes()`. Corona cada temporada 12 horas después de calificado
  el último partido de su última ronda. El resultado sale en `coronadas`.
- **070 · el aviso** (se aplicó como «067» y se renumeró por choque con la 067 de imágenes de grupos; parche de una línea sobre `avisos_generar`, bloque 8): a cada persona que sumó
  puntos en una temporada coronada en los dos últimos días, una vez (`corona:<temporada>`), familia
  `resultado`, urgente (sale aunque se haya llegado al tope, D9) y dentro del horario de 8:00 a
  22:00. Campeón: «Eres campeón · Liga MX · Apertura 2026: 1.º en México, 123 pts.»; los demás:
  «Campeón en México: Benhamin26 · 123 pts. Tú: 2.º de 12.». **Aplicada por Claude** el 14 dic
  ~20:05 UTC; ensayo en producción (se deshizo): 14 avisos del Apertura, todos urgentes y de la
  familia `resultado`. Con la ingesta conectada, esos 14 salen en la siguiente pasada.
- **068 · el botón**: la 063 traía `admin_coronar(integer)` rota (`not admin_ok()`, y admin_ok
  devuelve un uuid). Se borra y la reemplaza `admin_coronar(p_liga, p_motivo)` con rol, segundo
  factor, motivo y bitácora (`temporada_coronada`). Corona la temporada más reciente de la liga con
  la última ronda terminada y sin coronar; no espera las 12 horas. **Sin aplicar:** el conector pidió
  confirmación por el `drop` y caducó; la corre Braulio en el SQL Editor.
- **Panel** (`/panel/partidos`): «Coronar una temporada», junto a «Anunciar una temporada», con la
  liga y el motivo. Revisado con tsc; **sin probar en el navegador** (exige sesión de admin con
  segundo factor).

### La temporada anterior se queda una semana (071), 14 de diciembre de 2026

Pedido de Braulio (14 dic, ~14:10 de CDMX): la Liga MX pasó sola al Clausura 2027 en cuanto se
jugó la Final, y la pantalla de la liga dejó de enseñar los resultados y los puntos de la última
jornada. «Deja una semana la temporada pasada».

- `temporadas.vigente` no cambia (la sigue calculando la ingesta; de ella dependen Inicio, avisos,
  Pronos, Último en pie, Fantasy y pozos). Cambia solo lo que **enseña** la pantalla de la liga.
- `temporada_a_mostrar(liga)`: la anterior mientras (1) su último partido empezó hace menos de
  `config.temporada_anterior_dias` días (7), (2) no le queda nada por jugar y (3) faltan más de 3
  días para el primer partido de la vigente. Con `0` se apaga. Vale para todas las ligas.
- `liga_abierta` usa esa temporada y devuelve `vigente`; `tabla_liga` suma la temporada de la
  jornada pedida (antes, siempre la vigente).
- Liga MX: la pantalla enseña el Apertura 2026 con la Final abierta hasta el **21 dic 2026 02:07
  UTC (20 dic, 20:07 de CDMX)**; después vuelve sola al Clausura 2027 (arranca el 8 ene, 19:00 de
  CDMX).
- Ensayo en producción dentro de una transacción deshecha: Apertura 2026, en curso «Final», 20
  jornadas, tabla Benhamin26 123 · brauliorobles23 110 · Pronos23 92; con `0` días, Clausura; las
  demás ligas sin cambio. APLICADA por Claude vía `execute_sql` el 14 dic ~20:20 UTC. Sin OTA:
  la app ya lee lo que devuelve la base.
- No cambian (a propósito): Inicio (sigue en el Clausura para que se pueda llenar), las tablas de
  grupos y la página pública de la liga.

**Paso 2 · artefacto 62** (`62-simulador.html`, https://claude.ai/artifact/8sy8nyV8ed19M353gjyjYD), 14 de diciembre de
2026: tres variantes de seis piezas, con datos reales de la base y probabilidades de muestra (4,000 temporadas, Elo
y desempates simplificados). Pantalla A Tablero (recomendada) / B Semana a semana / C Tu equipo primero · fila A
Mitades (recomendada) / B Interruptor / C Probabilidad · «Qué necesita» A Medidor (recomendada) / B Escalera /
C Titulares · Inicio A La raya / B Tu porcentaje (recomendada) / C Llave chica · web A Dos columnas
(recomendada) / B Llave al centro / C Por pasos · imagen A La llave (recomendada) / B Mi campeón / C Mi equipo.
**Espera la elección de Braulio.**

**ELEGIDO por Braulio el 14 de diciembre de 2026 (14:31 de CDMX):** pantalla **A · Tablero** · fila **A · Mitades** ·
«Qué necesita» **A · Medidor** · Inicio **A · La raya** · web **B · Llave al centro** · imagen para compartir: **dos
opciones a elegir al compartir**, la primera la llave con el campeón al centro (como la web B) y la segunda **C · Mi
equipo** (lectura mía de «la primera la Llave al centro y la segunda la C»).

**Paso 3 · las reglas puras**, 14 de diciembre de 2026 (sin base y sin app todavía):
- `packages/reglas/src/postemporada-nfl.ts`: `sembrarNfl` (divisiones, siembra 1–7 y el resto en orden, con el
  motivo de cada desempate) y `llaveNfl` (2–7, 3–6, 4–5; el 1 recibe al peor vivo). Los pasos oficiales de
  división (12) y de comodín (11 con dos; con tres o más, mejor de cada división y barrida), con la vuelta al paso 1
  cuando alguien se separa. Un simulado sin marcador no suma puntos; los touchdowns solo si todos los partidos los
  traen; moneda determinista (FNV-1a con semilla).
- **Probado contra las siembras reales de 2023, 2024 y 2025** (los 42 lugares, más los cruces de comodines que se
  jugaron), con los partidos que da API-Sports (3 peticiones, `datos-prueba/nfl-2023-2025.json`). Más siete casos
  de laboratorio: empate a medias, cara a cara, tres empatados que vuelven a empezar, barrida, mejor de su
  división, moneda y puntos solo con marcador.
- `fuerza.ts`: Fuerza 23, Elo con margen (base 1500, K 20, local 48: los de FiveThirtyEight). Medido con 2023–2025
  desde la semana 5: **Brier 0.2206 y 63.3 % de acierto** en 624 partidos. Sin línea del mercado y sin Pronos.
- `simulacion-nfl.ts`: `simularNfl` (N vueltas con semilla; por equipo playoffs, división, el 1 y cada lugar; por
  partido pendiente, la probabilidad de cada equipo si gana el local o la visita) y `queNecesita` (su partido y las
  ayudas ordenadas). 2,000 vueltas de la temporada 2025 tardan ~0.5 s en Node: 10,000 caben en la ingesta.
- 296 pruebas de reglas en verde (+23 nuevas). `tsc` de reglas limpio. El `tsc` de `apps/movil` ya fallaba antes por
  `ui/BarraLateral.tsx` (no es de este paso).

**Paso 3 VALIDADO por Braulio el 14 de diciembre de 2026 («Ok», 14:54 de CDMX).**

**Corrección (14 de diciembre de 2026, al empezar el paso 4).** En la NFL **no existe la probabilidad del
proveedor**: la cifra que el paso 1 y el artefacto 62 rotularon «Proveedor» (PIT en JAX 72 %, «1 de 65») salía de
`partido_contexto`, que es la línea del mercado (020, solo para Pronos). La predicción del proveedor está en
`partido_detalle.datos->prediccion` y solo es de futbol (016). D3 queda, para la NFL, **tu quiniela → Fuerza 23**.
Corregidos `61-simulador-paso-1.md` §5.1 y el artefacto 62 (la muestra ahora dice Fuerza 23 · 57 %).

**Paso 4 · la simulación en el servidor** (14 de diciembre de 2026):
- `supabase/migrations/072_simulador_nfl.sql`: `liga_datos.tipo` admite `simulacion`;
  `simulacion_nfl_entrada()` (solo `service_role`: equipos con división, jugados con marcador, pendientes con id,
  fecha y semana, y una **huella** md5 de todo eso más la huella de lo guardado); `simulador_nfl()` (anon y
  authenticated: la simulación guardada sin la huella y la prenda de los 32, para la app y la web sin cuenta).
  Ninguna de las dos lee `partido_contexto`. Cancelado sale; pospuesto queda pendiente.
- Ensayo **12/12** en Postgres local (001–071 + la 072, la temporada 2025 real como datos):
  `/mnt/project-files/ensayos/072-simulador-nfl-ensayo.sql`.
- `packages/ingesta/src/simulacion.ts`: `calcularSimulacion` (pura: Fuerza 23 con lo jugado, probabilidad de cada
  pendiente, 10,000 vueltas con la huella como semilla) y `correrSimulacion`, que corre al final de **cada**
  corrida (vivo y completa) pero **solo si la huella cambió**: en la práctica, cuando termina un partido de la NFL o
  cambia un estatus. Exige 32 equipos en 8 divisiones de 4; si no, no guarda y deja el error en el resultado.
  3 pruebas nuevas (83 en ingesta).
- Corrida en seco con la temporada 2026 real (207 jugados, 65 pendientes): **2.1 s y 47 KB**. Sin guardar.

**072 APLICADA por Braulio el 14 de diciembre de 2026 (15:04 de CDMX, «Listo la 72, sigue»)**, verificada (el tipo,
anon no ejecuta la entrada y sí la lectura). Primera simulación guardada a mano con la ingesta (2.7 s); la segunda
corrida se saltó por la huella.

**Paso 5 · la app y la web** (14 de diciembre de 2026):
- `packages/reglas/src/simulador-nfl.ts` (+10 pruebas): `decidir` (tú → tu quiniela → Fuerza 23; un empate en tu
  quiniela es empate), `tocar`/`tocarCruce` (otro toque regresa a lo automático), `resolverSimulador` (siembra con
  desempates oficiales + llave; cada cruce, lo tuyo o el favorito de Fuerza 23 con ventaja de local, el Super Bowl
  neutral), `codificarEscenario`/`leerEscenario` (el enlace `e=<desde>.<partidos>.<llave>`, ~30 caracteres: guarda el
  ganador de TODOS los pendientes y los 13 cruces; al abrirlo, lo ya jugado lo decide la realidad; uno roto o de más
  de 400 caracteres da un escenario vacío).
- App: `app/(app)/simulador/nfl.tsx` (pantalla A Tablero: llave de la conferencia, Medidor de tu equipo en la
  próxima semana en que juega, semanas con la fila Mitades, tabla por división o conferencia con el motivo del
  desempate, «Clasifica» = las 10,000 vueltas) y `src/simulador/` (Piezas, Medidor, Entradas, datos, compartir).
  Tu equipo: el que tocas en la tabla (se guarda en el teléfono) o tu primer favorito de la NFL de En vivo. Un
  enlace ajeno se ve tal cual (no se mezcla tu quiniela). Entrada: fila en la pestaña «Liga» de la NFL; tarjeta La
  raya en Inicio de la semana 16 a ~45 días sin pendientes, si juegas la NFL. Interruptor
  `funciones_activas.simulador` (sin fila = encendido).
- Compartir: dos opciones, «La llave» y «Mi equipo» (lectura del 14 de diciembre). Se comparte el ENLACE de
  `jaffett23.com/simulador/nfl`; su vista previa es la imagen elegida (`/simulador/nfl/imagen`, `next/og`, fuentes
  de la marca en `apps/sitio/assets/fuentes`). Adjuntar el PNG desde la app necesita `expo-sharing`: va con la
  próxima compilación.
- Web `jaffett23.com/simulador/nfl` (B Llave al centro): siete columnas con el campeón al centro (en el teléfono se
  desliza), la semana con la fila Mitades (mantener = empate), así va cada conferencia, la dirección se reescribe
  con el escenario a cada cambio, «Mi equipo» con un selector. Sin cuenta, lee `simulador_nfl()` con la llave
  publicable, caché de 10 minutos.
- Probado: la web a 390 y 1280 px contra la base real (sin desbordes ni errores de consola) y las dos imágenes; la
  app exportada a la web a 390 px con la simulación real y una quiniela simulada (Tablero, semana 15 con quiniela,
  empate y compartir). Sin probar: el teléfono de verdad (la hoja de compartir nativa).


### Simulador · producción, índice web y siguientes ligas (14 dic 2026)

- Pedido de Braulio (16:08 CDMX): índice de simuladores, enlace desde la portada, subir a
  producción y preparar las siguientes ligas.
- Web: `/simulador` (índice: la NFL viva con «En la pelea», las otras cinco «En preparación»),
  «Simuladores» en la cabecera y una banda en la portada (main 9ecb79c). Probado a 390 y 1280 px.
- OTA production 2.1.0 del simulador: grupo f4041c1c (iOS 01a2769d-…-7bb5, Android 01a2769d-…-7638).
  La 2.0.0 de las tiendas no se tocó.
- Paso 1 de las demás ligas: `65-simuladores-ligas-paso-1.md`. Corrección de Braulio (16:30 CDMX):
  LaLiga, Premier y Serie A NO llevan simulador; quedan Champions y Liga MX, D1–D10 por validar.
  Lo que pedía era entrar a las páginas de quiniela por liga desde la portada: sección «Elige tu liga».
- **D1–D10 del doc 65 VALIDADAS tal cual** (15 dic 2026, 14:00 CDMX): Champions → Liga MX; sorteo de
  parejas con un toque; Liga MX ocho directo con re-siembra; goles del escenario = tu marcador o 1–0/1–1
  «supuesto»; Fuerza 23 de futbol con empate; relleno tú → quiniela → proveedor → Fuerza 23; «por
  confirmar» sin inventar; tarjeta de Inicio (Champions desde J7, Liga MX cuatro últimas); web por liga;
  pantalla del Tablero con tres variantes de lo nuevo. Paso 2: artefacto 68
  (`68-simuladores-futbol.html`, https://claude.ai/artifact/8XeeFuwQPjTwynfht2jj8T): fila A Mitades con centro
  (rec.) / B Tres carriles / C Con marcador; Champions A Parejas con ⇄ (rec.) / B Llave partida / C El camino de
  tu equipo; Liguilla A Llave que se reordena (rec.) / B Escalera / C Serie con global.
- **ELEGIDO 16 dic 2026, 10:40 CDMX: fila A · Mitades con centro, Champions A · Parejas con ⇄, Liguilla A ·
  Llave que se reordena.** Sigue el paso 3: las reglas puras con sus pruebas.
- **Paso 3 escrito (16 dic 2026), espera validación.** Cuatro módulos en `packages/reglas/src/`, con 34
  pruebas nuevas (340 de 340 pasan) contra los datos reales de API-Sports guardados en
  `datos-prueba/futbol-2023-2026.json` (seis torneos de la Liga MX y dos fases de liga de la Champions):
  - `tabla-futbol.ts`: desempates oficiales. **Las 8 tablas reales salen idénticas**, lugar por lugar.
    Lo que no se puede calcular (coeficiente, juego limpio) queda «por confirmar» (D7).
  - `fuerza-futbol.ts`: Fuerza 23 de futbol, Elo con goles de Poisson (el empate sale solo). Ajustada
    con partidos pronosticados antes de jugarse: Liga MX 882 partidos, pérdida logarítmica 1.015 contra
    1.064 sin modelo; Champions 252, 0.932 contra 1.013. Liga MX K 24, local 70, conserva 80 % entre
    torneos; Champions K 50, local 50.
  - `eliminatorias-futbol.ts`: la llave de la Champions (Anexo B, con los tres sorteos: playoff,
    octavos y mitades) y la Liguilla con re-siembra. **De los 2,048 sorteos posibles, exactamente uno
    explica la llave real** de 2024-25 y de 2025-26, y sale el campeón real; las Liguillas del Clausura
    y el Apertura 2026 salen serie por serie. Hallazgo: en cuartos y semis de la Champions el orden de
    los partidos lo da el sorteo, no la tabla (solo en playoff y octavos cierra en casa el mejor).
  - `simulacion-futbol.ts`: 10,000 vueltas (~0.6 s la Champions, ~0.3 s la Liga MX): lugar 1–N, top 8,
    top 24, cada ronda, campeón y «qué necesita» por partido y resultado (solo los equipos a los que
    ese partido les mueve 2 puntos o más). Respeta el sorteo y los partidos de la llave ya jugados.
    `lambdasDesdeProbabilidades` convierte las tres probabilidades del proveedor en goles esperados (D6).
- **Paso 3 VALIDADO** («Ok», 16 dic 2026, 14:38 CDMX).
- **Paso 4 escrito (16 dic 2026):**
  - `077_simuladores_futbol.sql` (sin aplicar): `simulacion_futbol_entrada(p_liga)` solo para el servidor
    (equipos, jugados, pendientes con la predicción del proveedor, la llave publicada en orden de fecha,
    la temporada anterior y la huella) y `simulador_futbol(p_liga)` para anon y authenticated. Probada
    en solo lectura contra producción (Champions 36 equipos, 108 jugados, 36 pendientes; Liga MX 18,
    153 pendientes, 153 del Apertura como anterior) y en una copia local (dos pasadas sin error).
  - Ingesta `simulacion-futbol.ts`: corre cada liga solo si cambió su huella; en seco con la copia,
    0.5 s y 44 KB la Champions, 0.25 s y 37 KB la Liga MX.
  - El sorteo real se deduce de los cruces que publique el proveedor (`sorteosCompatibles`): con el
    playoff quedan 128 posibles, con octavos 8 y con toda la llave 1; la simulación elige entre los que
    queden.
  - **Cambio frente a D5 («la Champions hereda la fuerza doméstica»), por corregir de más:** la mitad
    de los 36 equipos juega ligas que no tenemos (Bundesliga, Ligue 1, Portugal…), las escalas de cada
    liga no se comparan, y la previa de la edición anterior EMPEORÓ el pronóstico de la J7–J8 de 2025-26
    (0.940 contra 0.918 arrancando en 1500). La Champions arranca en 1500 con sus seis jornadas; la
    Liga MX sí arranca con el torneo anterior arrastrado (así se ajustó). Antes de cada partido manda
    la predicción del proveedor, cuando la publica.
- **077 APLICADA por Braulio (18 dic 2026, ~22:27 UTC)**: ensayo en producción con todo `true` (108 jugados y 36
  pendientes en la Champions) y la tabla de comprobaciones en `true`. Primeras simulaciones guardadas por la
  ingesta a las 22:30 UTC: Champions (36 pendientes; campeón: Real Madrid 28 %, Barcelona 20 %, PSG 19 %) y
  Liga MX (153 pendientes; Chivas 14 %, América 13 %, Cruz Azul 13 %). Ninguna con predicción del proveedor todavía.
- **Pedido del 18 dic 2026 (16:27 CDMX): compartir tu llave en redes**, p. ej. una imagen en Instagram que lleve a
  la app. Artefacto 72 (`72-compartir-instagram.html`, https://claude.ai/artifact/2BtPHhkbMEHoHSvzmXGWWh) con la
  simulación real de la NFL: historia 1080 × 1920, A La llave (recomendada) / B Mi campeón / C Noche de Super
  Bowl, con las zonas que tapa Instagram. D1 historia primero; D2 imagen y «Compartir imagen» de la web por OTA
  ya (en la app, abrir la imagen en la hoja de Safari) y `expo-sharing` en la próxima compilación; D3 enlace
  escrito en la imagen; D4 Champions y Liga MX con el mismo diseño; D5 sin escudos, sin mercado, sin usuario.
- **18 dic 2026, 16:48 CDMX, Braulio:** «La A y la B no se entienden fácilmente. La C me gusta más», y pidió otra con
  el bracket tradicional (mandó la llave de la app como ejemplo). Agregada **D · La llave tradicional**: AFC por la
  izquierda, NFC por la derecha, siete columnas (Comodín, Divisional, Final, Super Bowl…), casco en círculo blanco y
  abreviatura, el 1 con «Descansa», ganador pintado con su color, campeón bajo el Super Bowl; en claro (como la
  app) y oscuro (como la C). Espera elección.
- **ELEGIDO 18 dic 2026, 17:23 CDMX: D oscuro**, con D1 historia 1080 × 1920 y D2–D5 tal cual. **Construido:**
  `apps/sitio/app/simulador/nfl/Historia.tsx` (Satori) servida en `/simulador/nfl/imagen?e=…&f=historia` (~3 s la
  primera vez, 356 KB, caché de 10 min); en la web, «Historia para Instagram» en el panel de Compartir
  (`CompartirHistoria.tsx`: baja el PNG y lo da a la hoja del teléfono como archivo; sin esa opción, abre la imagen);
  página `/simulador/nfl/historia?e=…` (sin indexar) con la imagen y «Compartir imagen»; en la app, el botón
  «Historia para Instagram» sobre «La llave» y «Mi equipo» abre esa página en la hoja de Safari (`abrirHistoria`,
  expo-web-browser, ya en la compilación). Probado a 390 px en el navegador: la imagen, la página y el panel; el
  Chromium sin pantalla no tiene hoja de compartir, así que ahí abrió la imagen (lo esperado). Sin probar: la hoja de
  compartir de un teléfono de verdad con Instagram, y la pantalla de la app (solo revisión de tipos). Pendiente:
  `expo-sharing` en la próxima compilación de tiendas para mandar el PNG directo desde la app.

- **18 dic 2026, 17:39 CDMX · dos arreglos que pidió Braulio.** (1) En la web en un teléfono la llave
  se deslizaba de lado y se veía cortada: debajo de 760 px ya no se desliza; AFC y NFC van lado a
  lado, ronda por ronda (Comodines, Divisional, Campeonato) y el Super Bowl con el campeón abajo.
  (2) La app solo enseñaba la siembra de una conferencia y no dejaba elegir la llave: ahora lleva
  `LlaveCompleta` (Piezas.tsx) con el mismo acomodo que la web en el teléfono; tocar un equipo lo
  hace avanzar y tocarlo otra vez regresa al favorito (`tocarCruce`, lo mismo que la web y el
  enlace). El selector AFC/NFC bajó a la tabla. No pasó por artefacto: es la misma llave de la web
  (variante B, ya elegida) acomodada al ancho del teléfono. Probado a 390 px en el navegador (web y
  app con datos reales del simulador); sin probar en el teléfono.
- **18 dic 2026, 17:47 CDMX · «Ya cabe pero no se entiende».** Artefacto 76
  (`docs/etapa-6/76-llave-telefono.html`, https://claude.ai/artifact/7EpnHwJzgREGjP9QxFFRbT): A Paso
  a paso (una ronda a la vez con la fila de Partidos) / B Árbol por conferencia (AFC o NFC, líneas
  del color del equipo, Super Bowl abajo) / C Árbol vertical (recomendada: AFC cae al Super Bowl al
  centro y la NFC sube; la historia de Instagram girada). D1–D4: igual en app y web en el teléfono,
  la computadora se queda con 7 columnas, tocar no cambia, viaja por OTA.
- **ELEGIDA 18 dic 2026, 17:58 CDMX: C · Árbol vertical** («La C está bien»). **Construida:**
  `origenesLlave` en reglas/simulador-nfl.ts (de qué cruce llega cada equipo, con su prueba);
  web `LlaveVertical.tsx` (debajo de 760 px sustituye a las 7 columnas; líneas medidas en el
  navegador) y app `src/simulador/LlaveVertical.tsx` (líneas con onLayout en fila → cruce →
  equipo), que sustituye a la llave de dos columnas de la tarde. Probadas a 390 px con datos reales,
  tocando Browns: la re-siembra lo manda contra Bills y la línea naranja lo sigue. Sin probar en el
  teléfono.

### Simulador de la Champions · paso 5, construido (18–19 dic 2026)

- **18 dic 2026: Braulio da por válido el paso 4 y pide empezar el paso 5** («Da por válido el paso
  cuatro, y empieza por el paso cinco»), la Champions primero.
- **Reglas** (`packages/reglas/src/simulador-futbol.ts`, 7 pruebas con la Champions 2025-26 cortada
  tras 108 partidos): cada partido que falta se decide tú → tu quiniela → favorito del proveedor
  (o Fuerza 23); los goles de la quiniela solo si cuadran con el resultado, si no 1-0 / 1-1 / 0-1
  marcados como supuestos. Tabla con `tablaFutbol`, llave con `llaveChampions`. ⇄ invierte el
  sorteo del bloque del playoff; si la UEFA ya publicó cruces, manda su sorteo y el ⇄ se apaga.
  La serie la gana quien elijas o, si no, el de más Fuerza 23. Enlace `?e=<partidos>.<sorteo>.<llave>`.
- **Web** `/simulador/champions` (main 839b9ba): partidos por jornada (fila A con la E al centro), la
  tabla de 36 con las rayas del 8.º y del 24.º, el playoff A «Parejas con ⇄» y la llave en árbol
  vertical (76 C) también en la computadora. La portada `/simulador` enseña a los seis favoritos.
- **App** (main 7a2ea2f): `simulador/champions` con las mismas piezas en RN (`PiezasFutbol.tsx`),
  llena con tu quiniela (un enlace ajeno manda sobre ella) y entrada en la pestaña Liga de la
  Champions con tu favorito (o el del torneo) y su probabilidad de ser campeón. Textos en es/en.
- **Historia de Instagram y vista previa** (main 21afe4a): misma variante D oscuro que la NFL, llave
  tradicional (mitad de arriba a la izquierda, de abajo a la derecha, final y campeón al centro);
  tarjeta de 1200 × 630 con el campeón para el enlace. Botón en la web y en la app
  (Compartir → Historia para Instagram · La llave).
- **Probado** a 390 px: web con datos reales (sin desborde, 14 líneas de la llave, `?e=E.1` tras
  tocar E y ⇄) y app en el arnés (pantalla, tabla, playoff y llave). OTA preview 01a28c36.
  **Sin probar en el teléfono**; production solo con el OK de Braulio.

### Simulador de la Liga MX · paso 5, construido (21 dic 2026)

- **21 dic 2026, 10:30 CDMX: «Listo, empecemos con el simulador de liguilla».** Mismo diseño elegido
  el 16 dic (artefacto 68: fila A, Liguilla A «Se reordena»), sin artefacto nuevo.
- **Reglas** (`resolverLigaMx` en simulador-futbol.ts, 4 pruebas con el torneo real más reciente
  cortado tras la J9): tabla de 18 con los desempates de la Liga MX; cuartos 1–8, 2–7, 3–6, 4–5;
  semis con re-siembra (`reorden` dice cómo quedaron); cada serie la eliges tú o, si no, el de más
  Fuerza 23. Sin sorteo. Enlace con claves por liga (`CLAVES_LIGUILLA`); el `?e=` acepta hasta 400
  caracteres porque la Liga MX trae 153 pendientes.
- **Web** `/simulador/liga-mx` (main f8f858e): 17 jornadas en chips, tabla general con la raya del
  8.º, Liguilla A (cuartos, «Se reordena: 1.º contra 5.º · 2.º contra 3.º», semis, final con
  «Prórroga y penales» y campeón), historia de Instagram D oscuro por rondas (la Liguilla no es una
  llave fija) y vista previa del enlace. Tarjeta viva en `/simulador` y las tres rutas en el sitemap.
- **App** (main 7f8c56b): `simulador/liga-mx` con las mismas piezas y tu quiniela; entrada en la
  pestaña Liga de la Liga MX. OTA preview 01a2997a.
- **Probado** a 390 px con datos reales (web: sin desborde; tocar al 8.º en cuartos y una E cambia
  el enlace a `?e=E..b` y la frase a «2.º contra 8.º · 3.º contra 5.º»; app en el arnés). **Sin
  probar en el teléfono.** Desempates de la Liga MX 2027 y que siga sin Play-In: sin verificar con
  un comunicado de la liga.
- **21 dic 2026, 13:20 CDMX: Braulio validó («Listo») y eligió «Sí, a producción».** OTA production
  2.1.0 01a29a0e y 2.0.0 01a29a10 se armaron sobre e8f1314 y PISARON lo que marketing (683e859) y
  Live Activities (05246fa) ya habían publicado con OK de Braulio esa misma tarde. Corregido a los
  minutos: OTA production desde main 91d7da4 (todo junto): 2.1.0 01a29a12 y 2.0.0 01a29a14.
  Lección: antes de una OTA selectiva, revisar `eas update:list --branch production`.

## 11. Páginas web de Último en pie y Fantasy por liga

Pedido por Braulio el 14 de diciembre de 2026: páginas en jaffett23.com para Último en pie y para
Fantasy de cada liga, como las de quiniela (`/quiniela-*`). Paso 2, el artefacto:
`66-paginas-uep-fantasy.html` (https://claude.ai/artifact/TiTRFwfNxMJuEnmcyhNQuD).

- Diez páginas: Último en pie en NFL, Liga MX, LaLiga, Premier y Serie A (la Champions no tiene);
  Fantasy en Liga MX, LaLiga, Premier, Serie A y Champions (la NFL no tiene).
- Cuatro piezas con tres variantes, con datos reales de la Premier (J16 y puntos de la J15):
  1. Último en pie: A Elige uno (recomendada) · B Tu camino · C El semáforo.
  2. Fantasy: A Arma tu once · B El mercado · C El once de la jornada (recomendada).
  3. Cómo se juega: A Cuatro fichas (recomendada) · B Una línea · C Cinco jornadas de alguien.
  4. Cómo se llega: A Pestañas por juego (recomendada) · B La tarjeta de la liga · C Juego primero.
- Por validar, D1–D8: qué páginas, direcciones (`/ultimo-en-pie-<liga>`, `/fantasy-<liga>`; «survivor»
  en la descripción, volumen de búsqueda sin verificar), de práctica en el navegador, probabilidad
  (proveedor en futbol, Fuerza 23 en la NFL, nunca la línea), Fantasy de práctica con 11 y 150,
  nada sobre personas (31 perfiles), dos lecturas públicas nuevas (`uep_publica`, `fantasy_publica`;
  número libre al construir, la 073 está apartada) y corregir «3 juegos» de la portada (falta Fantasy).
- Sin código del sitio hasta que Braulio elija.

### Lo elegido (14 de diciembre de 2026, 17:27 CDMX)

- **Último en pie: A · Elige uno. Fantasy: C · El once de la jornada. Cómo se juega: A · Cuatro
  fichas. Cómo se llega: A · Pestañas por juego.**
- D1–D8 validadas tal cual: las diez páginas desde el día uno (Liga MX y Champions con cuenta
  regresiva y armado con los precios ya cargados), «survivor» en la descripción, de práctica,
  proveedor en futbol y Fuerza 23 en la NFL, Fantasy de práctica con 11 y 150, nada sobre
  personas (Pronos sí en Último en pie, con su partido empezado), dos lecturas públicas nuevas,
  y la franja de la portada pasa a «Quiniela, Último en pie y Fantasy».

### Paso 3 · la base (075)

`supabase/migrations/075_paginas_uep_fantasy.sql`: `uep_publica(clave)` y `fantasy_publica(clave)`,
de solo lectura, para anon. Ensayo de 13 pruebas en `supabase/ensayos/075-paginas-uep-fantasy-ensayo.sql`.

- **Último en pie:** la jornada de `uep_jornada`, la edición, cada partido con su prenda y `prob`:
  del proveedor (`partido_detalle.datos->prediccion`) en futbol y de Fuerza 23 (la simulación de
  la 072) en la NFL. `partido_contexto` (la línea) no se lee. Pronos: el id de su equipo, solo
  con su partido empezado.
- **Fantasy:** precios de la edición vigente en forma compacta `[id, nombre, posición, equipo,
  precio, puntos, estado]`, los equipos aparte, presupuesto y tope de la regla, la jornada
  abierta con su cierre y la **referencia**: la última jornada que contó y terminó, de la
  edición si ya jugó alguna; si no, la última de la liga (Liga MX: J17 del Apertura 2026, con
  `de_esta_edicion: false`).
- Comprobado en solo lectura contra producción (los cuerpos como consultas, 14 dic ~23:55 UTC):
  NFL Semana 14 con 15 partidos (1 con Fuerza 23: el resto ya se jugó) y la elección de Pronos
  visible por partido empezado; futbol sin probabilidades todavía para la jornada que viene (el
  proveedor no las ha publicado). Fantasy: Liga MX 557 jugadores (28.7 KB), LaLiga 611, Premier
  544 (Lewis-Potter 23 · 12 pts en la J15), Serie A 667, Champions 965 (49.3 KB; J7 cierra el
  19 ene). Sintaxis e idempotencia probadas en un Postgres 16 local. Sin aplicar: la aplica
  Braulio en el SQL Editor.

### Paso 4 · las páginas (14 de diciembre de 2026)

- **Rutas:** `/ultimo-en-pie-{liga}` (NFL, Liga MX, LaLiga, Premier, Serie A) y `/fantasy-{liga}`
  (Liga MX, LaLiga, Premier, Serie A, Champions), dentro de la misma ruta `app/[liga]` que las
  quinielas (`lib/juegos-publicos.ts`, 16 páginas fijas, `dynamicParams = false`). La Champions
  no tiene Último en pie y la NFL no tiene Fantasy: esas direcciones dan 404 y sus pestañas no salen.
- **Títulos:** «Último en pie Premier League» y «Fantasy de la Premier League» (no el nombre
  oficial «Fantasy Premier League», que es un producto de la liga).
- **Último en pie · A «Elige uno»** (`ElegirUno.tsx`): la jornada de la base (`uep_publica`), la
  probabilidad del proveedor o Fuerza 23 en la NFL, rotulada; la elección de Pronos solo cuando su
  partido empezó; la práctica se guarda en el navegador, sin cuenta.
- **Fantasy · C «El once de la jornada»** (`OnceJornada.tsx`, regla pura `lib/once-jornada.ts` con
  pruebas): el mejor once de la jornada de referencia con los precios de la edición, el capitán
  dobla, tope de 3 por equipo y formación válida; si no cabe en 150, se dice cuánto se pasa y se
  puede cambiar a cualquiera desde la hoja.
- **Pestañas por juego** arriba de las tres páginas de una liga, **«Así se juega» en cuatro fichas**,
  sitemap con **24 direcciones** (las 16 de juego, /simulador, /simulador/nfl y las legales) y la
  portada dice «3 juegos · Quiniela, Último en pie y Fantasy».
- **Probado** en el navegador a 390 px y a 1280 px contra la base real: las diez páginas (200), la
  de Champions sin Último en pie (404), la hoja de cambio de Fantasy, la elección en Último en pie,
  la fila de 5 medios de la Liga MX (se encogía mal: arreglado) y la barra de tiendas. 42 pruebas
  del sitio y `tsc` en verde. No probado: un teléfono real.
- **VALIDADO** por Braulio el 15 de diciembre de 2026, 13:58 CDMX («Listo, todo bien»). Search
  Console leyó el sitemap ese día: correcto, 24 páginas descubiertas.

## 12. Tablero del panel

Pedido por Braulio el 14 de diciembre de 2026: un tablero en el panel con los diez datos más
importantes (registradas, activas…). Paso 1, el artefacto: `67-panel-tablero.html`
(https://claude.ai/artifact/W1Drup7vrT3ik8BhDkxuPb), con cifras reales de producción leídas en
solo lectura el 14 dic a las 23:45 UTC.

- Los diez datos: registradas (v1, nuevas, país), activas hoy, activas en 7 días, activas en 30
  días (con adherencia), vuelven (retención semana a semana), predicciones en 7 días, llenaron la
  quiniela, grupos, juegos (Último en pie y Fantasy) y con avisos (por plataforma).
- Variantes: A · Diez tarjetas (recomendada) · B · La semana · C · El embudo.
- Por validar, D1–D6: qué cuenta como activa (señales de hoy + tabla de visitas por día en una
  migración propia, la siguiente libre), a quién se cuenta (sin Pronos, internas, revisión ni
  borrados), dónde vive (/panel/tablero primero en el menú; la entrada sigue en la Bandeja),
  contra qué se compara (7 días antes, en número), el día de Ciudad de México y una sola función
  `admin_tablero()` detrás de `admin_ok()`, calculada en vivo.
- Sin código hasta que Braulio elija.

### Lo elegido (15 de diciembre de 2026, 13:56 CDMX)

- **A · Diez tarjetas**, con D1–D6 como se recomendaron: activa = abrió la app o jugó ese día
  (tabla de visitas nueva + las señales que ya había), sin Pronos, internas, revisión ni borrados,
  «Tablero» primero en el menú en `/panel/tablero` (la entrada sigue en la Bandeja), cambio contra
  los 7 días anteriores en número, días de Ciudad de México y una sola lectura en vivo.

### Cómo quedó hecho

- **Base, 076** (`supabase/migrations/076_tablero_panel.sql`): tabla `visitas` (una fila por
  persona y día de CDMX, plataforma y hora de la primera apertura; RLS sin políticas, nadie la toca
  directo; 90 días: cada quien borra las suyas viejas al anotar la nueva), `registrar_visita(p)`
  para authenticated y `admin_tablero()` detrás de `admin_ok()`. Ensayo de 13 pruebas en
  `supabase/ensayos/076-tablero-panel-ensayo.sql`: 13/13 en un Postgres 16 local con 001–076, y
  la migración corre dos veces sin error. La consulta del tablero se probó en solo lectura contra
  producción (28 registradas, 6 activas en la semana, 78 predicciones).
- **App:** `src/sesion/visita.ts` anota la visita al abrir y al volver (como mucho una llamada por
  hora; un fallo se calla). Viaja por OTA, sin compilación.
- **Panel:** `app/panel/(dentro)/tablero/` (página + `Vista.tsx`), las cuentas en
  `lib/panel-tablero.ts` con 6 pruebas y los textos en `lib/panel-textos.ts` (`TABLERO`). Probado
  en el navegador a 390 px y a 1440 px con las cifras reales (sin desborde; el globo de cada
  barrita se ancla al borde en las primeras y últimas).
- **Aviso de privacidad v5** (cambio menor, sin reaceptar): una fila nueva, «Los días en que abres
  la app», y su plazo de 90 días, en español y en inglés.
- No probado: la página real con sesión de admin y segundo factor (necesita la 076 aplicada) ni la
  visita desde un teléfono.
- **076 aplicada** por Braulio el 16 de diciembre de 2026; ensayo en producción 13/13. Verificado:
  `visitas` con RLS y sin permisos directos, anon no ejecuta ninguna de las dos funciones. OTA
  `preview` 2.1.0 `3da07901` con la visita (el paquete lleva la dirección de la base y la
  llamada). La app web de /app ya la lleva desde el despliegue del sitio.
- **OTA a producción** el 16 de diciembre de 2026 (OK de Braulio, 12:44 CDMX): 2.1.0 `baa019b0` y
  2.0.0 `ea2185f2` (con `VERSION_APP=2.0.0` en la línea de la orden). Los dos paquetes llevan la
  dirección de la base y la llamada a `registrar_visita`. Desde ese día «Activas» cuenta también a
  quien solo abre la app.
- **VALIDADO** por Braulio el 18 de diciembre de 2026, 14:47 CDMX («Se ve todo muy bien»), con
  su sesión real en /panel/tablero. Las visitas se cuentan desde el 17 de diciembre. Tema cerrado.

## 13. Seis mejoras del panel (pedido 18 dic 2026)

Pedido de Braulio el 18 de diciembre de 2026 a las 14:52 de Ciudad de México: de mi lista de tres, aplicar
el **resumen diario por correo** y las **tarjetas del tablero que llevan al detalle**; más las suyas: la
**Bandeja como campana**, **Cuentas que se puedan recorrer** (no solo buscar), **editar y agregar piezas en
la Tienda con vista previa** y **calcular lo que gasta Pronos en tokens**.

Artefacto: `docs/etapa-6/69-panel-seis-mejoras.html` (https://claude.ai/artifact/4GQmRriJspvT27eFeJVpNd).
Tres variantes por pieza, con la recomendada marcada:

| Pieza | A | B | C | Recomiendo |
|---|---|---|---|---|
| Campana | El cajón | El globo | La franja | B |
| Cuentas | La tabla | Las tarjetas | A a la Z | A |
| Tarjetas del tablero | El cajón | Su página | Cuentas filtrada | C |
| Correo de las 8:00 | La carta | El tablero chico | Solo si hay algo | A |
| Taller de la tienda | Ficha con vista previa | El taller | La vitrina | A |
| Consumo de Pronos | En Salud | En el tablero | Sección propia | A |

Diez decisiones propuestas (D1–D10, detalle en el artefacto): la campana junta Bandeja e incidencias; el
panel abre en el Tablero y la Bandeja pasa a `/panel/bandeja`; «última vez» = visitas (076) y antes la señal
más reciente; mapa de qué lista abre cada tarjeta; correo diario 8:00 CDMX a las cuentas con rol de
administración, solo cifras y el usuario de un caso; pieza nueva por **recolor** ahora y **dibujo propio**
(SVG saneado con ancla) después, siempre naciendo apagada; editables nombre es/en, rareza, precio, orden y
venta (no ranura ni clave); una OTA para que la app lea piezas de la base; Pronos guarda `usage` por llamada
en tabla propia (siguiente migración libre, hoy 078) con precios en `config`; presupuesto de 10 USD al mes
que al 100 % calla la voz (plantilla) hasta el día 1.

Hallazgo: hoy no se guarda ningún token de Pronos (`pronos-voz.ts` descarta `usage`). En los 30 días al
18 dic hubo ~98 llamadas de razones (167 razones) más resúmenes; estimación sin medir: 1 a 5 USD al mes.

### Lo elegido (18 dic 2026, 16:46 CDMX)

| Pieza | Elegida |
|---|---|
| Campana | **B · El globo** |
| Cuentas | **B · Las tarjetas**, con su Blobatar |
| Tarjetas del tablero | **A · El cajón**, sin quitar las gráficas que ya tienen las tarjetas |
| Correo de las 8:00 | **B · El tablero chico** |
| Taller de la tienda | **A · Ficha con vista previa**, y que se pueda **subir un archivo** con el dibujo de la pieza |
| Consumo de Pronos | **A · En Salud** |

- D1 Las dos cosas en una campana. D2 Abrir en el Tablero. D3 Así. D4 Este mapa.
- D5 **Solo a Braulio**, a `braulio.rl@jaffett23.com` (no a todas las cuentas con rol). La dirección vive en
  `config`, no en el código.
- D6 Recolor **y** cargar un archivo externo, los dos desde el principio.
- D7 Así. D8 En una sola OTA con lo demás. D9 La tabla propia, en la siguiente migración libre (078).
- D10 **20 dólares al mes**, y la voz se calla al llegar.

**Estado:** construido el 18 de diciembre de 2026; espera que Braulio aplique la 078 y lo pruebe.

### Cómo quedó hecho (18 dic 2026)

| Pieza | Dónde |
|---|---|
| 1 · Campana (B, globo) | `app/panel/(dentro)/Campana.tsx` en el layout, lee `admin_campana()`; casos en magenta (vencen a las 48 h), Salud y Pronos ≥80 % en ámbar; Escape o tocar fuera la cierra. La Bandeja vive en `/panel/bandeja`; `/panel` abre el Tablero y `/panel?caso=…` sigue llegando a su caso (D2). Sale del menú. |
| 2 · Cuentas (B, tarjetas) | `cuentas/page.tsx` con `admin_lista_cuentas` (48 por página, doce filtros con su conteo, orden, búsqueda por usuario o correo); el Blobatar con `blobatarSvg` y las piezas del panel; la ficha y suspender/reactivar sin cambio. |
| 3 · Tarjetas (A, cajón) | Cada tarjeta del Tablero es un enlace `?cajon=clave` (mapa D4 en `CAJON`, Juegos con pestaña Fantasy, Grupos va a su página); el cajón lista a las personas y abre Cuentas con el mismo filtro. Las gráficas se quedan. |
| 4 · Correo (B, tablero chico) | `lib/panel-correo.ts` (puro, con prueba) y `/api/cron/resumen`, cron `0 14 * * *` (8:00 CDMX). Solo a `config.resumen_correo` (braulio.rl@jaffett23.com), una vez al día (`resumen_marcar`), por Resend. `?probar=1` lo arma sin mandarlo. |
| 5 · Tienda (A, ficha con vista previa) | `tienda/Taller.tsx`: crear (recolor de una pieza del código con sus colores, o SVG subido con capa y ancla) y editar (nombre es/en, rareza, orden; colores y dibujo solo mientras nadie la tenga). Vista previa en tres Blobatares y en tamaño de lista. Nace apagada. Plantilla descargable: su capa «referencia» se tira al subir. |
| 6 · Pronos (A, en Salud) | Tarjeta con gasto/tope, 30 días, por uso y últimas llamadas (`admin_pronos_consumo`). La ingesta pregunta `pronos_presupuesto` antes de cada llamada y anota `r.usage` con `pronos_anotar_consumo`; al tope, plantilla. |
| App (D8) | `ui/piezas.ts` pide `piezas_extra()` una vez (30 min) y el Blobatar las dibuja; la tienda y el monedero usan el nombre de la base. Va en una sola OTA. |

**Seguridad del SVG subido:** se lee en el servidor con tope de 64 KB, se sanea con lista cerrada (`sanearSvg`: sin scripts, imágenes, enlaces, estilos ni `on*`), se vuelve a sanear al dibujar (app y panel) y la base lo frena con su propio candado (078).

**Probado** a 390 px y 1280 px contra una copia local con 001–078 y 14 cuentas de prueba: sin desbordes ni errores de consola; crear un recolor y un SVG (con `<script>`, `onclick` e `<image>`, que se tiraron), editar nombre/ancla y una pieza del código, «nada que cambiar»; el correo armado con datos de la copia; la tienda de la app (exportada a web) con las dos piezas nuevas. **Sin probar:** el envío real por Resend y el iPhone.

## 14. Marketing de lanzamiento (T3)

Pedido por Braulio el 18 de diciembre de 2026: una estrategia por fases semanales para el mayor
número de descargas, sin esperar a que Android salga a producción pero sin perder el arranque de
la Liga MX (J1, viernes 8 de enero) ni el Super Bowl LXI (domingo 14 de febrero). Retoma el chat
de marketing de la v1 (26 oct – 7 nov 2026, rama `claude/happy-newton-j7pv3i` del repo de la v1).

- **Paso 1 · plan:** `70-marketing-plan.html` (https://claude.ai/artifact/ERuuE6kJatsQbzLsfNYPwf).
  Nueve semanas (21 dic – 21 feb) en cinco fases. Tres variantes de concepto (A «¿Le ganas a
  Pronos?», **B «La quiniela de tu banda»** recomendada, C «Tres juegos, una temporada» solo para
  la semana del Clausura), tres de inversión (A orgánico, **B ≈ 8,000 MXN de pauta de prueba**
  recomendada, C ≈ 25,000) y tres de cómo enseña Pronos su marcador sin romper la regla de que
  se ve al empezar el partido (**A: reta sin revelar y revela al silbatazo**, recomendada).
  Corre con supuestos marcados porque las 14 preguntas del brief siguen abiertas.
- **Semana 1:** `71-marketing-semana-1.html` (https://claude.ai/artifact/6nAkRBW1DDUx4qM6LLcmHh):
  tareas por día con dueño y tiempo, y los textos, guiones y prompts listos para copiar.
- Cinco cambios de producto que pide el plan, cada uno con su paso (y artefacto de tres
  variantes si es pantalla): origen de la visita (`?r=`), enlace de invitación (la tabla
  `referidos` existe sin usar), `/organiza`, tarjeta «Mi jornada» y kit de fiesta del Super Bowl.
- **Espera la validación de Braulio** (variantes y supuestos) antes del paso 2.

### Respuestas de Braulio (18 de diciembre de 2026, 16:20 CDMX) · versión 2 del plan

- **Concepto:** A da el tono y el remate semanal («Pronos vs ustedes»); los tres conceptos rotan
  (A S1–S2, C S3, B S4, C S5, B S6) y el corte del lunes 25 de enero elige al ganador.
- **Inversión:** 2,000 MXN en total hasta el 15 de febrero, **solo cuando Android esté en
  producción** (1,000 Liga MX y 1,000 Super Bowl). Si no hay producción el 7 de febrero, se decide
  si van solo a iPhone o se guardan.
- **Pronos antes del partido:** combinación de A y B. Antes, reta y a lo mucho dice a quién le va;
  su marcador sale al silbatazo o en el remate de los partidos ya jugados. La regla de la app no
  cambia.
- **Red directa:** cero. La captación sale de siete canales públicos (Página de Facebook, grupos de
  aficionados, simuladores, páginas por liga, los que ya juegan, microcreadores por intercambio y la
  pauta). La prueba cerrada ya tiene la 2.1.0 (21) desde el 9 de diciembre con 16 instalados y 11
  activos al mes (capturas de Play Console del 18 dic): la semana 1 busca actividad y comentarios.
- **Invitar con Chispas: sí.** Se construye con su paso (monto, candados, reglas y privacidad).
- **A cuadro: no.** Pronos usa la ficha de Claudini23 de la v1 (`marca/claudini/FICHA.md`, leída
  con permiso de Braulio): mismo ADN, misma voz, otro nombre puesto en CapCut. No hay banco de
  clips: se genera en S2.
- **Metas fijas por semana** con semáforo, corte cada lunes a las 10:00 y recalibración el 11 y 25
  de enero y el 8 de febrero (sección «Metas» del 70). 31 → 250 cuentas y 4 → 80 activos.
- Pendiente de Braulio: el sí a la tarea programada del corte de los lunes.

### Respuestas de Braulio (18 de diciembre de 2026, 16:35 CDMX)

- **Corte semanal: sí.** Tarea programada «Corte semanal de marketing», cada lunes a las 9:33
  CDMX desde el 21 de diciembre; deja `semana-NN.md` en `/mnt/project-files/marketing/cortes/` y
  pide las capturas. Se propone borrarla después del 22 de febrero.
- **Grupos de aficionados:** Braulio se une con su cuenta personal.
- **Invitar con Chispas: 20 por invitado, tope de 200 al mes** (diez invitados pagados).
- **WhatsApp Business** (ya existe, sin uso) entra como canal con estrategia propia, en tres capas:
  Canal (sin datos personales, desde S1), cuenta con bienvenida y etiquetas, y difusión solo a
  quien escribió. Las dos últimas esperan a que el aviso de privacidad nombre a WhatsApp (Meta).
- **Pronos no sale en todos los videos:** la semana tipo lleva dos con él (remate del lunes y
  concepto del viernes) y dos sin él (informativo del martes y tendencia del jueves).

### Plan VALIDADO (18 de diciembre de 2026, 17:25 CDMX)

- Braulio valida el plan (artefacto 70) y la semana 1 (artefacto 71), y pide el corte y arrancar
  la semana 1.
- Confirma que **Último en pie y Fantasy funcionan en su Android** (la tarea «Ya» de la semana 1).
- **Corte cero** hecho el mismo día (`/mnt/project-files/marketing/cortes/semana-00.md`), semana
  sáb 12 – vie 18 dic, sin Pronos ni las cuentas `revision_tiendas` y `brauliorobles23prueb`:
  28 cuentas reales, 0 nuevas, **4 activos** (3 sin Braulio), 117 predicciones nuevas, 2 grupos
  con 5 o más. Las tres semanas anteriores: 2 → 4 → 4 activos. La meta de 250 cuentas se mide
  sobre las 28 reales.

### Semana 1 · paso 1 de los tres cambios de producto (18 de diciembre de 2026)

Escritos y en espera de validación; nada construido:

- **Cambio 1 · origen de las visitas:** `73-origen-visitas-paso-1.md`, D1–D9. Contar sin identificar
  (como la 065 de la v1), `?r=` en todas las páginas públicas, una visita por origen y día, alta
  una vez por cuenta, campaña en la App Store (`pt`/`ct`, falta el número de proveedor) y en Play
  (UTM). Migración 079.
- **Cambio 2 · aviso de la prueba de Android:** artefacto `74-aviso-android.html`
  (https://claude.ai/artifact/Nxk5kFc6JrcJYMczNKdFDc), A franja en Inicio (recomendada) / B hoja al
  abrir / C pastilla en la cabecera, una hoja de tres pasos común, D1–D7. Requisito de Braulio: un
  Grupo de Google como lista de verificadores de la pista «alpha».
- **Cambio 6 · WhatsApp en el aviso de privacidad:** `75-whatsapp-aviso-paso-1.md`, D1–D6, texto en
  español e inglés; incluye la cookie `jf_origen` del cambio 1 en la sección 7. Recomendado como
  cambio menor (v6).

## 15. El enlace de un grupo y los avisos al abrir (18 de diciembre de 2026)

Pedido de Braulio (17:47 CDMX): «compartir un grupo con un enlace que los lleve directo a la app
(o a descargarla) y al grupo». Es el «enlace de invitación» que `docs/ESTADO.md` tenía como
decisión abierta y uno de los cambios del plan de marketing (§14).

- **Artefacto 77** (`77-enlace-de-grupo.html`, numerado 76 al principio y renumerado porque el simulador ya usaba el 76, https://claude.ai/artifact/PH339GSBRzpEgV9Zqcjsov):
  A tarjeta de vidrio, **B boleto** y C directo con QR. **Braulio eligió B** (17:56 CDMX).
- **El enlace:** `jaffett23.com/g/<código>`. Va por código y no por id: en un grupo privado el
  código ya es la llave. `packages/reglas/src/enlace-grupo.ts` (con prueba) limpia el código,
  arma el enlace y el esquema, y da la sigla (que ya no parte un emoji a la mitad).
- **La página** (`apps/sitio/app/g/[codigo]/`): cartel magenta con el nombre, boleto con el código
  y «Copiar». Botones por aparato (`botonesDeGrupo` en `lib/app-destino.ts`): iPhone, «Abrir en la
  app» (`jaffett23://g/<código>`) y la App Store; Android sin Play, la app web al grupo y abrir la
  app aparte; computadora, la app web al grupo. Tarjeta de WhatsApp en `/g/<código>/imagen`.
  No se indexa. Grupo archivado o código malo: «Ese grupo ya no existe».
- **La base (079, `grupo_por_enlace`)**, anon: nombre, liga, juego, temporada, cuántos, lleno,
  vidas de UeP, imagen aprobada y portada. Nunca personas ni el id. Ensayo en producción 8/8
  (deshecho); aplicada por Claude el 19 dic ~00:05 UTC.
- **La app** (OTA): la ruta `g/[codigo]` abre Grupos con la hoja «Entrar con código» ya llena;
  sin sesión guarda el código 24 h y la hoja sale al entrar o registrarse. Compartir manda el
  enlace («Entra a mi grupo de Jaffett23 X: https://jaffett23.com/g/…»).
- **Para la próxima compilación** (ya en `app.json`): `associatedDomains`
  (`applinks:jaffett23.com`) e `intentFilters` con `autoVerify` para `/g/`. El sitio ya sirve
  `/.well-known/apple-app-site-association` (Team ID 7Q4P7USD7V, solo `/g/*`) y
  `/.well-known/assetlinks.json` (vacío hasta poner en `lib/asociacion.ts` la huella SHA-256 de
  la firma de apps de Play Console). EAS sincroniza la capacidad Associated Domains al compilar.
- **Avisos al abrir:** Braulio pidió pedir las notificaciones desde la primera vez que se abre la
  app. No necesita compilación, así que va por OTA (Braulio, 17:56 CDMX). La hoja propia sale
  sola en Inicio la primera vez en cada teléfono, con sesión (antes no hay a quién dar de alta);
  una sola vez. Con «Ahora no» sigue la regla de antes (se ofrece al guardar una quiniela).
- **Probado:** la página a 390 px en iPhone, Android y computadora, el grupo que no existe y la
  tarjeta de WhatsApp contra la base real; la app web a 390 px con sesión (hoja llena) y sin
  sesión (guarda, manda a entrar, y al volver la hoja sale sola). **Sin probar en teléfono:** el
  esquema desde Safari y desde el navegador de WhatsApp, y la hoja de avisos al abrir.
- **Producción (19 dic 2026, pedido de Braulio a las 19:00 CDMX del 18):** OTA `production` 2.1.0
  `0a3f6d35` y 2.0.0 `3e5916f5` (`VERSION_APP=2.0.0` en la línea de la orden). Cada una se armó
  **solo con el enlace y los avisos** encima de lo que ya tenía producción (2.1.0 sobre 55b7fe6,
  2.0.0 sobre b0e4405, en un árbol aparte), para no soltar lo del simulador que sigue esperando
  su visto bueno en `preview`. La siguiente OTA de producción desde `main` lo llevará todo.

### Aviso de Android: cómo se entra a la prueba (21 de diciembre de 2026, 10:57 CDMX)

- La pista «alpha» usa **listas de correo** (lista «Braulio», 36; «Amigus» 12 y «Prueba Braulio» 1 sin
  marcar) y Play no deja mezclarlas con un Grupo de Google. Braulio eligió **pedir el Gmail y
  agregarlo a mano** (tarjeta de decisión). La lista no se toca antes de la solicitud del 28.
- Artefacto 74 ajustado: paso 1 «Deja tu Gmail», paso 2 se enciende cuando Braulio marca la
  petición como agregada en el panel; D2, D4, D6 y D7 reescritas. El correo es dato nuevo: entra en
  el texto del documento 75 (secciones 2 y 5).
- Corte del lunes 21 (`/mnt/project-files/marketing/cortes/semana-00-lunes.md`): IG 7 seguidores,
  FB 1, TikTok 1, todo en cero; App Store ~8 impresiones/día, ~1 primera descarga por semana,
  referencia de web 0; Play 16 instalados, 0 adquisiciones; Search Console 1 clic en 3 meses.

### Semana 1 · los tres pasos 1, VALIDADOS (21 de diciembre de 2026, 11:23 CDMX)

- **74 · aviso de Android: variante A, franja en Inicio**, con la hoja de tres pasos (Gmail → «En
  lista» → acepta la prueba → instala). D2–D7 como dice el artefacto.
- **73 · origen de las visitas: D1 a D9, todas como se propusieron.** Falta solo el número de
  proveedor de App Store Connect en `APP_STORE_PROVEEDOR` (Vercel); sin él, la ficha sale sin campaña.
- **75 · aviso de privacidad: D1 a D6, todas como se propusieron**, con el ajuste de Messenger e
  Instagram en la sección 11. **D6 = cambio menor (v6)**: nadie reacepta. Tope de difusión: tres
  mensajes a la semana.
- La foto de perfil de todas las redes es **el 23 rosa sobre fondo blanco** (no Pronos), pedido a las
  11:20 CDMX; archivo en `/mnt/project-files/marketing/perfil/`.
- Los tres cambios comparten la migración **080** (la 079 es el enlace de grupo).

### Cómo quedó hecho (21 de diciembre de 2026)

- **080** (`supabase/migrations/080_origen_y_prueba_android.sql`): `conteo_origen` + `contar_origen`
  (visita: anon; alta: una vez por cuenta y con perfil de menos de una hora,
  `perfiles_privado.origen_contado`, no en `perfiles` como decía el 73: así no es público),
  `config.aviso_android = 'prueba'`, `prueba_android` (Gmail, tope de 3 cambios; otro correo vuelve a
  pendientes) con `aviso_android()`, `pedir_prueba_android()`, `admin_prueba_android()`,
  `admin_prueba_android_marcar()` y un disparador que vacía la tabla al pasar a `tienda`. Ensayo
  14/14 en Postgres local (`supabase/ensayos/080-…`). **Sin aplicar**: la corre Braulio.
- **Sitio**: `proxy.ts` cuenta `?r=` en `/app` y en las páginas públicas (solo pasan por el proxy
  si traen `?r=`), en segundo plano; la ficha de la App Store lleva `pt/ct` con `APP_STORE_PROVEEDOR`.
  `/app` en la web ahora se reescribe a `index.html` desde el proxy: con el rewrite de respaldo el
  proxy corría dos veces y la visita se contaba doble (visto en `next dev`). Panel › Android: las
  pendientes, «Copiar todos» y «Marcar agregados».
- **App**: `home/AvisoAndroid.tsx` (franja A + hoja de tres pasos), solo en la web de un teléfono
  Android; `crearPerfil` suma el alta con el origen de la cookie (web) o `directo` (app).
- **Legal v6** (menor): secciones 2, 3, 4, 5, 7 y la 11 nueva «Si nos escribes por WhatsApp,
  Messenger o Instagram».
- Probado: reglas 14 pruebas nuevas; proxy con `next dev` y una base falsa (iPhone con campaña,
  Android web, portada, cookie del mismo día, rastreador, origen sin forma, sin `?r=`); la franja y la
  hoja a 390 px con RPC simuladas (scrollWidth 390, sin errores); Panel › Android con datos simulados.
  Sin probar: el registro real con la cookie (necesita la 080 aplicada) y el navegador de Android.

### Producción, campaña de la App Store y lo elegido para las redes (21 de diciembre de 2026)

- **080 APLICADA** por Braulio (~18:15 UTC): verificación toda en `true`, ensayo 14 de 14.
- **OTA production** («Actualiza producción», 12:00 CDMX), selectiva: la base de producción (e8f1314)
  más solo los cambios de la app de 683e859, sin los simuladores de la Champions y la Liga MX ni el
  cambio de Live Activities (05246fa), que no tienen su OK. 2.1.0 grupo cad7a2b6, 2.0.0 grupo
  b487d02b. Producción ya no es igual a main.
- **Campaña de la App Store**: el proveedor (`pt`) está en Análisis › Adquisición › Campañas › +, no
  en Fuentes. `APP_STORE_PROVEEDOR` puesto en Vercel; comprobado: `/app` en un iPhone con origen
  manda a la ficha con `pt=…&ct=<origen>&mt=8`.
- **Foto de perfil**: la original (el 23 rosa sobre blanco), ninguna de las tres variantes.
  **Portada de Facebook**: C · Tres juegos.

### El video 1 cambia (21 de diciembre de 2026, 13:18 CDMX)

- Braulio: «no sirve que presentemos el cambio si casi nadie vio a Claudini; el cambio pasa
  desapercibido». Pide tres videos que presenten la utilidad de la app y sus beneficios.
- Artefacto 78 (`78-videos-utilidad.html`, https://claude.ai/artifact/AgVXNFfKupyLPgqc2x16zg):
  A «¿Tú llevas la quiniela de la familia?» (el organizador, recomendado), B «Así se vive un partido»
  (la pantalla bloqueada en vivo), C «Tres juegos, una app». Los tres sin escenas de Gemini y sin
  voz. Por decidir: D1 cuál va el miércoles 23, D2 sin voz, D3 el cambio de nombre solo en historia y
  bio, D4 nombres inventados en el chat de A.
- **ELEGIDO 21 dic, 13:35 CDMX: C «Tres juegos»**, en el orden Fantasy, Último en pie y quiniela, y
  abriendo con Pronos en la cancha que enseña el celular mientras la cámara se mete a la pantalla
  (clave de croma en CapCut, o corte con zoom). Mandó sus tres grabaciones. Recomendado para la voz:
  Pronos habla solo en sus dos escenas de Gemini, que se generan con voz y boca juntas; en medio van
  música y textos. Nunca dice «quiniela» ni «apuestas», para que el audio sirva en TikTok. Guion final
  en el artefacto 78 (#final); clips, maqueta y referencias en /mnt/project-files/marketing/video-c/.

## 16. Fantasy de la NFL (pedido 21 dic 2026)

Braulio lo puso entre los simuladores y el Fantasy de la Champions, y pidió subirlo a producción en
cuanto esté listo. Paso 1 en `79-fantasy-nfl-paso-1.md` (21 de diciembre de 2026): una edición de la
semana 17 al Super Bowl, playoffs con la mecánica de eliminatorias de la Champions (066), plantilla
de 9 + 3 con defensa por equipo, tabla de puntos PPR en enteros, las mismas tablas de Fantasy
generalizadas por deporte en la 081.

**Validado el 21 de diciembre de 2026 (17:56 CDMX), con cambios** (`79-fantasy-nfl-paso-1.md` §8): dos formatos (1 presupuesto,
el de futbol; 2 tradicional con draft en grupos de 4 o más, Pronos incluido), tabla de puntos de su
liga de ESPN (con decimales), banca de 7 + IR, Pronos juega en los dos. Por confirmar: la banca del
formato 1 (§9) y las reglas del formato 2, F1–F10 (§11).

## 17. Fantasy · tocar a alguien en la tabla (pedido 21 dic 2026)

Braulio (21 dic 2026, 13:40 CDMX): en Fantasy › una liga › Tabla, tocar a un usuario y que salga un
cuadro flotante con lo que lleva en puntos y su plantilla, **sin decir el jugador ni su equipo**:
solo los puntos de cada posición y cuáles le faltan. Artefacto `81-fantasy-plantilla-ajena.html`:
**A · Mini cancha** pegada a la fila (recomendada), **B · Por líneas** al centro con subtotales,
**C · Cara a cara** contra ti desde abajo. Decisiones propuestas D1–D9 en el artefacto (qué jornada,
lo que nunca sale, el capitán solo ya cerrado, en juego sin partido ni minuto, banca apagada, orden
por puntos dentro de la línea, tocarte a ti lleva a tu cancha, quién se toca, cómo se cierra).
Necesita una función de solo lectura nueva que **no devuelve ids de jugador** (migración propia,
número libre al construir; la 081 la toma el Fantasy de la NFL). **Espera elección de Braulio.**

### Lo elegido (21 de diciembre de 2026, 13:58 y 14:00 CDMX)

**A · Mini cancha.** D1–D9 de Braulio: **D1 la jornada en curso** (no depende del chip: entre
jornadas, la última que se jugó); D2, D4, D6 tal cual; D3 sí (la «C» con quien dobla, solo ya
cerrado); D5 sí (banca apagada; quien entra por un titular sin minutos sube al once con su posición);
D7 sí (tocarte a ti te lleva a Plantilla); **D8 todo el que salga en la tabla, en País y en Amigos**;
**D9 los tres cierres: la ✕, tocar fuera y deslizar hacia abajo.**

### Cómo quedó hecho (21 de diciembre de 2026)

- **082** `fantasy_jornada_de(p_usuario, p_temporada, p_jornada)`: solo `authenticated`, solo lectura.
  Por ficha devuelve `pos`, `puntos`, `estado` (`jugo`, `juega`, `falta`, `sin`) y `capitan`; **nunca
  ids, nombres, equipos, horas ni precios**. Lo que falta va sin puntos. Ensayo de 17 pruebas en
  Postgres local, dos pasadas de la migración (`supabase/ensayos/082-…`). **APLICADA por Braulio el
  21 dic 2026 (~20:14 UTC)**: en producción 16 de 17; la 16 falló por el ensayo (vaciaba solo
  `request.jwt.claim.sub` y en Supabase `auth.uid()` también lee `request.jwt.claims`). Comprobado
  aparte: sin sesión da `sin_sesion`, anon no la ejecuta, sin restos del ensayo. Ensayo corregido.
- App: `fantasy/CuadroJornada.tsx` (la cancha chica en un `Modal`, pegada a la fila medida con
  `measureInWindow`, arriba si cabe; pico hacia la fila; arrastre con `PanResponder`), el podio y
  las filas de `Tabla.tsx` tocables; `color.canchaChica`, `color.punteado` y `color.sombra` en `tema.ts`.
- Probado a 390 px con datos simulados: abrir desde el podio y desde una fila de abajo, la ✕, tocar
  fuera, deslizar, tocarte a ti (va a Plantilla), jornada en juego y cerrada. Sin probar en teléfono.

## 18. Ligas de Fantasy en Inicio: orden y contador (pedido 21 dic 2026, 14:02 CDMX)

Braulio: «Acomoda las ligas del fantasy por las que están jugando, a las que falta más para que
empiecen. Como en quinielas, ponle el contador de cuándo empieza el próximo partido.» No es pantalla
nueva (un chip más en la fila que ya existe, igual que «Cierra en» de las quinielas).

- Orden: `ordenarFantasy` en `packages/reglas/src/orden-cierre.ts` (con prueba): primero las que
  tienen un partido en juego, luego por su próximo partido, al final las que no tienen ninguno;
  empates en el orden del catálogo.
- Fila: «En juego» (el mismo punto que late de En vivo) y el contador en lima, «Empieza en …» o,
  con otro partido ya en juego, «Siguiente en …». Una sola lectura de `partidos` para todas las ligas
  (`useCalendarioFantasy`, cada minuto). Sin migración.

**En producción (21 dic 2026, ~14:20 CDMX, OK de Braulio):** la Mini cancha (§17) y el orden con
contador (§18), desde main 41365da: OTA production 2.1.0 `01a29a41` y 2.0.0 `01a29a43`
(`VERSION_APP=2.0.0`). Preview antes: `01a29a3b`.

### Video C publicado y la serie «cómo se juega» (21 de diciembre de 2026)

- 14:20 CDMX: Braulio pidió cortar los segundos 4–9, que dure la mitad y sin huecos sin voz. Versión
  final de 15.9 s: frases de la escena 1 sin silencios (golpes de zoom), acercamiento a 4×, y las tres
  frases de la escena 2 como voz en off sobre cada juego. 14:36: «se queda, lo publico de una vez».
- Siguiente: un video por juego que explique cómo se juega. Primero Fantasy con LaLiga (artefacto 84,
  `84-video-fantasy.html`, https://claude.ai/artifact/1p7J8Zo5han7jfeN3g38Aw). Su gancho pedía
  «contra la IA, o sea, yo, Pronos», pero Pronos no juega Fantasy (sin plantilla en ninguna liga):
  tarjeta de decisión entre «contra tu país y tus amigos» (recomendado) y construir antes a Pronos en
  Fantasy.

## 19. Pronos juega Fantasy · paso 1 (pedido 21 dic 2026)

- Braulio preguntó por qué Pronos no juega Fantasy y pidió empezar su paso 1 (LaLiga, Premier y
  Serie A primero, luego el resto). Paso 1 en `85-pronos-fantasy-paso-1.md`: por qué no juega hoy
  (`fantasy_guardar` rechaza `es_ia` y no hay modelo), los datos que hay (todo en la base, sin
  peticiones nuevas salvo lesiones opcionales), la medición contra la historia (J6–J16: un Pronos
  sencillo con 2 cambios saca 10–18 por jornada, el azar 12–15, la gente 27–49 en pocas plantillas)
  y D1–D10. Espera validación; sin código hasta entonces.
- 21 dic 2026, 17:37 CDMX, Braulio: **D1 LaLiga, Premier y Serie A** (Liga MX y Champions no entran
  por ahora), **D2–D7 tal cual**. D8 quedó en blanco; D9 y D10 sin respuesta: se le preguntaron.
- 21 dic 2026, 17:37 CDMX: D8 OK, D9 sí, D10 OK → paso 1 validado completo. **Paso 2 hecho**
  (doc 85 «Paso 2»): `reglas/src/pronos-fantasy.ts` + 15 pruebas. Medido J6–J16 con el conteo
  real: Pronos 32.5 · 19.9 · 17.9 (LaLiga · Premier · Serie A) contra 17.9 · 18.3 · 16.3 del azar:
  **no llega a la meta de D10** (2×). El azar del paso 1 contaba sin banca ni capitán (corregido).
  Las bajas del proveedor se guardan sin id de jugador: arreglarlo es lo que más puede subirlo.
  Se le preguntó a Braulio cómo seguir.
- 21 dic 2026, 17:58 CDMX: Braulio eligió **«Encender las tres así»** (sin esperar la meta de D10).
  Pasos 3 y 4 hechos: **084** (`fantasy_guardar_pronos` solo service_role, que entra a `fantasy_guardar`
  con todas sus validaciones y sin precio de cambio, o sea sin Coin; Pronos fijo en 150 y sin
  aumentos; `fantasy_pronos_pendientes` a 24 h; `fantasy_pronos_datos` sin línea del mercado;
  `config.fantasy.pronos` = laliga, premier, serie-a) y la ingesta `pronos-fantasy.ts` en cada pasada.
  Ensayo 14/14 en una copia local con los datos reales de las tres ligas; probado de punta a punta
  (arma las tres, no vuelve a tocar, y con plantilla anterior hace 2 cambios sin Coin). **D8 (su línea)
  no está**: no hay dónde enseñarla todavía; va con su artefacto cuando toque.

## 21. Usuarios nuevos: medir y dar ritmo (pedido 22 dic 2026)

Pedido de Braulio: quien no conoce la app «se pierde entre tantos botones y opciones» y falta un
ritmo que la abra poco a poco. Paso 1 (qué pasa hoy, propuesta y fuentes):
https://claude.ai/artifact/8WnkuoYiAjfzfPbbooX7FD

**Validado por Braulio el 22 dic 2026, 12:34 CDMX:**

- **D1 · Inicio que crece.** Inicio enseña tu juego y tu siguiente paso, y se abre por lo que la
  persona ya hizo, no por días. «Ver todo» siempre a la vista; las cinco pestañas no se mueven;
  quien ya juega empieza con todo abierto.
- **D2 · Preguntar juego y liga** al registrarse, en lugar de dar NFL y Liga MX a todos.
- **D3 · Los avisos se piden al abrir la app** (sigue §15) y, si los negó, **se vuelven a pedir en la
  primera jugada**. Dos cosas de hoy no lo cumplen: `push_ofrecer` (030) espera a que juegue dos
  jornadas después de «Ahora no», y si lo negó en el diálogo del sistema (`negado`) ya no se ofrece
  nunca. En ese segundo caso el sistema no deja volver a preguntar: la hoja lleva a los ajustes.
- **D5 · Embudo en el panel y contador sin nombres**, con cambio menor al aviso de privacidad.
- **D6 · Cinco personas** que consigue Braulio. Guion y hoja:
  https://claude.ai/artifact/USXvUXJbwSDVgQSNkdB3KL

**Pendiente:** D4 (la cifra «juega y vuelve»), que pidió explicar.

**Paso 2 · artefacto 88** (`88-usuarios-nuevos.html`, https://claude.ai/artifact/LB6EfjQ1Y64nfFwJdevRcd),
tres variantes de cada pieza. Espera elección; no hay código de la app:

- D7 elegir: **A juego y liga** (recomendada) · B tu equipo · C directo al partido.
- D8 primera jugada: **A de uno en uno** (recomendada) · B los tres juntos · C contra Pronos.
- D9 primer resultado: **A el recibo** (recomendada) · B tú contra Pronos · C tu lugar.
- D10 Inicio: **A un paso a la vez** (recomendada) · B repisas · C el camino.
- D11 insistir con los avisos al guardar el tercer partido, o al salir con uno guardado.
- D12 «Ver todo» al pie de Inicio; se queda abierto.

**Elegido por Braulio el 22 dic 2026, 12:52 CDMX** (sobre el 88):

- **D7 · C, directo al partido.** Sustituye a la pregunta de la D2: sale el próximo partido de cada
  liga y tocar uno decide la liga. Último en pie y Fantasy van abajo como dos botones, para que quien
  llega por ellos los encuentre.
- **D8 · B, los tres juntos.** El que tocó y los dos que siguen.
- **D9 · A y luego C,** cuando ya se familiarizó un poco con la app: el recibo enseña cómo se
  califica y la tabla dónde se compara. No tapa la app al abrir: espera en la tarjeta de Inicio.
- **D10 · A, un paso a la vez, con el paso en que va y cuántos faltan** («Paso 2 de 5 · Faltan 4»).
- **D12 · sí.**
- D11 ya no aplica como estaba: los tres se guardan de una vez.

**Artefacto 89** (`89-recorrido-usuarios-nuevos.html`, https://claude.ai/artifact/9ih1LUobuEADCbg9obZWMr): las
doce pantallas en orden y la regla de cada paso. Espera el sí para construir, la D4 y dónde se
insiste con los avisos: con la D8 B, pedirlos al guardar cae a menos de un minuto del primer «no».

**Aprobado construir por Braulio el 22 dic 2026, 12:55 CDMX,** con la **D4** y los avisos otra vez **al
llenar la jornada**. Aplicar en la base y publicar se piden aparte.

**Corregido por Braulio a las 12:56 CDMX:** el primer resultado **no puede ser un paso**, porque
depende de cuándo se juegue su partido. Los pasos quedan en **cuatro** (tus primeros tres · completa tu
jornada · tu gente · Último en pie) y ninguno espera al tiempo. El resultado sale aparte, sin número,
cuando termina su partido, vaya en el paso que vaya o con todo abierto. El 89 quedó al día.

**Construido el 22 dic 2026** (aplicado y encendido el mismo día, 13:20 CDMX; en la app web, en `preview` y en `production` desde las 13:28 CDMX: 2.1.0 `01a29f37`, 2.0.0 `01a29f39`):

- **085** (`085_quien_llega.sql`): interruptor `ritmo` (nació apagado; **encendido el 22 dic 2026**), `ritmo_empezar` (solo cuentas
  de menos de una hora y sin jugar; quien ya juega no ve nada), `mi_ritmo`, `ritmo_partidos`,
  `ritmo_saltar`, `ritmo_recibo`, `ritmo_todo`; `conteo_pasos` + `contar_paso`; `admin_embudo`.
- **Reglas** `packages/reglas/src/ritmo.ts`: en qué paso va. «Ahora no» salta los pasos 3 y 4. Sin una
  liga donde entre a Último en pie compitiendo, los pasos son tres. Al acabarlos se abre todo.
- **App** `apps/movil/src/ritmo/`: `Entrada` (¿Quién gana? y Tus primeros tres), `Pasos` (la tarjeta y
  el primer resultado), `Recibo` (el recibo y su lugar). El lugar es el de **esa jornada**, no el de la
  temporada: quien llega a media temporada saldría siempre al fondo. El duelo con Pronos es el de ese
  mismo partido.
- **Avisos**: una vez más por teléfono, con la jornada llena y su partido por jugarse; si lo negó en el
  sistema, el botón abre los ajustes.
- **Panel › Tablero › Quien llega**: «juega y vuelve», las semanas de llegada y los pasos de 28 días.
  Sin una semana con visitas anotadas (desde el 17 dic) no se dice quién volvió.
- **Privacidad v7**, cambio menor.

**Probado:** ensayo de la 085, 12 de 12, en una copia local y en producción (SQL Editor, 22 dic); pruebas de
reglas, ingesta, legal y sitio; el recorrido completo en el navegador a 390 y 360 px con respuestas
simuladas (Premier y NFL), las dos puertas, las dos hojas de avisos e Inicio de quien ya juega con la
085 apagada y sin aplicar. **Sin probar:** en un teléfono, con una cuenta real y en inglés a la vista.

**El paso 3 deja de invitar a crear un grupo (pedido 29 dic 2026, 12:02 CDMX).** Braulio hizo una de las
pruebas: el paso invita a crear un grupo a cualquiera que llega, en vez de unirse a uno público. Artefacto
`97-paso-3-grupo-publico.html`: **A** tres a la vista (recomendada), **B** uno a la vez, **C** catálogo en
hoja. Espera elección, y decidir qué pasa en las ligas sin grupo público: el 29 dic había de quiniela 2 en
la NFL, 1 en Liga MX, LaLiga y Champions, y ninguno en Premier ni Serie A.
A las 12:06 CDMX pidió que **primero se vea el grupo y luego se entre**: tocarlo abre la pantalla del grupo
que ya existe (`/grupo/[id]`, que a quien no es miembro le enseña tabla, jornada y miembros) con «Entrar al
grupo» arriba. Al cerrarla se vuelve a Inicio, no a Grupos.
A las 12:09 CDMX eligió **un grupo público de la casa en cada liga**: creados ese día en producción los seis
«Jaffett23 ‹liga›», de quiniela, a nombre de su cuenta, con la portada del 23 y Pronos dentro.

**Elegido 29 dic 2026, 12:10 CDMX:** D1 **A** (tres a la vista), D2 un grupo de la casa por liga, D3 «Crear
grupo» sale del paso (sigue en Grupos; se queda «Tengo un código»), D4 solo quiniela y solo de su liga.
**Construido** el mismo día, sin tocar la base: `gruposDelPaso` en `packages/reglas/src/ritmo.ts` (con prueba)
filtra y ordena lo que ya da `grupos_publicos`; `ritmo/Pasos.tsx` pinta la lista; `/grupo/[id]?desde=inicio`
regresa a Inicio al cerrar. Sin grupos en su liga quedan «Tengo un código» y «Ahora no». Probado en el
navegador a 390 y 360 px con respuestas simuladas: ver, cerrar sin entrar, entrar y pasar al paso 4. Sin
probar en teléfono ni con una cuenta real. **En `production` desde las 13:06 CDMX** con el visto
bueno de Braulio: 2.1.1 iOS `01a2c332`, 2.1.1 Android `01a2c330` (main más la barra de vidrio de la rama
`claude/project-thread-5d9z1z`, que aún no está en main), 2.1.0 y 2.0.0 `01a2c332`.

## 20. Elegir equipo dentro de un grupo de Último en pie (pedido 22 dic 2026, 10:34 CDMX)

- Braulio: «El botón de ahorita o no se entiende o no se ve». Paso 1 · artefacto
  `87-elegir-uep-grupo.html`, con tres variantes: **A** el hueco (tarjeta bajo la portada y hoja con los
  partidos, recomendada), **B** la parrilla (todos los equipos dentro del grupo) y **C** la barra al pulgar
  (barra fija y carrusel). Espera su elección; sin código hasta entonces.
- Visto a 390 px con respuestas simuladas: (1) «Elegir mi equipo» es claro sobre claro, va después de la
  portada, el código y las pastillas, y no cambia al haber elegido; (2) al entrar desde el grupo, la cabecera
  y la situación de `uep/[clave]` son las del país, así que parece que ya elegiste; (3) **error**: si la
  pantalla de esa liga ya estaba montada, `useState(inicial)` no toma el nuevo `?tablero=` y se queda en
  «Tu país»: lo que se toque ahí cambia la elección general.
- **Elegida la B · la parrilla** por Braulio el 22 de diciembre de 2026 (12:37 CDMX).
- **Cómo quedó hecha** (solo app, viaja por actualización; sin base): `grupos/ParrillaUep.tsx`, bajo la portada
  y solo en grupos con elección propia. Tocar un equipo lo sube a la cabecera (rival, hora, puesto, racha) y
  «Voy con…» guarda; después se recoge en un renglón que dice cómo va (verde, ámbar o rojo). «La de mi país»
  marca, no guarda. Lo tocable lo decide `tocables` (reglas); en Difícil solo se marca el vetado. Si ruedas para
  llegar a los últimos de la NFL, la pantalla trae de vuelta la cabecera. En esos grupos se van el botón y las
  pastillas de temporada, «Del grupo» y vidas; «Difícil» queda junto al código. Los generales no cambian.
- **Error corregido** en `uep/[clave]`: al entrar manda siempre el tablero pedido (`useFocusEffect`). Y con un
  tablero de grupo activo ya no salen arriba la situación ni las vidas del país.
- **Probado** a 390, 375 y 360 px con respuestas simuladas: elegir, cambiar, confirmar el mismo (no escribe),
  error de la base, vetado, usados, 32 equipos de la NFL, en juego (gana, empata, pierde) y fuera. **Sin probar:**
  escribir contra la base real y el iPhone.

## 20. Fantasy · tus jornadas pasadas (pedido 22 dic 2026, 13:08 CDMX)

- Pedido: ver la selección de semanas pasadas y cuántos puntos hizo cada jugador en esa semana.
  Artefacto 88 (`88-fantasy-jornadas-pasadas.html`, https://claude.ai/artifact/Sz8gtgj2wQvYDu6W4PLk86),
  con la plantilla real de LaLiga de Braulio (J16 y J17): **A · La cancha recuerda** (recomendada:
  chips de jornada sobre la cancha de Plantilla), **B · Pestaña Jornadas** (tarjetas con recibo por
  línea) y **C · Tus jugadores, jornada por jornada** (tabla jugador × jornada). D1–D9 en el artefacto;
  D7 = qué enseñar en una jornada ajustada (la J16 de Braulio vale 0 y sus jugadores sumaron 32).
  Necesita `fantasy_mis_jornadas(temporada)` en la siguiente migración libre (086; la 085 es del hilo de usuarios nuevos).
- **Elegida la A · La cancha recuerda** por Braulio el 22 de diciembre de 2026 (tarde, CDMX), con D2–D6, D8 y D9
  como se propusieron y **D7 = esconder la J16**: una jornada ajustada a mano no sale en el historial (ni la
  ficha ni sus puntos). Lectura nuestra: se esconde la jornada entera, no solo los puntos de sus jugadores.
- **Cómo quedó hecha:**
  - **086** (`supabase/migrations/086_fantasy_mis_jornadas.sql`): `fantasy_jornadas.oculta` (nace marcada la
    J16 igualada el 19 dic, por su asiento `igualdad_benjamin:jornada:75`; un ajuste futuro que anule una
    jornada la marca igual) y `fantasy_mis_jornadas(p_temporada)`, authenticated y solo de quien pregunta:
    las cerradas y no ocultas, con el once que contó, la banca, quién entró, capitán, vice, quién dobló, los
    retos pagados, lo que subió el presupuesto y los puntos y minutos de cada jugador sin doblar; más la
    lista de jugadores con su nombre corto y la prenda de su equipo. Ensayo de 16 pruebas
    (`supabase/ensayos/086-fantasy-mis-jornadas-ensayo.sql`), 16/16 en copia local.
  - **App:** `fantasy/Jornadas.tsx` (la fila de jornadas, que abre pegada a la de hoy, y los retos en
    píldoras) y la cancha de siempre en modo «pasada»: sin precios ni candados, la banca apagada, la flecha
    lima en quien entró, la C en quien dobló o apagada (punteada) en el capitán elegido si nadie dobló.
    Tocar a un jugador abre su recibo de esa jornada (las cifras públicas de la 055). La cabecera dice la
    jornada y su total. El presupuesto y el panel de cambios solo salen en la de hoy.
  - **Probado** a 390 px con la base local (datos reales de LaLiga J17 y respuestas simuladas): J17 = 28 con
    sus 11 sumando exacto, la C apagada en Soler, +9 y «Juego limpio» tachado, recibo de Hancko (11), J16
    escondida; y un escenario inventado con dos jornadas, alguien que entró y un capitán que dobló.
    **Sin probar:** contra la base real (falta aplicar la 086) y en el iPhone.

## 22. El mismo menú de jornadas en todos lados (pedido 22 dic 2026, 13:32 CDMX)

- Pedido de Braulio: llevar el menú de Fantasy (§20, 88 · A) a quinielas y Último en pie, con los puntos en
  las pasadas y el punto magenta en la activa. El formato ya estaba elegido, así que no llevó artefacto.
- **Cómo quedó hecho** (solo app, sin migración): una pieza, `liga/BarraJornadas.tsx`, que también usa Fantasy.
  - **Quinielas** (la liga, Pronos y la pestaña «Jornada» de un grupo): los puntos salen de `puntajes_jornada`.
    Una pasada sin llenar no lleva número (0 es haber jugado y sacar 0). Las futuras siguen, para llenarlas antes.
  - **Último en pie** no tiene puntos: ✓ en lima si conservaste la vida, −1 en rojo si la perdiste, también por
    no elegir (`marcasUep`, reglas). El menú es nuevo en `uep/[clave]` › Elegir, desde tu primera elección; al
    tocar una pasada salen sus partidos con el tuyo arriba. Si no hay pasadas, no sale. En los grupos ya no salen
    las futuras, que estaban vacías. En Difícil no hay marcas (Memoria).
- **Probado** a 390 px con equipos, calendario y resultados reales de LaLiga y NFL y una persona inventada.
  **Sin probar:** con una cuenta real, en el iPhone, y Fantasy otra vez en pantalla tras pasar a la pieza común.
- **En las tiendas** el 22 de diciembre de 2026 (14:00 CDMX), tras revisarlo Braulio: OTA `production` `edcf1537`
  (2.1.0) y `b12230e7` (2.0.0). Salió de 98a2466, lo último publicado, más este menú: **sin** las jornadas pasadas de
  Fantasy (§20), que esperan su aprobación. La próxima OTA de `production` desde `main` sí las llevaría.

## 22. Fantasy · tu jugador antes de su partido (pedido 22 dic 2026, 13:35 CDMX)

- Pedido: al tocar a un jugador de la jornada activa, ver su próximo partido y algunas estadísticas; tres
  opciones y qué datos enseñar. Artefacto 90 (`90-fantasy-jugador-proximo.html`,
  https://claude.ai/artifact/CsbJw62nF8TT5KDwiVqFzr), con la plantilla real de LaLiga de Braulio para la J18:
  **A · El panel crece** (recomendada: el panel de abajo que ya sale al tocarlo suma el próximo partido y la
  forma), **B · Ficha sobre la cancha** (como la ficha de puntos, con los 3 próximos rivales) y **C · Hoja de
  jugador** (hoja con el partido en grande, la probabilidad del proveedor y pestañas Forma y Temporada).
- Tabla de datos en el artefacto: próximo partido, dificultad por el lugar del rival (lima 15.º–20.º, ámbar
  7.º–14.º, rojo 1.º–6.º), el dato del rival según la posición (goles que mete para POR/DEF, que recibe para
  MED/DEL), forma de 5 jornadas por fecha jugada, 4 cifras de temporada, probabilidad del proveedor cuando
  llegue (hoy la J18 no la trae), baja más adelante (hoy casan por nombre 33 de 1,027). D1–D9.
- No hace falta migración: todo se lee desde la app.
- **Elegida la A · El panel crece** por Braulio el 22 de diciembre de 2026 (13:54 CDMX): D2, D4, D5, D7, D8
  y D9 como se propusieron; **D6 no** (sin probabilidad del proveedor); **D3 sí, comparando**: «que haga la
  comparación; si no, tendré que buscar en qué lugar va el equipo del jugador que elegí. No es igual de fácil
  si se enfrenta el 18 vs el 19 que el 1 vs el 19».
- **Cómo quedó hecha** (solo app, por OTA; sin base):
  - `packages/reglas/src/rival-fantasy.ts` + 9 pruebas: `dificultadRival(propio, rival, equipos)` compara los
    dos lugares; el umbral es un cuarto de la liga (5 en 20, 9 en 36, nunca menos de 3): rival 5 o más
    lugares arriba, difícil; 5 o más abajo, fácil; en medio, parejo (18.º vs 19.º parejo, 1.º vs 19.º fácil).
    `formaReciente` (5 jornadas por fecha jugada; ida y vuelta suman) y `temporadaJugador` (pts por partido,
    titular, goles y asistencias; al portero, en cero y atajadas).
  - `fantasy/AntesDelPartido.tsx` dentro del panel de abajo, solo para quien aún no juega (ni Fuera ni
    Descansa): «en Rayo · visita», «J18 · sáb 2 · 07:00» y la píldora «3.º vs 11.º» en lima, ámbar o rojo;
    debajo, las cuatro cifras y las 5 barras. La tabla sale de `liga_equipos` (se cruza por abreviatura) y
    las cifras de `fantasy_cifras` con sus partidos.
  - **Probado** a 390 px con datos reales de producción (Hancko 3.º vs 11.º, Soler 8.º vs 14.º, García
    1.º vs 10.º, Iglesias 5.º vs 7.º parejo; la J23 adelantada entre la J14 y la J15). **Sin probar:** en el
    iPhone. D8 (lo mismo en el mercado) queda como siguiente paso.

**D8 · En el mercado, antes de ficharlo** (pedido de Braulio el 22 dic 2026, por la tarde: «preferiría que fuera antes
de que se ponga en la plantilla, como por ejemplo dejar presionado el jugador un par de segundos y salga su info»).
Construido así:

- Dejar presionada una fila del mercado (350 ms, con un toque háptico en el teléfono) la abre en su lugar: debajo del
  nombre y el precio sale lo mismo que en el panel (rival con la comparación de lugares, hora, cuatro cifras y la forma
  de 5) y un botón **Fichar**. Tocar la fila, como antes, ficha directo.
- Dejar presionado a otro cierra el primero y abre el segundo; otra vez sobre el mismo, se cierra.
- También se abre en quien no se puede elegir (no alcanza, equipo lleno, partido empezado): se ve su ficha, sin Fichar.
- Para el lector de pantalla es una acción con nombre («Ver su ficha»).
- Medio segundo y no «un par de segundos»: es lo que el sistema entiende por dejar presionado y no se siente lento.
- Probado a 390 px con datos reales de LaLiga (Grimaldo, J18 en Rayo, 3.º vs 11.º).

## 23. Último en pie: todos espectadores en las ediciones empezadas (pedido 22 dic 2026, 15:19 CDMX)

Braulio: «Todas las ligas se jugaron incompletas y todos deberíamos ser espectadores en todas las ligas».

- **Causa:** la 043 (4 dic, arranque en cero) hacía oficial a quien eligiera por primera vez justo en la jornada de
  arranque (NFL Semana 14, LaLiga J16, Premier J14, Serie A J15). Quien ya había elegido una jornada antes, o llegó
  después, quedaba de espectador. En la NFL eran oficiales Pronos23 y Weaveroide30; en la Premier, Benhamin26 y
  brauliorobles23; en LaLiga y Serie A, Pronos23. (`revision_tiendas`, país ZZ, también en NFL, LaLiga y Serie A.)
- **Pronos no jugaba la Premier** porque la J14 empezó antes de que supiera elegir (045, 7 dic) y su regla «nunca es
  espectador» lo hacía esperar a la J20.
- **087, ensayada (dos pasadas, se deshizo) y aplicada el 22 dic 2026:** `arranca` a null donde no era la primera
  jornada; esos estados pasan a `oficial = false` con sus vidas intactas; Pronos entra a la edición en curso, de
  espectador (Premier desde la J17); sin oficiales en el país, «N de M en pie» cuenta a los espectadores; el panel
  cuenta a todos. Liga MX (Clausura, J1 por jugar) y los grupos no cambian.
- **Consecuencia:** nadie gana «Corazón en pie» en estas ediciones (exige ser oficial).
- **Para revertirla:** `arranca` 18 (NFL), 16 (LaLiga ed. 1), 14 (Premier ed. 1), 15 (Serie A ed. 1), y `oficial = true`
  a quien eligió por primera vez en ella.

**Desde qué jornada juega cada quien.** Artefacto 91 (`91-uep-desde-que-jornada.html`), tres variantes: **A · Bajo el
nombre** (recomendada), **B · Por jornada de entrada**, **C · El recorrido**. 

- **Elegida la A** por Braulio el 22 dic 2026 (15:28 CDMX): «la A pero solo el número de la semana y en un color que
  resalte». Se lee «S14» / «J17» (la forma corta que ya usa el historial), en el azul de «Juegas como espectador»
  (`azulTinta`), solo en espectadores. El lector de pantalla dice «Desde la Semana 14».
- **088** (`desde` en `uep_tabla` y `grupo_uep`): ensayada en una copia local y **aplicada por Braulio** en el SQL
  Editor el 22 dic 2026 (~17:05 CDMX); comprobada en las cinco ligas. En la web y en `preview` (OTA f5107a87).
- **A la derecha del nombre, no abajo** (pedido de Braulio, 22 dic 2026, 18:02 CDMX), después de la insignia IA. Si no
  cabe, se recorta el nombre y nunca la jornada. **En las tiendas** con su visto bueno: OTA `production` d8c64132
  (2.1.0) y cd61513a (2.0.0), desde main 3fae457.
- Se quitó «Nadie de tu país juega esta edición como oficial» cuando hay espectadores.
- Probado a 390 px con respuestas simuladas: todos espectadores, mezcla con oficiales, nombre largo y, para la versión a
  la derecha, también a 340 px. Sin probar en el iPhone.

**Pronos inscrito y los espectadores por antigüedad (089).** Pedido de Braulio, 22 dic 2026, 23:41 CDMX: «Pronos sigue
sin aparecer en la premier. Acomoda a los ganadores del más antiguo al más reciente».

- **Por qué faltaba:** solo aparecía después de elegir, y elige 24 horas antes del primer partido de la jornada (la J17
  de la Premier empieza el 26 dic, 6:30 CDMX). Ahora `uep_inscribir_pronos()` lo inscribe en la edición en curso de cada
  liga, dentro de `uep_asegurar_todas` (cada 6 horas). Elige cuando siempre y no pierde vidas antes de su primera elección.
  También quedó en la Liga MX, como oficial, porque el Clausura aún no empieza.
- **Orden** (lectura de «ganadores»: quienes siguen en pie): los espectadores, en país y en grupos, por su jornada de
  entrada, de la más antigua a la más reciente; en la misma jornada, más vidas primero; sin vidas, al final. Los
  oficiales conservan el orden del podio.
- **Ensayada en producción** (deshecha) y **aplicada** por Claude el 22 dic 2026 (~23:50 CDMX); comprobada en las cinco
  ligas. No cambia la app: no necesita OTA. Sin nadie eliminado hoy, «sin vidas, al final» no se vio con datos reales.

## 24. Último hilo, el primer minijuego (pedido 26 dic 2026, 10:59 CDMX)

Braulio mandó un reel de referencia («Flag Wars»: bolas con bandera que se cortan los hilos dentro de un círculo) y pidió
«un proyecto para crear este mini juego en la aplicación y hacer videos promocionales como éste».

- **Artefacto 92** (`92-ultimo-hilo/`, https://claude.ai/artifact/KKR8uUKAJ9PFM1vwXEQ49U), jugable. Nada construido en la app.
  - Cómo se juega: A Elige y mira · **B Tú la mueves (recomendada)** · C Tres tiros.
  - Estilo: **A Noche (recomendada)** · B Cristal · C Muñequitos.
  - Video: **A La guerra (para empezar)** · B ¿A quién le vas? · C Tú contra Pronos.
- **Medido** con `medir.cjs`, 1,000 partidas por caso (parejo = 25 %): sin tocar 22 %, tocar al azar 25 %, apuntar 38 %;
  con C, apuntar los tres tiros da 18 %. Mediana de 29 s sin que nadie la toque y 18 s jugando la B.
- Para el paso 2: el motor usa `Math.cos` y `Math.sin` al arrancar; antes de que el servidor repita partidas hay que
  comprobar que Hermes y Node den lo mismo, o cambiarlos por una tabla.
- Sin probar: en un teléfono real, y el sonido (solo se comprobó que no da error).

**D1–D8 respondidas por Braulio** (26 dic 2026, 11:16 CDMX):

- **D1** abre en «Elige y mira», y la persona escoge el modo entre los tres, el número de pelotas (mínimo 3) y si juega Pronos.
- **D2** Noche. **D4** se llama «Último hilo». **D6** equipos y países.
- **D3** los tres videos, uno por semana. **D8** el juego en cuanto se pueda; los videos, cuando el juego ya esté disponible.
- **D5** en la pestaña de Pronos: menú de minijuegos arriba y Pronos abajo, por ahora. Pidió tres formas de manejarlo.
- **D7** 5 Chispas por la primera victoria del día.

**Paso 2 · la pestaña y preparar la partida.** Artefacto 93 (`93-minijuegos/`, https://claude.ai/artifact/VaXHhBP13akQTvLVB5rfMB):

- La pestaña: **A Tarjetas (recomendada)** · B Discos · C Arena abierta. Se ve con un juego y con cuatro.
- Preparar la partida: A Hoja de opciones · **B Sobre la arena (recomendada)** · C Directo a jugar. De 3 a 8 pelotas (el 8 es propuesta).
- **D9–D13:** pestaña, preparar, nombre de la pestaña («Juegos» recomendado), países con su playera
  (recomendado) o su bandera, y si las 5 Chispas cuentan solo jugando tú contra Pronos (recomendado) o en los tres modos.
- **Bandera de México:** la Ley sobre el Escudo, la Bandera y el Himno Nacionales, artículo 32 Bis, prohíbe usarla para
  promover imagen, bienes o servicios (leído en el PDF de la Cámara de Diputados el 26 dic 2026).
- **El motor** ya está en `packages/reglas/src/ultimo-hilo.ts`, con 10 pruebas: solo sumas, productos, divisiones y raíz
  cuadrada, para que el servidor pueda repetir la partida (`repiteHilo`) antes de pagar. No está conectado a la app.
- Probado en el navegador a 390 y 1280 px. Sin probar: un teléfono real y que Hermes y Node den la misma partida.

**D9–D13 respondidas por Braulio** (26 dic 2026, 11:38 CDMX): **D9** A Tarjetas · **D10** B Sobre la arena · **D11** la
pestaña se llama «Juegos» · **D12** los países, con su playera · **D13** las 5 Chispas, solo si juegas tú y contra Pronos.

**Paso 3 · el juego en la app** (26 dic 2026; construido, sin publicar en producción):

- Pantalla `app/(app)/juegos/ultimo-hilo.tsx`; piezas en `apps/movil/src/juegos/`. La ruta de la pestaña sigue siendo
  `pronos`: solo cambian el rótulo y el icono. Mientras se juega no sale la barra de abajo.
- Equipos: los de tus ligas (`equipos_para_elegir`), con tu favorito primero, y 27 países. **Los colores de los países
  son de memoria, sin cotejar** con la playera de este año.
- Los rivales los escoge `elenco-hilo.ts` para que no se confundan los colores.
- Interruptor `minijuegos` en `funciones_activas`, al revés que los demás: **sin fila está apagado**. Se abre para todos con
  `insert into public.funciones_activas (clave, pais_codigo, activa) values ('minijuegos', null, true);`. Mientras tanto solo lo ve
  la cuenta `brauliorobles23` (`juegos/abierto.ts`): Braulio lo prueba en su TestFlight, que comparte canal con las tiendas.
- La tarjeta no lleva «5 hoy» todavía: las Chispas llegan con su migración (la 090 o la siguiente libre).
- Cada partida guarda su semilla y sus toques. 360 partidas jugadas con el código de la app y repetidas con `repiteHilo`:
  mismo lugar y mismos pasos en todas.
- Probado en el navegador a 390 × 844, 375 × 667 y 1280 × 800, en español y en inglés, con respuestas simuladas: 61
  cuadros por segundo, sin desborde y sin errores. Sin probar: un teléfono real (fluidez, vibración, lector de pantalla)
  y que Hermes dé la misma partida que Node.
- En la arena, Pronos es el robot azul y rosa del artefacto 93; en el resto de la app sigue siendo el verde lima.

**La pelota corta todos los hilos que toca** (26 dic 2026). Braulio lo probó y preguntó (12:07 CDMX): «se supone que la bolita
rompe todos los hilos que toca? Porque no veo que eso lo haga bien». Tenía razón: para que las partidas no fueran tan cortas,
cada pelota cortaba un hilo a la vez, nada en el primer medio segundo, y solo cerca de su centro.

- Ahora rompe todo hilo ajeno que toca, desde el primer instante y con todo su tamaño. Una prueba revisa cada paso de varias
  partidas y falla si un hilo queda atravesando una pelota.
- Para que duren, cada rebote da 5 hilos en abanico (antes 2 juntos), hasta 60 por pelota.
- Medido, 600 partidas por caso: medianas de 18 s con 4 pelotas y 23 s con 8, sin tocar, y 8 s en «Tú la mueves». Con 4, tocar al
  azar gana 29 % y apuntar 55 % (antes 25 y 38). Por lugar de salida, 3,000 partidas: 25.1, 24.9, 24.2 y 25.8 %.
- El aro lima de tu pelota va pegado a ella: más abierto, los hilos se veían dentro del aro sin romperse.

**En su iPhone, escondido para los demás** (26 dic 2026, 15:17 CDMX, elegido en tarjeta «Sí, solo visible para mí»). Su TestFlight
recibe el canal `production`, el mismo que la App Store. OTA `production` 2.1.0, solo iOS, grupo c2c2bb6c (commit 9a38c1f).

- Sin la fila `minijuegos` en `funciones_activas`, solo lo ve la cuenta `brauliorobles23` (`apps/movil/src/juegos/abierto.ts`).
- El juego no está en `main`: una OTA de `production` armada desde ahí lo quita de su iPhone. No rompe nada; hay que volver a mandarla.

**Publicado para todos, y medido** (26 dic 2026, 15:21 CDMX). Braulio: «Último hilo ya funciona bien. Publícalo y prepara su video
donde lo promocionamos. En la app mide cuánta gente lo juega y cuánto tiempo». El video va en otro hilo.

- En `main` y en OTA `production` 2.1.0 y 2.0.0, iPhone y Android. `minijuegos` es ya como las demás funciones: sin fila está
  encendido; se apaga con `insert into public.funciones_activas (clave, pais_codigo, activa) values ('minijuegos', null, false);`.
- **090 `minijuegos_dias`**: una fila por persona, día y modo con partidas, terminadas y segundos, 90 días. La app avisa al empezar
  (cuenta aunque se cierre a media partida) y al acabar, salir o irse a segundo plano (`apps/movil/src/juegos/uso.ts`). «Tú la
  mueves» y «Tres tiros» empiezan con el primer toque; el tiempo no incluye preparar ni ver el resultado.
- **Panel › Tablero**, «Último hilo · 7 días»: cuántas personas jugaron, tiempo, partidas y cada modo, contra los 7 días anteriores.
  Cuenta a la misma gente que el tablero. Del tiempo por persona se dice la mediana: con poca gente, una sola mueve el promedio.
- **Aviso de privacidad v8**, cambio menor, como el v5 (los días en que se abre la app) y el v7: dice qué se suma y que dura 90 días.
- Probado: ensayo de 9 pruebas en una copia local mínima; el juego en el navegador (terminar, salir a media partida y no tocar);
  las cuentas del panel con su prueba. Sin probar en un teléfono con la base real.
- Mientras la 090 no esté aplicada, el juego funciona igual y no se cuenta nada.

---

## 25. Android se cuenta aparte (pedido 27 dic 2026, 9:16 CDMX)

Braulio: «¿Cómo saber cuántos se están yendo porque Android aún no tiene la aplicación?». No se podía: un teléfono Android abre la
app web y se contaba junto con las computadoras. Elegido en tarjeta (27 dic, 10:01 CDMX): **«Solo contar los pasos»**, sin tocar
ninguna pantalla. La otra opción, un botón «Avísame cuando esté en Google Play», queda para después si hace falta el motivo.

- **091** (`supabase/migrations/091_android_aparte.sql`): `conteo_origen` admite `web_android` y `pagina_android`; `conteo_pasos`
  admite la plataforma `web_android` y el paso `acceso_visto`. **Aplicada** por Braulio el 27 dic 2026,
  ~15:05 CDMX: verificación toda en `true` y ensayo en producción 6 de 6. El sitio se publicó después.
- **Sitio y app web**: `detalleDeVisita` y `viaDeAlta` (`packages/reglas/src/origen.ts`) deciden el detalle; un teléfono es «Android»
  y «Mobile», como en `app-destino.ts`. Tabletas y computadoras siguen en `app_web`. Panel › Tablero gana el renglón «Vio el acceso».
- **Cómo se lee**: visitas `web_android`, luego los pasos `acceso_visto`, `perfil_creado` y `primeros_tres` de `web_android`. Dice en
  qué paso se van, no por qué; se compara con la web de computadora. La visita solo existe con `?r=`; los pasos, siempre. Quien
  vuelve a entrar con su cuenta también suma en `acceso_visto`, y quien usa Google o Apple sin abrir el registro no suma ahí.
- Sigue siendo un número por día, sin guardar quién.
- Probado: ensayo 6 de 6 en copia local con las 001–091 (dos pasadas); en el navegador con agentes simulados de Android, tableta,
  computadora e iPhone, cada visita y el paso `acceso_visto` con su detalle. Sin probar en un Android real.

---

## 26. Que no se pase quien pide entrar a la prueba de Android (pedido 28 dic 2026, 10:25 CDMX)

Braulio: «En el panel pon una alerta cuando alguien se registre, y que me llegue un correo para que no se me pase. Me preparas 3 formas
de enviar un correo para [esa persona] con las instrucciones, si quieres ármalo desde la app y sácalo por Resend». Se leyó «se
registre» como «pida entrar a la prueba de Android», que es de lo que se hablaba; una cuenta nueva cualquiera no avisa.

- **Alerta**: la campana y el menú del panel cuentan a quien espera en Panel › Android. Se quita al marcarlo. No necesita la 092.
- **Correo a Braulio** (`packages/ingesta/src/prueba-android.ts`): en la tarea de cada 5 minutos, una vez por petición, a las
  direcciones de `config.resumen_correo` (si no hay, a las cuentas que administran). Se marca después de que Resend lo acepta.
- **092** (`supabase/migrations/092_avisar_prueba_android.sql`): `avisado_en` e `instrucciones_en`, y lo que el panel necesita para mandar
  las instrucciones solo a quien ya está agregado.
- **Instrucciones para la persona**: `95-correo-prueba-android.html`, **elegida la B, «Tres pasos con botones»** (28 dic 2026, 10:33 CDMX).
  La plantilla vive en `apps/sitio/lib/correo-prueba-android.ts`; las respuestas van a ayuda@jaffett23.com.
- **Panel › Android › Agregadas**: «Enviar instrucciones» por cuenta. El correo lo da la base, solo de quien ya está agregado, y se anota
  después de que Resend lo acepta. Un doble toque lleva la misma llave de idempotencia. Se puede enviar otra vez.
- **092 aplicada** por Braulio el 28 dic 2026 (seis `true`).
- Probado: ensayo 11 de 11 en copia local, dos pasadas; pruebas del envío con respuestas simuladas; la campana y el botón a 1100 y 390 px,
  con la base y Resend simulados. Sin probar: un envío real de instrucciones por Resend.

### §24 · Último hilo: las 5 Chispas del día (28 dic 2026)

Braulio, 11:02 CDMX, con la medición ya funcionando: «Listo, ya lo probe y funciona bien. Publicalo en tiendas y sigue con las
chispas». El juego ya estaba en las tiendas desde el 26 (OTA `production` 2.1.0 y 2.0.0); no hizo falta mandar nada.

- **Regla** (D7 y D13): 5 Chispas por la primera victoria del día de Ciudad de México, solo en «Tú la mueves» o «Tres tiros» y con
  Pronos dentro. Un asiento `minijuego` por día; Postgres impide el segundo.
- **093**: la base pone la semilla y anota la partida antes de jugar (`minijuego_empezar`); el teléfono manda solo sus toques a
  `/api/minijuego`; el servidor la vuelve a jugar (`apps/sitio/lib/minijuego-victoria.ts`) y `minijuego_resolver`, que solo ejecuta
  `service_role`, paga. No paga si terminó antes de lo que dura, a más de una hora de empezar, o con otro motor (`MOTOR_HILO`: se
  sube cada vez que cambie algo que mueva una partida).
- Lo que esto no impide: un programa que juegue bien solo. El tope de 5 al día es lo que lo hace poco interesante.
- **Se ve** como en el artefacto 93: «5 hoy» en la tarjeta; al preparar, la misma píldora en la esquina, encendida si esa partida
  paga y gris si no; al ganar, «+5». Al cobrar desaparece hasta el día siguiente.
- La semilla llega antes del primer toque; si tarda, el toque se guarda hasta 1.5 s. Sin red se juega igual, sin Chispas.
- La señal de «gana demasiado» del panel ya no cuenta los minijuegos: tienen tope propio.
- **En prueba**: `config.minijuegos.solo` = `["brauliorobles23"]`. Se abre a todos con
  `update public.config set valor = jsonb_set(valor, '{solo}', 'null') where clave = 'minijuegos';`
- **Al abrirlo**: publicar los textos legales v9 (un renglón en Reglas y otro en Privacidad), que esperan en la rama
  `claude/project-thread-hs7cv5`, y mandar la OTA `production`.
- Probado: ensayo 11/11 en copia local; seis victorias en el navegador (dos en «Tú la mueves», cuatro en «Tres tiros») repetidas por
  el servidor con el mismo resultado; primera llamada caída, semilla lenta y semilla que no llega. Sin probar: un teléfono real, que
  es donde el motor corre en Hermes y no en V8.

### §24 · Último hilo: quiénes jugaron, en el panel (28 dic 2026)

Braulio, 17:18 CDMX: «Que en el panel al darle clic en jugaron "2", me lleve al degloce de quienes son y cuantas partidas cada uno».

- «Jugaron» abre el mismo cajón que las demás tarjetas del Tablero (`?cajon=minijuegos`): quien más jugó primero, con sus partidas,
  sus modos y su tiempo; cada renglón lleva a su ficha en Cuentas.
- **096** `admin_minijuegos_gente()`: las mismas cuentas y los mismos 7 días que la tarjeta. Sin aplicarla, el cajón lo dice.
- La 093 quedó aplicada ese mismo día (17:18 CDMX), con su ensayo 11/11 en producción.
- Probado: ensayo 5/5 en copia local; en el navegador a 1280 y 390 px con una base simulada, junto con los otros cajones.

### §24 · Último hilo: las 5 Chispas, abiertas a todos (29 dic 2026)

Braulio, 10:16 CDMX: «Listo las 5 chispas de último hilo» (ganó en «Tres tiros»; un solo asiento de 5) y, en la tarjeta, «Sí, ábrelo a todos».

- `config.minijuegos.solo` = `null`. Para volver a cerrarlo: poner la lista de cuentas, o `chispas` en 0.
- Textos legales v9, cambio menor: un renglón en Reglas y otro en Privacidad.
- OTA `production`: 2.1.0 (17857c94, desde main) y 2.0.0 (0eda9e0c). La 2.0.0 salió de 5b9aab5 más el premio y los textos, no de main:
  main ya trae la compra de Coin, que esa versión no tiene en lo nativo.

### §15 · Arreglo del 29 de diciembre de 2026: el botón de Android mandaba a la web
Con la compilación 2.1.1 ya instalada, Braulio vio que el botón de la página `/g/…` seguía
mandando a la web. Revisado: `app.json` de la 2.1.1 trae `associatedDomains` e `intentFilters`,
`jaffett23.com` sirve los dos archivos, la CDN de Apple ya tiene el de iOS y Google verifica el de
Android con la huella de Play. La causa era la página: en Android el botón principal era «Entrar al
grupo» (la web) porque Play no estaba en producción, y un App Link no salta al tocar un enlace
dentro del mismo sitio. Ahora el botón de Android es «Abrir en la app» con un `intent://` de Chrome
(`intentDeGrupo`): abre la app si está instalada y, si no, cae a la app web del grupo (o a Google
Play cuando `ANDROID_A_PLAY` se encienda). «Entrar desde la web» queda debajo.

## 27. Los testers, separados en el panel (pedido 29 dic 2026, 17:21 CDMX)

Braulio: «Ayudame a identificarlos en el panel entre las demas cuentas» y «No sacarlos de las metricas de uso, si no solo
separarlos y saber que no llegaron de las campañas en redes sociales».

- Un tester de Android **cuenta** en las métricas de uso: no lleva `cuenta_interna`, que además lo borra de la lista de Cuentas
  y lo deja sin coronación.
- Artefacto 99 (`99-testers-en-el-panel.html`): A entre las demás con sello (recomendada), B franja aparte, C pestaña con tabla.
  D2 en el Tablero, D3 marcarlos desde la ficha, D4 visitas por red.
- **Elegida la A** (29 dic, 17:25 CDMX: «Con la A esta bien»); D2 a D4, como se recomendaron.
- **098**: `perfiles_privado.es_tester` es solo una etiqueta, ningún total cambia. Nace con cinco marcados: sergioclfonta,
  davidtineo309, roedmad, zdevelop96 y luiggivalles. `admin_marcar_tester` no pide motivo y queda en Auditoría.
- Se ve en Cuentas (sello, filtro, «N sin los testers» y Persona o Tester en la ficha), en el cajón del Tablero, en
  «Registradas» y junto a las nuevas de «Quien llega». Las visitas por red no llevan nombre: ahí no se separan.
- El subtítulo de Cuentas ya no suma a Pronos: dice lo mismo que el filtro «Todas».
- Probado: ensayo 8/8 en copia local; en el navegador a 1280 y 390 px contra esa copia, marcando y desmarcando.
  098 APLICADA por Braulio el 29 dic 2026, 17:35 CDMX; ensayo en producción 8/8: 38 cuentas, 5 testers.

## 28. De qué red llegó cada cuenta, y las etiquetas «amigos» y «familia» (pedido 29 dic 2026, 17:37 y 17:42 CDMX)

Braulio: «Igual identificar de donde viene cada usuario si es que se supo». En tarjeta eligió «Sí, en las cuentas nuevas».

- **Aviso v11**: la red de llegada se guarda con la cuenta si se crea en la web. No se pide reaceptar: a las de antes no se
  les guarda nada, y no se deduce su red cruzando el conteo con las fechas de alta. También nombra la etiqueta del panel.
- **099**: `perfiles_privado.origen` y `guardar_origen` (una vez, en la primera hora, solo la llama la web nueva).
  `cuenta_llegada` dice, en este orden: etiqueta, red, versión anterior, app de la tienda (por la visita del día del alta) o nada.
- Quien se registra en la app de la tienda no trae red: la tienda no la dice.
- Artefacto 100 (`100-de-que-red-llego.html`): A sello en cada cuenta, B reparto arriba (recomendada), C juntas por red.
  **Elegido** (29 dic, 17:51 CDMX): D1 **A**; D2 testers, amigos y familia dicen su etiqueta; D3 los enlaces de una red van
  juntos y la ficha dice cuál fue. Construido en Cuentas: sello, menú «Llegó por» y renglón en la ficha.
- **100**: `red_de` junta en el filtro los enlaces de una red (gemela de `redDe`). Sin ella, el menú solo halla el enlace exacto.
  APLICADA por Braulio el 29 dic 2026, ~18:04 CDMX; ensayo en producción 4/4.
- **Etiquetas**: Braulio pasó a sus amigos y a su familia «para que los etiquetes así», igual que los testers: cuentan en
  todo. Una cuenta lleva una sola (`admin_etiquetar`; `es_tester` sigue y `relacion` guarda amigo o familia). Mismo sello del
  artefacto 99 · A, en verde y ámbar. Quién es quién no se escribe en el repositorio: se marca en la base.
- Probado: ensayo 11/11 en copia local y el panel a 1280 y 390 px contra esa copia. 099 APLICADA por Braulio el 29 dic 2026,
  ~17:50 CDMX; ensayo en producción 11/11. Las 11 cuentas de amigos y familia, marcadas ese día.

## 29. Una foto para el grupo público de cada liga (pedido 30 dic 2026, 13:33 CDMX)

Braulio pidió una foto para los grupos públicos de quiniela de cada liga, con tres opciones. Artefacto
`101-fotos-grupos/index.html`, seis fotos por opción (Liga MX, NFL, LaLiga, Premier, Serie A y Champions):
**A** el balón en la cancha, **B** la afición de Blobatares (recomendada), **C** el cartel ilustrado.
Sin escudos, logotipos ni trofeos. 16:9 a 1280 × 720, con lo importante al centro porque el cuadro chico sale
del centro de la misma imagen. A y B son renders de Blender (`fuente/a.py`, `b.py`, con `pip install bpy`);
C es SVG (`fuente/c.py`). Vistas en una maqueta a 390 px con las medidas de la app, no en la app misma.
**Elegida C, el cartel, 30 dic 2026, 13:55 CDMX.** Las seis fotos viven en `apps/sitio/public/fotos-grupos/` y se
sirven desde el sitio: el grupo solo guarda la dirección (`imagen_url`, con `imagen_estado = 'aprobada'`), así que se
ven en todas las versiones de la app sin actualizarla. No gastan el tope de fotos. Se deshace con la portada
`veintitres`. **Puestas en producción el 30 dic 2026, ~14:06 CDMX**, en los seis grupos públicos de
quiniela con los que Braulio se quedó tras archivar los tres repetidos: «Liga Mx», «La Liga EA», «La Champions»,
«Jaffett23 NFL», «Jaffett23 Serie A» y «Jaffett23 Premier League». Antes, «Liga Mx» y «La Champions» tenían fotos
subidas por él (siguen en el almacén `grupos`), «La Liga EA» la portada `cancha` y los otros tres `veintitres`.

## 30. De qué red llega quien se registra en el iPhone (pedido 31 dic 2026, 15:43 CDMX)

Braulio: «En vez de que diga "App de iPhone", ¿no podemos poner y saber de qué campaña viene?».

- La App Store no entrega a la app el enlace que trajo a la persona. App Store Connect da el total por campaña (`ct`, ya puesto),
  sin nombres y desde 5. Apple prohíbe reconocer el aparato con sus señales. El portapapeles haría que iOS pida permiso para pegar.
- Artefacto 102 (`102-donde-nos-viste.html`): preguntarlo con un toque. A en el registro (recomendada), B pantalla propia, C tarjeta en
  Inicio. **Descartado** (31 dic, 15:49 CDMX): Braulio no quiere preguntar, por la fricción y el margen de error. Nada construido.
- Cruzar la hora del registro con la campaña activa tampoco: el conteo guarda el día y no la hora, varias redes corren a la vez y
  sería adivinar la red de una persona. **Se queda «App de iPhone»**; el total por red se lee en App Store Connect.
- Android, sin probar: `expo-application` (ya viene con las notificaciones) lee el enlace de instalación de Google Play.
