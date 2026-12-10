interface ItemNotificacion {
  nombre_producto: string;
  cantidad: number;
  subtotal: number;
}

interface DatosNotificacion {
  pedidoId: string;
  nombreCliente: string;
  telefono: string;
  telegramUsuario?: string | null;
  email?: string | null;
  direccion?: string | null;
  zonaEnvio: string;
  /** "efectivo" o "transferencia" */
  medioPago?: string | null;
  /** Alias que le tocó si paga por transferencia */
  aliasTransferencia?: string | null;
  items: ItemNotificacion[];
  subtotalProductos: number;
  envioCosto: number;
  total: number;
  /** true en GBA: el envío no se cobró en la web y hay que cotizarlo */
  envioACotizar?: boolean;
  /** Descuento sobre el envío que le corresponde al pedido de GBA */
  descuentoGBA?: { monto: number; motivo: string } | null;
}

// Modo HTML de Telegram: hay que escapar estos tres caracteres
const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

/**
 * Envía un mensaje a Telegram avisando que entró un pedido nuevo.
 * Requiere TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID en las variables de entorno.
 * Si falla, solo loguea el error (nunca debe romper la creación del pedido).
 */
export async function enviarNotificacionTelegram(datos: DatosNotificacion) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!token || !chatId) {
    console.warn("Telegram no configurado: faltan TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID");
    return;
  }

  const lineasItems = datos.items
    .map((i) => `• ${esc(i.nombre_producto)} × ${i.cantidad} — ${pesos(i.subtotal)}`)
    .join("\n");

  const zonaLabel =
    datos.zonaEnvio === "retiro_en_persona" ? "Retiro en persona" : datos.zonaEnvio;

  // Bloque del envío: en GBA se avisa que hay que cotizarlo
  const lineasEnvio = datos.envioACotizar
    ? [
        `⚠️ <b>${esc(zonaLabel)}: cotizar envío con el mensajero</b>`,
        datos.descuentoGBA
          ? `🎁 Descuento que le corresponde: −${pesos(datos.descuentoGBA.monto)} (${esc(
              datos.descuentoGBA.motivo
            )})`
          : "Sin descuento de envío (no llega a 5 g de flor)",
      ]
    : [`🚚 Envío: ${esc(zonaLabel)}`];

  const lineasTotales = datos.envioACotizar
    ? [
        `Productos: ${pesos(datos.subtotalProductos)}`,
        `<b>Total: ${pesos(datos.total)} + envío a cotizar</b>`,
      ]
    : [
        `Subtotal: ${pesos(datos.subtotalProductos)}`,
        `Envío: ${datos.envioCosto === 0 ? "Gratis 🎊" : pesos(datos.envioCosto)}`,
        `<b>Total: ${pesos(datos.total)}</b>`,
      ];

  const mensaje = [
    `🛒 <b>Nuevo pedido #${datos.pedidoId.slice(0, 8)}</b>`,
    "",
    `👤 ${esc(datos.nombreCliente)}`,
    `📞 ${esc(datos.telefono)}`,
    datos.telegramUsuario ? `💬 @${esc(datos.telegramUsuario)}` : null,
    datos.email ? `✉️ ${esc(datos.email)}` : null,
    datos.direccion ? `📍 ${esc(datos.direccion)}` : null,
    ...lineasEnvio,
    datos.medioPago === "transferencia"
      ? `🏦 Pago: Transferencia → ${esc(datos.aliasTransferencia ?? "alias sin asignar")}`
      : datos.medioPago === "efectivo"
        ? "💵 Pago: Efectivo"
        : null,
    "",
    lineasItems,
    "",
    ...lineasTotales,
  ]
    .filter((l) => l !== null)
    .join("\n");

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: mensaje, parse_mode: "HTML" }),
    });

    if (!res.ok) {
      console.error("Error enviando notificación a Telegram:", await res.text());
    }
  } catch (err) {
    console.error("Error de red enviando notificación a Telegram:", err);
  }
}
