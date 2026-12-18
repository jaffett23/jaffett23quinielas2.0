"use client";
/**
 * El taller de la tienda (artefacto 69 · 5 A «Ficha con vista previa», D6–D7, 18 dic 2026).
 * Crea una pieza (recolor de una del código o un SVG subido) o edita una que existe, y la
 * enseña puesta en tres Blobatares distintos y en el tamaño de las listas mientras escribes.
 *
 * Aquí el SVG solo se sanea para la vista previa: el que cuenta es el del servidor
 * (acciones.ts) y, al final, el candado de la base (078).
 */
import { useMemo, useState } from "react";
import { ANCLA_POR_RANURA, blobatarSvg, CAPA_POR_RANURA, claveDesde, PRECIOS, sanearSvg, SVG_SUBIDA_MAXIMA, type Ancla, type Capa, type Extras, type PiezaExtra } from "@jaffett23/reglas";
import { errorDe, RANURA, RAREZA, TALLER as T } from "../../../../lib/panel-textos";
import { SEMILLAS_PRUEBA } from "../../../../lib/panel-piezas";

type Ranura = PiezaExtra["ranura"];
export type Base = { clave: string; nombre: string; ranura: Ranura; colores: string[] };
export type PiezaTaller = {
  id: number; clave: string; ranura: Ranura; rareza: string; obtencion: string; orden: number | null; tienen: number;
  nombre_es: string | null; nombre_en: string | null; nombreCodigo: string;
  base: string | null; colores: Record<string, string> | null; dibujo: PiezaExtra["dibujo"]; coloresBase: string[];
};
type Props = {
  modo: "recolor" | "archivo" | "editar"; accion: (f: FormData) => Promise<void>; volver: string;
  bases: Base[]; extras: Extras; pieza?: PiezaTaller; plantilla: string;
};
const VISTA = "vista_previa";
const RAREZAS = ["comun", "raro", "epico"] as const;

function Vista({ puestos, extras }: { puestos: string[]; extras: Extras }) {
  return (
    <div className="vista" aria-hidden="true">
      {SEMILLAS_PRUEBA.map((s) => <span key={s} className="blob" dangerouslySetInnerHTML={{ __html: blobatarSvg(s, puestos, { extras, id: `v${s}` }) }} />)}
      <span className="blob chico" dangerouslySetInnerHTML={{ __html: blobatarSvg(SEMILLAS_PRUEBA[0], puestos, { extras, chico: true, id: "vc" }) }} />
    </div>
  );
}

function Colores({ originales, mapa, cambiar }: { originales: string[]; mapa: Record<string, string>; cambiar: (de: string, a: string) => void }) {
  return (
    <div className="colores">
      {originales.map((c, i) => (
        <label key={c} className="color">
          <span className="muestra" style={{ background: c }} title={`${T.original} ${c}`} />
          <span aria-hidden="true">→</span>
          <input type="color" name={`color_${c}`} value={(mapa[c] ?? c).toLowerCase()} onChange={(e) => cambiar(c, e.target.value.toUpperCase())} aria-label={T.color(i)} />
          <code>{mapa[c] ?? c}</code>
        </label>
      ))}
    </div>
  );
}

