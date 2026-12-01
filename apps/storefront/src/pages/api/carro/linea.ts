import type { APIRoute } from "astro"
import { sdk } from "../../../lib/medusa"
import { carroActual } from "../../../lib/tienda"

// Cambia la cantidad de una línea del carro, o la quita con cantidad 0.
export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  let f: FormData
  try {
    f = await request.formData()
  } catch {
    return new Response("Formulario inválido", { status: 400 })
  }
  const lineaId = String(f.get("linea_id") ?? "")
  const cantidad = Math.min(99, Math.max(0, Math.trunc(Number(f.get("cantidad") ?? 0)) || 0))
  try {
    const carro = await carroActual(cookies)
    if (!carro || !carro.items?.some((i) => i.id === lineaId)) return redirect("/carro", 303)
    if (cantidad === 0) await sdk.store.cart.deleteLineItem(carro.id, lineaId)
    else await sdk.store.cart.updateLineItem(carro.id, lineaId, { quantity: cantidad })
  } catch {
    return redirect("/carro?error=linea", 303)
  }
  return redirect("/carro", 303)
}
