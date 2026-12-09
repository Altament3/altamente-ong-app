"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { EstadoPedido } from "@/lib/estados-pedido";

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
