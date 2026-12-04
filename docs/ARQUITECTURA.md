# Arquitectura

Cómo está armada la v2: las piezas, la base, la ingesta, el panel y los despliegues. El porqué
de cada decisión está en `docs/etapa-N/decisiones.md`; aquí va el mapa para moverse.

Escrito el 4 de diciembre de 2026 contra el código y las 42 migraciones.

## 1. Las piezas

```
                    ┌──────────────────────────── Supabase · jaffett23-v2 ───────────────────────────┐
  App de Expo ──────►  Auth · Postgres con RLS · Storage (grupos, grupos-revision) · Edge Function  │
  (iOS, Android,    │  Toda escritura pasa por funciones; las tablas no tienen políticas de         │
   web en /app)     │  escritura para los clientes.                                                 │
        ▲           └───────────────▲─────────────────────────────────────────────▲─────────────────┘
        │ push                      │ llave publicable + sesión                   │ llave secreta
        │                           │                                             │
  Servicio de Expo ◄──── Sitio de Next.js en Vercel ──────────────────────────────┘
  (APNs y FCM)           · portada, páginas por liga y legales (sin sesión)
                         · /panel (sesión de quien administra, con segundo factor)
                         · /api/cron/ingesta ──► API-Sports · ESPN (horas) · RSS · Claude · Resend
```

- **La app no habla con ningún proveedor.** Solo con Supabase.
- **El sitio es el único que tiene la llave secreta**, y solo en dos lugares: la tarea de la
  ingesta y «Correr ahora» del panel. El panel en sí usa la sesión de quien mira.
- **La app web es la misma app**, exportada por `apps/sitio/scripts/app-web.mjs` a
  `apps/sitio/public/app` en cada `next build`. No es una segunda app.

## 2. El repositorio

Workspaces de npm. Los paquetes se importan por nombre (`@jaffett23/reglas`) y se consumen
como TypeScript, sin paso de compilación.

| Paquete | Qué es | Depende de |
|---|---|---|
| `apps/movil` (`@jaffett23/movil`) | La app | `reglas`, `datos`, `legal` |
| `apps/sitio` (`@jaffett23/sitio`) | Sitio, panel y la tarea | `reglas`, `datos`, `legal`, `ingesta` |
| `packages/reglas` | Reglas puras con pruebas | nada |
| `packages/ingesta` | Proveedores → base | `reglas`, `zod`, `@anthropic-ai/sdk` |
| `packages/datos` | Cliente de Supabase y tipos | `@supabase/supabase-js` |
| `packages/legal` | Los tres textos legales, es y en | nada |

## 3. La base

Proyecto `jaffett23-v2` (`wsqazxvtfuopzsoalkyt`, `us-east-1`). Cinco principios, de la etapa 2:

1. **Postgres decide, la app pregunta.** Cierres, puntos, saldos y vidas se validan en la
   base, con su propio reloj.
2. **Una predicción, muchos rankings.**
3. **Catálogo por datos.** Activar una liga o una mecánica es cambiar filas.
4. **Lo que mueve valor es un libro contable.**
5. **Todo en UTC.**

### Tablas por dominio

