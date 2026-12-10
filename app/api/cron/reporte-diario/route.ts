import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

// Reporte diario de pedidos por Telegram, en dos mensajes:
//   1) Envíos:   Nombre: dirección. teléfono (nota) (total / hongos mushs T)
//   2) Armado:   Nombre: 5 semi + 1 aceite 5% (nombre corto si el producto lo tiene)
// Lo dispara cron-job.org (mar a vie 17:10 y sáb 14:40, hora argentina).
// Para probarlo a mano: /api/cron/reporte-diario?clave=TU_CRON_SECRET
// Para un día puntual:  /api/cron/reporte-diario?clave=TU_CRON_SECRET&fecha=2026-08-15

export const dynamic = "force-dynamic";

// Argentina está siempre en UTC-3 (sin horario de verano)
const OFFSET_AR_MS = 3 * 60 * 60 * 1000;

// Palabra que acompaña el monto de hongos adaptógenos
const PALABRA_HONGOS = "mushs";

// Productos que se cuentan como hongos adaptógenos:
// los de la categoría "suplementos" o cuyo nombre contenga alguna de estas palabras
const CATEGORIAS_HONGOS = ["suplementos"];
const PALABRAS_HONGOS = ["melena", "reishi", "ashwagandha", "cordyceps", "cola de pavo", "hongo", "mush"];

type Item = {
  producto_id: string | null;
  nombre_producto: string;
  cantidad: number;
  subtotal: number;
};
type Pedido = {
  id: string;
  created_at: string;
  total: number;
  nombre_cliente: string | null;
  telefono: string | null;
  direccion: string | null;
  zona_envio: string | null;
  notas: string | null;
  medio_pago: string | null;
  envio_cotizado: number | null;
  pedido_items: Item[] | null;
};
type InfoProducto = {
  id: string;
  tipo_producto: string | null;
  nombre_corto: string | null;
  atributos: { presentacion_gramos?: number } | null;
  categorias: { slug: string | null } | null;
};

// 40000 → "40k" · 25600 → "25.600"
function monto(n: number) {
  const r = Math.round(n);
  return r % 1000 === 0 ? `${r / 1000}k` : r.toLocaleString("es-AR");
}

// Limpia la nota para la lista de envíos: saca etiquetas entre corchetes
// ("[Importado de Excel - Agosto 2026]") y el medio de pago, que ya se ve con la T.
function limpiarNota(notas: string | null) {
  return (notas ?? "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/(medio de )?pago\s*:?\s*(en\s+)?(efectivo|transferencia|transf\.?)/gi, " ")
    .replace(/\b(efectivo|transferencia)\b/gi, " ")
    .replace(/\s*[,;.\-–]\s*(?=[,;.\-–]|$)/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,;.\-–]+|[\s,;.\-–]+$/g, "")
    .trim();
}

// Usa el medio de pago elegido en el checkout; en pedidos viejos, lo deduce de las notas
function esTransferencia(p: { medio_pago: string | null; notas: string | null }) {
  if (p.medio_pago) return p.medio_pago === "transferencia";
  return (p.notas ?? "").toLowerCase().includes("transf");
}

async function enviarTelegram(token: string, chatId: string, texto: string) {
  // Telegram acepta hasta 4096 caracteres por mensaje
  const recortado =
    texto.length > 4000 ? texto.slice(0, 3950) + "\n…\n(Sigue en el panel → Pedidos)" : texto;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Sin formato (texto plano) para poder copiar y reenviar tal cual
    body: JSON.stringify({ chat_id: chatId, text: recortado }),
  });
  if (!res.ok) throw new Error(await res.text());
}

