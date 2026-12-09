export type ZonaEnvio = "CABA" | "GBA" | "retiro_en_persona";

export interface ItemParaEnvio {
  /** Gramos totales de este ítem (cantidad × gramos por unidad) */
  gramos: number;
  /** slug de la categoría del producto (ej: 'premium','premium-vip', 'semipremium', 'low-cost') */
  categoriaSlug?: string | null;
  /** false para todo lo que no sea flor promocionable (ej: hongos adaptógenos) */
  cuenta_para_envio_flores: boolean;
}

/**
 * Reglas de envío (tabla de Nachi, diciembre 2026):
 *
 * - CABA: $8.000
 * - GBA: $15.000 en adelante según la dirección. NO se cobra en la web:
 *   se cotiza con el mensajero y se le confirma al cliente después.
 * - 5 g o más de flor (sumando categorías): CABA $6.000 / GBA −$2.000
 * - 10 g Premium o Premium VIP, 15 g Semipremium o 20 g Low Cost
 *   (dentro de una misma categoría): CABA gratis / GBA −$8.000
 * - Solo cuentan las flores (cuenta_para_envio_flores = true);
 *   mushs, adaptógenos, aceites, cremas y comestibles no entran.
 */

const ENVIO_CABA = 8000;
const ENVIO_CABA_TIER_1 = 6000;

const UMBRAL_TIER_2: Record<string, number> = {
  premium: 10,
  "premium-vip": 10,
  semipremium: 15,
  "low-cost": 20,
};

const UMBRAL_TIER_1_GRAMOS = 5;
const DESCUENTO_TIER_1_GBA = 2000;
const DESCUENTO_TIER_2_GBA = 8000;

/** true si el envío de esa zona no se calcula en la web y hay que cotizarlo */
export function envioACotizar(zona: ZonaEnvio): boolean {
  return zona === "GBA";
}

type Tier = 0 | 1 | 2;

function calcularTier(items: ItemParaEnvio[]): Tier {
  const flores = items.filter((i) => i.cuenta_para_envio_flores && i.gramos > 0);
  if (flores.length === 0) return 0;

  const gramosPorCategoria: Record<string, number> = {};
  for (const f of flores) {
    const key = f.categoriaSlug ?? "sin_categoria";
    gramosPorCategoria[key] = (gramosPorCategoria[key] ?? 0) + f.gramos;
  }
  const alcanzaTier2 = Object.entries(gramosPorCategoria).some(
    ([categoria, gramos]) =>
      UMBRAL_TIER_2[categoria] !== undefined && gramos >= UMBRAL_TIER_2[categoria]
  );
  if (alcanzaTier2) return 2;

  const totalGramos = flores.reduce((acc, f) => acc + f.gramos, 0);
  return totalGramos >= UMBRAL_TIER_1_GRAMOS ? 1 : 0;
}

/**
 * Costo de envío que se cobra en la web.
 * GBA devuelve 0 porque se cotiza aparte (ver envioACotizar).
 */
export function calcularCostoEnvio(items: ItemParaEnvio[], zona: ZonaEnvio): number {
  if (zona !== "CABA") return 0; // retiro: gratis · GBA: a cotizar
  const tier = calcularTier(items);
  if (tier === 2) return 0;
  if (tier === 1) return ENVIO_CABA_TIER_1;
  return ENVIO_CABA;
}

/**
 * Descuento que le corresponde a un pedido de GBA sobre el valor que cotice el mensajero.
 * Devuelve null si no le corresponde ninguno.
 */
export function descuentoEnvioGBA(
  items: ItemParaEnvio[]
): { monto: number; motivo: string } | null {
  const tier = calcularTier(items);
  if (tier === 2) {
    return {
      monto: DESCUENTO_TIER_2_GBA,
      motivo: "llega al mínimo de su categoría (10 g Premium/VIP, 15 g Semi o 20 g Low Cost)",
    };
  }
  if (tier === 1) return { monto: DESCUENTO_TIER_1_GBA, motivo: "lleva 5 g o más" };
  return null;
}
