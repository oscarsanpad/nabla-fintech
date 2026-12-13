"use server";
// Acción "Cobrar": corre en el SERVIDOR. El celular solo manda ids y cantidades;
// los precios y el total los calcula la base de datos (función crear_orden).
import { requireNegocio } from "@/lib/sesion";
import { crearOrdenConCobro, type ResultadoCobro } from "@/lib/ordenes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Largos máximos (iguales a las restricciones de la tabla ordenes en schema.sql).
// (Sin "export": un archivo "use server" solo puede exportar funciones async.)
const NOTA_MAX = 100;
const COBRADO_POR_MAX = 60;

// Límite de uso: máximo de cobros por negocio dentro de la ventana de tiempo.
const LIMITE_COBROS = 10;
const VENTANA_SEGUNDOS = 60;

export async function cobrar(entrada: {
  items: { producto_id: string; cantidad: number }[];
  canal: string;
  nota: string;
  cobrado_por: string;
}): Promise<ResultadoCobro> {
  const { supabase, negocio } = await requireNegocio();

  // Límite de uso: se cuentan en la base las órdenes de este negocio creadas en
  // el último minuto (funciona aunque Vercel use varios servidores a la vez).
  const desde = new Date(Date.now() - VENTANA_SEGUNDOS * 1000).toISOString();
  const { count, error: errConteo } = await supabase
    .from("ordenes")
    .select("id", { count: "exact", head: true })
    .eq("negocio_id", negocio.id)
    .gte("creada_en", desde);
  if (errConteo) {
    console.error("[cobrar] no se pudo revisar el límite de uso", errConteo);
    return { ok: false, error: "No se pudo crear el cobro. Intenta de nuevo." };
  }
  if ((count ?? 0) >= LIMITE_COBROS) {
    return {
      ok: false,
      error: `Llegaste al límite de ${LIMITE_COBROS} cobros por minuto. Espera un momento e intenta de nuevo.`,
    };
  }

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
  if (typeof entrada.nota !== "string" || typeof entrada.cobrado_por !== "string") {
    return { ok: false, error: "Datos inválidos." };
  }
  const nota = entrada.nota.trim();
  const cobradoPor = entrada.cobrado_por.trim();
  if (nota.length > NOTA_MAX) {
    return { ok: false, error: `La nota puede tener máximo ${NOTA_MAX} caracteres.` };
  }
  if (cobradoPor.length > COBRADO_POR_MAX) {
    return { ok: false, error: `"Cobrado por" puede tener máximo ${COBRADO_POR_MAX} caracteres.` };
  }

  return crearOrdenConCobro(supabase, negocio.nombre, {
    items: entrada.items.map(({ producto_id, cantidad }) => ({ producto_id, cantidad })),
    canal: entrada.canal,
    nota: nota || undefined,
    cobrado_por: cobradoPor || undefined,
  });
}
