// Catálogos tributarios para comprobantes y proveedores.
// Archivo seguro para cliente y servidor: no importa Prisma ni módulos server-only.

/**
 * Sustento tributario del comprobante según el catálogo del SRI usado por
 * Contafácil (listado de 14 opciones enviado por la contadora). Se guarda en
 * `Proveedor.sustento` y `Compra.sustento` la etiqueta completa.
 */
export const SUSTENTOS_TRIBUTARIOS = [
  {
    codigo: "01",
    descripcion:
      "Crédito Tributario Para Declaraciones De IVA (Servicios Y Bienes Distintos De Inventarios Y Activos Fijos)",
  },
  {
    codigo: "02",
    descripcion:
      "Costo o Gasto Para Declaración De Ir (Servicios Y Bienes Distintos De Inventarios Y Activos Fijos)",
  },
  {
    codigo: "03",
    descripcion: "Activo Fijo - Crédito Tributario Para Declaraciones De IVA",
  },
  {
    codigo: "04",
    descripcion: "Activo Fijo - Costo O Gasto Para Declaración De Ir",
  },
  {
    codigo: "05",
    descripcion:
      "Liquidación Gastos De Viaje, Hospedaje Y Alimentación Gastos Ir (A Nombre De Empleados Y No De La Empresa)",
  },
  {
    codigo: "06",
    descripcion: "Inventario - Crédito Tributario Para Declaraciones De IVA",
  },
  {
    codigo: "07",
    descripcion: "Inventario - Costos O Gastos Para Declaración De Ir",
  },
  {
    codigo: "08",
    descripcion: "Valor Pagado Para Solicitar Reembolso De Gasto (Intermediario)",
  },
  {
    codigo: "09",
    descripcion: "Reembolso Por Siniestros",
  },
  {
    codigo: "10",
    descripcion: "Distribución De Dividendos, Beneficios, Utilidades",
  },
  {
    codigo: "11",
    descripcion: "Convenio De Débito O Recaudación Para Ifis",
  },
  {
    codigo: "12",
    descripcion: "Impuestos Y Retenciones Presuntivos",
  },
  {
    codigo: "13",
    descripcion:
      "Valores Reconocidos Por Entidades Del Sector Público A Favor De Sujetos Pasivos",
  },
  {
    codigo: "14",
    descripcion:
      "Valores Facturados Por Socios A Operadoras De Transporte (Que No Constituyen Gastos De Dicha Operadora)",
  },
] as const;

export type SustentoTributario = (typeof SUSTENTOS_TRIBUTARIOS)[number];

/** Etiqueta completa que se muestra y guarda: «01 - Crédito Tributario ...». */
export function etiquetaSustento(s: SustentoTributario) {
  return `${s.codigo} - ${s.descripcion}`;
}

export const SUSTENTO_TRIBUTARIO_DEFECTO = etiquetaSustento(
  SUSTENTOS_TRIBUTARIOS[0],
);

/**
 * Normaliza valores guardados por versiones anteriores (por ejemplo el
 * antiguo «01 - Crédito tributario») a la etiqueta actual del catálogo.
 */
export function normalizarSustento(valor: string | null | undefined): string {
  const limpio = (valor ?? "").trim();
  if (!limpio) return "";
  const exacto = SUSTENTOS_TRIBUTARIOS.find(
    (s) => etiquetaSustento(s).toLowerCase() === limpio.toLowerCase(),
  );
  if (exacto) return etiquetaSustento(exacto);
  const codigo = limpio.match(/^(\d{2})(?:\b|[\s-])/)?.[1];
  if (codigo) {
    const porCodigo = SUSTENTOS_TRIBUTARIOS.find((s) => s.codigo === codigo);
    if (porCodigo) return etiquetaSustento(porCodigo);
  }
  return limpio;
}

/** Verifica si el valor (ya normalizado) es una etiqueta del catálogo. */
export function esSustentoCatalogo(valor: string | null | undefined) {
  const limpio = (valor ?? "").trim();
  return SUSTENTOS_TRIBUTARIOS.some(
    (s) => etiquetaSustento(s).toLowerCase() === limpio.toLowerCase(),
  );
}

