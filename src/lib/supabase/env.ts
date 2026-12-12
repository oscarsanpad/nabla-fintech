// Variables PÚBLICAS de Supabase (las que empiezan con NEXT_PUBLIC_).
// Es seguro que lleguen al navegador: la protección real son las reglas RLS.
// Se escriben literalmente (process.env.NEXT_PUBLIC_...) porque Next.js las
// reemplaza por su valor al compilar.
export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (en .env.local o en Vercel).",
    );
  }
  return { url, publishableKey };
}
