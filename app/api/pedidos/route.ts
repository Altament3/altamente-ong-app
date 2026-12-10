import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { calcularPrecioUnitario } from "@/lib/precios";
import { calcularCostoEnvio, descuentoEnvioGBA, envioACotizar, ZonaEnvio } from "@/lib/envio";
import { enviarNotificacionTelegram } from "@/lib/telegram";
import { elegirCuentaTransferencia } from "@/lib/transferencia";

interface ItemRecibido {
  producto_id: string;
  cantidad: number;
}

interface ClienteRecibido {
  nombre: string;
  telefono: string;
  telegram?: string;
  email?: string;
  direccion?: string;
  notas?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cliente = body.cliente as ClienteRecibido;
    const items = body.items as ItemRecibido[];
    const zonaEnvio = body.zona_envio as ZonaEnvio;
    const medioPago = body.medio_pago as string;

    // Solo envíos a domicilio (el retiro en persona se sacó)
    if (!["CABA", "GBA"].includes(zonaEnvio)) {
      return NextResponse.json(
        { error: "Zona de envío inválida" },
        { status: 400 }
      );
    }
    if (!["efectivo", "transferencia"].includes(medioPago)) {
      return NextResponse.json(
        { error: "Elegí cómo vas a pagar: efectivo o transferencia" },
        { status: 400 }
      );
    }
    if (!cliente?.nombre?.trim() || !cliente?.telefono?.trim()) {
      return NextResponse.json(
        { error: "Faltan datos del cliente (nombre y teléfono son obligatorios)" },
        { status: 400 }
      );
    }
    // Usuario de Telegram: se acepta con o sin @, o como link t.me/usuario
    const telegramUsuario = (cliente?.telegram ?? "")
      .trim()
      .replace(/^https?:\/\/(www\.)?t\.me\//i, "")
      .replace(/^@+/, "");
    if (!/^[A-Za-z0-9_]{5,32}$/.test(telegramUsuario)) {
      return NextResponse.json(
        { error: "Revisá tu usuario de Telegram: 5 a 32 letras, números o guion bajo, sin espacios" },
        { status: 400 }
      );
    }
    if (zonaEnvio !== "retiro_en_persona" && !cliente?.direccion?.trim()) {
      return NextResponse.json(
        { error: "La dirección es obligatoria para envíos a domicilio" },
        { status: 400 }
      );
    }
    if (!items || items.length === 0) {
      return NextResponse.json(
        { error: "El carrito está vacío" },
        { status: 400 }
      );
    }

    const productoIds = items.map((i) => i.producto_id);
    const { data: productos, error: errProductos } = await supabaseAdmin
      .from("productos")
      .select(
        "id, nombre, precio, stock, disponible, tipo_producto, atributos, cuenta_para_envio_flores, categorias ( slug ), precios_cantidad ( cantidad_minima, precio_unitario )"
      )
      .in("id", productoIds);

    if (errProductos || !productos) {
      console.error("Error consultando productos:", errProductos);
      return NextResponse.json(
        { error: "Error consultando productos" },
        { status: 500 }
      );
    }

    let total = 0;
    const itemsParaInsertar: {
      producto_id: string;
      nombre_producto: string;
      cantidad: number;
      precio_unitario: number;
      subtotal: number;
    }[] = [];

    for (const item of items) {
      const producto = productos.find((p) => p.id === item.producto_id);

      if (!producto || !producto.disponible) {
        return NextResponse.json(
          { error: `Un producto de tu pedido ya no está disponible` },
          { status: 400 }
        );
      }
      if (!Number.isInteger(item.cantidad) || item.cantidad <= 0) {
        return NextResponse.json(
          { error: "Cantidad inválida en el pedido" },
          { status: 400 }
        );
      }
      if (producto.stock < item.cantidad) {
        return NextResponse.json(
          { error: `No hay stock suficiente de "${producto.nombre}"` },
          { status: 400 }
        );
      }

      const precioUnitario = calcularPrecioUnitario(
        Number(producto.precio ?? 0),
        item.cantidad,
        (producto.precios_cantidad as any[]) ?? []
      );
      const subtotal = precioUnitario * item.cantidad;
      total += subtotal;

      itemsParaInsertar.push({
        producto_id: producto.id,
        nombre_producto: producto.nombre,
        cantidad: item.cantidad,
        precio_unitario: precioUnitario,
        subtotal,
      });
    }

    const itemsParaEnvio = items.map((item) => {
      const producto = productos.find((p) => p.id === item.producto_id)!;
      const gramosPorUnidad =
        producto.tipo_producto === "materia_vegetal"
          ? Number((producto.atributos as any)?.presentacion_gramos ?? 0)
          : 0;
      return {
        gramos: gramosPorUnidad * item.cantidad,
        categoriaSlug: (producto.categorias as any)?.slug ?? null,
        cuenta_para_envio_flores: producto.cuenta_para_envio_flores,
      };
    });

    // En GBA el envío no se cobra en la web: se cotiza con el mensajero (envioCosto = 0)
    const envioCosto = calcularCostoEnvio(itemsParaEnvio, zonaEnvio);
    const aCotizar = envioACotizar(zonaEnvio);
    const descuentoGBA = aCotizar ? descuentoEnvioGBA(itemsParaEnvio) : null;
    const totalPedido = total + envioCosto;

    // Si paga por transferencia, le toca la cuenta que sigue en el turno
    const cuenta = medioPago === "transferencia" ? await elegirCuentaTransferencia() : null;

    const { data: pedido, error: errPedido } = await supabaseAdmin
      .from("pedidos")
      .insert({
        nombre_cliente: cliente.nombre.trim(),
        telefono: cliente.telefono.trim(),
        telegram_usuario: telegramUsuario,
        email: cliente.email?.trim() || null,
        direccion: cliente.direccion?.trim() || null,
        notas: cliente.notas?.trim() || null,
        zona_envio: zonaEnvio,
        medio_pago: medioPago,
        alias_transferencia: cuenta?.alias ?? null,
        subtotal_productos: total,
        envio_costo: envioCosto,
        total: totalPedido,
      })
      .select()
      .single();

    if (errPedido || !pedido) {
      console.error("Error creando pedido:", errPedido);
      return NextResponse.json(
        { error: "No se pudo crear el pedido" },
        { status: 500 }
      );
    }

    const { error: errItems } = await supabaseAdmin.from("pedido_items").insert(
      itemsParaInsertar.map((i) => ({ ...i, pedido_id: pedido.id }))
    );

    if (errItems) {
      console.error("Error guardando items del pedido:", errItems);
      return NextResponse.json(
        { error: "No se pudieron guardar los productos del pedido" },
        { status: 500 }
      );
    }

    for (const item of items) {
      const producto = productos.find((p) => p.id === item.producto_id)!;
      await supabaseAdmin
        .from("productos")
        .update({ stock: producto.stock - item.cantidad })
        .eq("id", producto.id);
    }

    // Aviso por Telegram (los emails de confirmación se desactivaron a pedido de Nachi:
    // el cliente ve la confirmación en pantalla y el pedido queda en el panel)
    await enviarNotificacionTelegram({
      pedidoId: pedido.id,
      nombreCliente: cliente.nombre.trim(),
      telefono: cliente.telefono.trim(),
      telegramUsuario,
      email: cliente.email?.trim() || null,
      direccion: cliente.direccion?.trim() || null,
      zonaEnvio,
      medioPago,
      aliasTransferencia: cuenta?.alias ?? null,
      items: itemsParaInsertar,
      subtotalProductos: total,
      envioCosto,
      total: totalPedido,
      envioACotizar: aCotizar,
      descuentoGBA,
    });

    return NextResponse.json({
      pedido_id: pedido.id,
      total: totalPedido,
      envio_a_cotizar: aCotizar,
    });
  } catch (err) {
    console.error("Error creando pedido:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}