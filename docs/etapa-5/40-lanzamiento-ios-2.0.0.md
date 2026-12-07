# La 2.0.0 de iOS en la App Store, el aviso y el correo del lanzamiento (5 de diciembre de 2026)

Sigue a `docs/etapa-5/39-relevo-4-dic-2026.md`. Lo marcado **(comprobado)** se midió contra la base
o la web en producción; lo marcado **(sin verificar)** no se pudo comprobar desde la sesión. Horas
en UTC; en la Ciudad de México son seis menos.

## 1. Apple aprobó y Braulio publicó

- Primer envío (madrugada del 5 de diciembre): **rechazado** por dos cosas de la ficha, no de la
  app: 2.3.3 (las capturas de 6.5" eran de la v1) y 1.5 (la URL de soporte era `/reglas`).
  Arreglo: capturas de la variante C en 6.5" (1284 × 2778) y 6.9" (1320 × 2868), y la página
  nueva `jaffett23.com/ayuda` (español e inglés). Detalle en `docs/etapa-5/decisiones.md`.
- Para reenviar: «Añadir a revisión» sale en gris mientras la versión sigue dentro del envío
  rechazado. Se reenvía **desde ese envío** (Revisión de apps › el envío › «Resubmit to App
  Review»), no desde la página de la versión.
- Segundo envío: **aprobado el mismo 5 de diciembre**. Historial de la versión (captura de
  Braulio): En revisión → Pendiente de publicación (Apple) → **Versión lista para la
  distribución** (publicada a mano por Braulio). Misma compilación 2.0.0 (3).

## 2. El aviso de Último en pie

Se metió a mano en la cola de siempre (`avisos_log`), así que lo manda la tarea de cada 5 minutos
con sus reglas: interruptor de la familia `uep`, tope de 3 al día y bandeja de 30 días.

| | |
|---|---|
| Clave | `novedad-2.0.0-uep` (única por persona: no se puede repetir) |
| Texto | «Último en pie ya abrió» · «5 vidas, una elección por jornada. Premier: elige a más tardar el domingo 6. NFL, LaLiga y Serie A arrancan el 10 y 11 de diciembre.» (y en inglés para quien tenga la app en inglés) |
| Destino | `/uep/premier` |
| A quién | 27 cuentas: todas menos Pronos y la cuenta de revisión |
| Resultado | **1 enviado** a las 17:35:57 (el único teléfono registrado en la v2) y **26 `sin_aparato`**: les aparece en la campana de Inicio cuando abran la v2, hasta el 4 de enero **(comprobado)** |

La hora local de las 27 estaba entre 9:33 y 14:33 al encolarlo, dentro del horario de 8 a 22.

**Por qué casi no sonó:** la v2 solo tiene un teléfono registrado. Los de la v1 no sirven: eran
4 tokens de APNs directos y 4 suscripciones web (`push_suscripciones` de la v1, leído por
`dblink` en solo lectura), no tokens de Expo, y para usarlos haría falta la `.p8` o las llaves
VAPID de la v1. Los teléfonos se irán registrando solos: el permiso se pide al guardar la primera
quiniela en la v2.

## 3. El correo

- Archivos: `marca/correos/correo-anuncio-2.0.0.html` y `.txt` (sin nombre, para mandar con
  CCO) y `marca/correos/anuncio.mjs` (uno por persona con su usuario, por el lote de Resend).
- Tres puntos: **la app nueva** (iPhone por la App Store; Android, por ahora, en el navegador),
  **Último en pie** con sus fechas de arranque, y **todo lo tuyo se vino contigo** (puntos
  revisados partido por partido; la Ligue 1 no se pasó; las Chispas empiezan de cero). Cierra
  con «gratis, sin apuestas y sin premios» y la baja por respuesta.
- **Solo a quien aceptó correos:** `perfiles_privado.acepta_email_en` no nulo (viene de la casilla
  del registro de la v2 y de `acepta_email` de la v1). Son **16 de 27**; las otras 11 no
  recibieron correo, solo el aviso en la app.
- **No se mandó desde la sesión:** Braulio rechazó el formulario de la llave de Resend. Lo manda
  él (CCO) o, si la llave se da de alta como secreto de red de `api.resend.com`, con
  `node marca/correos/anuncio.mjs enviar lista.json`.
- La lista se saca en el SQL Editor (no pasa por el chat):

```sql
select string_agg(u.email, ', ' order by u.email)
from auth.users u join public.perfiles p on p.id = u.id join public.perfiles_privado pp on pp.id = u.id
where pp.acepta_email_en is not null and not p.es_ia and not coalesce(pp.es_revision, false)
  and pp.borrado_solicitado_en is null and u.email_confirmed_at is not null;
```

## 4. Las fechas de arranque de Último en pie (las del correo)

Se es oficial si se elige en la jornada de arranque; cada elección cierra con **su** partido, no
con la jornada **(comprobado en `elegir_ultimo_en_pie`)**.

| Liga | Primer partido de la jornada de arranque | Último | Elecciones al escribir esto |
|---|---|---|---|
| Premier (14) | 5 dic 12:30 (ya empezó) | **6 dic 16:30** (10:30 en la CDMX) | 0 |
| NFL (18) | 11 dic 01:15 (jueves 10, 19:15 en la CDMX) | 15 dic 01:15 | 0 |
| Serie A (15) | 11 dic 19:45 (13:45) | 14 dic 19:45 | 0 |
| LaLiga (16) | 11 dic 20:00 (14:00) | 14 dic 20:00 | 0 |
| Liga MX | sin arranque: el próximo torneo | | |

**Ojo con la Premier:** quien no elija antes del último partido del domingo 6 queda de
espectador en toda la primera edición (jornadas 1–19). La segunda arranca el 5 de enero.

## 5. Encontrado: en Android, `/app` lleva a la v1

`proxy.ts` manda `/app` en un teléfono Android a Google Play **(comprobado con un agente de
Android: 307 a la ficha)**, y en Play sigue la 1.0.2, que es una TWA que carga
`jaffett23.com/bienvenida`, que hoy da 307 a la portada. Quien use Android puede terminar en un
círculo: portada → Play → la misma TWA → portada. `/app/acceso` sí abre la app web (200), y es
la dirección que lleva el correo. Se cierra del todo cuando la 2.0.0 de Android pase a
producción en Play. Mientras tanto, la otra salida es que `destinoDeApp` mande Android a la web
hasta ese día (un cambio de una línea, con su prueba). **Decidido por Braulio el 7 de diciembre
de 2026 y hecho:** `ANDROID_A_PLAY = false` en `apps/sitio/lib/app-destino.ts`; un teléfono
Android abre la app web hasta que Play publique la 2.0.0, y ese día se vuelve a poner en `true`.
El mismo interruptor esconde la insignia de Google Play en la portada y en las páginas por liga
(`app/_sitio/Piezas.tsx`): quien usa Android entra por «Jugar en la web».
