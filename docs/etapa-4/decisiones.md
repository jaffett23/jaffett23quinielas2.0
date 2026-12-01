# Etapa 4 · Pantallas

Se actualiza conforme se valida cada pantalla.

## Pantalla 1 · Acceso (validada el 28 de noviembre de 2026)

Artefacto: `01-acceso.html`. Variante elegida: **B, Pasos**.

| Tema | Decisión |
|---|---|
| Estructura | El 23 en el tercio superior; una hoja de vidrio en los dos tercios de abajo |
| Entrar | Correo, contraseña con ojo, «Recuperar contraseña», botón y Google / Apple |
| Sesión | Siempre se guarda en el aparato. No hay interruptor de «mantener sesión» |
| Registro | Cuatro pasos: cuenta (correo y contraseña), código del correo, datos (usuario, fecha, país, términos) y avisos. El correo se confirma antes de pedir lo demás (cambio pedido por Braulio el 28 de noviembre) |
| Mayoría de edad | Se calcula con la fecha de nacimiento. No hay casilla |
| Tras Google o Apple | Paso obligatorio con usuario, fecha de nacimiento, país y términos |

Implementado en `apps/movil/src/app/acceso.tsx` y `completar.tsx`, con la conexión real
a Supabase. Las validaciones viven en `packages/reglas/src/registro.ts`, con pruebas.

### Código del correo

Se aceptan códigos de 6 a 8 dígitos, porque el largo lo decide la configuración de
Supabase. Hay botón para reenviarlo. Desde el código se puede volver a corregir el correo;
desde los datos ya no, porque la cuenta existe.

### Recuperar contraseña

Por código, sin enlaces: «Recuperar contraseña» envía un código de 6 dígitos; en la misma
hoja se escribe el código y la contraseña nueva, y la sesión queda abierta.

### Probado de punta a punta (28 de noviembre de 2026)

| Camino | Resultado |
|---|---|
| Registro por correo con código | Funciona (cuenta real de Braulio) |
| Google y Apple en el navegador | Funciona; la primera vez pide «Un dato más» |
| Google y Apple en el iPhone con Expo Go | Vuelve a la app |
| Recuperar contraseña | Probado con un código falso; falta con un correo real |

Configuración en `02-configurar-acceso.md`. Antes del lanzamiento: quitar `exp://**` y
las direcciones de Expo Go de la lista de Supabase, y renovar la clave de Apple cada 6
meses. Los enlaces de términos y aviso de privacidad aún no abren nada; los textos se
redactan en la Etapa 5.

## Pantalla 2 · Home (validada el 28 de noviembre de 2026)

Artefacto: `02-home.html`. Variante elegida: **B, Lo urgente primero**, con los
corazones de Último en pie en rojo (`#E5484D`).

| Tema | Decisión |
|---|---|
| Selector | Quinielas · Último en pie · Fantasy, con el número de lo que cierra en menos de 30 minutos |
| Tira de urgentes | Partidos que cierran en menos de 30 minutos sin marcador; si no hay, no aparece |
| Ligas | Filas compactas: anillo de avance, jornada y cuenta atrás, puntos y puesto en tu país |
| Último en pie | Vidas en corazones: las 5 de la temporada en rojo y las compradas en azul, después de ellas (la primera que se pierde es la última comprada), cuántos siguen en pie en tu país, equipo elegido o cuenta atrás; fuera, atenuada con tu puesto |
| Fantasy | Una tarjeta con «Pronto» |
| Agregar liga | Tarjeta punteada que abre la lista de ligas que aún no juegas |
| Barra inferior | En vivo, Grupos, el 23, Pronos y Yo; las otras cuatro pestañas aún son de relleno |

Implementado en `apps/movil/src/app/(app)/index.tsx` y `src/home/`, con los datos de
`resumen_home()` y `cierran_pronto()` (migración 007).

Pendiente: el conteo de «en pie» es por país; el brief lo pide por grupo favorito, y se
cambia cuando existan los grupos. Tocar una liga aún no abre nada: es la siguiente pantalla.

## Pantalla 3 · Dentro de una liga (validada el 28 de noviembre de 2026)

Artefacto: `04-liga.html`. Variantes elegidas: **jornada A (Rejilla)**, **ficha A (Hoja
flotante)** y **tabla A (Podio)**.

| Pantalla | Decisión |
|---|---|
| Jornada | Recuadro de la liga con anillo, barra de jornadas, pestañas Partidos · Tabla y los partidos de dos en dos por día. Terminado: marcador real, «Tú x–y» y puntos. En juego: marcador en magenta y minuto |
| Ficha | Hoja flotante sobre la jornada: tu marcador, desglose de puntos, últimos cinco, y los pronósticos de Pronos y amigos desde el cierre |
| Tabla | Podio de tres con Blobatar, lista densa debajo y tu fila fija al pie; ámbitos México · Amigos · Grupos |

### Implementado (28 de noviembre de 2026)

`apps/movil/src/app/(app)/liga/[clave].tsx` y `src/liga/`, con cuatro lecturas en la base
(migración 011): `liga_abierta`, `jornada_partidos`, `ficha_partido` y `tabla_liga`.

- **Marcadores:** las casillas abiertas son campos numéricos. Se guarda solo cuando los dos
  lados tienen número; la pantalla lo enseña al instante y lo deshace si Postgres contesta
  que el partido ya cerró. Tras el primer dígito el foco pasa al visitante (dos en la NFL).
- **Ficha:** se abre tocando el nombre de un equipo o el pie de la celda, no la casilla.
  Los marcadores de Pronos y de los amigos los suelta Postgres cuando el partido empieza;
  antes solo dice cuántos llenaron. El reparto local/empate/visitante es del país.
- **Tabla:** ámbitos «Mi país» y «Amigos»; «Grupos» entra cuando existan los grupos. Tocar
  la columna de la jornada o la de total cambia el orden. La fila propia se fija al pie
  cuando la tabla es larga y no estás en el podio.
- **Blobatar:** versión chica de lista (`src/ui/Blobatar.tsx`); la grande con accesorios
  llega con la pantalla «Yo».
- **Ingesta:** las jornadas regulares se numeran por su número y no por la fecha del primer
  partido: un partido adelantado de la Jornada 23 se colaba entre la 14 y la 15.

Probado en el navegador con cinco cuentas temporales (borradas al terminar): llenar un
marcador, fichas en los tres estados, podio, amigos y NFL. Falta probarlo en el iPhone.

Pendiente: no hay forma de BORRAR un marcador ya guardado (solo cambiarlo); las pantallas
de amigos aún no existen, así que «Amigos» hoy enseña solo a Pronos y a ti.

### La ficha ampliada (validada e implementada el 28 de noviembre de 2026)

Artefacto: `05-ficha-ampliada.html`. Variante elegida: **A, Pestañas**. La hoja no cambia
de alto.

| Pestaña | Qué trae |
|---|---|
| Tu marcador | Tu marcador y su desglose, Pronos y amigos (desde el cierre), el reparto del país y el estadio |
| Partido (o «Previa» mientras está abierto) | Futbol: eventos con lo último arriba, estadísticas enfrentadas, últimos cinco y los enfrentamientos anteriores. NFL: anotaciones por cuarto con el marcador que dejan y los datos del partido |
| Alineaciones | Solo futbol: titulares por líneas, formación y técnico. En la NFL la pestaña no existe |

**Datos:** `partido_detalle` guarda un JSON por partido (migración 012). La ingesta de cada
5 minutos pide el detalle de lo que está en juego, de lo que empieza en menos de una hora
(alineaciones) y de lo recién terminado; los enfrentamientos anteriores, una sola vez, a los
partidos de las próximas 48 horas. El mapeo vive en `packages/ingesta/src/detalle.ts`, con
pruebas.

**Costo en API-Sports:** futbol, una petición por cada 20 partidos más una por partido para
sus enfrentamientos; NFL, dos por partido en cada pasada. Un domingo con 13 partidos de NFL
a la vez ronda las 1,100 peticiones solo de detalle (el plan da 7,500 al día).

Lo que enseñaron los datos (comprobado contra API-Sports, plan Pro):

