# Configurar el acceso en Supabase

Lo que falta para registrar usuarios reales. Todo se hace en el panel de Supabase, en el
proyecto **jaffett23-v2**, porque pide contraseñas y llaves que no deben pasar por el chat
ni por el repositorio.

Estado hoy (leído de la base el 28 de noviembre de 2026): solo está activo el acceso por
correo, y la confirmación de correo está encendida.

## 1. Correo: plantillas con código

La app espera un **código de 6 dígitos**, no un enlace. En
**Authentication → Emails → Templates**:

### Confirm signup

Asunto: `Tu código de Jaffett23: {{ .Token }}`

```html
<div style="font-family:Arial,Helvetica,sans-serif;max-width:420px;margin:0 auto;padding:32px 24px;color:#0C0B12">
  <p style="font-size:34px;font-weight:900;color:#EF3093;margin:0 0 24px">23</p>
  <p style="font-size:16px;margin:0 0 16px">Tu código para entrar a Jaffett23:</p>
  <p style="font-size:36px;font-weight:800;letter-spacing:8px;margin:0 0 24px">{{ .Token }}</p>
  <p style="font-size:13px;color:#5F5C6B;margin:0">Vence en una hora. Si no lo pediste, ignora este correo.</p>
  <hr style="border:0;border-top:1px solid #ECE8EE;margin:24px 0">
  <p style="font-size:13px;color:#5F5C6B;margin:0">Your Jaffett23 code. It expires in one hour. If you didn't request it, ignore this email.</p>
</div>
```

### Reset password

Asunto: `Cambia tu contraseña de Jaffett23: {{ .Token }}`

```html
<div style="font-family:Arial,Helvetica,sans-serif;max-width:420px;margin:0 auto;padding:32px 24px;color:#0C0B12">
  <p style="font-size:34px;font-weight:900;color:#EF3093;margin:0 0 24px">23</p>
  <p style="font-size:16px;margin:0 0 16px">Tu código para cambiar la contraseña:</p>
  <p style="font-size:36px;font-weight:800;letter-spacing:8px;margin:0 0 24px">{{ .Token }}</p>
  <p style="font-size:13px;color:#5F5C6B;margin:0">Vence en una hora. Si no lo pediste, tu contraseña sigue igual.</p>
  <hr style="border:0;border-top:1px solid #ECE8EE;margin:24px 0">
  <p style="font-size:13px;color:#5F5C6B;margin:0">Your code to change your Jaffett23 password. It expires in one hour.</p>
</div>
```

### Magic Link (para jaffett23.com/borrar-cuenta)

La página de borrar cuenta pide un código con `signInWithOtp`, que usa esta plantilla.

Asunto: `Tu código de Jaffett23: {{ .Token }}`

```html
<div style="font-family:Arial,Helvetica,sans-serif;max-width:420px;margin:0 auto;padding:32px 24px;color:#0C0B12">
  <p style="font-size:34px;font-weight:900;color:#EF3093;margin:0 0 24px">23</p>
  <p style="font-size:16px;margin:0 0 16px">Tu código de Jaffett23:</p>
  <p style="font-size:36px;font-weight:800;letter-spacing:8px;margin:0 0 24px">{{ .Token }}</p>
  <p style="font-size:13px;color:#5F5C6B;margin:0">Vence en una hora. Si no lo pediste, ignora este correo.</p>
  <hr style="border:0;border-top:1px solid #ECE8EE;margin:24px 0">
  <p style="font-size:13px;color:#5F5C6B;margin:0">Your Jaffett23 code. It expires in one hour. If you didn't request it, ignore this email.</p>
</div>
```

En **Authentication → Sign In / Providers → Email**, comprobar que **Email OTP Length**
sea **6**.

## 2. Correo: quién lo envía

Sin configurar nada, Supabase envía con su propio servidor, que solo escribe a las
direcciones de tu equipo y tiene un tope de unos pocos correos por hora. Alcanza para
que tú pruebes con tu correo, no para usuarios reales.

Para usuarios reales, en **Authentication → Emails → SMTP Settings**, con Resend (el que
ya usa la v1):

| Campo | Valor |
|---|---|
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | Una llave de API de Resend |
| Sender email | El mismo remitente de la v1, en `jaffett23.com` |
| Sender name | `Jaffett23` |

## 3. Direcciones permitidas

En **Authentication → URL Configuration**:

- **Site URL:** `https://jaffett23.com`
- **Redirect URLs:** agregar `jaffett23://**` (la app), `http://localhost:8081/**`
  (pruebas en el navegador) y `exp://**` (pruebas en el teléfono con Expo Go). Sin
  la última, Google y Apple devuelven a la Site URL, que hoy es la v1.
  `exp://**` se quita antes del lanzamiento.

## 4. Google

1. En **Google Auth Platform → Información de la marca**: página principal
   `https://jaffett23.com`, política de privacidad `https://jaffett23.com/privacidad`,
   condiciones `https://jaffett23.com/terminos` y dominio autorizado `jaffett23.com`. Sin
   logotipo: subir uno obliga a la verificación de marca de Google. Con eso se habilita
   **Público → Publicar app**.
2. En **Clientes → Crear cliente**, tipo **Aplicación web**.
3. En **URI de redireccionamiento autorizados** poner
   `https://wsqazxvtfuopzsoalkyt.supabase.co/auth/v1/callback`.
4. Copiar el **ID de cliente** y el **secreto**.
5. En Supabase → **Authentication → Sign In / Providers → Google**: activarlo y pegar
   los dos valores.

## 5. Apple

Requiere la cuenta de Apple Developer.

1. **Identifiers → App IDs:** en `com.jaffett23.app`, activar **Sign in with Apple**.
2. **Identifiers → Services IDs:** crear uno: `com.jaffett23.app.web`,
   activar Sign in with Apple y poner como dominio `wsqazxvtfuopzsoalkyt.supabase.co` y
   como URL de retorno `https://wsqazxvtfuopzsoalkyt.supabase.co/auth/v1/callback`.
3. **Keys:** crear una llave con Sign in with Apple y descargar el archivo `.p8`.
4. En Supabase → **Authentication → Sign In / Providers → Apple**: activarlo y poner el
   Services ID, el Team ID, el Key ID y el contenido del `.p8`.

Apple exige ofrecer su botón si la app ofrece el de Google; por eso van los dos.

## 6. Cómo comprobarlo

1. Registrarte en la app con tu correo: debe llegar el código y dejarte entrar.
2. Cerrar sesión y usar «Recuperar contraseña»: debe llegar otro código.
3. Entrar con Google y con Apple: la primera vez debe aparecer «Un dato más».

## Pendiente de mantenimiento

- La clave secreta de Apple en Supabase vence cada 6 meses y hay que generarla de nuevo
  a partir del `.p8`.
- Las páginas de privacidad y términos que ve Google son las de la v1. Se reemplazan con
  los textos de la v2 en la Etapa 5.
