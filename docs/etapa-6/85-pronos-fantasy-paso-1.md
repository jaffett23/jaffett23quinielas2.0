# 85 · Pronos juega Fantasy · paso 1

Pedido de Braulio el 21 de diciembre de 2026: «¿Por qué Pronos no juega Fantasy?» y luego «Sí, por
favor empieza con su paso 1», primero con LaLiga, Premier y Serie A y después el resto. Este paso
no trae código: trae lo que ya estaba decidido, lo que medí con la historia real y las decisiones
(D1–D10) que hacen falta antes de construir.

## 1. Por qué hoy no juega

Nunca se construyó. El 8 de diciembre quedó decidido (decisiones.md §5, D11) que Pronos entraría
«en un paso propio» y que arma su plantilla con 150 y se queda en 150 toda la edición. Desde
entonces:

- `fantasy_guardar` rechaza a Pronos a propósito (`es_ia`): es la función de las personas y no
  tiene por dónde guardar una plantilla de una cuenta sin sesión.
- No existe el modelo: en la quiniela Pronos elige un marcador; aquí tiene que elegir 14 jugadores
  de ~600 con presupuesto, formación, tope por equipo, capitán y cambios por jornada.
- Las tablas ya lo esperan: `fantasy_tabla` incluye a las cuentas `es_ia` en País y Amigos, y el
  cuadro de la Mini cancha (082) funciona con cualquiera. Solo falta que tenga plantilla.

## 2. Qué datos hay para su modelo (producción, 21 dic)

| Liga | Temporada | Jornadas con cifras | Filas jugador-partido | Jugadores con precio |
|---|---|---|---|---|
| LaLiga | 7 | 18 (J1–J17 y adelantos) | 7,816 | 611 |
| Premier | 8 | 16 | 6,398 | 544 |
| Serie A | 9 | 16 | 7,633 | 667 |
| Champions | 4 | 6 (fase de liga) | 4,773 | 965 |
| Liga MX | 6 → 18 | 19 del Apertura (los precios del Clausura salen de ahí) | 6,866 | 557 |

Todo lo que el modelo necesita ya está en la base y **no cuesta peticiones nuevas**: puntos y
minutos de cada jugador en cada partido (`fantasy_cifras`), quién fue titular, el calendario, y la
probabilidad del proveedor de cada partido (la que ya se enseña rotulada). Lo único que no está son
las lesiones; API-Sports las da con una petición por liga y día (`/injuries`), unas 5 al día de las
7,500 del plan de futbol. Es opcional (D3).

## 3. Lo que medí: un Pronos sencillo contra la historia

Repetí las jornadas 6 a 16 de LaLiga, Premier y Serie A como si Pronos hubiera jugado, **sin ver
el futuro**: antes de cada jornada solo sabe lo ocurrido hasta la anterior. Reglas reales: 150 de
presupuesto (135 para el once, 15 para una banca de mínimos), formación válida, máximo 3 por equipo
y el capitán dobla.

| Promedio de puntos por jornada | LaLiga | Premier | Serie A |
|---|---|---|---|
| Un once al azar dentro del presupuesto | 13.6 | 14.7 | 12.3 |
| Pronos sencillo, plantilla nueva cada jornada (sin tope de cambios) | 24.8 | 17.7 | 17.4 |
| Pronos sencillo, con solo 2 cambios por jornada (las reglas reales) | 18.3 | 11.7 | 10.2 |
| Las plantillas reales de la gente (6 plantillas, varias con la jornada aún abierta: muy pocas para concluir) | 28–49 | 28–32 | 27–34 |
| Techo: el mejor once posible sabiendo el resultado | 109 | 104 | 109 |

El modelo sencillo es «promedio de puntos a la fecha, la mitad de peso a las últimas cinco, ajustado
por la diferencia de goles del rival y la localía». Tres lecturas:

1. **Le gana al azar, pero no a la gente.** Con las reglas reales queda por debajo de las pocas
   plantillas reales que hay. Un Pronos así sería un rival fácil y la gente lo notaría.
2. **Lo que más le cuesta son los que no juegan.** Un jugador con buen promedio que su técnico
   rota da 0 esa jornada. El modelo tiene que estimar la **probabilidad de que juegue** (minutos de
   las últimas jornadas, titularidades, lesiones) antes que cualquier otra cosa.
