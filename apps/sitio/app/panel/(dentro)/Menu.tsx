"use client";
/** El menú lateral: la sección en la que estás va marcada. */
import Link from "next/link";
import { usePathname } from "next/navigation";

const SECCIONES: [string, string][] = [["/panel/tablero", "Tablero"], ["/panel", "Bandeja"], ["/panel/grupos", "Grupos"], ["/panel/cuentas", "Cuentas"], ["/panel/salud", "Salud"], ["/panel/partidos", "Partidos"], ["/panel/chispas", "Chispas"], ["/panel/coin", "Coin"], ["/panel/tienda", "Tienda"], ["/panel/retos", "Retos"], ["/panel/noticias", "Noticias"], ["/panel/imagenes", "Imágenes"], ["/panel/auditoria", "Auditoría"]];

export function Menu({ usuario, pendientes, incidencias }: { usuario: string; pendientes: number; incidencias: number }) {
  const ruta = usePathname();
  return (
    <nav className="menu" aria-label="Secciones del panel">
      <div className="marca">23<small>Administración</small></div>
      {SECCIONES.map(([href, nombre]) => (
        <Link key={href} href={href} aria-current={(href === "/panel" ? ruta === "/panel" : ruta.startsWith(href)) ? "page" : undefined}>
          {nombre}{href === "/panel" && pendientes > 0 ? <span className="insignia" aria-label={`${pendientes} pendientes`}>{pendientes}</span> : null}
          {href === "/panel/salud" && incidencias > 0 ? <span className="insignia ambar" aria-label={`${incidencias} incidencias`}>{incidencias}</span> : null}
        </Link>
      ))}
      <div className="cuenta">{usuario} · <a href="/panel/entrar?salir=1">Salir</a></div>
    </nav>
  );
}