export async function GET(request: Request) {
  // 1. Seguridad: solo cron-job.org (o quien tenga la clave) puede ejecutarlo
  // .trim() ignora espacios o saltos de línea invisibles que se cuelan al pegar
  const secreto = process.env.CRON_SECRET?.trim();
  const url = new URL(request.url);
  if (!secreto) {
    return NextResponse.json(
      { error: "No autorizado", motivo: "El servidor no tiene CRON_SECRET cargada" },
      { status: 401 }
    );
  }
  const recibida = (
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    url.searchParams.get("clave") ??
    ""
  ).trim();
  if (recibida !== secreto) {
    return NextResponse.json(
      {
        error: "No autorizado",
        motivo: recibida ? "La clave no coincide con CRON_SECRET" : "No se envió ninguna clave",
        // Solo los largos, nunca las claves, para poder comparar sin exponerlas
        largo_recibida: recibida.length,
        largo_servidor: secreto.length,
      },
      { status: 401 }
    );
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return NextResponse.json(
      { error: "Faltan TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID" },
      { status: 500 }
    );
  }

  // 2. Qué día reportar (por defecto, hoy en hora de Argentina)
  const fechaParam = url.searchParams.get("fecha");
  const hoyAR = new Date(Date.now() - OFFSET_AR_MS).toISOString().slice(0, 10);
  const fecha = fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam) ? fechaParam : hoyAR;
  const desde = new Date(`${fecha}T03:00:00Z`); // 00:00 en Argentina
  const hasta = new Date(desde.getTime() + 24 * 60 * 60 * 1000);

  // 3. Pedidos del día (sin cancelados)
  const { data, error } = await supabaseAdmin
    .from("pedidos")
    .select(
      "id, created_at, total, nombre_cliente, telefono, direccion, zona_envio, notas, medio_pago, envio_cotizado, pedido_items ( producto_id, nombre_producto, cantidad, subtotal )"
    )
    .neq("estado", "cancelado")
    .gte("created_at", desde.toISOString())
    .lt("created_at", hasta.toISOString())
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const pedidos = (data ?? []) as unknown as Pedido[];

  // Datos de los productos (tipo, gramos por unidad y categoría)
  const ids = [
    ...new Set(pedidos.flatMap((p) => (p.pedido_items ?? []).map((i) => i.producto_id)).filter(Boolean)),
  ] as string[];
  const infoProducto = new Map<string, InfoProducto>();
  if (ids.length > 0) {
    const { data: prods } = await supabaseAdmin
      .from("productos")
      .select("id, tipo_producto, nombre_corto, atributos, categorias ( slug )")
      .in("id", ids);
    for (const pr of (prods ?? []) as unknown as InfoProducto[]) infoProducto.set(pr.id, pr);
  }

  const esHongo = (it: Item) => {
    const pr = it.producto_id ? infoProducto.get(it.producto_id) : undefined;
    if (pr?.categorias?.slug && CATEGORIAS_HONGOS.includes(pr.categorias.slug)) return true;
    const n = it.nombre_producto.toLowerCase();
    return PALABRAS_HONGOS.some((p) => n.includes(p));
  };

  // "5 semi": en flores, gramos; en el resto, unidades.
  // Usa el nombre corto del producto si tiene; si no, el nombre completo.
  const textoItem = (it: Item) => {
    const pr = it.producto_id ? infoProducto.get(it.producto_id) : undefined;
    const cant = Number(it.cantidad) || 0;
    if (!pr) {
      // Pedidos viejos importados: los gramos ya vienen en el nombre ("10g Mix")
      return /^\d/.test(it.nombre_producto.trim())
        ? it.nombre_producto.trim()
        : `${cant} ${it.nombre_producto}`;
    }
    const porUnidad =
      pr.tipo_producto === "materia_vegetal" ? pr.atributos?.presentacion_gramos ?? 1 : 1;
    const nombre = pr.nombre_corto?.trim() || it.nombre_producto;
    return `${cant * porUnidad} ${nombre}`;
  };

  const [a, m, d] = fecha.split("-");
  const dia = new Intl.DateTimeFormat("es-AR", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${fecha}T12:00:00Z`)
  );
  const encabezado = `${dia.charAt(0).toUpperCase() + dia.slice(1)} ${d}/${m}/${a}`;

  try {
    if (pedidos.length === 0) {
      await enviarTelegram(token, chatId, `📦 ${encabezado}\n\nHoy no hubo pedidos.`);
      return NextResponse.json({ ok: true, fecha, pedidos: 0 });
    }

    // 4. Mensaje 1: envíos
    const lineasEnvios = pedidos.map((p) => {
      const nombre = p.nombre_cliente?.trim() || "Sin nombre";
      const direccion =
        p.zona_envio === "retiro_en_persona"
          ? "Retiro en persona"
          : p.direccion?.trim() || "Sin dirección";
      const telefono = p.telefono?.trim();
      const nota = limpiarNota(p.notas);

      const total = Number(p.total) || 0;
      const hongos = (p.pedido_items ?? [])
        .filter(esHongo)
        .reduce((s, it) => s + (Number(it.subtotal) || 0), 0);

      let pago = monto(total);
      if (hongos > 0) pago += ` / ${monto(hongos)} ${PALABRA_HONGOS}`;
      if (esTransferencia(p)) pago += " T";
      // En GBA el envío no está incluido: se cotiza con el mensajero
      if (p.zona_envio === "GBA" && p.envio_cotizado == null) pago += " + envío GBA a cotizar";

      return `${nombre}: ${direccion}.${telefono ? ` ${telefono}` : ""}${
        nota ? ` (${nota})` : ""
      } (${pago})`;
    });

    const totalDia = pedidos.reduce((s, p) => s + (Number(p.total) || 0), 0);
    const mensajeEnvios = [
      `📦 Envíos · ${encabezado}`,
      "",
      lineasEnvios.join("\n\n"),
      "",
      `Total: ${pedidos.length} pedidos · $${Math.round(totalDia).toLocaleString("es-AR")}`,
    ].join("\n");

    // 5. Mensaje 2: pedidos para armar
    const lineasArmado = pedidos.map((p) => {
      const nombre = p.nombre_cliente?.trim() || "Sin nombre";
      // Cada ítem va por separado aunque se repita el producto (van en bolsas distintas)
      const items = (p.pedido_items ?? []).map(textoItem).join(" + ");
      return `${nombre}: ${items || "(sin productos)"}`;
    });
    const mensajeArmado = [`🧺 Pedidos para armar · ${encabezado}`, "", lineasArmado.join("\n\n")].join(
      "\n"
    );

    await enviarTelegram(token, chatId, mensajeEnvios);
    await enviarTelegram(token, chatId, mensajeArmado);

    return NextResponse.json({ ok: true, fecha, pedidos: pedidos.length });
  } catch (err) {
    console.error("Error enviando reporte a Telegram:", err);
    return NextResponse.json(
      { error: "Telegram rechazó el mensaje", detalle: String(err) },
      { status: 502 }
    );
  }
}
