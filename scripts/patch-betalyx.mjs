// Parche de seguridad/firma para @betalyx/facturacion-ec 1.5.0:
// el firmador XAdES-BES escribía <ds:Modulus> y <ds:Exponent> usando
// BigInteger.toString() (decimal) como si fuera hexadecimal, generando un
// RSAKeyValue inválido. El SRI puede rechazar la firma por ese motivo.
// Lo corregimos usando toString(16) y rellenando a bytes pares.
import fs from "node:fs";
import path from "node:path";

const distDir = path.join(
  process.cwd(),
  "node_modules",
  "@betalyx",
  "facturacion-ec",
  "dist",
);

const reemplazoModulus = `const modulusHex = clavePrivada.n.toString(16);
  const modulusBase64 = Buffer.from(modulusHex.length % 2 ? "0" + modulusHex : modulusHex, "hex").toString("base64");`;
const reemplazoExponent = `const exponentHex = clavePrivada.e.toString(16);
  const exponentBase64 = Buffer.from(exponentHex.length % 2 ? "0" + exponentHex : exponentHex, "hex").toString("base64");`;

const viejoModulus =
  /const modulusBase64 = Buffer\.from\(\s*clavePrivada\.n\.toString\(\),\s*"hex"\s*\)\.toString\("base64"\);/;
const viejoExponent =
  /const exponentBase64 = Buffer\.from\(\s*clavePrivada\.e\.toString\(\),\s*"hex"\s*\)\.toString\("base64"\);/;

for (const nombre of ["index.js", "index.cjs"]) {
  const archivo = path.join(distDir, nombre);
  if (!fs.existsSync(archivo)) continue;

  let contenido = fs.readFileSync(archivo, "utf8");
  if (contenido.includes("const modulusHex = clavePrivada.n.toString(16)")) {
    continue;
  }
  if (!viejoModulus.test(contenido) || !viejoExponent.test(contenido)) {
    console.warn(
      `[patch-betalyx] No se encontró el patrón esperado en ${nombre}; revisa si cambió la versión del paquete.`,
    );
    continue;
  }
  contenido = contenido
    .replace(viejoModulus, reemplazoModulus)
    .replace(viejoExponent, reemplazoExponent);
  fs.writeFileSync(archivo, contenido);
  console.log(`[patch-betalyx] Firmador XAdES corregido en ${nombre}`);
}