3. **Los 2 cambios por jornada mandan.** Rehacer la plantilla cada semana vale de 6 a 7 puntos más
   por jornada. Pronos tiene que planear a 3 jornadas, no solo a la siguiente, para no gastar sus
   cambios persiguiendo una semana.

Los números son una medición rápida (sin sustituciones de banca ni la regla del vice, con un
optimizador voraz), suficientes para decidir el camino, no para prometer cifras. En el paso 3 se
repite la medición con el modelo bueno y la meta de D10.

## 4. Las decisiones

| # | Tema | Recomendación |
|---|---|---|
| **D1** | Ligas y orden | **LaLiga, Premier y Serie A** en cuanto esté (sus próximos partidos: Premier el 26 de diciembre, LaLiga y Serie A el 2 de enero). Después **Liga MX** desde la J1 del Clausura (8 de enero) y **Champions** desde la J7 (19 de enero, con sus cambios libres por ronda). La NFL cuando exista su Fantasy |
| **D2** | Mismas reglas que todos | 11 + 3, 150 de presupuesto, 3 por equipo, capitán y vice, **2 cambios por jornada**. Nunca compra cambios con Coin. **No gana retos de presupuesto: se queda en 150 toda la edición** (ya decidido el 8 de diciembre, D11). Sus puntos se calculan con la misma función que los de cualquiera |
| **D3** | El modelo | Puntos esperados por jugador = **probabilidad de que juegue** × puntos por partido jugado, ajustados por la fuerza del rival y la localía (la probabilidad del proveedor; **nunca la línea del mercado**, que es de la quiniela). Con lesiones de API-Sports si dices que sí (≈5 peticiones al día). Elige la plantilla que **maximiza los puntos esperados** con presupuesto, formación y tope por equipo; capitán = el mayor esperado; vice = el segundo; banca = la más barata con más probabilidad de jugar |
| **D4** | Los cambios | Cada jornada usa sus 2 cambios solo si suben el esperado **de las próximas 3 jornadas**; si no, no cambia. Nunca más de 2 |
| **D5** | Cuándo arma | **Una vez por jornada, cuando faltan 24 horas para el primer partido**, y no toca nada hasta la jornada siguiente (como en la quiniela: no cambia lo ya llenado). No espera alineaciones confirmadas: la gente puede, Pronos no, y eso le da a la gente una ventaja que se puede ganar |
| **D6** | Dónde compite | Igual que en la quiniela: **tablas de País y Amigos** (ya lo incluyen), los grupos de Fantasy cuando existan, el cuadro de la Mini cancha y el podio. Su plantilla se ve bajo las mismas reglas que la de cualquiera (solo lo ya cerrado) |
| **D7** | Entra a media temporada | En LaLiga, Premier y Serie A llega con la temporada empezada y suma desde su primera jornada, como cualquiera que entra tarde. En Liga MX y Champions empieza a la par |
| **D8** | Su voz | Una línea en su ficha al armar («Capitán: X. Juega en casa contra el último»), con plantilla, sin modelo de lenguaje en la primera versión. El modelo de lenguaje queda para después, por la misma vía (y el mismo tope de gasto) que en la quiniela |
| **D9** | Ganarle a Pronos | Fuera de este paso. El 8 de diciembre quedó que «ganarle a Pronos» sería un reto de **Chispas** aparte. Propongo decidirlo cuando Pronos lleve 3 jornadas jugadas y se sepa cuánto cuesta ganarle |
| **D10** | La meta del modelo | Antes de encenderlo, repetir la medición de la sección 3 con el modelo de D3–D5: **al menos el doble del once al azar y dentro del rango de la gente**. Si no la alcanza, no se enciende y te lo digo |

## 5. Cómo se construiría (después de validar)

- **Paso 2 · la regla pura**: `packages/reglas/src/pronos-fantasy.ts` con sus pruebas (probabilidad
  de jugar, puntos esperados, optimizador exacto con formación, presupuesto y tope, cambios a 3
  jornadas, capitán y vice) y la medición de D10 contra la historia.
- **Paso 3 · la base**: una migración en el siguiente número libre (hoy la 084) con una función
  solo para `service_role` que guarda la plantilla de Pronos **pasando por las mismas validaciones**
  que `fantasy_guardar` (precios, presupuesto, tope, cierre por jugador, 2 cambios). Postgres decide;
  la ingesta solo propone. Con su ensayo dentro de una transacción que se deshace.
