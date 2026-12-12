// Conexión a Supabase DESDE EL NAVEGADOR (solo para iniciar sesión).
// Usa la clave publishable; lo que puede leer/escribir lo limitan las reglas RLS.
import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./env";

export function createSupabaseBrowserClient() {
  const { url, publishableKey } = getSupabasePublicEnv();
  return createBrowserClient(url, publishableKey);
}
