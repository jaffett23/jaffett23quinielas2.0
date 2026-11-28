# Jaffett23 · v2

Quinielas deportivas contra tu país, tus grupos y una IA. App para iOS, Android y web.

## Estructura

```
apps/movil        la app de Expo: iOS, Android y la versión web de la app
apps/sitio        Next.js: landing, páginas por liga, legales, panel y crons
packages/reglas   puntuación, tablas y Último en pie · puro y con pruebas
packages/datos    cliente de Supabase y tipos de la base
supabase/         migraciones de la base de la v2
docs/             decisiones por etapa
```

## Comandos

```bash
npm install          # una vez, en la raíz
npm test             # las pruebas de las reglas
npm run web          # la app en el navegador
npm run movil        # la app para el teléfono (app de desarrollo)
npm run sitio        # el sitio
npm run tipos        # comprobar tipos en todo el repositorio
```

## Reglas del proyecto

- **Postgres decide, la app pregunta.** Cierres, puntos, vidas y monedas se validan en
  la base. La app no escribe ninguno directo.
- **La llave secreta de Supabase no sale del servidor.** La app solo lleva la publicable.
- **Una regla que se puede equivocar va en `packages/reglas`, con su prueba.**
- **Las decisiones viven en `docs/`**, con la fecha en que se validaron.
- Archivos, variables y comentarios en español.

## Base de datos

Proyecto de Supabase `jaffett23-v2`. Las migraciones de `supabase/migrations/` se aplican
en orden. La base de la v1 (`quinielas.jaffett23`) sigue en producción y no se toca
hasta el relevo.
