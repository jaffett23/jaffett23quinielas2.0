# Etapa 1 · Paso 3 — Viabilidad legal, fiscal y de tiendas

Estado: **validado el 28 de noviembre de 2026** (sí a las cuatro decisiones). Consultado el 28 de noviembre de 2026.

Esto es un análisis de producto, no asesoría legal. Las conclusiones sobre la Fase 2
con dinero real deben confirmarse con un abogado de juegos y sorteos y un contador
antes de invertir en ellas. Lo marcado con (*) viene de fuentes secundarias.

## 1. Conclusiones

1. **La Fase 1 es viable** si la moneda virtual no se compra, no se transfiere y no se
   canjea por nada con valor, y si el Pozo Social no maneja montos en dinero.
2. **El Pozo Social con cuotas en pesos no debe salir**, ni siquiera con la liquidación
   fuera de la app. Se lanza en moneda virtual.
3. **La Fase 2 con dinero real no es viable como persona física**, y como persona moral
   exige un permiso de SEGOB que hoy solo se obtiene ligado a un permisionario. No es un
   trámite: es otro negocio.
4. **La vía de ingresos realista** es anuncios, venta de moneda virtual para cosméticos
   y una suscripción, no pozos con dinero.

## 2. Fase 1

### 2.1 Juegos y sorteos (México)

La v1 se sostiene sobre una regla: sin costo de entrada, sin apuestas y sin premios. Lo
que evita el permiso de SEGOB no es que sea gratis, sino que no haya premio.

| Elemento de la v2 | Riesgo | Condición para mantenerlo |
|---|---|---|
| Moneda virtual ganada por jugar | Bajo | Sin valor fuera de la app: no se compra, no se transfiere entre usuarios, no se canjea |
| Accesorios del Blobatar | Bajo | Son cosméticos dentro de la app |
| Insignias, coronas, rachas | Ninguno | Reconocimiento, como en la v1 |
| Premios físicos | Alto | Fuera de Fase 1. Un premio con valor convierte la dinámica en sorteo o concurso con permiso |
| Pozo Social con cuota en pesos | **Alto** | No lanzarlo así (ver 2.2) |
| Venta de moneda virtual | Medio | Solo si la moneda comprada sirve para cosméticos y vidas, no para pozos ni retos |

### 2.2 Por qué el Pozo Social en pesos no debe salir

- Una quiniela con cuota de entrada y reparto de un pozo es un cruce de apuestas. Que el
  dinero se mueva fuera de la app no cambia que la app lo organiza: fija la cuota,
  registra quién pagó y calcula cuánto cobra cada quien.
- Apple ya tiene esta app marcada con "Gambling: Sí" y revisó expresamente que no hubiera
  dinero ni premios. Un pozo con montos reabre esa revisión con el peor argumento.
- Las pasarelas de pago nombran las "quinielas de oficina" entre los giros restringidos.
- El contexto regulatorio empeora: hay una reforma a la Ley Federal de Juegos y Sorteos
  en preparación enfocada en apuestas en línea.

**Propuesta:** el pozo se juega en moneda virtual. Cada miembro aporta monedas, la app
reparte por porcentajes al cierre, y todo ocurre dentro de la app. Conserva la mecánica
y la emoción, y no toca dinero.

### 2.3 Tiendas

| Tema | Qué hay que hacer |
|---|---|
| Declaración de Apple | La v1 declaró "solo rankings, sin premios". Con moneda y recompensas hay que actualizar las notas de revisión y describir la moneda como cosmética y sin valor. |
| Clasificación | Se mantiene 18+ con "Gambling: Sí" mientras se muestre la probabilidad derivada del mercado. |
| Concursos | Mantener reglas oficiales visibles y la frase de que Apple no patrocina, como en la v1. |
| Contenido de usuarios | Fotos de grupo y de perfil exigen reportar, bloquear, filtro y atención de reportes. La v1 ya tiene reportes y bloqueos. |
| Eliminar cuenta | Obligatorio dentro de la app en ambas tiendas. |
| Google Play | Cuenta personal: 12 probadores durante 14 días antes de producción. Una cuenta de organización lo evita. |
| Venta de moneda | Solo con las compras de Apple y Google (comisión de 15 a 30%). |

### 2.4 Privacidad

- México: aviso de privacidad integral conforme a la ley de datos personales vigente; la
  v1 ya tiene uno y una regla de reaceptación por cambio material.
- Europa: ofrecer la app en la Unión Europea obliga a cumplir el RGPD (base legal,
  derechos, transferencias, consentimiento de anuncios).
- **Recomendación:** lanzar en América y dejar la Unión Europea para después del
  lanzamiento. Las ligas europeas se juegan igual desde América; lo que se pospone es
  la disponibilidad en tiendas europeas.
- Anuncios: el SDK exige consentimiento de seguimiento en iOS y aviso de cookies. Las
  notas de revisión de la v1 dicen que no hay analítica en las apps; eso cambiaría.

### 2.5 Fiscal en Fase 1

- Con sueldos y salarios no se pueden recibir ingresos de la app. Antes del primer
  ingreso (anuncios o venta de moneda) hay que dar de alta una actividad adicional como
  persona física. Cuál régimen conviene lo define un contador.
