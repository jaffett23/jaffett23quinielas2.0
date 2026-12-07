# Widgets y Live Activities · paso 1, alcance y viabilidad

Tema 4 de la Etapa 6. Braulio pidió el 7 de diciembre de 2026 trabajarlo **en paralelo con Coin**
para que lo nativo de los dos entre en **una sola compilación, la 2.1.0**. Escrito el 7 de
diciembre de 2026, **sin código, sin SQL y sin diseño**: espera validación antes del paso 2.

Lo que se dice aquí se comprobó en el repositorio (`main` 47456ba), en el código publicado de
`expo-widgets@58.0.31` y `@expo/ui@58.1.0` (descargados de npm y leídos, no solo su
documentación), en la documentación de Expo del SDK 58, en la guía de Expo de Live Activities
de punta a punta (octubre de 2026) y en la base `jaffett23-v2` (lectura del 7 de diciembre de
2026, 23:30 UTC). Lo que no se pudo comprobar lleva «sin verificar».

---

## 0. En diez líneas

1. **Expo ya lo resuelve de primera mano.** `expo-widgets` (estable desde el SDK 56, versión
   58.0.31 para nuestro SDK 58) hace widgets de iOS y Android y Live Activities de iOS **escritos
   en TSX**, sin Swift ni Kotlin a mano. La librería de la comunidad que había (`expo-live-activity`)
   se archivó en junio de 2026 y su autor manda a `expo-widgets`.
2. **El Apple Watch y CarPlay salen gratis.** La extensión que genera `expo-widgets` declara
   `supplementalActivityFamilies([.small, .medium])`: la tarjeta chica de la Live Activity se ve
   en el reloj (Smart Stack) y en CarPlay sin una app de reloj. Recomiendo no hacer app de reloj.
3. **Las Live Activities van directo a Apple, no por Expo.** El servicio de push de Expo no las
   manda (la guía de Expo usa APNs directo, HTTP/2, con la `.p8`). La llave es la misma de la v1,
   que **no se revoca**; Braulio la pone en Vercel.
4. **Con push-to-start (iOS 17.2+) el servidor la arranca al pitazo**, aunque la app esté
   cerrada. En iOS 16.4–17.1 solo puede arrancarla la app abierta.
5. **El cuello de botella no es Apple, es nuestra cadencia.** La ingesta en vivo corre cada 5
   minutos: un gol llegaría a la pantalla de bloqueo hasta 6 minutos tarde. Propongo una pasada
   ligera **cada minuto, solo con algo en juego**, que cuesta una petición por deporte (§4).
6. **Un widget no puede pedir datos por su cuenta.** Solo pinta lo que la app le deja. Por eso
   el widget de inicio enseña lo que **no caduca solo**: cuentas atrás (las lleva el sistema) y
   tus puntos al último vistazo. Lo «en vivo de verdad» es la Live Activity.
7. **Android no tiene Live Activities en `expo-widgets`**, pero sí trae **notificaciones
   personalizadas** (dibujadas con los mismos componentes). Propongo una notificación fija del
   partido, encendida después de probarla, porque depende de que Android despierte la app (§6).
8. **Las prendas no se pueden dibujar dentro del widget** (no hay trazos libres en `@expo/ui`).
   Propongo que el sitio las sirva como PNG y la app las guarde en el grupo compartido (§7).
9. **Entra a la compilación 2.1.0** junto con `expo-iap`: tres paquetes nativos nuevos
   (`expo-widgets`, `@expo/ui`, `expo-task-manager`). Todo se enciende con filas de
   `funciones_activas`, como Coin.
10. **Hay diez decisiones tuyas** (§10). Tres son de juego, dos de producto y el resto de alcance.

---

## 1. Qué hay hoy

