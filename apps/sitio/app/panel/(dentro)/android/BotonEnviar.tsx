"use client";
/** Mandar las instrucciones. Se apaga mientras sale: un correo de más no se puede recoger. */
import { useFormStatus } from "react-dom";

export function BotonEnviar({ otraVez, usuario }: { otraVez: boolean; usuario: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={otraVez ? "boton claro" : "boton"} disabled={pending} aria-label={`${otraVez ? "Enviar otra vez" : "Enviar instrucciones"} a ${usuario}`}>
      {pending ? "Enviando…" : otraVez ? "Enviar otra vez" : "Enviar instrucciones"}
    </button>
  );
}
