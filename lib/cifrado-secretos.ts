import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const VERSION = "v1";
const ALGORITMO = "aes-256-gcm";

function claveDerivada() {
  const secreto = process.env.AUTH_SECRET;
  if (!secreto) {
    throw new Error("Falta AUTH_SECRET en las variables de entorno");
  }
  return createHash("sha256")
    .update(`${secreto}:contable-pl:secretos`)
    .digest();
}

/**
 * Cifra un texto plano con AES-256-GCM usando una clave derivada de
 * AUTH_SECRET. El resultado incluye versión, IV y tag de autenticación para
 * poder rotar el formato en el futuro.
 */
export function cifrarSecreto(textoPlano: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITMO, claveDerivada(), iv);
  const cifrado = Buffer.concat([
    cipher.update(textoPlano, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    cifrado.toString("base64url"),
  ].join(".");
}

/** Descifra un valor producido por `cifrarSecreto`. Lanza si fue alterado. */
export function descifrarSecreto(valorCifrado: string): string {
  const partes = valorCifrado.split(".");
  if (partes.length !== 4 || partes[0] !== VERSION) {
    throw new Error("Formato de secreto cifrado inválido.");
  }
  const iv = Buffer.from(partes[1], "base64url");
  const tag = Buffer.from(partes[2], "base64url");
  const cifrado = Buffer.from(partes[3], "base64url");
  const decipher = createDecipheriv(ALGORITMO, claveDerivada(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(cifrado), decipher.final()]).toString(
    "utf8",
  );
}