| Pieza | Estado |
|---|---|
| Librería | Ninguna. `apps/movil/package.json` no trae `expo-widgets` ni `@expo/ui` |
| Tokens | `aparatos` (002): un token de Expo por teléfono para los avisos. Nada para Live Activities. Los tokens de la v1 no se migraron (decidido en la etapa 2) |
| Aparatos registrados | 4 (2 iOS, 2 Android, de 4 personas), lectura del 7 dic 2026 |
| Avisos | `packages/ingesta/src/avisos.ts` manda por `exp.host`. Seis interruptores en `preferencias_avisos` |
| Ingesta en vivo | Cada 5 minutos (`apps/sitio/vercel.json`), solo ligas vivas. Ya calcula todo lo que una Live Activity necesita |
| Regla de puntos | `calificacion.ts` ya sabe «si terminara ahora» (lo usa En vivo) |
| Llave de APNs | La de la v1, guardada en expo.dev. **No está en Vercel** (no hay ninguna variable `APNS_*`) |
| `aps-environment` | Lo pone EAS al firmar. El perfil `preview` es distribución interna |
| Siguiente migración | **052** (o la que siga si Fantasy o Coin toman una antes) |

---

## 2. Lo que trae `expo-widgets` 58.0.31, comprobado en su código

| | iOS | Android |
|---|---|---|
| Widget de inicio | Sí: chico, mediano, grande | Sí, con `enableAndroid` (Jetpack Compose, un subconjunto) |
| Widget de pantalla de bloqueo | Sí: los tres `accessory*` | No existe en Android |
| Widget configurable (elegir liga) | Sí, iOS 17+, con opciones dinámicas | No |
| Línea de tiempo (entradas futuras) | Sí, `updateTimeline` | No: solo `updateSnapshot` y `reload` |
| Botones dentro del widget | iOS 17+, pero **sin red ni async**: no sirve para guardar un marcador | Sí, mismo límite |
| Live Activity | Sí: pantalla de bloqueo, Isla (compacta, mínima y desplegada) y tarjeta chica | No |
| Reloj y CarPlay | Sí, vía `.small` y `.medium` | — |
| Push de Live Activity | Token por actividad y token de arranque (17.2+) | — |
| Notificación con diseño propio | — | Sí: `CustomNotifications`, plegada (64 dp), desplegada (256 dp), fija o no |
| Refresco periódico | No | **No**: el manifiesto lo deja en `updatePeriodMillis="0"` |
| Cuentas atrás nativas | `Text` con `timer`, `timerInterval` y `pauseTime`: corren solas sin despertar la app | Sin verificar |
| Fuentes propias | `font({ family })` existe, pero **el plugin no copia fuentes a la extensión**: sin verificar si Bricolage llega | Sin verificar |
| Imágenes | Solo locales (`file://` dentro del grupo compartido) | Solo locales: rechaza las remotas a propósito |
| Versión mínima | La extensión se compila para iOS 16.4 | — |

**Cómo se escribe un widget.** Un componente con la directiva `'widget'` que corre en un motor
aislado: sin hooks, sin estado, sin importar nada y sin red. Todo lo que pinta le llega en
props. Eso obliga a una buena costumbre: **la app calcula, el widget solo dibuja**, igual que
«Postgres decide, la app pregunta».

---

## 3. La Live Activity

### Lo que la v1 enseñó y se respeta (de `ESTADO.md` §1)

- **Una a la vez por aparato**; cuando termina, toma su lugar la siguiente.
- Cuál: fuera lo de una liga que no juegas; primero uno de tus equipos, luego el que más puntos
  tiene en juego para ti, luego el que empezó primero. Se decide al arrancar.
- La arranca, la actualiza y la termina **el servidor**, solo cuando cambia algo que se ve.
- El servidor se queda con el último token de cada aparato y de cada actividad. Caduca a las
  ocho horas activa y se queda hasta cuatro más en la pantalla de bloqueo (Apple), así que un
  partido nunca se queda huérfano.
- Prendas, nunca escudos.

### Qué enseñaría (el contenido; la forma es el paso 2)

