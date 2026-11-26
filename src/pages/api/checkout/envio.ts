import type { APIRoute } from "astro"
import { sdk } from "../../../lib/medusa"
import { carroActual } from "../../../lib/tienda"

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const carro = await carroActual(cookies)
  if (!carro) return redirect("/carro", 303)
  const opcion = String((await request.formData()).get("option_id") ?? "")
  if (!/^so_[A-Za-z0-9]+$/.test(opcion)) return redirect("/checkout?editar=envio", 303)
  try {
    await sdk.store.cart.addShippingMethod(carro.id, { option_id: opcion })
  } catch {
    return redirect("/checkout?editar=envio&error=envio", 303)
  }
  return redirect("/checkout", 303)
}