| Dominio | Tablas |
|---|---|
| Catálogo deportivo | `deportes`, `ligas`, `temporadas`, `jornadas`, `equipos`, `partidos`, `partido_eventos`, `partido_contexto` (cerrada a clientes: la línea del mercado), `partido_detalle` (un JSON por partido), `liga_datos` (posiciones y líderes oficiales), `paises`, `ids_proveedor` |
| Personas | `perfiles`, `perfiles_privado` (rol, suspensión, lo que nadie más lee), `ligas_usuario`, `equipos_favoritos`, `amistades`, `bloqueos`, `reportes`, `aparatos`, `preferencias_avisos` |
| Quiniela | `predicciones`, `puntajes_partido`, `puntajes_jornada`, `puntajes_temporada`, `puntos_previos` (para avisar de una corrección) |
| Último en pie | `uep_elecciones`, `uep_estado`, `uep_ediciones` |
| Grupos | `grupos`, `grupo_miembros`, `grupo_invitaciones`, `grupo_expulsiones`, `grupo_imagenes`, `pozos`, `pozo_aportes` |
| Moneda y tienda | `monedas_libro` (inmutable), `monedas_saldo` (derivada), `articulos`, `inventario`, `blobatares` |
| Gamificación | `reconocimientos`, `rachas`, `insignias`, `insignias_usuario`, `referidos` |
| Pronos | `ia_pronosticos` (bitácora), `ia_resumenes`, `retos`, `retos_usuario`, `retos_tipos` |
| Contenido | `noticias`, `noticias_fuentes`, `noticias_bloqueos` |
| Avisos | `avisos_log` (la bandeja), `avisos_recibos`, `incidencias_avisadas` |
| Operación | `config`, `funciones_activas`, `terminos_versiones`, `auditoria`, `usos`, `ingesta_corridas`, `consumo_api`, `horas_corregidas`, `diagnosticos_app` |

Además, dos esquemas que no son de la app: `migracion_v1` (el relevo) y `archivo_v1` (lo que
se archivó de la v1: Ligue 1, la Último en pie de la Liguilla).

### Seguridad

| Regla | Cómo se cumple |
|---|---|
| Nadie ve predicciones ajenas antes del inicio | Las funciones de lectura comparan contra `now()` de la base |
| Nadie predice tras el cierre | Solo `guardar_prediccion` escribe, y valida el cierre |
| Puntos, vidas y monedas no se escriben desde la app | Sin políticas de escritura; solo funciones y la tarea |
| Nada se paga dos veces | Llave única por motivo y referencia en `monedas_libro` |
| Administración | `admin_ok()`: rol en `perfiles_privado.es_admin` **y** sesión con segundo factor (`aal2`). Cada acción pide motivo de 10 caracteres o más y escribe en `auditoria` |
| Suspensión | Cuatro disparadores (marcadores, Último en pie, crear grupo, entrar a un grupo), no las pantallas |
| Imágenes | Suben a un almacén privado por la ruta exacta que dio `imagen_grupo_preparar`; solo la llave secreta las publica |

El informe de seguridad de Supabase marca tablas con RLS y sin políticas (`config`,
`ids_proveedor`, `avisos_log`, `usos`…) y funciones con privilegios ejecutables con sesión.
**Es intencional**: son el único camino de escritura y cada una valida a quien llama.

### Las funciones que hay que conocer

Los nombres son la interfaz entre la app y la base. Cada pantalla se pinta con una o dos
lecturas grandes; no arma su estado con muchas consultas chicas.

