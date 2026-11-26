# Medusa + Mercado Pago — Starter Astro

> **English.** A lean [Astro](https://astro.build) storefront for **Medusa v2** with **Mercado Pago Checkout Pro**
> (Argentina, Brazil, Chile, Colombia, Mexico, Peru, Uruguay): catalog, product page, cart, step-by-step checkout,
> Mercado Pago redirect and return (approved, pending cash vouchers, rejected) and order confirmation. Server-rendered
> HTML with almost no client JavaScript. Uses [`@ia-erp/medusa-payment-mercadopago`](https://www.npmjs.com/package/@ia-erp/medusa-payment-mercadopago)
> on the backend and [`@ia-erp/medusa-mercadopago-storefront`](https://www.npmjs.com/package/@ia-erp/medusa-mercadopago-storefront).
> Built by IA ERP, a certified Mercado Pago Partners developer.

Tienda en **Astro 7** para **Medusa v2** que cobra con **Mercado Pago Checkout Pro**: tarjetas con cuotas, débito,
efectivo (Rapipago, Pago Fácil, OXXO, Efecty…), saldo de Mercado Pago y PIX en Brasil. Todo se renderiza en el
servidor: casi sin JavaScript en el navegador, rápida y funciona aunque el JavaScript falle.

## Qué incluye

- Catálogo, ficha de producto con variantes y carro (cookie `httpOnly` con el id del carro).
- Checkout en tres pasos: datos y dirección, envío (sólo opciones con precio en la moneda del carro) y pago.
- **Pagar con Mercado Pago**: crea o reutiliza el cobro del carro y lleva al comprador a Checkout Pro.
- **`/checkout/mercadopago`**: al volver, completa el pedido y muestra la confirmación. Si el pago está pendiente se
  actualiza sola; si es en efectivo explica cómo terminar; si fue rechazado vuelve al pago con un aviso.
- Interfaz en español y montos con el formato de cada moneda (CLP sin decimales, ARS con dos…).

## Requisitos

Un backend Medusa v2 (2.11 o superior) con el plugin
[`@ia-erp/medusa-payment-mercadopago`](https://www.npmjs.com/package/@ia-erp/medusa-payment-mercadopago):

```ts
// medusa-config.ts del backend
plugins: [{ resolve: "@ia-erp/medusa-payment-mercadopago", options: {} }],
modules: [
  { resolve: "@ia-erp/medusa-payment-mercadopago/modules/mercadopago-conexion" },
  {
    resolve: "@medusajs/medusa/payment",
    options: {
      providers: [
        {
          resolve: "@ia-erp/medusa-payment-mercadopago/providers/mercadopago",
          id: "cl", // código del país en minúsculas
          options: {
            country: "CL",
            return_url: "https://mi-tienda.cl/checkout/mercadopago?session={session_id}",
          },
        },
      ],
    },
  },
],
```

Variables del backend: `MP_CONEXION_CLAVE` (clave aleatoria de ≥ 24 caracteres) y `MEDUSA_BACKEND_URL` (URL pública).
`STORE_CORS` debe incluir la URL de la tienda. Luego, en el admin: **Configuración → Mercado Pago** («Conectar con
Mercado Pago» en Chile, o «Usar mi aplicación» en cualquier país) y habilite el proveedor en la región del país, con
una opción de envío.

## Puesta en marcha

```bash
npm install
cp .env.example .env    # backend, clave publicable y país de la tienda
npm run dev             # http://localhost:4321
```

| Variable | Para qué |
|---|---|
| `MEDUSA_BACKEND_URL` | URL del backend de Medusa. |
| `MEDUSA_PUBLISHABLE_KEY` | Clave publicable del canal de ventas (`pk_…`). |
| `PAIS` | País de la tienda (`ar`, `br`, `cl`, `co`, `mx`, `pe`, `uy`): define la región, la moneda y el proveedor. |
| `NOMBRE_TIENDA` | Nombre que se muestra en la cabecera. |

## Despliegue

- **Node** (incluido): `npm run build` y `npm start` (servidor standalone en `dist/server/entry.mjs`).
- **Cloudflare Workers**: `npx astro add cloudflare`, quite el adaptador de Node de `astro.config.mjs` y defina las
  variables en el panel o en `wrangler.jsonc`.

Mercado Pago sólo devuelve solo al comprador si la tienda está en **https**.

## Probar sin dinero real

1. En Mercado Pago Developers → **Cuentas de prueba**, cree un vendedor y un comprador del mismo país.
2. Conecte el vendedor de prueba en el admin con «Usar mi aplicación».
3. Compre con el correo del comprador (`test_user_<número>@testuser.com`) y pague en Checkout Pro con su sesión.
   En local (`http://localhost`) abra `/checkout/mercadopago?session=<id de la sesión de pago>` después de pagar.

Probado de punta a punta en noviembre de 2026, en Argentina: compra con tarjeta (ARS 20.999,50, pedido creado) y pago
en efectivo con Rapipago (pantalla de pago pendiente).

## Estructura

```
src/lib/medusa.ts        cliente de Medusa (sólo servidor)
src/lib/tienda.ts        región del país, carro y cookie
src/lib/mercadopago.ts   adaptador para @ia-erp/medusa-mercadopago-storefront
src/pages/               catálogo, producto, carro, checkout, vuelta de Mercado Pago y pedido
src/pages/api/           acciones de formularios (carro, datos, envío, pagar)
```

Licencia MIT · [IA ERP](https://ia-erp.cl) · Plugin: [medusa-payment-mercadopago](https://github.com/KSS-Develop/medusa-payment-mercadopago)
