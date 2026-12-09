import { createSupabaseServerClient } from "@/lib/supabase-server";
import { crearProducto } from "../actions";
import PreciosCantidadEditor from "../PreciosCantidadEditor";

const campo = "w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2";

export default async function NuevoProductoPage() {
  const supabase = await createSupabaseServerClient();
  const { data: categorias } = await supabase
    .from("categorias")
    .select("id, nombre")
    .order("nombre");

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-bold text-neutral-900 mb-6">Nuevo producto</h1>
      <form action={crearProducto} className="space-y-4">
        <div>
          <label className="text-sm text-neutral-600">Nombre *</label>
          <input name="nombre" required className={campo} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-neutral-600">Slug (URL) *</label>
            <input name="slug" required placeholder="ej: mburucuya-creme" className={campo} />
            <p className="text-xs text-neutral-400 mt-1">Sin espacios ni mayúsculas, con guiones.</p>
          </div>
          <div>
            <label className="text-sm text-neutral-600">Nombre corto</label>
            <input name="nombre_corto" placeholder="ej: mburu" className={campo} />
            <p className="text-xs text-neutral-400 mt-1">Para el reporte de Telegram.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-neutral-600">Categoría</label>
            <select name="categoria_id" className={campo}>
              <option value="">Sin categoría</option>
              {categorias?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-neutral-600">Tipo de producto *</label>
            <select name="tipo_producto" required defaultValue="materia_vegetal" className={campo}>
              <option value="materia_vegetal">Materia vegetal (flor)</option>
              <option value="extracto_aceite">Extracto / Aceite</option>
              <option value="crema_topico">Crema / Tópico</option>
              <option value="comestible">Comestible</option>
            </select>
          </div>
        </div>
        <div>
          <label className="text-sm text-neutral-600">Descripción corta</label>
          <input name="descripcion_corta" className={campo} />
          <p className="text-xs text-neutral-400 mt-1">Se ve en la tarjeta del catálogo.</p>
        </div>
        <div>
          <label className="text-sm text-neutral-600">Descripción larga</label>
          <textarea name="descripcion_larga" rows={5} className={campo} />
          <p className="text-xs text-neutral-400 mt-1">
            Se ve al entrar al producto. Si la dejás vacía, se muestra la corta.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-neutral-600">Precio *</label>
            <input name="precio" type="number" step="0.01" required className={campo} />
            <p className="text-xs text-neutral-400 mt-1">En flores, por gramo.</p>
          </div>
          <div>
            <label className="text-sm text-neutral-600">Stock *</label>
            <input name="stock" type="number" required className={campo} />
          </div>
        </div>

        <PreciosCantidadEditor inicial={[{ cantidad_minima: 10, precio_unitario: "" }]} />

        <div className="border border-neutral-200 rounded-xl p-4 space-y-3">
          <p className="text-sm text-neutral-600">Solo para flores (materia vegetal)</p>
          <div>
            <label className="text-sm text-neutral-600">Gramos por unidad</label>
            <input name="presentacion_gramos" type="number" min={1} defaultValue={1} className={campo} />
            <p className="text-xs text-neutral-400 mt-1">Casi siempre 1: se vende por gramo.</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-neutral-600">
            <input type="checkbox" name="cuenta_para_envio_flores" defaultChecked />
            Cuenta para la promo de envío (5 g, 10 g…)
          </label>
          <p className="text-xs text-neutral-400">
            En aceites, cremas, comestibles y hongos esto se ignora y no cuenta para la promo.
          </p>
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-emerald-600 text-white font-medium hover:bg-emerald-700"
        >
          Crear producto
        </button>
      </form>
    </div>
  );
}
