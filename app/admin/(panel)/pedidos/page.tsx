import { createSupabaseServerClient } from "@/lib/supabase-server";
import CambiarEstadoSelect from "./CambiarEstadoSelect";
import EliminarPedidoButton from "./EliminarPedidoButton";
import EnvioGBA from "./EnvioGBA";
import { itemsParaEnvioDePedidos } from "./actions";
import { descuentoEnvioGBA } from "@/lib/envio";
import { cuentaPorAlias } from "@/lib/transferencia";

// Argentina está siempre en UTC-3 (sin horario de verano)
const OFFSET_AR_MS = 3 * 60 * 60 * 1000;

const enHoraAR = (iso: string) => new Date(new Date(iso).getTime() - OFFSET_AR_MS);

// "2026-12-09"
const claveDia = (iso: string) => enHoraAR(iso).toISOString().slice(0, 10);

// "14:32"
const hora = (iso: string) => enHoraAR(iso).toISOString().slice(11, 16);

// "Miércoles 9 de diciembre de 2026"
function tituloDia(clave: string) {
  const texto = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${clave}T12:00:00Z`));
  return texto.charAt(0).toUpperCase() + texto.slice(1).replace(",", "");
}

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

export default async function AdminPedidosPage() {
  const supabase = await createSupabaseServerClient();
  const { data: pedidos } = await supabase
    .from("pedidos")
    .select("*, pedido_items ( * )")
    .order("created_at", { ascending: false });

  // Descuento de envío que le corresponde a cada pedido de GBA
  const idsGBA = (pedidos ?? []).filter((p: any) => p.zona_envio === "GBA").map((p: any) => p.id);
  const itemsEnvio = await itemsParaEnvioDePedidos(idsGBA);

  // Agrupar por día (en hora argentina), del más reciente al más viejo
  const dias = new Map<string, any[]>();
  for (const p of pedidos ?? []) {
    const k = claveDia(p.created_at);
    if (!dias.has(k)) dias.set(k, []);
    dias.get(k)!.push(p);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-6">Pedidos</h1>

      {dias.size === 0 && <p className="text-neutral-500">Todavía no hay pedidos.</p>}

      <div className="space-y-10">
        {[...dias.entries()].map(([clave, delDia]) => {
          const activos = delDia.filter((p) => p.estado !== "cancelado");
          const totalDia = activos.reduce((s, p) => s + (Number(p.total) || 0), 0);
          return (
            <section key={clave}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-neutral-200 pb-2 mb-4">
                <h2 className="text-lg font-semibold text-neutral-900">{tituloDia(clave)}</h2>
                <p className="text-sm text-neutral-500">
                  {delDia.length} {delDia.length === 1 ? "pedido" : "pedidos"} · {pesos(totalDia)}
                  {activos.length < delDia.length && (
                    <span className="text-neutral-400">
                      {" "}
                      ({delDia.length - activos.length} cancelado
                      {delDia.length - activos.length > 1 ? "s" : ""})
                    </span>
                  )}
                </p>
              </div>

              <div className="space-y-4">
                {delDia.map((p: any) => (
                  <div key={p.id} className="border border-neutral-200 rounded-xl p-4">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <p className="font-medium text-neutral-900">
                          <span className="inline-block mr-2 text-xs font-semibold text-neutral-500 bg-neutral-100 rounded px-1.5 py-0.5 tabular-nums">
                            {hora(p.created_at)}
                          </span>
                          {p.nombre_cliente} · {p.telefono}
                        </p>
                        {p.telegram_usuario && (
                          <a
                            href={`https://t.me/${p.telegram_usuario}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-sky-700 hover:underline"
                          >
                            💬 @{p.telegram_usuario}
                          </a>
                        )}
                        {p.email && <p className="text-sm text-neutral-500">{p.email}</p>}
                        <p className="text-sm text-neutral-500">
                          {p.zona_envio === "retiro_en_persona"
                            ? "Retiro en persona"
                            : `${p.direccion ?? "Sin dirección"} (${p.zona_envio})`}
                        </p>
                        <p className="text-sm text-neutral-500">
                          {p.medio_pago === "transferencia"
                            ? `🏦 Transferencia${p.alias_transferencia ? ` → ${p.alias_transferencia}` : ""}`
                            : p.medio_pago === "efectivo"
                              ? "💵 Efectivo"
                              : "Pago: sin dato"}
                        </p>
                        {p.zona_envio === "GBA" && p.envio_cotizado == null && (
                          <p className="text-xs text-amber-700 mt-1">⚠️ Envío GBA a cotizar</p>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-semibold text-neutral-900">
                          {pesos(Number(p.total) || 0)}
                        </p>
                        <div className="mt-1">
                          <CambiarEstadoSelect pedidoId={p.id} estadoActual={p.estado} />
                        </div>
                        <div className="mt-2">
                          <EliminarPedidoButton
                            pedidoId={p.id}
                            nombreCliente={p.nombre_cliente ?? "este cliente"}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 text-sm text-neutral-600 divide-y divide-neutral-100 border-t border-neutral-100 pt-2">
                      {(p.pedido_items ?? []).map((item: any) => (
                        <div key={item.id} className="flex justify-between py-1">
                          <span>
                            {item.nombre_producto} × {item.cantidad}
                          </span>
                          <span>{pesos(Number(item.subtotal) || 0)}</span>
                        </div>
                      ))}
                    </div>

                    {p.notas && (
                      <p className="text-sm text-neutral-500 mt-2 italic">Notas: {p.notas}</p>
                    )}

                    {p.zona_envio === "GBA" && (
                      <EnvioGBA
                        pedidoId={p.id}
                        nombre={p.nombre_cliente ?? ""}
                        direccion={p.direccion}
                        telefono={p.telefono ?? ""}
                        telegramUsuario={p.telegram_usuario}
                        subtotal={Number(p.subtotal_productos ?? p.total) || 0}
                        descuento={descuentoEnvioGBA(itemsEnvio.get(p.id) ?? [])}
                        envioCotizado={p.envio_cotizado == null ? null : Number(p.envio_cotizado)}
                        envioCosto={Number(p.envio_costo) || 0}
                        medioPago={p.medio_pago}
                        alias={p.alias_transferencia}
                        titular={cuentaPorAlias(p.alias_transferencia)?.titular ?? null}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
