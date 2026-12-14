# Simulador de postemporada · paso 1, propuesta

Tema nuevo de la Etapa 6. Braulio lo pidió el 14 de diciembre de 2026, con la
[Playoff Machine de ESPN](https://www.espn.com.mx/nfl/playoffs/machine) como inspiración.
Escrito el 14 de diciembre de 2026, **sin código, sin SQL y sin diseño**: espera validación de
las decisiones de §10 antes del paso 2 (el artefacto con tres variantes).

Lo que se dice aquí se comprobó en el repositorio (`main` 9894692), en la base `jaffett23-v2`
(lecturas del 14 de diciembre de 2026, 16:20 UTC) y abriendo la página de ESPN en un navegador
ese mismo día. Lo que no se pudo comprobar lleva «sin verificar».

---

## 0. En diez líneas

1. **Un simulador es un «¿y si…?»:** eliges quién gana cada partido que falta y ves, al momento,
   cómo quedan la tabla, los clasificados y la llave de la postemporada.
2. **Tres ligas lo tienen de verdad:** la **NFL** (14 equipos a playoffs, siembra por división),
   la **Champions** (fase de liga de 36: del 1 al 8 directo, del 9 al 24 al playoff) y la
   **Liga MX** (ocho a cuartos). LaLiga, Premier y Serie A no tienen postemporada.
3. **La NFL es ahora o en septiembre.** Quedan 65 partidos (semanas 14 a 18); la regular acaba el
   10 de enero y el Super Bowl es el 14 de febrero. Si se valida esta semana, llega a tiempo para
   las semanas 16 a 18 y para la llave completa.
4. **No cuesta ni una petición más a API-Sports.** Calendario, resultados, divisiones y tabla ya
   están en la base.
5. **No pide compilación.** Todo viaja por OTA, en la 2.0.0 y en la 2.1.0.
6. **Lo que nos separa de ESPN:** los **desempates oficiales completos** (ESPN usa cinco pasos
   simplificados), la **probabilidad de clasificar** de cada equipo, y **«Qué necesita tu equipo»**:
   qué resultados de esta semana le ayudan más a tu favorito.
7. **El relleno automático** sale de un índice de fuerza propio («Fuerza 23») calculado con los
   resultados de la temporada (en la NFL el proveedor no da probabilidad: ver §5.1). **Nunca** de la línea del
   mercado ni del marcador de Pronos.
8. **Se puede rellenar con tu quiniela:** si ya pusiste marcador en un partido, el simulador
   arranca con lo que tú dijiste.
9. **No guarda nada que puntúe.** No da Chispas, no entra en tablas y no toca predicciones salvo
   que tú lo pidas con un botón que pasa por las mismas funciones de siempre.
10. **Diez decisiones tuyas** antes del artefacto (§10). Recomiendo arrancar solo con la NFL.

---

## 1. Lo que hace ESPN (revisado el 14 de diciembre de 2026)

La página está en español en `espn.com.mx` y se llama «NFL Simulador de Postemporada».

| Pieza | Qué hace |
|---|---|
| Columna de partidos | Una semana a la vez (flechas «‹ Semana 14 ›»). Cada partido pendiente es una fila con los dos equipos, su porcentaje y un botón «Empate» al centro. Tocas al que gana. Los jugados salen con «Final» y una flecha hacia el ganador |
| Relleno | «Completado automáticamente por: FPI», su índice. Todo partido sin tocar lo gana el favorito. «Limpiar» borra lo tuyo |
| Llave | Arriba, AFC y NFC lado a lado: el #1 con «Descanso» y los tres partidos de comodines (7 @ 2, 6 @ 3, 5 @ 4), cada equipo con su siembra y su récord proyectado |
| Tabla | «División» o «Conferencia». Columnas: Equipo · Actual · Est. (récord proyectado) · Estado: **Entrada**, **Descanso** o **Salida**, con palomita verde o tache rojo |
| Otros | Botón de compartir, botón de información y un recorrido de bienvenida de tres pasos («Ajusta los pronósticos… Observa cómo cambia… Comprueba si tu equipo logra clasificarse») |

Lo que **no** hace: no da la probabilidad de clasificar, no dice qué necesita un equipo, no deja
poner marcador (y por eso no puede aplicar los desempates por puntos), y su desempate es un
resumen de cinco pasos (cara a cara, puntos anotados, récord divisional, puntos recibidos,
moneda) que no coincide con el reglamento de la NFL en los casos raros.

Y lo que aquí **no se copia**: los escudos (en la nuestra va la prenda, como en todas partes),
el patrocinio de una casa de apuestas y los momios que la página enseña en su barra de
marcadores. Las tres cosas están en «Nunca».

---

## 2. Qué ligas y cuándo

| Liga | Formato que se simula | Ventana útil | Estado en la base |
|---|---|---|---|
| **NFL 2026** | 7 por conferencia: 4 campeones de división (siembra 1–4) y 3 comodines (5–7). El 1 descansa. Comodines 7@2, 6@3, 5@4; después, el mejor sembrado recibe al peor que siga vivo | **Ya.** Semana 15 empieza el jueves 17 de diciembre; la 18 es el 9–10 de enero; comodines 16–18 de enero; Super Bowl LXI el 14 de febrero de 2027 (sede sin verificar: las fuentes no coinciden) | 65 partidos pendientes (jornadas 18 a 22 = semanas 14 a 18). Los 32 equipos con su división (8 de 4). La ingesta ya convierte la postemporada en jornadas `eliminatoria` |
| **Champions 2026-27** | Fase de liga de 36: 1–8 a octavos, 9–24 al playoff (por parejas de posiciones: 9/10, 11/12… contra 23/24, 21/22…), 25–36 fuera | Jornadas 7 y 8: 19–20 y 27 de enero de 2027. Playoff 16–17 y 23–24 de febrero | 36 partidos pendientes. La tabla ya marca `directo` y `playoff` |
| **Liga MX Clausura 2027** | 17 jornadas; los ocho primeros a cuartos, **sin play-in** (prensa del 13 de diciembre; reglamento sin verificar). Cuartos 1–8, 2–7, 3–6, 4–5 y reacomodo en semifinales (sin verificar para 2026-27) | Desde la jornada 11 (marzo) hasta la 17 (principios de mayo) | 153 partidos cargados, ninguno jugado. Arranca el 8–9 de enero |
| LaLiga · Premier · Serie A | No hay postemporada. Lo único simulable es la tabla final (título, plazas europeas, descenso) | Abril y mayo | Sin propuesta en este paso: con 219 a 232 partidos pendientes, elegir uno por uno no es un juego |

**Recomendación:** la NFL primero, para esta temporada. La Champions se enciende con una fila en
enero si la NFL funciona; la Liga MX en marzo. Las reglas se escriben pensando en las tres, pero
solo se prueba y se enseña la NFL.

---

## 3. La experiencia propuesta (para que el artefacto tenga de dónde partir)

Cuatro piezas. Cada una tendrá tres variantes en el paso 2.

### 3.1 La llave

Lo primero que se ve. AFC y NFC, siete equipos cada una con su prenda, siembra y récord
proyectado. En el teléfono, una conferencia a la vez con un selector; desde 900 px en la web,
las dos. Tocar la llave lleva a la **postemporada simulada**: eliges ganador de comodines,
divisional, campeonato y Super Bowl, hasta tu campeón.

### 3.2 Los partidos

Semana por semana, como ESPN. Cada partido es una fila de dos prendas: tocas al que gana; un
segundo toque al mismo lo regresa al relleno automático. El empate existe en la NFL y se elige
con una pulsación larga (es raro y no merece un botón en cada fila; ver D5). Lo que tú elegiste
se distingue de lo rellenado a simple vista (lima para lo tuyo, como en todo el producto).

**El marcador es opcional** y usa la misma casilla de la quiniela. Solo sirve para los
desempates por puntos; quien no lo toque no pierde nada.

### 3.3 La tabla

División o conferencia, con **Actual**, **Proyectado** y el **estado en tu escenario**: entra,
descansa (el 1), sale. Y una cuarta columna que ESPN no tiene: **la probabilidad de clasificar**
según la simulación de la temporada (§5.3), que no depende de lo que tú elijas.

Cuando dos equipos empatan, una línea dice **por qué quedó arriba uno**: «Gana por récord en la
división (4-2 contra 3-3)». Es lo que de verdad no entiende la gente y lo que hoy nadie explica
bien en español.

### 3.4 Qué necesita tu equipo

Si tienes favorito en la NFL (`equipos_favoritos`), el simulador abre en él:

- Su probabilidad de clasificar hoy, y cómo cambia según los partidos de esta semana:
  «Si Steelers gana: 71 %. Si pierde: 38 %».
- **Los tres resultados ajenos que más le ayudan esta semana**, sacados de la misma simulación
  (probabilidad condicionada a cada resultado; §5.3).
- Un botón «Ponerlo todo a favor» que marca esos resultados en tu escenario.

Esto convierte el simulador en una razón para abrir la app cada martes, que es el día en que
no hay quiniela que llenar.

---

## 4. Las reglas de la NFL que hay que escribir

Van en `packages/reglas/src/postemporada-nfl.ts`, puras y con su prueba, como manda la
convención. Es lo que más trabajo tiene y lo que no se puede equivocar.

### 4.1 Siembra

1. El campeón de cada división, con el desempate divisional.
2. Los cuatro campeones se ordenan 1–4 con el desempate de comodín.
3. Del resto de la conferencia, primero se deja solo al mejor de cada división (desempate
   divisional) y después se eligen los tres comodines (desempate de comodín).
4. Con tres o más empatados, se aplica paso a paso; en cuanto uno se separa (arriba o abajo),
   se vuelve al primer paso con los que quedan. Si quedan dos, se usa el procedimiento de dos.

### 4.2 Desempate oficial (dos equipos de la misma división)

1. Cara a cara · 2. Récord en la división · 3. Récord en juegos comunes · 4. Récord en la
conferencia · 5. Fuerza de victorias · 6. Fuerza de calendario · 7. Ranking combinado de puntos
anotados y recibidos en la conferencia · 8. Ranking combinado en toda la liga · 9. Puntos netos
en juegos comunes · 10. Puntos netos en todos · 11. Touchdowns netos · 12. Moneda.

El de comodín es parecido, con el cara a cara solo si aplica, juegos comunes con un mínimo de
cuatro y sin el récord divisional. **La lista exacta se copia del reglamento oficial de la NFL
en el paso 3**, no de esta página: aquí está de memoria y la marco «sin verificar» en el orden
fino.

### 4.3 Lo que no tenemos y cómo se resuelve

| Paso | Qué necesita | Qué hacemos |
|---|---|---|
| 1 a 6 | Solo ganados, perdidos y empatados | Se calculan siempre, también para los partidos simulados |
| 7 a 10 | Puntos | Con los partidos jugados, exactos. Un simulado **sin marcador** no suma puntos; con marcador, sí |
| 11 | Touchdowns netos | `partido_eventos` no guarda las anotaciones de la NFL (0 filas, comprobado); si `partido_detalle` las tiene se cuentan, si no se salta a la moneda (sin verificar) |
| 12 | Moneda | Determinista: el mismo escenario da siempre el mismo resultado. La línea lo dice: «Se decidió por moneda» |

Para probarlo no basta con casos inventados: en la base solo está la temporada 2026, así que
las pruebas llevarán **las siembras reales de 2023, 2024 y 2025**, con sus empates conocidos,
escritas a mano como datos de prueba.

### 4.4 Clasificado y eliminado

Saber que un equipo está **matemáticamente** clasificado exige recorrer todas las combinaciones
(3^65) con desempates: no cabe. Propongo no afirmarlo nunca en esta versión: la tabla dice lo
que pasa **en tu escenario** y la probabilidad dice el resto. «Más del 99 %» se escribe así, no
como «clasificado» (D7).

---

## 5. Relleno automático y probabilidades

### 5.1 De dónde sale cada partido sin tocar

En este orden, y cada fila dice de dónde salió:

1. **Tu quiniela.** Si ya pusiste marcador, el simulador usa tu marcador (D4).
2. **Un índice de fuerza propio**, «Fuerza 23», para todo lo demás (§5.2).

> **Corrección del 14 de diciembre de 2026 (paso 4).** Esta sección decía que en medio iba «la
> probabilidad del proveedor» y que existía para 1 de 65 partidos de la NFL. Era un error de
> lectura mío: esa cifra salía de `partido_contexto`, que es **la línea del mercado** (020, solo
> para Pronos, sin lectura para nadie). La predicción del proveedor vive en
> `partido_detalle.datos->prediccion` y **solo existe para el futbol** (016); API-Sports no la da
> para la NFL. En la NFL el orden queda: **tu quiniela → Fuerza 23.** Si algún día el simulador
> llega al futbol, ahí sí entra el proveedor en medio, como decía D3.

Lo que **nunca** se usa: la línea del mercado (es solo para Pronos y nunca sale a la app) y el
marcador de Pronos (se ve cuando el partido empieza; rellenar con él lo enseñaría antes).

### 5.2 El índice de fuerza

`packages/reglas/src/fuerza.ts`: un Elo con margen de victoria, alimentado solo con los
resultados de la temporada que ya guardamos. Para la NFL, ventaja de local de ~48 puntos de Elo
y factor de margen como el que publicó FiveThirtyEight (valores de partida sin verificar; se
calibran contra las semanas 1 a 13 de 2026). En futbol, para la Champions y la Liga MX, ataque
y defensa de cada equipo sobre el mismo Poisson de Dixon–Coles que ya usa `pronos-futbol.ts`,
porque ahí el empate importa.

Es nuestro, sin dinero de por medio y explicable en una línea. Nombre a decidir (D3); propongo
**«Fuerza 23»**.

### 5.3 La simulación de la temporada

Una tarea del servidor juega la temporada **10,000 veces** con el índice de fuerza y guarda, por
equipo, la probabilidad de clasificar, de ganar la división, de ser el 1 y de llegar al Super
Bowl; y por partido pendiente, cómo cambia la probabilidad de cada equipo según quién gane.
De ahí salen la cuarta columna de la tabla y «Qué necesita tu equipo».

- Corre con la ingesta completa (cada 6 horas), no con la de 5 minutos.
- Se guarda en `liga_datos` con un tipo nuevo, `simulacion`. **Hace falta una migración** (la siguiente libre al escribirla; la 062 y la 063 ya son del hilo de campeones):
  la tabla tiene un `check` que hoy solo admite `posiciones`, `goles`, `asistencias`,
  `amarillas` y `rojas` (comprobado).
- 65 partidos × 10,000 vueltas con desempates: segundos en Node (estimado, sin medir). En el
  teléfono no se simula nada: el escenario propio es **una sola vuelta**, instantánea.

---

## 6. Datos, servidor y app

| Pieza | Dónde | Costo |
|---|---|---|
| Reglas | `postemporada-nfl.ts`, `fuerza.ts`, `simulacion.ts` (+ las de futbol cuando toque) en `packages/reglas` | Pruebas con siembras reales |
| Simulación | `packages/ingesta`, al final de la corrida completa | 0 peticiones a API-Sports |
| Base | Migración nueva (la siguiente libre): amplía el `check` de `liga_datos`. Nada más | Una migración corta |
| App | Ruta nueva `app/(app)/simulador/[clave].tsx`, carpeta `src/simulador/`. Entrada desde la pestaña «Liga» de la liga y, en las últimas semanas, desde Inicio (D8) | OTA |
| Tu escenario | En el teléfono (almacenamiento local), no en la base (D6) | Sin tabla, sin RLS nueva, sin datos personales |
| Compartir | Un enlace a `jaffett23.com/simulador/nfl?e=…` con tu escenario codificado en la dirección (65 partidos de tres estados caben en ~14 bytes) y una imagen para redes hecha por el sitio | Sin compilación: la app usa el `Share` que ya usa |
| Textos | `es.ts` y `en.ts`, los dos | — |

Cuando la postemporada real empiece, la ingesta ya crea sus jornadas: la llave deja de ser
proyectada y lo que falta se sigue eligiendo partido a partido.

---

## 7. Lo legal y lo que protege la casa

- **Sin premios y sin apuestas.** El simulador no da Chispas, no tiene tabla y no se compite con
  él. Se queda fuera de toda la conversación del régimen legal.
- **Probabilidades:** la nuestra es un modelo propio, no un momio, y se rotula igual («Fuerza 23 · 64 %»). Ninguna cifra se escribe como cuota.
- **Escudos:** prenda, como en todo el producto. También en la imagen para compartir.
- **Integridad:** el simulador no escribe nada que puntúe. Si se aprueba «Llevar a mi quiniela»
  (D9), pasa por la misma función que guarda predicciones, con su cierre validado por Postgres.
- **Datos personales:** ninguno sale del teléfono. El enlace compartido lleva solo resultados.

---

## 8. Lo que pide compilación nativa

Nada. Ni la imagen para compartir (la dibuja el sitio, no el teléfono) ni el almacenamiento
local (ya instalado). Viaja por OTA a la 2.0.0 de las tiendas y a la 2.1.0.

---

## 9. Calendario posible para la NFL

| Paso | Qué | Para cuándo |
|---|---|---|
| 1 | Esta propuesta | Validación de D1–D10 |
| 2 | Artefacto con tres variantes de las cuatro piezas (§3) | Un día después de validar |
| 3 | Reglas puras y pruebas con siembras reales; índice de fuerza calibrado | Dos días |
| 4 | Migración (la siguiente libre), simulación en la ingesta | Un día |
| 5 | La app y la página para compartir, a 390 px; OTA de preview; tu prueba en el iPhone | Dos días |
| 6 | OTA de producción | Al OK |

Si D1–D10 se validan el 15 de diciembre y el artefacto el 16, sale antes de la semana 17
(24 de diciembre) con margen, y la semana 16 es posible pero apretada. Estimación, no promesa.

---

## 10. Lo que te toca decidir

| | Pregunta | Recomiendo | Por qué |
|---|---|---|---|
| D1 | ¿Qué ligas? | **Solo NFL ahora**; Champions en enero y Liga MX en marzo, cada una con su fila en `funciones_activas` | La NFL es la única con ventana hoy, y es donde más se usa este tipo de herramienta |
| D2 | ¿Desempates oficiales completos o el resumen de ESPN? | **Oficiales**, con la línea que explica por qué ganó uno | Es la diferencia más clara frente a ESPN y la parte que más se agradece |
| D3 | ¿Relleno automático con qué, y cómo se llama? | Tu quiniela → proveedor → **«Fuerza 23»** | No toca la línea ni a Pronos; se explica en una línea |
| D4 | ¿Tu quiniela rellena el simulador? | **Sí** | Lo que ya dijiste es lo más tuyo; además engancha las dos cosas |
| D5 | ¿El empate de la NFL cómo se elige? | **Pulsación larga** sobre la fila | Pasa poco; un botón en cada fila es ruido |
| D6 | ¿Dónde se guarda tu escenario? | **En el teléfono** y se comparte por enlace | Cero tablas, cero datos personales, cero moderación |
| D7 | ¿Marcamos «clasificado» y «eliminado»? | **No** en esta versión; solo «en tu escenario» y la probabilidad | No podemos probarlo matemáticamente y equivocarse ahí es lo peor que puede pasar |
| D8 | ¿Dónde se entra? | Pestaña «Liga» de la NFL siempre, y una tarjeta en Inicio desde la semana 16 hasta el Super Bowl | Que se descubra sin ocupar Inicio todo el año |
| D9 | ¿Botón «Llevar a mi quiniela» para la semana en curso? | **No** en la primera versión | El simulador elige ganador y la quiniela pide marcador: mezclarlos confunde. Se puede sumar luego |
| D10 | ¿La postemporada simulada (tu campeón) se vuelve un reto o una quiniela de llave con puntos? | **No por ahora.** Sin Chispas ni tabla | Sería otro producto, con sus reglas y su paso por lo legal. Si el simulador pega, se propone aparte |

Con esto validado, el paso 2 es el artefacto `62-simulador.html` con tres variantes de la llave,
los partidos, la tabla y «Qué necesita tu equipo».

---

## Fuentes (consultadas el 14 de diciembre de 2026)

- ESPN, NFL Simulador de Postemporada: https://www.espn.com.mx/nfl/playoffs/machine (abierta en
  navegador; descripción de §1 a partir de lo que se ve)
