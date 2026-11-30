/**
 * SOLO PARA PROBAR EL PANEL EN DESARROLLO. El navegador de pruebas no puede
 * iniciar sesión de verdad, así que en `next dev`, y solo si existe la variable
 * PANEL_PRUEBA_UID, las lecturas pasan por una función temporal de la base
 * (`prueba_admin`) que se crea para la prueba y se borra al terminar.
 * En producción (`next build`) esto no hace nada: NODE_ENV no es «development»,
 * la variable no existe en Vercel y la función no existe en la base.
 */
export const modoPrueba = () => process.env.NODE_ENV === "development" && !!process.env.PANEL_PRUEBA_UID && !!process.env.SUPABASE_SECRET_KEY;

export async function llamarDePrueba<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/prueba_admin`, {
    method: "POST", cache: "no-store",
    headers: { apikey: process.env.SUPABASE_SECRET_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ p_uid: process.env.PANEL_PRUEBA_UID, p_aal: process.env.PANEL_PRUEBA_AAL ?? "aal2", p_fn: fn, p_args: args }),
  });
  const texto = await r.text();
  if (!r.ok) { const { ErrorPanel } = await import("./supabase-servidor"); throw new ErrorPanel((JSON.parse(texto) as { message?: string }).message ?? texto); }
  return (texto ? JSON.parse(texto) : null) as T;
}
