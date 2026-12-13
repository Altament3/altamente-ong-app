import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// Dice si hay sesión iniciada y si es admin (para mostrar el botón "Panel")
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return NextResponse.json({
    logueado: !!user,
    esAdmin: user?.app_metadata?.role === "admin",
  });
}