- ESPN, su desempate simplificado: https://support.espn.com/hc/en-us/articles/360058038711
- Procedimiento de desempate de la NFL (resúmenes; el oficial se copia en el paso 3):
  https://foxsports.com/stories/nfl/nfl-playoff-tiebreaking-procedures ·
  https://fansided.com/2015/12/08/nfl-playoff-tiebreaker-rules
- Sin cambio de siembra para 2026: https://www.nationalfootballpost.com/2026/10/23/nfl-playoff-format-tiebreakers ·
  https://bvmsports.com/2026/12/04/nfl-weighs-playoff-seeding-changes-and-an-18-game-schedule/
- Calendario de postemporada 2027: https://legionreport.com/nfl-playoff-schedule/ · https://fbschedules.com/nfl-playoff-schedule/
- Liga MX Clausura 2027, ocho a cuartos y sin play-in:
  https://www.infobae.com/mexico/deportes/2026/12/13/calendario-oficial-del-clausura-2027-liga-mx-cuando-empieza-fechas-importantes-y-la-final/ ·
  https://www.informador.mx/deportes/liga-mx-2026-2027-una-nueva-era-sin-ascenso-ni-descenso-y-con-cambios-en-el-formato-20260716-0152.html
- Champions 2026-27, llave y fechas: https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-19-Draw-system-knockout-phase-Online
