import { PrismaClient, Rol, EstadoDocumento } from "@prisma/client";
import bcrypt from "bcryptjs";
import { provisionarPlanCuentas } from "../lib/catalogo-cuentas";
import { SUSTENTO_TRIBUTARIO_DEFECTO } from "../lib/datos-tributarios";

const prisma = new PrismaClient();

/** PRNG determinista para que el demo siempre se vea igual. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const rand = rng(20261221);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const money = (n: number) => Math.round(n * 100) / 100;
const IVA = 0.15;

const CLIENTES = [
  "DISTRIBUIDORA EL SOL S.A.",
  "FERRETERÍA CENTRAL CÍA. LTDA.",
  "ALMACENES DEL PACÍFICO S.A.",
  "CONSTRUCTORA GUAYAQUIL CÍA. LTDA.",
  "SUPERMERCADOS LA ECONOMÍA S.A.",
  "IMPORTADORA ANDINA S.A.",
  "TEXTILES MANABÍ CÍA. LTDA.",
  "AGRÍCOLA SAN JOSÉ S.A.",
  "SERVICIOS LOGÍSTICOS ECUADOR S.A.",
  "COMERCIALIZADORA DEL SUR CÍA. LTDA.",
];

const PROVEEDORES = [
  "PROVEEDORA NACIONAL S.A.",
  "INSUMOS INDUSTRIALES CÍA. LTDA.",
  "TRANSPORTES RÁPIDOS DEL ECUADOR S.A.",
  "PAPELERÍA Y OFICINA S.A.",
  "ENERGÍA Y SERVICIOS PÚBLICOS CÍA. LTDA.",
  "SEGURIDAD INTEGRAL S.A.",
  "TECNOLOGÍA APLICADA S.A.",
  "ARRENDADORA INMOBILIARIA S.A.",
];

const CONCEPTOS_GASTO = [
  ["Arriendo de oficina", "Arrendamiento"],
  ["Servicios básicos", "Servicios"],
  ["Internet y telefonía", "Servicios"],
  ["Combustible", "Transporte"],
  ["Mantenimiento de vehículos", "Transporte"],
  ["Suministros de oficina", "Suministros"],
  ["Honorarios contables", "Honorarios"],
  ["Publicidad digital", "Marketing"],
];

/** Clave de acceso demo de 49 dígitos numéricos, única por empresa y número. */
function claveAccesoDemo(empresaId: number, n: number) {
  return `${empresaId}${String(n).padStart(8, "0")}`.padStart(49, "0");
}

