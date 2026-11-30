/** Lo que pasó con la última acción: llega en la URL, así funciona sin JavaScript. */
import { errorDe } from "../../../lib/panel-textos";

export function Resultado({ hecho, error }: { hecho?: string; error?: string }) {
  if (hecho) return <p className="aviso bien" role="status">{hecho}</p>;
  if (error) return <p className="aviso mal" role="alert">{errorDe(error)}</p>;
  return null;
}
