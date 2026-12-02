import type { Metadata } from "next";
import { idiomaDe, PaginaLegal } from "../_legal/PaginaLegal";

export const metadata: Metadata = { title: "Reglas oficiales · Jaffett23" };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  return <PaginaLegal cual="reglas" idioma={await idiomaDe(searchParams)} />;
}
