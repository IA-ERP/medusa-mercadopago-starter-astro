import type { HttpTypes } from "@medusajs/types"
import type { MercadoPagoSdk } from "@ia-erp/medusa-mercadopago-storefront/core"
import { sdk } from "./medusa"

// Adaptador del SDK de Medusa para las funciones de @ia-erp/medusa-mercadopago-storefront.
export const sdkMercadoPago: MercadoPagoSdk<HttpTypes.StoreOrder> = {
  store: {
    payment: {
      initiatePaymentSession: (cart, body) =>
        sdk.store.payment.initiatePaymentSession(cart as HttpTypes.StoreCart, body),
    },
    cart: {
      complete: (id) => sdk.store.cart.complete(id) as ReturnType<MercadoPagoSdk<HttpTypes.StoreOrder>["store"]["cart"]["complete"]>,
      retrieve: (id, query) => sdk.store.cart.retrieve(id, query),
    },
  },
}
