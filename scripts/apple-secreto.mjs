/**
 * La «Secret Key» de Apple para Supabase.
 * ---------------------------------------------------------------------------
 * Apple no da una contraseña: da una llave privada (.p8). Supabase necesita un
 * token firmado con esa llave, y Apple no acepta tokens de más de 6 meses, así
 * que esto se corre otra vez antes de que venza.
 *
 * La llave se lee de tu disco y no sale de tu computadora. Sin dependencias.
 *
 *   node scripts/apple-secreto.mjs <ruta al .p8> <Key ID> <Services ID> [Team ID]
 */
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";

const [rutaP8, keyId, servicesId, teamId = "7Q4P7USD7V"] = process.argv.slice(2);
if (!rutaP8 || !keyId || !servicesId) {
  console.error("Uso: node scripts/apple-secreto.mjs <ruta al .p8> <Key ID> <Services ID> [Team ID]");
  process.exit(1);
}

const SEIS_MESES = 180 * 24 * 60 * 60;
const ahora = Math.floor(Date.now() / 1000);
const b64 = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");

const cabecera = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
const carga = b64({ iss: teamId, iat: ahora, exp: ahora + SEIS_MESES, aud: "https://appleid.apple.com", sub: servicesId });
const llave = createPrivateKey(readFileSync(rutaP8, "utf8"));
const firma = sign("sha256", Buffer.from(`${cabecera}.${carga}`), { key: llave, dsaEncoding: "ieee-p1363" }).toString("base64url");

const vence = new Date((ahora + SEIS_MESES) * 1000).toISOString().slice(0, 10);
console.log(`\nPega esto en Supabase → Authentication → Sign In / Providers → Apple → Secret Key:\n`);
console.log(`${cabecera}.${carga}.${firma}\n`);
console.log(`Vence el ${vence}. Antes de esa fecha, vuelve a correr este comando y reemplázala.\n`);
