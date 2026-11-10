import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// Descarga los pedidos de un mes como planilla (CSV que Excel abre directo).
// Uso: /admin/reportes/exportar?mes=2026-08

// El layout del panel no protege este archivo, así que se controla acá también.
export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const mes = new URL(request.url).searchParams.get("mes") ?? "";
  if (!/^\d{4}-\d{2}$/.test(mes)) {
    return NextResponse.json(
      { error: "Mes inválido. Usá el formato AAAA-MM." },
      { status: 400 }
    );
  }

  // Límites del mes en hora de Argentina (UTC-3)
  const [anio, mesNum] = mes.split("-").map(Number);
  const desde = new Date(Date.UTC(anio, mesNum - 1, 1, 3));
  const hasta = new Date(Date.UTC(anio, mesNum, 1, 3));

  const filas: Record<string, unknown>[] = [];
  const tanda = 1000;
  for (let i = 0; ; i += tanda) {
    const { data, error } = await supabase
      .from("pedidos")
      .select("*, pedido_items ( nombre_producto, cantidad, subtotal )")
      .gte("created_at", desde.toISOString())
      .lt("created_at", hasta.toISOString())
      .order("created_at", { ascending: true })
      .range(i, i + tanda - 1);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    filas.push(...((data ?? []) as Record<string, unknown>[]));
    if (!data || data.length < tanda) break;
  }

  // Columnas: todas las de la tabla pedidos + una con el detalle de productos
  const columnas = Array.from(
    new Set(filas.flatMap((f) => Object.keys(f)).filter((k) => k !== "pedido_items"))
  );

  const celda = (valor: unknown) => {
    if (valor === null || valor === undefined) return "";
    let texto =
      typeof valor === "object" ? JSON.stringify(valor) : String(valor);
    // Excel en español usa coma decimal
    // (Supabase a veces devuelve los montos como texto, ej. "4700.00")
    if (typeof valor === "number" || /^-?\d+\.\d+$/.test(texto)) {
      texto = texto.replace(".", ",");
    }
    return `"${texto.replace(/"/g, '""')}"`;
  };

  const lineas = [
    [...columnas, "productos"].map(celda).join(";"),
    ...filas.map((f) => {
      const items = (f.pedido_items as
        | { nombre_producto: string; cantidad: number }[]
        | null) ?? [];
      const detalle = items
        .map((it) => `${it.cantidad}x ${it.nombre_producto}`)
        .join(" | ");
      return [...columnas.map((c) => celda(f[c])), celda(detalle)].join(";");
    }),
  ];

  // El \uFEFF inicial hace que Excel respete los acentos
  const csv = "\uFEFF" + lineas.join("\r\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pedidos-${mes}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}