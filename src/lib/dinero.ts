// Utilidades de dinero. Regla del proyecto: todo se guarda en CENTAVOS ENTEROS.
// Se usan en el servidor y en el navegador (no contienen nada secreto).

/** Precio máximo de un producto: $1,000,000.00 */
export const PRECIO_MAXIMO_CENTAVOS = 100_000_000;

/**
 * Convierte lo que escribe el usuario ("45", "45.5", "0.05", "1,250.00")
 * a centavos enteros, SIN pasar por decimales de punto flotante.
 * Devuelve null si el texto no es un precio válido.
 */
export function pesosTextoACentavos(texto: string): number | null {
  const limpio = texto.trim().replace(/[$\s,]/g, "");
  const m = /^(\d{1,7})(?:\.(\d{0,2}))?$/.exec(limpio);
  if (!m) return null;
  const pesos = Number(m[1]);
  const centavos = Number((m[2] ?? "").padEnd(2, "0"));
  return pesos * 100 + centavos;
}

/** 4550 → "$45.50" (formato de México). */
export function formatoPesos(centavos: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

/** 4550 → "45.50" (para rellenar un campo de texto al editar). */
export function centavosATexto(centavos: number): string {
  const pesos = Math.floor(centavos / 100);
  const resto = String(centavos % 100).padStart(2, "0");
  return `${pesos}.${resto}`;
}

/**
 * Para la API de pey, que pide el monto en PESOS (número).
 * 1 → 0.01, 4550 → 45.5. Dividir un entero entre 100 da el número decimal
 * más cercano, que JSON escribe correctamente ("0.01", "45.5").
 */
export function centavosAPesosNumero(centavos: number): number {
  return centavos / 100;
}

/** Monto en pesos que llega de pey (ej. 0.01) → centavos enteros (1). */
export function pesosNumeroACentavos(pesos: number): number {
  return Math.round(pesos * 100);
}
