# Fantasy · paso 1, descubrimiento

Tema 6 de la Etapa 6. Braulio pidió el 7 de diciembre de 2026 empezarlo **a la par de Coin**,
adelantándolo en el orden fijado ese mismo día. Escrito el 7 de diciembre de 2026, **sin
código, sin SQL y sin diseño**: espera validación antes del paso 2.

Lo que se dice aquí se comprobó en el repositorio (`main` e9eaeca), en la base `jaffett23-v2`
(lectura del 7 de diciembre de 2026, 20:30 UTC) y con peticiones reales a API-Sports ese mismo
día (13 peticiones de futbol, 4 de NFL). Lo que no se pudo comprobar lleva «sin verificar».

---

## 0. En diez líneas

1. **En futbol, los datos de Fantasy ya llegan gratis.** El detalle que la ingesta pide hoy
   (`/fixtures?ids=`, 20 partidos por petición) trae las cifras de cada jugador. Solo no se
   guardan. Costo extra por jornada: prácticamente cero.
2. **En la NFL cuestan una petición por juego** cada vez que se piden, y llegan en vivo
   (comprobado en el Monday Night del 7 de diciembre). Hoy se piden una sola vez, al terminar. Para una jornada en vivo serían unas 550 peticiones más un domingo, de un cupo de
   7,500 que hoy anda en unas 1,100. Cabe.
3. **Los datos tienen huecos que obligan a calcular cosas nosotros:** en futbol, los goles
   recibidos del portero vienen vacíos y no hay minuto de entrada ni de salida; en la NFL, los
   goles de campo por distancia vienen en cero. Todo se puede sacar de los eventos que ya
   guardamos.
4. **La Liga MX no tiene lesionados en el proveedor.** Se compensa con cambios automáticos
   desde la banca si un titular no juega.
5. **El calendario manda más que la técnica.** La NFL termina su temporada regular en enero: un
   Fantasy de NFL que llegue a finales de enero solo tendría playoffs. El Clausura 2027 de la
   Liga MX arranca en enero, de cero (fecha sin verificar: el calendario aún no sale).
6. **Recomiendo arrancar con una sola liga: la Liga MX, en el Clausura 2027**, con las reglas de
   futbol escritas para que LaLiga, Premier y Serie A se enciendan con una fila. La NFL, en
   septiembre de 2027.
7. **Formato recomendado:** plantilla de toda la edición con presupuesto, capitán y cambios por
   jornada. Respeta «una plantilla, muchos rankings»: país, amigos y grupos son consultas sobre
   la misma fila, como en la quiniela.
8. **«Sin premios» se sostiene igual que en la quiniela.** Las dos reglas nuevas que propongo
   escribir: **Coin nunca toca Fantasy** (ni cambios extra ni comodines de pago) y **el pozo
   sigue solo en grupos de quiniela** en la primera versión.
9. **No pide compilación nativa.** Todo viaja por OTA. Lo único nativo posible, una Live
   Activity de tu jornada de Fantasy, solo vale la pena si se decide antes de la compilación de
   los widgets.
10. **Hay doce decisiones tuyas** antes del artefacto (§9). Ninguna es técnica; todas son de
    juego.

---

## 1. Qué hay hoy

| Pieza | Estado |
|---|---|
| Selector de Inicio | `home/SelectorJuego.tsx` ya tiene el tipo `fantasy`; en Inicio es una tarjeta «Pronto» |
| Grupos | El enum `modalidad` (001) ya admite `fantasy` |
| Pozo | `crear_pozo` (040) aborta con `solo_quiniela` si el grupo no es de quiniela |
| Tablas reservadas | `fantasy_plantillas` y `estadisticas_jugador`: nombres reservados en `docs/etapa-2/02-modelo-datos.md`, **sin crear** |
| Catálogo de jugadores | No existe. Solo `nfl_posiciones` (047): id de proveedor y posición de los jugadores de la NFL, para las bajas |
| Detalle de futbol | `detalle.ts` ya lee `players` del detalle para «los mejores del partido» (nombre, minutos, calificación, tiros, goles, asistencias, pases) y tira el resto |
| Detalle de NFL | `/games/statistics/players` se pide una vez al terminar y se queda con tres líderes (pase, carrera, recepción) |
| Reglas | Ninguna escrita. `ESTADO.md` §3 lo dice: «Qué falta, y es casi todo» |
| Siguiente migración | **052** (confirmado en `main`: la última es `051_coin.sql`). Si Coin toma otra antes, Fantasy usa la que siga |

---

## 2. Los datos que da el proveedor

### Futbol (API-Football, comprobado el 7 de diciembre de 2026)

