# Medusa + Mercado Pago — Starter Astro

> **English.** Medusa v2 backend and admin plus a lean [Astro](https://astro.build) storefront, with **Mercado Pago Checkout Pro**
> (Argentina, Brazil, Chile, Colombia, Mexico, Peru, Uruguay): catalog, product page, cart, step-by-step checkout,
> Mercado Pago redirect and return (approved, pending cash vouchers, rejected) and order confirmation. Server-rendered
> HTML with almost no client JavaScript. Uses [`@ia-erp/medusa-payment-mercadopago`](https://www.npmjs.com/package/@ia-erp/medusa-payment-mercadopago)
> on the backend and [`@ia-erp/medusa-mercadopago-storefront`](https://www.npmjs.com/package/@ia-erp/medusa-mercadopago-storefront).
> Built by IA ERP, a certified Mercado Pago Partners developer.

Backend **Medusa v2** (con su admin) y tienda en **Astro 7**, listos para cobrar con **Mercado Pago Checkout Pro**: tarjetas con cuotas, débito,
efectivo (Rapipago, Pago Fácil, OXXO, Efecty…), saldo de Mercado Pago y PIX en Brasil. Todo se renderiza en el
servidor: casi sin JavaScript en el navegador, rápida y funciona aunque el JavaScript falle.

## Qué incluye

- **Backend** (`apps/backend`): Medusa 2.23 con el plugin
  [`@ia-erp/medusa-payment-mercadopago`](https://www.npmjs.com/package/@ia-erp/medusa-payment-mercadopago), un proveedor
  por país (`pp_mercadopago_cl`, `pp_mercadopago_ar`, …), la pantalla **Configuración → Mercado Pago** del admin,
  envíos opcionales con [`@ia-erp/medusa-fulfillment-zipnova`](https://www.npmjs.com/package/@ia-erp/medusa-fulfillment-zipnova) (`AR`, `CL`, `MX`) e
  integración opcional de **Facturación Electrónica SII Chile con IA ERP** ([`docs.ia-erp.cl`](https://docs.ia-erp.cl)).
  Es el mismo backend del [starter de Next.js](https://github.com/IA-ERP/medusa-mercadopago-starter-nextjs).
- **Tienda** (`apps/storefront`), en Astro:
  - Catálogo, ficha de producto con variantes y carro (cookie `httpOnly` con el id del carro).
  - Checkout en tres pasos: datos y dirección, envío (sólo opciones con precio en la moneda del carro) y pago.
  - **Pagar con Mercado Pago**: crea o reutiliza el cobro del carro y lleva al comprador a Checkout Pro.
  - **`/checkout/mercadopago`**: al volver, completa el pedido y muestra la confirmación. Si el pago está pendiente se
    actualiza sola; si es en efectivo explica cómo terminar; si fue rechazado vuelve al pago con un aviso.
  - Interfaz en español y montos con el formato de cada moneda (CLP sin decimales, ARS con dos…).

## Puesta en marcha

Requisitos: Node 22+, pnpm y PostgreSQL.

```bash
pnpm install
cp apps/backend/.env.template apps/backend/.env       # completar DATABASE_URL, secretos y Mercado Pago (abajo)
pnpm --filter @dtc/backend exec medusa db:migrate     # crea las tablas y los datos de ejemplo
pnpm --filter @dtc/backend exec medusa user -e admin@mi-tienda.cl -p <contraseña>
pnpm --filter @dtc/backend exec medusa exec ./src/scripts/pais-mercadopago.ts cl   # su país: ar, br, cl, co, mx, pe o uy
cp apps/storefront/.env.example apps/storefront/.env  # clave publicable y país de la tienda
pnpm dev                                              # backend y admin en :9000, tienda en :4321
```

`pais-mercadopago.ts` deja los datos de ejemplo listos para vender en el país: crea su región con la moneda y el
proveedor de Mercado Pago, agrega el país al despacho y pone **precios de ejemplo** en esa moneda (no son un tipo de
cambio; ajústelos en el admin). Se puede repetir para sumar otros países.

### Variables del backend (`apps/backend/.env`)

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Base PostgreSQL de Medusa. |
| `MP_CONEXION_CLAVE` | Clave aleatoria (≥ 24 caracteres) para cifrar las llaves de las cuentas conectadas. `openssl rand -base64 32` |
| `MEDUSA_BACKEND_URL` | URL pública del backend: Mercado Pago avisa ahí de cada pago (`/hooks/payment/mercadopago_<país>`). |
| `STOREFRONT_URL` | URL pública de la tienda: Mercado Pago devuelve al comprador a `/checkout/mercadopago`. |
| `IAERP_DTE_API_KEY` | *(Opcional, Chile)* API key de [IA ERP DTE](https://docs.ia-erp.cl): `sk_test_…` para Sandbox (sin tocar SII) o `sk_live_…` para emisión real. |
| `IAERP_DTE_BASE_URL` | *(Opcional)* Por defecto `https://dte.ia-erp.cl`. |
| `IAERP_STOREFRONT_SECRET` | *(Opcional, Chile)* Secreto compartido (≥ 24 chars, mismo valor en `apps/backend/.env` y `apps/storefront/.env`) para firmar la consulta y descarga del PDF tributario en compras de invitados. |

`STORE_CORS` y `AUTH_CORS` deben incluir la URL de la tienda. `REDIS_URL` es opcional en desarrollo.

### Facturación electrónica Chile con IA ERP (opcional)

Si vendes en Chile (`PAIS=cl`) y defines `IAERP_DTE_API_KEY` en `apps/backend/.env`, el starter habilita automáticamente:

- **Selector Boleta (39) vs Factura (33)** en el paso 1 del checkout, con validación de RUT chileno y botón **Buscar en SII** (`GET /v1/contribuyente/{rut}` vía proxy server-side en Medusa; la llave nunca llega al navegador).
- **Emisión automática e idempotente** (`POST https://dte.ia-erp.cl/v1/dte` con `Idempotency-Key: medusa_order_<id>`) al capturarse el pago en CLP.
- **Nota de Crédito electrónica (61)** automática al reembolsar el total de un pedido.
- **Descarga protegida del PDF timbrado** desde la confirmación del pedido (`/api/pedido/<id>/dte.pdf`, restringida al comprador).

Para probar sin tocar el SII ni consumir folios CAF, usa una llave Sandbox (`sk_test_…`). Documentación completa: [docs.ia-erp.cl](https://docs.ia-erp.cl) · Estado del servicio: [status.ia-erp.cl](https://status.ia-erp.cl).

### Envíos con Zipnova — AR, CL y MX (opcional)

El starter incluye [`@ia-erp/medusa-fulfillment-zipnova`](https://www.npmjs.com/package/@ia-erp/medusa-fulfillment-zipnova) (cotización en vivo, multicourier, flota propia, creación y cancelación de envíos). Para activarlo, define en `apps/backend/.env`:

- `ZIPNOVA_COUNTRY` (`AR`, `CL` o `MX`), `ZIPNOVA_ACCOUNT_ID`, `ZIPNOVA_ORIGIN_ID`
- `ZIPNOVA_API_TOKEN` + `ZIPNOVA_API_SECRET` (o `ZIPNOVA_ACCESS_TOKEN` para OAuth2)

Luego agrega `fp_zipnova_<país>` en las opciones de envío desde el admin de Medusa. Si no defines esas variables, el starter sigue operando con el proveedor manual sin cambios.

### Variables de la tienda (`apps/storefront/.env`)

| Variable | Para qué |
|---|---|
| `MEDUSA_BACKEND_URL` | URL del backend de Medusa. |
| `MEDUSA_PUBLISHABLE_KEY` | Clave publicable del canal de ventas (`pk_…`): admin → Configuración → Claves de API publicables. |
| `PAIS` | País de la tienda (`ar`, `br`, `cl`, `co`, `mx`, `pe`, `uy`): define la región, la moneda y el proveedor. |
| `NOMBRE_TIENDA` | Nombre que se muestra en la cabecera. |

### Conectar la cuenta de Mercado Pago

En el admin (`http://localhost:9000/app`) → **Configuración → Mercado Pago**:

- **Chile: «Conectar con Mercado Pago».** Se inicia sesión en Mercado Pago, se autoriza y listo.
- **Todos los países: «Usar mi aplicación».** El admin muestra los pasos para crear una aplicación en Mercado Pago
  Developers, la URL de webhook para pegar y dos campos: Access Token de producción y clave secreta de webhooks.

Si arma las regiones a mano en vez de usar el script: cada región cobra en la moneda de su país, con «Mercado Pago
(`pp_mercadopago_<país>`)» habilitado, una opción de envío y productos con precio en esa moneda.

### Sólo la tienda

Si ya tiene un backend Medusa v2 (2.11 o superior), use sólo `apps/storefront`: instale en su backend el plugin
[`@ia-erp/medusa-payment-mercadopago`](https://www.npmjs.com/package/@ia-erp/medusa-payment-mercadopago) y apunte el
`return_url` de cada proveedor a `https://<tienda>/checkout/mercadopago?session={session_id}` (vea
`apps/backend/medusa-config.ts`).

## Despliegue

- **Backend**: `pnpm --filter @dtc/backend build` y `start`, o [Medusa Cloud](https://medusajs.com/cloud/).
- **Tienda en Node** (incluido): `pnpm --filter @dtc/storefront build` y `start` (servidor standalone en `dist/server/entry.mjs`).
- **Tienda en Cloudflare Workers**: en `apps/storefront`, `npx astro add cloudflare`, quite el adaptador de Node de
  `astro.config.mjs` y defina las variables en el panel o en `wrangler.jsonc`.

Mercado Pago sólo devuelve solo al comprador si la tienda está en **https**.

## Probar sin dinero real

1. En Mercado Pago Developers → **Cuentas de prueba**, cree un vendedor y un comprador del mismo país.
2. Conecte el vendedor de prueba en el admin con «Usar mi aplicación».
3. Compre con el correo del comprador (`test_user_<número>@testuser.com`) y pague en Checkout Pro con su sesión.
   En local (`http://localhost`) abra `/checkout/mercadopago?session=<id de la sesión de pago>` después de pagar.

Probado de punta a punta en noviembre de 2026, en Argentina: compra con tarjeta (ARS 20.999,50, pedido creado) y pago
en efectivo con Rapipago (pantalla de pago pendiente).

El backend incluido se probó con una base nueva: migración, `pais-mercadopago.ts` para Chile y Argentina, y la tienda
desde el catálogo hasta el paso de pago.

## Estructura

```
apps/backend/medusa-config.ts                    plugin y un proveedor de Mercado Pago por país
apps/backend/src/scripts/pais-mercadopago.ts     región, despacho y precios de ejemplo de un país
apps/storefront/src/lib/medusa.ts                cliente de Medusa (sólo servidor)
apps/storefront/src/lib/tienda.ts                región del país, carro y cookie
apps/storefront/src/lib/mercadopago.ts           adaptador para @ia-erp/medusa-mercadopago-storefront
apps/storefront/src/pages/                       catálogo, producto, carro, checkout, vuelta de Mercado Pago y pedido
apps/storefront/src/pages/api/                   acciones de formularios (carro, datos, envío, pagar)
```

El backend viene del [Medusa DTC Starter](https://github.com/medusajs/dtc-starter) (MIT, Medusa).

Licencia MIT · [IA ERP](https://ia-erp.cl) · [Docs API DTE](https://docs.ia-erp.cl) · Plugin: [medusa-payment-mercadopago](https://github.com/IA-ERP/medusa-payment-mercadopago)
