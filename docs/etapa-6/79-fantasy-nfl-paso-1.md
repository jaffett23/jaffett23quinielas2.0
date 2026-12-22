# Etapa 6 · 79 · Fantasy de la NFL · paso 1 (viabilidad y decisiones)

21 de diciembre de 2026. Braulio lo puso en la prioridad 5 (entre los simuladores y el Fantasy de
la Champions) y pidió subirlo a producción en cuanto esté listo, para probarlo con quienes ya
juegan. Este paso fija viabilidad y reglas **sin código, sin SQL y sin diseño**: nada se construye
hasta que Braulio valide D1–D14.

Comprobado hoy en el repositorio (`main` 91d7da4), en la base `jaffett23-v2` (solo lectura) y con
3 peticiones a API-Sports de americano (`/status`, `/games/statistics/teams?id=21705`,
`/games/statistics/players?id=21705`). Lo que no se pudo comprobar lleva «sin verificar».

---

## 0. En diez líneas

1. **Los datos alcanzan, también para la defensa.** Por jugador: pase, carrera, recepción, balones
   perdidos, dos puntos, regresos y pateo. Por equipo, en otra petición que ya se hace:
   capturas, intercepciones, balones recuperados, safeties, TD de la defensa y **puntos
   permitidos**. Las cifras por jugador llegan en vivo (medido el 8 de diciembre).
2. **Un solo hueco:** los goles de campo por distancia vienen en cero; la distancia sale de las
   anotaciones («43 Yd Field Goal»), que ya se piden.
3. **El calendario es corto:** quedan las semanas 16, 17 y 18 y los playoffs. La temporada regular
   **no termina el 4 de enero sino el 10** (la semana 17 acaba el lunes 4; la 18 es el 9–10 de
   enero, con horario aún por confirmar).
4. **Recomiendo una sola edición «NFL 2026» que arranque en la semana 17 (jueves 31 de diciembre) y
   llegue al Super Bowl (14 de febrero): 6 jornadas.** Si no llegamos al 31, arranca en la 18; los
   playoffs entran sí o sí.
5. **Los playoffs ya están resueltos en la base:** la Champions (066) trajo cambios libres antes de
   cada ronda, sello «Fuera» y «Descansa» y tope por equipo que crece. La NFL los reutiliza tal cual.
6. **Lo nuevo es la plantilla:** 9 titulares (QB, 2–3 RB, 2–3 WR, 1–2 TE, K y una **defensa**) más
   3 en la banca, y una tabla de puntos propia (PPR, en enteros).
7. **La base hoy es de futbol por construcción** (posiciones POR/DEF/MED/DEL, 11 titulares, cifras
   de futbol). Recomiendo **generalizar las mismas tablas** en la 081, no hacer un Fantasy aparte:
   una plantilla, un presupuesto, una tabla y una Live Activity para todos los deportes.
8. **Costo:** ~225 peticiones una sola vez para los precios y ~550 un domingo de 13 juegos en vivo,
   de un cupo de 7,500 (hoy van 740). **El plan Pro vence el 28 de diciembre: hay que renovarlo**
   antes de la semana 17, con o sin Fantasy.
9. **No pide compilación.** Todo viaja por OTA, incluida la Live Activity (su diseño es JS).
10. **Se prende cargando precios**, como LaLiga, Premier y Serie A: `funciones_activas.fantasy` ya
    está encendido.

---

## 1. Qué hay hoy

| Pieza | Estado |
|---|---|
| Fantasy | Encendido. LaLiga, Premier y Serie A de prueba; Liga MX Clausura y Champions con precios cargados para enero. 2 personas con plantilla |
| Reglas puras | `packages/reglas/src/fantasy.ts`: puntos de futbol, plantilla 11 + 3, cambios, banca automática, retos, presupuesto, lugares y la sección de eliminatorias (tope, ida y vuelta, cambios libres, Fuera/Descansa) |
| Base | 055 (tablas y funciones), 056 (Live Activity), 066 (equipo por edición, eliminatorias), 073 («Más de 25» = +3) |
| Candados de futbol en la base | `fantasy_jugadores.posicion` ∈ {POR, DEF, MED, DEL}; `fantasy_plantillas.titulares` = 11 y `banca` = 3; `fantasy_cifras` con columnas de futbol (minutos ≤ 150, goles, amarillas…); `ultimo_motivo` con motivos de futbol |
| NFL en la base | Temporada 5 (2026): 223 partidos terminados de la semana 1 a la 15; `nfl_posiciones` con 2,555 jugadores y su posición (047); bajas por jugador (049); simulador (072) |
| Playoffs en la ingesta | `mapeo.ts` ya convierte la postemporada en jornadas de tipo `eliminatoria`: Comodines, Divisional, Campeonatos de conferencia y Super Bowl. Aparecen cuando el proveedor las publica |
| Cifras por jugador hoy | `/games/statistics/players` se pide **una vez al terminar** y se queda con tres líderes |
| Siguiente migración | **081** (la 080 es de marketing) |
| Siguiente artefacto | **80** |

