"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { EstadoPedido } from "@/lib/estados-pedido";
import { descuentoEnvioGBA } from "@/lib/envio";

export async function actualizarEstadoPedido(id: string, estado: EstadoPedido) {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("pedidos")
    .update({ estado })
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin/pedidos");
}

/**
 * Elimina un pedido y sus productos.
 * - Solo puede hacerlo una cuenta admin.
 * - Si el pedido se hizo desde la web, devuelve las unidades al stock
 *   (los importados del Excel nunca descontaron stock, así que no se tocan).
 */
export async function eliminarPedido(id: string) {
  // 1. Verificar que quien lo pide sea admin
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    throw new Error("No autorizado");
  }

  // 2. Traer el pedido con sus productos
  const { data: pedido, error: errPedido } = await supabaseAdmin
    .from("pedidos")
    .select("id, notas, pedido_items ( producto_id, cantidad )")
    .eq("id", id)
    .single();
  if (errPedido || !pedido) {
    throw new Error("No se encontró el pedido");
  }

  // 3. Devolver stock (solo pedidos hechos desde la web)
  const esImportado = (pedido.notas ?? "").includes("[Importado");
  if (!esImportado) {
    const items = (pedido.pedido_items ?? []) as { producto_id: string | null; cantidad: number }[];
    for (const it of items) {
      if (!it.producto_id) continue;
      const { data: prod } = await supabaseAdmin
        .from("productos")
        .select("stock")
        .eq("id", it.producto_id)
        .single();
      if (prod) {
        await supabaseAdmin
          .from("productos")
          .update({ stock: (Number(prod.stock) || 0) + (Number(it.cantidad) || 0) })
          .eq("id", it.producto_id);
      }
    }
  }

  // 4. Borrar primero los productos del pedido y después el pedido
  const { error: errItems } = await supabaseAdmin.from("pedido_items").delete().eq("pedido_id", id);
  if (errItems) throw new Error(errItems.message);

  const { error: errBorrar } = await supabaseAdmin.from("pedidos").delete().eq("id", id);
  if (errBorrar) throw new Error(errBorrar.message);

  revalidatePath("/admin/pedidos");
  revalidatePath("/admin/reportes");
  revalidatePath("/admin/dashboard");
}

/**
 * Datos de los productos de un pedido para calcular el descuento de envío.
 * Exportada para que la página de pedidos pueda mostrar el descuento antes de cotizar.
 */
export async function itemsParaEnvioDePedidos(pedidoIds: string[]) {
  const resultado = new Map<string, { gramos: number; categoriaSlug: string | null; cuenta_para_envio_flores: boolean }[]>();
  if (pedidoIds.length === 0) return resultado;

  const { data: items } = await supabaseAdmin
    .from("pedido_items")
    .select("pedido_id, producto_id, cantidad")
    .in("pedido_id", pedidoIds);

  const ids = [...new Set((items ?? []).map((i) => i.producto_id).filter(Boolean))] as string[];
  const { data: prods } = ids.length
    ? await supabaseAdmin
        .from("productos")
        .select("id, tipo_producto, atributos, cuenta_para_envio_flores, categorias ( slug )")
        .in("id", ids)
    : { data: [] as any[] };
  const info = new Map((prods ?? []).map((p: any) => [p.id, p]));

  for (const it of items ?? []) {
    const p: any = it.producto_id ? info.get(it.producto_id) : null;
    if (!p) continue;
    const gramosPorUnidad =
      p.tipo_producto === "materia_vegetal" ? Number(p.atributos?.presentacion_gramos ?? 0) : 0;
    const lista = resultado.get(it.pedido_id) ?? [];
    lista.push({
      gramos: gramosPorUnidad * (Number(it.cantidad) || 0),
      categoriaSlug: p.categorias?.slug ?? null,
      cuenta_para_envio_flores: !!p.cuenta_para_envio_flores,
    });
    resultado.set(it.pedido_id, lista);
  }
  return resultado;
}

/**
 * Guarda lo que cotizó el mensajero para un pedido de GBA:
 * le resta el descuento que le corresponde y actualiza envío y total.
 */
export async function guardarEnvioGBA(id: string, cotizado: number) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    throw new Error("No autorizado");
  }
  if (!(cotizado > 0)) throw new Error("El valor tiene que ser mayor a cero");

  const { data: pedido, error } = await supabaseAdmin
    .from("pedidos")
    .select("id, zona_envio, subtotal_productos")
    .eq("id", id)
    .single();
  if (error || !pedido) throw new Error("No se encontró el pedido");
  if (pedido.zona_envio !== "GBA") throw new Error("El pedido no es de GBA");

  const items = (await itemsParaEnvioDePedidos([id])).get(id) ?? [];
  const descuento = descuentoEnvioGBA(items);
  const final = Math.max(0, Math.round(cotizado) - (descuento?.monto ?? 0));
  const subtotal = Number(pedido.subtotal_productos) || 0;

  const { error: errUpdate } = await supabaseAdmin
    .from("pedidos")
    .update({ envio_cotizado: Math.round(cotizado), envio_costo: final, total: subtotal + final })
    .eq("id", id);
  if (errUpdate) throw new Error(errUpdate.message);

  revalidatePath("/admin/pedidos");
  revalidatePath("/admin/reportes");
  revalidatePath("/admin/dashboard");
  revalidatePath(`/pedido/${id}`);
}