**Por partido, gratis.** El partido Newcastle 0–1 Sunderland (Premier, 6 de diciembre) trajo, en
la misma respuesta del detalle, **20 jugadores por equipo** con:

| Grupo | Cifras |
|---|---|
| Juego | minutos, dorsal, posición (G, D, M, F), calificación 0–10, capitán, suplente |
| Goles | goles, asistencias, atajadas, **goles recibidos (vacío)** |
| Tiros y pases | tiros totales y a puerta, pases, pases clave, precisión |
| Defensa | entradas, bloqueos, intercepciones, duelos ganados, regates |
| Disciplina | faltas cometidas y recibidas, amarillas, rojas |
| Penales | anotados, fallados, atajados, provocados, cometidos (varios vacíos) |

**Huecos encontrados en la muestra:**

- `goals.conceded` vino **vacío también en los porteros**. La portería en cero y los goles
  recibidos se calculan con el marcador y los minutos en cancha.
- **No hay minuto de entrada ni de salida.** Hay que sacarlo de los eventos de cambio que ya
  guardamos (`partido_eventos`). Sin eso no se sabe si un defensa estaba en la cancha cuando cayó
  el gol.
- Aparecen jugadores con 0 minutos (los porteros suplentes) y un jugador con 22 minutos marcado
  como «no suplente». La regla debe fiarse de los minutos y de los eventos, no de esa bandera.
- La calificación 0–10 es del proveedor y no se sabe cómo se calcula. No recomiendo puntuar con
  ella.
- **En vivo: sin verificar.** La ingesta pide el detalle cada 5 minutos mientras se juega; falta
  comprobar que `players` se llena durante el partido y no solo al final. Se mide con el
  siguiente partido de nuestras ligas que esté en juego, con una o dos peticiones.

**Catálogo de jugadores:**

| Endpoint | Qué da | Costo |
|---|---|---|
| `/players/squads?team=` | Plantilla actual: id, nombre, edad, dorsal, posición. Liverpool: 32 | 1 por equipo |
| `/players?league=&season=` | Cifras de la temporada de cada jugador, de 20 en 20 | Liga MX 29 páginas, LaLiga 31, Premier 28, Serie A 33, Champions 94 |

Las dos respuestas mandan foto de cada jugador: **no se usa** (regla de la casa). El jugador se
pinta con su dorsal y la prenda de su equipo.

### NFL (API American-Football, comprobado el 7 de diciembre de 2026)

`/games/statistics/players?id=21693` (Falcons–Lions, semana 13) trajo, por equipo, nueve grupos
con el id de cada jugador:

| Grupo | Cifras útiles |
|---|---|
| Passing | completos/intentos, yardas, TD, intercepciones, capturas, dos puntos |
| Rushing | acarreos, yardas, TD, dos puntos |
| Receiving | objetivos, recepciones, yardas, TD, dos puntos |
| Fumbles | totales, **perdidos**, recuperados, TD |
| Defensive · Interceptions | tackleadas, capturas, pases defendidos, intercepciones, TD |
| Kicking | goles de campo hechos/intentados, extra puntos, puntos |
| Kick_returns · Punt_returns | regresos y TD |

**Huecos:** los goles de campo **por distancia vienen en cero** aunque hubo uno de 42 yardas. Se
sacan de las anotaciones (`/games/events`, ya se piden: «43 Yd Field Goal»). La defensa por
equipo (capturas, intercepciones, puntos permitidos) sale de las estadísticas por equipo y del
marcador, que también ya se piden.

**En vivo: comprobado el 8 de diciembre de 2026, 02:40 UTC.** En el Monday Night (Cowboys en
Seahawks, segundo cuarto, 2:00 por jugar, 27–10), `/games/statistics/players?id=21705` ya traía a
los dos equipos con sus nueve grupos, y cuadraba con las seis anotaciones de `/games/events`: los
dos TD de carrera de Charbonnet, los dos de Barner, el TD de recepción de Lamb (67 yardas, pase de
Prescott), el gol de campo de 29 de Aubrey y el extra punto fallado de Myers (3/4). Las cifras por
jugador se actualizan durante el juego, así que la jornada en vivo de la NFL se puede seguir con
la misma petición cada 5 minutos. Los goles de campo por distancia seguían en cero en vivo.

---

## 3. Cuánto cuesta en peticiones

Consumo de hoy, lunes 7 de diciembre a las 20:30 UTC: futbol 389 de 7,500 y NFL 362 de 7,500
(`/status`). Vence el plan el 28 de diciembre de 2026: **hay que renovarlo**, con o sin Fantasy.