| Presentación | Contenido propuesto |
|---|---|
| Pantalla de bloqueo | Las dos prendas, el marcador, el minuto o el cuarto, **tu predicción** y tus puntos «si terminara ahora» (0–3). Pronos solo si ya empezó (su marcador es público desde el pitazo) |
| Isla desplegada | Lo mismo, más compacto |
| Isla compacta | Marcador a la izquierda, tus puntos a la derecha |
| Isla mínima | Tus puntos |
| Reloj y CarPlay | Marcador y tus puntos |

**El minuto sin gastar actualizaciones.** El futbol corre de corrido: el servidor manda «el
segundo tiempo empezó a las 21:03» y el `Text` con `timer` cuenta solo; se pausa en el
descanso con `pauseTime`. En la NFL el reloj se detiene a cada rato: se enseña el cuarto, no
el reloj. Así solo se manda push cuando hay gol, anotación, cambio de periodo o final.

### Cómo viaja

```
ingesta (cada minuto con algo vivo) → calificar() → paso nuevo «actividades»
   → compara con la huella del último envío → si cambió algo visible
   → APNs directo (node:http2, JWT ES256 con la .p8) → el iPhone
```

- `apns-push-type: liveactivity`, tema `com.jaffett23.app.push-type.liveactivity`.
- El contenido va como `{ name, props }` con `props` en texto JSON: **si los campos van sueltos
  Apple contesta 200 y no actualiza nada** (trampa documentada por Expo; va a `TRAMPAS.md`).
- El arranque remoto necesita `alert` o no arranca, y `attributes-type: "LiveActivityAttributes"`.
- El final se manda como **actualización con el resultado y fecha de retiro**, no como `end`
  seco, para que el marcador final se quede unos minutos.
- Gol y final con prioridad 10; lo demás con prioridad 5, que no gasta del presupuesto de Apple.
  `NSSupportsLiveActivitiesFrequentUpdates` encendido (`frequentUpdates: true`).
- `410` o `BadDeviceToken` borran el token. Un token de una compilación interna no sirve con el
  servidor de producción de Apple y al revés: el servidor guarda el **entorno** con cada token.
- `fetch` de Node no habla HTTP/2 con APNs: se usa `node:http2`, que corre en las funciones de
  Node de Vercel (sin verificar en nuestro proyecto hasta la primera prueba).

### Base (paso 3)

- `actividades_arranque`: el token de arranque por aparato y entorno (rota; nos quedamos con el
  último).
- `actividades`: una fila por aparato y partido, con el token de la actividad, la huella del
  último envío, cuándo arrancó, cuándo terminó y por qué. La llave única (aparato, partido)
  impide que un reintento arranque dos.
- Funciones con sesión para registrar y dar de baja; **nadie lee tokens ajenos** (RLS).
- La elección del partido es una regla pura con pruebas en `packages/reglas`
  (`actividad.ts`): qué partido, qué se enseña y si cambió lo suficiente para mandarlo.

### Privacidad

Apple ya está en la lista de encargados «para entregar las notificaciones del sistema». Lo
único nuevo es un dato: el token de la actividad. **Cambio menor** del aviso (una línea en
«Token de notificaciones de tu teléfono»): no obliga a reaceptar. Va el mismo día que Coin, que
sí es material, así que de todos modos todos vuelven a aceptar.

---

## 4. La cadencia: cada minuto, pero barato

**Lo medido (consumo de los últimos 8 días):** el día más cargado de futbol gastó 1,410 de 7,500
(sábado 5 de diciembre); el de la NFL, 1,249 (domingo 6). Hoy una pasada en vivo pide 2
peticiones por liga viva más el detalle.

Correr **la ingesta entera** cada minuto multiplicaría la parte en vivo por cinco: un sábado
cargado se acercaría al tope. No hace falta. Propongo una **pasada ligera** aparte:

