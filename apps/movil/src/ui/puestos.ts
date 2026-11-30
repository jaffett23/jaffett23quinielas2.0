/**
 * Qué accesorios lleva puestos cada quien, para pintar su Blobatar en cualquier
 * lista sin que cada pantalla tenga que pedirlo. Los Blobatar que se montan en
 * el mismo instante se juntan en UNA pregunta a la base (`accesorios_de`, 023);
 * la respuesta se guarda cinco minutos. Quien no lleva nada también se recuerda,
 * para no volver a preguntar por él.
 */
import { useSyncExternalStore } from "react";
import { supabase } from "@/datos";

const VIDA = 5 * 60_000;
const NADA: readonly string[] = Object.freeze([]);
const sabido = new Map<string, { puestos: readonly string[]; hasta: number }>();
const cola = new Set<string>();
const oyentes = new Set<() => void>();
let programada = false;

const llave = (usuario: string) => usuario.toLowerCase();
const avisar = () => oyentes.forEach((o) => o());

async function preguntar() {
  programada = false;
  const usuarios = [...cola].slice(0, 200);
  usuarios.forEach((u) => cola.delete(u));
  if (cola.size) programar();
  const hasta = Date.now() + VIDA;
  // Se anotan vacíos antes de preguntar: si la red falla, no se reintenta en cada pintada.
  for (const u of usuarios) if (!sabido.has(u)) sabido.set(u, { puestos: NADA, hasta });
  const { data } = await supabase.rpc("accesorios_de", { p_usuarios: usuarios });
  for (const u of usuarios) sabido.set(u, { puestos: NADA, hasta });
  for (const f of (data ?? []) as { usuario: string; puestos: string[] }[]) sabido.set(llave(f.usuario), { puestos: Object.freeze(f.puestos), hasta });
  avisar();
}
function programar() {
  if (programada) return;
  programada = true;
  setTimeout(() => void preguntar(), 30);
}

function leer(usuario: string): readonly string[] {
  const k = llave(usuario), v = sabido.get(k);
  if (!v || v.hasta < Date.now()) { if (usuario) { cola.add(k); programar(); } return v?.puestos ?? NADA; }
  return v.puestos;
}
const suscribir = (o: () => void) => { oyentes.add(o); return () => { oyentes.delete(o); }; };

/** Los accesorios puestos de un usuario. Vacío mientras llega la respuesta. */
export const usePuestos = (usuario: string, activo = true): readonly string[] =>
  useSyncExternalStore(suscribir, () => (activo ? leer(usuario) : NADA), () => NADA);

/** Tras ponerme o quitarme algo: lo que se sabía de mí ya no vale. */
export function olvidarPuestos(usuario: string) { sabido.delete(llave(usuario)); avisar(); }