| Sección | Lecturas | Escrituras |
|---|---|---|
| Acceso | `terminos_pendientes` | `crear_perfil`, `aceptar_terminos` |
| Inicio | `resumen_home`, `cierran_pronto` | `poner_liga` |
| Liga | `liga_abierta`, `jornada_partidos`, `ficha_partido`, `detalle_partido`, `tabla_liga`, `liga_equipos` | `guardar_prediccion` |
| Último en pie | `uep_liga`, `uep_tabla`, `grupo_uep` | `elegir_ultimo_en_pie` |
| Grupos | `mis_grupos`, `grupos_publicos`, `grupo_por_codigo`, `grupo_abierto`, `grupo_tabla`, `grupo_jornada`, `grupo_gente`, `grupo_pozo` | `crear_grupo`, `unirse_a_grupo`, `salir_de_grupo`, `editar_grupo`, `marcar_favorito`, `sacar_de_grupo`, `reclamar_expulsion`, `readmitir_en_grupo`, `invitar_a_grupo`, `responder_invitacion`, `crear_pozo`, `entrar_al_pozo`, `salir_del_pozo`, `cancelar_pozo`, `imagen_grupo_preparar`, `portada_grupo` |
| En vivo | `en_vivo`, `noticias_mias` | |
| Pronos | `pronos_abierto` | |
| Yo | `yo_abierto`, `tienda_abierta`, `mis_datos`, `mis_bloqueados`, `mis_reportes`, `accesorios_de` | `cambiar_ajustes`, `cambiar_usuario`, `comprar_articulo`, `equipar`, `solicitar_borrado`, `cancelar_borrado`, `enviar_diagnostico` |
| Amigos y personas | `mis_amigos`, `buscar_persona`, `cara_a_cara`, `ficha_persona`, `pendientes_sociales` | `pedir_amistad`, `responder_amistad`, `quitar_amistad`, `bloquear`, `desbloquear`, `reportar_persona`, `reportar_grupo` |
| Avisos | `mis_avisos`, `push_ofrecer` | `leer_avisos`, `registrar_aparato`, `quitar_aparato`, `push_posponer` |
| Sitio público | `liga_publica` (la única que `anon` llama para jugar de práctica) | `solicitar_borrado` desde `/borrar-cuenta` |
| Panel | todo lo que empieza por `admin_` | ídem |
| Solo la tarea (llave secreta) | `ligas_por_ingerir`, `detalle_pendiente`, `pronos_pendientes`, `partidos_para_cotejar`, `incidencias`, `avisos_por_enviar`, `avisos_recibos_pendientes`, `cuentas_por_borrar` | `ingesta_liga`, `calificar`, `guardar_detalle`, `guardar_liga_datos`, `guardar_noticias`, `guardar_mercado`, `guardar_pronosticos`, `guardar_resumenes`, `resolver_retos`, `otorgar_logros`, `pozos_resolver`, `avisos_generar`, `avisos_resultado`, `imagen_grupo_resultado` |

### Interruptores

| Dónde | Qué decide |
|---|---|
| `funciones_activas` (`funcion_activa(clave)`) | `ultimo_en_pie` (hoy en false), `pozo` |
| `config` | `terminos_material_desde`, `uep_vidas_iniciales`, `grupo_tope_miembros`, `favoritos_por_liga`, `podio` |
| `ligas` | activa, por defecto, `uep_ediciones` |
| `retos_tipos` | qué retos existen y cuánto pagan |
| `articulos` | precio y si está a la venta |
| `noticias_fuentes` · `noticias_bloqueos` | de dónde llegan las noticias y qué palabras las ocultan |
| `partidos.marcador_fijado` · hora fijada · jornada fijada | la ingesta no pisa lo corregido a mano hasta que se suelte |

### Migraciones

`supabase/migrations/`, 001 a 042, en orden. Qué trajo cada tramo:

| | |
|---|---|
| 001–006 | El esquema entero: catálogo, personas, juego, grupos y moneda, gamificación y operación, permisos de disparadores |
| 007–008 | Inicio |
| 009–010, 013 | La ingesta, su bitácora y el medidor del cupo |
| 011–012, 016 | Dentro de una liga, el detalle del partido y los datos oficiales de la liga |
| 014–015 | Último en pie y sus ediciones |
| 017–018 | Grupos y sacar a un miembro |
| 019–020 | En vivo, noticias y Pronos |
| 021–023, 025 | Yo, la tienda, la cuenta y los 42 accesorios |
| 024, 026, 027 | El panel: moderación, operación, contenido y moneda |
| 028–030 | Reportar y bloquear, amigos, avisos |
| 031 | La imagen de grupo |
| 032–033 | La ingesta atorada, la segunda fuente de horas, adelantados y aplazados |
| 034–039 | Diagnósticos, términos v2, Último en pie cerrado, la cuenta de revisión, recibos e incidencias por push |
| 040–042 | El Pozo Social, la liga pública y las noticias de la Serie A |

## 4. La ingesta

Una sola ruta, `apps/sitio/app/api/cron/ingesta/route.ts`, protegida con
`Authorization: Bearer $CRON_SECRET`. Vercel la llama dos veces:

