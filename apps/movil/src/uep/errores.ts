/** Lo que contesta la base al elegir equipo, en palabras. Lo usan Último en pie y la parrilla de un grupo. */
import { t } from "@/textos";

const ERRORES: Record<string, string> = {
  equipo_vetado: t.gruposUep.errVetado, grupo_en_espera: t.gruposUep.errEspera, jornada_fuera_del_grupo: t.gruposUep.errFuera,
  cerrado: t.uep.errCerrado, equipo_repetido: t.uep.errRepetido, eleccion_ya_cerrada: t.uep.errYaJuega, eliminado: t.uep.errFuera, uep_cerrado: t.home.uepPronto,
};

export function errorUep(err: unknown): string {
  const clave = Object.keys(ERRORES).find((k) => String((err as { message?: string }).message ?? "").includes(k));
  return clave ? ERRORES[clave]! : t.aviso.algoFallo;
}
