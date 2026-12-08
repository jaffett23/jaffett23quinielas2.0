/**
 * Con sesión: engancha el teléfono para el partido fuera de la app y mantiene los widgets al día.
 * No pinta nada. Los widgets se reescriben cada vez que cambia lo que ya lee Inicio (no hace una
 * consulta propia cada minuto) o el duelo de la jornada; lo que dibujan lo decide `widgetsDe`.
 */
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { widgetsDe } from "@jaffett23/reglas";
import { useResumenHome } from "@/home/datos";
import { t } from "@/textos";
import { duelosJornada, fueraDisponible } from "./base";
import { arrancarFuera, escribirWidgets } from "./registro";

const CINCO_MIN = 5 * 60_000;

export function Fuera() {
  const resumen = useResumenHome(false);
  const duelos = useQuery({ queryKey: ["fuera", "duelos"], enabled: fueraDisponible, staleTime: CINCO_MIN, refetchInterval: CINCO_MIN, queryFn: duelosJornada });

  useEffect(() => arrancarFuera(), []);

  useEffect(() => {
    if (!fueraDisponible || !resumen.data) return;
    try { escribirWidgets(widgetsDe(resumen.data, duelos.data ?? [], t.fuera.widget, Date.now())); } catch { /* un widget no tumba la app */ }
  }, [resumen.data, duelos.data]);

  return null;
}
