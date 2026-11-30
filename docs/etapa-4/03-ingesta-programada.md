# La ingesta programada

Los marcadores llegan solos desde API-Sports a la base v2. La tarea vive en
`apps/sitio` y la llama Vercel.

## Qué corre y cuándo

| Cuándo | Ruta | Qué pide |
|---|---|---|
| Cada 5 minutos | `/api/cron/ingesta` | Solo las ligas que Postgres da por **vivas** (`ligas_por_ingerir()`): un partido en curso, uno que debió empezar hace menos de 4 h y no ha terminado, o uno que empieza en los próximos 15 min. Sin nada vivo, no gasta peticiones. |
| Cada 6 horas (minuto 17) | `/api/cron/ingesta?modo=completo` | Las seis ligas enteras: horarios movidos, aplazados, la siguiente fase de la Liguilla o de la Champions. |

Cada liga cuesta **2 peticiones** (calendario y equipos). El peor día real
(sábado con cinco ligas jugando ~12 h) son unas 1,500; el plan Pro da 7,500.

Después de aplicar, `calificar()` corre solo si algo cambió. Una liga que falla
no detiene a las demás: su error queda en `ingesta_corridas` y la ruta contesta
500 para que la corrida salga marcada en Vercel.

## Crear el proyecto v2 en Vercel (una vez)

> El proyecto `jaffett23` que ya existe es la **producción de v1**. No se toca:
> v2 va en un proyecto nuevo.

1. **vercel.com → Add New… → Project** e importa `jaffett23/jaffett23quinielas2.0`.
2. **Project Name:** `jaffett23-v2`.
3. **Root Directory → Edit → `apps/sitio`.** Vercel detecta Next.js y los
   workspaces de npm solo; no cambies los comandos de build.
4. **Environment Variables** (las cuatro en *Production*):

   | Nombre | Valor |
   |---|---|
   | `SUPABASE_URL` | `https://wsqazxvtfuopzsoalkyt.supabase.co` |
   | `SUPABASE_SECRET_KEY` | Supabase → proyecto *jaffett23-v2* → Project Settings → API Keys → **Secret keys** → copiar. Marca **Sensitive**. |
   | `APISPORTS_KEY` | dashboard.api-sports.io → Account → **My Access** → API Key. Marca **Sensitive**. |
   | `CRON_SECRET` | Una cadena larga al azar (por ejemplo, la que da `openssl rand -hex 32` en Git Bash). Marca **Sensitive**. |

5. **Deploy.** Los crons solo corren en el despliegue de **Production**: si el
   proyecto despliega otra rama, en *Settings → Environments → Production →
   Branch Tracking* elige la rama que vaya a producción.
6. Comprueba en **Settings → Cron Jobs** que aparecen las dos tareas.

## Comprobar que corre

- **Vercel → Logs**, filtro `/api/cron/ingesta`: una llamada cada 5 minutos con
  estatus 200.
- **En la base** (Supabase → SQL Editor):

  ```sql
  select l.clave, c.modo, c.empezo_en, c.duro_ms, c.cambios, c.error
  from public.ingesta_corridas c left join public.ligas l on l.id = c.liga_id
  order by c.id desc limit 30;
  ```

- **A mano** (desde la nube o con las variables puestas):
  `npm run ingesta -- --vivo` hace lo mismo que la tarea de 5 minutos;
  `npm run ingesta -- liga-mx --aplicar`, una liga.

## Si algo se rompe

- `401` en los logs: `CRON_SECRET` no está puesta o se cambió sin volver a desplegar.
- `ingesta_liga: 401/403`: la llave secreta de Supabase está mal o se rotó.
- `API-Sports …` en `error`: el plan venció o se acabó el cupo del día; el
  resto de las ligas sigue.
- La bitácora guarda 30 días y se limpia sola.

## Noticias (30 de noviembre de 2026)

La misma tarea trae las noticias por RSS, como mucho cada media hora (`noticias_edad()`),
aunque no haya partidos en juego. No usa la llave de API-Sports ni gasta su cupo. Una fuente
que falla no detiene a las demás; el resultado viene en `noticias` de la respuesta.

## Pronos (30 de noviembre de 2026)

En cada pasada, después de las noticias: pide la línea de los partidos que empiezan en 48 horas
y Pronos aún no llenó (una petición de API-Sports por partido, del cupo de su deporte), decide
el marcador, lo guarda, resuelve los retos y escribe los resúmenes pendientes. El resultado
viene en `pronos` de la respuesta. Variable nueva y opcional en Vercel: `ANTHROPIC_API_KEY`
(sin ella, las frases salen de plantilla).

## Coronas y cuentas vencidas (30 de noviembre de 2026)

Después de resolver los retos se entregan las coronas de racha (`otorgar_coronas`). En la pasada
completa, además, se borran las cuentas que pidieron borrarse hace más de 14 días
(`cuentas_por_borrar` y el borrado del usuario de Auth). Vienen en `pronos.coronas` y `cuentas`.

