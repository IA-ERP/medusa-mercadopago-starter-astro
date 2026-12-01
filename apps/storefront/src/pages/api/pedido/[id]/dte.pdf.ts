import type { APIRoute } from "astro"
import { descargarPdfPedido, leerCorreoPedidoAutorizado } from "../../../../lib/iaerp"

export const GET: APIRoute = async ({ params, cookies }) => {
  const id = params.id ?? ""
  if (!/^order_[A-Za-z0-9]+$/.test(id)) {
    return new Response("Pedido inválido", { status: 400 })
  }

  const email = leerCorreoPedidoAutorizado(cookies, id)
  if (!email) {
    return new Response("No autorizado para descargar este documento.", {
      status: 403,
      headers: { "Cache-Control": "private, no-store" },
    })
  }

  try {
    const upstream = await descargarPdfPedido(id, email)
    if (!upstream) {
      return new Response("Configura IAERP_STOREFRONT_SECRET para habilitar la descarga de PDF.", {
        status: 503,
        headers: { "Cache-Control": "private, no-store" },
      })
    }
    if (!upstream.ok) {
      return new Response("Documento tributario no disponible todavía.", {
        status: upstream.status,
        headers: { "Cache-Control": "private, no-store" },
      })
    }
    const bytes = await upstream.arrayBuffer()
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": upstream.headers.get("content-disposition") || `inline; filename="${id}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch {
    return new Response("No se pudo obtener el PDF tributario.", { status: 502 })
  }
}
