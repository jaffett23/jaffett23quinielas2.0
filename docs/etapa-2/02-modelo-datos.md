# Etapa 2 · Paso 2 — Modelo de datos y plan de migración

Estado: **pendiente de validación**.

Este paso define tablas, relaciones y reglas de seguridad. El SQL se escribe cuando se
valide. Los nombres van en español, como en la v1.

## 1. Principios

1. **Postgres decide, la app pregunta.** Cierres, puntos, saldos y vidas se validan en
   la base con su propio reloj. La app nunca escribe un punto ni una moneda.
2. **Una predicción, muchos rankings.** La predicción se guarda una vez por usuario y
   partido. País, grupos y amigos son consultas sobre esa misma fila.
3. **Catálogo por datos.** Activar una liga, un país o una mecánica es cambiar filas,
   no publicar una versión.
4. **Lo que mueve valor es un libro contable.** La moneda no es un saldo editable: es
   la suma de asientos que nunca se modifican.
5. **Todo en UTC**; se muestra en la zona del usuario.

## 2. Dominios y tablas

### Catálogo deportivo

| Tabla | Qué guarda |
|---|---|
| `deportes` | Futbol, futbol americano. Rango de marcador, forma de identidad visual |
| `ligas` | Las 6 de Fase 1 y las futuras. Activa, por defecto, modalidades permitidas, regla de agrupación en jornadas, país |
| `temporadas` | Una por liga y ciclo |
| `jornadas` | Periodos de una temporada: tipo (regular, eliminatoria), ventana, si cuenta para la tabla |
| `equipos` | Nombre, abreviatura, colores, división. Nunca se borran |
| `partidos` | Local, visitante, inicio, estatus, marcador, marcador a 90 min y tras prórroga, ganador por penales, estadio |
| `partido_eventos` | Goles, tarjetas y cambios para En Vivo |
| `partido_contexto` | Clima, probabilidad de victoria, forma reciente |
| `ids_proveedor` | Equivalencia entre nuestros identificadores y los de API-Sports y ESPN |

### Personas

| Tabla | Qué guarda |
|---|---|
| `perfiles` | Usuario, país, fecha de nacimiento, zona horaria, idioma, foto, consentimientos con fecha, aceptación de términos |
| `ligas_usuario` | Qué ligas juega cada quien |
| `equipos_favoritos` | Favoritos por liga |
| `amistades`, `bloqueos`, `reportes` | Igual que en la v1 |
| `aparatos` | Tokens de notificaciones por dispositivo |
| `preferencias_avisos` | Qué familias de avisos quiere cada quien |

### Quiniela

| Tabla | Qué guarda |
|---|---|
| `predicciones` | Usuario, partido, marcador. Única por usuario y partido |
| `puntajes_partido` | Puntos calificados por predicción: resultado, local, visitante, exacto |
| `puntajes_jornada`, `puntajes_temporada` | Acumulados por usuario, con exactos y aciertos para el desempate |

### Último en pie (Survivor)

| Tabla | Qué guarda |
|---|---|
| `uep_elecciones` | Usuario, jornada, equipo. Única por jornada; no se repite equipo salvo reinicio |
| `uep_estado` | Vidas, vidas compradas, ciclo de equipos, si sigue en pie |

### Grupos

| Tabla | Qué guarda |
|---|---|
| `grupos` | Nombre, imagen, liga, modalidad (quiniela, último en pie, fantasy), visibilidad, código, tope de 100, administrador |
| `grupo_miembros` | Miembro, rol, favorito, fecha de ingreso |
| `grupo_invitaciones` | Como en la v1 |
| `pozos` | Pozo en moneda virtual de un grupo y temporada o jornada: cuota y porcentajes de reparto |
| `pozo_aportes` | Quién aportó; enlazado a su asiento en el libro |

El ranking de país no es un grupo: es una consulta sobre los puntajes filtrada por país.

### Moneda, tienda y Blobatar

| Tabla | Qué guarda |
|---|---|
| `monedas_libro` | Asientos inmutables: usuario, monto con signo, motivo, origen (ganada o comprada), referencia. Una clave única impide pagar dos veces lo mismo |
| `monedas_saldo` | Saldo por usuario, derivado del libro y mantenido por la base |
| `articulos` | Catálogo de accesorios: tipo, rareza, precio, cómo se obtiene |
| `inventario` | Qué artículos tiene cada quien |
| `blobatares` | ADN fijo (semilla) y accesorios equipados |

### Gamificación

| Tabla | Qué guarda |
|---|---|
| `reconocimientos` | Top 3 de cada jornada por país y por grupo |
| `rachas` | Contador de temporada: corona para el primero, fuego para segundo y tercero |
| `insignias`, `insignias_usuario` | Catálogo y obtenidas (incluye el marcador exacto de NFL) |
| `referidos` | Quién invitó a quién y si ya se pagó la recompensa |

### Rival de IA

