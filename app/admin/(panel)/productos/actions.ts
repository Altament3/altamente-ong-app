"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

// ---------- Ayudas ----------

async function exigirAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    throw new Error("No autorizado");
  }
  return supabase;
}

const texto = (formData: FormData, campo: string) =>
  ((formData.get(campo) as string) ?? "").trim() || null;

function leerPreciosCantidad(formData: FormData) {
  try {
    const crudo = JSON.parse((formData.get("precios_cantidad") as string) || "[]") as {
      cantidad_minima: number;
      precio_unitario: number;
    }[];
    // Sin repetidos y ordenados por cantidad
    const porCantidad = new Map<number, number>();
    for (const e of crudo) {
      const c = Math.round(Number(e.cantidad_minima));
      const p = Number(e.precio_unitario);
      if (c > 1 && p > 0) porCantidad.set(c, p);
    }
    return [...porCantidad.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([cantidad_minima, precio_unitario]) => ({ cantidad_minima, precio_unitario }));
  } catch {
    return [];
  }
}

async function guardarPreciosCantidad(productoId: string, formData: FormData) {
  const escalones = leerPreciosCantidad(formData);
  const { error: errBorrar } = await supabaseAdmin
    .from("precios_cantidad")
    .delete()
    .eq("producto_id", productoId);
  if (errBorrar) throw new Error(errBorrar.message);

  if (escalones.length > 0) {
    const { error } = await supabaseAdmin
      .from("precios_cantidad")
      .insert(escalones.map((e) => ({ ...e, producto_id: productoId })));
    if (error) throw new Error(error.message);
  }
}

// Datos que necesita el cálculo de envío en las flores
function datosDeFlor(formData: FormData, tipoProducto: string) {
  const esFlor = tipoProducto === "materia_vegetal";
  const gramos = Number(formData.get("presentacion_gramos")) || 1;
  return {
    esFlor,
    presentacion_gramos: gramos,
    cuenta_para_envio_flores: esFlor && formData.get("cuenta_para_envio_flores") === "on",
  };
}

// ---------- Acciones ----------

export async function crearProducto(formData: FormData) {
  const supabase = await exigirAdmin();

  const tipoProducto = formData.get("tipo_producto") as string;
  const flor = datosDeFlor(formData, tipoProducto);

  const { data: nuevo, error } = await supabase
    .from("productos")
    .insert({
      nombre: (formData.get("nombre") as string).trim(),
      slug: (formData.get("slug") as string).trim(),
      categoria_id: (formData.get("categoria_id") as string) || null,
      tipo_producto: tipoProducto,
      precio: Number(formData.get("precio")),
      stock: Number(formData.get("stock")),
      descripcion_corta: texto(formData, "descripcion_corta"),
      descripcion_larga: texto(formData, "descripcion_larga"),
      nombre_corto: texto(formData, "nombre_corto"),
      atributos: flor.esFlor ? { presentacion_gramos: flor.presentacion_gramos } : {},
      cuenta_para_envio_flores: flor.cuenta_para_envio_flores,
      disponible: true,
    })
    .select("id")
    .single();

  if (error || !nuevo) {
    throw new Error(error?.message ?? "No se pudo crear el producto");
  }

  await guardarPreciosCantidad(nuevo.id, formData);

  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
  redirect(`/admin/productos/${nuevo.id}`);
}

export async function actualizarProducto(id: string, formData: FormData) {
  const supabase = await exigirAdmin();

  // Traemos tipo y atributos actuales para no pisar otros datos técnicos
  const { data: actual, error: errActual } = await supabase
    .from("productos")
    .select("tipo_producto, atributos")
    .eq("id", id)
    .single();
  if (errActual || !actual) throw new Error("No se encontró el producto");

  const flor = datosDeFlor(formData, actual.tipo_producto);
  const atributos = { ...((actual.atributos as Record<string, unknown>) ?? {}) };
  if (flor.esFlor) atributos.presentacion_gramos = flor.presentacion_gramos;

  const { error } = await supabase
    .from("productos")
    .update({
      nombre: (formData.get("nombre") as string).trim(),
      categoria_id: (formData.get("categoria_id") as string) || null,
      precio: Number(formData.get("precio")),
      stock: Number(formData.get("stock")),
      disponible: formData.get("disponible") === "on",
      descripcion_corta: texto(formData, "descripcion_corta"),
      descripcion_larga: texto(formData, "descripcion_larga"),
      nombre_corto: texto(formData, "nombre_corto"),
      atributos,
      cuenta_para_envio_flores: flor.cuenta_para_envio_flores,
    })
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  await guardarPreciosCantidad(id, formData);

  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
  redirect("/admin/productos");
}

export async function eliminarProducto(id: string) {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.from("productos").delete().eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
}

export async function subirImagenProducto(id: string, formData: FormData) {
  const supabase = await createSupabaseServerClient();

  const archivo = formData.get("imagen") as File;

  if (!archivo || archivo.size === 0) {
    throw new Error("No se seleccionó ninguna imagen");
  }

  const extension = archivo.name.split(".").pop();
  const nombreArchivo = `${id}-${Date.now()}.${extension}`;

  const { error: errorSubida } = await supabase.storage
    .from("productos")
    .upload(nombreArchivo, archivo, { upsert: true });

  if (errorSubida) {
    throw new Error(errorSubida.message);
  }

  const { data: urlData } = supabase.storage.from("productos").getPublicUrl(nombreArchivo);

  const { error: errorUpdate } = await supabase
    .from("productos")
    .update({ imagen_url: urlData.publicUrl })
    .eq("id", id);

  if (errorUpdate) {
    throw new Error(errorUpdate.message);
  }

  revalidatePath("/admin/productos");
  revalidatePath(`/admin/productos/${id}`);
  revalidatePath("/catalogo");
  redirect(`/admin/productos/${id}`);
}
