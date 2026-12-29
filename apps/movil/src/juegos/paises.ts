/**
 * Los países de Último hilo, con la playera de su selección: dos colores y un patrón, sin escudo
 * y nunca la bandera (D12, 26 dic 2026: la ley mexicana no deja usarla para promover nada).
 * El nombre y la sigla están en textos, `hilo.paises`.
 */
import type { Patron } from "@/ui/Prenda";

export type ClavePais = keyof typeof PAISES;
export const PAISES = {
  MX: ["#006847", "#ffffff", "liso"], AR: ["#74c0ee", "#ffffff", "rayas"], BR: ["#ffdf00", "#009c3b", "liso"],
  CO: ["#fcd116", "#ce1126", "liso"], ES: ["#c60b1e", "#ffc400", "liso"], US: ["#ffffff", "#0a3161", "liso"],
  PE: ["#ffffff", "#d91023", "banda"], UY: ["#7bb6e8", "#111111", "liso"], CL: ["#d52b1e", "#0039a6", "liso"],
  EC: ["#ffdd00", "#034ea2", "liso"], VE: ["#7b1e3a", "#fcd116", "liso"], PY: ["#ffffff", "#d52b1e", "rayas"],
  BO: ["#1b8a3a", "#ffffff", "liso"], CR: ["#ce1126", "#002b7f", "liso"], PA: ["#d21034", "#ffffff", "liso"],
  HN: ["#ffffff", "#18a0d8", "liso"], GT: ["#ffffff", "#4997d0", "banda"], SV: ["#0f47af", "#ffffff", "liso"],
  NI: ["#0067c6", "#ffffff", "liso"], DO: ["#002d62", "#ce1126", "liso"], PR: ["#ffffff", "#ed1c24", "rayas"],
  CA: ["#d80621", "#111111", "liso"], FR: ["#21304d", "#ffffff", "liso"], DE: ["#ffffff", "#111111", "liso"],
  GB: ["#ffffff", "#1b2a5b", "liso"], IT: ["#1f5fbf", "#ffffff", "liso"], PT: ["#c8102e", "#006341", "liso"],
} as const satisfies Record<string, readonly [string, string, Patron]>;