| | Hoy | Propuesta |
|---|---|---|
| Ingesta completa en vivo | Cada 5 min | Igual, sin cambios |
| Pasada ligera «marcador» | — | Cada minuto, **solo si `ligas_por_ingerir` da algo vivo**. Futbol: `/fixtures?live=` con los ids de nuestras ligas, **una petición para todas**. NFL: una petición por día de juego |
| Costo | — | Como mucho 60 por hora por deporte: unas 600–700 un sábado o un domingo |
| Qué hace | — | Marcador, minuto y estado → `calificar()` del partido → Live Activities. Nada de detalle, noticias ni Pronos |

**Sin verificar:** que el parámetro `live` de API-Football acepte varios ids juntos (la
documentación dice que sí) y qué filtro de vivo tiene la API de la NFL; se prueba en el paso 3
con peticiones reales antes de escribir nada. Vercel deja crons cada minuto en el plan Pro, y
el nuestro ya corre uno cada 5, que en Hobby no se permite.

Esto **también mejora la app**: En vivo, Último en pie y los avisos de resultado verían el gol
hasta cuatro minutos antes, sin tocar su código.

---

## 5. El widget de inicio

**El límite que manda:** el widget no pide nada; la app escribe y el widget dibuja. La app
escribe cuando la abres y, en segundo plano, cuando llega un push silencioso tras `calificar()`.
**iOS no garantiza despertar la app** con un push silencioso (Apple los raciona): los puntos
del widget pueden quedarse en tu último vistazo. Lo que sí es exacto siempre son las cuentas
atrás, porque las lleva el sistema con la línea de tiempo.

Tres contenidos posibles (la forma, en el paso 2):

| | Qué enseña | Se mantiene al día solo |
|---|---|---|
| **Cierra pronto** | La liga que cierra antes, «Cierra en 2 h 14 min» (corre sola) y cuántos te faltan | Sí: la cuenta atrás es nativa; «te faltan» se corrige al abrir la app |
| **Tu jornada** | Tus puntos de la jornada, tu lugar en el país y el duelo con Pronos | No: al último vistazo, con la hora en chico |
| **Último en pie** | Tus vidas, tu elección de la jornada y cuándo cierra | La cuenta atrás sí; las vidas al último vistazo |

**Tamaños propuestos.** iOS: chico (uno de los tres), mediano (cierra pronto + tu jornada) y
los de pantalla de bloqueo (circular: tus puntos; rectangular: cierra pronto). En iOS 17+, el
widget se configura con «Liga» (tus ligas, opción dinámica). Android: uno mediano, el mismo
contenido sin configurar. Tocar el widget abre la pantalla que toca (`jaffett23://liga/...`).

**Lo que no hace:** guardar un marcador desde el widget. Los botones del widget no tienen red
ni pueden esperar a la base, y un marcador sin la validación del cierre en Postgres no se acepta.

---

## 6. Android: la notificación fija del partido

`expo-widgets` trae `CustomNotifications`: una notificación con nuestro diseño (marcador,
prendas, tu predicción, tus puntos), que se reemplaza en su lugar y puede ser fija mientras
dura el partido. Es lo más parecido a una Live Activity.

**El límite:** la pinta la app, no el servidor. Para que se actualice con la app cerrada, el
servidor manda un push de solo datos por FCM y la app despierta en segundo plano con
`expo-task-manager` (`Notifications.registerTaskAsync`) para redibujarla.

- Android sí despierta la app con un push de datos de prioridad alta, pero algunas marcas
  (Xiaomi, Huawei, Samsung con ahorro agresivo) lo cortan: **sin verificar** en un teléfono real.
- El diseño propio **no** recibe el trato de «Live Update» de Android 16 (la píldora en la barra
  de estado): Google lo reserva para plantillas del sistema. Sería una notificación normal, fija.
- Va por el servicio de Expo (ya lo usamos para FCM): no hay encargado nuevo.

