# Etapa 6 · 63 · Fantasy de la Champions con eliminatorias · paso 1 (reglas)

14 de diciembre de 2026. Braulio eligió «Champions con eliminatorias» (14 dic, 10:40 CDMX). Este
paso fija las reglas antes de tocar código: cada decisión lleva la recomendación y, a un lado, lo
que cambia si se elige otra cosa. **Nada se construye hasta que Braulio valide D1–D12.**

## Lo que hay hoy

- La base tiene la Champions 2026-27 como temporada 4: **J1–J8 de fase de liga** (J1–J6 jugadas,
  108 partidos, con cifras de Fantasy ya cargadas) y **cada ronda de eliminatoria será una sola
  jornada** con sus dos partidos (ida y vuelta), como ya pasa en la quiniela (`rondaFutbol`,
  `tipo = 'eliminatoria'`). Las rondas aparecen cuando el proveedor publica los cruces.
- Fantasy hoy **solo cuenta jornadas regulares** (decidido el 8 dic). Con eso, a la Champions le
  quedarían J7 y J8 y nada más.
- **Los equipos de la base son por liga**: el Real Madrid de la Champions no es la misma fila que
  el de LaLiga, y un jugador guarda un solo equipo. Con la Champions prendida tal cual, el equipo de
  367 jugadores saltaría en cada partido (se vio el 14 dic al cargar la historia).

## Calendario (UEFA; la propia UEFA avisa que puede moverse)

| Jornada de Fantasy | Partidos | Fechas |
|---|---|---|
| J7 | 18 | 19–20 de enero de 2027 |
| J8 | 18 | 27 de enero (todos a la misma hora) |
| Playoff (9.º–24.º) | 16 | 16–17 y 23–24 de febrero |
| Octavos | 16 | 9–10 y 16–17 de marzo |
| Cuartos | 8 | 6–7 y 13–14 de abril |
| Semifinales | 4 | 27–28 de abril y 4–5 de mayo |
| Final | 1 | 5 de junio, Estadio Metropolitano |

Fuente: [UEFA, 2026/27 Champions League](https://www.uefa.com/uefachampionsleague/news/02a6-20d57cfcd03e-407c22a7f465-1000--2026-27-champions-league-teams-dates-draws-format-final/).
**Hay que tenerlo prendido antes del 19 de enero.**

## Las decisiones

**D1 · Qué es una jornada.** Recomiendo **una jornada por ronda, con la ida y la vuelta juntas**
(como ya la guarda la base): 7 jornadas en total. El jugador suma sus dos partidos y cierra con el
primero. *Otra opción:* cada partido de ida y cada vuelta como jornada propia (11 jornadas, cambios
entre ida y vuelta), pero obliga a partir las rondas solo para Fantasy.

**D2 · La edición empieza en la J7.** Los precios se fijan con J1–J6 y no se mueven en toda la
edición (regla de siempre). La tabla de la edición cuenta desde la J7 para todos.

**D3 · Cambios libres al empezar cada ronda.** En la fase de liga, los 2 cambios gratis de siempre.
**Antes del Playoff, los Octavos, los Cuartos, las Semifinales y la Final, cambios sin límite y
gratis** hasta que empiece el primer partido de la ronda: si no, quien tenga a cinco eliminados
queda fuera del juego. Coin no entra aquí.

**D4 · El tope por equipo crece con las rondas.** Con menos equipos vivos no se arma una plantilla
de 14 con 3 por equipo:

| Ronda | Equipos vivos | Tope por equipo |
|---|---|---|
| J7, J8, Playoff, Octavos | 36 · 36 · 16 (+8 que descansan) · 16 | 3 |
| Cuartos | 8 | 4 |
| Semifinales | 4 | 5 |
| Final | 2 | 8 |

En la final, 14 entre dos equipos piden al menos 7 de cada uno; el 8 deja escoger 8 + 6.

**D5 · El eliminado se queda y suma 0.** No se borra de tu plantilla: se marca como eliminado (o
«descansa», en el Playoff, para los ocho primeros) y deja entrar a la banca como cualquiera sin
minutos. Cómo se ve es del artefacto (D12).

**D6 · La prórroga cuenta; los penales de la tanda, no.** Los minutos llegan hasta el 120: el «60'»
y la portería en cero se miden sobre todo lo jugado. Goles, asistencias y tarjetas de la prórroga
suman. La tanda de penales no da ni quita (ni gol ni penal atajado). *Sin verificar:* que el
proveedor no meta la tanda en `penalty.saved`; se revisa con la primera eliminatoria que llegue a
penales y, si la mete, se descuenta.

**D7 · Puntos y capitán, igual.** Misma tabla de puntos, el capitán dobla en los dos partidos de la
ronda y el vice entra si el capitán no juega ninguno.

**D8 · Presupuesto y retos, igual, con un ajuste.** De 150 a 200, 3 por punto de reto. En las rondas
de ida y vuelta se juegan dos partidos, así que recomiendo **«Más de 25» pase a «Más de 40»** en
esas rondas (en la Final, que es un partido, vuelve a 25). «Seis titulares» cuenta a quien fue
titular en al menos uno de los dos partidos; «Juego limpio» y «Muro o goleada» se miden en los dos
juntos (la portería en cero, en cada partido que jugó el portero que cuenta). *Otra opción:* no
tocar nada y aceptar que en eliminatorias los 25 caen casi siempre.

**D9 · «Solo regulares» deja de ser para todas.** La Champions cuenta las eliminatorias; LaLiga,
Premier, Serie A y la Liga MX siguen solo con las regulares (la Liguilla no entra). Se guarda como
una fila de configuración por liga, no en el código: prenderlo en otra liga es un `update`.

**D10 · El equipo, por edición (la base).** Una migración propia (la siguiente libre después de
la 061 y la 062 de otros hilos):
- `fantasy_precios` gana `equipo_id`: el equipo del jugador **en esa edición** (el Real Madrid de la
  Champions para la Champions, el de LaLiga para LaLiga).
- Cierres, «por jugar», el tope por equipo, el mercado, la ficha y la Live Activity leen ese equipo.
- `fantasy_guardar_cifras` deja de cambiar el equipo de un jugador con un partido de otra liga; un
  traspaso solo cambia el equipo de su liga.
- Se revisa que la ventana de 4 días (`fuera_de_ventana`) no marque la vuelta como «aparte»: en una
  ronda de ida y vuelta los partidos están a una semana. Si la marca, la regla se ajusta para
  Fantasy.
- Se ensaya en una transacción que se deshace, como siempre.

**D11 · Reglas oficiales.** Un apartado «Champions» dentro de Fantasy con D1, D3, D4, D5, D6 y D8.
Cambio menor (no obliga a reaceptar).

**D12 · Lo visual va en un artefacto de tres variantes** (paso 2): cómo se ve un eliminado y uno que
descansa en la cancha y en el mercado, el aviso de «cambios libres» al empezar una ronda, y el tope
por equipo que cambia.

## Costo

- Historia y precios: ya cargados una vez (6 peticiones); al prender, 0 de más.
- En vivo: 0 de más. El detalle de cada partido de Champions ya se pide para la quiniela.

## Lo que sigue

1. Braulio valida D1–D12 (o cambia las que quiera).
2. Paso 2: artefacto 64 con las tres variantes de D12.
3. Paso 3: la migración (D3, D4, D8, D9, D10), las reglas puras con sus pruebas y su ensayo.
4. Paso 4: la app y las Reglas oficiales, probadas a 390 px; precios con J1–J6 antes del 19 de enero.