| Cuándo | Modo | Qué pide |
|---|---|---|
| Cada 5 minutos | `vivo` | Solo las ligas que Postgres da por vivas (`ligas_por_ingerir`). Sin nada vivo no gasta peticiones |
| Cada 6 horas, minuto 17 | `completo` | Las seis ligas enteras |

Una pasada (`packages/ingesta/src/corrida.ts`) hace, en este orden, y **ningún paso detiene a
los siguientes**:

1. Por cada liga: calendario y equipos de API-Sports → `ingesta_liga` → `registrar_ingesta`.
2. Solo en completo: el cotejo de horas con ESPN (`cotejo.ts`).
3. `calificar()`, solo si algo cambió.
4. El detalle de los partidos (`detalles.ts`): lo que está en juego, lo que empieza en menos
   de una hora y lo recién terminado.
5. Posiciones y líderes de las ligas con movimiento (`ligas-datos.ts`).
6. Solo en completo: asegurar las ediciones de Último en pie.
7. Noticias por RSS, como mucho cada media hora.
8. Pronos (`pronos-corrida.ts`): la línea, el marcador, los retos, los logros y los resúmenes.
9. `pozos_resolver()`.
10. Solo en completo: borrar las cuentas con el plazo de 14 días vencido.
11. Anotar el cupo que el proveedor dice que llevamos.
12. El correo y el push de incidencias a quien administra.
13. Los avisos: generar, mandar por Expo y leer los recibos de hace 15 minutos.

Si una liga falla o falta algún detalle, la ruta contesta 500 para que la corrida salga
marcada en Vercel; el error queda en `ingesta_corridas`.

**Costo en API-Sports:** 2 peticiones por liga y pasada; el detalle de futbol, una por cada
20 partidos; el de la NFL, dos por partido; la línea de Pronos, una por partido a 48 horas.

## 5. El sitio

| Ruta | Qué es |
|---|---|
| `/` | La portada (variante B, «La app») |
| `/quiniela-nfl`, `-liga-mx`, `-laliga`, `-premier-league`, `-serie-a`, `-champions-league` | Páginas por liga: se juega de práctica, en el navegador, sin guardar. Estáticas, se refrescan cada dos minutos. Leen `liga_publica` |
| `/champions` → la suya · `/quiniela-ligue-1` → la portada | Direcciones heredadas de la v1 |
| `/terminos`, `/privacidad`, `/reglas` (`?lang=en`) | Los textos de `packages/legal` |
| `/borrar-cuenta` | Correo, código y confirmación. Lo exige Google |
| `/app` y todo lo que cuelga | La app web. `/app` exacto en un teléfono redirige (307) a su tienda; cualquier ruta interior es `index.html` |
| `/panel` | El panel de administración |
| `/api/cron/ingesta` | La tarea |

El sitio entero lleva `robots: noindex` (`app/layout.tsx`) hasta el día del cambio de dominio.

### El panel

Entrada con la cuenta de la app más el código de una app de autenticación. Secciones:
Bandeja, Grupos, Cuentas, Imágenes, Salud, Partidos, Chispas, Tienda, Retos, Noticias y
Auditoría. Los formularios son de servidor (`app/panel/acciones.ts`, componente `Accion`):
funcionan sin JavaScript. **El layout redirige, pero la puerta de verdad es `admin_ok()` en
la base.**

## 6. La app

- **Rutas:** `acceso` y `completar` sin sesión; `(app)` con las cinco pestañas (Inicio, En
  vivo, Grupos, Pronos, Yo) y los interiores `liga/[clave]`, `uep/[clave]` y `grupo/[id]`.
- **Datos:** cada sección tiene su `datos.ts` con las llamadas a la base envueltas en
  TanStack Query. En vivo pregunta cada 30 segundos con algo en juego y cada 2 minutos sin nada.
