"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";
import {
  TIPO_CUENTA_LABEL,
  TIPOS_CONTABLES,
  USOS_CUENTA,
  definicionCuentaPorDefecto,
  siguienteCodigoHijo,
  type UsoCuentaValor,
} from "@/lib/cuentas";
import { ampliarCatalogoScvs } from "@/lib/catalogo-cuentas";

export type EstadoCuentaFormulario = { error?: string; ok?: boolean; codigo?: string };
export type ResultadoAccionCuenta = { error?: string };
export type EstadoCuentasPorDefecto = { error?: string; ok?: boolean };

function rutaPlan(empresaId: number) {
  return `/empresa/${empresaId}/contabilidad/cuentas-contables`;
}

function etiquetasUsos(usos: UsoCuentaValor[]) {
  return usos
    .map((u) => definicionCuentaPorDefecto(u)?.etiqueta ?? u)
    .join(", ");
}

const nuevaCuentaSchema = z.object({
  padreId: z.coerce
    .number({ error: "Selecciona la cuenta padre." })
    .int()
    .positive("Selecciona la cuenta padre."),
  codigo: z.string().trim().optional().default(""),
  nombre: z
    .string()
    .trim()
    .min(2, "Ingresa el nombre de la cuenta (mínimo 2 caracteres).")
    .max(220, "El nombre es demasiado largo (máximo 220 caracteres)."),
});

const editarCuentaSchema = z.object({
  id: z.coerce.number().int().positive(),
  nombre: z
    .string()
    .trim()
    .min(2, "Ingresa el nombre de la cuenta (mínimo 2 caracteres).")
    .max(220, "El nombre es demasiado largo (máximo 220 caracteres)."),
});

/**
 * Crea una subcuenta propia (no SCVS) bajo una cuenta existente. Hereda tipo,
 * naturaleza y sección del padre; si el padre era imputable pasa a agrupación.
 * El código debe continuar la numeración del padre sin saltar cuentas.
 */
export async function crearCuentaAction(
  empresaId: number,
  _prev: EstadoCuentaFormulario,
  formData: FormData,
): Promise<EstadoCuentaFormulario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar el plan de cuentas." };
  }

  const parsed = nuevaCuentaSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }
  const d = parsed.data;
  const imputableSolicitado =
    formData.get("imputable") === "on" || formData.get("imputable") === "true";

  const padre = await prisma.cuentaContable.findFirst({
    where: { id: d.padreId, empresaId },
  });
  if (!padre) {
    return { error: "La cuenta padre no pertenece a esta empresa." };
  }
  if (!padre.activa) {
    return {
      error: `La cuenta padre ${padre.codigo} está inactiva. Actívala para agregar subcuentas.`,
    };
  }

  const cuentas = await prisma.cuentaContable.findMany({
    where: { empresaId },
    select: { id: true, codigo: true, nombre: true, padreId: true },
  });

  let codigo = d.codigo;
  if (!codigo) {
    const codigosHijos = cuentas
      .filter((c) => c.padreId === padre.id)
      .map((c) => c.codigo);
    codigo = siguienteCodigoHijo(padre.codigo, codigosHijos);
  }

  if (!/^\d+$/.test(codigo)) {
    return { error: "El código debe contener solo dígitos, sin puntos ni espacios." };
  }
  if (codigo.length > 20) {
    return { error: "El código es demasiado largo (máximo 20 dígitos)." };
  }
  if (!codigo.startsWith(padre.codigo) || codigo.length <= padre.codigo.length) {
    return {
      error: `El código debe comenzar con ${padre.codigo} y tener al menos un dígito adicional.`,
    };
  }
  if (cuentas.some((c) => c.codigo === codigo)) {
    return { error: `Ya existe una cuenta con el código ${codigo}.` };
  }

  const descendiente = cuentas.find(
    (c) => c.codigo.length > codigo.length && c.codigo.startsWith(codigo),
  );
  if (descendiente) {
    return {
      error: `El código ${codigo} es prefijo de cuentas existentes (por ejemplo ${descendiente.codigo}). Crea la cuenta bajo su cuenta padre.`,
    };
  }

  let prefijo: { codigo: string; nombre: string } | null = null;
  for (const c of cuentas) {
    if (c.codigo.length < codigo.length && codigo.startsWith(c.codigo)) {
      if (!prefijo || c.codigo.length > prefijo.codigo.length) prefijo = c;
    }
  }
  if (prefijo && prefijo.codigo !== padre.codigo) {
    return {
      error: `El código ${codigo} depende de ${prefijo.codigo} (${prefijo.nombre}), no de ${padre.codigo}. Elige esa cuenta como padre.`,
    };
  }

  const imputable =
    imputableSolicitado && TIPOS_CONTABLES.includes(padre.tipo);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.cuentaContable.create({
        data: {
          empresaId,
          codigo,
          nombre: d.nombre,
          tipo: padre.tipo,
          naturaleza: padre.naturaleza,
          seccion: padre.seccion,
          nivel: padre.nivel + 1,
          padreId: padre.id,
          imputable,
          activa: true,
          esBase: false,
        },
      });
      if (padre.imputable) {
        await tx.cuentaContable.update({
          where: { id: padre.id },
          data: { imputable: false },
        });
      }
    });
  } catch {
    return {
      error: `No se pudo crear la cuenta ${codigo}. Verifica que el código no exista.`,
    };
  }

  revalidatePath(rutaPlan(empresaId));
  return { ok: true, codigo };
}

