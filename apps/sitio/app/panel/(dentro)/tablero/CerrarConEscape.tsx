"use client";
/** Escape cierra el cajón: vuelve a la página sin él. */
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function CerrarConEscape({ a }: { a: string }) {
  const router = useRouter();
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") router.push(a, { scroll: false }); };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [a, router]);
  return null;
}
