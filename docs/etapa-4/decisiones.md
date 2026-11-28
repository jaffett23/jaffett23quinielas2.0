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

### Pendiente para que el acceso funcione de punta a punta

- **Correo de confirmación:** el registro espera un código de 6 dígitos. Hay que poner el
  código en la plantilla de correo de Supabase y conectar el envío (la v1 usa Resend).
- **Google y Apple:** los botones están; falta dar de alta los dos proveedores en
  Supabase con sus credenciales.
- **Términos y aviso de privacidad:** los enlaces aún no abren nada; los textos se
  redactan en la Etapa 5.
- **Recuperar contraseña:** envía el correo; falta la pantalla donde se escribe la nueva.
