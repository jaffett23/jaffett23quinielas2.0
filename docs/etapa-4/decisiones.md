# Etapa 4 · Pantallas

Se actualiza conforme se valida cada pantalla.

## Pantalla 1 · Acceso (validada el 28 de noviembre de 2026)

Artefacto: `01-acceso.html`. Variante elegida: **B, Pasos**.

| Tema | Decisión |
|---|---|
| Estructura | El 23 en el tercio superior; una hoja de vidrio en los dos tercios de abajo |
| Entrar | Correo, contraseña con ojo, «Recuperar contraseña», botón y Google / Apple |
| Sesión | Siempre se guarda en el aparato. No hay interruptor de «mantener sesión» |
| Registro | Tres pasos: cuenta (correo, contraseña, usuario), datos (fecha, país, términos) y avisos (correos, notificaciones) |
| Mayoría de edad | Se calcula con la fecha de nacimiento. No hay casilla |
| Tras Google o Apple | Paso obligatorio con usuario, fecha de nacimiento, país y términos |

Implementado en `apps/movil/src/app/acceso.tsx` y `completar.tsx`, con la conexión real
a Supabase. Las validaciones viven en `packages/reglas/src/registro.ts`, con pruebas.

### Recuperar contraseña

Por código, sin enlaces: «Recuperar contraseña» envía un código de 6 dígitos; en la misma
hoja se escribe el código y la contraseña nueva, y la sesión queda abierta.

### Pendiente para que el acceso funcione de punta a punta

Los pasos están en `02-configurar-acceso.md`. Se hacen en el panel de Supabase:

- Plantillas de correo con el código, y el servidor de envío.
- Direcciones permitidas.
- Alta de Google y de Apple.

Además, los enlaces de términos y aviso de privacidad aún no abren nada; los textos se
redactan en la Etapa 5.