| Tabla | Qué guarda |
|---|---|
| `ia_pronosticos` | Bitácora de lo que predijo, con qué datos y cuándo. Sus predicciones viven en `predicciones` como las de cualquiera, con la cuenta marcada |
| `retos` | Retos semanales: condición y recompensa |
| `retos_usuario` | Progreso y cobro de cada reto |
| `ia_resumenes` | Resumen post-jornada por liga, en cada idioma |

### Contenido y operación

| Tabla | Qué guarda |
|---|---|
| `noticias` | Titular, fuente, enlace, liga, fecha |
| `avisos_log` | Qué se envió a quién; impide repetir |
| `config` | Parámetros: minutos de cierre, vidas, topes |
| `funciones_activas` | Mecánicas encendidas por país y edad |
| `terminos_versiones` | Textos legales y fecha de cambio material |
| `auditoria` | Acciones administrativas y correcciones de marcador |

### Preparado para Fase 2, sin construir

`fantasy_plantillas` (roster por grupo), `estadisticas_jugador`, `minijuegos_partidas`,
`retos_1v1`. Se reservan los nombres y la relación con `grupos` y `partidos`; no se
crean hasta que toque.

## 3. Seguridad

| Regla | Cómo se cumple |
|---|---|
| Nadie ve predicciones ajenas antes del cierre | Política de lectura que compara con el reloj de la base |
| Nadie predice tras el cierre | La predicción solo se guarda por una función que valida el cierre |
| Puntos, vidas y monedas no se escriben desde la app | Sin políticas de escritura; solo funciones del servidor y crons |
| Una recompensa no se paga dos veces | Clave única por motivo y referencia en el libro |
| Compras atómicas | Comprar un artículo descuenta y entrega en una sola transacción |
| Abuso | Límite de frecuencia por usuario y acción, como en la v1 |
| Imágenes | Suben a un almacén privado, pasan por filtro y luego se publican |
| Administración | Rol verificado en el servidor; cada acción queda en auditoría |

## 4. Reglas que tomo de la v1 y difieren de lo hablado

Al leer la v1 encontré reglas ya decididas por ti que no coinciden con mis supuestos
de la Etapa 1. Propongo adoptar las de la v1:

| Tema | Lo que dije | Lo que la v1 ya decidió | Propuesta |
|---|---|---|---|
| Cierre | Al inicio del partido | 5 minutos antes | 5 minutos antes |
| Aplazado en Último en pie | No lo tratamos | La elección se anula sin costo | Igual que la v1 |
| Alta tardía en Último en pie | Llega con su estado | Cada jornada sin elegir cuesta una vida | Igual que la v1 |
| Últimos en pie caen juntos | No pasa nada | Siguen todos esa jornada | Igual que la v1 |
| Desempate en Último en pie | No definido | Más vidas; luego diferencia de goles de los equipos elegidos | Igual que la v1 |
| Ranking por estado | Solo país | País y estado | Pendiente: decides tú |
| Cuenta del rival de IA | Marcada | Compite sin marca y gana coronas | Marcada: la v2 necesita "Tú vs. IA", y que la IA no ocupe podios ni cobre monedas |

## 5. Migración desde la v1

| Dato de la v1 | Destino | Nota |
|---|---|---|
| Cuentas y contraseñas | Auth de la base nueva | Mismo identificador de usuario; nadie se registra de nuevo |
| `perfiles` | `perfiles` | Estado se conserva si decides mantener ese ranking |
| `predicciones`, `puntajes_*` | Mismas tablas | Se recalifican con el motor nuevo y se compara contra la v1 |
| `grupos`, `grupo_miembros` | Mismas tablas | Modalidad: quiniela |
| `amistades`, `bloqueos`, `reportes` | Igual | |
| `reconocimientos`, coronas | `reconocimientos` y `rachas` | El historial alimenta las rachas iniciales |
| `uep_elecciones`, `uep_estado` | Igual | Solo 4 elecciones |
| `equipos_favoritos`, `ligas_usuario` | Igual | |
| `deportes`, `equipos`, `partidos`, `periodos` | Catálogo nuevo | Se recarga desde API-Sports y se enlaza por `ids_proveedor` |
| Tokens de push y Live Activities | No se migran | Se regeneran al abrir la app nueva |
| Bitácoras y contadores | No se migran | |

Orden del relevo:

1. Ensayo completo en la base nueva con una copia, semanas antes.
2. Verificación: mismos usuarios, mismas predicciones y mismos puntos por usuario.
3. Día del relevo: la v1 pasa a solo lectura, se migra, se apunta el dominio a la v2.
4. La base de la v1 se conserva un mes y luego se pausa.

Regalo de bienvenida propuesto: quienes vengan de la v1 reciben una insignia de
fundador y un saldo inicial de moneda según sus coronas.

## 6. Decisiones que se piden

1. ¿Adoptar las reglas de la v1 de la tabla de la sección 4?
2. ¿Se mantiene el ranking por estado además del de país?
3. ¿La cuenta del rival de IA va marcada y fuera de podios y recompensas?
4. ¿Insignia de fundador y saldo inicial para los usuarios de la v1?
