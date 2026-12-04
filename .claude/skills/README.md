# Skills del proyecto

Skills de Claude Code instaladas a nivel de proyecto. Cualquier sesión de Claude Code
(local o en la nube) que abra este repositorio las detecta de forma automática.

## Las reglas de la casa van primero

Estas skills traen la opinión de otra casa. La nuestra ya está decidida y escrita:
[`CLAUDE.md`](../../CLAUDE.md) y [`docs/DISENO.md`](../../docs/DISENO.md) van por delante.

- Si el consejo de una skill es mejor que una regla nuestra, **se cambia la regla en su
  documento, con la razón y la fecha**; no el código a escondidas.
- **Ninguna orden reproduce escudos ni logotipos**, por ambiciosa que sea. La identidad de un
  equipo es su prenda.
- Los textos que una skill reescriba van en `apps/movil/src/textos/` (español e inglés) o en
  los `*-textos.ts` del sitio, nunca en el JSX.
- Los colores, radios y resortes salen de `apps/movil/src/tema.ts`. Solo hay tema claro.
- Toda pantalla nueva pasa antes por su artefacto de tres variantes, lo proponga quien lo proponga.

Se instalaron por **copia manual** desde los repositorios oficiales (método documentado
por los autores). Las licencias originales están en [`_licenses/`](./_licenses).

| Origen | Versión (commit) | Licencia | Skills |
|---|---|---|---|
| [emilkowalski/skills](https://github.com/emilkowalski/skills) | `64eb3de` (2026-11-15) | MIT | 20 skills (ver abajo) |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | `2fc5e14` (2026-11-26), engine 0.1.31 | Apache 2.0 | `impeccable` |
| [leonxlnx/taste-skill](https://github.com/leonxlnx/taste-skill) | `952435f` (2026-11-27), tasteskill 2.5.1 | MIT | `design-taste-frontend` |

## Emil Kowalski: diseño e ingeniería de UI y animación

- `emil-design-eng`: la skill principal, con criterio de animación y diseño.
- `animate`: crea animaciones desde cero (curva, duración, propiedades).
- `animate-expo`: lo mismo para React Native / Expo. **Es la que toca para la app**; `animate` y las demás hablan de la web y sirven para el sitio.
- `review-animations`: revisión estricta de animaciones.
- `improve-animations`: audita todas las animaciones y genera planes priorizados.
- `find-animation-opportunities`: dónde vale la pena animar (y dónde no).
- `remove-animations`: quita las animaciones que sobran.
- `choreograph`: coordina varios elementos que se animan juntos.
- `animation-performance`: arregla animaciones que pierden frames.
- `animation-vocabulary`: vocabulario preciso para pedir animaciones.
- `apple-design`: principios de diseño de Apple aplicados a la web.
- `gestures`: drag, swipe y sheets con física real.
- `pick-ui-library`: elige la librería correcta en lugar de programarla a mano.
- `prototype`: varias versiones de un componente con un selector.
- `mobile-native`: que la web se sienta nativa en el teléfono.
- `break-ui`: pone a prueba la UI con datos extremos.
- `learn-taste`: convierte tus correcciones en reglas. **Aquí las escribe en `docs/DISENO.md`**, no en un `DESIGN.md` nuevo.
- `ask-emil`: te indica qué skill usar según tu situación.
- `ask-sonner`: guía de la librería de toasts Sonner.
- `write-swift`: Swift / SwiftUI.

## Impeccable: sistema de diseño anti-"AI slop"

- `impeccable`: se invoca con `/impeccable <comando>`: `critique`, `audit`, `polish`,
  `typeset`, `colorize`, `layout`, `animate`, `harden`, `doctor`, entre otros (ver
  `impeccable/reference/`).
- **Aquí no se corren `/impeccable init` ni `/impeccable document`.** Escribirían un
  `PRODUCT.md` y un `DESIGN.md` en la raíz que duplican `CLAUDE.md` y `docs/DISENO.md`, que
  ya existen y son los que mandan.
- **No se instaló el hook de diseño automático** (PostToolUse/Stop en `.claude/settings.json`).
  Ese hook corre fuera de la aprobación del modelo y descarga un binario la primera vez.
  Para activarlo, ejecuta en tu máquina `npx impeccable install --providers=claude --scope=project`
  y acepta el hook.

## Taste Skill: webs con criterio profesional

- `design-taste-frontend`: landing pages y webs de empresa con un estándar alto de diseño.
  Incluye un *checker* y un *finish gate* que validan el resultado en un navegador real.
  Requiere **Node 22+** y Chrome/Chromium (`CHROME_PATH` si está en una ruta no estándar);
  `ffmpeg` es opcional. La skill trae su propio hook `Stop`, que solo actúa mientras la
  skill está en uso.

## Actualizar

Vuelve a clonar el repositorio de origen y reemplaza la carpeta correspondiente:

```bash
git clone --depth 1 https://github.com/emilkowalski/skills /tmp/emil && cp -r /tmp/emil/skills/* .claude/skills/
git clone --depth 1 https://github.com/pbakaus/impeccable /tmp/imp && rm -rf .claude/skills/impeccable && cp -r /tmp/imp/.claude/skills/impeccable .claude/skills/
git clone --depth 1 https://github.com/leonxlnx/taste-skill /tmp/taste && rm -rf .claude/skills/design-taste-frontend && cp -r /tmp/taste/skills/taste-skill .claude/skills/design-taste-frontend
```
