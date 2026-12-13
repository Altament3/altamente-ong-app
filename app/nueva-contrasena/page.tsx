"use client";

import { useState, FormEvent, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { fetchConLimite, MENSAJE_SIN_RESPUESTA } from "@/lib/fetch-con-limite";

function NuevaContrasenaForm() {
  const searchParams = useSearchParams();
  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");

  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enlaceInvalido, setEnlaceInvalido] = useState(!tokenHash && !code);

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
    try {
      // Todo pasa por nuestro servidor (funciona con "Ocultar dirección IP" y datos móviles)
      const res = await fetchConLimite("/api/auth/nueva-contrasena", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token_hash: tokenHash, code, password: clave }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGuardando(false);
        if (data.error === "enlace_invalido") return setEnlaceInvalido(true);
        return setError(data.error || "No pudimos guardar la contraseña.");
      }
      window.location.href = data.esAdmin ? "/admin/dashboard" : "/catalogo";
    } catch {
      setGuardando(false);
      setError(MENSAJE_SIN_RESPUESTA);
    }
  }

  if (enlaceInvalido) {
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
