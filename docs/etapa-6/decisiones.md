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
