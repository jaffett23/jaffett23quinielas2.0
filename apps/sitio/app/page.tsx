/** Esqueleto del sitio. NO es diseño: la landing llega en la Etapa 4. */
import { calificar } from "@jaffett23/reglas";

export default function Portada() {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", textAlign: "center" }}>
      <div>
        <p style={{ fontSize: 72, fontWeight: 900, color: "#E6007E", margin: 0 }}>23</p>
        <p>Jaffett23 · sitio v2 · reglas compartidas: {calificar(2, 1, 4, 1).total} pts</p>
      </div>
    </main>
  );
}