- **Paso 4 · la ingesta**: en cada pasada, si a una jornada de Fantasy le faltan 24 horas o menos y
  Pronos no tiene plantilla para ella, la arma. Se enciende por liga con una fila
  (`funciones_activas` o `config.fantasy`), no con una versión.
- **La app no cambia**: Pronos aparece en las tablas y el cuadro como cualquiera. No hace falta
  artefacto de 3 variantes porque no hay pantalla nueva; si en D8 quieres su línea en una ficha
  nueva, esa sí lleva artefacto.

## 6. Lo que necesito de ti

Validar o corregir D1–D10. Con eso arranco el paso 2.

---

## Paso 2 · el modelo y la medición (21 de diciembre de 2026)

D1–D10 validadas por Braulio el 21 de diciembre a las 17:37 CDMX (D1: solo LaLiga, Premier y
Serie A por ahora). El modelo quedó en `packages/reglas/src/pronos-fantasy.ts`, puro y con 15
pruebas (`pronos-fantasy.test.ts`).

### Qué hace

- **Probabilidad de que juegue:** los minutos de los últimos 8 partidos de su equipo, con peso
  0.6 por partido hacia atrás (lo reciente manda), y × 0.25 si no jugó el último. Una baja
  confirmada lo deja en 0 para la jornada que viene.
- **Puntos por partido jugado:** encogidos hacia la media de su posición con 3 partidos
  «virtuales», para no enamorarse de un debut.
- **Ajuste del partido:** con la probabilidad del proveedor (gana − pierde), ±50 % para porteros y
  defensas y ±35 % para medios y delanteros; sin proveedor, ±6 % por la localía. Nunca la línea.
- **El valor de una plantilla:** los mejores once posibles de sus 14, el capitán otra vez, y la
  banca por las ausencias que se esperan (la primera de la banca cubre la primera ausencia…), en
  las próximas 3 jornadas con pesos 1 · 0.6 · 0.35.
- **Armar:** parte de la plantilla más barata y sube con el mejor cambio de uno mientras mejore.
  **Cambiar:** primero sale quien dejó la liga; luego hasta 2 cambios, cada uno solo si sube el
  valor al menos 0.5, y se prueba si un par hecho junto da más. Nadie con su partido empezado
  sale. Todo determinista y en ~0.1 s por jornada.

### La medición (sin ver el futuro, con el conteo real: banca que entra, capitán y vice)

Promedio por jornada arrancando en la J6, J7, J8 y J9 y jugando hasta la J16, para quitar ruido:

| | LaLiga | Premier | Serie A | Las tres |
|---|---|---|---|---|
| Un once al azar dentro de 150, **con el mismo conteo** | 17.9 | 18.3 | 16.3 | 17.5 |
| Pronos con 2 cambios por jornada | **32.5** | **19.9** | **17.9** | **23.4** |
| El mismo Pronos rehaciendo la plantilla cada jornada (referencia) | 35.3 | 22.8 | 20.5 | 26.2 |
| Las plantillas reales de la gente (pocas) | 28–49 | 28–32 | 27–34 | |

**Corrección del paso 1:** el «once al azar» de la sección 3 (12–15) contaba sin banca y sin
capitán. Con el conteo real da 16–18. La meta de D10 («al menos el doble del azar») queda en ~35.

### Lo que encontré

1. **No llega a la meta de D10.** En LaLiga sí está en el rango de la gente (1.8× el azar); en
   Premier y Serie A apenas le gana al azar (1.1×). En conjunto, 1.3×.
2. **Lo que más le cuesta sigue siendo quien no juega.** Revisé jornada por jornada: los ceros
   son jugadores lesionados o rotados que Pronos no podía saber por los minutos pasados.
3. **Las bajas del proveedor ya llegan a la base, pero no sirven todavía.** `partido_detalle`
   trae ~8 bajas por partido (1,027 en estas tres ligas), pero se guardan solo con el nombre, y el
   nombre no casa con `fantasy_jugadores` (33 de 1,027). Guardar también el id del jugador es un
   cambio de la ingesta, **sin peticiones nuevas**, y es lo que más puede subirlo. No se puede medir
   contra la historia: las bajas solo existen para las últimas ~4 jornadas.
4. Afiné con la historia (cuánta memoria, cuánto castigo por faltar, cuánta banca); más perillas ya
   no mueven el promedio y solo persiguen ruido.

Los scripts de la medición están en `/mnt/project-files/etapa-6/pronos-fantasy/`.
