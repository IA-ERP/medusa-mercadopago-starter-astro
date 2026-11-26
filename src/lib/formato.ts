import { PAIS } from "astro:env/server"

// Montos de Medusa en unidad mayor (15990 = $15.990). Cada moneda con sus decimales (CLP sin decimales).
export function dinero(monto: number | null | undefined, moneda: string | null | undefined): string {
  if (monto == null || !moneda) return ""
  return new Intl.NumberFormat(`es-${PAIS.toUpperCase()}`, {
    style: "currency",
    currency: moneda.toUpperCase(),
  }).format(monto)
}
