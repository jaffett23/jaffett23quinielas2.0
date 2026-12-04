# Jaffett23 · v2

Quinielas deportivas contra tu país, tus amigos, tus grupos y Pronos. Una app para iOS,
Android y web, un sitio con el panel y las tareas programadas, y una base de Supabase.
Sin costo, sin apuestas y sin premios.

## Por dónde empezar

| Documento | Qué responde |
|---|---|
| [`CLAUDE.md`](./CLAUDE.md) | Qué es el proyecto, cómo se trabaja, el stack, los comandos, las reglas del negocio, las convenciones, el mapa y lo que nunca se hace |
| [`docs/ARQUITECTURA.md`](./docs/ARQUITECTURA.md) | Las piezas, la base y sus funciones, la ingesta, el sitio, el panel, las variables y los despliegues |
| [`docs/DISENO.md`](./docs/DISENO.md) | Los valores y las reglas visuales ya decididas |
| [`docs/ESTADO.md`](./docs/ESTADO.md) | Qué está hecho, qué falta, qué sigue abierto y lo que viene después del lanzamiento |
| [`docs/TRAMPAS.md`](./docs/TRAMPAS.md) | Errores ya cometidos aquí, para no repetirlos |
| `docs/etapa-1` a `etapa-5` | Los artefactos numerados y las decisiones de cada etapa, con su fecha |

Si algo de este archivo contradice a `CLAUDE.md`, manda `CLAUDE.md`.

## Estructura

```
apps/movil        la app de Expo: iOS, Android y la web que se sirve en /app
apps/sitio        Next.js: portada, páginas por liga, legales, panel y la tarea programada
packages/reglas   las reglas puras, con pruebas
packages/ingesta  de los proveedores a la base
packages/datos    el cliente de Supabase y los tipos
packages/legal    términos, privacidad y reglas, en español e inglés
supabase/         migraciones, la función del filtro de imágenes y el relevo de la v1
scripts/          utilidades · marca/ lo que se sube a las tiendas
```

## Para arrancar

Hace falta Node 22.18 o más.

```bash
npm install
```

```bash
npm test
```

```bash
npm run web
```

```bash
npm run sitio
```

El resto de los comandos, incluido cómo se publica una actualización, está en `CLAUDE.md`.

## Tres reglas que no se rompen

- **Postgres decide, la app pregunta.** Cierres, puntos, vidas y monedas se validan en la base.
- **La llave secreta de Supabase no sale del servidor.**
- **La base de la v1 no se escribe.** Sigue en producción hasta el relevo.
