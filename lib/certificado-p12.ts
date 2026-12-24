import "server-only";

import forge from "node-forge";
import { createHash } from "node:crypto";

export type DatosCertificadoP12 = {
  titular: string | null;
  identificacion: string | null;
  emisor: string | null;
  numeroSerie: string | null;
  huellaSha256: string | null;
  validoDesde: Date | null;
  validoHasta: Date | null;
};

export type ResultadoLeerCertificado =
  | { ok: true; datos: DatosCertificadoP12 }
  | { ok: false; error: string };

function valorAtributo(valor: unknown): string | null {
  if (typeof valor === "string") {
    const limpio = valor.trim();
    return limpio || null;
  }
  if (Array.isArray(valor)) {
    const unido = valor
      .map((v) => (typeof v === "string" ? v.trim() : ""))
      .filter(Boolean)
      .join(" ");
    return unido || null;
  }
  return null;
}

function buscarAtributo(
  atributos: forge.pki.CertificateField[],
  nombres: string[],
): string | null {
  const buscados = nombres.map((n) => n.toLowerCase());
  for (const attr of atributos) {
    const candidatos = [attr.name, attr.shortName, attr.type]
      .filter((v): v is string => typeof v === "string" && v.length > 0)
      .map((v) => v.toLowerCase());
    if (candidatos.some((c) => buscados.includes(c))) {
      const valor = valorAtributo(attr.value);
      if (valor) return valor;
    }
  }
  return null;
}

function normalizarIdentificacion(raw: string | null): string | null {
  if (!raw) return null;
  const digitos = raw.replace(/\D/g, "");
  if (digitos.length === 13 || digitos.length === 10) return digitos;
  return raw.slice(0, 40);
}

function detectarIdentificacion(
  atributos: forge.pki.CertificateField[],
): string | null {
  const atributo = buscarAtributo(atributos, [
    "serialnumber",
    "2.5.4.5",
    "organizationidentifier",
    "2.5.4.97",
  ]);
  const normalizada = normalizarIdentificacion(atributo);
  if (normalizada) return normalizada;

  const texto = atributos
    .map((a) => valorAtributo(a.value) ?? "")
    .filter(Boolean)
    .join(" ");
  const ruc = /\b\d{13}\b/.exec(texto)?.[0];
  if (ruc) return ruc;
  const cedula = /\b\d{10}\b/.exec(texto)?.[0];
  if (cedula) return cedula;
  return null;
}

function fechaValida(d: unknown): Date | null {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return null;
  return d;
}

/**
 * Abre un archivo PKCS#12 (.p12/.pfx), valida su contraseña y devuelve los
 * metadatos visibles del certificado. Nunca expone la clave privada.
 */
export function leerCertificadoP12(
  contenido: Buffer,
  clave: string,
): ResultadoLeerCertificado {
  if (contenido.length === 0) {
    return { ok: false, error: "El archivo está vacío." };
  }
  if (!clave) {
    return { ok: false, error: "Ingresa la contraseña del certificado." };
  }

  let asn1: forge.asn1.Asn1;
  try {
    asn1 = forge.asn1.fromDer(contenido.toString("latin1"));
  } catch {
    return {
      ok: false,
      error:
        "El archivo no es un certificado PKCS#12 válido (.p12 o .pfx). Selecciona tu archivo de firma electrónica.",
    };
  }

  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    p12 = forge.pkcs12.pkcs12FromAsn1(asn1, false, clave);
  } catch (e) {
    const mensaje = e instanceof Error ? e.message.toLowerCase() : "";
    if (
      mensaje.includes("mac") ||
      mensaje.includes("password") ||
      mensaje.includes("invalid")
    ) {
      return {
        ok: false,
        error:
          "No se pudo abrir el .p12: verifica que la contraseña del certificado sea correcta.",
      };
    }
    return {
      ok: false,
      error:
        "No se pudo abrir el .p12: el archivo puede estar dañado o no ser un certificado de firma electrónica.",
    };
  }

  const certBags =
    p12.getBags({ bagType: forge.pki.oids.certBag })[
      forge.pki.oids.certBag
    ] ?? [];
  const certificado = certBags.find((b) => b.cert)?.cert;
  if (!certificado) {
    return {
      ok: false,
      error:
        "El archivo .p12 no contiene un certificado de firma electrónica legible.",
    };
  }

  const claves =
    p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
      forge.pki.oids.pkcs8ShroudedKeyBag
    ] ?? [];
  const clavesSimples =
    p12.getBags({ bagType: forge.pki.oids.keyBag })[
      forge.pki.oids.keyBag
    ] ?? [];
  if (claves.length + clavesSimples.length === 0) {
    return {
      ok: false,
      error:
        "El archivo .p12 no contiene la clave privada necesaria para firmar.",
    };
  }

  const atributosTitular = certificado.subject.attributes;
  const atributosEmisor = certificado.issuer.attributes;

  const titular =
    buscarAtributo(atributosTitular, ["commonname", "cn"]) ??
    buscarAtributo(atributosTitular, ["organizationname", "o"]);
  const emisor =
    buscarAtributo(atributosEmisor, ["organizationname", "o"]) ??
    buscarAtributo(atributosEmisor, ["commonname", "cn"]);

  let huella: string | null = null;
  try {
    const der = forge.asn1
      .toDer(forge.pki.certificateToAsn1(certificado))
      .getBytes();
    huella = createHash("sha256")
      .update(Buffer.from(der, "binary"))
      .digest("hex")
      .toUpperCase();
  } catch {
    huella = null;
  }

  return {
    ok: true,
    datos: {
      titular: titular?.slice(0, 200) ?? null,
      identificacion: detectarIdentificacion(atributosTitular),
      emisor: emisor?.slice(0, 200) ?? null,
      numeroSerie: certificado.serialNumber?.toUpperCase().slice(0, 120) ?? null,
      huellaSha256: huella,
      validoDesde: fechaValida(certificado.validity?.notBefore),
      validoHasta: fechaValida(certificado.validity?.notAfter),
    },
  };
}
