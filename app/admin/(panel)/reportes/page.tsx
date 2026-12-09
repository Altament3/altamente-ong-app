import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// Argentina está siempre en UTC-3 (no tiene horario de verano),
// así un pedido del 31 a las 23 h cuenta en ese mes y no en el siguiente.
const OFFSET_AR_MS = 3 * 60 * 60 * 1000;

type Item = {
  producto_id: string | null;
  nombre_producto: string;
  cantidad: number;
  subtotal: number;
};

type Escalon = {
  veces: number;
  unidades: number;
  socios: Map<string, { nombre: string; veces: number }>;
};
type Pedido = {
  id: string;
  created_at: string;
  total: number;
  estado: string;
  nombre_cliente: string | null;
  email: string | null;
  telefono: string | null;
  notas: string | null;
  medio_pago: string | null;
  pedido_items: Item[] | null;
};

type MedioPago = "Efectivo" | "Transferencia" | "Mixto" | "Sin dato";

// Usa el medio de pago elegido en el checkout; en pedidos viejos, lo deduce de las notas.
function medioDePago(p: { medio_pago: string | null; notas: string | null }): MedioPago {
  if (p.medio_pago === "efectivo") return "Efectivo";
  if (p.medio_pago === "transferencia") return "Transferencia";
  const t = (p.notas ?? "").toLowerCase();
  const efectivo = t.includes("efectivo");
  const transf = t.includes("transf");
  if (efectivo && transf) return "Mixto";
  if (efectivo) return "Efectivo";
  if (transf) return "Transferencia";
  return "Sin dato";
}

// Cada socio se identifica por su email (si falta, por teléfono o nombre),
// así cuenta como la misma persona aunque escriba su nombre distinto.
function claveSocio(p: Pedido) {
  return (
    p.email?.trim().toLowerCase() ||
    p.telefono?.replace(/\D/g, "") ||
    p.nombre_cliente?.trim().toLowerCase() ||
    "sin-datos"
  );
}

// Para comparar nombres sin importar mayúsculas, acentos ni espacios de más
function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

type InfoProducto = { nombre: unknown; tipo_producto: unknown; atributos: unknown };

// Devuelve { nombre, gramos } de un ítem de flor, o null si no es flor.
// - Pedidos importados del Excel: los gramos vienen en el nombre ("10g Low Cost A", "5 low cost a").
// - Pedidos hechos en la app: cantidad × gramos de la presentación del producto.
function leerPresentacion(
  it: Item,
  infoProducto: Map<string, InfoProducto>
): { nombre: string; gramos: number } | null {
  const pr = it.producto_id ? infoProducto.get(it.producto_id) : undefined;
  if (pr) {
    if (pr.tipo_producto !== "materia_vegetal") return null;
    const porUnidad =
      (pr.atributos as { presentacion_gramos?: number } | null)?.presentacion_gramos ?? 1;
    return {
      nombre: String(pr.nombre),
      gramos: (Number(it.cantidad) || 0) * porUnidad,
    };
  }
  const m = it.nombre_producto
    ?.trim()
    .match(/^(\d+(?:[.,]\d+)?)\s*(?:g|gr|grs|gramos)?\.?\s+(.+)$/i);
  if (!m) return null;
  const gramos = Number(m[1].replace(",", ".")) * (Number(it.cantidad) || 1);
  return { nombre: m[2].trim(), gramos };
}

type Mes = {
  clave: string; // "2026-08"
  ventas: number;
  pedidos: number;
};

function claveMes(fechaISO: string) {
  return new Date(new Date(fechaISO).getTime() - OFFSET_AR_MS)
    .toISOString()
    .slice(0, 7);
}

