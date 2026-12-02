# Migración de la v1 · plan y ensayo

Ensayo hecho el 2 de diciembre de 2026, en la v2 misma (todavía no es pública). Scripts y modo
de uso en `supabase/migracion-v1/LEEME.md`.

## Decisiones (Braulio, 2 de diciembre de 2026)

| Tema | Decisión |
|---|---|
| Tu cuenta | «braulio23» de la v1 tiene el mismo correo que «brauliorobles23» de la v2: se **fusiona en la v2**. Te quedas con «brauliorobles23» y con los tres accesos (Apple, Google y correo con la contraseña de la v1). La cuenta vacía «brauliorobles23» de la v1 (otro correo, 0 predicciones) no se migra. |
| La IA | El historial de Claudini23 pasa a **Pronos23**. El nombre Claudini23 desaparece. |
| Ligue 1 | 151 predicciones de 2 personas: **se archivan** en `archivo_v1.predicciones_ligue1`, recuperables si algún día se agrega la liga. |
| Dónde ensayar | En la v2 misma, con un `deshacer()` probado. |

Decisiones tomadas por el script, con su razón:

- **Gana la v1** cuando la misma persona predijo el mismo partido en las dos: la v1 era la competencia de verdad.
- **Grupos con código nuevo de 8 caracteres**: la app solo acepta 8 y los de la v1 tienen 6.
  Los enlaces de invitación de la v1 no sobrevivirían de todos modos (otro dominio de datos).
- Un grupo donde estaba Claudini23 queda **con la IA dentro** (`con_ia`), sin fila de miembro.
- **Términos**: cada cuenta conserva su `acepto_terminos_en` de la v1, anterior al corte de la 035,
  así que al entrar ve «Actualizamos los términos».
- **Insignia de fundador** para todas las personas de la v1 (la IA no). El saldo de bienvenida
  por coronas que proponía la Etapa 2 sigue sin decidir: no se migra ninguna moneda.
- **Se archivan** también la Último en pie de la Liguilla (6 elecciones de Braulio y Claudini23;
  la v2 no tiene edición de Liguilla) y los 2 reportes, que eran pruebas.
- **No se migran**: tokens de push y Live Activities, bitácoras, contadores, invitaciones
  pendientes, fotos de perfil (la v2 usa blobatares) e imágenes de grupo (pendiente de decidir).

## Cómo se empareja ESPN con API-Sports

- **Equipos por votos**: dos partidos de la misma liga a menos de 3 h se votan sus equipos; con
  el mismo marcador el voto vale 3. Gana el que tenga al menos el doble que el segundo. Resultado:
  146 equipos, ninguno repetido; el ganador sacó ~3 veces los votos del segundo en todas las ligas
  («Bayern Munich → Bayern München», «Sabah FK → Sabah FA»).
- **Partidos**: los mismos dos equipos, el más cercano en el tiempo. 2,757 de 2,757 predicciones
  (todas menos Ligue 1), ningún partido doble.
- **Jornadas**: cada periodo va a la jornada donde cayó la mayoría de sus partidos (166).

Un caso para vigilar: un partido de LaLiga que la v1 tiene el 9 de diciembre y la v2 «cancelado»
el 10 de octubre (aplazado que API-Sports no ha reprogramado). Sus 3 predicciones se migran a esa
fila; si la ingesta la reprograma, se califican solas.

## Resultado del ensayo

| | v1 | v2 |
|---|---|---|
| Cuentas | 29 | 24 nuevas + 2 fusiones; 3 fuera (2 registros sin terminar y la «brauliorobles23» vacía) |
| Predicciones | 2,757 (+151 de Ligue 1 archivadas) | 2,757, ninguna distinta |
| Puntos (motor de la v2) | 2,578 | **2,578**, ningún partido con diferencia |
| Grupos | 6 activos | 6, 19 miembros |
| Amistades | 28 | 25 (sin la IA y sin pares repetidos) |
| Coronas y podios | 91 | 91 |

Las 24 cuentas nuevas: contraseña bcrypt, confirmadas, sin tokens nulos. `deshacer()` dejó la v2
idéntica a la foto previa (conteos y huellas MD5 de 14 tablas, incluida la bitácora de avisos:
no salió ninguna notificación). Después se volvió a migrar para revisarlo en el iPhone.