/** Edita el nombre y, si es una cuenta hoja contable, su condición de imputable. */
export async function editarCuentaAction(
  empresaId: number,
  _prev: EstadoCuentaFormulario,
  formData: FormData,
): Promise<EstadoCuentaFormulario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar el plan de cuentas." };
  }

  const parsed = editarCuentaSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }

  const cuenta = await prisma.cuentaContable.findFirst({
    where: { id: parsed.data.id, empresaId },
    include: { _count: { select: { hijas: true } } },
  });
  if (!cuenta) {
    return { error: "La cuenta no existe en esta empresa." };
  }

  const puedeSerImputable =
    cuenta._count.hijas === 0 && TIPOS_CONTABLES.includes(cuenta.tipo);
  const imputable = puedeSerImputable
    ? formData.get("imputable") === "on" || formData.get("imputable") === "true"
    : false;

  if (cuenta.imputable && !imputable) {
    const usos = await prisma.parametroCuenta.findMany({
      where: { empresaId, cuentaId: cuenta.id },
      select: { uso: true },
    });
    if (usos.length > 0) {
      return {
        error: `No puedes marcarla como agrupación: está asignada como ${etiquetasUsos(
          usos.map((u) => u.uso as UsoCuentaValor),
        )}. Cámbiala primero en «Cuentas por defecto».`,
      };
    }
  }

  await prisma.cuentaContable.update({
    where: { id: cuenta.id },
    data: { nombre: parsed.data.nombre, imputable },
  });

  revalidatePath(rutaPlan(empresaId));
  return { ok: true, codigo: cuenta.codigo };
}

/** Activa o desactiva una cuenta respetando jerarquía y cuentas por defecto. */
export async function cambiarEstadoCuentaAction(
  empresaId: number,
  id: number,
  activa: boolean,
): Promise<ResultadoAccionCuenta> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar el plan de cuentas." };
  }

  const cuenta = await prisma.cuentaContable.findFirst({
    where: { id, empresaId },
    select: { id: true, codigo: true, activa: true, padreId: true },
  });
  if (!cuenta) {
    return { error: "La cuenta no existe en esta empresa." };
  }
  if (cuenta.activa === activa) return {};

  if (!activa) {
    const hijasActivas = await prisma.cuentaContable.count({
      where: { empresaId, padreId: cuenta.id, activa: true },
    });
    if (hijasActivas > 0) {
      return {
        error: `No se puede desactivar ${cuenta.codigo}: tiene ${hijasActivas} subcuenta(s) activa(s). Desactívalas primero.`,
      };
    }
    const usos = await prisma.parametroCuenta.findMany({
      where: { empresaId, cuentaId: cuenta.id },
      select: { uso: true },
    });
    if (usos.length > 0) {
      return {
        error: `No se puede desactivar ${cuenta.codigo}: está asignada como ${etiquetasUsos(
          usos.map((u) => u.uso as UsoCuentaValor),
        )}. Cámbiala en «Cuentas por defecto».`,
      };
    }
  } else if (cuenta.padreId) {
    const padre = await prisma.cuentaContable.findFirst({
      where: { id: cuenta.padreId, empresaId },
      select: { codigo: true, activa: true },
    });
    if (padre && !padre.activa) {
      return { error: `Activa primero la cuenta padre ${padre.codigo}.` };
    }
  }

  await prisma.cuentaContable.update({
    where: { id: cuenta.id },
    data: { activa },
  });
  revalidatePath(rutaPlan(empresaId));
  return {};
}

/** Elimina una cuenta propia sin subcuentas ni asignaciones por defecto. */
export async function eliminarCuentaAction(
  empresaId: number,
  id: number,
): Promise<ResultadoAccionCuenta> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar el plan de cuentas." };
  }

  const cuenta = await prisma.cuentaContable.findFirst({
    where: { id, empresaId },
    include: { _count: { select: { hijas: true } } },
  });
  if (!cuenta) {
    return { error: "La cuenta no existe en esta empresa." };
  }
  if (cuenta.esBase) {
    return {
      error: "Las cuentas del catálogo SCVS no se eliminan. Puedes desactivarlas.",
    };
  }
  if (cuenta._count.hijas > 0) {
    return {
      error: "No se puede eliminar: tiene subcuentas. Elimínalas primero o desactiva la cuenta.",
    };
  }
  const usos = await prisma.parametroCuenta.findMany({
    where: { empresaId, cuentaId: cuenta.id },
    select: { uso: true },
  });
  if (usos.length > 0) {
    return {
      error: `No se puede eliminar: está asignada como ${etiquetasUsos(
        usos.map((u) => u.uso as UsoCuentaValor),
      )}. Cámbiala en «Cuentas por defecto».`,
    };
  }

  try {
    await prisma.cuentaContable.deleteMany({
      where: { id: cuenta.id, empresaId },
    });
  } catch {
    return {
      error: "No se pudo eliminar la cuenta porque está siendo utilizada.",
    };
  }

  revalidatePath(rutaPlan(empresaId));
  return {};
}

