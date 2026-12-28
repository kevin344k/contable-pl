import {
  LayoutDashboard,
  Settings,
  Building2,
  Users,
  ShoppingCart,
  Contact,
  Ban,
  Truck,
  Receipt,
  BookOpen,
  Landmark,
  FileText,
  FileSpreadsheet,
  FileClock,
  BarChart3,
  PiggyBank,
  HandCoins,
  Wallet,
  Layers,
  IdCard,
  GraduationCap,
  PenLine,
  ShieldCheck,
  LifeBuoy,
  Calculator,
  type LucideIcon,
} from "lucide-react";

export type MenuItem = {
  label: string;
  slug: string;
  descripcion?: string;
  soloContador?: boolean;
  soloContabilidad?: boolean;
  href?: string;
};

export type MenuGroup = {
  label: string;
  icon: LucideIcon;
  slug?: string;
  descripcion?: string;
  soloContador?: boolean;
  soloContabilidad?: boolean;
  extra?: boolean;
  items?: MenuItem[];
};

/**
 * Estructura del menú lateral, calcada de la navegación de Contafácil.
 * `slug` es relativo a /empresa/{id}/.
 */
export const MENU: MenuGroup[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    slug: "dashboard",
    descripcion: "Resumen del mes, KPIs y vencimientos.",
  },
  {
    label: "Ventas",
    icon: ShoppingCart,
    items: [
      {
        label: "Ventas",
        slug: "ventas",
        descripcion: "Facturas y notas de venta emitidas.",
        soloContabilidad: true,
      },
      {
        label: "Clientes",
        slug: "clientes",
        descripcion: "Catálogo de clientes con identificación y datos de contacto.",
        soloContador: true,
      },
      {
        label: "Anulados",
        slug: "documentos-anulados",
        descripcion: "Comprobantes anulados y su justificación.",
        soloContador: true,
        soloContabilidad: true,
      },
    ],
  },
  {
    label: "Compras",
    icon: Truck,
    soloContabilidad: true,
    items: [
      { label: "Compras", slug: "compras", descripcion: "Facturas de compra y sustento tributario." },
      {
        label: "Proveedores",
        slug: "proveedores",
        descripcion: "Catálogo de proveedores, sustento y deducibilidad.",
        soloContador: true,
      },
    ],
  },
  {
    label: "Gastos",
    icon: Receipt,
    slug: "gastos",
    soloContabilidad: true,
    descripcion: "Gastos operativos, categorías y deducibilidad.",
  },
  {
    label: "Contabilidad",
    icon: BookOpen,
    soloContador: true,
    soloContabilidad: true,
    items: [
      { label: "Retenciones", slug: "contabilidad/retenciones", descripcion: "Retenciones de renta e IVA emitidas y recibidas." },
      { label: "Plan de cuentas", slug: "contabilidad/cuentas-contables", descripcion: "Catálogo de cuentas contables." },
      { label: "Centros de costo", slug: "contabilidad/centros-costos", descripcion: "Centros de costo para imputar movimientos." },
      { label: "Libro diario", slug: "contabilidad/libros-diarios", descripcion: "Asientos contables y su mayorización." },
      { label: "Asiento de cierre", slug: "contabilidad/asientos-cierre", descripcion: "Asientos de cierre del ejercicio." },
      { label: "Índices financ.", slug: "contabilidad/indicadores-financieros", descripcion: "Indicadores financieros configurables." },
      { label: "Generar diarios", slug: "contabilidad/generador-diarios", descripcion: "Generación automática de asientos desde ventas y compras." },
      { label: "ATS", slug: "contabilidad/anexo-transaccional", descripcion: "Anexo Transaccional Simplificado en XML." },
    ],
  },
  {
    label: "Comprobantes SRI",
    icon: FileText,
    slug: "comprobantes-sri",
    soloContabilidad: true,
    descripcion:
      "Bandeja de comprobantes electrónicos recibidos y emitidos: estado del SRI y flujo Recibido → Procesado → Contabilizado.",
  },
  {
    label: "Declaraciones SRI",
    icon: Landmark,
    slug: "declaraciones-sri",
    soloContador: true,
    soloContabilidad: true,
    descripcion: "Formularios 103 (Renta) y 104 (IVA), DIMM y sustitutivas.",
  },
  {
    label: "Nómina",
    icon: Users,
    soloContador: true,
    soloContabilidad: true,
    items: [
      { label: "Empleados", slug: "nomina/empleados", descripcion: "Ficha de empleados, cargas e ingresos." },
      { label: "Rol de pagos", slug: "nomina/roles", descripcion: "Roles de pago mensuales y su contabilización." },
      { label: "Préstamos / ant.", slug: "nomina/prestamos", descripcion: "Préstamos y anticipos a empleados." },
      { label: "Anticipos / Lotes", slug: "nomina/anticipos-lotes", descripcion: "Lotes de anticipos y su liquidación." },
      { label: "Liquidaciones", slug: "nomina/liquidaciones", descripcion: "Liquidaciones de préstamos y beneficios sociales." },
      { label: "Cargos", slug: "nomina/cargos", descripcion: "Cargos y sueldos base." },
      { label: "Departamentos", slug: "nomina/departamentos", descripcion: "Departamentos de la empresa." },
      { label: "Rubros", slug: "nomina/rubros", descripcion: "Rubros de ingreso y descuento con fórmulas." },
    ],
  },
  {
    label: "Firmador PDF",
    icon: PenLine,
    soloContador: true,
    items: [
      { label: "Firmar", slug: "firmador", descripcion: "Firma electrónica de documentos PDF con tu certificado." },
      { label: "Validar", slug: "firmador/validar", descripcion: "Validación de firmas electrónicas." },
    ],
  },
  {
    label: "Informes",
    icon: BarChart3,
    soloContabilidad: true,
    items: [
      { label: "Listado facturación", slug: "informes/listado-facturacion", descripcion: "Listado de facturación por periodo." },
      { label: "Listado compras", slug: "informes/listado-compras", descripcion: "Listado de compras por periodo." },
      { label: "Gastos deducibles", slug: "informes/gastos-deducibles", descripcion: "Gastos deducibles y no deducibles." },
      { label: "Balances", slug: "informes/balances", descripcion: "Balance general y estado de resultados." },
      { label: "Evol. patrimonio", slug: "informes/evolucion-patrimonio", descripcion: "Evolución del patrimonio." },
      { label: "Libros diarios", slug: "informes/libros-diarios", descripcion: "Libro diario consolidado." },
      { label: "Retención ventas", slug: "informes/retenciones-ventas", descripcion: "Retenciones aplicadas en ventas." },
      { label: "Retención compras", slug: "informes/retenciones-compras", descripcion: "Retenciones aplicadas en compras." },
    ],
  },
  {
    label: "Administración",
    icon: Settings,
    soloContador: true,
    items: [
      {
        label: "Parámetros",
        slug: "parametros-empresa",
        descripcion: "Datos de la empresa, régimen, logo y cuentas por defecto.",
      },
      {
        label: "Empresas",
        slug: "empresas",
        href: "/empresas",
        descripcion: "Empresas que administras y selector de empresa activa.",
      },
      {
        label: "Usuarios",
        slug: "usuarios",
        descripcion: "Usuarios con acceso a la empresa y sus roles.",
      },
    ],
  },
  {
    label: "Firma y acceso SRI",
    icon: ShieldCheck,
    slug: "firma-electronica",
    soloContador: true,
    descripcion:
      "Certificado .p12, credenciales de SRI en Línea y carga de comprobantes XML/CSV.",
  },
  {
    label: "Soporte",
    icon: LifeBuoy,
    slug: "soporte",
    descripcion: "Centro de ayuda, tutoriales y contacto con soporte.",
  },
  {
    label: "Facturador Electrónico",
    icon: Receipt,
    slug: "facturacion",
    extra: true,
    descripcion:
      "Facturador Electrónico by EasyContab: emisión de facturas SRI, RIDE y estado de autorización.",
  },
];

