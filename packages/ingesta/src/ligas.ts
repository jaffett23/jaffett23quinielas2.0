/** Las ligas que se cargan y dónde están en API-Sports. Activar una liga nueva es agregar una fila. */
export type Api = "futbol" | "americano";
export type LigaApi = { clave: string; api: Api; id: number; temporada: number };

export const LIGAS: LigaApi[] = [
  { clave: "nfl", api: "americano", id: 1, temporada: 2026 },
  { clave: "liga-mx", api: "futbol", id: 262, temporada: 2026 },
  { clave: "laliga", api: "futbol", id: 140, temporada: 2026 },
  { clave: "premier", api: "futbol", id: 39, temporada: 2026 },
  { clave: "serie-a", api: "futbol", id: 135, temporada: 2026 },
  { clave: "champions", api: "futbol", id: 2, temporada: 2026 },
];

export const HOST: Record<Api, string> = {
  futbol: "https://v3.football.api-sports.io",
  americano: "https://v1.american-football.api-sports.io",
};
