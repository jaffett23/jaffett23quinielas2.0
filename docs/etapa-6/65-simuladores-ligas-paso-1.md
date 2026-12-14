# Simuladores de las demás ligas · paso 1, propuesta

Sigue al simulador de la NFL (doc 61, artefacto 62, decisiones.md §9). Braulio lo pidió el 14 de
diciembre de 2026 («prepara las siguientes ligas pendientes»), el mismo día en que el de la NFL
salió a producción. Escrito el 14 de diciembre de 2026, **sin código, sin SQL y sin diseño**:
espera la validación de las decisiones de §8 antes del paso 2 (el artefacto con tres variantes).

Las cifras salen de la base `jaffett23-v2` (lecturas del 14 de diciembre de 2026, ~22:30 UTC), del
repositorio (`main` 9ecb79c) y del reglamento publicado. Lo que no se pudo comprobar lleva
«sin verificar».

---

## 0. En ocho líneas

1. **Quedan cinco ligas, y son tres problemas distintos:** la **Champions** (fase de liga de 36 →
   llave), la **Liga MX** (17 jornadas → ocho a la Liguilla) y las **tres ligas largas** (LaLiga,
   Premier, Serie A: no tienen postemporada, se simula la tabla: título, Europa y descenso).
2. **El orden que recomiendo es el del calendario:** Champions primero (le quedan **36 partidos**,
   J7 el 20–21 de enero y J8 el 28; el sorteo del playoff es al día siguiente), Liga MX después
   (el Clausura 2027 arranca el 8 de enero y el simulador sirve de verdad a partir de la J10),
   y las ligas largas al final, juntas, para la primavera.
3. **El motor de la NFL se reutiliza a medias.** La simulación de 10,000 vueltas, la huella, el
   enlace `?e=`, el Tablero, las Mitades, el Medidor y la web sirven tal cual. Lo nuevo es el
   **empate como resultado normal**, los **desempates por goles** y una **Fuerza 23 de futbol**.
4. **El futbol necesita goles, no solo ganador.** En las cinco ligas el primer desempate es la
   diferencia de goles (o el cara a cara). Propongo que tocar elija el resultado y que tu marcador
   de la quiniela, si lo hay, ponga los goles (§3).
5. **El relleno:** lo que tú elegiste → tu quiniela → la probabilidad del proveedor (rotulada,
   solo existe pocos días antes de cada partido: hoy la tienen 0 de 867 pendientes) → Fuerza 23.
   Nunca la línea del mercado ni Pronos.
6. **Cero peticiones nuevas a API-Sports.** Calendario, resultados y tabla ya están en la base.
7. **Sin compilación.** Todo por OTA en la 2.0.0 y la 2.1.0, y la web en `/simulador/<liga>`.
8. **Una migración** (la siguiente libre al escribirla; la 073 está apartada para la Tabla C de
   Fantasy): la entrada de la simulación por liga y la lectura pública, gemelas de la 072.

---

## 1. Lo que queda por jugar en cada liga (base, 14 dic 2026)

| Liga | Temporada | Jugados | Pendientes (regular) | Próxima | Qué se simula |
|---|---|---:|---:|---|---|
| Champions | 2026-27 | 108 | **36** | J7 (20–21 ene) | Lugar 1–36 → 1–8 a octavos, 9–24 al playoff, llave hasta la final |
| Liga MX | Clausura 2027 | 0 | 153 | J1 (8 ene) | Lugar 1–18 → 1–8 a cuartos, llave con re-siembra |
| LaLiga | 2026-27 | 162 | 218 | J17 | Título, plazas europeas, descenso (3) |
| Premier | 2026-27 | 150 | 230 | J16 | Título, plazas europeas, descenso (3) |
| Serie A | 2026-27 | 150 | 230 | J16 | Título, plazas europeas, descenso (3) |

Ninguno de los 867 pendientes tiene hoy la predicción del proveedor (`partido_detalle.datos ->
prediccion`): llega en la ventana previa de cada partido. Por eso Fuerza 23 es imprescindible.

---

## 2. El formato de cada liga, tal como lo leí

### 2.1 Champions League 2026-27

- **Fase de liga:** una tabla de 36, ocho partidos cada uno. Del 1 al 8, directo a octavos; del 9
  al 24, playoff a ida y vuelta (16–17 y 23–24 de febrero de 2027); del 25 al 36, fuera.
- **La llave está fijada por la posición** (Anexo B del reglamento 2026/27, art. 19). En el
  playoff, las parejas 9/10, 11/12, 13/14 y 15/16 (cabezas) se cruzan con 17/18, 19/20, 21/22 y
  23/24; **dentro de cada pareja decide un sorteo**. Ese sorteo es el único azar de la llave:
  en las 10,000 vueltas se sortea; en tu escenario se ve una opción y la cambias con un toque.
