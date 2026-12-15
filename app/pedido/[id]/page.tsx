import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { cuentaPorAlias } from "@/lib/transferencia";
import CopiarTexto from "@/components/CopiarTexto";

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

export default async function ConfirmacionPedidoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { data: pedido } = await supabaseAdmin
    .from("pedidos")
    .select("*, pedido_items(*)")
    .eq("id", id)
    .single();

  if (!pedido) {
    notFound();
  }

  // GBA "a confirmar" hasta que se carga la cotización del mensajero
  const esGBA = pedido.zona_envio === "GBA" && pedido.envio_cotizado == null;
  const total = Number(pedido.total) || 0;
  const cuenta =
    pedido.medio_pago === "transferencia" ? cuentaPorAlias(pedido.alias_transferencia) : null;

  return (
    <main className="max-w-lg mx-auto px-4 py-16 text-center">
      <div className="text-emerald-600 text-4xl mb-4">✓</div>
      <h1 className="text-2xl font-bold text-neutral-900">¡Pedido confirmado!</h1>
      <p className="text-neutral-500 mt-1">
        Gracias {pedido.nombre_cliente.split(" ")[0]}, en breve nos contactamos para coordinar la
        entrega.
      </p>

      {/* Datos para transferir */}
      {cuenta && (
        <div className="mt-8 text-left border-2 border-emerald-600 rounded-2xl p-5 bg-emerald-50/40">
          <p className="font-semibold text-neutral-900">🏦 Datos para transferir</p>
          {esGBA ? (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-2">
              <strong>Todavía no transfieras.</strong> Primero te confirmamos por Telegram el valor
              del envío y el <strong>total a transferir</strong>. Estos son los datos para cuando te
              lo confirmemos:
            </p>
          ) : (
            <p className="text-sm text-neutral-600 mt-1">
              Transferí <strong className="text-neutral-900">{pesos(total)}</strong> a:
            </p>
          )}

          <p className="text-sm font-medium text-emerald-900 bg-white/70 border border-emerald-200 rounded-lg px-3 py-2 mt-3">
            📌 <strong>Copiá el alias o sacale una captura a esta pantalla</strong>: si salís de
            acá, no vas a poder volver a verla.
            {esGBA ? " Igual te lo pasamos por Telegram junto con el total." : ""}
          </p>

          <div className="mt-4 flex items-center justify-between gap-3 bg-white border border-neutral-200 rounded-xl px-4 py-3">
            <div>
              <p className="text-xs text-neutral-500">Alias</p>
              <p className="text-lg font-bold text-neutral-900 tracking-wide break-all">
                {cuenta.alias}
              </p>
            </div>
            <CopiarTexto texto={cuenta.alias} etiqueta="Copiar alias" />
          </div>
          <p className="text-sm text-neutral-600 mt-3">
            <span className="text-neutral-500">Titular:</span> {cuenta.titular}
          </p>

          <p className="text-xs text-neutral-500 mt-4">
            Cuando hagas la transferencia, mandanos el comprobante por Telegram lo antes posible.
          </p>
        </div>
      )}

      {pedido.medio_pago === "efectivo" && (
        <p className="mt-8 text-sm text-neutral-600 border border-neutral-200 rounded-2xl p-4">
          💵 Pagás en <strong>efectivo</strong> al recibir tu pedido.
        </p>
      )}

      <div className="mt-8 text-left border border-neutral-200 rounded-2xl p-5 space-y-3">
        <p className="text-sm text-neutral-400">Pedido #{pedido.id.slice(0, 8)}</p>

        <div className="divide-y divide-neutral-100">
          {pedido.pedido_items.map((item: any) => (
            <div key={item.id} className="flex justify-between py-2 text-sm">
              <span>
                {item.nombre_producto} × {item.cantidad}
              </span>
              <span className="font-medium">{pesos(Number(item.subtotal) || 0)}</span>
            </div>
          ))}
          <div className="flex justify-between py-2 text-sm text-neutral-500">
            <span>
              Envío (
              {pedido.zona_envio === "retiro_en_persona" ? "Retiro en persona" : pedido.zona_envio})
            </span>
            <span>
              {esGBA
                ? "A confirmar"
                : Number(pedido.envio_costo) === 0
                  ? "Gratis 🎊"
                  : pesos(Number(pedido.envio_costo))}
            </span>
          </div>
        </div>

        <div className="flex justify-between items-center pt-3 border-t border-neutral-200">
          <span className="font-semibold text-neutral-900">{esGBA ? "Total (sin envío)" : "Total"}</span>
          <span className="text-xl font-bold text-neutral-900">{pesos(total)}</span>
        </div>
        {esGBA && (
          <p className="text-xs text-amber-700">
            🛵 El envío a GBA se cotiza según la dirección: te confirmamos el valor a la brevedad por
            Telegram.
          </p>
        )}
      </div>

      <div className="mt-6 text-left text-sm text-neutral-500 space-y-1">
        <p>
          <strong>Nombre:</strong> {pedido.nombre_cliente}
        </p>
        <p>
          <strong>Teléfono:</strong> {pedido.telefono}
        </p>
        {pedido.telegram_usuario && (
          <p>
            <strong>Telegram:</strong> @{pedido.telegram_usuario}
          </p>
        )}
        {pedido.email && (
          <p>
            <strong>Email:</strong> {pedido.email}
          </p>
        )}
        {pedido.direccion && (
          <p>
            <strong>Dirección:</strong> {pedido.direccion}
          </p>
        )}
        <p>
          <strong>Pago:</strong>{" "}
          {pedido.medio_pago === "transferencia"
            ? "Transferencia"
            : pedido.medio_pago === "efectivo"
              ? "Efectivo"
              : "—"}
        </p>
      </div>
    </main>
  );
}
