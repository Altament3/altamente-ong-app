import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Páginas que se ven sin iniciar sesión (o que tienen su propio control).
// Para estas NO se consulta a Supabase, así cargan rápido aunque la conexión sea lenta.
function esRutaPublica(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/recuperar" ||
    pathname === "/nueva-contrasena" ||
    pathname === "/info" || // información para socios (también sirve si no pueden entrar)
    pathname.startsWith("/admin") || // /admin tiene su propio control de acceso
    pathname.startsWith("/api/cron") || // tiene su propia clave (CRON_SECRET)
    pathname.startsWith("/api/auth") || // login, recuperar y contraseña nueva (sin sesión)
    pathname === "/manifest.json" ||
    pathname.startsWith("/icon-") ||
    pathname.startsWith("/apple-touch-icon") ||
    pathname.startsWith("/favicon")
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (esRutaPublica(pathname)) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (pathname.startsWith("/api")) {
      return NextResponse.json(
        { error: "No autorizado. Iniciá sesión para continuar." },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  // No pasa por acá: archivos internos de Next y cualquier imagen
  matcher: [
    "/((?!_next/static|_next/image|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico)$).*)",
  ],
};
