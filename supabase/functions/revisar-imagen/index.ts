/**
 * revisar-imagen · la foto de un grupo pasa por el filtro antes de que nadie la vea (031).
 *
 * La app ya subió el JPEG al almacén PRIVADO `grupos-revision`, a la ruta que le dio
 * `imagen_grupo_preparar`. Aquí:
 *   1. Se comprueba quién llama (su sesión) y que esa fila sea suya y siga 'subiendo'.
 *   2. Se manda la imagen al filtro de moderación de OpenAI (gratuito).
 *   3. Si pasa, se copia al almacén público `grupos` y `imagen_grupo_resultado` la
 *      apunta en el grupo; si no, se rechaza. Si el filtro no contesta, es un 'fallo',
 *      que no cuenta como rechazo. En los tres casos se borra la copia privada.
 *
 * Sin librería de Supabase, con `fetch` y la llave secreta en `apikey`, como la ingesta:
 * el proyecto usa las llaves nuevas (sb_secret_…) y los tokens de sesión ES256.
 *
 * Secretos: OPENAI_API_KEY, en Supabase › Edge Functions › Secrets. La URL y la llave
 * secreta las pone Supabase. Sin la llave del filtro nada se publica: contesta 'fallo'
 * con motivo 'sin_filtro'.
 */

const URL_BASE = Deno.env.get("SUPABASE_URL")!;

/** La llave secreta: la nueva si existe (SUPABASE_SECRET_KEYS), si no la de servicio. */
function llaveSecreta(): string {
  try {
    const todas = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
    const una = todas.default ?? Object.values(todas)[0];
    if (una) return una;
  } catch { /* sin la variable nueva */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}
const LLAVE = llaveSecreta();
const conLlave = (extra: Record<string, string> = {}) => ({ apikey: LLAVE, ...extra });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });

type Moderacion = { flagged: boolean; categories: Record<string, boolean>; category_scores: Record<string, number> };
type Fila = { id: string; ruta: string; subida_por: string; estado: string };
type Resultado = { grupo: string; anterior: string | null; vetada_hasta: string | null };

/** Lo que se guarda del veredicto: las categorías marcadas y las cifras que pasan de 0.1. */
function resumen(m: Moderacion) {
  const marcadas = Object.entries(m.categories).filter(([, v]) => v).map(([k]) => k);
  const cifras = Object.fromEntries(Object.entries(m.category_scores).filter(([, v]) => v >= 0.1).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
  return { marcadas, cifras };
}

function base64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Quién llama, preguntado a Auth con su propio token. */
async function usuarioDe(jwt: string): Promise<string | null> {
  if (!jwt) return null;
  const r = await fetch(`${URL_BASE}/auth/v1/user`, { headers: conLlave({ Authorization: `Bearer ${jwt}` }) });
  if (!r.ok) return null;
  return ((await r.json()) as { id?: string }).id ?? null;
}

async function filaDe(id: string): Promise<Fila | null> {
  const r = await fetch(`${URL_BASE}/rest/v1/grupo_imagenes?id=eq.${encodeURIComponent(id)}&select=id,ruta,subida_por,estado`, { headers: conLlave() });
  if (!r.ok) return null;
  return ((await r.json()) as Fila[])[0] ?? null;
}

async function veredicto(id: string, v: "aprobada" | "rechazada" | "fallo", url: string | null, categorias: unknown): Promise<Resultado> {
  const r = await fetch(`${URL_BASE}/rest/v1/rpc/imagen_grupo_resultado`, {
    method: "POST", headers: conLlave({ "Content-Type": "application/json" }),
    body: JSON.stringify({ p_id: id, p_veredicto: v, p_url: url, p_categorias: categorias }),
  });
  if (!r.ok) throw new Error(`imagen_grupo_resultado ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return (await r.json()) as Resultado;
}

const almacen = (cubo: string, ruta: string) => `${URL_BASE}/storage/v1/object/${cubo}/${ruta.split("/").map(encodeURIComponent).join("/")}`;
const borrar = (cubo: string, ruta: string) => fetch(`${URL_BASE}/storage/v1/object/${cubo}`, {
  method: "DELETE", headers: conLlave({ "Content-Type": "application/json" }), body: JSON.stringify({ prefixes: [ruta] }),
}).catch(() => null);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "metodo" }, 405);

  const yo = await usuarioDe((req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""));
  if (!yo) return responder({ error: "sin_sesion" }, 401);

  let id: string | undefined;
  try { id = (await req.json())?.id; } catch { /* cuerpo vacío */ }
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return responder({ error: "falta_id" }, 400);

  const fila = await filaDe(id);
  if (!fila || fila.subida_por !== yo || fila.estado !== "subiendo") return responder({ error: "no_esta_subiendo" }, 409);

  try {
    const bajada = await fetch(almacen("grupos-revision", fila.ruta), { headers: conLlave() });
    if (!bajada.ok) { await veredicto(id, "fallo", null, { motivo: "sin_archivo" }); return responder({ estado: "fallo", motivo: "sin_archivo" }); }
    const bytes = new Uint8Array(await bajada.arrayBuffer());

    const llaveFiltro = Deno.env.get("OPENAI_API_KEY");
    if (!llaveFiltro) {
      await borrar("grupos-revision", fila.ruta);
      await veredicto(id, "fallo", null, { motivo: "sin_filtro" });
      return responder({ estado: "fallo", motivo: "sin_filtro" });
    }

    let m: Moderacion;
    try {
      const r = await fetch("https://api.openai.com/v1/moderations", {
        method: "POST",
        headers: { Authorization: `Bearer ${llaveFiltro}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "omni-moderation-latest", input: [{ type: "image_url", image_url: { url: `data:image/jpeg;base64,${base64(bytes)}` } }] }),
      });
      if (!r.ok) throw new Error(`moderacion ${r.status}: ${(await r.text()).slice(0, 200)}`);
      m = (await r.json()).results[0];
    } catch (e) {
      await borrar("grupos-revision", fila.ruta);
      await veredicto(id, "fallo", null, { motivo: "filtro_no_contesto", detalle: String(e).slice(0, 300) });
      return responder({ estado: "fallo", motivo: "filtro_no_contesto" });
    }

    if (m.flagged) {
      await borrar("grupos-revision", fila.ruta);
      const r = await veredicto(id, "rechazada", null, resumen(m));
      return responder({ estado: "rechazada", vetada_hasta: r.vetada_hasta });
    }

    const subida = await fetch(almacen("grupos", fila.ruta), {
      method: "POST", headers: conLlave({ "Content-Type": "image/jpeg", "Cache-Control": "max-age=31536000", "x-upsert": "false" }), body: bytes,
    });
    if (!subida.ok) {
      await borrar("grupos-revision", fila.ruta);
      await veredicto(id, "fallo", null, { motivo: "no_se_publico", detalle: (await subida.text()).slice(0, 200) });
      return responder({ estado: "fallo", motivo: "no_se_publico" });
    }
    const url = `${URL_BASE}/storage/v1/object/public/grupos/${fila.ruta}`;
    const r = await veredicto(id, "aprobada", url, resumen(m));
    await borrar("grupos-revision", fila.ruta);
    if (r.anterior) await borrar("grupos", r.anterior);
    return responder({ estado: "aprobada", url });
  } catch (e) {
    // Lo que no se esperaba: la fila no se queda 'subiendo' para siempre.
    await borrar("grupos-revision", fila.ruta);
    await veredicto(id, "fallo", null, { motivo: "error", detalle: String(e).slice(0, 300) }).catch(() => null);
    return responder({ estado: "fallo", motivo: "error" });
  }
});