- Futbol, las cinco ligas: eventos, alineaciones, estadísticas. Todo llega en una petición
  (`/fixtures?ids=`, hasta 20). En la previa viene vacío.
- En un cambio, `player` es quien sale y `assist` quien entra. Una tarjeta sin id de
  jugador es del cuerpo técnico.
- Los nombres no coinciden entre alineación y eventos («A. Tchouaméni» y «Aurelien
  Tchouameni»): cada bloque pinta el suyo; cruzarlos pide el id del jugador.
- NFL: anotaciones y estadísticas por equipo; no hay alineaciones. La descripción de cada
  anotación llega en inglés y así se muestra.
- No hay narración minuto a minuto en texto.

Pendiente: los partidos terminados antes de este cambio no tienen detalle (solo se pide lo
de las últimas 8 horas); la banca se guarda pero no se pinta; lesionados no se piden.

## Herramientas de administración (28 de noviembre de 2026)

### El medidor de consultas

Futbol y NFL son dos suscripciones de API-Sports con cupos separados (hoy, plan Pro: 7,500
al día cada una; se reinician a las 00:00 UTC). La ingesta anota en cada pasada lo que el
propio proveedor dice que llevamos (`/status`) en `consumo_api` (migración 013), y la
pestaña «Yo» enseña el medidor a quien administra: lo gastado hoy contra el cupo, el ritmo
al que cerraría el día, el día más cargado de las últimas dos semanas y cuándo vence el
plan. Azul por debajo del 60 %, ámbar desde el 60 % y rojo desde el 85 % (de lo gastado o
del ritmo). La cuenta vive en `packages/reglas/src/consumo.ts`, con pruebas.

Sin verificar: los cupos de los demás planes de API-Sports (su sitio rechaza las consultas
automáticas). El medidor usa el cupo real que reporta el proveedor, así que al cambiar de
plan se ajusta solo.

### La NFL en español

Las anotaciones llegan en inglés y se traducen por sus partes en
`packages/reglas/src/nfl-texto.ts` (jugada, yardas y lo que pasó tras el touchdown), con
pruebas sobre 274 anotaciones reales de 2026: todas se traducen. Lo que no se reconozca se
muestra como llegó. También el reloj en juego («3C 08:12», «MT», «TE») y la etiqueta «GC».
Con el idioma en inglés se deja el texto original.

### Lo que hay en los proveedores

`docs/proveedores/datos-disponibles.pdf`: todo lo que se puede consultar en API-Football y
API American-Football, y lo que ESPN tiene y ellos no, comprobado con peticiones reales.

## Pantalla 4 · Último en pie por dentro (28 de noviembre de 2026)

Artefacto: `06-ultimo-en-pie.html`. Variante elegida: **A, Por partidos**.

| Tema | Decisión |
|---|---|
| Estructura | Cabecera con la liga y tus vidas, tu situación, y tres pestañas: Elegir · En pie · Historial |
| Elegir | Los partidos de la jornada, cada uno con sus dos equipos tocables (local o visita, posición y últimos cinco). Tocar un equipo lo elige; se cambia hasta que empieza su partido. Los ya usados se apagan con su jornada |
| En pie | Tu país, ordenado por vidas y diferencia de goles. La elección ajena sale cuando su partido empieza; antes, un candado con el día |
| Fase regular terminada | Solo En pie e Historial, con tu puesto final |
| Comprar vidas | Se podrá también estando fuera (decidido por Braulio). El precio está por definir; hasta entonces no hay botón |
| Cobro por no elegir | Sigue al empezar el último partido de la jornada (sin cambio pedido) |

Implementado en `apps/movil/src/app/(app)/uep/[clave].tsx` y `src/uep/`, con dos lecturas en
la base (migración 014): `uep_liga` y `uep_tabla`. La 014 también hace el reinicio de equipos
que pedían las reglas y faltaba: si ya usaste todos los equipos que pueden jugar esa jornada,
se abre un ciclo nuevo. Probado en el navegador con cinco cuentas temporales (borradas).

Pendiente de decidir: la entrada tardía. Propuesta en `07-entrada-tardia-y-datos.html`
(ediciones por vuelta, espectador entre ediciones y grupos que arrancan cuando quieran). Si
se aprueba, las tablas de Último en pie pasan a contarse por edición; hoy están vacías.

## Entrada tardía a Último en pie (decidida e implementada el 28 de noviembre de 2026)

Estudio: `07-entrada-tardia-y-datos.html`. Braulio eligió **la mezcla de tres capas**:

| Capa | Decisión | Estado |
|---|---|---|
| Pocas ediciones grandes | Dos por temporada en LaLiga, Premier y Serie A (Jornadas 1–19 y 20–38); **una** en la NFL; una por torneo en la Liga MX. Lo dice `ligas.uep_ediciones` | Hecho (015) |
| Espectador entre ediciones | Quien hace su primera elección después de la primera jornada de la edición juega sin podio, en una **lista aparte** | Hecho (015 y la app) |
| Grupos que arrancan cuando quieran | Un grupo privado de Último en pie empieza en la jornada que elija quien lo crea | Pendiente: llega con los grupos |

Vidas, equipos usados, historial y podio se cuentan por edición. La app no cambió de forma:
pregunta `uep_liga` y la base decide en qué edición estás y si eres oficial. Consecuencia
hoy: LaLiga, Premier y Serie A van a media primera vuelta, así que **todos los que entren
ahora juegan como espectadores hasta la Jornada 20**; la NFL (una sola edición) hasta la
temporada siguiente.

## Datos nuevos de los proveedores

Plan en `07-entrada-tardia-y-datos.html`. Decidido: se hace la fase 1; la línea del mercado
es **solo para Pronos**, nunca visible.

### Fase 1 · la ingesta (hecha el 28 de noviembre de 2026)

| Dato | Dónde se guarda | Cuándo se pide |
|---|---|---|
| Posiciones oficiales (seis ligas) | `liga_datos` (016) | Cada 5 horas, o cada hora si la liga tuvo movimiento |
| Goleadores, asistencias, amarillas y rojas (futbol) | `liga_datos` | Una vez al día |
| Predicción del partido (futbol) | `partido_detalle.prediccion` | A menos de 48 h y otra vez a menos de 2 h |
| Bajas (futbol, sin Liga MX) | `partido_detalle.bajas` | A menos de 24 h y otra vez a menos de 1 h |
| Los tres mejor calificados (futbol) | `partido_detalle.figuras` | Con el detalle; no cuesta peticiones. Mínimo 45 minutos jugados |
| Líderes del juego (NFL) | `partido_detalle.lideres` | Una vez, al terminar |

La zona de cada puesto llega como texto libre distinto en cada liga y se reduce a una clave
(`zonaDe`); los últimos cinco de la tabla los calculamos nosotros, porque el proveedor no
dice en qué orden van los suyos. El «consejo» de apuestas del proveedor no se guarda.
Pendiente de la fase 1: las bajas de la NFL (llegan en inglés por equipo; van con la fase 2).

### Fase 1 · las pantallas (validadas e implementadas el 29 de noviembre de 2026)

Artefacto: `08-liga-y-previa.html`.

| Tema | Decisión |
|---|---|
| Pestañas dentro de una liga | **Partidos · Tabla · Liga**. «Tabla» es de los jugadores; «Liga», de los equipos |
| Pestaña «Liga» | Variante **A, una columna**: posiciones (PJ, DG, Pts, últimos cinco y el canto de color de la zona, con leyenda) y debajo goles, asistencias, amarillas y rojas con los 5 primeros y «Ver los 20». NFL: las ocho divisiones con G-P-E, casa, visita y racha |
| Previa | Variante **C con el cara a cara de la B**: titular con la barra de probabilidad, tabla cara a cara (posición, últimos cinco, forma, ataque, defensa, bajas) y desplegables para las bajas y los enfrentamientos anteriores |
| Titular | Sale de los tres porcentajes del proveedor con una regla fija (`packages/reglas/src/previa.ts`, con pruebas): «favorito» solo con 50 % o más; «llega mejor» con diez puntos de ventaja; si no, «partido parejo». Siempre dice que los números son del proveedor |
| Partido terminado | «Los mejores del partido»: las tres calificaciones más altas entre quienes jugaron 45 minutos o más. NFL: líderes de pase, carrera y recepción |
| Bajas | El motivo llega en inglés y se traduce por partes (`traducirMotivoBaja`); lo desconocido se deja como llegó |

