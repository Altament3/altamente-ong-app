import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// Argentina está siempre en UTC-3 (no tiene horario de verano),
// así un pedido del 31 a las 23 h cuenta en ese mes y no en el siguiente.
const OFFSET_AR_MS = 3 * 60 * 60 * 1000;

type Item = { nombre_producto: string; cantidad: number; subtotal: number };
type Pedido = {
  id: string;
  created_at: string;
  total: number;
  estado: string;
  pedido_items: Item[] | null;
};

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
        "id, created_at, total, estado, pedido_items ( nombre_producto, cantidad, subtotal )"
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

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { mes: mesElegido } = await searchParams;
  const pedidos = await traerPedidos();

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
  const productosMes = new Map<string, { cantidad: number; subtotal: number }>();
  if (mesDetalle) {
    for (const p of pedidos) {
      if (claveMes(p.created_at) !== mesDetalle.clave) continue;
      for (const it of p.pedido_items ?? []) {
        const r = productosMes.get(it.nombre_producto) ?? {
          cantidad: 0,
          subtotal: 0,
        };
        r.cantidad += Number(it.cantidad) || 0;
        r.subtotal += Number(it.subtotal) || 0;
        productosMes.set(it.nombre_producto, r);
      }
    }
  }
  const topProductos = [...productosMes.entries()]
    .sort((a, b) => b[1].subtotal - a[1].subtotal)
    .slice(0, 10);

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
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <h2 className="text-lg font-semibold text-neutral-900">
              Productos más vendidos · {nombreMes(mesDetalle.clave)}
            </h2>
            <p className="text-xs text-neutral-400">
              Tocá un mes en la tabla para ver su detalle
            </p>
          </div>
          {topProductos.length === 0 ? (
            <p className="text-neutral-500 mb-8">
              Este mes no tiene productos registrados.
            </p>
          ) : (
            <div className="overflow-x-auto border border-neutral-200 rounded-xl">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-4 py-2">Producto</th>
                    <th className="text-right font-medium px-4 py-2">Unidades</th>
                    <th className="text-right font-medium px-4 py-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {topProductos.map(([nombre, r]) => (
                    <tr key={nombre} className="border-t border-neutral-100">
                      <td className="px-4 py-2 text-neutral-900">{nombre}</td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {r.cantidad}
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
        </>
      )}
    </div>
  );
}