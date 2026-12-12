import type { Metadata } from "next";
import { Suspense } from "react";
import { requireNegocio } from "@/lib/sesion";
import type { Producto } from "@/lib/tipos";
import { CatalogoCliente } from "./catalogo-cliente";

export const metadata: Metadata = { title: "Catálogo · Nabla Pay" };

// Next.js 16 (Cache Components): lo que lee la sesión va dentro de <Suspense>.
export default function CatalogoPage() {
  return (
    <Suspense fallback={<p className="p-6 text-center text-neutral-500">Cargando catálogo…</p>}>
      <Catalogo />
    </Suspense>
  );
}

async function Catalogo() {
  const { supabase, negocio } = await requireNegocio();
  const { data, error } = await supabase
    .from("productos")
    .select("id, negocio_id, nombre, precio_centavos, activo")
    .order("activo", { ascending: false })
    .order("nombre");

  if (error) {
    return <p className="p-6 text-red-700">No se pudo cargar el catálogo: {error.message}</p>;
  }

  return <CatalogoCliente negocioNombre={negocio.nombre} productosIniciales={(data ?? []) as Producto[]} />;
}