**Recomendación:** que el código nativo entre en la 2.1.0 (porque después no se puede sin otra
compilación), pero que salga **apagado** (`funciones_activas.actividad_android`) hasta probarlo en
dos teléfonos de la prueba cerrada.

---

## 7. Las prendas sin escudos, dentro del widget

`@expo/ui` solo trae figuras básicas (rectángulo, cápsula, elipse); no hay trazos libres, así
que el jersey y el casco de `ui/Prenda.tsx` no se pueden dibujar ahí. Y las imágenes solo
pueden ser archivos locales del grupo compartido.

**Propuesta:** el sitio sirve cada prenda como PNG (`/prenda/[equipo].png`, hecho con el mismo
dibujo de `Prenda`, al tamaño exacto de la Live Activity) y la app descarga las de los equipos
de tus ligas al grupo compartido, una vez por semana o cuando cambian sus colores. Si una Live
Activity arranca por push con un equipo que aún no está descargado, se pinta su **cápsula de
dos colores** con las figuras básicas: sigue siendo la prenda, nunca un escudo.

**Sin verificar:** el tamaño máximo de imagen que acepta una Live Activity; se mide en la
compilación.

---

## 8. Lo que entra en la compilación 2.1.0

| Paquete o ajuste | Para qué | Nativo |
|---|---|---|
| `expo-iap` | Coin (ya decidido) | Sí |
| `expo-widgets` | Widgets, Live Activities, notificación de Android | Sí: crea la extensión `ExpoWidgetsTarget` |
| `@expo/ui` | Los componentes de SwiftUI y Compose del widget | Sí |
| `expo-task-manager` | Despertar la app con push de datos (widget y Android) | Sí |
| App Group `group.com.jaffett23.app` | Compartir datos entre la app y el widget | Capacidad nueva en el identificador (EAS la registra al compilar; sin verificar que lo haga solo con nuestra cuenta) |
| `NSSupportsLiveActivities` y frecuentes | Live Activities | Lo pone el plugin |
| Entitlement de push en la extensión | Push de Live Activity | Lo pone el plugin (`enablePushNotifications`) |
| Segundo identificador `com.jaffett23.app.ExpoWidgetsTarget` | La extensión necesita su propio perfil de aprovisionamiento | EAS lo crea; **Braulio lo aprueba en el primer `eas build` interactivo** |

**Lo que se queda fuera a propósito:** una app de Apple Watch (la tarjeta chica ya llega al
reloj), Live Activities iniciadas desde el sitio web (no existen) y widgets en la web.

**Riesgo honesto:** sin Mac no hay simulador ni vista previa de SwiftUI. El primer lugar donde
se ve un widget es el iPhone, y una extensión rota se arregla con otra compilación, no con OTA
(lo que sí viaja por OTA es lo que la app le pasa: textos, datos, qué partido). Por eso propongo
en §9 una compilación interna de prueba antes de la de tienda.

---

## 9. El camino propuesto

| Paso | Qué | Espera |
|---|---|---|
| 1 | Este documento | Tu validación de §10 |
| 2 | Artefacto con 3 variantes de cada pieza: Live Activity (bloqueo e Isla), widget chico y mediano, notificación de Android | Tu elección |
| 3 | Base (052 o la que siga), regla pura `actividad.ts` con pruebas, la pasada de cada minuto y el envío a APNs, con un ensayo que se deshace | Tu validación y que pongas las variables de APNs en Vercel |
| 4 | La app: la extensión en TSX, el registro de tokens, la descarga de prendas, el interruptor en Yo › Avisos | Tu validación |
| 5 | **Una** compilación 2.1.0 con perfil `preview` (interna) para iOS y Android, con Coin dentro: se prueban widgets, Live Activities y una compra de Sandbox en el iPhone | Tu prueba en el teléfono |
| 6 | La 2.1.0 de tienda, con lo que la prueba haya corregido | Tu validación |
| 7 | Encender, con la reaceptación de Coin | Tu decisión |