Implementado en `apps/movil/src/liga/LigaEquipos.tsx` y `Previa.tsx`. Probado en el navegador
con una cuenta temporal (borrada): LaLiga, NFL y Champions en «Liga»; la previa del
Deportivo–Barcelona con sus bajas; los mejores del Real Madrid–Alavés.

## Pantalla 5 · Grupos (validada e implementada el 29 de noviembre de 2026)

Artefacto: `09-grupos.html`.

| Tema | Decisión |
|---|---|
| Pestaña Grupos | Variante **A con las puertas de B**: crear, código y explorar arriba; debajo, tus grupos en filas (favoritos primero). Sin grupos, la variante **B**: los públicos de tus ligas para entrar con un toque |
| Dentro de un grupo | Variante **A**, pestañas Tabla · Jornada · Miembros, con tres cambios pedidos por Braulio: la tabla de la temporada enseña **todas las jornadas** (una columna por jornada); la de la jornada **tiene la misma forma** (una columna por partido) y, si la jornada ya terminó, **presenta el podio**; el selector de jornada es **el mismo de la liga** |
| Último en pie de grupo | Variante A. Arranca en la jornada que elija quien lo crea. **Una sola elección** por jornada, que vale para el país y los grupos; lo del grupo son las **vidas**, contadas desde su arranque. Un equipo usado desde que arrancó cualquiera de tus grupos vivos no se repite |
| Quien entra tarde a un Último en pie de grupo | **Espectador**: lista aparte, sin podio, con vidas desde que entró |
| Crear | Variante **B, por pasos**: liga y juego (y arranque si es Último en pie); nombre y quién entra; el código para compartir |
| Pronos | Está en todos los grupos; quien administra lo puede quitar del suyo |
| Liga y juego del grupo | Fijos después de crearlo |

Implementado en `apps/movil/src/app/(app)/grupos.tsx`, `grupo/[id].tsx` y `src/grupos/`, con
la migración 017. Las ediciones de un grupo van por función (`editar_grupo`,
`marcar_favorito`): las dos políticas de UPDATE que había dejaban cambiar la liga del grupo
o la propia fecha de ingreso escribiendo a la tabla, y se quitaron. Quien cayó en el país
pero sigue vivo en un grupo todavía puede elegir.

Probado en el navegador con cinco cuentas temporales (borradas): pestaña vacía, entrar con
código (uno que no existe y uno bueno), tabla de temporada, jornada en juego y terminada con
podio, miembros, crear un Último en pie por pasos y administrar.

Pendiente:
- ~~Sacar a un miembro~~: hecho, abajo.
- El pozo y la imagen del grupo: después. Las invitaciones a una persona: cuando existan los amigos.
- Revisión del nombre de un grupo público antes de salir en el catálogo: sin decidir; hoy sale directo.
- Si un grupo de Último en pie dura más jornadas que equipos hay, el reinicio de equipos del grupo no está resuelto.

## Sacar a un miembro, con candados (validado e implementado el 29 de noviembre de 2026)

Braulio pidió que quien administra no pueda sacar a nadie sin motivo ni por conveniencia
propia, y aprobó seis candados. Los seis los pone Postgres (migración 018), no la pantalla:

| # | Candado | Cómo se cumple |
|---|---|---|
| 1 | Motivo obligatorio, uno de cuatro | `sacar_de_grupo(p_grupo, p_usuario, p_motivo)`: sin invitación, cuenta falsa o duplicada, conducta ofensiva, inactivo. Otro texto → `motivo_invalido` |
| 2 | A la vista de todo el grupo | `grupo_abierto.movimientos`: quién sacó a quién, el motivo y la fecha. Solo lo ven los miembros |
| 3 | El podio está protegido | Quiniela: tener puntos y estar en los tres primeros. Último en pie: oficial, vivo, en los tres primeros y con una jornada del grupo ya cerrada. → `en_podio` |
| 4 | «Inactivo» se comprueba solo | Las dos últimas jornadas completas, las dos empezadas después de que entró, sin un solo marcador (o sin elegir equipo). → `no_inactivo` |
| 5 | El expulsado puede reclamar | Aviso en la pestaña Grupos con «Reclamar»: escribe en `reportes` (`expulsion_injusta`) contra quien lo sacó, con el retrato del momento y cuántos reclamos lleva ese administrador |
| 6 | Veto | No vuelve con el código ni desde el catálogo (`vetado`). Quien administra puede levantarlo («Dejar volver») |

Además: nadie se saca a sí mismo (para eso está salir), a Pronos se le quita con su
interruptor, y salir expulsado no toca los puntos ni la tabla del país. Los candados
(`protegido`, `inactivo`) solo viajan a quien administra.

Lo que se decidió sin preguntar, por si se quiere cambiar:
- **Empates en el podio**: quien comparte uno de los tres primeros puestos queda protegido.
- **Último en pie sin vidas**: quien se quedó sin vidas no cuenta como inactivo (no elige
  porque no puede), salvo que nunca haya elegido.
- **Una jornada con un pospuesto** cuenta como completa para medir la inactividad.

**Sin tope de expulsiones por semana** (decidido por Braulio el 30 de noviembre de 2026):
los seis candados bastan; no se limita cuántas veces puede sacar quien administra.

Los reclamos todavía no tienen pantalla: se leen en la tabla `reportes` hasta que exista el
panel (ver «Cuándo se construye el panel de administración», abajo).

Probado en el navegador con cinco cuentas temporales (ya borradas): `10-sacar-miembro.png`.

## Cuándo se construye el panel de administración (programado el 30 de noviembre de 2026)

El panel es web, en `apps/sitio` (decidido en la etapa 2), con el rol verificado en el
servidor y cada acción en auditoría. Va en **tres entregas**, cada una pegada a la pantalla
que la vuelve necesaria, y con una fecha tope que no depende del calendario sino de un
hecho: **ninguna persona ajena al equipo entra a la app sin la entrega 1**.

| Entrega | Qué trae | Cuándo | Por qué ahí |
|---|---|---|---|
| 1 · Moderación | Bandeja de reclamos de expulsión y de reportes (con el retrato, el historial del administrador y «atendido»), levantar un veto, cerrar o renombrar un grupo, suspender una cuenta | Al terminar las cinco pestañas (En vivo → Pronos → Yo) y **antes de la primera beta con gente real** (TestFlight) | Desde que hay grupos públicos y expulsiones, alguien tiene que poder contestar. Hoy solo hay cuentas nuestras |
| 2 · Operación | El medidor de consultas (hoy vive en «Yo»), el estado de la ingesta por liga, corregir un marcador, mover un partido de jornada, fijar un aplazado | Junto con la entrega 1 si cabe; si no, antes de que arranque la primera jornada con usuarios | Son las averías que en la v1 se arreglaban con SQL a mano |
| 3 · Contenido y moneda | Revisar imágenes y nombres de grupos públicos, noticias, catálogo de accesorios, precios (la vida extra de Último en pie), el libro de Chispas | Con la pantalla que lo estrena: imágenes con la imagen de grupo, precios con la tienda | No tiene qué administrar hasta que esas pantallas existan |

Como toda pantalla nueva, la entrega 1 se presenta primero como artefacto con tres variantes.

## Pantalla 6 · En vivo (validada e implementada el 30 de noviembre de 2026)

Tres rondas de artefacto: `11-en-vivo.html` (tres variantes) y `12-en-vivo-mezcla.html` (la
mezcla, qué pasa al tocar y las imágenes de las noticias). Capturas de lo construido:
`13-en-vivo.png`.

