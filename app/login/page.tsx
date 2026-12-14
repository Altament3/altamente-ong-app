"use client";

import { useState, FormEvent, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { fetchConLimite, MENSAJE_SIN_RESPUESTA } from "@/lib/fetch-con-limite";

function LoginForm() {
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);

    // El login pasa por nuestro servidor (funciona con "Ocultar dirección IP" y datos móviles)
    try {
      const res = await fetchConLimite("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Email o contraseña incorrectos");
        setCargando(false);
        return;
      }
      // Admin → panel; socio → catálogo (o la página que quería ver)
      const destino = nextParam || (data.esAdmin ? "/admin/dashboard" : "/catalogo");
      window.location.href = destino;
    } catch {
      setError(MENSAJE_SIN_RESPUESTA);
      setCargando(false);
    }
  }

  return (
    <main className="max-w-sm mx-auto px-4 py-16">
      <div className="flex justify-center mb-8">
        <img src="/icon-512.png" alt="Logo" width={96} height={96} className="rounded-2xl" />
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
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
        <div>
          <div className="flex items-baseline justify-between">
            <label className="text-sm text-neutral-600">Contraseña</label>
            <Link href="/recuperar" className="text-xs text-emerald-700 hover:text-emerald-900">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={cargando}
          className="w-full py-3 rounded-xl bg-emerald-600 text-white font-medium disabled:opacity-50"
        >
          {cargando ? "Ingresando..." : "Ingresar"}
        </button>
      </form>
      <p className="text-xs text-neutral-400 mt-6 text-center">
        ¿Todavía no sos socio/a? Contactanos para sumarte.
      </p>
      <p className="text-xs text-neutral-400 mt-2 text-center">
        <Link href="/info#no-carga" className="text-emerald-700">
          ¿Problemas para entrar?
        </Link>
      </p>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
