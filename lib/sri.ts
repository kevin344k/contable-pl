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

export function vencimientoSRI(ruc: string, hoy = new Date()) {
  const limpio = ruc.replace(/\D/g, "");
  const digito = Number(limpio.charAt(8) || "0");
  const dia = DIA_POR_DIGITO[digito] ?? 10;

  // Periodo que se declara = mes anterior
  const ref = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const vence = new Date(ref.getFullYear(), ref.getMonth() + 1, dia);

  const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const diasRestantes = Math.round(
    (vence.getTime() - inicioHoy.getTime()) / 86_400_000,
  );

  const semaforo: Semaforo =
    diasRestantes < 0 ? "vencido" : diasRestantes <= 5 ? "alerta" : "ok";

  return {
    vence,
    diasRestantes,
    semaforo,
    periodo: `${MESES_LARGOS[ref.getMonth()]} ${ref.getFullYear()}`,
    formularios: [
      { codigo: "104", etiqueta: "IVA" },
      { codigo: "103", etiqueta: "Renta" },
      { codigo: "ATS", etiqueta: "Anexo" },
    ],
  };
}