- Mientras la app no genere ingresos no hay obligación nueva.
- Registrar la marca "Jaffett23" ante el IMPI antes del lanzamiento de la v2.

## 3. Fase 2 con dinero real

### 3.1 Qué exige cada parte

| Parte | Requisito |
|---|---|
| SEGOB | Permiso de juegos y sorteos. Las apuestas en línea operan como extensión de un permiso existente; no hay licencia separada para un operador nuevo en línea (*). |
| Figura | Persona moral. Una persona física no puede operar esto. |
| Custodia de saldos | Un monedero con dinero de usuarios es actividad de institución de fondos de pago electrónico: autorización de la CNBV y capital mínimo de 500,000 UDIS, varios millones de pesos (*). La alternativa es que un tercero autorizado custodie. |
| Apple | Licencia en cada país donde se use, restricción geográfica, app gratuita, y prohibido usar compras dentro de la app para saldo de juego (*). Cuenta de organización, con número D-U-N-S. |
| Google | México admite apps de juego con dinero real si cumplen su política y cuentan con licencia; hay que acreditarla. El piloto de fantasy diario en México terminó el 4 de junio de 2026. |
| Pasarelas | Stripe restringe juegos de azar y de habilidad con premio en dinero, quinielas incluidas; exige aprobación previa por escrito. Mercado Pago y Conekta no se verificaron. |
| Impuestos | El IEPS a juegos con apuesta subió de 30% a 50% en 2026 (*). Hay que confirmar la base con un fiscalista, pero cambia por completo el margen. |
| Antilavado | Identificación de usuarios (KYC) y reportes. |

### 3.2 Cálculo ilustrativo de un pozo

Supuestos propios, para dimensionar; no son tarifas confirmadas. Pozo de 10 personas
con cuota de 100 MXN.

| Concepto | MXN |
|---|---|
| Recaudado | 1,000 |
| Cobro con tarjeta (cerca de 3.6% + 3 MXN + IVA por operación) | −77 |
| Dispersión a 3 ganadores por SPEI (cerca de 8 MXN c/u) | −24 |
| Comisión de plataforma hipotética de 10% | 100 |
| Margen de la plataforma antes de impuestos | cerca de 0 |

Con comisión de 10% el margen se lo comen las pasarelas. Cobrar por SPEI en lugar de
tarjeta lo mejora, pero un IEPS de 50% sobre lo apostado, si aplica a este modelo, lo
hace inviable a cualquier comisión razonable.

### 3.3 Rutas posibles

| Ruta | Qué implica | Veredicto |
|---|---|---|
| A. Sin dinero real | Anuncios, venta de moneda para cosméticos y vidas, suscripción sin anuncios | **Recomendada.** Compatible con persona física y con las tiendas |
| B. Alianza con un permisionario | La app genera audiencia; un operador con permiso opera el dinero bajo su licencia | Explorar cuando haya audiencia que ofrecer |
| C. Permiso y monedero propios | Persona moral, permiso, custodia regulada, antilavado | Fuera de alcance por capital y plazo |

## 4. Lo que la arquitectura debe prever desde hoy

- Libro contable de la moneda virtual con asientos inmutables, para que un saldo siempre
  se pueda auditar y reconstruir.
- Funciones activables por país y por edad, para abrir o cerrar mecánicas sin publicar
  una versión nueva.
- Versionado de términos con reaceptación por cambio material, como en la v1.
- País de residencia y fecha de nacimiento verificables; campos preparados para
  identificación de usuarios.
- Separación entre moneda ganada y moneda comprada desde el primer día.

## 5. Decisiones que se piden

1. ¿Pozo Social en moneda virtual en lugar de pesos?
2. ¿La moneda comprada sirve solo para cosméticos y vidas?
3. ¿Lanzamiento en América, con la Unión Europea después?
4. ¿Ruta A como plan de ingresos, dejando el dinero real como exploración posterior?

## Fuentes

- https://developer.apple.com/forums/thread/825845
- https://developer.apple.com/forums/thread/95279
- https://support.google.com/googleplay/android-developer/answer/12918670
- https://support.google.com/googleplay/android-developer/answer/9877032?hl=en
- https://stripe.com/legal/restricted-businesses
- https://support.stripe.com/questions/restricted-businesses-in-mexico
- https://www.elimparcial.com/dinero/2026/10/13/la-reforma-a-la-ley-federal-de-juegos-y-sorteos-un-obstaculo-para-el-sector-del-juego-y-las-apuestas-deportivas-onlinep/
- https://www.infobae.com/mexico/2026/09/03/segob-va-contra-lavado-de-dinero-en-casinos-y-centros-de-apuestas-modificaran-ley-federal/
- https://en.wikipedia.org/wiki/Gambling_in_Mexico
- https://www.cnbv.gob.mx/Normatividad/Ley%20para%20Regular%20las%20Instituciones%20de%20Tecnolog%C3%ADa%20Financiera.pdf
- https://www.tramitecadigital.com/sat-impuestos-y-empresas/regimenes-fiscales/regimen-plataformas-digitales/
