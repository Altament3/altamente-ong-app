import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// Pide el email de recuperación desde el servidor
export async function POST(request: Request) {
  const { email } = (await request.json().catch(() => ({}))) as { email?: string };
  if (!email) {
    return NextResponse.json({ error: "Escribí tu email" }, { status: 400 });
  }

  const origen = new URL(request.url).origin;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${origen}/nueva-contrasena`,
  });

  if (error) {
    return NextResponse.json(
      {
        error:
          error.status === 429
            ? "Pediste muchos enlaces seguidos. Esperá unos minutos y probá de nuevo."
            : "No pudimos enviar el enlace. Revisá el email y probá de nuevo.",
      },
      { status: error.status === 429 ? 429 : 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
