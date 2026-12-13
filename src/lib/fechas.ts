// Fechas en la zona horaria de Ciudad de México, sin importar en qué zona
// esté el servidor (Vercel usa UTC).
export const ZONA_CDMX = "America/Mexico_City";

/** Partes de la fecha/hora actuales en CDMX + su desfase ("-06:00"). */
function partesCdmx(fecha: Date) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONA_CDMX,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZoneName: "longOffset",
  }).formatToParts(fecha);
  const get = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  // "GMT-06:00" → "-06:00" ("GMT" solo, si el desfase fuera 0)
  const offset = get("timeZoneName").replace("GMT", "") || "+00:00";
  return { y: Number(get("year")), m: Number(get("month")), d: Number(get("day")), offset };
}

/**
 * Instante (ISO) de la medianoche en CDMX de hace `diasAtras` días.
 * diasAtras = 0 → hoy a las 00:00 en CDMX.
 */
export function inicioDelDiaCdmx(diasAtras = 0, ahora = new Date()): string {
  const { y, m, d, offset } = partesCdmx(ahora);
  const dia = new Date(Date.UTC(y, m - 1, d - diasAtras));
  const yyyy = dia.getUTCFullYear();
  const mm = String(dia.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dia.getUTCDate()).padStart(2, "0");
  return new Date(`${yyyy}-${mm}-${dd}T00:00:00${offset}`).toISOString();
}

/** "13 dic, 14:05" en hora de CDMX. */
export function fechaHoraCortaCdmx(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    timeZone: ZONA_CDMX,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