- **Desempate de la tabla** (orden según una fuente secundaria, **sin verificar** contra el texto
  de la UEFA): puntos → diferencia de goles → goles a favor → goles de visita → victorias →
  victorias de visita → puntos de los rivales → diferencia de los rivales → goles de los rivales →
  disciplina → coeficiente. **No hay cara a cara.** Los dos últimos no se pueden simular: si un
  caso llega ahí, se marca «por confirmar» (como la moneda en la NFL).
- **Eliminatorias:** ida y vuelta, prórroga y penales; la final, a partido único. En la llave
  eliges quién pasa, como en la NFL.
- **Detalle de la base:** los equipos de la Champions son filas propias, distintas de las de su
  liga (Real Madrid 66 ≠ 139, ya visto en Fantasy). Fuerza 23 los une por el id del proveedor,
  que es el mismo en todas las competiciones (**por verificar** con una lectura antes del paso 3).

### 2.2 Liga MX · Clausura 2027

- **17 jornadas, 18 equipos.** Los ocho primeros van **directo a cuartos**. El Play-In se eliminó
  (desde el Clausura 2026); la base lo confirma: el Apertura 2026 pasó de la J17 a cuartos con 8
  partidos, sin reclasificación. Que siga así en el Clausura 2027 está **sin verificar** con un
  comunicado de la liga.
- **Liguilla con re-siembra:** 1 vs 8, 2 vs 7, 3 vs 6, 4 vs 5; en semifinales, el mejor que queda
  contra el peor. En cuartos y semis, **empate global = pasa el mejor de la tabla** (sin prórroga
  y sin gol de visita); la final, con prórroga y penales.
- **Desempate de la tabla** (Clausura 2026, Fox Sports, **sin verificar** para 2027): diferencia de
  goles → goles a favor → cara a cara → goles de visita → tabla de cociente → juego limpio.
- **Ojo con lo que pesa el empate en la Liguilla:** como el empate global favorece al mejor
  sembrado, la posición final vale más que en cualquier otra liga. «Qué necesita tu equipo»
  debería decir también «para terminar arriba de X».

### 2.3 LaLiga, Premier y Serie A

- **No hay llave.** Se simula la tabla final y se pintan las zonas: campeón, plazas de Champions,
  Europa y Conference, y los tres que descienden.
- **Las plazas europeas no son fijas:** dependen de la copa de cada país y del rendimiento
  europeo (la quinta plaza de Champions). Propongo pintar solo las que se saben al día de hoy
  y marcar «puede cambiar» en la frontera.
- **Desempates distintos en cada una** (**sin verificar** contra el reglamento de esta temporada):
  - LaLiga: cara a cara primero (puntos, luego diferencia entre ellos), después la general.
  - Premier: diferencia de goles → goles a favor → cara a cara.
  - Serie A: cara a cara → diferencia de goles. Y un **partido de desempate** si el empate es por
    el título o por el descenso: el simulador lo trataría como una llave de un cruce.
- **Volumen:** 218–230 partidos por liga, 9–10 por jornada. La pantalla funciona por jornada como
  la NFL por semana; lo que crece es el tiempo de cálculo (se mide en el paso 3: la NFL tarda
  2.1 s por corrida con 65 partidos).

---

## 3. Lo que cambia frente a la NFL

| Pieza | NFL | Futbol |
|---|---|---|
| Resultado | Gana uno; el empate es rarísimo | El empate es 25–30 % de los partidos |
| Toque | Toque = gana · pulsación larga = empate | **Igual.** Así no se aprende nada nuevo |
| Goles | No importan para la siembra | Deciden casi todos los desempates |
| Fuerza 23 | Elo con ventaja de local | Elo con **probabilidad de empate** (modelo de Davidson o Poisson), ajustado con las temporadas pasadas como se hizo con la NFL (Brier) |
| Relleno | Tú → quiniela → Fuerza 23 | Tú → quiniela → proveedor (rotulado) → Fuerza 23 |
| Llave | Fija por siembra | Champions: fija con sorteo en parejas · Liga MX: re-siembra · Ligas largas: no hay |

**El marcador de tu escenario.** Recomiendo esto: si en ese partido tienes marcador en la
quiniela y elegiste el mismo resultado, se usan tus goles; si no, el resultado elegido vale
**1–0 o 1–1**. Así la diferencia de goles se mueve poco y de forma predecible, y cuando un
desempate se decide por goles supuestos, la tabla lo dice («por goles · supuesto»). La otra
opción es dejar escribir el marcador en una hoja; es más exacto pero más lento, y se puede
ofrecer en el artefacto como variante.

---

## 4. Seguridad e integridad

