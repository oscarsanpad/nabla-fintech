// Segunda capa de protección: cada pantalla/acción del negocio llama a
// requireNegocio(). Si no hay sesión válida, manda a /login.
import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type NegocioActual = { id: string; nombre: string };

/** Devuelve la conexión del usuario y su negocio, o redirige a /login. */
export async function requireNegocio() {
  // Next.js 16: marca que lo que sigue depende de cada visita (la sesión usa la
  // hora actual para revisar si el token venció), así no intenta pre-generarlo.
  await connection();
  const supabase = await createSupabaseServerClient();

  // getClaims() verifica la firma del token (no confía ciegamente en la cookie).
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/login");

  // Gracias a RLS, esta consulta solo puede devolver el negocio del usuario.
  const { data: negocio, error } = await supabase
    .from("negocios")
    .select("id, nombre")
    .maybeSingle<NegocioActual>();

  if (error) throw new Error(`No se pudo leer el negocio: ${error.message}`);
  if (!negocio) {
    throw new Error(
      "Este usuario no tiene negocio. ¿Ejecutaste supabase/schema.sql en Supabase?",
    );
  }

  return { supabase, negocio };
}