- **Los accesorios de los demás** se piden en una sola llamada por pantalla (`accesorios_de`)
  y se guardan cinco minutos (`ui/puestos.ts`).
- **Arranque:** `marca/Arranque.tsx` sustituye a la imagen del sistema en el mismo lugar y
  al mismo tamaño; espera fuentes y sesión, con techo de 8 segundos.
- **Actualizaciones:** se bajan calladas y se aplican en la siguiente apertura
  (`ui/actualizaciones.ts`). Yo › Ajustes enseña el canal, la actualización que corre y
  «Enviar diagnóstico».
- **Pantalla grande:** solo en la web y desde 900 px, la barra de abajo es un riel a la
  izquierda (`ui/BarraLateral.tsx`); las pantallas siguen en su columna de 520.
- **Idiomas:** la app sigue el del teléfono; el ajuste de Yo cambia el de los avisos y el del
  resumen de Pronos.

## 7. Notificaciones

La base decide todo: `avisos_generar()` escribe la bandeja y `avisos_por_enviar()` respeta
interruptor, teléfono, horario, tope y lo social por hora, dejando en la bandeja la razón de
lo que no sonó. El servidor manda por Expo en tandas de 100, guarda cada ticket con su
teléfono (`avisos_recibos`) y a los 15 minutos pide el recibo: `DeviceNotRegistered` da de
baja el teléfono; cualquier otra falla no lo castiga. Una incidencia de operación suena
también en el teléfono de quien administra, fuera del tope.

## 8. Despliegues y entornos

| Qué | Dónde | Cómo sale |
|---|---|---|
| Sitio, panel, tarea y app web | Vercel, `jaffett23-v2`, raíz `apps/sitio` | Solo, con cada `push` a la rama de producción del proyecto |
| App de iOS y Android | EAS Build, cuenta de Expo `jaffett23` | A mano y contadas. Perfil `preview` (interna, APK en Android) y `production` (`autoIncrement`, versión remota) |
| Cambios de la app sin código nativo | EAS Update | A mano, con `eas-cli@28`, a `preview` o `production` |
| Base | Supabase | Migraciones aplicadas en orden |
| Edge Function | Supabase | `revisar-imagen` |

### Variables

| Dónde | Variables |
|---|---|
| Vercel | `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_LLAVE`, `APISPORTS_KEY`, `CRON_SECRET`, `SITIO_URL`; opcionales `ANTHROPIC_API_KEY` (la voz de Pronos), `RESEND_API_KEY` y `CORREO_REMITENTE` (correo de incidencias), `EXPO_ACCESS_TOKEN` (si Expo activa la seguridad mejorada) |
| Expo, por entorno (`preview`, `production`, `development`) | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_LLAVE`. **Una actualización no lee `apps/movil/.env`** |
| Supabase › Edge Functions › Secrets | `OPENAI_API_KEY` |
| Supabase › Vault | `v1_conexion`, solo hasta el relevo |
| Solo en `next dev` | `PANEL_PRUEBA_UID`, `PANEL_PRUEBA_AAL`: el atajo de pruebas del panel. En producción no hace nada |

### Identidad en las tiendas

`com.jaffett23.app` en las dos, el mismo de la v1. Android firma con la **llave de subida de
la v1**, guardada en expo.dev. La llave de APNs es la de la v1. La cuenta de revisión de
Apple y Google se crea o se restaura con `crear_cuenta_revision(correo, contraseña)` en el
SQL Editor.

## 9. El relevo desde la v1

Seis pasos en `supabase/migracion-v1/`, que se corren en la v2 y leen la v1 por `dblink` en
solo lectura: copiar, mapear (ESPN ↔ API-Sports por votos), migrar, verificar, deshacer y
dejar a todos sin Chispas. El ensayo del 2 de diciembre de 2026 dio 2,757 predicciones y
2,578 puntos, iguales a la v1 partido por partido. El orden del día está en su `LEEME.md`.
