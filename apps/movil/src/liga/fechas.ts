/** Fechas en la zona del aparato y en el idioma de la app. */
import { localeApp } from "@/textos";

const dia = new Intl.DateTimeFormat(localeApp, { weekday: "short", day: "numeric", month: "short" });
const hora = new Intl.DateTimeFormat(localeApp, { hour: "2-digit", minute: "2-digit", hour12: false });
const corta = new Intl.DateTimeFormat(localeApp, { weekday: "short", day: "numeric" });

const limpio = (s: string) => s.replace(/[.,]/g, "");
export const textoDia = (iso: string) => limpio(dia.format(new Date(iso)));
export const textoHora = (iso: string) => hora.format(new Date(iso));
export const textoDiaCorto = (iso: string) => limpio(corta.format(new Date(iso)));
/** La llave del día local, para agrupar partidos. */
export const llaveDia = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
