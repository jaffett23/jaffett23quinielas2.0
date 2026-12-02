/**
 * Imágenes de grupo (031). El filtro automático revisa cada foto ANTES de que nadie la
 * vea; aquí se mira después lo que pasó:
 *   Públicos   → las fotos aprobadas de grupos públicos, las que ve cualquiera en el catálogo.
 *   Rechazadas → lo que frenó el filtro. La imagen ya no existe: solo quién y qué categorías.
 *   Reportadas → grupos con un reporte abierto por su imagen.
 * Quitar una imagen devuelve el grupo a su sigla y, si se pide, veta a quien la subió.
 * Los escudos y logotipos se permiten (lo decidió Braulio): no son motivo por sí solos.
 */
import Link from "next/link";
import { cuando } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { quitarImagen } from "../../acciones";
import type { ImagenFila, ImagenReportada } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { vista?: string; hecho?: string; error?: string };
const VISTAS = [["publicos", "Grupos públicos"], ["rechazadas", "Rechazadas por el filtro"], ["reportadas", "Reportadas"]] as const;

function Categorias({ c }: { c: ImagenFila["categorias"] }) {
  const marcadas = c?.marcadas ?? [];
  const cifras = Object.entries(c?.cifras ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (!marcadas.length && !cifras.length) return <span className="tenue">{c?.motivo ? `Sin revisar: ${c.motivo}` : "Nada marcado"}</span>;
  return <span>{marcadas.map((m) => <span key={m} className="chip rojo" style={{ marginRight: 4 }}>{m}</span>)}{cifras.length ? <span className="tenue">{cifras.map(([k, v]) => `${k} ${v}`).join(" · ")}</span> : null}</span>;
}

function QuitarImagen({ grupo, nombre, volver }: { grupo: string; nombre: string; volver: string }) {
  return (
    <Accion titulo="Quitar la imagen" accion={quitarImagen} volver={volver} campos={{ grupo }} confirmar="Quitar la imagen" peligro nota={`${nombre} vuelve a su sigla. Quien administra no recibe aviso.`}>
      <label><span>¿Vetar a quien la subió?</span>
        <select name="vetar" defaultValue="">
          <option value="">No: solo quitarla</option>
          <option value="7">7 días sin subir imágenes</option>
          <option value="30">30 días sin subir imágenes</option>
          <option value="90">90 días sin subir imágenes</option>
        </select>
      </label>
    </Accion>
  );
}

export default async function PaginaImagenes({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const vista = VISTAS.some(([v]) => v === q.vista) ? (q.vista as string) : "publicos";
  const volver = `/panel/imagenes?vista=${vista}`;
  const datos = await llamar<(ImagenFila | ImagenReportada)[]>("admin_imagenes", { p_filtro: vista });
  return (
    <>
      <h1>Imágenes de grupo</h1>
      <p className="sub">El filtro automático revisa cada foto antes de que alguien la vea. Aquí se mira lo que ya salió y lo que frenó. Los escudos y logotipos están permitidos.</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <nav className="pestanas" aria-label="Vista">
        {VISTAS.map(([v, r]) => <Link key={v} href={`/panel/imagenes?vista=${v}`} aria-current={vista === v ? "page" : undefined}>{r}</Link>)}
      </nav>
      {datos.length === 0 ? <div className="caja"><p className="vacio">{vista === "reportadas" ? "Ningún reporte abierto por una imagen." : vista === "rechazadas" ? "El filtro no ha frenado ninguna foto." : "Ningún grupo público tiene foto todavía."}</p></div> : (
        <div className="tarjetas" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
          {vista === "reportadas" ? (datos as ImagenReportada[]).map((r) => (
            <article key={r.grupo_id} className="tarjeta">
              {r.url ? <img src={r.url} alt={`Imagen de ${r.grupo}`} loading="lazy" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, background: "var(--velo)" }} /> : <p className="tenue">{r.portada ? `Portada de la casa: ${r.portada}` : "Ya no tiene imagen."}</p>}
              <b>{r.grupo}</b>
              <span className="tenue">{r.publico ? "Público" : "Privado"} · administra {r.administra ?? "—"}</span>
              <span><span className={`chip ${r.reportes >= 3 ? "alto" : "atento"}`}>{r.reportes} reportante{r.reportes === 1 ? "" : "s"}</span> <span className="tenue">el último {cuando(r.ultimo)}</span></span>
              <Link href={`/panel/grupos?grupo=${r.grupo_id}`} className="tenue">Abrir el grupo</Link>
              {r.url ? <QuitarImagen grupo={r.grupo_id} nombre={r.grupo} volver={volver} /> : null}
            </article>
          )) : (datos as ImagenFila[]).map((i) => (
            <article key={i.id} className="tarjeta">
              {i.url ? <img src={i.url} alt={`Imagen de ${i.grupo}`} loading="lazy" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, background: "var(--velo)" }} /> : null}
              <b>{i.grupo}</b>
              <span className="tenue">{i.publico ? "Público" : "Privado"} · subió {i.por ?? "—"} · {cuando(i.creado_en)}</span>
              <Categorias c={i.categorias} />
              {i.rechazos_7d > 0 ? <span><span className={`chip ${i.rechazos_7d >= 3 ? "alto" : "atento"}`}>{i.rechazos_7d} rechazada{i.rechazos_7d === 1 ? "" : "s"} en 7 días</span>{i.vetada_hasta ? <span className="tenue"> · sin subir hasta {cuando(i.vetada_hasta)}</span> : null}</span> : null}
              <Link href={`/panel/grupos?grupo=${i.grupo_id}`} className="tenue">Abrir el grupo</Link>
              {i.estado === "aprobada" ? <QuitarImagen grupo={i.grupo_id} nombre={i.grupo} volver={volver} /> : null}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
