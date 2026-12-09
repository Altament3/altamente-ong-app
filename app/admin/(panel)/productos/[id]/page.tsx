import { notFound } from "next/navigation";
import Image from "next/image";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { actualizarProducto, subirImagenProducto } from "../actions";
import PreciosCantidadEditor from "../PreciosCantidadEditor";

const campo = "w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2";

const TIPOS: Record<string, string> = {
  materia_vegetal: "Materia vegetal (flor)",
  extracto_aceite: "Extracto / Aceite",
  crema_topico: "Crema / Tópico",
  comestible: "Comestible",
};

export default async function EditarProductoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const [{ data: producto }, { data: categorias }, { data: precios }] = await Promise.all([
    supabase.from("productos").select("*").eq("id", id).single(),
    supabase.from("categorias").select("id, nombre").order("nombre"),
    supabase
      .from("precios_cantidad")
      .select("cantidad_minima, precio_unitario")
      .eq("producto_id", id)
      .order("cantidad_minima"),
  ]);

  if (!producto) {
    notFound();
  }

  const esFlor = producto.tipo_producto === "materia_vegetal";
  const actualizarConId = actualizarProducto.bind(null, id);
  const subirImagenConId = subirImagenProducto.bind(null, id);

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-bold text-neutral-900 mb-6">Editar producto</h1>

      <div className="mb-8 border border-neutral-200 rounded-xl p-4">
        <p className="text-sm text-neutral-600 mb-3">Foto del producto</p>

        {producto.imagen_url ? (
          <div className="relative w-40 h-40 rounded-lg overflow-hidden bg-neutral-100 mb-4">
            <Image src={producto.imagen_url} alt={producto.nombre} fill className="object-cover" />
          </div>
        ) : (
          <div className="w-40 h-40 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-400 text-sm mb-4 text-center px-2">
            Sin foto (se muestra la imagen de su categoría)
          </div>
        )}

        <form action={subirImagenConId} className="space-y-3">
          <input type="file" name="imagen" accept="image/*" required className="w-full text-sm" />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-neutral-800 text-white text-sm font-medium hover:bg-neutral-900"
          >
            Subir foto
          </button>
        </form>
      </div>

      <form action={actualizarConId} className="space-y-4">
        <div>
          <label className="text-sm text-neutral-600">Nombre *</label>
          <input name="nombre" defaultValue={producto.nombre} required className={campo} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-neutral-600">Nombre corto</label>
            <input
              name="nombre_corto"
              defaultValue={producto.nombre_corto ?? ""}
              placeholder="ej: semi"
              className={campo}
            />
            <p className="text-xs text-neutral-400 mt-1">Para el reporte de Telegram.</p>
          </div>
          <div>
            <label className="text-sm text-neutral-600">Categoría</label>
            <select name="categoria_id" defaultValue={producto.categoria_id ?? ""} className={campo}>
              <option value="">Sin categoría</option>
              {categorias?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-neutral-400 -mt-2">
          Tipo: {TIPOS[producto.tipo_producto] ?? producto.tipo_producto}
        </p>
        <div>
          <label className="text-sm text-neutral-600">Descripción corta</label>
          <input
            name="descripcion_corta"
            defaultValue={producto.descripcion_corta ?? ""}
            className={campo}
          />
          <p className="text-xs text-neutral-400 mt-1">Se ve en la tarjeta del catálogo.</p>
        </div>
        <div>
          <label className="text-sm text-neutral-600">Descripción larga</label>
          <textarea
            name="descripcion_larga"
            rows={5}
            defaultValue={producto.descripcion_larga ?? ""}
            className={campo}
          />
          <p className="text-xs text-neutral-400 mt-1">
            Se ve al entrar al producto. Si la dejás vacía, se muestra la corta.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-neutral-600">Precio *</label>
            <input
              name="precio"
              type="number"
              step="0.01"
              defaultValue={producto.precio ?? 0}
              required
              className={campo}
            />
            {esFlor && <p className="text-xs text-neutral-400 mt-1">Por gramo.</p>}
          </div>
          <div>
            <label className="text-sm text-neutral-600">Stock *</label>
            <input name="stock" type="number" defaultValue={producto.stock} required className={campo} />
          </div>
        </div>

        <PreciosCantidadEditor
          inicial={(precios ?? []).map((p) => ({
            cantidad_minima: Number(p.cantidad_minima),
            precio_unitario: Number(p.precio_unitario),
          }))}
        />

        {esFlor && (
          <div className="border border-neutral-200 rounded-xl p-4 space-y-3">
            <p className="text-sm text-neutral-600">Datos de flor</p>
            <div>
              <label className="text-sm text-neutral-600">Gramos por unidad</label>
              <input
                name="presentacion_gramos"
                type="number"
                min={1}
                defaultValue={producto.atributos?.presentacion_gramos ?? 1}
                className={campo}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-neutral-600">
              <input
                type="checkbox"
                name="cuenta_para_envio_flores"
                defaultChecked={producto.cuenta_para_envio_flores ?? true}
              />
              Cuenta para la promo de envío (5 g, 10 g…)
            </label>
          </div>
        )}

        <label className="flex items-center gap-2 text-sm text-neutral-600">
          <input type="checkbox" name="disponible" defaultChecked={producto.disponible} />
          Disponible en el catálogo
        </label>
        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-emerald-600 text-white font-medium hover:bg-emerald-700"
        >
          Guardar cambios
        </button>
      </form>
    </div>
  );
}
