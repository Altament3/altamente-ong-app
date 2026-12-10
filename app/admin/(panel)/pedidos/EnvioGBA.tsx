"use client";

import { useState, useTransition } from "react";
import { guardarEnvioGBA } from "./actions";

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

// Pasa un teléfono argentino al formato internacional para el link de Telegram
function telefonoInternacional(tel: string) {
  let d = tel.replace(/\D/g, "");
  if (d.startsWith("54")) return d;
  d = d.replace(/^0/, "");
  if (d.length === 10) return `549${d}`; // ej: 1155112420 → 5491155112420
  if (d.length === 11 && d.startsWith("9")) return `54${d}`;
  return d;
}

export default function EnvioGBA({
  pedidoId,
  nombre,
  direccion,
  telefono,
  telegramUsuario,
  subtotal,
  descuento,
  envioCotizado,
  envioCosto,
  medioPago,
  alias,
  titular,
}: {
  pedidoId: string;
  nombre: string;
  direccion: string | null;
  telefono: string;
  telegramUsuario?: string | null;
  subtotal: number;
  descuento: { monto: number; motivo: string } | null;
  envioCotizado: number | null;
  envioCosto: number;
  medioPago: string | null;
  alias: string | null;
  titular: string | null;
}) {
  const [valor, setValor] = useState(envioCotizado ? String(envioCotizado) : "");
  const [isPending, startTransition] = useTransition();
  const [copiado, setCopiado] = useState(false);

  const cotizado = Number(valor) || 0;
  const final = Math.max(0, cotizado - (descuento?.monto ?? 0));
  const total = subtotal + final;
  const guardado = envioCotizado !== null && Number(envioCotizado) === cotizado;

  const primerNombre = nombre.trim().split(" ")[0];
  const mensaje = [
    `Hola ${primerNombre}! El envío a ${direccion ?? "tu dirección"} tiene un costo de ${pesos(final)}${
      descuento && final < cotizado ? ` (ya con el descuento de ${pesos(descuento.monto)} por tu compra)` : ""
    }.`,
    `El total de tu pedido queda en ${pesos(total)}.`,
    medioPago === "transferencia" && alias
      ? `Podés transferir el total al alias ${alias}${titular ? ` (${titular})` : ""}.`
      : medioPago === "efectivo"
        ? "Lo abonás en efectivo al recibirlo."
        : "",
    "¡Gracias!",
  ]
    .filter(Boolean)
    .join(" ");

  function guardar() {
    if (cotizado <= 0) return;
    startTransition(async () => {
      try {
        await guardarEnvioGBA(pedidoId, cotizado);
      } catch (err) {
        window.alert(`No se pudo guardar: ${(err as Error).message}`);
      }
    });
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensaje);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {}
  }

  return (
    <div className="mt-3 border border-amber-200 bg-amber-50/60 rounded-xl p-3 text-sm">
      <p className="font-medium text-amber-800">🛵 Envío GBA</p>
      <p className="text-xs text-amber-700 mt-0.5">
        {descuento
          ? `Descuento que le corresponde: −${pesos(descuento.monto)} (${descuento.motivo})`
          : "Sin descuento de envío (no llega a 5 g de flor)"}
      </p>

      <div className="flex flex-wrap items-center gap-2 mt-2">
        <span className="text-neutral-600">Cotización del mensajero: $</span>
        <input
          type="number"
          min={0}
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="15000"
          className="w-28 border border-neutral-200 rounded-lg px-2 py-1 bg-white"
        />
        <button
          type="button"
          onClick={guardar}
          disabled={isPending || cotizado <= 0 || guardado}
          className="px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-medium disabled:opacity-50"
        >
          {isPending ? "Guardando…" : guardado ? "Guardado ✓" : "Guardar"}
        </button>
      </div>

      {cotizado > 0 && (
        <>
          <p className="text-xs text-neutral-600 mt-2">
            Envío final: <strong>{pesos(final)}</strong> · Total del pedido: <strong>{pesos(total)}</strong>
            {!guardado && <span className="text-amber-700"> (todavía sin guardar)</span>}
          </p>
          <div className="mt-2 bg-white border border-neutral-200 rounded-lg p-2 text-xs text-neutral-700">
            {mensaje}
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            <button
              type="button"
              onClick={copiar}
              className="px-3 py-1 rounded-lg border border-emerald-600 text-emerald-700 text-xs font-medium hover:bg-emerald-50"
            >
              {copiado ? "¡Copiado! ✓" : "Copiar mensaje"}
            </button>
            <a
              href={
                telegramUsuario
                  ? `https://t.me/${telegramUsuario}`
                  : `https://t.me/+${telefonoInternacional(telefono)}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-700"
            >
              {telegramUsuario ? `Abrir chat con @${telegramUsuario}` : "Abrir chat en Telegram"}
            </a>
          </div>
          {Number(envioCosto) !== final && guardado && (
            <p className="text-xs text-red-600 mt-1">Recargá la página para ver el total actualizado.</p>
          )}
        </>
      )}
    </div>
  );
}
