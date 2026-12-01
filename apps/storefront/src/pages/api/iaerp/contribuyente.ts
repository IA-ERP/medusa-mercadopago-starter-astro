import type { APIRoute } from "astro"
import { consultarContribuyenteBackend, estadoIaErp, verificarLimiteConsultaRut } from "../../../lib/iaerp"
import { COOKIE_CARRO } from "../../../lib/tienda"

export const GET: APIRoute = async ({ url, cookies }) => {
  const estado = await estadoIaErp()
  if (!estado.enabled) {
    return new Response(JSON.stringify({ code: "iaerp_no_configurado", message: "No disponible" }), {
      status: 404,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    })
  }

  // Exigimos carro activo para evitar scraping anónimo del SII a través de la llave del comercio.
  const cartId = cookies.get(COOKIE_CARRO)?.value ?? ""
  if (!/^cart_[A-Za-z0-9]+$/.test(cartId)) {
    return new Response(JSON.stringify({ code: "cart_required", message: "Debes tener un carro activo para consultar el SII." }), {
      status: 403,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    })
  }

  if (!verificarLimiteConsultaRut(cartId, 15)) {
    return new Response(JSON.stringify({ code: "rate_limited", message: "Demasiadas consultas de RUT. Intenta en un minuto." }), {
      status: 429,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Retry-After": "60" },
    })
  }

  const rut = (url.searchParams.get("rut") ?? "").trim()
  if (!rut || rut.length > 16) {
    return new Response(JSON.stringify({ code: "rut_invalido", message: "Ingresa un RUT válido." }), {
      status: 422,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    })
  }

  try {
    const upstream = await consultarContribuyenteBackend(rut)
    const body = await upstream.text()
    return new Response(body, {
      status: upstream.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    })
  } catch {
    return new Response(JSON.stringify({ code: "iaerp_unavailable", message: "No se pudo consultar el SII." }), {
      status: 502,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    })
  }
}