function nombreMes(clave: string) {
  const texto = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${clave}-01T12:00:00Z`));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

function variacion(actual: number, anterior: number | undefined) {
  if (anterior === undefined || anterior === 0) return null;
  return ((actual - anterior) / anterior) * 100;
}

async function traerPedidos() {
  const supabase = await createSupabaseServerClient();
  const todos: Pedido[] = [];
  const tanda = 1000; // Supabase devuelve como máximo 1000 filas por consulta
  for (let desde = 0; ; desde += tanda) {
    const { data, error } = await supabase
      .from("pedidos")
      .select(
        "id, created_at, total, estado, nombre_cliente, email, telefono, notas, medio_pago, pedido_items ( producto_id, nombre_producto, cantidad, subtotal )"
      )
      .neq("estado", "cancelado")
      .order("created_at", { ascending: true })
      .range(desde, desde + tanda - 1);
    if (error) throw new Error(error.message);
    todos.push(...((data ?? []) as unknown as Pedido[]));
    if (!data || data.length < tanda) break;
  }
  return todos;
}

function TablaProductos({
  titulo,
  filas,
}: {
  titulo: string;
  filas: [string, { cantidad: number; subtotal: number; esFlor?: boolean }][];
}) {
  return (
    <div>
      <h3 className="text-base font-semibold text-neutral-900 mb-3">{titulo}</h3>
      {filas.length === 0 ? (
        <p className="text-sm text-neutral-500">Sin datos este mes.</p>
      ) : (
        <div className="overflow-x-auto border border-neutral-200 rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-neutral-500">
              <tr>
                <th className="text-left font-medium px-4 py-2">Producto</th>
                <th className="text-right font-medium px-4 py-2">Cantidad</th>
                <th className="text-right font-medium px-4 py-2">Total</th>
              </tr>
            </thead>
            <tbody>
              {filas.map(([nombre, r]) => (
                <tr key={nombre} className="border-t border-neutral-100">
                  <td className="px-4 py-2 text-neutral-900">{nombre}</td>
                  <td
                    className={`px-4 py-2 text-right tabular-nums ${r.cantidad === 0 ? "text-red-600" : ""}`}
                  >
                    {r.cantidad} {r.esFlor ? "g" : "u."}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {pesos(r.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { mes: mesElegido } = await searchParams;
  const pedidos = await traerPedidos();

  const supabase = await createSupabaseServerClient();
  const { data: catalogo } = await supabase
    .from("productos")
    .select("nombre")
    .eq("disponible", true);

  // Datos de cada producto, para pasar unidades a gramos en los pedidos de la app
  const { data: productosDb } = await supabase
    .from("productos")
    .select("id, nombre, tipo_producto, atributos");
  const infoProducto = new Map(
    (productosDb ?? []).map((pr) => [pr.id as string, pr])
  );
  const nombresCatalogo = new Map(
    (productosDb ?? []).map((pr) => [normalizar(pr.nombre as string), pr.nombre as string])
  );

  // Agrupar por mes
  const porMes = new Map<string, Mes>();
  for (const p of pedidos) {
    const clave = claveMes(p.created_at);
    const m = porMes.get(clave) ?? { clave, ventas: 0, pedidos: 0 };
    m.ventas += Number(p.total) || 0;
    m.pedidos += 1;
    porMes.set(clave, m);
  }
  const meses = [...porMes.values()].sort((a, b) =>
    a.clave.localeCompare(b.clave)
  );

  // Agrupar por trimestre
  const porTrimestre = new Map<string, { ventas: number; pedidos: number }>();
  for (const m of meses) {
    const [anio, mesNum] = m.clave.split("-").map(Number);
    const clave = `T${Math.ceil(mesNum / 3)} ${anio}`;
    const t = porTrimestre.get(clave) ?? { ventas: 0, pedidos: 0 };
    t.ventas += m.ventas;
    t.pedidos += m.pedidos;
    porTrimestre.set(clave, t);
  }

  const maxVentas = Math.max(1, ...meses.map((m) => m.ventas));
  const totalHistorico = meses.reduce((s, m) => s + m.ventas, 0);

  // Detalle del mes elegido (por defecto, el más reciente)
  const mesDetalle =
    meses.find((m) => m.clave === mesElegido) ?? meses[meses.length - 1];
  const productosMes = new Map<
    string,
    { cantidad: number; subtotal: number; esFlor?: boolean }
  >();
  if (mesDetalle) {
    for (const p of pedidos) {
      if (claveMes(p.created_at) !== mesDetalle.clave) continue;
      for (const it of p.pedido_items ?? []) {
        // Las flores se agrupan por producto y se cuentan en gramos,
        // así "10g Low Cost A" y "5 low cost a" suman al mismo producto.
        const flor = leerPresentacion(it, infoProducto);
        const nombre = flor
          ? nombresCatalogo.get(normalizar(flor.nombre)) ?? flor.nombre
          : it.nombre_producto;
        const r = productosMes.get(nombre) ?? { cantidad: 0, subtotal: 0 };
        r.cantidad += flor ? flor.gramos : Number(it.cantidad) || 0;
        r.subtotal += Number(it.subtotal) || 0;
        if (flor) r.esFlor = true;
        productosMes.set(nombre, r);
      }
    }
  }
  const pedidosMes = mesDetalle
    ? pedidos.filter((p) => claveMes(p.created_at) === mesDetalle.clave)
    : [];

  // Productos: ranking por cantidad, sumando los del catálogo que no se vendieron
  for (const prod of catalogo ?? []) {
    if (!productosMes.has(prod.nombre)) {
      const esFlor = (productosDb ?? []).some(
        (x) => x.nombre === prod.nombre && x.tipo_producto === "materia_vegetal"
      );
      productosMes.set(prod.nombre, { cantidad: 0, subtotal: 0, esFlor });
    }
  }
  const ranking = [...productosMes.entries()].sort(
    (a, b) => b[1].cantidad - a[1].cantidad || b[1].subtotal - a[1].subtotal
  );
  const masVendidos = ranking.filter(([, r]) => r.cantidad > 0).slice(0, 10);
  const menosVendidos = [...ranking].reverse().slice(0, 10);

  // Medios de pago
  const medios = new Map<MedioPago, { pedidos: number; monto: number }>();
  for (const p of pedidosMes) {
    const m = medioDePago(p);
    const r = medios.get(m) ?? { pedidos: 0, monto: 0 };
    r.pedidos += 1;
    r.monto += Number(p.total) || 0;
    medios.set(m, r);
  }
  const ordenMedios: MedioPago[] = ["Efectivo", "Transferencia", "Mixto", "Sin dato"];
  const totalMes = mesDetalle?.ventas ?? 0;

  // Socios del mes
  const socios = new Map<
    string,
    { nombre: string; email: string; pedidos: number; gasto: number }
  >();
  for (const p of pedidosMes) {
    const k = claveSocio(p);
    const r = socios.get(k) ?? {
      nombre: p.nombre_cliente?.trim() || "Sin nombre",
      email: p.email ?? "",
      pedidos: 0,
      gasto: 0,
    };
    r.pedidos += 1;
    r.gasto += Number(p.total) || 0;
    if (p.nombre_cliente?.trim()) r.nombre = p.nombre_cliente.trim(); // el más reciente
    socios.set(k, r);
  }
  const sociosMes = [...socios.values()].sort((a, b) => b.gasto - a.gasto);

  // Presentaciones: cuántas veces se llevó cada producto en cada cantidad de gramos
  const presentaciones = new Map<
    string,
    { nombres: Map<string, number>; porGramos: Map<number, Escalon> }
  >();
  for (const p of pedidosMes) {
    const k = claveSocio(p);
    const nombreSocio = p.nombre_cliente?.trim() || p.email || "Sin nombre";
    for (const it of p.pedido_items ?? []) {
      const leido = leerPresentacion(it, infoProducto);
      if (!leido) continue;
      const clave = normalizar(leido.nombre);
      const prod = presentaciones.get(clave) ?? { nombres: new Map(), porGramos: new Map() };
      prod.nombres.set(leido.nombre, (prod.nombres.get(leido.nombre) ?? 0) + 1);
      const r = prod.porGramos.get(leido.gramos) ?? { veces: 0, unidades: 0, socios: new Map() };
      r.veces += 1;
      r.unidades += leido.gramos;
      const sc = r.socios.get(k) ?? { nombre: nombreSocio, veces: 0 };
      sc.veces += 1;
      r.socios.set(k, sc);
      prod.porGramos.set(leido.gramos, r);
      presentaciones.set(clave, prod);
    }
  }
  const presentacionesOrdenadas = [...presentaciones.entries()]
    .map(([clave, prod]) => ({
      clave,
      // nombre del catálogo si existe; si no, el más usado en los pedidos
      nombre:
        nombresCatalogo.get(clave) ??
        [...prod.nombres.entries()].sort((a, b) => b[1] - a[1])[0][0],
      porGramos: [...prod.porGramos.entries()].sort((a, b) => b[0] - a[0]),
      veces: [...prod.porGramos.values()].reduce((s, r) => s + r.veces, 0),
    }))
    .sort((a, b) => b.veces - a.veces);

  if (meses.length === 0) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 mb-1">Reportes</h1>
        <p className="text-neutral-500">Todavía no hay pedidos registrados.</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-1">Reportes</h1>
      <p className="text-sm text-neutral-400 mb-6">
        Todo el historial, mes a mes · no incluye pedidos cancelados
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="border border-neutral-200 rounded-xl p-4">
          <p className="text-sm text-neutral-500">Ventas históricas</p>
          <p className="text-2xl font-bold text-neutral-900">
            {pesos(totalHistorico)}
          </p>
        </div>
        <div className="border border-neutral-200 rounded-xl p-4">
          <p className="text-sm text-neutral-500">Pedidos históricos</p>
          <p className="text-2xl font-bold text-neutral-900">
            {pedidos.length}
          </p>
        </div>
        <div className="border border-neutral-200 rounded-xl p-4">
          <p className="text-sm text-neutral-500">Meses con ventas</p>
          <p className="text-2xl font-bold text-neutral-900">{meses.length}</p>
        </div>
      </div>

      {/* Ventas por mes */}
      <h2 className="text-lg font-semibold text-neutral-900 mb-3">
        Ventas por mes
      </h2>
      <div className="overflow-x-auto border border-neutral-200 rounded-xl mb-8">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-neutral-500">
            <tr>
              <th className="text-left font-medium px-4 py-2">Mes</th>
              <th className="text-left font-medium px-4 py-2 w-1/3">Ventas</th>
              <th className="text-right font-medium px-4 py-2">Pedidos</th>
              <th className="text-right font-medium px-4 py-2">Ticket prom.</th>
              <th className="text-right font-medium px-4 py-2">vs. mes ant.</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {[...meses].reverse().map((m) => {
              const idx = meses.findIndex((x) => x.clave === m.clave);
              const v = variacion(m.ventas, meses[idx - 1]?.ventas);
              const activo = m.clave === mesDetalle?.clave;
              return (
                <tr
                  key={m.clave}
                  className={`border-t border-neutral-100 ${activo ? "bg-emerald-50/50" : ""}`}
                >
                  <td className="px-4 py-2 font-medium text-neutral-900 whitespace-nowrap">
                    <Link
                      href={`/admin/reportes?mes=${m.clave}`}
                      className="hover:text-emerald-600"
                    >
                      {nombreMes(m.clave)}
                    </Link>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 rounded-full bg-neutral-100">
                        <div
                          className="h-2 rounded-full bg-emerald-600"
                          style={{ width: `${(m.ventas / maxVentas) * 100}%` }}
                        />
                      </div>
                      <span className="tabular-nums text-neutral-900 whitespace-nowrap">
                        {pesos(m.ventas)}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {m.pedidos}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {pesos(m.ventas / m.pedidos)}
                  </td>
                  <td
                    className={`px-4 py-2 text-right tabular-nums ${
                      v === null
                        ? "text-neutral-300"
                        : v >= 0
                          ? "text-emerald-600"
                          : "text-red-600"
                    }`}
                  >
                    {v === null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(0)}%`}
                  </td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <a
                      href={`/admin/reportes/exportar?mes=${m.clave}`}
                      className="text-emerald-700 hover:text-emerald-900"
                    >
                      Descargar Excel
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Trimestres */}
      <h2 className="text-lg font-semibold text-neutral-900 mb-3">
        Por trimestre
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        {[...porTrimestre.entries()].reverse().map(([clave, t]) => (
          <div key={clave} className="border border-neutral-200 rounded-xl p-4">
            <p className="text-sm text-neutral-500">{clave}</p>
            <p className="text-xl font-bold text-neutral-900">
              {pesos(t.ventas)}
            </p>
            <p className="text-xs text-neutral-400">{t.pedidos} pedidos</p>
          </div>
        ))}
      </div>

      {/* Detalle del mes */}
      {mesDetalle && (
        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4 border-t border-neutral-200 pt-6">
            <h2 className="text-xl font-bold text-neutral-900">
              Detalle de {nombreMes(mesDetalle.clave)}
            </h2>
            <p className="text-xs text-neutral-400">
              Tocá otro mes en la tabla para cambiar el detalle
            </p>
          </div>

          {/* Medios de pago */}
          <h3 className="text-base font-semibold text-neutral-900 mb-3">
            Medios de pago
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-2">
            {ordenMedios
              .filter((m) => medios.has(m))
              .map((m) => {
                const r = medios.get(m)!;
                const pct = totalMes > 0 ? (r.monto / totalMes) * 100 : 0;
                return (
                  <div key={m} className="border border-neutral-200 rounded-xl p-4">
                    <p className="text-sm text-neutral-500">{m}</p>
                    <p className="text-xl font-bold text-neutral-900">
                      {r.pedidos} <span className="text-sm font-normal text-neutral-400">pedidos</span>
                    </p>
                    <p className="text-sm text-neutral-700 tabular-nums">
                      {pesos(r.monto)} · {pct.toFixed(0)}%
                    </p>
                  </div>
                );
              })}
          </div>
          <p className="text-xs text-neutral-400 mb-8">
            Se toma de la forma de pago elegida al comprar (en pedidos viejos, de las notas).
          </p>

          {/* Productos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <TablaProductos titulo="Más vendidos" filas={masVendidos} />
            <TablaProductos titulo="Menos vendidos" filas={menosVendidos} />
          </div>

          {/* Socios */}
          <h3 className="text-base font-semibold text-neutral-900 mb-3">
            Socios del mes ({sociosMes.length})
          </h3>
          <div className="overflow-x-auto border border-neutral-200 rounded-xl">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-neutral-500">
                <tr>
                  <th className="text-left font-medium px-4 py-2">Socio</th>
                  <th className="text-right font-medium px-4 py-2">Pedidos</th>
                  <th className="text-right font-medium px-4 py-2">Gasto del mes</th>
                  <th className="text-right font-medium px-4 py-2">Ticket prom.</th>
                </tr>
              </thead>
              <tbody>
                {sociosMes.map((sc, i) => (
                  <tr key={i} className="border-t border-neutral-100">
                    <td className="px-4 py-2">
                      <p className="text-neutral-900">{sc.nombre}</p>
                      {sc.email && (
                        <p className="text-xs text-neutral-400">{sc.email}</p>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{sc.pedidos}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{pesos(sc.gasto)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {pesos(sc.gasto / sc.pedidos)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Presentaciones (5 g, 10 g, etc.) */}
          <h3 className="text-base font-semibold text-neutral-900 mt-8 mb-1">
            Cantidades por producto
          </h3>
          <p className="text-xs text-neutral-400 mb-3">
            Cuántas veces se llevó cada flor en cada cantidad de gramos, y quién.
            Sirve para ver cuánto se usan las promos de 5 g y 10 g.
          </p>
          {presentacionesOrdenadas.length === 0 ? (
            <p className="text-sm text-neutral-500">
              Este mes no hay flores con gramos registrados.
            </p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {presentacionesOrdenadas.map((pr) => (
                <div key={pr.clave} className="border border-neutral-200 rounded-xl p-4">
                  <div className="flex items-baseline justify-between mb-3">
                    <p className="font-medium text-neutral-900">{pr.nombre}</p>
                    <p className="text-xs text-neutral-400">
                      {pr.veces} {pr.veces === 1 ? "pedido" : "pedidos"}
                    </p>
                  </div>
                  <div className="space-y-3">
                    {pr.porGramos.map(([gramos, r]) => {
                      const quienes = [...r.socios.values()].sort(
                        (a, b) => b.veces - a.veces
                      );
                      return (
                        <div key={gramos}>
                          <div className="flex items-baseline justify-between text-sm">
                            <span
                              className={
                                gramos >= 5
                                  ? "font-medium text-emerald-700"
                                  : "text-neutral-500"
                              }
                            >
                              {gramos} g
                            </span>
                            <span className="tabular-nums text-neutral-900">
                              {r.veces} {r.veces === 1 ? "vez" : "veces"}
                            </span>
                          </div>
                          <p className="text-xs text-neutral-500 mt-1">
                            {quienes
                              .map((q) => `${q.nombre}${q.veces > 1 ? ` (${q.veces})` : ""}`)
                              .join(" · ")}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