/** Guarda el mapeo de cuentas por defecto (parámetros) de la empresa. */
export async function guardarCuentasPorDefectoAction(
  empresaId: number,
  _prev: EstadoCuentasPorDefecto,
  formData: FormData,
): Promise<EstadoCuentasPorDefecto> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar las cuentas por defecto." };
  }

  const seleccion = new Map<UsoCuentaValor, number | null>();
  for (const uso of USOS_CUENTA) {
    const raw = String(formData.get(uso) ?? "").trim();
    if (raw === "") {
      seleccion.set(uso, null);
      continue;
    }
    if (!/^\d+$/.test(raw)) {
      return { error: "Selección inválida en las cuentas por defecto." };
    }
    seleccion.set(uso, Number(raw));
  }

  const ids = [
    ...new Set(
      [...seleccion.values()].filter((v): v is number => v !== null),
    ),
  ];
  const cuentas = await prisma.cuentaContable.findMany({
    where: { empresaId, id: { in: ids } },
    select: {
      id: true,
      codigo: true,
      tipo: true,
      imputable: true,
      activa: true,
    },
  });
  const porId = new Map(cuentas.map((c) => [c.id, c]));

  for (const [uso, cuentaId] of seleccion) {
    if (cuentaId === null) continue;
    const def = definicionCuentaPorDefecto(uso);
    if (!def) continue;
    const cuenta = porId.get(cuentaId);
    if (!cuenta) {
      return {
        error: `La cuenta seleccionada para «${def.etiqueta}» no pertenece a esta empresa.`,
      };
    }
    if (!cuenta.activa) {
      return { error: `La cuenta ${cuenta.codigo} (${def.etiqueta}) está inactiva.` };
    }
    if (!cuenta.imputable) {
      return {
        error: `La cuenta ${cuenta.codigo} no es de movimiento; elige una subcuenta imputable para «${def.etiqueta}».`,
      };
    }
    if (!def.tipos.includes(cuenta.tipo)) {
      return {
        error: `La cuenta ${cuenta.codigo} no es del tipo adecuado para «${def.etiqueta}» (${def.tipos
          .map((t) => TIPO_CUENTA_LABEL[t])
          .join(" o ")}).`,
      };
    }
  }

  await prisma.$transaction(
    USOS_CUENTA.map((uso) => {
      const cuentaId = seleccion.get(uso) ?? null;
      if (cuentaId === null) {
        return prisma.parametroCuenta.deleteMany({
          where: { empresaId, uso },
        });
      }
      return prisma.parametroCuenta.upsert({
        where: { empresaId_uso: { empresaId, uso } },
        create: { empresaId, uso, cuentaId },
        update: { cuentaId },
      });
    }),
  );

  revalidatePath(rutaPlan(empresaId));
  return { ok: true };
}

export type ResultadoPlantillaCuentas = {
  error?: string;
  ok?: boolean;
  cuentasCreadas?: number;
};

/**
 * Amplía el plan de cuentas de la empresa al catálogo SCVS completo agregando
 * solo las cuentas base que aún no existen. Conserva cuentas propias, nombres
 * editados, estados y cuentas por defecto. Solo contador.
 */
export async function ampliarPlanCompletoAction(
  empresaId: number,
): Promise<ResultadoPlantillaCuentas> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede modificar el plan de cuentas.",
    };
  }

  try {
    const r = await prisma.$transaction(async (tx) => {
      const empresa = await tx.empresa.findUnique({
        where: { id: empresaId },
        select: { planCuentas: true },
      });
      if (!empresa) throw new Error("La empresa no existe.");
      if (empresa.planCuentas === "COMPLETO_SCVS") {
        return { yaCompleto: true, creadas: 0 };
      }
      const creadas = await ampliarCatalogoScvs(empresaId, tx);
      await tx.empresa.update({
        where: { id: empresaId },
        data: { planCuentas: "COMPLETO_SCVS" },
      });
      return { yaCompleto: false, creadas };
    });
    if (r.yaCompleto) {
      return { error: "La empresa ya usa el catálogo SCVS completo." };
    }
    revalidatePath(rutaPlan(empresaId));
    return { ok: true, cuentasCreadas: r.creadas };
  } catch (e) {
    console.error("ampliarPlanCompletoAction", e);
    return {
      error: "No se pudo ampliar el plan de cuentas. Intenta nuevamente.",
    };
  }
}
