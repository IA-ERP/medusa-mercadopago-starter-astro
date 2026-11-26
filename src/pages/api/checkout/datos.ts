import type { APIRoute } from "astro"
import { PAIS } from "astro:env/server"
import { sdk } from "../../../lib/medusa"
import { carroActual } from "../../../lib/tienda"

const texto = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max)

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const carro = await carroActual(cookies)
  if (!carro) return redirect("/carro", 303)
  const f = await request.formData()
  const email = texto(f, "email", 200)
  const direccion = {
    first_name: texto(f, "first_name"),
    last_name: texto(f, "last_name"),
    address_1: texto(f, "address_1", 200),
    city: texto(f, "city"),
    province: texto(f, "province"),
    postal_code: texto(f, "postal_code", 20),
    phone: texto(f, "phone", 40),
    country_code: PAIS.toLowerCase(),
  }
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !direccion.first_name ||
    !direccion.last_name ||
    !direccion.address_1 ||
    !direccion.city
  ) {
    return redirect("/checkout?error=datos", 303)
  }
  try {
    await sdk.store.cart.update(carro.id, { email, shipping_address: direccion, billing_address: direccion })
  } catch {
    return redirect("/checkout?editar=datos&error=guardar", 303)
  }
  return redirect("/checkout", 303)
}
