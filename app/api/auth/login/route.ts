import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// El login se hace desde el servidor: el celular solo habla con nuestra web.
// Así funciona aunque Safari tenga activado "Ocultar dirección IP".
export async function POST(request: Request) {
  const { email, password } = (await request.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };
  if (!email || !password) {
    return NextResponse.json({ error: "Completá email y contraseña" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    return NextResponse.json({ error: "Email o contraseña incorrectos" }, { status: 401 });
  }

  return NextResponse.json({ ok: true, esAdmin: data.user.app_metadata?.role === "admin" });
}
