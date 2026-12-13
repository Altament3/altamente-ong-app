"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { fetchConLimite, MENSAJE_SIN_RESPUESTA } from "@/lib/fetch-con-limite";

export default function RecuperarPage() {
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);

    try {
      const res = await fetchConLimite("/api/auth/recuperar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setEnviando(false);
      if (!res.ok) {
        setError(data.error || "No pudimos enviar el enlace. Probá de nuevo.");
        return;
      }
      setEnviado(true);
    } catch {
      setEnviando(false);
      setError(MENSAJE_SIN_RESPUESTA);
    }
  }

  return (
    <main className="max-w-sm mx-auto px-4 py-16">
      <div className="flex justify-center mb-8">
        <img src="/icon-512.png" alt="Logo" width={96} height={96} className="rounded-2xl" />
      </div>

      <h1 className="text-xl font-bold text-neutral-900 text-center">Recuperar contraseña</h1>

      {enviado ? (
        <div className="mt-6 text-center space-y-3">
          <p className="text-neutral-700">
            Si <strong>{email}</strong> está registrado, te mandamos un email con un enlace para
            crear una contraseña nueva.
          </p>
          <p className="text-sm text-neutral-500">
            Puede tardar unos minutos. Revisá también la carpeta de spam o promociones.
          </p>
          <Link href="/login" className="inline-block text-sm text-emerald-700 mt-4">
            ← Volver a ingresar
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-neutral-500 text-center mt-2">
            Escribí el email con el que ingresás y te mandamos un enlace para crear una nueva.
          </p>
          <form onSubmit={handleSubmit} className="space-y-4 mt-6">
            <div>
              <label className="text-sm text-neutral-600">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2"
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={enviando}
              className="w-full py-3 rounded-xl bg-emerald-600 text-white font-medium disabled:opacity-50"
            >
              {enviando ? "Enviando..." : "Enviar enlace"}
            </button>
          </form>
          <p className="text-center mt-6">
            <Link href="/login" className="text-sm text-neutral-500 hover:text-neutral-700">
              ← Volver a ingresar
            </Link>
          </p>
        </>
      )}
    </main>
  );
}
