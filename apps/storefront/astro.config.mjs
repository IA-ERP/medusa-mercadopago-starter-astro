// @ts-check
import { defineConfig, envField } from "astro/config"
import node from "@astrojs/node"

// Tienda renderizada en el servidor: el carro, el checkout y la vuelta de Mercado Pago necesitan cookies.
export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  security: { checkOrigin: true },
  env: {
    schema: {
      MEDUSA_BACKEND_URL: envField.string({ context: "server", access: "public", url: true }),
      MEDUSA_PUBLISHABLE_KEY: envField.string({ context: "server", access: "public", startsWith: "pk_" }),
      // País de la tienda (código ISO de 2 letras). Define la región de Medusa, la moneda y el proveedor
      // pp_mercadopago_<país>.
      PAIS: envField.string({ context: "server", access: "public", default: "cl", length: 2 }),
      NOMBRE_TIENDA: envField.string({ context: "server", access: "public", default: "Mi tienda" }),
      // Opcional (Chile + IA ERP DTE): secreto compartido con apps/backend para firmar descargas de PDF tributario.
      IAERP_STOREFRONT_SECRET: envField.string({ context: "server", access: "secret", optional: true }),
    },
  },
})
