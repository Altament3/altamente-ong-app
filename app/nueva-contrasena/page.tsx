"use client";

import { useEffect, useState, FormEvent, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";

type Estado = "verificando" | "listo" | "invalido";

function NuevaContrasenaForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [estado, setEstado] = useState<Estado>("verificando");
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // El enlace del email trae un código que se cambia por una sesión temporal
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const code = searchParams.get("code");
    const tokenHash = searchParams.get("token_hash");

    async function verificar() {
      // Enlace con token_hash: funciona aunque se abra en otro navegador o dispositivo
      if (tokenHash) {
        const { error: err } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: "recovery",
        });
        return setEstado(err ? "invalido" : "listo");
      }
      if (code) {
        const { error: err } = await supabase.auth.exchangeCodeForSession(code);
        if (!err) return setEstado("listo");
      }
      // Por si la sesión ya se creó sola al abrir el enlace
      const { data } = await supabase.auth.getSession();
      setEstado(data.session ? "listo" : "invalido");
    }
    verificar();
  }, [searchParams]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (clave.length < 8) {
      setError("La contraseña tiene que tener al menos 8 caracteres.");
      return;
    }
    if (clave !== repetir) {
      setError("Las dos contraseñas no coinciden.");
      return;
    }

    setGuardando(true);
    const supabase = createSupabaseBrowserClient();
    const { data, error: err } = await supabase.auth.updateUser({ password: clave });
    setGuardando(false);

    if (err) {
      setError(
        err.message.toLowerCase().includes("different")
          ? "La contraseña nueva tiene que ser distinta de la anterior."
          : "No pudimos guardar la contraseña. Probá de nuevo o pedí otro enlace."
      );
      return;
    }

    const esAdmin = data.user?.app_metadata?.role === "admin";
    router.push(esAdmin ? "/admin/dashboard" : "/catalogo");
    router.refresh();
  }

  if (estado === "verificando") {
    return <p className="text-center text-neutral-500 mt-6">Verificando el enlace…</p>;
  }

  if (estado === "invalido") {
    return (
      <div className="text-center mt-6 space-y-3">
        <p className="text-neutral-700">El enlace venció o ya se usó.</p>
        <Link href="/recuperar" className="inline-block text-emerald-700 font-medium">
          Pedir un enlace nuevo
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 mt-6">
      <div>
        <label className="text-sm text-neutral-600">Contraseña nueva</label>
        <input
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className="w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2"
        />
        <p className="text-xs text-neutral-400 mt-1">Al menos 8 caracteres.</p>
      </div>
      <div>
        <label className="text-sm text-neutral-600">Repetí la contraseña</label>
        <input
          type="password"
          required
          autoComplete="new-password"
          value={repetir}
          onChange={(e) => setRepetir(e.target.value)}
          className="w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2"
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={guardando}
        className="w-full py-3 rounded-xl bg-emerald-600 text-white font-medium disabled:opacity-50"
      >
        {guardando ? "Guardando..." : "Guardar contraseña"}
      </button>
    </form>
  );
}

export default function NuevaContrasenaPage() {
  return (
    <main className="max-w-sm mx-auto px-4 py-16">
      <div className="flex justify-center mb-8">
        <img src="/icon-512.png" alt="Logo" width={96} height={96} className="rounded-2xl" />
      </div>
      <h1 className="text-xl font-bold text-neutral-900 text-center">Crear contraseña nueva</h1>
      <Suspense>
        <NuevaContrasenaForm />
      </Suspense>
    </main>
  );
}
