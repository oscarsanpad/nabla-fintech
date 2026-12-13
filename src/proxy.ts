// Proxy (antes llamado "middleware"): corre ANTES de cada página.
// 1) Renueva la sesión de Supabase (escribe cookies nuevas si el token venció).
// 2) Primera capa de protección: sin sesión → /login. (Cada página y ruta
//    vuelve a comprobar la sesión por su cuenta: segunda capa.)
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Rutas que solo puede ver un negocio con sesión iniciada.
const RUTAS_PROTEGIDAS = ["/cobrar", "/catalogo", "/panel", "/api/ordenes"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // getClaims() valida la firma del token de sesión (no basta con leer la cookie).
  const { data } = await supabase.auth.getClaims();
  const conSesion = Boolean(data?.claims?.sub);

  const { pathname } = request.nextUrl;
  const esProtegida = RUTAS_PROTEGIDAS.some((r) => pathname === r || pathname.startsWith(`${r}/`));

  if (!conSesion && esProtegida) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (conSesion && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/cobrar";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // No corre en archivos estáticos, ni en el webhook de pey (pey no tiene sesión),
  // ni en /ticket (página pública para el cliente; no usa sesión).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/webhooks|ticket/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
