"use client";

import { useState, useMemo, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import { calcularPrecioUnitario } from "@/lib/precios";
import { calcularCostoEnvio, ZonaEnvio } from "@/lib/envio";

const ZONAS: { valor: ZonaEnvio; label: string }[] = [
  { valor: "CABA", label: "CABA" },
  { valor: "GBA", label: "GBA" },
  // "Retiro en persona" se sacó: solo envíos a domicilio
];

export default function CheckoutPage() {
  const { items, vaciarCarrito } = useCart();
  const router = useRouter();

  const [zona, setZona] = useState<ZonaEnvio>("CABA");
  const [medioPago, setMedioPago] = useState<"efectivo" | "transferencia" | null>(null);
  const [form, setForm] = useState({
    nombre: "",
    telefono: "",
    telegram: "",
    email: "",
    direccion: "",
    notas: "",
  });
  // Datos guardados de la socia: si están completos, se muestran en un resumen
  const [datosGuardados, setDatosGuardados] = useState(false);
  const [editandoDatos, setEditandoDatos] = useState(false);

  useEffect(() => {
    fetch("/api/auth/yo")
      .then((r) => r.json())
      .then((d) => {
        const p = d.perfil;
        if (!p) return;
        setForm((f) => ({
          ...f,
          nombre: f.nombre || p.nombre || "",
          telefono: f.telefono || p.telefono || "",
          telegram: f.telegram || p.telegram || "",
          email: f.email || p.email || "",
        }));
        if (p.nombre && p.telefono && /^[A-Za-z0-9_]{5,32}$/.test(p.telegram || "")) {
          setDatosGuardados(true);
        }
      })
      .catch(() => {});
  }, []);

  const mostrarResumen = datosGuardados && !editandoDatos;

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subtotalProductos = items.reduce((acc, item) => {
    const precioUnitario = calcularPrecioUnitario(
      item.precio_base,
      item.cantidad,
      item.precios_cantidad ?? []
    );
    return acc + precioUnitario * item.cantidad;
  }, 0);

  const costoEnvio = useMemo(() => {
    const itemsEnvio = items.map((i) => ({
      gramos: (i.presentacion_gramos ?? 0) * i.cantidad,
      categoriaSlug: i.categoria_slug,
      cuenta_para_envio_flores: i.cuenta_para_envio_flores,
    }));
    return calcularCostoEnvio(itemsEnvio, zona);
  }, [items, zona]);

  const total = subtotalProductos + costoEnvio;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!medioPago) {
      setError("Elegí cómo vas a pagar: efectivo o transferencia");
      return;
    }

    if (zona !== "retiro_en_persona" && !form.direccion.trim()) {
      setError("La dirección es obligatoria para envíos a domicilio");
      return;
    }

    setEnviando(true);

    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente: form,
          zona_envio: zona,
          medio_pago: medioPago,
          items: items.map((i) => ({
            producto_id: i.producto_id,
            cantidad: i.cantidad,
          })),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "No pudimos generar tu pedido");
      }

      vaciarCarrito();
      router.push(`/pedido/${data.pedido_id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  if (items.length === 0) {
    return (
      <main className="max-w-md mx-auto px-4 py-16 text-center text-neutral-500">
        Tu carrito está vacío.
      </main>
    );
  }

  return (
    <main className="max-w-md mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-neutral-900 mb-6">
        Datos de contacto
      </h1>

      <div className="mb-6">
        <p className="text-sm text-neutral-600 mb-2">Zona de envío</p>
        <div className="flex gap-2">
          {ZONAS.map((z) => (
            <button
              key={z.valor}
              type="button"
              onClick={() => setZona(z.valor)}
              className={`flex-1 text-sm py-2 rounded-lg border ${
                zona === z.valor
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "border-neutral-200 text-neutral-600"
              }`}
            >
              {z.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-6">
        <p className="text-sm text-neutral-600 mb-2">Forma de pago *</p>
        <div className="flex gap-2">
          {(
            [
              { valor: "efectivo", label: "💵 Efectivo" },
              { valor: "transferencia", label: "🏦 Transferencia" },
            ] as const
          ).map((m) => (
            <button
              key={m.valor}
              type="button"
              onClick={() => setMedioPago(m.valor)}
              className={`flex-1 text-sm py-2 rounded-lg border ${
                medioPago === m.valor
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "border-neutral-200 text-neutral-600"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        {medioPago === "transferencia" && (
          <p className="text-xs text-neutral-500 mt-2">
            Al confirmar el pedido te mostramos los datos para transferir.
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mostrarResumen ? (
          <div className="border border-neutral-200 rounded-xl p-4 bg-neutral-50 text-sm">
            <div className="flex justify-between items-start gap-3">
              <div className="space-y-0.5">
                <p className="text-xs text-neutral-500 mb-1">Tus datos</p>
                <p className="font-medium text-neutral-900">{form.nombre}</p>
                <p className="text-neutral-600">{form.telefono}</p>
                <p className="text-neutral-600">@{form.telegram}</p>
                {form.email && <p className="text-neutral-600">{form.email}</p>}
              </div>
              <button
                type="button"
                onClick={() => setEditandoDatos(true)}
                className="text-emerald-700 text-sm font-medium"
              >
                Editar
              </button>
            </div>
          </div>
        ) : (
          <>
        <div>
          <label className="text-sm text-neutral-600">Nombre completo *</label>
          <input
            required
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            className="w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2"
          />
        </div>
        <div>
          <label className="text-sm text-neutral-600">Teléfono *</label>
          <input
            required
            value={form.telefono}
            onChange={(e) => setForm({ ...form, telefono: e.target.value })}
            className="w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2"
          />
        </div>
        <div>
          <label className="text-sm text-neutral-600">Tu usuario de Telegram *</label>
          <div className="flex items-center mt-1 border border-neutral-200 rounded-lg overflow-hidden">
            <span className="px-3 py-2 bg-neutral-50 text-neutral-500 border-r border-neutral-200">@</span>
            <input
              required
              value={form.telegram}
              onChange={(e) =>
                setForm({ ...form, telegram: e.target.value.replace(/^@+/, "").replace(/\s/g, "") })
              }
              placeholder="tu_usuario"
              autoCapitalize="none"
              autoCorrect="off"
              className="flex-1 px-3 py-2 outline-none"
            />
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            Por ahí te escribimos para coordinar la entrega. Lo encontrás en Telegram → Ajustes.
          </p>
        </div>
        <div>
          <label className="text-sm text-neutral-600">Email</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2"
          />
        </div>
          </>
        )}
        {zona !== "retiro_en_persona" && (
          <div>
            <label className="text-sm text-neutral-600">
              Dirección de envío *
            </label>
            <input
              required
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              className="w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2"
            />
            {zona === "GBA" && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-2">
                🛵 El envío a GBA se cotiza según la dirección. No está incluido en
                el total: te confirmamos el valor a la brevedad por Telegram.
              </p>
            )}
          </div>
        )}
        <div>
          <label className="text-sm text-neutral-600">Notas (opcional)</label>
          <textarea
            value={form.notas}
            onChange={(e) => setForm({ ...form, notas: e.target.value })}
            placeholder="Ej: es para mi mamá / timbre 3B / llegar después de las 20"
            className="w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2 placeholder:text-neutral-300"
            rows={3}
          />
        </div>

        <div className="border-t border-neutral-200 pt-3 space-y-1 text-sm">
          <div className="flex justify-between text-neutral-500">
            <span>Subtotal</span>
            <span>${subtotalProductos.toLocaleString("es-AR")}</span>
          </div>
          <div className="flex justify-between text-neutral-500">
            <span>Envío ({ZONAS.find((z) => z.valor === zona)?.label})</span>
            <span>
              {zona === "GBA"
                ? "A confirmar"
                : costoEnvio === 0
                  ? "Gratis 🎊"
                  : `$${costoEnvio.toLocaleString("es-AR")}`}
            </span>
          </div>
          <div className="flex justify-between font-semibold text-neutral-900 text-base pt-1">
            <span>{zona === "GBA" ? "Total (sin envío)" : "Total"}</span>
            <span>${total.toLocaleString("es-AR")}</span>
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={enviando}
          className="w-full py-3 rounded-xl bg-emerald-600 text-white font-medium disabled:opacity-50"
        >
          {enviando ? "Confirmando..." : "Confirmar pedido"}
        </button>
      </form>
    </main>
  );
}
