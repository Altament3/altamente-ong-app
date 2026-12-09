import { supabaseAdmin } from "@/lib/supabase-admin";

/**
 * Cuentas para recibir transferencias. Se turnan: cada pedido con transferencia
 * le toca la cuenta siguiente a la del último pedido con transferencia.
 * Para agregar, quitar o cambiar una cuenta, se edita esta lista.
 */
export const CUENTAS_TRANSFERENCIA = [
  { alias: "MDEMARIA", titular: "María Ignacia Mansilla" },
  { alias: "cuent4.arg", titular: "Cristóbal Hidalgo" },
] as const;

export type CuentaTransferencia = (typeof CUENTAS_TRANSFERENCIA)[number];

export function cuentaPorAlias(alias: string | null | undefined): CuentaTransferencia | null {
  return CUENTAS_TRANSFERENCIA.find((c) => c.alias === alias) ?? null;
}

/** Elige la cuenta que sigue en el turno */
export async function elegirCuentaTransferencia(): Promise<CuentaTransferencia> {
  const { data } = await supabaseAdmin
    .from("pedidos")
    .select("alias_transferencia")
    .not("alias_transferencia", "is", null)
    .order("created_at", { ascending: false })
    .limit(1);

  const ultimo = data?.[0]?.alias_transferencia as string | undefined;
  const idx = CUENTAS_TRANSFERENCIA.findIndex((c) => c.alias === ultimo);
  return CUENTAS_TRANSFERENCIA[(idx + 1) % CUENTAS_TRANSFERENCIA.length];
}
