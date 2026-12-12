// Conexión ADMINISTRADORA a Supabase con la clave SECRET.
// ⚠️ Ignora las reglas RLS: puede leer y escribir TODO. Por eso:
//   - solo se importa en código de servidor ("server-only" rompe la compilación
//     si algún componente del navegador intenta usarla), y
//   - solo se usa para lo que el usuario no debe poder hacer por sí mismo:
//     guardar el QR en la orden, marcarla pagada (webhook) o expirada.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "./env";

export function createSupabaseAdminClient() {
  const { url } = getSupabasePublicEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Falta la variable de entorno SUPABASE_SECRET_KEY (en .env.local o en Vercel).");
  }
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
