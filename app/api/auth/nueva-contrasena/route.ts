import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// Valida el enlace del email y guarda la contraseña nueva, todo desde el servidor
export async function POST(request: Request) {
  const { token_hash, code, password } = (await request.json().catch(() => ({}))) as {
    token_hash?: string;
    code?: string;
    password?: string;
  };

  if (!password || password.length < 8) {
    return NextResponse.json(
      { error: "La contraseña tiene que tener al menos 8 caracteres." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();

  // 1. Validar el enlace (inicia una sesión temporal)
  if (token_hash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type: "recovery" });
    if (error) {
      return NextResponse.json({ error: "enlace_invalido" }, { status: 400 });
    }
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.json({ error: "enlace_invalido" }, { status: 400 });
    }
  } else {
    return NextResponse.json({ error: "enlace_invalido" }, { status: 400 });
  }

  // 2. Guardar la contraseña nueva
  const { data, error } = await supabase.auth.updateUser({ password });
  if (error) {
    return NextResponse.json(
      {
        error: error.message.toLowerCase().includes("different")
          ? "La contraseña nueva tiene que ser distinta de la anterior."
          : "No pudimos guardar la contraseña. Probá de nuevo o pedí otro enlace.",
      },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, esAdmin: data.user?.app_metadata?.role === "admin" });
}