**Variables que pondrías en Vercel en el paso 3** (secretos: no van al chat ni al repositorio):
`APNS_LLAVE` (el contenido de la `.p8` de la v1), `APNS_LLAVE_ID` y `APNS_EQUIPO` (el Team ID,
`7Q4P7USD7V`, no es secreto). La llave no se revoca: la v1 la sigue usando.

---

## 10. Lo que necesito que decidas

| # | Pregunta | Recomiendo | Por qué |
|---|---|---|---|
| D1 | ¿La Live Activity sigue **un partido** (como la v1), **tu jornada entera** (tus puntos acumulados y los partidos en juego), o un partido con «+2 en juego»? | Que el artefacto del paso 2 enseñe las tres y elijas viéndolas | Es la decisión que más cambia la forma; la v1 eligió uno a la vez y funcionaba |
| D2 | ¿Último en pie tiene su propia Live Activity (tu equipo elegido, verde, ámbar o rojo)? | Sí, y gana el turno sobre la quiniela cuando te cuesta una vida | Es el momento de más tensión del juego y ya tiene sus tres colores |
| D3 | ¿El servidor la arranca solo al pitazo (push-to-start) o solo si abres la app? | Solo al pitazo, en iOS 17.2+; en 16.4–17.1, al abrir la app | Es para lo que sirve: que aparezca sin buscarla |
| D4 | ¿Un **séptimo interruptor** «En vivo en tu pantalla», encendido de inicio? | Sí. Cambia la regla «seis interruptores» de `CLAUDE.md` | Sin interruptor no hay forma de apagarla salvo en Ajustes del sistema |
| D5 | ¿Las actualizaciones de la Live Activity cuentan para el **tope de 3 avisos** y el horario de 8 a 22? | No cuentan ni se callan de noche (no suenan); el **arranque** sí respeta el interruptor | No son avisos: no suenan ni vibran; el partido del lunes por la noche termina después de las 22 |
| D6 | ¿Pasada ligera **cada minuto** con algo en juego? | Sí (§4) | Sin ella un gol llega hasta 6 minutos tarde, y la Live Activity pierde su razón de ser |
| D7 | ¿Qué enseña el widget de inicio? | Chico: **cierra pronto**. Mediano: cierra pronto + tu jornada. Bloqueo: tus puntos y cierra pronto. Último en pie como opción del chico | Lo único que se mantiene exacto sin abrir la app es la cuenta atrás |
| D8 | ¿Android lleva la **notificación fija** del partido? | Código en la 2.1.0, apagada hasta probarla en dos teléfonos | Lo nativo no se puede agregar después sin otra compilación |
| D9 | ¿El reloj? | Solo la tarjeta chica (sale gratis); **sin app de reloj** | Una app de reloj es otro producto y otra revisión de Apple |
| D10 | ¿Una compilación **interna** de prueba antes de la de tienda (paso 5)? | Sí, la misma para Coin y widgets | Sin Mac, el iPhone es el único simulador, y una extensión rota no se arregla por OTA |

---

## Fuentes

- Código de `expo-widgets@58.0.31` y `@expo/ui@58.1.0` en npm (leído el 7 dic 2026).
- [Expo · Widgets (SDK 58)](https://docs.expo.dev/versions/latest/sdk/widgets/)
- [Expo · Live Activities con Expo, cliente y servidor](https://expo.dev/blog/live-activities-with-expo-end-to-end-client-and-backend)
- [Expo · Widgets de iOS y Live Activities](https://expo.dev/blog/ios-widgets-and-live-activities-in-expo)
- [software-mansion-labs/expo-live-activity (archivado)](https://github.com/software-mansion-labs/expo-live-activity)
- [Android 16 · Live Updates](https://proandroiddev.com/live-updates-in-android-16-exploring-the-next-evolution-of-notifications-1a5cf5de2068)
