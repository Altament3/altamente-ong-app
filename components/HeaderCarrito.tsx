"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import CerrarSesionButton from "@/components/CerrarSesionButton";

export default function HeaderCarrito() {
  const { totalItems } = useCart();
  const pathname = usePathname();
  const [esAdmin, setEsAdmin] = useState(false);
  const [logueado, setLogueado] = useState(false);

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

  return (
    <header className="border-b border-neutral-100 sticky top-0 bg-white/80 backdrop-blur z-10">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link href="/catalogo" className="font-semibold text-neutral-900">
          Catálogo
        </Link>
        <div className="flex items-center gap-5">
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
    </header>
  );
}
