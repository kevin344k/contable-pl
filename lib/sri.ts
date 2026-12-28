import { MESES_LARGOS } from "./format";

/**
 * Calendario de vencimientos del SRI (Ecuador).
 *
 * Las declaraciones mensuales (103 Renta, 104 IVA, ATS) vencen el mes
 * siguiente al declarado, según el 9.º dígito del RUC:
 *   1-2 → 10 · 3-4 → 12 · 5-6 → 14 · 7-8 → 16 · 9-0 → 18
 */
const DIA_POR_DIGITO = [18, 10, 10, 12, 12, 14, 14, 16, 16, 18];

export type Semaforo = "ok" | "alerta" | "vencido";

function diaVencimiento(ruc: string) {
  const limpio = ruc.replace(/\D/g, "");
  const digito = Number(limpio.charAt(8) || "0");
  return DIA_POR_DIGITO[digito] ?? 10;
}

function semaforoPorDias(diasRestantes: number): Semaforo {
  return diasRestantes < 0
    ? "vencido"
    : diasRestantes <= 5
      ? "alerta"
      : "ok";
}

/**
 * Vencimiento del SRI para un período mensual concreto (mes 1–12). El plazo
 * cae en el mes siguiente según el 9.º dígito del RUC.
 */
export function vencimientoParaPeriodo(
  ruc: string,
  anio: number,
  mes: number,
  hoy = new Date(),
) {
  const dia = diaVencimiento(ruc);
  const vence = new Date(anio, mes, dia);
  const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const diasRestantes = Math.round(
    (vence.getTime() - inicioHoy.getTime()) / 86_400_000,
  );

  return {
    vence,
    diasRestantes,
    semaforo: semaforoPorDias(diasRestantes),
    periodo: `${MESES_LARGOS[mes - 1]} ${anio}`,
  };
}

export function vencimientoSRI(ruc: string, hoy = new Date()) {
  // Periodo que se declara = mes anterior
  const ref = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const base = vencimientoParaPeriodo(
    ruc,
    ref.getFullYear(),
    ref.getMonth() + 1,
    hoy,
  );

  return {
    ...base,
    formularios: [
      { codigo: "104", etiqueta: "IVA" },
      { codigo: "103", etiqueta: "Renta" },
      { codigo: "ATS", etiqueta: "Anexo" },
    ],
  };
}
