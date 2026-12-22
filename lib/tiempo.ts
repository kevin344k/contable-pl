/**
 * Fecha "actual" en la zona horaria de Ecuador (America/Guayaquil),
 * para que el mes contable no cambie por estar el servidor en UTC.
 */
export function ahoraEcuador() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const v = (t: string) =>
    Number(partes.find((p) => p.type === t)?.value ?? 0);

  return new Date(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"));
}
