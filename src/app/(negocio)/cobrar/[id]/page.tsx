import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireNegocio } from "@/lib/sesion";
import { expirarOrdenesVencidas } from "@/lib/ordenes";
import type { Orden, OrdenItem } from "@/lib/tipos";
import { OrdenQr } from "./orden-qr";

export const metadata: Metadata = { title: "Cobro · Nabla Pay" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OrdenPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-neutral-500">Cargando cobro…</p>}>
      <OrdenDetalle params={params} />
    </Suspense>
  );
}

async function OrdenDetalle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const { supabase } = await requireNegocio();
  await expirarOrdenesVencidas();

  const { data: orden } = await supabase
    .from("ordenes")
    .select("*")
    .eq("id", id)
    .maybeSingle<Orden>();
  if (!orden) notFound();

  const { data: items } = await supabase
    .from("orden_items")
    .select("*")
    .eq("orden_id", id)
    .order("nombre")
    .returns<OrdenItem[]>();

  return <OrdenQr orden={orden} items={items ?? []} />;
}