| Qué | Futbol (por liga) | NFL |
|---|---|---|
| Cifras por jugador en vivo | **0 extra**: vienen en el detalle | ~42 por juego (cada 5 min, 3.5 h). Domingo de 13 juegos: **~550**. Cada 10 min: ~275 |
| Cierre de la jornada (corrección del proveedor al día siguiente) | 1 por cada 20 partidos | 1 por juego: 16 |
| Plantillas | 18–20 por semana | 0 extra: `nfl_posiciones` ya pide las 32 cada semana |
| Cifras de temporada (para precios) | ~30 por semana | ~32 por semana (`/players/statistics` por equipo, sin verificar el paginado) |
| **Domingo típico, todo junto** | igual que hoy | ~1,100 de hoy + ~600 = **~1,700 de 7,500** |

Las dos API tienen cupos separados: lo de la NFL no le quita al futbol.

---

## 4. Qué ligas primero

El calendario decide más que la técnica:

| Liga | Dónde va su temporada | Para estrenar Fantasy |
|---|---|---|
| **Liga MX** | Apertura 2026 en la final. **Clausura 2027 en enero**: el de 2026 arrancó el 9 de enero; el de 2027 aún no está en el proveedor (sin verificar) | **Ideal:** torneo de cero, 17 jornadas, el público es de México. Contra: sin lesionados en el proveedor |
| Premier · LaLiga · Serie A | Jornada 15 de 38. Su segunda edición de Último en pie empieza en la jornada 20 (primeros días de enero) | Bien para una segunda tanda: la «edición» de Fantasy podría coincidir con la de Último en pie |
| NFL | Semana 14 de 18. La regular termina hacia el 10 de enero; Super Bowl el 14 de febrero | **Mala para estrenar:** solo quedarían playoffs. Mejor septiembre de 2027 |
| Champions | Fase de liga hasta enero; luego eliminatorias de pocos partidos | No recomiendo Fantasy de Champions |

El uso de la v2 desde el relevo (30 días, 3–4 personas por liga) es demasiado chico para
decidir por demanda.

**Recomendación:** arrancar con la **Liga MX, Clausura 2027**. Apuntar a la jornada 1 es
apretado (unas cinco semanas, con fiestas, Coin y los widgets en paralelo). Plan B honesto:
arrancar en la jornada 3 o 4; la tabla de la edición empieza ahí y nadie queda en desventaja
porque nadie jugó antes.

---

## 5. El formato

### 5.1 Tres formatos posibles

| | A · Plantilla de la edición (recomendado) | B · Alineación nueva cada jornada | C · Draft por grupo |
|---|---|---|---|
| Cómo | Se arma una vez con presupuesto; cada jornada se hacen pocos cambios y se elige capitán | Cada jornada se arma de cero con presupuesto | El grupo se reparte a los jugadores por turnos; nadie repite |
| Encaja con «una predicción, muchos rankings» | **Sí**: una plantilla por persona y edición | Sí | **No**: la plantilla depende del grupo; no hay tabla por país |
| Quien llega tarde | Juega desde su jornada; la tabla de jornada le sirve desde el día uno | Sin desventaja | Necesita que todo el grupo esté |
| Esfuerzo semanal | Bajo: la plantilla se queda | Alto | Medio, y exige coordinarse |
| Pantallas | Las de B más los cambios | Las menos | Las más (el draft en vivo) |

### 5.2 La propuesta dentro de A (borrador, para que la elijas o la cambies)

- **Edición = torneo** (Liga MX) o **mitad de temporada** (las europeas, como Último en pie).
- **Plantilla de 14:** 11 titulares y 3 en la banca. Un portero, de 3 a 5 defensas, de 2 a 5
  medios y de 1 a 3 delanteros. Como mucho 3 del mismo equipo.
- **Presupuesto de 100**, precios entre 4.0 y 13.0.
- **Capitán con doble puntaje.** Si no juega, cuenta el vicecapitán.
- **Cambios:** 2 por jornada, no se acumulan, sin cambios extra. Antes de la primera jornada
  de cada quien, ilimitados.
- **Cierre, la regla de la casa:** cada jugador queda fijo a la hora de inicio de **su** partido,
  validado contra el reloj de Postgres. El capitán se puede cambiar hasta que empiece el partido
  del capitán.
- **Banca automática:** si un titular termina la jornada con 0 minutos, entra el primero de la
  banca que haya jugado y deje una formación válida. Es lo que tapa el hueco de los lesionados
  de la Liga MX.
- **Precios fijos toda la edición** en la primera versión. Precios que suben y bajan dan juego,
  pero también más errores y más preguntas; se pueden sumar en la segunda edición.