- Igual que la NFL: **nada de esto puntúa**. Ni Chispas, ni tablas, ni predicciones. El escenario
  vive en el teléfono y en el enlace.
- La entrada de la simulación es solo para `service_role`; la lectura pública da equipos,
  prendas y probabilidades, nada personal. La web sigue sin cuenta.
- La línea del mercado no entra en ningún cálculo. La probabilidad del proveedor sí, rotulada
  «Proveedor», como ya la enseña la previa del partido.
- Sin escudos: la identidad de cada club es su playera, como en el resto de la app.

---

## 5. Por dónde se entra

- **App:** la fila «Simulador» en la pestaña Liga de cada liga, siempre. La tarjeta de Inicio
  («La raya»), solo en el tramo que importa: Champions desde la J7, Liga MX en las cuatro últimas
  jornadas, ligas largas en las ocho últimas.
- **Web:** el índice `/simulador` ya existe (14 dic 2026) y enseña cada liga «En preparación»;
  la tarjeta se enciende sola cuando su simulación existe.
- **Imágenes para compartir:** las mismas dos (la llave o la tabla final, y «Mi equipo»).

---

## 6. Fechas

| Liga | Útil desde | Debe estar lista | Ventana de uso |
|---|---|---|---|
| Champions | Ya (J7 el 20 ene) | **15 de enero de 2027** | J7, J8 y la llave hasta la final (5 jun) |
| Liga MX | J10 (≈ mediados de marzo) | 1 de marzo de 2027 | J10–J17 y la Liguilla |
| Ligas largas | Ya, pero pesa en primavera | 1 de marzo de 2027 | Hasta la J38 (mayo) |

---

## 7. Lo que no se hace

- Copa del Rey, FA Cup, Coppa Italia, Europa League, Conference: no están en la app.
- Llevar el escenario a la quiniela: sigue fuera, como en la NFL (D9 del doc 61).
- Un reto o quiniela de llave: fuera por ahora (D10 del doc 61).

---

## 8. Decisiones para Braulio

| # | Pregunta | Recomiendo |
|---|---|---|
| D1 | Orden | **Champions → Liga MX → las tres largas juntas** |
| D2 | Champions: sorteo de parejas en tu escenario | Se ve una opción y se cambia con un toque; las 10,000 vueltas sortean |
| D3 | Liga MX: formato | Ocho directo, re-siembra, empate global = mejor sembrado (sin Play-In, salvo comunicado) |
| D4 | Ligas largas: qué se pinta | Campeón, Champions, Europa, Conference y descenso; «puede cambiar» en las fronteras europeas |
| D5 | Goles del escenario | Tu marcador si coincide; si no, 1–0 / 1–1, y «supuesto» cuando decide |
| D6 | Fuerza 23 de futbol | Elo con empate, ajustado con temporadas pasadas, una por liga; la Champions hereda la fuerza doméstica |
| D7 | Relleno | Tú → quiniela → proveedor (rotulado) → Fuerza 23 |
| D8 | Desempates que no se pueden simular (coeficiente, juego limpio, sorteo) | «Por confirmar», sin inventar |
| D9 | Serie A: partido de desempate por título o descenso | Se simula como un cruce más |
| D10 | Tarjeta en Inicio | Champions desde la J7; Liga MX, cuatro últimas; largas, ocho últimas |
| D11 | Web | Una página por liga en `/simulador/<liga>`, el índice se enciende solo |
| D12 | Pantalla | La misma del Tablero (artefacto 62 A) para Champions y Liga MX; para las largas, el artefacto trae tres variantes de **tabla con zonas** (la única pieza nueva) |

Con D1–D12 validadas, el paso 2 es el artefacto: la tabla con zonas (tres variantes), la fila
de futbol con empate y la llave de la Champions con el sorteo de parejas.

---

Fuentes: [Reglamento UEFA Champions League 2026/27, art. 19](https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-19-Draw-system-knockout-phase-Online) ·
[UEFA, fechas 2026/27](https://uefa.com/uefachampionsleague/news/02a6-20d57cfcd03e-407c22a7f465-1000--2026-27-champions-league-teams-dates-draws-format-final/) ·
[Fox Sports, desempates de la Liga MX (abr 2026)](https://www.foxsports.com.mx/2026/04/22/quedan-3-cupos-para-liguilla-que-criterios-de-desempate-definen-la-tabla-general/) ·
[Fox Sports, fase final del AP2026](https://www.foxsports.com.mx/2026/10/15/sigue-el-play-in-o-habra-liguilla-directa-asi-se-jugara-la-fase-final-de-la-liga-mx-este-ap2026/) ·
[Goal, la Liga MX elimina el Play-In](https://www.goal.com/en/lists/liga-mx-eliminates-play-in-mexico-national-team-2026-world-cup/bltba23106722cc165d)
