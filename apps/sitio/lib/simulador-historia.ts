/** La ruta de la historia de Instagram de un escenario (artefacto 72, 18 dic 2026). La usan la página y el botón. */
export function rutaHistoria(codigo: string | null): string {
  const q = new URLSearchParams({ f: "historia" });
  if (codigo) q.set("e", codigo);
  return `/simulador/nfl/imagen?${q.toString()}`;
}
