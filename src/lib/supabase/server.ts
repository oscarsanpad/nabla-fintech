// Conexión a Supabase EN EL SERVIDOR, actuando como el usuario que inició sesión
// (lee su sesión de las cookies). Las reglas RLS siguen aplicando.
import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./env";

export async function createSupabaseServerClient() {
  const { url, publishableKey } = getSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Desde un Server Component no se pueden escribir cookies; no pasa nada,
          // porque el proxy (src/proxy.ts) ya renueva la sesión en cada visita.
        }
      },
    },
  });
}