- **Puntos (borrador):**

  | Acción | POR | DEF | MED | DEL |
  |---|---|---|---|---|
  | Jugar 1–59 min · 60 o más | 1 · 2 | 1 · 2 | 1 · 2 | 1 · 2 |
  | Gol | 6 | 6 | 5 | 4 |
  | Asistencia | 3 | 3 | 3 | 3 |
  | Portería en cero (60 min o más en cancha) | 4 | 4 | 1 | 0 |
  | Cada 3 atajadas | 1 | — | — | — |
  | Penal atajado · penal fallado | 5 · −2 | −2 | −2 | −2 |
  | Cada 2 goles recibidos en cancha | −1 | −1 | — | — |
  | Amarilla · roja · autogol | −1 · −3 · −2 | igual | igual | igual |

  Sin la calificación del proveedor. Es una tabla de cifras que cualquiera puede comprobar.
- **Desempate en tablas**, en el espíritu de la quiniela: más puntos, luego mejor jornada, luego
  quien completó su plantilla antes.
- **Sin comodines** (triple capitán, banca que suma, etc.) en la primera versión.

La NFL tendría su propia tabla de puntos (medio punto por recepción, 6 por TD, −2 por balón
perdido, goles de campo por distancia, defensa por equipo). Se escribe cuando toque, en 2027.

---

## 6. Chispas, retos, pozo, Coin y Pronos

| Tema | Hoy | Propuesta |
|---|---|---|
| **Chispas** | Se ganan con los retos de quiniela y de Último en pie | Retos propios de Fantasy, con la misma maquinaria (`retos_tipos`, `resolver_retos`), por ejemplo «capitán con 10 o más». Se apagan y encienden con una fila. Dos o tres al principio |
| **Pozo Social** | Solo en grupos de quiniela, por jornada | **Se queda así** en la primera versión. Abrirlo a Fantasy cambia una regla del negocio y la función `crear_pozo` |
| **Coin** | Corazones de Último en pie y accesorios | **Nunca toca Fantasy.** Ni cambios extra, ni comodines, ni presupuesto. Escribirlo como regla: un juego de habilidad donde se compra ventaja deja de serlo, y los términos de Coin ya separan la tabla del país |
| **Pronos** | Juega quiniela y Último en pie | Que arme su plantilla con un modelo que maximiza puntos esperados con el presupuesto. Necesita proyecciones por jugador, que no existen. Propongo que entre en un paso propio, después del estreno |
| **Avisos** | Tope de 3 al día, seis interruptores | Uno solo: «tu capitán no está en el once» cuando salen las alineaciones. ¿Cuenta para el tope y lleva interruptor propio? |

---

## 7. «Sin premios» y lo legal

- **Sin costo, sin apuestas, sin premios: igual que la quiniela.** Fantasy sin dinero es un
  juego de conocimiento. Lo que protege es que no haya premio (Ley Federal de Juegos y
  Sorteos), y Fantasy no lo tiene.
- **Corrección a un documento:** `docs/etapa-1/03-viabilidad-legal-fiscal.md` dice que el piloto
  de fantasy diario con dinero de Google en México terminó en junio de 2026. La página de ayuda
  de Google en su versión de enero de 2026 lo describe como vigente. **Sin verificar** cuál es
  cierta hoy. No nos afecta: aquí no hay dinero.
- **Nombres de jugadores reales:** se usan como hechos públicos (nombre, equipo, cifras), sin
  foto, sin escudo y sin logotipo. En Estados Unidos hay precedente a favor de ese uso en
  fantasy (CBC contra MLB Advanced Media, 2007); **en México sin verificar**. Prudente: nada de
  fotos, nada de «oficial», y un renglón en las reglas que lo diga.
- **Tiendas:** Apple y Google solo piden licencia para fantasy con dinero. Sin dinero no aplica.
- **Términos:** Fantasy necesita su sección en `packages/legal/reglas`. Agregar un juego es,
  en mi lectura, un cambio **menor** (no quita derechos ni cambia lo que ya aceptaste). Si Coin
  se enciende antes con su cambio material y su reaceptación, conviene que la sección de Fantasy
  viaje en esa misma versión para no pedir dos veces.

---

## 8. Lo que pide compilación nativa

**Nada.** Reanimated, Gesture Handler, react-native-svg y expo-haptics ya están en la app; la
cancha, arrastrar jugadores y la jornada en vivo se hacen con eso. Todo llega por OTA.

**Lo único nativo posible:** una Live Activity o un widget de «tu jornada de Fantasy». Va en la
misma compilación que los widgets (turno 4) **solo si se decide antes** de esa compilación; si
no, espera a la siguiente.

