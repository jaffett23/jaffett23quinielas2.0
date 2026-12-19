/**
 * Las piezas que comparten la portada y las páginas por liga: las fuentes, la cabecera con el
 * 23, las insignias oficiales de las tiendas y el pie. Los textos, en lib/portada-textos.ts.
 */
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { ANDROID_A_PLAY } from "../../lib/app-destino";
import { APP_WEB, PORTADA as T, TIENDAS } from "../../lib/portada-textos";

const titulo = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--fuente-titulo", display: "swap" });
const texto = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--fuente-texto", display: "swap" });

/** Las dos variables de fuente, para la clase del contenedor `.pt`. */
export const FUENTES = `${titulo.variable} ${texto.variable}`;

/** El 23 de la marca: una silueta, no texto, para no depender de que la fuente haya llegado. */
export const V23 =
  "M569 0L41 0L41-160L304-325Q320-335 337-348Q354-361 368.5-378Q383-395 392-415.5Q401-436 401-461Q401-487 389.5-505Q378-523 356.5-532.5Q335-542 304-542Q269-542 247.5-531Q226-520 214.5-500.5Q203-481 199-456Q195-431 195-404L40-437Q38-512 70-565.5Q102-619 162.5-648Q223-677 307-677Q381-677 438.5-654Q496-631 528.5-585.5Q561-540 561-472Q561-422 544-381.5Q527-341 500-310Q473-279 440.5-255.5Q408-232 378-215L231-133L231-124L569-130M847 14Q780 14 730.5 1Q681-12 648-36.5Q615-61 596.5-97Q578-133 573-178L718-224Q720-197 729.5-175.5Q739-154 756-139Q773-124 797-116.5Q821-109 851-109Q886-109 912.5-119.5Q939-130 953.5-151.5Q968-173 968-205Q968-245 939.5-271.5Q911-298 852-308Q793-318 702-308L702-397L921-526L921-535L608-532L608-661L1084-661L1084-514L878-385L878-375Q973-382 1027.5-358Q1082-334 1105.5-291Q1129-248 1129-199Q1129-133 1098.5-85.5Q1068-38 1005.5-12Q943 14 847 14";

export function Cabecera() {
  return (
    <header className="pt-cab">
      <Link href="/" className="pt-marca" aria-label={T.marca}>
        <span className="pt-bola"><svg viewBox="39 -677 1090 691" aria-hidden="true"><path d={V23} /></svg></span>
        {T.marca}
      </Link>
      <nav>
        <Link href="/#trae">{T.nav.trae}</Link>
        <Link href="/simulador">{T.nav.simuladores}</Link>
        <Link href="/reglas">{T.nav.reglas}</Link>
        {APP_WEB.lista ? <a className="pt-entrar" href={APP_WEB.ruta}>{T.nav.entrar}</a> : null}
      </nav>
    </header>
  );
}

export function Tiendas() {
  return (
    <div className="pt-tiendas">
      <a href={TIENDAS.apple} rel="noopener"><img src="/tiendas/app-store-es-mx.svg" alt={T.tiendas.apple} width={150} height={50} /></a>
      {/* En Play sigue la 1.0.2 hasta que la 2.0.0 pase a producción: mientras tanto, Android juega en la web (app-destino.ts). */}
      {ANDROID_A_PLAY ? <a href={TIENDAS.google} rel="noopener"><img src="/tiendas/google-play-es-419.png" alt={T.tiendas.google} width={168} height={50} /></a> : null}
      {APP_WEB.lista ? <a className="pt-web" href={APP_WEB.ruta}>{T.tiendas.web}</a> : null}
    </div>
  );
}

/** El pie. `nota` es el renglón de no afiliación de quien lo pinta. */
export function Pie({ nota }: { nota: ReactNode }) {
  return (
    <footer className="pt-pie">
      <div className="pt-pie-fila">
        <b>{T.marca}</b>
        <Link href="/ayuda">{T.pie.ayuda}</Link>
        <Link href="/reglas">{T.pie.reglas}</Link>
        <Link href="/terminos">{T.pie.terminos}</Link>
        <Link href="/privacidad">{T.pie.privacidad}</Link>
        <Link href="/borrar-cuenta">{T.pie.borrar}</Link>
        <span className="pt-correo">{T.pie.correo}</span>
        <span>{T.pie.edad}</span>
      </div>
      <p className="pt-marcas">{nota}</p>
    </footer>
  );
}