| Tema | Decisión |
|---|---|
| Qué sale | Solo los partidos de **las ligas que juegas** |
| Partidos en juego | Variante **B · Escenario**: pestañas Partidos · Noticias, tira de fichas para saltar de partido, un partido grande con lo último que pasó y tres números |
| «Tú» | En **lima**, tamaño intermedio, justo debajo del marcador real, cifra bajo cifra; tres luces (local, visitante, resultado) y «Llevas N de 3 · M posibles». Sin llenar, casillas punteadas |
| Probabilidad de ganar | La barra de la Previa, rotulada «antes del partido»: es la predicción del proveedor y no se mueve en el juego. **La NFL no la tiene en la fase 1** y ese partido no enseña barra |
| Grupo favorito | Franja dentro del Escenario: tu puesto en vivo, quién va arriba y abajo y si subes o bajas. Un grupo de quiniela por liga: el favorito primero |
| Nada en juego | Variante **A**: lo que sigue con su cuenta atrás, «Por empezar» y «Terminados», con «Tú» igual de visible |
| Al tocar un partido | **T1**: la ficha de siempre, abierta en «Partido» (en «Tu marcador» si aún no lo llenaste y sigue abierto) |
| Último en pie | Tres rótulos: va ganando (verde), va empatando (ámbar), va perdiendo (rojo). De la vida no se dice nada hasta el final |
| Noticias | Dentro de En vivo. **I1: la imagen de la fuente, con su crédito.** Primera grande y el resto con miniatura; filtro por liga; tocar abre la nota en la fuente |

Cómo está hecho:
- `en_vivo()` (migración 019) pinta la pestaña en una llamada: lo que está en juego, lo que
  empezó en las últimas 14 horas, lo que empieza en las próximas 24 y, si no hay nada por
  empezar, el siguiente partido. Con algo en juego la app pregunta cada 30 s; sin nada, cada 2 min.
- El puesto del grupo en vivo suma lo ya calificado y lo que cada quien lleva en los partidos
  sin calificar. El punto de resultado cuenta con el marcador del momento: **puede perderse**.
- Las noticias llegan por RSS (`packages/ingesta/src/noticias.ts`), como mucho cada media
  hora, dentro de la tarea de ingesta. No gastan cupo de API-Sports. Fuentes: Marca (NFL,
  Liga MX, Premier) y AS (LaLiga, Champions). **Serie A no tiene feed en español que responda.**
- **La imagen no se copia**: se guarda la dirección que manda la fuente y la app la pinta desde
  el servidor de la fuente. Si no carga o la nota no trae, queda el titular solo. El crédito es
  el del feed (autor y agencia en AS); Marca no lo manda y se acredita al medio.
- **Lo de apuestas no entra**: momios, casas, Progol y loterías se descartan al leer el feed.

Lo que hay que saber de I1: las fotos de las fuentes traen escudos y jugadores. La regla de
la casa (sin logotipos, escudos ni fotos en la interfaz) sigue en pie para todo lo nuestro;
las noticias son contenido editorial ajeno, acreditado y enlazado. Decidido por Braulio con
las tres opciones a la vista.

Probado en el navegador con una cuenta temporal (borrada): el Escenario con tres partidos ya
jugados pintados como si siguieran en juego (sin escribir nada en la base), el salto entre
fichas, la NFL sin barra, la ficha abierta en «Partido», el estado real de hoy sin nada en
juego y las noticias con sus imágenes y el filtro por liga. Sin desborde a 390 px ni errores.

Pendiente:
- No se ha visto con un partido en juego de verdad ni en un iPhone.
- Las noticias de Serie A.
- La probabilidad en vivo y la de la NFL (fase 2, con ESPN).
- Avisar cuando la imagen de una fuente deje de cargar en la app nativa (algunos servidores
  bloquean el enlace en caliente).

## Pantalla 7 · Pronos, el rival de IA (validada e implementada el 30 de noviembre de 2026)

Artefacto: `14-pronos.html`. Capturas de lo construido: `15-pronos.png`.

| Tema | Decisión |
|---|---|
| La pestaña | Variante **A · El duelo**: la temporada arriba (tus puntos contra los suyos, jornadas ganadas y racha) y la jornada partido a partido: tu marcador en lima, el real y el de Pronos en tinta, con quién se llevó cada partido y su razón |
| Cómo pronostica | **Mixto.** El marcador lo decide un modelo estadístico (`packages/reglas/src/pronos.ts`, el de la v1 portado, con pruebas): maximiza los PUNTOS ESPERADOS de la regla de la casa, no el marcador más probable. Un modelo de lenguaje solo escribe la razón y el resumen |
| Cuándo llena | Cuando faltan 48 horas o menos para el partido, y **no cambia lo ya llenado** |
| Cuándo se ve | Su marcador y su razón se abren cuando el partido empieza. Antes, candado con la hora y si ya llenó |
| Retos | Los cuatro primeros: gánale a Pronos (40), el que él falló (60), cinco resultados (25), todo a tiempo (10). Pagan Chispas. Los montos viven en `retos_tipos` y se cambian con un update |
| Podio | **Compite igual que cualquiera**: tablas, grupos y podios |
| Resumen | Uno por liga y jornada, igual para todos |

Cómo está hecho (migración 020 y `packages/ingesta`):
- **La línea del mercado** se pide al proveedor (una petición por partido que empieza en 48 h;
  no se repite si tiene menos de seis horas). Se toma la mediana entre casas, se le quita el
  margen y **no se guarda de qué casa es**. Vive en `partido_contexto`, cerrada a los clientes:
  solo la leen las funciones de la ingesta. Nunca sale a la app.
- **La cuenta** es `Pronos23` (`perfiles.es_ia`). Sus marcadores viven en `predicciones` como los
  de cualquiera; la bitácora (`ia_pronosticos`) guarda el modelo, la razón y con qué números se
  decidió.
- **La voz** (`pronos-voz.ts`): con `ANTHROPIC_API_KEY` en el servidor la escribe un modelo de
  lenguaje, una sola llamada por tanda, a partir de los hechos que se le pasan y nada más. Sin
  llave, si la llamada falla o el texto nombra apuestas, sale una frase de plantilla: Pronos
  nunca se queda sin llenar. **Hoy corre con plantilla: falta poner la llave en Vercel.**
- **El duelo** cuenta solo las jornadas cerradas que jugaron LOS DOS (`duelo.ts`, con pruebas):
  una jornada que no llenaste no es una derrota.
- **Los retos** se resuelven después de calificar (`resolver_retos`). Se cobran en cuanto se
  cumplen y se pierden cuando ya no pueden cumplirse; pagar dos veces es imposible (la llave
  del libro de Chispas). «Cinco resultados» es de lunes a domingo, hora de México, entre todas
  las ligas; los otros tres son de una jornada de una liga. Pronos no cobra retos.
- **El resumen** se escribe cuando la jornada cierra, con los hechos de esa jornada.

Probado: las reglas en la base dentro de una transacción que se deshizo (duelo 34–20 en dos
jornadas, tres retos resueltos, dos pagados, 100 Chispas, y una segunda pasada que no paga
nada). La pantalla en el navegador con una cuenta temporal (borrada): una jornada terminada
con historial simulado sin escribir nada, y el estado real de hoy. Sin desborde ni errores.
Pronos llenó de verdad sus primeros cinco partidos (LaLiga, Serie A, Premier y NFL).

Pendiente:
- **La llave del modelo de lenguaje en Vercel** (`ANTHROPIC_API_KEY`): sin ella las razones y
  el resumen son de plantilla. El costo real no está medido.
- Las razones y el resumen solo se escriben en español.
- No se ha visto con una jornada real cerrada ni en un iPhone.
- Dónde se ve el saldo de Chispas: llega con la pestaña «Yo».
- Los retos de Último en pie y los dos candidatos que quedaron fuera (racha de tres, contra
  la corriente).

## Pantalla 8 · Yo (validada el 30 de noviembre de 2026; primera entrega implementada)

Artefacto: `16-yo.html`. Capturas de la primera entrega: `17-yo.png`.

