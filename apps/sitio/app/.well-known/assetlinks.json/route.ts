/** El archivo de asociación de Android (App Links): solo /g/* abre la app. lib/asociacion.ts */
import { assetlinks } from "../../../lib/asociacion";

export const dynamic = "force-static";
export function GET() {
  return Response.json(assetlinks(), { headers: { "Cache-Control": "public, max-age=3600" } });
}
