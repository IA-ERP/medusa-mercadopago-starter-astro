import type { APIRoute } from "astro"
import { sdk } from "../../../lib/medusa"
import { carroOCrear } from "../../../lib/tienda"

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  let f: FormData
  try {
    f = await request.formData()
  } catch {
    return new Response("Formulario inválido", { status: 400 })
  }
  const variantId = String(f.get("variant_id") ?? "")
  const cantidad = Math.min(99, Math.max(1, Math.trunc(Number(f.get("cantidad") ?? 1)) || 1))
  if (!/^variant_[A-Za-z0-9]+$/.test(variantId)) return redirect("/", 303)
  try {
    const carro = await carroOCrear(cookies)
    await sdk.store.cart.createLineItem(carro.id, { variant_id: variantId, quantity: cantidad })
  } catch {
    return redirect("/carro?error=agregar", 303)
  }
  return redirect("/carro", 303)
}