| Tema | Decisión |
|---|---|
| La pestaña | Variante **B** (pestañas internas) con el Blobatar y el saldo de la A, en tamaño intermedio |
| Coin | **No se enseña** en la fase 1 |
| Precios de accesorios | Común 60, raro 250, épico 500 Chispas; los de logro no se compran |
| Vida extra de Último en pie | **Solo con la moneda de pago (Coin).** Mientras Coin no se venda, no hay vida extra a la venta. Precio sugerido 300, una por edición |
| Los cuatro números | Puntos de la temporada, mejor puesto en tu país, marcadores exactos y duelo con Pronos |
| Usuario y país | El usuario se cambia una vez cada 30 días; el país no se cambia desde la app |
| Borrar la cuenta | Con 14 días de gracia |
| Avisos | Cuatro interruptores: antes del cierre, tu jornada, retos de Pronos y tus grupos |

Va en dos entregas.

**Primera entrega (hecha, migración 021):** la cabecera con el Blobatar, el usuario, el país y
el saldo de Chispas; «Resumen» (los cuatro números, puntos y puesto por liga, y los últimos
movimientos de Chispas) y «Ajustes» (mis ligas, los cuatro avisos, idioma de los avisos, zona
horaria, cerrar sesión y, para quien administra, el medidor).
- Quitar una liga no borra nada ni saca de sus grupos; siempre queda al menos una (`ultima_liga`).
- Los interruptores de avisos guardan la preferencia (`perfiles_privado.avisos`), pero **aún no
  se manda ningún aviso**: las notificaciones no existen. La pantalla lo dice.
- La app sigue el idioma del teléfono; el ajuste de idioma cambia el de los avisos y el del
  resumen de Pronos. La pantalla lo dice.
- El duelo con Pronos suma las jornadas cerradas de todas tus ligas que jugaron los dos.

Probado en el navegador con una cuenta temporal (borrada): el resumen con historial de ejemplo
pintado encima de la respuesta real (sin escribir nada), la cuenta nueva en ceros, encender y
apagar ligas y avisos, y el aviso al intentar quitar la última liga. Sin desborde ni errores.

**Segunda entrega (hecha, migración 022).** Capturas: `18-yo-tienda-y-cuenta.png`.
- **El Blobatar de cuerpo entero** (`ui/BlobatarGrande.tsx`) es el dibujo de la etapa 3 llevado a
  la app. Su ADN (`packages/reglas/src/blobatar.ts`, con pruebas) sale de un número por persona
  que ahora se guarda al nacer la cuenta (`blobatares.semilla`): cambiar de usuario no cambia la
  cara. El Blobatar chico de las listas usa el mismo color.
- **La tienda** (pestaña «Tienda»): cada accesorio se ve puesto sobre TU Blobatar antes de
  comprarlo. Gorra y lentes 60, marco 250, efecto 500 Chispas. Comprar pide confirmar; el precio
  y si alcanza los decide Postgres. En la cabeza va una sola cosa: la corona quita la gorra.
- **La corona de racha** no se compra: la entrega la tarea programada a quien gana tres jornadas
  seguidas a Pronos en una liga (`otorgar_coronas`).
- **La cuenta**: cambiar el usuario una vez cada 30 días (`cambiar_usuario`; no deja nombres que
  empiecen por pronos, jaffett, admin, soporte o ayuda), descargar mis datos (un archivo JSON en
  la web; la hoja de compartir en el teléfono) y borrar la cuenta con 14 días de gracia, que se
  cancela desde un aviso arriba de la pestaña. Pasado el plazo, la pasada completa de la ingesta
  borra la cuenta; sus grupos pasan al miembro más antiguo o se borran si no queda nadie, y sus
  puntos salen de las tablas.

Dos correcciones a lo que ya había, hechas en la 022:
- La 021 guardaba los avisos en una columna nueva cuando la 002 ya tenía `preferencias_avisos`.
  Se quitó la columna: los cuatro interruptores escriben en la tabla (retos → `rival_ia`,
  grupos → `social`).
- `editar_perfil` (002) dejaba cambiar el usuario sin límite. Nadie la llamaba; se borró.

Probado: las reglas en la base dentro de una transacción que se deshizo, y la pantalla en el
navegador con una cuenta temporal (borrada): comprar gorra y lentes (185 → 125 → 65 Chispas),
ponérselos, la corona quitando la gorra, «Te faltan N», un usuario reservado rechazado, el
cambio bueno y el campo bloqueado hasta el 30 de diciembre, la descarga del archivo con sus 12
secciones, y pedir y cancelar el borrado. Sin desborde ni errores de la app.

Pendiente:
- Los accesorios solo se ven en tu propia pestaña: en tablas y grupos los demás ven tu Blobatar
  sin ellos.
- El Blobatar grande no se mueve todavía (en el diseño tiembla y parpadea).
- El borrado definitivo a los 14 días no se ha visto correr con una cuenta real.
- Los textos legales (términos y privacidad) siguen sin escribirse.
- El catálogo tiene cinco accesorios; la etapa 1 pedía de 30 a 40.
- No se ha probado en un iPhone (la hoja de compartir de «Descargar mis datos» es de ahí).

## El Blobatar en todos lados (30 de noviembre de 2026)

Pedido por Braulio: que los demás vean tu Blobatar con accesorios y que se mueva en todos lados.
Captura: `21-blobatar-en-todos-lados.png`.

- **Un solo dibujo** (`ui/Blobatar.tsx`): el de las listas es el de cuerpo entero recortado al
  cuerpo, así que lleva la misma silueta, la misma cara y los mismos accesorios. Cambia la cara
  que se veía en las listas (antes eran tres siluetas fijas).
- **Los accesorios de los demás** llegan con `accesorios_de` (migración 023): los Blobatar que
  se pintan a la vez se juntan en UNA pregunta a la base por pantalla, y la respuesta se guarda
  cinco minutos (`ui/puestos.ts`). No hubo que tocar ninguna de las funciones que devuelven gente.
  Al ponerte o quitarte algo, lo tuyo se vuelve a preguntar.
- **El movimiento**: todos tiemblan como gelatina, cada uno a su ritmo (sale de su ADN) y
  desfasados, para que una lista no se mueva al unísono. El de cuerpo entero además parpadea.
  Son animaciones de Reanimated sobre el contenedor: no vuelven a dibujar el SVG ni pasan por el
  hilo de JavaScript. Con «reducir movimiento» se quedan quietos. Las muestras de la tienda no
  se mueven: son una rejilla para comparar.

Probado en el navegador con tres cuentas temporales en un grupo (borradas): la que mira ve la
gorra y el efecto de una, y la corona, los lentes y el marco de otra, en la tabla y en miembros,
con una sola pregunta de accesorios; la transformación del Blobatar cambia entre dos lecturas.

Pendiente: en la lista solo parpadea el grande (en chico el parpadeo no se nota y cuesta una capa
más por cara); y no se ha medido el rendimiento en un teléfono con una lista de 100.

## Panel de administración · entrega 1, moderación (validada e implementada el 30 de noviembre de 2026)

Artefacto: `19-panel-moderacion.html`. Capturas de lo construido: `22-panel-moderacion.png`.
Vive en `apps/sitio/app/panel` y se abre en `/panel` del sitio.

| Tema | Decisión |
|---|---|
| Variante | **A · Bandeja única**: una sola cola (reclamos y reportes, lo más viejo arriba) con el detalle al lado; Grupos, Cuentas y Auditoría en el menú |
| Entrada | La misma cuenta de la app (correo y contraseña) y el **código de una app de autenticación**. La primera vez se enseña el QR para darla de alta |
| Suspender | 7 días, 30 días o indefinido, con motivo. La persona entra, ve el aviso y no puede llenar ni crear |
| «A revisar» | Un administrador de grupo con 2 reclamos en 30 días |
| Cerrar un grupo | Se **archiva**: nadie entra ni lo ve; la historia se conserva y se puede reabrir |
| Nombres de grupos públicos | Salen directo; se revisan si alguien los reporta |
| Roles | Uno solo |

Cómo está hecho (migración 024):
- **La puerta está en la base.** Toda función `admin_*` pasa por `admin_ok()`, que exige el rol
  (`perfiles_privado.es_admin`) Y que la sesión haya pasado el segundo factor (`aal2`). El panel
  usa la sesión de quien mira y la llave publicable: nunca la llave secreta. El layout redirige a
  la entrada, pero es una puerta de pantalla; aunque alguien llegara a una página, la base no le
  contesta.
