"use client";

import { useState } from "react";

type Escalon = { cantidad_minima: number | ""; precio_unitario: number | "" };

/**
 * Editor de precios por cantidad ("desde X unidades → $Y c/u").
 * Guarda todo en un campo oculto "precios_cantidad" (JSON) que lee la acción del servidor.
 */
export default function PreciosCantidadEditor({ inicial = [] }: { inicial?: Escalon[] }) {
  const [filas, setFilas] = useState<Escalon[]>(inicial);

  const actualizar = (i: number, campo: keyof Escalon, valor: string) => {
    setFilas((prev) =>
      prev.map((f, idx) => (idx === i ? { ...f, [campo]: valor === "" ? "" : Number(valor) } : f))
    );
  };

  const validas = filas.filter(
    (f) => Number(f.cantidad_minima) > 1 && Number(f.precio_unitario) > 0
  );

  return (
    <div className="border border-neutral-200 rounded-xl p-4">
      <p className="text-sm text-neutral-600">Precios por cantidad</p>
      <p className="text-xs text-neutral-400 mb-3">
        Precio por unidad (o por gramo en flores) cuando llevan esa cantidad o más. Ej: desde 10 → $13.100.
      </p>

      {filas.length === 0 && (
        <p className="text-sm text-neutral-400 mb-3">Sin precios por cantidad.</p>
      )}

      <div className="space-y-2">
        {filas.map((f, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span className="text-neutral-500">Desde</span>
            <input
              type="number"
              min={2}
              value={f.cantidad_minima}
              onChange={(e) => actualizar(i, "cantidad_minima", e.target.value)}
              className="w-20 border border-neutral-200 rounded-lg px-2 py-1.5"
            />
            <span className="text-neutral-500">→ $</span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={f.precio_unitario}
              onChange={(e) => actualizar(i, "precio_unitario", e.target.value)}
              className="w-32 border border-neutral-200 rounded-lg px-2 py-1.5"
            />
            <span className="text-neutral-500">c/u</span>
            <button
              type="button"
              onClick={() => setFilas((prev) => prev.filter((_, idx) => idx !== i))}
              className="ml-auto text-xs text-red-500 hover:text-red-700"
            >
              Quitar
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setFilas((prev) => [...prev, { cantidad_minima: "", precio_unitario: "" }])}
        className="mt-3 text-sm text-emerald-700 hover:text-emerald-900"
      >
        + Agregar precio por cantidad
      </button>

      <input type="hidden" name="precios_cantidad" value={JSON.stringify(validas)} />
    </div>
  );
}
