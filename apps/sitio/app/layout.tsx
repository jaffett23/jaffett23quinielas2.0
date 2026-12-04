import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Jaffett23", metadataBase: new URL("https://jaffett23.com") };

export default function Raiz({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, background: "#FFFFFF", color: "#111111", fontFamily: "system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