export function Taller({ modo, accion, volver, bases, extras, pieza, plantilla }: Props) {
  const editar = modo === "editar" && pieza;
  const libre = !editar || pieza.tienen === 0;
  const [nombre, setNombre] = useState(pieza?.nombre_es ?? "");
  const [rareza, setRareza] = useState(pieza?.rareza ?? "comun");
  const [precio, setPrecio] = useState(String(PRECIOS.comun));
  const [base, setBase] = useState(pieza?.base ?? bases[0]?.clave ?? "");
  const [mapa, setMapa] = useState<Record<string, string>>(pieza?.colores ?? {});
  const [ranura, setRanura] = useState<Ranura>(pieza?.ranura ?? "cabeza");
  const [capa, setCapa] = useState<Capa>(pieza?.dibujo?.capa ?? "del");
  const [ancla, setAncla] = useState<Ancla>(pieza?.dibujo?.ancla ?? "cabeza");
  const [svg, setSvg] = useState<string | null>(pieza?.dibujo?.svg ?? null);
  const [aviso, setAviso] = useState<string | null>(null);

  const deBase = bases.find((b) => b.clave === base);
  const esRecolor = modo === "recolor" || (editar && !!pieza.base);
  const esPropia = modo === "archivo" || (editar && !!pieza.dibujo);
  const originales = editar ? pieza.coloresBase : deBase?.colores ?? [];
  const inicial = pieza?.colores ?? {};
  const cambiado = originales.some((c) => (mapa[c] ?? c) !== (inicial[c] ?? c));

  /** Lo que se dibuja: la pieza como quedaría, con una clave de prueba para no pisar la real. */
  const vista = useMemo(() => {
    if (editar && !esRecolor && !esPropia) return { puestos: [pieza.clave], extras };
    const r: Ranura = esRecolor ? (editar ? pieza.ranura : deBase?.ranura ?? "cabeza") : ranura;
    const temp: PiezaExtra = esRecolor
      ? { clave: VISTA, ranura: r, base: editar ? pieza.base : base, colores: mapa }
      : { clave: VISTA, ranura: r, dibujo: svg ? { svg, capa, ancla } : null };
    return { puestos: [VISTA], extras: { ...extras, [VISTA]: temp } };
  }, [editar, esRecolor, esPropia, pieza, extras, deBase, base, mapa, ranura, svg, capa, ancla]);

  async function leer(e: React.ChangeEvent<HTMLInputElement>) {
    const a = e.target.files?.[0];
    setAviso(null);
    if (!a) return;
    if (a.size > SVG_SUBIDA_MAXIMA) { setSvg(null); setAviso(errorDe("svg_muy_grande")); return; }
    const r = sanearSvg(await a.text(), `pz-${VISTA}-`);
    if (r.ok) setSvg(r.svg); else { setSvg(null); setAviso(errorDe(`svg_${r.error}`)); }
  }
  const elegirRanura = (r: Ranura) => { setRanura(r); setCapa(CAPA_POR_RANURA[r]); setAncla(ANCLA_POR_RANURA[r]); };
  const elegirRareza = (r: string) => { if (precio === String(PRECIOS[rareza as keyof typeof PRECIOS] ?? "")) setPrecio(String(PRECIOS[r as keyof typeof PRECIOS])); setRareza(r); };
  const elegirBase = (b: string) => { setBase(b); setMapa({}); };

  return (
    <form className="taller" action={accion}>
      <Vista puestos={vista.puestos} extras={vista.extras} />
      <input type="hidden" name="volver" value={volver} />
      {editar ? (
        <>
          <input type="hidden" name="articulo" value={pieza.id} />
          <input type="hidden" name="clave" value={pieza.clave} />
          <input type="hidden" name="nombre_es_antes" value={pieza.nombre_es ?? ""} />
          <input type="hidden" name="nombre_en_antes" value={pieza.nombre_en ?? ""} />
          <input type="hidden" name="rareza_antes" value={pieza.rareza} />
          <input type="hidden" name="orden_antes" value={pieza.orden ?? ""} />
          {esRecolor && libre && cambiado ? <input type="hidden" name="recolor" value="si" /> : null}
          {esPropia && libre ? <><input type="hidden" name="propia" value="si" /><input type="hidden" name="capa_antes" value={pieza.dibujo?.capa} /><input type="hidden" name="ancla_antes" value={pieza.dibujo?.ancla} /><input type="hidden" name="svg_antes" value={pieza.dibujo?.svg} /></> : null}
        </>
      ) : <input type="hidden" name="modo" value={modo} />}

      <div className="renglon">
        <label><span>{T.nombre}</span><input type="text" name="nombre_es" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={editar ? pieza.nombreCodigo : undefined} minLength={3} maxLength={40} required={!editar} autoComplete="off" /></label>
        <label><span>{T.nombreEn}</span><input type="text" name="nombre_en" defaultValue={pieza?.nombre_en ?? ""} minLength={3} maxLength={40} required={!editar} autoComplete="off" lang="en" /></label>
      </div>
      {!editar && nombre.trim().length >= 3 ? <p className="tenue clave">{claveDesde(nombre)}</p> : null}

      {modo === "recolor" ? (
        <label><span>{T.hechaDe}</span>
          <select name="base" value={base} onChange={(e) => elegirBase(e.target.value)}>
            {Object.keys(RANURA).map((r) => {
              const deEsta = bases.filter((b) => b.ranura === r);
              return deEsta.length ? <optgroup key={r} label={RANURA[r]}>{deEsta.map((b) => <option key={b.clave} value={b.clave}>{b.nombre}</option>)}</optgroup> : null;
            })}
          </select>
          <input type="hidden" name="ranura" value={deBase?.ranura ?? ""} />
        </label>
      ) : null}
      {esRecolor && libre && originales.length ? <Colores originales={originales} mapa={mapa} cambiar={(de, a) => setMapa((m) => ({ ...m, [de]: a }))} /> : null}

      {esPropia && libre ? (
        <>
          <div className="renglon archivo">
            <label><span>{T.archivoCampo}</span><input type="file" name="archivo" accept=".svg,image/svg+xml" onChange={leer} required={modo === "archivo"} /></label>
            <a className="boton claro" download="plantilla-pieza.svg" href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(plantilla)}`}>{T.plantilla}</a>
          </div>
          {aviso ? <p className="choca" role="alert">{aviso}</p> : null}
          <div className="renglon">
            {modo === "archivo" ? (
              <label><span>{T.ranura}</span><select name="ranura" value={ranura} onChange={(e) => elegirRanura(e.target.value as Ranura)}>{Object.entries(RANURA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            ) : null}
            <label><span>{T.capa}</span><select name="capa" value={capa} onChange={(e) => setCapa(e.target.value as Capa)}>{Object.entries(T.capas).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label><span>{T.ancla}</span><select name="ancla" value={ancla} onChange={(e) => setAncla(e.target.value as Ancla)}>{Object.entries(T.anclas).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          </div>
        </>
      ) : null}
      {editar && !libre && (esRecolor || esPropia) ? <p className="nota">{T.bloqueada}</p> : null}

      <div className="renglon">
        {!editar || pieza.obtencion === "tienda" ? (
          <label><span>{T.rareza}</span><select name="rareza" value={rareza} onChange={(e) => elegirRareza(e.target.value)}>{RAREZAS.map((r) => <option key={r} value={r}>{RAREZA[r]}</option>)}</select></label>
        ) : null}
        {!editar ? <label><span>{T.precio}</span><input type="text" inputMode="numeric" name="precio" value={precio} onChange={(e) => setPrecio(e.target.value.replace(/\D/g, "").slice(0, 4))} pattern="[0-9]{1,4}" required /></label> : null}
        {editar ? <label><span>{T.orden}</span><input type="text" inputMode="numeric" name="orden" defaultValue={pieza.orden ?? ""} pattern="[0-9]{1,3}" maxLength={3} /></label> : null}
      </div>

      <label><span>Motivo (queda en la auditoría)</span><textarea name="motivo" rows={2} minLength={10} maxLength={500} required /></label>
      <button type="submit" className="boton" disabled={modo === "archivo" && !svg}>{editar ? T.guardar : T.crear}</button>
    </form>
  );
}
