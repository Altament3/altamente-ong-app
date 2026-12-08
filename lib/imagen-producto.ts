// Imagen a mostrar para un producto:
// 1) su foto real, si tiene
// 2) si no, la imagen genérica de su categoría (public/categorias)
// 3) si no tiene categoría, la de su tipo de producto
// 4) y si no, una genérica

type ProductoConImagen = {
  imagen_url?: string | null;
  tipo_producto?: string | null;
  categorias?: { nombre?: string | null; slug?: string | null } | null;
};

// Categoría (nombre o slug, sin acentos, en minúscula y con guiones) → archivo
const POR_CATEGORIA: Record<string, string> = {
  "materia-vegetal": "materia-vegetal",
  "premium-vip": "premium-vip",
  premium: "premium",
  semipremium: "semipremium",
  "low-cost": "low-cost",
  "aceites-cbd": "aceites-cbd",
  "cremas-y-topicos": "cremas-topicos",
  "cremas-topicos": "cremas-topicos",
  comestibles: "comestibles",
  suplementos: "suplementos",
};

const POR_TIPO: Record<string, string> = {
  materia_vegetal: "materia-vegetal",
  extracto_aceite: "aceites-cbd",
  crema_topico: "cremas-topicos",
  comestible: "comestibles",
};

function aClave(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function imagenDeProducto(producto: ProductoConImagen): string {
  if (producto.imagen_url) return producto.imagen_url;

  const categoria = producto.categorias?.slug || producto.categorias?.nombre;
  const archivo =
    (categoria && POR_CATEGORIA[aClave(categoria)]) ||
    (producto.tipo_producto && POR_TIPO[producto.tipo_producto]) ||
    "generico";

    return `/categorias/${archivo}.jpg`;
}