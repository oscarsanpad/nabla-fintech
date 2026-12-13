// Conexión a Supabase SIN sesión (rol "anon") desde el servidor.
// Usa solo la clave publishable: con ella NO se puede leer ninguna tabla;
// únicamente se puede ejecutar la función ticket_publico(token).
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "./env";

export function createSupabasePublicClient() {
  const { url, publishableKey } = getSupabasePublicEnv();
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
