/**
 * Crea (o actualiza) un usuario real y lo vincula a una empresa.
 *
 * Uso local:
 *   npx tsx prisma/crear-usuario.ts \
 *     --nombres "María López" --identificacion "0990000002" \
 *     --correo "maria@despacho.ec" --clave "MiClaveSegura123" \
 *     --empresa "MI EMPRESA S.A." --ruc "0990000000001" --rol CONTADOR
 *
 * En el VPS:
 *   docker compose run --rm migrate npx tsx prisma/crear-usuario.ts ...
 *
 * --rol CONTADOR (por defecto): administra la empresa.
 * --rol CLIENTE: solo lectura de esa empresa (el RUC debe existir ya).
 */
import { PrismaClient, Rol } from "@prisma/client";
import bcrypt from "bcryptjs";
import { provisionarPlanCuentas } from "../lib/catalogo-cuentas";

const prisma = new PrismaClient();

function arg(nombre: string, defecto?: string) {
  const i = process.argv.indexOf(`--${nombre}`);
  if (i === -1) return defecto;
  return process.argv[i + 1] ?? defecto;
}

async function main() {
  const nombres = arg("nombres");
  const identificacion = arg("identificacion");
  const correo = arg("correo")?.toLowerCase().trim();
  const clave = arg("clave");
  const razonSocial = arg("empresa");
  const ruc = arg("ruc");
  const rolArg = (arg("rol") ?? "CONTADOR").toUpperCase();
  const rol: Rol = rolArg === "CLIENTE" ? Rol.CLIENTE : Rol.CONTADOR;

  if (!nombres || !identificacion || !correo || !clave || !razonSocial || !ruc) {
    console.error(
      "Faltan argumentos. Requeridos: --nombres --identificacion --correo --clave --empresa --ruc [--rol CONTADOR|CLIENTE]",
    );
    process.exit(1);
  }

  if (clave.length < 8) {
    console.error("La clave debe tener al menos 8 caracteres.");
    process.exit(1);
  }

  let empresa = await prisma.empresa.findUnique({ where: { identificacion: ruc } });

  if (!empresa) {
    if (rol === Rol.CLIENTE) {
      console.error(`No existe una empresa con RUC ${ruc}. Créala primero con un usuario CONTADOR.`);
      process.exit(1);
    }
    empresa = await prisma.empresa.create({
      data: {
        identificacion: ruc,
        razonSocial,
        nombreComercial: razonSocial,
        regimen: "GENERAL",
      },
    });
    console.log(`Empresa creada: ${empresa.razonSocial} (id ${empresa.id})`);
  } else {
    console.log(`Empresa existente: ${empresa.razonSocial} (id ${empresa.id})`);
  }

  // Garantiza que toda empresa tenga el catálogo SCVS y sus cuentas por defecto
  // (idempotente: no duplica ni pisa cambios si ya existen).
  const plan = await provisionarPlanCuentas(empresa.id);
  if (plan.cuentas > 0 || plan.parametros > 0) {
    console.log(
      `Plan de cuentas SCVS: +${plan.cuentas} cuentas, +${plan.parametros} cuentas por defecto`,
    );
  }

  const claveHash = await bcrypt.hash(clave, 10);
  const usuario = await prisma.usuario.upsert({
    where: { correo },
    update: { nombres, identificacion, claveHash, activo: true },
    create: { nombres, identificacion, correo, claveHash },
  });
  console.log(`Usuario: ${usuario.nombres} <${usuario.correo}> (id ${usuario.id})`);

  await prisma.membresia.upsert({
    where: { usuarioId_empresaId: { usuarioId: usuario.id, empresaId: empresa.id } },
    update: { rol },
    create: { usuarioId: usuario.id, empresaId: empresa.id, rol },
  });
  console.log(`Membresía ${rol} en ${empresa.razonSocial} lista.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