---

## 2. Calendario

En la base (temporada 5) y en [Wikipedia, 2026 NFL season](https://en.wikipedia.org/wiki/2026_NFL_season)
y [Paramount+](https://www.paramountplus.com/sneak-peak/nfl-playoff-schedule/). Las fechas de los
playoffs no las ha publicado el proveedor todavía (sin verificar contra la NFL).

| Jornada | Partidos | Fechas (hora de CDMX) | Equipos que juegan |
|---|---|---|---|
| Semana 16 | 16 | jue 24 – lun 28 dic | 32 |
| **Semana 17** | 16 | **jue 31 dic 19:15** – lun 4 ene | 32 |
| Semana 18 | 16 | sáb 9 – dom 10 ene (horario por confirmar) | 32 |
| Comodines | 6 | 16–18 ene | 12 (2 descansan) |
| Divisional | 4 | 23–24 ene | 8 |
| Campeonatos de conferencia | 2 | 31 ene | 4 |
| Super Bowl LXI | 1 | 14 feb | 2 |

La semana 16 no llega: hoy es lunes y faltan tres pasos con compuerta. La semana 18 tiene un
riesgo propio: los equipos ya clasificados descansan a sus titulares, y eso se sabe tarde.

---

## 3. Los datos que da el proveedor

**Por jugador** (`/games/statistics/players`, 1 petición por juego, en vivo):

| Grupo | Cifras que se usan |
|---|---|
| Passing | yardas, TD, intercepciones, dos puntos |
| Rushing | yardas, TD, dos puntos |
| Receiving | recepciones, yardas, TD, dos puntos |
| Fumbles | perdidos |
| Kick_returns · Punt_returns | TD de regreso |
| Kicking | goles de campo hechos/intentados, extra puntos hechos/intentados. **Por distancia, en cero** |

**Por equipo** (`/games/statistics/teams`, ya se pide para el detalle): `sacks`, `interceptions`,
`fumbles_recovered`, `safeties`, `int_touchdowns` y `points_against`. Comprobado hoy con el
Cowboys–Seahawks del 7 de diciembre: Seattle 2 capturas, 2 intercepciones, 1 balón recuperado.

**Las anotaciones** (`/games/events`, ya se piden): la distancia de cada gol de campo y los TD de la
defensa o de equipos especiales que no traiga la hoja.

**Sin verificar:**
- Si un jugador que estuvo en el campo sin registrar ninguna cifra (un TE que solo bloqueó) aparece
  en la hoja. Supongo que no: para la banca automática contaría como «no jugó» (D9).
- Si `points_against` descuenta los puntos que anotó la ofensiva rival con la defensa propia fuera
  (TD de regreso de intercepción del rival). Las ligas de fantasy comunes no los descuentan; se
  mide en el paso 3 con un partido que lo tenga.

---

## 4. Cuánto cuesta

| Qué | Peticiones de americano |
|---|---|
| Precios: cifras de las semanas 1–16 (una vez) | ~240 por jugadores + las anotaciones que no estén guardadas (≤ 240) |
| En vivo, cada 5 minutos por juego | ~42 por juego · domingo de 13: **~550** |
| Cierre de la jornada (corrección del día siguiente) | 1 por juego |
| Playoffs | 6 · 4 · 2 · 1 juegos: menos que cualquier domingo de temporada |

Hoy el americano va en **740 de 7,500**. Un domingo de semana 17 con Fantasy: ~1,700. Cabe holgado.
**El plan vence el lunes 28 de diciembre** (lo dice `/status`): sin renovarlo se cae también la
quiniela, el simulador y las bajas.

---

## 5. La técnica: generalizar, no duplicar

| | A · Las mismas tablas, por deporte (recomendada) | B · Tablas aparte `fantasy_nfl_*` |
|---|---|---|
| Plantilla, presupuesto, tabla, cambios, Coin, Live Activity, retos | Se reutilizan | Se copian |
| Riesgo | Toca funciones que hoy sirven a LaLiga, Premier y Serie A en vivo | No toca lo que ya funciona |
| Mañana (más deportes) | Una fila de configuración | Otro juego de tablas |

Qué cambia con A, en la 081:
- `posicion` admite también `QB, RB, WR, TE, K, DEF_NFL`; la **defensa es una ficha** en
  `fantasy_jugadores` (una por equipo, «Defensa de Seattle»), con su propio id de proveedor.
- Titulares y banca se validan por deporte (11 + 3 en futbol, 9 + 3 en NFL), no con un candado fijo.
- `fantasy_cifras` guarda las cifras de la NFL en un `jsonb` aparte (`nfl`) y el disparador de
  puntos elige la tabla por deporte; los motivos de la Live Activity suman `td`, `yardas`, `fg`,
  `entrega`, `defensa`.
- Las reglas puras van en `packages/reglas/src/fantasy-nfl.ts`, con sus pruebas, gemelas de la 081.

**Para que A no rompa lo que juega hoy:** la 081 se ensaya con los ensayos de la 055, 056, 066 y 073
pasando encima (en local y en producción, dentro de una transacción que se deshace).

---

## 6. Las decisiones

Cada una con la recomendación. Basta con «de acuerdo con todo» o con las que cambies.

**D1 · La edición.** Una sola, «NFL 2026», de la **semana 17 al Super Bowl**: S17, S18, Comodines,
Divisional, Campeonatos y Super Bowl (6 jornadas). Si el 31 no está listo, arranca en la S18 sin
forzar; la tabla de la edición empieza en la primera jornada que se abra.

**D2 · El formato.** El de siempre: **una plantilla por persona y edición**, con cambios por
jornada. Los playoffs funcionan como las eliminatorias de la Champions: cada ronda es una jornada,
el eliminado se queda con el sello «Fuera» y suma 0, y en Comodines los dos primeros sembrados
llevan «Descansa».

**D3 · La plantilla: 9 titulares y 3 en la banca.**

| Posición | Titulares |
|---|---|
| QB | 1 |
| RB | 2 a 3 |
| WR | 2 a 3 |
| TE | 1 a 2 |
| RB + WR + TE | 6 en total (el lugar «flexible» sale solo de los rangos) |
| K | 1 |
| Defensa | 1 |

La banca, 3 de cualquier posición; como mucho 2 QB, 2 K y 2 defensas en los 12.
*Otra opción:* sin K (muchas ligas lo quitan; sus puntos son casi suerte).

**D4 · La tabla de puntos (PPR, todo en enteros).**

| Acción | Puntos |
|---|---|
| Cada 25 yardas de pase completas | 1 |
| TD de pase | 4 |
| Intercepción lanzada | −2 |
| Cada 10 yardas de carrera o de recepción completas | 1 |
| Recepción | 1 |
| TD de carrera, recepción o regreso | 6 |
| Conversión de dos puntos (pase, carrera o recepción) | 2 |
| Balón suelto perdido | −2 |
| **K:** gol de campo hasta 39 · 40–49 · 50 o más | 3 · 4 · 5 |
| **K:** gol de campo fallado · extra punto · extra punto fallado | −1 · 1 · −1 |
| **Defensa:** captura · intercepción · balón recuperado · safety | 1 · 2 · 2 · 2 |
| **Defensa:** TD (intercepción, balón suelto o regreso) | 6 |
| **Defensa, puntos permitidos:** 0 · 1–6 · 7–13 · 14–20 · 21–27 · 28–34 · 35 o más | 10 · 7 · 4 · 1 · 0 · −1 · −4 |

Enteros porque `puntos` es entero en toda la base y en las tablas; por eso la recepción vale 1 y no
½. Una plantilla común hace unos 100–130 puntos por jornada (sin verificar: se mide en el paso 3
con la temporada real).

**D5 · Capitán y vice, igual.** El capitán dobla; si no juega, dobla el vice.

**D6 · Precios.** La regla de la casa: **el mejor de cada posición vale 23 y nadie baja de 5**,
fijos toda la edición, playoffs incluidos. En la NFL recomiendo medir con **puntos por partido
jugado** (semanas 1–16, mínimo 4 partidos; con menos, precio de piso), no con el total: una lesión
de octubre no debe abaratar a quien ya volvió. El panel corrige.

**D7 · Presupuesto y retos.** Los mismos números: 150 que sube 3 por punto de reto, hasta 200; un
máximo de 4 puntos por jornada. Los retos, adaptados:

| Reto | Se logra cuando | Equivale a |
|---|---|---|
| **Nueve sumaron** | Tus 9 titulares (con la banca que entró) sumaron algo | Seis titulares |
| **Más de N** | Pasaste de N puntos en la jornada; N se fija en el paso 3 con la historia, para que salga una de cada dos o tres jornadas | Más de 25 |
| **Muro o ataque** | Tu defensa permitió 13 o menos, o tus jugadores anotaron 4 TD o más | Muro o goleada |
| **Sin entregas** | Ninguno de tus 9 lanzó intercepción ni perdió el balón | Juego limpio |

Que el presupuesto suba importa poco en 6 jornadas; lo recomiendo igual porque **ya está
construido** (tarjeta, libro, Live Activity) y da algo que perseguir cada semana. Si 150 resulta
demasiado holgado o apretado para 12 jugadores, se ajusta el presupuesto de la NFL en
`config.fantasy` (paso 3), no la regla de precios.

**D8 · Cambios.** En S17 y S18: 2 gratis por jornada (los de Coin siguen apagados con Coin). Antes
de **cada ronda de playoffs, cambios libres** hasta el primer juego de la ronda. Antes de tu primera
jornada, sin límite. Cada jugador cierra con su partido, contra el reloj de Postgres.

**D9 · La banca automática.** Entra el primero de la banca que haya sumado y deje una formación
válida cuando un titular **no aparece en la hoja** de su partido terminado (no hay minutos en la
NFL) o su equipo no jugó. La defensa siempre «juega» si su equipo jugó. Lectura mía: un titular que
estuvo en el campo sin una sola cifra cuenta como «no jugó».

**D10 · El tope por equipo.** 3 en S17, S18, Comodines y Divisional; **4 en Campeonatos** (4
equipos) y **7 en el Super Bowl** (12 de 2 equipos piden al menos 6 de cada uno; 7 deja escoger).

**D11 · Las bajas a la vista.** El mercado y la cancha enseñan el estado de las bajas de la NFL que
ya guardamos (049: fuera, dudoso, en duda, reserva). Un jugador «fuera» se puede fichar (decides
tú), pero se marca.

**D12 · Pronos.** **No juega** el Fantasy de la NFL en esta edición: no hay proyecciones por
jugador (tampoco en futbol todavía; su paso propio sigue pendiente).

**D13 · Tablas.** País y amigos, de la edición y de la jornada, sin desempate (`rank()`); grupos de
Fantasy cuando existan. Sin pozo.

**D14 · El estreno.** Directo a producción, por OTA (2.1.0 y 2.0.0) con tu OK: se prende cargando
los precios de la temporada 5. La Live Activity de Fantasy se adapta sin artefacto nuevo: anillo de
9 puntos en vez de 11 y los eventos de la NFL («TD de Lamb +6», «Gol de campo de 48 +4»). Reglas
oficiales: una sección de la NFL dentro de Fantasy, cambio menor (v5). La página web
`/fantasy-nfl`, después.

---

## 7. Los pasos y las fechas

| Paso | Qué | Entrega | Para |
|---|---|---|---|
| **1** | Este documento | D1–D14 | hoy, 21 dic |
| **2** | Artefacto 80 con 3 variantes | Armar la plantilla de 9 (el campo), la ficha de la defensa y la jornada en vivo | 22 dic |
| **3** | Base y reglas | `fantasy-nfl.ts` con pruebas; **081** con ensayo (y los de 055/056/066/073 encima); medir presupuesto y «Más de N» con la historia | 23–24 dic |
| **4** | Ingesta, precios y app | Cifras en vivo por juego, defensas, distancias; precios cargados; pantallas a 390 px | 26–29 dic |
| **5** | Estreno | OTA production con tu OK; Reglas v5 | antes del jue 31 dic 19:15 CDMX |

**Plan B honesto:** si el 29 algo no está validado, el estreno pasa a la S18 (9 de enero) y nada se
fuerza. Los Comodines (16 de enero) son el límite.

**Lo que te toca a ti fuera del código:** renovar API-Sports americano antes del 28 de diciembre.

---

## 8. Lo que decidió Braulio (21 de diciembre de 2026, 17:56 de CDMX)

Con siete capturas de su liga de ESPN como referencia (`79-fantasy-nfl/`, solo como referencia de
reglas: nada de su diseño se copia).

**Dos formatos** (D5):

1. **Presupuesto**, el de futbol: una plantilla por persona y edición, con cambios por jornada,
   tablas de país, amigos y grupos como consultas sobre esa fila.
2. **Tradicional con draft**, solo en grupos: una plantilla **por grupo**, grupos de **4 o más**
   (Pronos cuenta), los jugadores se reparten en un draft.

| # | Decisión |
|---|---|
| D1 | Una edición, «NFL 2026», de la semana 17 al Super Bowl |
| D2 | Los dos formatos de arriba |
| D3 | 9 titulares, como se propuso. **Formato 1: banca de 3. Formato 2: banca de 7 libres + 1 lugar de IR** (captura 1; elegido el 21 dic 2026, 17:59 CDMX) |
| D4 | **La tabla de puntos de la liga de ESPN de Braulio** (capturas 3–7), abajo. Con decimales |
| D5–D10 | Formato 1: sí, como se recomendó (capitán, precios, presupuesto y retos, cambios, banca automática, tope por equipo). Formato 2: **no** (reglas tradicionales) |
| D11 | Bajas a la vista: sí |
| D12 | **Pronos sí juega**, en los dos formatos: «encuentra la forma» (§10) |
| D13 | Tablas: de acuerdo |
| D14 | Estreno: de acuerdo |

### La tabla de puntos (D4, sustituye a la de §6)

| Acción | Puntos |
|---|---|
| Yarda de pase | 0.04 (1 cada 25) |
| TD de pase · intercepción lanzada · dos puntos de pase | 4 · −2 · 2 |
| Yarda de carrera · yarda de recepción | 0.1 · 0.1 |
| Recepción | 1 |
| TD de carrera o de recepción · dos puntos de carrera o de recepción | 6 · 2 |
| TD de regreso de patada o de despeje · TD recuperando un balón suelto | 6 · 6 |
| Balón suelto perdido | −2 |
| **K:** extra punto · gol de campo fallado | 1 · −1 |
| **K:** gol de campo 0–39 · 40–49 · 50–59 · 60 o más | 3 · 4 · 5 · 6 |
| **Defensa:** captura · intercepción · balón recuperado · safety | 1 · 2 · 2 · 2 |
| **Defensa:** patada bloqueada (despeje, extra punto o gol de campo) | 2 |
| **Defensa:** TD de intercepción, de balón suelto, de regreso o de patada bloqueada | 6 |
| **Defensa:** regreso de dos puntos · safety de un punto | 2 · 1 |
| **Defensa, puntos permitidos:** 0 · 1–6 · 7–13 · 14–17 · 18–27 · 28–34 · 35–45 · 46 o más | 5 · 4 · 3 · 1 · 0 · −1 · −3 · −5 |
| **Defensa, yardas permitidas:** <100 · 100–199 · 200–299 · 300–349 · 350–399 · 400–449 · 450–499 · 500–549 · 550 o más | 5 · 3 · 2 · 0 · −1 · −3 · −5 · −6 · −7 |

Lecturas mías: los tramos que no salen en las capturas (18–27 puntos y 300–349 yardas) valen 0, y el
extra punto fallado no resta (no aparece). Los puntos se guardan con dos decimales y se enseñan con
uno, como en la captura 1 (21.4): en la base, `puntos` pasa de entero a `numeric` para las tablas
de Fantasy (el futbol sigue dando enteros). **Sin verificar en el proveedor:** el regreso de dos
puntos y la safety de un punto (casi nunca pasan); si no vienen, valen 0. Las yardas permitidas son
las `yards.total` del rival en `/games/statistics/teams`; las patadas bloqueadas, la suma de
`blocked kicks` de los defensivos.

## 9. La banca en el formato 1 (decidido: 9 + 3; 7 + IR solo con draft, 21 dic 2026, 17:59 CDMX)

La banca de 7 + IR es la del formato tradicional (en tu captura cada semana eliges a los titulares a
mano). En el de presupuesto la banca entra sola y cuesta: con 17 jugadores, 150 no alcanza y la
plantilla de futbol (14) quedaría más chica que la de la NFL. **Recomiendo: formato 1 con 9 + 3,
formato 2 con 9 + 7 + IR.**

## 10. Pronos en los dos formatos (D12)

No hay proyecciones por jugador en el proveedor de la NFL (las de futbol tampoco existen aún). La
forma:

- **Proyección propia** por jugador y jornada, en `packages/reglas/src/proyeccion-nfl.ts`, pura y con
  prueba contra la temporada: sus puntos por partido de las últimas semanas (más peso a las
  recientes), ajustados por lo que el rival permite a esa posición, y en 0 si su baja es «fuera» o
  IR. Para la defensa y el K, lo mismo con su equipo y el ataque rival. **Sin dinero y sin la línea
  del mercado**, como siempre.
- **Formato 1:** arma la plantilla que maximiza los puntos proyectados con 150 (una mochila con
  topes por posición y por equipo), capitán al de mayor proyección, y usa sus 2 cambios cuando la
  proyección mejora. No sube su presupuesto (como en futbol).
- **Formato 2:** en el draft elige al de mayor «valor sobre el reemplazo» que le falte en su
  plantilla; cada semana pone de titulares a los 9 de mayor proyección, y pide agentes libres
  cuando uno disponible proyecta más que su peor jugador.
- La voz de Pronos (Claude) solo escribe la razón, con los hechos que se le pasan.
- **Se apoya en el hilo «Pronos juega Fantasy»** (`85-pronos-fantasy-paso-1.md`, futbol): la vía para
  guardar la plantilla de una cuenta `es_ia` y el horario en que arma se reutilizan; lo propio de la
  NFL es la proyección y la mochila de 9 + 3.

## 11. Formato 2 · tradicional con draft: lo que falta decidir

| # | Decisión | Recomiendo |
|---|---|---|
| F1 | ¿Cuándo? | **Playoffs de esta edición**: inscripción hasta el domingo 10 de enero, draft del 11 al 15, y juega de Comodines al Super Bowl. Si no llega, la temporada 2027 (draft en agosto) |
| F2 | Tamaño | De 4 a 8 (en playoffs solo hay 14 equipos: con más de 8, los titulares no alcanzan). En temporada regular, hasta 12 |
| F3 | El draft | **Serpiente**, orden sorteado por la base, en vivo a la hora que fije quien administra, 90 s por turno; quien no está, elige el automático con la proyección |
| F4 | Cómo se gana | En playoffs, **puntos acumulados** (el cara a cara pierde sentido cuando tus jugadores quedan eliminados). En temporada regular, cara a cara semanal |
| F5 | Alineación | 9 titulares elegidos a mano; cada uno cierra a la hora de su partido (captura 2). Sin banca automática |
| F6 | Agentes libres | Waivers de 1 día, orden inverso a la tabla que se reinicia cada semana, sin límite (captura 2); un jugador es de un solo equipo dentro del grupo |
| F7 | IR | Solo para un jugador con baja «fuera» o IR del proveedor; si se recupera, vuelve a la banca o se suelta |
| F8 | Intercambios entre miembros | **No** en la primera versión: no hay chat y un intercambio pide negociar |
| F9 | Capitán, presupuesto, retos, Coin | No (D5–D10, formato 2) |
| F10 | Pronos | Entra si el grupo lo deja (quien administra lo puede quitar, como hoy) y cuenta para el mínimo de 4 |

**El aviso honesto:** el formato 2 es casi otro juego (sala de draft en vivo, alineación por grupo,
waivers e IR). Con el formato 1 el 31 de diciembre, el Clausura el 8 de enero y la Champions el 19,
el draft antes de Comodines es apretado. El formato 1 no lo espera.