---

## 9. Lo que te toca decidir

Cada una con mi recomendación. Basta con «de acuerdo con todo» o con las que cambies.

| # | Decisión | Recomiendo |
|---|---|---|
| D1 | ¿Arranca con una sola liga? ¿Cuál? | Sí: **Liga MX, Clausura 2027** |
| D2 | ¿Jornada 1 o plan B (jornada 3–4)? | Apuntar a la 1; si no llega, abrir en la que toque sin forzar |
| D3 | Formato | **A**, plantilla de la edición |
| D4 | Plantilla, presupuesto y tope por equipo | 11 + 3, 100, 3 por equipo (§5.2) |
| D5 | Cambios por jornada | 2, no acumulables, sin extras |
| D6 | Precios | Fijos toda la edición; los pone un cálculo y se corrigen en el panel |
| D7 | Tabla de puntos | La de §5.2 como punto de partida; se cierra en el paso 2 |
| D8 | Desempate | Puntos, mejor jornada, quien completó antes |
| D9 | Coin | Nunca toca Fantasy, escrito como regla |
| D10 | Pozo en grupos de Fantasy | No en la primera versión |
| D11 | Pronos en Fantasy | Sí, pero en un paso propio después del estreno |
| D12 | Live Activity de Fantasy en la compilación de los widgets | No por ahora |

---

## 10. Propuesta de alcance y de pasos

**Alcance de la primera versión:** Fantasy de la Liga MX, formato A, tablas de jornada y de
edición por país, amigos y grupos de Fantasy, dos o tres retos con Chispas, un aviso. Sin pozo,
sin Coin, sin comodines, sin precios que cambian, sin Pronos (llega después), sin NFL.

| Paso | Qué | Entrega | Compuerta |
|---|---|---|---|
| **1** | Este descubrimiento | Este documento | Tu validación y las decisiones D1–D12 |
| **2** | Reglas cerradas y el artefacto | Las reglas escritas en `docs/etapa-6/decisiones.md`; artefacto con **3 variantes** de las tres piezas clave: armar la plantilla (cancha o lista), la jornada en vivo y la tabla | Eliges o mezclas |
| **3** | Base y reglas puras | `packages/reglas/src/fantasy-futbol.ts` con sus pruebas; migración 052 (o la que siga) con catálogo, plantillas, cifras por jugador, puntos y tablas; RLS (nadie ve una plantilla ajena antes del cierre de cada jugador); validación de presupuesto, posiciones, tope por equipo y cierre en Postgres. Ensayo en transacción que se deshace; el `.sql` en `/mnt/project-files/` para el SQL Editor | Lo corres y validas |
| **4** | Ingesta | Guardar `players` completo del detalle, minutos en cancha desde los eventos, plantillas semanales, cálculo de puntos al cerrar | Una jornada real medida |
| **5** | App y panel | Las pantallas elegidas, por OTA; panel de precios y jugadores. Prueba a 390 px con cuentas temporales | Lo pruebas en el teléfono |
| **6** | Legal y encendido | La sección de reglas en español e inglés; `funciones_activas.fantasy` en `true` | Tu visto bueno |
| 7 | Pronos en Fantasy | Proyecciones por jugador y su plantilla | Aparte |
| 8 | Las europeas y la NFL | Una fila por liga; la tabla de puntos de la NFL | Aparte, 2027 |

---

## Fuentes (consultadas el 7 de diciembre de 2026)

- API-Football v3: `/status`, `/fixtures?league=39&date=2026-12-06`, `/fixtures?id=1557504`,
  `/players/squads?team=40`, `/players?league={262,140,39,135,2}&season=2026&page=1`,
  `/fixtures/rounds?league=262&season=2026`, `/leagues?id=262&current=true`.
- API American-Football v1: `/status`, `/games?league=1&date=2026-12-06` y `2026-12-08`,
  `/games/statistics/players?id=21693`.
- `docs/proveedores/datos-disponibles.html` (28 de noviembre de 2026).
- [Google Play · Real-money gambling, games and contests](https://support.google.com/googleplay/android-developer/answer/12918670)
  y [Android Developers Blog, enero de 2024](https://android-developers.googleblog.com/2024/01/a-new-approach-to-real-money-games-on-google-play.html).
- [Fox Sports México: inicio del Clausura 2026](https://www.foxsports.com.mx/2026/01/05/liga-mx-cuando-empieza-el-torneo-clausura-2026-y-cuales-son-los-partidos-de-la-jornada-1/)
  y [SI: fechas del Clausura 2026](https://www.si.com/soccer/2026-liga-mx-clausura-key-dates-format-historic-toluca-win).
