import type { APIRoute } from "astro"
import { ensureMercadoPagoSession, isMercadoPago } from "@ia-erp/medusa-mercadopago-storefront/core"
import { sdk } from "../../../lib/medusa"
import { sdkMercadoPago } from "../../../lib/mercadopago"
import { carroActual } from "../../../lib/tienda"

// Prepara (o reutiliza si sigue vigente) el cobro de Mercado Pago del carro y lleva al comprador a Checkout Pro.
export const POST: APIRoute = async ({ cookies, redirect }) => {
  const carro = await carroActual(cookies)
  if (!carro?.email || !carro.shipping_address || !(carro.shipping_methods?.length ?? 0)) {
    return redirect("/checkout", 303)
  }
  try {
    const { payment_providers } = await sdk.store.payment.listPaymentProviders({ region_id: carro.region_id! })
    const proveedor = payment_providers.find((p) => isMercadoPago(p.id))?.id
    if (!proveedor) return redirect("/checkout?error=sin-mercadopago", 303)
    const { approvalUrl } = await ensureMercadoPagoSession({ cart: carro, sdk: sdkMercadoPago, providerId: proveedor })
    return new Response(null, { status: 303, headers: { Location: approvalUrl } })
  } catch (e) {
    console.error("Mercado Pago:", e instanceof Error ? e.message : e)
    return redirect("/checkout?error=mercadopago", 303)
  }
}
