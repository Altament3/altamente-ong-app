import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// Dice si hay sesión, si es admin, y los datos guardados de la socia
// (para mostrar "Panel" y completar solo el checkout)
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const meta = user?.user_metadata ?? {};
  return NextResponse.json({
    logueado: !!user,
    esAdmin: user?.app_metadata?.role === "admin",
    perfil: user
      ? {
          nombre: meta.nombre ?? "",
          telefono: meta.telefono ?? "",
          telegram: meta.telegram ?? "",
          email: user.email ?? "",
        }
      : null,
  });
}
