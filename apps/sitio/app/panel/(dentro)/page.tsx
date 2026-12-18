/**
 * /panel abre el Tablero (artefacto 69, D2, 18 dic 2026). Los enlaces viejos a un caso
 * de la Bandeja (/panel?caso=… o ?vista=atendidos) siguen llegando a su caso.
 */
import { redirect } from "next/navigation";

type Busqueda = { caso?: string; vista?: string; hecho?: string; error?: string };

export default async function Inicio({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  if (q.caso || q.vista) {
    const u = new URLSearchParams();
    for (const k of ["vista", "caso", "hecho", "error"] as const) if (q[k]) u.set(k, q[k]!);
    redirect(`/panel/bandeja?${u}`);
  }
  redirect("/panel/tablero");
}
