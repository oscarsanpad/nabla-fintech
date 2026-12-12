// GET /api/ordenes/[id] — estado actual de una orden (la pantalla del QR lo
// consulta cada pocos segundos). Requiere sesión; RLS limita al propio negocio.
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { expirarOrdenesVencidas } from "@/lib/ordenes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, ctx: RouteContext<"/api/ordenes/[id]">) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "No encontrada" }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return Response.json({ error: "No autorizado" }, { status: 401 });

  // Antes de responder, marca como expiradas las órdenes cuyo QR ya venció.
  await expirarOrdenesVencidas();

  const { data, error } = await supabase
    .from("ordenes")
    .select("id, estado, pagada_en, expira_en")
    .eq("id", id)
    .maybeSingle();

  if (error) return Response.json({ error: "Error leyendo la orden" }, { status: 500 });
  if (!data) return Response.json({ error: "No encontrada" }, { status: 404 });

  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