/** Convierte un nombre en slug ASCII para correos demo válidos. */
function slugCorreo(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

async function crearEmpresa(data: {
  identificacion: string;
  razonSocial: string;
  nombreComercial: string;
  seed: number;
}) {
  const empresa = await prisma.empresa.create({
    data: {
      identificacion: data.identificacion,
      razonSocial: data.razonSocial,
      nombreComercial: data.nombreComercial,
      regimen: "GENERAL",
      obligadoContabilidad: true,
      agenteRetencion: true,
      direccion: "Av. 9 de Octubre y Malecón, Guayaquil",
      telefono: "04 256 7890",
      correo: `contacto@${slugCorreo(data.nombreComercial)}.com.ec`,
    },
  });

  // Plan de cuentas oficial SCVS + cuentas por defecto para el generador de asientos
  // + catálogo base de tipos de retención (SRI).
  await provisionarPlanCuentas(empresa.id);

  const tiposRetencion = await prisma.tipoRetencion.findMany({
    where: { empresaId: empresa.id },
    select: { id: true, codigo: true, porcentaje: true },
  });
  const tipoRetencion = (codigo: string) =>
    tiposRetencion.find((t) => t.codigo === codigo) ?? null;
  const retBienes = tipoRetencion("343"); // otras retenciones 1% (ventas)
  const retServicios = tipoRetencion("344"); // otras retenciones 2% (compras)
  const retIva30 = tipoRetencion("725"); // IVA 30% (sin casillero en el catálogo actual)

  const clientes = await Promise.all(
    CLIENTES.slice(0, 8).map((nombre, i) =>
      prisma.cliente.create({
        data: {
          empresaId: empresa.id,
          identificacion: `09${data.seed}${String(i).padStart(3, "0")}001`,
          razonSocial: nombre,
          correo: `compras${i + 1}@${slugCorreo(nombre.split(" ")[0])}.com.ec`,
          telefono: `09${8 + i}${String(1000000 + i * 137).slice(0, 7)}`,
          direccion: `Guayaquil, sector ${i + 1}`,
        },
      }),
    ),
  );

  const proveedores = await Promise.all(
    PROVEEDORES.map((nombre, i) =>
      prisma.proveedor.create({
        data: {
          empresaId: empresa.id,
          identificacion: `17${data.seed}${String(i).padStart(3, "0")}001`,
          razonSocial: nombre,
          correo: `ventas${i + 1}@${slugCorreo(nombre.split(" ")[0])}.com.ec`,
          telefono: `04 2${String(500000 + i * 911).slice(0, 6)}`,
          sustento: SUSTENTO_TRIBUTARIO_DEFECTO,
          deducible: true,
          tipoContribuyente:
            i % 4 === 0
              ? "RIMPE_EMPRENDEDOR"
              : i % 3 === 0
                ? "PERSONA_NATURAL"
                : "SOCIEDAD",
          retencionFuenteId: i % 2 === 0 ? (retServicios?.id ?? null) : null,
        },
      }),
    ),
  );

  const hoy = new Date("2026-12-21T12:00:00-05:00");
  let nVenta = 1;
  let nCompra = 1;

  // 24 meses: todo 2025 + enero..diciembre 2026
  for (let mesesAtras = 23; mesesAtras >= 0; mesesAtras--) {
    const ref = new Date(hoy.getFullYear(), hoy.getMonth() - mesesAtras, 1);
    const anio = ref.getFullYear();
    const mes = ref.getMonth();
    const esActual = anio === 2026 && mes === 11;

    const factorCrecimiento = 0.75 + ((23 - mesesAtras) / 23) * 0.55;
    const nVentas = Math.round((4 + rand() * 5) * factorCrecimiento);
    const nCompras = Math.round((3 + rand() * 4) * factorCrecimiento);

    for (let i = 0; i < nVentas; i++) {
      const dia = 1 + Math.floor(rand() * (esActual ? 20 : 27));
      const fecha = new Date(anio, mes, dia, 10, 0, 0);
      const subtotal = money(250 + rand() * 3800);
      const iva = money(subtotal * IVA);
      const conRetencion = rand() > 0.45;
      const retRenta = conRetencion ? money(subtotal * 0.01) : 0;
      const retIva = conRetencion ? money(iva * 0.3) : 0;

      await prisma.venta.create({
        data: {
          empresaId: empresa.id,
          clienteId: pick(clientes).id,
          numeroComprobante: `001-001-${String(nVenta++).padStart(9, "0")}`,
          tipoComprobante: "FACTURA",
          fecha,
          subtotal,
          iva,
          total: money(subtotal + iva),
          retRenta,
          retIva,
          retRentaTipoId: conRetencion ? (retBienes?.id ?? null) : null,
          retRentaPct: conRetencion ? (retBienes?.porcentaje ?? null) : null,
          retIvaTipoId: conRetencion ? (retIva30?.id ?? null) : null,
          retIvaPct: conRetencion ? (retIva30?.porcentaje ?? null) : null,
          estado:
            esActual && rand() > 0.7
              ? EstadoDocumento.PENDIENTE
              : EstadoDocumento.CONTABILIZADA,
        },
      });
    }

    for (let i = 0; i < nCompras; i++) {
      const dia = 1 + Math.floor(rand() * (esActual ? 20 : 27));
      const fecha = new Date(anio, mes, dia, 15, 0, 0);
      const subtotal = money(180 + rand() * 4200);
      const iva = money(subtotal * IVA);
      const conRetencion = rand() > 0.5;

      await prisma.compra.create({
        data: {
          empresaId: empresa.id,
          proveedorId: pick(proveedores).id,
          numeroComprobante: `002-001-${String(nCompra++).padStart(9, "0")}`,
          tipoComprobante: "FACTURA",
          sustento: SUSTENTO_TRIBUTARIO_DEFECTO,
          fecha,
          subtotal,
          iva,
          total: money(subtotal + iva),
          retRenta: conRetencion ? money(subtotal * 0.02) : 0,
          retIva: conRetencion ? money(iva * 0.3) : 0,
          retRentaTipoId: conRetencion ? (retServicios?.id ?? null) : null,
          retRentaPct: conRetencion ? (retServicios?.porcentaje ?? null) : null,
          retIvaTipoId: conRetencion ? (retIva30?.id ?? null) : null,
          retIvaPct: conRetencion ? (retIva30?.porcentaje ?? null) : null,
          deducible: true,
          estado:
            esActual && rand() > 0.75
              ? EstadoDocumento.PENDIENTE
              : EstadoDocumento.CONTABILIZADA,
        },
      });
    }

    for (let i = 0; i < 2; i++) {
      const [concepto, categoria] = pick(CONCEPTOS_GASTO);
      const subtotal = money(40 + rand() * 900);
      const iva = money(subtotal * IVA);
      await prisma.gasto.create({
        data: {
          empresaId: empresa.id,
          fecha: new Date(anio, mes, 5 + Math.floor(rand() * 20), 12, 0, 0),
          concepto,
          categoria,
          subtotal,
          iva,
          total: money(subtotal + iva),
          deducible: true,
          estado: EstadoDocumento.CONTABILIZADA,
        },
      });
    }
  }

  // Bandeja demo de comprobantes electrónicos del SRI (R4): mezcla de
  // recibidos/emitidos, tipos, una nota de crédito con documento relacionado
  // y una factura anulada. Todos en fase RECIBIDO y sin consumir el PRNG para
  // no alterar los datos demo anteriores.
  const docsDemo: {
    direccion: "RECIBIDO" | "EMITIDO";
    tipo:
      | "FACTURA"
      | "NOTA_CREDITO"
      | "COMPROBANTE_RETENCION"
      | "GUIA_REMISION";
    numero: string;
    fecha: Date;
    base: number;
    iva: number;
    total: number;
    estado: "AUTORIZADO" | "ANULADO";
    relacionado?: string;
    tercero: { razonSocial: string; identificacion: string };
  }[] = [
    {
      direccion: "RECIBIDO",
      tipo: "FACTURA",
      numero: "002-001-000000901",
      fecha: new Date(2026, 10, 5, 10, 0, 0),
      base: 1200,
      iva: 180,
      total: 1380,
      estado: "AUTORIZADO",
      tercero: proveedores[0],
    },
    {
      direccion: "RECIBIDO",
      tipo: "FACTURA",
      numero: "002-001-000000902",
      fecha: new Date(2026, 10, 18, 10, 0, 0),
      base: 850.5,
      iva: 127.58,
      total: 978.08,
      estado: "AUTORIZADO",
      tercero: proveedores[1],
    },
    {
      direccion: "RECIBIDO",
      tipo: "NOTA_CREDITO",
      numero: "002-001-000000903",
      fecha: new Date(2026, 10, 20, 10, 0, 0),
      base: 200,
      iva: 30,
      total: 230,
      estado: "AUTORIZADO",
      relacionado: "002-001-000000901",
      tercero: proveedores[0],
    },
    {
      direccion: "RECIBIDO",
      tipo: "COMPROBANTE_RETENCION",
      numero: "002-001-000000904",
      fecha: new Date(2026, 10, 22, 10, 0, 0),
      base: 500,
      iva: 0,
      total: 10,
      estado: "AUTORIZADO",
      tercero: proveedores[2],
    },
    {
      direccion: "RECIBIDO",
      tipo: "GUIA_REMISION",
      numero: "002-001-000000905",
      fecha: new Date(2026, 10, 25, 10, 0, 0),
      base: 0,
      iva: 0,
      total: 0,
      estado: "AUTORIZADO",
      tercero: proveedores[3],
    },
    {
      direccion: "RECIBIDO",
      tipo: "FACTURA",
      numero: "002-001-000000906",
      fecha: new Date(2026, 10, 26, 10, 0, 0),
      base: 400,
      iva: 60,
      total: 460,
      estado: "ANULADO",
      tercero: proveedores[4],
    },
    {
      direccion: "EMITIDO",
      tipo: "FACTURA",
      numero: "001-001-000000901",
      fecha: new Date(2026, 10, 7, 10, 0, 0),
      base: 1500,
      iva: 225,
      total: 1725,
      estado: "AUTORIZADO",
      tercero: clientes[0],
    },
    {
      direccion: "EMITIDO",
      tipo: "FACTURA",
      numero: "001-001-000000902",
      fecha: new Date(2026, 10, 15, 10, 0, 0),
      base: 640,
      iva: 96,
      total: 736,
      estado: "AUTORIZADO",
      tercero: clientes[1],
    },
    {
      direccion: "EMITIDO",
      tipo: "NOTA_CREDITO",
      numero: "001-001-000000903",
      fecha: new Date(2026, 10, 21, 10, 0, 0),
      base: 150,
      iva: 22.5,
      total: 172.5,
      estado: "AUTORIZADO",
      relacionado: "001-001-000000901",
      tercero: clientes[0],
    },
    {
      direccion: "EMITIDO",
      tipo: "COMPROBANTE_RETENCION",
      numero: "001-001-000000904",
      fecha: new Date(2026, 10, 23, 10, 0, 0),
      base: 500,
      iva: 0,
      total: 10,
      estado: "AUTORIZADO",
      tercero: proveedores[5],
    },
  ];

  let nDoc = 1;
  for (const doc of docsDemo) {
    const recibe = doc.direccion === "RECIBIDO";
    await prisma.comprobanteSri.create({
      data: {
        empresaId: empresa.id,
        direccion: doc.direccion,
        tipo: doc.tipo,
        claveAcceso: claveAccesoDemo(empresa.id * 100 + data.seed, nDoc++),
        numero: doc.numero,
        fechaEmision: doc.fecha,
        rucEmisor: recibe ? doc.tercero.identificacion : data.identificacion,
        razonSocialEmisor: recibe ? doc.tercero.razonSocial : data.razonSocial,
        rucReceptor: recibe ? data.identificacion : doc.tercero.identificacion,
        razonSocialReceptor: recibe ? data.razonSocial : doc.tercero.razonSocial,
        baseImponible: doc.base,
        iva: doc.iva,
        total: doc.total,
        estadoSri: doc.estado,
        fase: "RECIBIDO",
        documentoRelacionado: doc.relacionado ?? null,
        xml: null,
      },
    });
  }

  return empresa;
}

async function main() {
  console.log("Limpiando datos…");
  await prisma.certificadoEmpresa.deleteMany();
  await prisma.comprobanteSri.deleteMany();
  await prisma.asientoDetalle.deleteMany();
  await prisma.asiento.deleteMany();
  await prisma.centroCosto.deleteMany();
  await prisma.gasto.deleteMany();
  await prisma.venta.deleteMany();
  await prisma.compra.deleteMany();
  await prisma.cliente.deleteMany();
  await prisma.proveedor.deleteMany();
  await prisma.membresia.deleteMany();
  await prisma.tipoRetencion.deleteMany();
  await prisma.parametroCuenta.deleteMany();
  await prisma.cuentaContable.deleteMany();
  await prisma.empresa.deleteMany();
  await prisma.usuario.deleteMany();

  const claveHash = await bcrypt.hash("demo1234", 10);

  const contadora = await prisma.usuario.create({
    data: {
      identificacion: "0990000002",
      nombres: "María Fernanda López",
      correo: "contadora@demo.ec",
      claveHash,
    },
  });

  const clienteDemo = await prisma.usuario.create({
    data: {
      identificacion: "0990000003",
      nombres: "Carlos Andrade",
      correo: "cliente@demo.ec",
      claveHash,
    },
  });

  console.log("Creando empresas y movimientos…");
  const andina = await crearEmpresa({
    identificacion: "0990000000001",
    razonSocial: "COMERCIAL ANDINA DEMO S.A.",
    nombreComercial: "ANDINA DEMO",
    seed: 9001,
  });

  const pacifico = await crearEmpresa({
    identificacion: "0990000000002",
    razonSocial: "SERVICIOS PACÍFICO CÍA. LTDA.",
    nombreComercial: "PACÍFICO",
    seed: 9002,
  });

  await prisma.membresia.createMany({
    data: [
      { usuarioId: contadora.id, empresaId: andina.id, rol: Rol.CONTADOR },
      { usuarioId: contadora.id, empresaId: pacifico.id, rol: Rol.CONTADOR },
      { usuarioId: clienteDemo.id, empresaId: andina.id, rol: Rol.CLIENTE },
    ],
  });

  const [v, c, g, cc, pc, tr, cs] = await Promise.all([
    prisma.venta.count(),
    prisma.compra.count(),
    prisma.gasto.count(),
    prisma.cuentaContable.count(),
    prisma.parametroCuenta.count(),
    prisma.tipoRetencion.count(),
    prisma.comprobanteSri.count(),
  ]);

  console.log(
    `Listo: 2 empresas, 2 usuarios, ${cc} cuentas contables, ${pc} cuentas por defecto, ${tr} tipos de retención, ${v} ventas, ${c} compras, ${g} gastos, ${cs} comprobantes SRI.`,
  );
  console.log("Contadora → contadora@demo.ec / demo1234");
  console.log("Cliente   → cliente@demo.ec   / demo1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
