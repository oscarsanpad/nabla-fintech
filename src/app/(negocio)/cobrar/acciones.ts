"use server";
// Acción "Cobrar": corre en el SERVIDOR. El celular solo manda ids y cantidades;
// los precios y el total los calcula la base de datos (función crear_orden).
import { requireNegocio } from "@/lib/sesion";
import { crearOrdenConCobro, type ResultadoCobro } from "@/lib/ordenes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function cobrar(entrada: {
  items: { producto_id: string; cantidad: number }[];
  canal: string;
  nota: string;
  cobrado_por: string;
}): Promise<ResultadoCobro> {
  const { supabase, negocio } = await requireNegocio();

  // Validación del lado del servidor (nunca confiar en lo que manda el navegador).
  if (!Array.isArray(entrada.items) || entrada.items.length === 0 || entrada.items.length > 100) {
    return { ok: false, error: "Agrega al menos un producto." };
  }
  for (const it of entrada.items) {
    if (
      typeof it?.producto_id !== "string" ||
      !UUID.test(it.producto_id) ||
      !Number.isInteger(it.cantidad) ||
      it.cantidad < 1 ||
      it.cantidad > 999
    ) {
      return { ok: false, error: "La orden tiene un renglón inválido." };
    }
  }
  if (entrada.canal !== "mostrador" && entrada.canal !== "mesero") {
    return { ok: false, error: "Elige el canal: mostrador o mesero." };
  }
  const nota = String(entrada.nota ?? "").trim().slice(0, 100);
  const cobradoPor = String(entrada.cobrado_por ?? "").trim().slice(0, 60);

  return crearOrdenConCobro(supabase, negocio.nombre, {
    items: entrada.items.map(({ producto_id, cantidad }) => ({ producto_id, cantidad })),
    canal: entrada.canal,
    nota: nota || undefined,
    cobrado_por: cobradoPor || undefined,
  });
}
