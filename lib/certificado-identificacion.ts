// Utilidades client-safe para interpretar la identificación de un certificado
// de firma electrónica. Los certificados ecuatorianos suelen traer en
// `serialNumber` algo como "0956109920-290926081057" (cédula + identificador
// del certificado), no solo la cédula.

export function normalizarIdentificacionCertificado(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const texto = raw.trim();
  if (!texto) return null;

  const partes = texto.split(/\D+/).filter(Boolean);
  const ruc = partes.find((p) => p.length === 13);
  if (ruc) return ruc;
  const cedula = partes.find((p) => p.length === 10);
  if (cedula) return cedula;

  const digitos = texto.replace(/\D/g, "");
  if (digitos.length === 13 || digitos.length === 10) return digitos;
  return texto.slice(0, 40);
}

/**
 * RUC que el SRI deriva del certificado: si el certificado trae una cédula
 * (10 dígitos) su RUC es la cédula + 001; si ya trae RUC (13 dígitos) se usa
 * tal cual.
 */
export function rucDeCertificado(
  identificacionCertificado: string | null | undefined,
): string | null {
  const cert = normalizarIdentificacionCertificado(identificacionCertificado);
  if (!cert) return null;
  const digitos = cert.replace(/\D/g, "");
  if (digitos.length === 10) return `${digitos}001`;
  return digitos || null;
}

/**
 * Indica si la identificación del certificado corresponde al RUC de la
 * empresa. Acepta también la cédula de una persona natural cuyo RUC es
 * `${cedula}001`.
 */
export function identificacionCertificadoCoincide(
  identificacionCertificado: string | null | undefined,
  rucEmpresa: string,
): boolean {
  const cert = normalizarIdentificacionCertificado(identificacionCertificado);
  const ruc = rucEmpresa.replace(/\D/g, "");
  if (!cert || !ruc) return true;
  if (cert === ruc) return true;
  if (cert.length === 10 && ruc.length === 13 && ruc === `${cert}001`) {
    return true;
  }
  return false;
}
