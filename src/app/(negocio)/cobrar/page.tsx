import type { Metadata } from "next";
import { Suspense } from "react";
import { requireNegocio } from "@/lib/sesion";
import type { Producto } from "@/lib/tipos";
import { CobrarCliente } from "./cobrar-cliente";

export const metadata: Metadata = { title: "Cobrar · Nabla Pay" };

export default function CobrarPage() {
  return (
    <Suspense fallback={<p className="p-6 text-center text-neutral-500">Cargando productos…</p>}>
      <Cobrar />
    </Suspense>
  );
}

async function Cobrar() {
  const { supabase } = await requireNegocio();
  const { data, error } = await supabase
    .from("productos")
    .select("id, negocio_id, nombre, precio_centavos, activo")
    .eq("activo", true)
    .order("nombre");

  if (error) {
    return <p className="p-6 text-red-700">No se pudieron cargar los productos: {error.message}</p>;
  }

  return <CobrarCliente productos={(data ?? []) as Producto[]} />;
}
