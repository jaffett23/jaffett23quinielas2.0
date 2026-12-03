# Migración de la v1 a la v2

Se corre en la **v2**, desde el SQL Editor, en este orden. La v1 nunca se escribe: la v2 la lee
por `dblink` con la conexión guardada en el Vault (`v1_conexion`), y cada sesión arranca en
solo lectura (comprobado: un `create table` en la v1 contesta «read-only transaction»).

| Archivo | Qué hace | Escribe en |
|---|---|---|
| `01_copiar.sql` | Foto de la v1, tabla por tabla, en `migracion_v1.copia` (jsonb) | `migracion_v1` |
| `02_mapear.sql` | Equipos por votos, partidos, jornadas y personas | `migracion_v1` |
| `03_migrar.sql` | Cuentas, perfiles, ligas, favoritos, amistades, grupos, predicciones, coronas, insignia de fundador y archivo; recalifica | v2 y `archivo_v1` |
| `04_verificar.sql` | Personas, predicciones y puntos partido por partido contra la v1 | — |
| `05_deshacer.sql` | Devuelve la v2 a como estaba (cuentas nuevas en cascada, fusiones por bitácora) y anota lo que se hizo con los grupos en el ensayo | v2 |
| `06_lanzamiento.sql` | Todos sin Chispas: libro, saldos, inventario y blobatares desvestidos | v2 |

Cada archivo define su función y termina con un `select` que la corre. Una vez definidas:

```sql
select migracion_v1.copiar();     -- la foto fresca de la v1
select migracion_v1.mapear();     -- se detiene si alguien con predicciones se quedaría fuera
select migracion_v1.migrar();     -- se niega si ya hay una migración aplicada
select migracion_v1.verificar();  -- puntos_v1 = puntos_v2 y diferencias = null
select migracion_v1.deshacer();   -- solo si hace falta
```

## El día del relevo

1. La v1 en solo lectura (o en mantenimiento) para que nadie prediga durante el traslado.
2. `deshacer()` del ensayo, `copiar()`, `mapear()`, `migrar()`, `verificar()`.
3. Revisar que `verificar()` diga lo mismo que en el ensayo.
4. `select migracion_v1.sin_chispas('todos sin chispas');` y apuntar el dominio a la v2.
5. Borrar el secreto `v1_conexion` del Vault. La v1 se conserva un mes y luego se pausa.
6. Con la 2.0.0 publicada en las dos tiendas: en Play Console → Contenido de la app → Acceso a la
   app, borrar «Demo account» (la de la v1) y dejar «Jaffett23 2.0 (cuenta de revisión)». En App
   Store Connect la cuenta ya va en la versión 2.0.0. La cuenta se restaura con
   `crear_cuenta_revision()` (037) si un revisor la borra.

Decisiones y resultado del ensayo: `docs/etapa-5/33-migracion-v1.md`.

## Lo que se decide en el ensayo y se respeta después

`migracion_v1.ajustes_grupo` guarda, por id de la v1, los grupos que se borraron y los que
cambiaron de nombre durante el ensayo. `deshacer()` los anota antes de borrar y `migrar()` los
aplica. Anotados el 3 de diciembre de 2026: se borran «Prueba» (v1 #6) y «La de la oficina»
(v1 #8); conservan su nombre nuevo «Liga Mx 🇲🇽» (#1), «La Liga EA 🇪🇸» (#5) y «La Champions 🇪🇺» (#7).