- **Cada acción pide confirmar con motivo** (10 caracteres como mínimo, exigidos también por
  Postgres) y escribe en `auditoria`. «Marcar atendido» lleva nota opcional. Los formularios son
  de servidor: funcionan sin JavaScript.
- **La bandeja** avisa cuando el motivo dado choca con lo que la base vio (sacado por «inactivo»
  cuando no lo era) y marca «a revisar» a quien acumula reclamos.
- **La suspensión** la imponen cuatro disparadores (marcadores, Último en pie, crear grupo y
  entrar a un grupo), no las pantallas. La app avisa en Home y en «Yo». A una cuenta que
  administra y a Pronos no se les suspende.
- **Un grupo archivado** desaparece de mis grupos, del catálogo, de entrar con código y de
  abrirse; sus datos siguen ahí.
- **Cuentas** se buscan por usuario o correo. El panel no enseña marcadores ni nada de la sesión.

Probado: las reglas en la base dentro de una transacción que se deshizo (sin segundo factor →
`falta_segundo_factor`; otra cuenta con segundo factor → `no_admin`; motivo corto; atender dos
veces; suspender a quien administra; la cuenta suspendida no llena ni crea; el grupo archivado no
se ve ni se pisa). El panel en el navegador con tres cuentas temporales (borradas): bandeja con
tres casos, el caso con su aviso de choque, levantar un veto, renombrar un grupo, suspender una
cuenta 30 días y la auditoría; a 1280 y 390 px, sin desborde ni errores. La puerta: sin sesión y
sin segundo factor redirige a la entrada; una cuenta que no administra ve «Sin acceso».

**No probado: la entrada de verdad.** El navegador de pruebas no puede iniciar sesión, así que el
correo, la contraseña, el alta del QR y el código de seis dígitos no se han visto funcionar. Las
pantallas del panel se probaron con un atajo de desarrollo (`lib/prueba.ts`) que solo existe en
`next dev` con una variable y una función temporal ya borrada; en producción no hace nada.

Pendiente:
- En la app aún no hay dónde reportar a una persona o a un grupo: hoy solo llegan reclamos de
  expulsión.
- No hay códigos de recuperación del segundo factor: si se pierde el teléfono, se quita el
  factor desde el tablero de Supabase.
- Entregas 2 (operación) y 3 (contenido y moneda) del panel.

## Los accesorios que faltan (validados e implementados el 30 de noviembre de 2026)

Artefacto: `20-accesorios.html`. Capturas de lo construido: `24-accesorios.png`.

| Tema | Decisión |
|---|---|
| Qué entra | 37 de las 42 propuestas. Fuera: casco, silbato, bufanda, guantes de portero y marco de cancha. Con las cinco de antes son 42 |
| Ranuras | Siete: cabeza, cara, cuello, mano, marco, efecto y fondo (cuello, mano y fondo son nuevas) |
| Jersey con tus colores | Espera a que existan los equipos favoritos |
| Épicos | Se compran a 500 Chispas (común 60, raro 250) |
| Cuántas a la vez | Una por ranura: hasta siete |

Cómo está hecho (migración 025):
- **El dibujo** es el del artefacto, sin cambios, en `packages/reglas/src/accesorios.ts` (puro, con
  pruebas): cada pieza es texto SVG sobre el lienzo de 120 del Blobatar, en tres capas (fondo,
  detrás del cuerpo y delante). La app lo pinta en dos capas alrededor del cuerpo. En el Blobatar
  chico de las listas, lo de alrededor y lo de la mano se acercan al cuerpo para caber en el recorte.
- **Una por ranura** la decide Postgres al ponerse una pieza (`equipar` mira `articulos.ranura`):
  lo que ocupaba esa ranura se quita.
- **La tienda** va por ranura, en ese orden; dentro de cada una, lo que se compra y luego lo de logro.
- **Ocho piezas se ganan, no se compran** (`otorgar_logros`, después de los retos en cada pasada de
  la ingesta): corona (3 jornadas seguidas a Pronos), llamas (5 seguidas), laureles (jornada
  perfecta, de 3 partidos o más), estrella (10 exactos en una temporada), chispas doradas (10 retos
  cobrados), marco de veterano (un año jugando), trofeo (primero en un grupo de 5 o más al cerrar
  la temporada), anillo (primero de tu país en una liga al cerrar la temporada) y corazón en pie
  (terminar una edición de Último en pie con vidas). Nada se quita: lo ganado se queda.
- `otorgar_coronas` sigue existiendo y ahora entrega todos los logros, para que la ingesta ya
  desplegada no se rompa antes del siguiente despliegue.

Probado: las reglas en la base dentro de una transacción que se deshizo (42 piezas en siete
ranuras, una por ranura al ponerse, lo de logro no se compra, el logro se entrega una sola vez) y
en el navegador con dos cuentas temporales (borradas): la tienda con sus siete ranuras y 42 piezas,
comprar y ponerse, cambiar de pieza en la misma ranura, y los accesorios en la lista del grupo. Sin
desborde ni errores.

Pendiente:
- Trofeo y anillo dependen de que una temporada se marque como cerrada (`temporadas.vigente` en
  falso y su fecha de fin pasada); hoy ninguna lo está.
- Las piezas con riesgo anotado en el artefacto (antifaz, bigote y lentes de estrella tapan parte de
  la cara; aura y serpentinas casi no se ven en chico) entraron por decisión de Braulio.

## Panel de administración · entrega 2, operación (validada e implementada el 1 de diciembre de 2026)

Artefacto: `23-panel-operacion.html`. Capturas de lo construido: `25-panel-operacion.png`.
Dos secciones nuevas en el mismo panel: **Salud** y **Partidos**.

| Tema | Decisión |
|---|---|
| Variante | **A · Tablero de salud**, con las incidencias de la C como franja arriba |
| Marcador corregido | Queda **fijado**: la ingesta no lo toca hasta soltarlo desde el panel |
| ¿Avisa a la gente? | Silencioso mientras no existan las notificaciones; después, solo a quien se le movieron los puntos |
| «Correr ahora» | Una por liga cada 5 minutos |
| Correos | Solo dos incidencias: liga sin ingesta buena en 30 min con partidos en juego, y cupo arriba del 85 % |
| Medidor | Sale de «Yo»: queda solo en el panel |

Cómo está hecho (migración 026):
- **Salud**: la franja de incidencias con su arreglo a un clic; el cupo de futbol y de NFL (el mismo
  cálculo de antes, `medir`); Pronos, noticias, retos, logros y cuentas por borrar; y las seis ligas
  con su última corrida, su error si falló y «Correr ahora».
- **Incidencias** (`incidencias()`, calculadas al momento): liga sin ingesta buena en 30 min con
  partidos en juego, tres corridas seguidas con error, cupo arriba del 85 %, partido en juego hace
  más de 4 h, partido a más de 10 días del resto de su jornada (un aplazado sin fijar) y Pronos sin
  línea en un partido que empieza en 6 h. La primera ya encontró tres aplazados reales.
- **Partidos**: liga y jornada, la lista y el detalle a la derecha con lo que afecta (marcadores y
  elecciones de Último en pie) y su historial de cambios a mano.
- **Corregir** fija el marcador, vuelve a calificar toda su jornada (puntos, tablas, Último en pie)
  y valida el rango de la liga y los penales. **Mover** fija el partido en otra jornada de su
  temporada, lleva con él las elecciones de Último en pie, ajusta las ventanas y recalifica las dos
  jornadas. Las dos cosas se pueden soltar.
- **El candado** está en `ingesta_liga`: con `marcador_fijado` no reescribe estatus, goles, penales,
  minuto ni la calificación.
- **Correr ahora**: la base da el permiso (rol, segundo factor y el tope de 5 minutos) y lo anota;
  la corrida la hace el servidor del panel con la llave secreta, que el navegador no ve.
- **Correo de incidencias** (`packages/ingesta/src/incidencias.ts`): al final de cada pasada de la
  ingesta, por Resend, una vez cada 6 horas como mucho por incidencia. **Necesita en Vercel
  `RESEND_API_KEY` y `CORREO_REMITENTE`**; sin ellas no se manda nada y no se marca nada como
  avisado.

