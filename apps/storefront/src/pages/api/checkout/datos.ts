import type { APIRoute } from "astro"
import { PAIS } from "astro:env/server"
import { estadoIaErp, guardarSolicitudDte } from "../../../lib/iaerp"
import { sdk } from "../../../lib/medusa"
import { carroActual } from "../../../lib/tienda"

const texto = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max)

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const carro = await carroActual(cookies)
  if (!carro) return redirect("/carro", 303)

  let f: FormData
  try {
    f = await request.formData()
  } catch {
    return new Response("Formulario inválido", { status: 400 })
  }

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
    return redirect("/checkout?editar=datos&error=datos", 303)
  }

  try {
    await sdk.store.cart.update(carro.id, { email, shipping_address: direccion, billing_address: direccion })
  } catch {
    return redirect("/checkout?editar=datos&error=guardar", 303)
  }

  const iaerp = await estadoIaErp()
  if (iaerp.enabled) {
    const tipoDte = Number(f.get("tipo_dte") ?? 39) === 33 ? 33 : 39
    const solicitud =
      tipoDte === 33
        ? {
            tipo_dte: 33 as const,
            rut: texto(f, "dte_rut", 16),
            razon_social: texto(f, "dte_razon_social", 100),
            giro: texto(f, "dte_giro", 40),
            direccion: texto(f, "dte_direccion", 70) || direccion.address_1.slice(0, 70),
            comuna: texto(f, "dte_comuna", 20) || direccion.city.slice(0, 20),
            email,
          }
        : {
            tipo_dte: 39 as const,
            email,
          }

    const resDte = await guardarSolicitudDte(carro.id, solicitud)
    if (!resDte.ok) {
      return redirect("/checkout?editar=datos&error=factura", 303)
    }
  }

  return redirect("/checkout", 303)
}
