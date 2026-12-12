"use server";
// Acciones del catálogo: corren en el SERVIDOR aunque se llamen desde el celular.
import { requireNegocio } from "@/lib/sesion";
import { PRECIO_MAXIMO_CENTAVOS, pesosTextoACentavos } from "@/lib/dinero";
import type { Producto } from "@/lib/tipos";

type Resultado = { ok: true; producto: Producto } | { ok: false; error: string };

const COLUMNAS = "id, negocio_id, nombre, precio_centavos, activo";

type Validacion = { error: string } | { nombre: string; centavos: number };

function validar(nombre: string, precioTexto: string): Validacion {
  const limpio = String(nombre ?? "").trim();
  if (limpio.length < 1 || limpio.length > 80) {
    return { error: "El nombre debe tener entre 1 y 80 caracteres." };
  }
  const centavos = pesosTextoACentavos(String(precioTexto ?? ""));
  if (centavos === null) {
    return { error: "Precio inválido. Usa números con hasta 2 decimales, ej. 45.00 o 0.05." };
  }
  if (centavos < 1) return { error: "El precio mínimo es $0.01." };
  if (centavos > PRECIO_MAXIMO_CENTAVOS) return { error: "El precio es demasiado alto." };
  return { nombre: limpio, centavos };
}

/** Crea un producto nuevo (activo). */
export async function crearProducto(nombre: string, precioTexto: string): Promise<Resultado> {
  const { supabase, negocio } = await requireNegocio();
  const v = validar(nombre, precioTexto);
  if ("error" in v) return { ok: false, error: v.error };

  const { data, error } = await supabase
    .from("productos")
    .insert({ negocio_id: negocio.id, nombre: v.nombre, precio_centavos: v.centavos, activo: true })
    .select(COLUMNAS)
    .single<Producto>();

  if (error || !data) return { ok: false, error: error?.message ?? "No se pudo guardar." };
  return { ok: true, producto: data };
}

/** Cambia nombre y precio de un producto existente. */
export async function editarProducto(
  id: string,
  nombre: string,
  precioTexto: string,
): Promise<Resultado> {
  const { supabase } = await requireNegocio();
  const v = validar(nombre, precioTexto);
  if ("error" in v) return { ok: false, error: v.error };

  // RLS garantiza que solo se puede editar un producto del propio negocio.
  const { data, error } = await supabase
    .from("productos")
    .update({ nombre: v.nombre, precio_centavos: v.centavos })
    .eq("id", id)
    .select(COLUMNAS)
    .single<Producto>();

  if (error || !data) return { ok: false, error: error?.message ?? "No se pudo guardar." };
  return { ok: true, producto: data };
}

/** Activa o desactiva un producto (desactivado = no aparece en "Cobrar"). */
export async function cambiarActivo(id: string, activo: boolean): Promise<Resultado> {
  const { supabase } = await requireNegocio();
  const { data, error } = await supabase
    .from("productos")
    .update({ activo })
    .eq("id", id)
    .select(COLUMNAS)
    .single<Producto>();

  if (error || !data) return { ok: false, error: error?.message ?? "No se pudo guardar." };
  return { ok: true, producto: data };
}