Probado: las reglas en la base dentro de una transacción que se deshizo (rango, motivo corto,
candado contra la ingesta, soltar dos veces, mover a otra temporada, el tope de 5 minutos) y el panel
en el navegador: Salud con sus incidencias, «Correr ahora» de la NFL de verdad (y el tope al segundo
intento), corregir, soltar, mover y soltar la jornada de Athletic – Espanyol, a 1280 y 390 px sin
desborde ni errores. El partido quedó como estaba (0–1, jornada 13) y se borró la auditoría de la
prueba.

Pendiente: el correo necesita las dos variables de arriba y un remitente verificado en Resend; la
entrega 3 del panel (contenido y moneda).


## Panel de administración · entrega 3, contenido y moneda (validada e implementada el 1 de diciembre de 2026)

Propuesta en `docs/etapa-4/26-panel-contenido.html`. Decidido por Braulio:

1. **Variante A · por sección.** Cuatro entradas nuevas en el menú —Chispas, Tienda, Retos y
   Noticias—, cada una con su tabla y el detalle a la derecha, con el mismo molde que Partidos. Los
   grupos públicos creados en 7 días son un filtro de «Grupos», que ya renombra y pasa a privado.
2. **Ajuste a mano: ±1,000 Chispas por asiento, y el saldo nunca queda por debajo de cero.** Un
   ajuste es un asiento nuevo en el libro (`ajuste_admin`); nada se edita ni se borra.
3. **Un cambio de precio solo afecta a las compras nuevas.** Nadie recibe reembolso ni cobro.
4. **Ocultar noticias por nota y por palabra.** La lista de palabras bloqueadas se edita en el panel
   y se suma al filtro de apuestas del código; vale también para lo que ya estaba guardado.
5. **Las fuentes pasan a una tabla** (`noticias_fuentes`): encender, apagar, cambiar la dirección o
   agregar una sin desplegar. Antes de guardar una dirección, el panel la lee y exige que salga al
   menos una nota.
6. **Regalar una pieza de logro a mano está permitido**, con motivo y en la auditoría. El inventario
   guarda quién la regaló.
7. **Señal de abuso: una cuenta que en 7 días ganó más de 3 veces la mediana** de lo ganado por las
   cuentas que cobraron algo en ese periodo (sin contar ajustes a mano ni a Pronos). Se ve en Chispas
   y entra a la franja de incidencias de Salud. Solo señala: no suspende ni descuenta nada.

La vida extra de Último en pie queda en el catálogo **apagada**, con su precio sugerido de 300 en
Coin: no se puede encender mientras Coin no se venda. La imagen de grupo no existe y queda fuera.

Construido: la migración 027 y cuatro secciones nuevas del panel.
- **Chispas**: la señal de abuso arriba, cuatro cifras, la gráfica de emitido contra gastado en 14
  días, el reparto por motivo, los saldos más altos, los movimientos recientes y el libro de una
  cuenta (por usuario), con el porqué de cada asiento y «Ajustar el saldo».
- **Tienda**: las 42 piezas y la vida extra, por ranura, con cuántos la tienen, la llevan puesta y
  la compraron en 30 días. Precio, apagar o encender, regalar y quitar (lo comprado no se quita, y
  una pieza puesta sale también de lo puesto).
- **Retos**: monto, cobrados y pagado; cuántos retos abiertos conservan un monto anterior.
- **Noticias**: por liga, las que se ven y las ocultas o bloqueadas, con la imagen de la fuente;
  ocultar, las palabras bloqueadas y las fuentes.
- **Grupos** gana el filtro «Públicos nuevos · 7 días», y **Salud** lleva la señal de abuso a su
  franja con el enlace al libro de esa cuenta.
- La ingesta lee las fuentes de `noticias_fuentes`; si la tabla no contesta, usa las de `FEEDS`.

Probado: las reglas en la base dentro de bloques que se deshicieron (segundo factor, tope de 1,000,
motivo corto, Pronos, piso en cero, precio de un logro, vida extra, regalar dos veces, quitar lo
comprado, palabra corta, fuente repetida, la nota bloqueada que no entra, la señal con 400 contra
una mediana de 55 sin contar un ajuste de 900) y el panel en el navegador con cuatro cuentas de
prueba: cada sección y cada acción, a 1280 y 390 px, sin desborde ni errores. «Cambiar la
dirección» leyó 53 notas reales del feed de Marca. Todo lo de la prueba se borró y lo cambiado
volvió a su valor.

## Reportar y bloquear desde la app (validado e implementado el 1 de diciembre de 2026)

Propuesta en `docs/etapa-4/27-reportar.html`. Decidido por Braulio:

1. **Variante A · la ficha de la persona.** Tocar a alguien (su Blobatar en un grupo, una tabla o En
   vivo) abre una ficha chica con su Blobatar vestido, su puesto, sus puntos y sus exactos; abajo,
   Reportar y Bloquear. El grupo se reporta desde el «⋯» de su encabezado.
2. **Motivos.** Persona: nombre ofensivo, conducta ofensiva, cuenta falsa o duplicada, trampa y
   otro. Grupo: nombre ofensivo y otro. «Otro» exige escribir el detalle.
3. **Límite: un reporte abierto por persona o grupo, y dos reportes al día por cuenta** (día de
   México). Pronos y uno mismo no se reportan ni se bloquean.
4. **Alguien bloqueado en un grupo compartido** se ve como «Bloqueado» (la palabra sola: «Usuario
   bloqueado» se cortaba en la tabla angosta del grupo), sin Blobatar y con
   sus puntos: ocultarlo descuadraría los puestos.
5. **Quien bloqueas no entra a un grupo que administras**, ni con el código ni desde el catálogo. Ve
   «No puedes entrar a este grupo», el mismo aviso que un vetado: no delata el bloqueo. Si ya estaba
   dentro, se queda.
6. **Quien reportó ve «En revisión» y luego «Atendido»** en Yo › Cuenta › Mis reportes, sin saber
   qué se hizo.
7. **Tres personas distintas contra el mismo objetivo en 7 días suben el caso al principio de la
   bandeja** del panel. No suspende nada por sí sola.

El bloqueo es por eso que pide Apple (App Review 1.2): quien usa la app puede reportar y bloquear a
quien abuse. Tapar al bloqueado es cosa de la pantalla (la app conoce tu lista); lo que de verdad
impide algo —entrar a tus grupos— lo decide Postgres.

Construido: la migración 028 y `apps/movil/src/persona/`.
- **La ficha** (`PersonaProvider`, una sola hoja para toda la app): tocar el Blobatar de alguien en la
  tabla de una liga, en un grupo (tabla, jornada, miembros), en Último en pie o en los pronósticos de
  un partido. Dice su puesto en su país, puntos y exactos de la liga que se está mirando. Pronos no
  abre ficha; la tuya no tiene acciones. En la tarjeta de En vivo se ve pero no se toca (ya es un botón).
- **Reportar**: motivo, detalle (obligatorio con «Otro») y la confirmación, que ofrece bloquear.
- **Bloquear**: con su explicación antes. `Cara` y `useNombre` tapan al bloqueado en todas las listas.
- **El grupo** se reporta desde el «⋯» de su encabezado, también sin ser miembro.
- **Yo › Ajustes › Cuenta**: «Bloqueados», con «Desbloquear», y «Mis reportes», con su estado.
- **Panel**: la bandeja pone primero lo prioritario y lo marca; la ficha de una cuenta dice sus bloqueos.

Probado: las reglas en la base dentro de un bloque que se deshizo, y la app en el navegador a 390 px
con cuatro cuentas de prueba: la ficha, reportar, «Otro» sin detalle, el tercer reporte del día, el
segundo al mismo objetivo, bloquear y verlo tapado en el grupo y en la tabla de la liga, reportar un
grupo, Yo y desbloquear, y el bloqueado que prueba el código de un grupo de quien lo bloqueó. Sin
errores ni desborde. Todo lo de la prueba se borró.

Pendiente: probarlo en un iPhone, y las notas de App Review (dónde está el reporte y el bloqueo).