export const ICONOS_MODULO: Record<string, LucideIcon> = {
  facturacion: Receipt,
  "parametros-empresa": Settings,
  empresas: Building2,
  usuarios: Users,
  ventas: ShoppingCart,
  clientes: Contact,
  "documentos-anulados": Ban,
  compras: Truck,
  proveedores: Truck,
  gastos: Receipt,
  retenciones: FileText,
  "comprobantes-sri": FileText,
  "firma-electronica": ShieldCheck,
  "cuentas-contables": BookOpen,
  "centros-costos": Layers,
  "libros-diarios": BookOpen,
  "asientos-cierre": FileClock,
  "indicadores-financieros": Calculator,
  "generador-diarios": FileSpreadsheet,
  "anexo-transaccional": FileSpreadsheet,
  "declaraciones-sri": Landmark,
  empleados: IdCard,
  roles: Wallet,
  prestamos: HandCoins,
  "anticipos-lotes": HandCoins,
  liquidaciones: Wallet,
  cargos: GraduationCap,
  departamentos: Layers,
  rubros: PiggyBank,
  firmador: PenLine,
  validar: ShieldCheck,
  "listado-facturacion": BarChart3,
  "listado-compras": BarChart3,
  "gastos-deducibles": Receipt,
  balances: BookOpen,
  "evolucion-patrimonio": BarChart3,
  "retenciones-ventas": FileText,
  "retenciones-compras": FileText,
  soporte: LifeBuoy,
};

export function menuPlano() {
  const out: { grupo: string; item: MenuItem }[] = [];
  for (const g of MENU) {
    const soloContadorGrupo = Boolean(g.soloContador);
    const soloContabilidadGrupo = Boolean(g.soloContabilidad);
    if (g.slug && !g.items) {
      out.push({
        grupo: g.label,
        item: {
          label: g.label,
          slug: g.slug,
          descripcion: g.descripcion,
          soloContador: soloContadorGrupo,
          soloContabilidad: soloContabilidadGrupo,
        },
      });
    }
    for (const it of g.items ?? []) {
      out.push({
        grupo: g.label,
        item: {
          ...it,
          soloContador: soloContadorGrupo || Boolean(it.soloContador),
          soloContabilidad:
            soloContabilidadGrupo || Boolean(it.soloContabilidad),
        },
      });
    }
  }
  return out;
}

export function buscarArticulo(slug: string) {
  return menuPlano().find((x) => x.item.slug === slug);
}

/** Ruta absoluta dentro de una empresa. */
export function rutaEmpresa(empresaId: number, item: MenuItem) {
  if (item.href) return item.href;
  return `/empresa/${empresaId}/${item.slug}`;
}
