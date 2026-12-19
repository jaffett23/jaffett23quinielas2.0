/** El archivo de asociación de Apple (enlaces universales): solo /g/* abre la app. lib/asociacion.ts */
import { aasa } from "../../../lib/asociacion";

export const dynamic = "force-static";
export function GET() {
  return Response.json(aasa(), { headers: { "Cache-Control": "public, max-age=3600" } });
}
