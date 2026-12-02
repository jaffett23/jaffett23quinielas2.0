import type { Metadata } from "next";
import { idiomaDe, PaginaLegal } from "../_legal/PaginaLegal";

export const metadata: Metadata = { title: "Aviso de privacidad · Jaffett23" };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  return <PaginaLegal cual="privacidad" idioma={await idiomaDe(searchParams)} />;
}
