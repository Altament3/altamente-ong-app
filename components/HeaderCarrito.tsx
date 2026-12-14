"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import CerrarSesionButton from "@/components/CerrarSesionButton";
import BotonTelegram from "@/components/BotonTelegram";
import { avisoEntrega, type Aviso } from "@/lib/horario-entregas";

export default function HeaderCarrito() {
  const { totalItems } = useCart();
  const pathname = usePathname();
  const [esAdmin, setEsAdmin] = useState(false);
  const [logueado, setLogueado] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  // Aviso de entregas según el día y la hora (se actualiza cada minuto)
  useEffect(() => {
    setAviso(avisoEntrega());
    const t = setInterval(() => setAviso(avisoEntrega()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Pregunta a nuestro servidor si es admin (no habla directo con Supabase)
  useEffect(() => {
    let activo = true;
    fetch("/api/auth/yo")
      .then((r) => r.json())
      .then((d) => {
        if (!activo) return;
        setEsAdmin(!!d.esAdmin);
        setLogueado(!!d.logueado);
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [pathname]);

  if (
    pathname === "/login" ||
    pathname === "/recuperar" ||
    pathname === "/nueva-contrasena" ||
    pathname?.startsWith("/admin")
  ) {
    return null;
  }

  // Barra de abajo "Finalizar compra": aparece cuando hay algo en el carrito,
  // menos en las pantallas donde ya se está comprando
  const mostrarBarra =
    totalItems > 0 &&
    pathname !== "/carrito" &&
    pathname !== "/checkout" &&
    !pathname?.startsWith("/pedido");

  return (
    <>
    <BotonTelegram arriba={mostrarBarra} />
    {mostrarBarra && (
      <>
        {/* deja espacio abajo para que la barra no tape el final de la página */}
        <style>{`body{padding-bottom:5.5rem}`}</style>
        <div className="fixed bottom-0 inset-x-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur">
          <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
            <p className="text-sm text-neutral-700">
              🛒 <strong>{totalItems}</strong> {totalItems === 1 ? "producto" : "productos"} en tu carrito
            </p>
            <Link
              href="/carrito"
              className="shrink-0 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
            >
              Finalizar compra →
            </Link>
          </div>
        </div>
      </>
    )}
    <header className="border-b border-neutral-100 sticky top-0 bg-white/80 backdrop-blur z-10">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link href="/catalogo" className="font-semibold text-neutral-900">
          Catálogo
        </Link>
        <div className="flex items-center gap-5">
          <Link href="/info" className="text-sm text-neutral-600">
            Info
          </Link>
          {esAdmin && (
            <Link
              href="/admin/dashboard"
              className="text-sm font-medium text-emerald-700 hover:text-emerald-900"
            >
              Panel
            </Link>
          )}
          <Link href="/carrito" className="relative text-sm text-neutral-600">
            Carrito
            {totalItems > 0 && (
              <span className="absolute -top-2 -right-3 bg-emerald-600 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </Link>
          {logueado && (
            <CerrarSesionButton className="text-sm text-neutral-400 hover:text-neutral-700" />
          )}
        </div>
      </div>
      {aviso?.texto && (
        <div
          className={`text-center text-xs sm:text-sm px-4 py-2 ${
            aviso.abierto ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
          }`}
        >
          🕒 {aviso.texto}
        </div>
      )}
    </header>
    </>
  );
}