/** Opciones para los selectores; conserva un valor histórico desconocido. */
export function opcionesSustentoTributario(valorActual?: string | null) {
  const opciones = SUSTENTOS_TRIBUTARIOS.map((s) => ({
    valor: etiquetaSustento(s),
    etiqueta: etiquetaSustento(s),
  }));
  const actual = normalizarSustento(valorActual);
  if (actual && !opciones.some((o) => o.valor === actual)) {
    opciones.push({ valor: actual, etiqueta: actual });
  }
  return opciones;
}

/** Tipos de contribuyente para los datos tributarios del proveedor. */
export const TIPOS_CONTRIBUYENTE = [
  { valor: "PERSONA_NATURAL", etiqueta: "Persona Natural" },
  { valor: "SOCIEDAD", etiqueta: "Sociedad" },
  { valor: "RIMPE_NEGOCIO_POPULAR", etiqueta: "RIMPE - Negocio Popular" },
  { valor: "RIMPE_EMPRENDEDOR", etiqueta: "RIMPE - Emprendedor" },
  { valor: "ENTIDAD_PUBLICA", etiqueta: "Entidad del Sector Público" },
  {
    valor: "ORGANIZACION_SIN_FINES_LUCRO",
    etiqueta: "Organización Sin Fines de Lucro",
  },
  { valor: "EXTRANJERO", etiqueta: "Extranjero / No Residente" },
  { valor: "OTRO", etiqueta: "Otro" },
] as const;

export type TipoContribuyenteValor =
  (typeof TIPOS_CONTRIBUYENTE)[number]["valor"];

export const TIPOS_CONTRIBUYENTE_VALORES = TIPOS_CONTRIBUYENTE.map(
  (t) => t.valor,
) as [TipoContribuyenteValor, ...TipoContribuyenteValor[]];

export function tipoContribuyenteLabel(valor: string | null | undefined) {
  if (!valor) return "—";
  return (
    TIPOS_CONTRIBUYENTE.find((t) => t.valor === valor)?.etiqueta ?? valor
  );
}

/** Datos públicos de un contribuyente devueltos por la consulta del SRI. */
export type DatosSri = {
  ruc: string;
  razonSocial: string;
  nombreComercial: string | null;
  estado: string;
  tipoContribuyenteSri: string;
  tipoContribuyente: TipoContribuyenteValor | null;
  regimen: string;
  actividadEconomica: string | null;
  direccion: string | null;
  obligadoLlevarContabilidad: boolean;
  agenteRetencion: boolean;
  contribuyenteEspecial: boolean;
  fechaInicioActividades: string | null;
};

function normalizarTexto(valor: string | null | undefined) {
  return (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

/**
 * Traduce el tipo de contribuyente/régimen que devuelve el SRI al catálogo
 * interno del proveedor. Si el régimen es RIMPE se prioriza esa categoría.
 */
export function tipoContribuyenteDesdeSri(
  tipoSri: string | null | undefined,
  regimenSri?: string | null,
): TipoContribuyenteValor | null {
  const tipo = normalizarTexto(tipoSri);
  const regimen = normalizarTexto(regimenSri);
  const texto = `${regimen} ${tipo}`;

  if (texto.includes("RIMPE")) {
    if (texto.includes("POPULAR") || texto.includes("NEGOCIO")) {
      return "RIMPE_NEGOCIO_POPULAR";
    }
    if (texto.includes("EMPRENDEDOR")) return "RIMPE_EMPRENDEDOR";
  }

  if (!tipo && !regimen) return null;
  if (tipo.includes("PERSONA NATURAL")) return "PERSONA_NATURAL";
  if (tipo.includes("SOCIEDAD")) return "SOCIEDAD";
  if (tipo.includes("PUBLIC")) return "ENTIDAD_PUBLICA";
  if (
    tipo.includes("SIN FINES") ||
    tipo.includes("FUNDACION") ||
    tipo.includes("ASOCIACION") ||
    tipo.includes("ORGANIZACION")
  ) {
    return "ORGANIZACION_SIN_FINES_LUCRO";
  }
  if (
    tipo.includes("EXTRANJERO") ||
    tipo.includes("EXTERIOR") ||
    tipo.includes("NO RESIDENTE")
  ) {
    return "EXTRANJERO";
  }
  return tipo ? "OTRO" : null;
}