## Amigos (validado e implementado el 1 de diciembre de 2026)

Propuesta en `docs/etapa-4/28-amigos.html`. Decidido por Braulio:

1. **Variante B · dentro de Yo.** Yo gana la pestaña «Amigos» (Resumen · Amigos · Tienda · Ajustes):
   las solicitudes arriba y cada amigo en una tarjeta con el cara a cara de la temporada.
2. **Se agrega por usuario exacto y desde la ficha de la persona.** El enlace de invitación, después;
   mientras, «Compartir mi usuario».
3. **La amistad es mutua**: una solicitud que el otro acepta. Si los dos se la piden, queda aceptada.
4. **La lista enseña las dos cosas**: los puntos de la liga elegida y el cara a cara (jornadas ganadas,
   empatadas y perdidas contra esa persona, contando solo las que jugaron los dos).
5. **Topes: 200 amigos, 20 solicitudes enviadas sin contestar y 10 solicitudes al día** (día de México).
6. **Un amigo ve tus marcadores desde el cierre** (ya era así) **y tu equipo de Último en pie**, también
   desde que empieza su partido. Nada antes.
7. **Invitar a un amigo a un grupo con un toque**: él acepta o rechaza desde un aviso en Grupos, con las
   reglas del código (veto, cupo de 100).
8. **Sugerencias: sí**, hasta cinco, solo gente de grupos privados que comparten.

Sin pregunta propia y construido así: una solicitud sin contestar caduca a los 30 días, y rechazar no
avisa a quien la mandó. Bloquear rompe la amistad y cancela las solicitudes; a quien te bloqueó lo
buscas y la app contesta lo mismo que si no existiera.

Construido: la migración 029, `apps/movil/src/amigos/` y la tecla de amistad en la ficha de la persona.
- **Yo › Amigos**: las solicitudes recibidas arriba (Aceptar, Rechazar); agregar por usuario exacto, que
  abre la ficha de quien se encontró, y «Compartir mi usuario»; el selector de liga; cada amigo en su
  tarjeta, con sus puntos, la diferencia contigo y la barra del cara a cara; «Quizá los conozcas» y las
  enviadas, con Cancelar. Tocar una tarjeta abre el cara a cara: la cuenta, las últimas ocho jornadas
  que jugaron los dos, su Último en pie, «Ver su ficha» y «Quitar de amigos».
- **La ficha** dice en qué va la amistad: Agregar, Solicitud enviada (cancelar), Aceptar o Rechazar, o
  «Son amigos».
- **Grupos**: la franja «te invitó a», con Entrar y Ahora no; en Miembros, «Invitar a un amigo».
- **La barra** lleva el número de solicitudes sobre Yo y el de invitaciones sobre Grupos.
- El cara a cara cuenta jornadas terminadas que cuentan para la tabla y en las que los dos tienen puntaje.

Probado: las reglas en la base en un bloque que se deshizo (tú mismo, Pronos, quien no existe, la doble
y la cruzada, invitar sin amistad, dos veces y a quien ya está, bloquear, quitar y la caducidad) y la
app en el navegador a 390 px con cuatro cuentas: aceptar, las tarjetas en dos ligas, el cara a cara,
buscar (nadie, tú, alguien), agregar desde la ficha, cancelar, quitar, la tabla de amigos de la liga,
invitar a un grupo y entrar desde el aviso. Sin errores ni desborde. Todo lo de la prueba se borró.

Pendiente: probarlo en un iPhone; el enlace de invitación; avisar por push cuando existan.

## Notificaciones (validado e implementado el 1 de diciembre de 2026)

Propuesta en `docs/etapa-4/29-notificaciones.html`. Decidido por Braulio:

1. **Variante B · notificación y bandeja.** Además de la notificación del sistema, una campana en Home
   con los avisos de 30 días, leídos y sin leer. Lo que no sonó por el tope o por un interruptor apagado
   queda en la bandeja.
2. **El permiso se pide al guardar la primera quiniela**, con una hoja propia antes del diálogo del
   sistema. «Ahora no» se vuelve a ofrecer tras dos jornadas más con marcadores; si el sistema lo negó,
   Yo explica cómo activarlo.
3. **Cierre: 24 h y 1 h antes del primer partido del día con algo sin llenar**, uno solo aunque cierren
   dos ligas; el de 24 h no sale si ya está todo lleno.
4. **Tope de 3 al día.** La última llamada y elegir en Último en pie salen aunque ya se haya llegado;
   lo social de una misma hora cuenta como uno.
5. **Horario de 8:00 a 22:00 en la zona de cada quien** (la propuesta decía de 9 a 21). Fuera de él, el
   cierre y Último en pie se adelantan a las 21:55; tu jornada, retos, social y correcciones esperan a
   las 8:00; el exacto se calla (queda en la bandeja).
6. **Seis interruptores, todos encendidos**: antes del cierre, tu jornada, retos de Pronos, amigos y
   grupos, exacto en vivo y Último en pie.
7. **Solo cifras en la notificación**; la voz de Pronos se queda dentro de la app.
8. **El idioma del ajuste de Yo y los nombres en el texto.**

El envío va por el servicio de push de Expo. Para que llegue a un teléfono hacen falta el proyecto de
EAS y las llaves de Apple (APNs) y Google (FCM) subidas a EAS por Braulio; la llave nunca va en el chat
ni en el repositorio.

Construido: la migración 030, `packages/ingesta/src/avisos.ts` y `apps/movil/src/avisos/`.
- **La base decide todo.** `avisos_generar()` corre al final de cada pasada de la ingesta y escribe en la
  bandeja (la `avisos_log` de la 005, ampliada) siete familias: cierre a 24 h y 1 h, elegir en Último en
  pie (3 h antes del primer partido de la jornada) y cómo te fue, tu jornada, retos, amigos y grupos,
  exacto, y la corrección de un marcador (dos disparadores sobre `puntajes_partido`: se guarda lo de
  antes y se avisa solo si cambió). `avisos_por_enviar()` respeta interruptor, teléfono, tope y lo
  social por hora, y deja en la bandeja la razón de lo que no sonó.
- **El servidor** manda por Expo en tandas de 100 y le cuenta a la base qué contestó: un token con
  `DeviceNotRegistered` se borra, y uno con cinco fallas seguidas también. Si el proyecto activa la
  seguridad mejorada de Expo, el token va en `EXPO_ACCESS_TOKEN` de Vercel. Los recibos (a los 15 min)
  aún no se leen.
- **La app**: la hoja propia del permiso tras guardar un marcador (si la base dice que toca), el alta
  del teléfono al abrir la app si ya hay permiso, abrir la pantalla del aviso al tocarlo, la campana de
  Home con la bandeja y la razón de lo que no sonó, y en Yo › Ajustes los seis interruptores y el estado
  del permiso (con «Abrir ajustes del teléfono» si el sistema lo negó).

Probado: las reglas en la base en un bloque que se deshizo (horario, token inválido, tope, urgente,
social juntado y la espera de la hora, interruptor apagado, sin teléfono, leer, baja del token, la
corrección), las cuatro pruebas del servidor, y la app en el navegador a 390 px: la campana, la bandeja,
tocar un aviso y llegar a Amigos, leer uno y todos, y los seis interruptores. Sin errores. Todo lo de la
prueba se borró.

Falta para que suene en un teléfono: el Project ID de EAS en `app.json`, la llave de APNs y la credencial
FCM subidas a EAS, y una compilación propia instalada (en Android, Expo Go ya no recibe notificaciones
remotas). Después: leer los recibos de Expo.

**Probado en un iPhone real el 1 de diciembre de 2026**: la compilación `preview` de EAS (llave de APNs
UTL4N8PTXU, la misma de la v1, subida a la cuenta de Expo `jaffett23`), el permiso, el alta del teléfono,
un aviso de prueba que sonó y al tocarlo abrió Pronos, y el recordatorio de cierre real de la tarea
programada. Ojo: la v2 usa el mismo identificador que la v1 (`com.jaffett23.app`), así que instalarla
reemplaza a la v1 en ese teléfono; la v2 sale como actualización de la misma app de la App Store.
