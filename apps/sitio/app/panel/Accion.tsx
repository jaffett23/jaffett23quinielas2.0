/**
 * Una acción con su confirmación. Nada destructivo pasa con un solo clic: el
 * botón abre un `<details>` con el motivo obligatorio (10 caracteres como
 * mínimo, lo vuelve a exigir Postgres) y ahí está el botón que de verdad actúa.
 * Es un formulario de servidor: funciona sin JavaScript.
 */
import type { ReactNode } from "react";

type Props = {
  titulo: string; accion: (f: FormData) => Promise<void>; volver: string; campos: Record<string, string>; confirmar: string;
  nota?: string; peligro?: boolean; motivoOpcional?: boolean; children?: ReactNode;
};

export function Accion({ titulo, accion, volver, campos, confirmar, nota, peligro, motivoOpcional, children }: Props) {
  return (
    <details className={`accion${peligro ? " peligro" : ""}`}>
      <summary>{titulo}</summary>
      <form action={accion}>
        <input type="hidden" name="volver" value={volver} />
        {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {nota ? <p className="nota">{nota}</p> : null}
        {children}
        <label>
          <span>{motivoOpcional ? "Nota (opcional)" : "Motivo (queda en la auditoría)"}</span>
          <textarea name="motivo" rows={2} minLength={motivoOpcional ? undefined : 10} maxLength={500} required={!motivoOpcional} />
        </label>
        <button type="submit" className={peligro ? "boton rojo" : "boton"}>{confirmar}</button>
      </form>
    </details>
  );
}
