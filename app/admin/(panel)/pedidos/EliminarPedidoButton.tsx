"use client";

import { useTransition } from "react";
import { eliminarPedido } from "./actions";

export default function EliminarPedidoButton({
  pedidoId,
  nombreCliente,
}: {
  pedidoId: string;
  nombreCliente: string;
}) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    const ok = window.confirm(
      `¿Eliminar el pedido de ${nombreCliente}?\n\nSe borra para siempre y deja de contar en los reportes. Esta acción no se puede deshacer.`
    );
    if (!ok) return;

    startTransition(async () => {
      try {
        await eliminarPedido(pedidoId);
      } catch (err) {
        window.alert(`No se pudo eliminar el pedido: ${(err as Error).message}`);
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
    >
      {isPending ? "Eliminando…" : "Eliminar"}
    </button>
  );
}
