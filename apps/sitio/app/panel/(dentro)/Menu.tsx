"use client";
/** El menú lateral: la sección en la que estás va marcada. La Bandeja ya no está: vive en la campana (078). */
import Link from "next/link";
import { usePathname } from "next/navigation";

const SECCIONES: [string, string][] = [["/panel/tablero", "Tablero"], ["/panel/grupos", "Grupos"], ["/panel/cuentas", "Cuentas"], ["/panel/salud", "Salud"], ["/panel/android", "Android"], ["/panel/partidos", "Partidos"], ["/panel/chispas", "Chispas"], ["/panel/coin", "Coin"], ["/panel/tienda", "Tienda"], ["/panel/retos", "Retos"], ["/panel/noticias", "Noticias"], ["/panel/imagenes", "Imágenes"], ["/panel/auditoria", "Auditoría"]];

export function Menu({ usuario, incidencias, android }: { usuario: string; incidencias: number; android: number }) {
  const ruta = usePathname();
  return (
    <nav className="menu" aria-label="Secciones del panel">
      <div className="marca">23<small>Administración</small></div>
      {SECCIONES.map(([href, nombre]) => (
        <Link key={href} href={href} aria-current={ruta.startsWith(href) ? "page" : undefined}>
          {nombre}
          {href === "/panel/salud" && incidencias > 0 ? <span className="insignia ambar" aria-label={`${incidencias} incidencias`}>{incidencias}</span> : null}
          {href === "/panel/android" && android > 0 ? <span className="insignia" aria-label={`${android} por agregar`}>{android}</span> : null}
        </Link>
      ))}
      <div className="cuenta">{usuario} · <a href="/panel/entrar?salir=1">Salir</a></div>
    </nav>
  );
}
