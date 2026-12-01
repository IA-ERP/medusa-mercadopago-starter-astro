import type { AstroCookies } from "astro"
import type { HttpTypes } from "@medusajs/types"
import { PAIS } from "astro:env/server"
import { sdk } from "./medusa"

export const COOKIE_CARRO = "carro_id"

// SameSite=Lax: la cookie llega cuando Mercado Pago devuelve al comprador (navegación de primer nivel).
export function guardarCarro(cookies: AstroCookies, id: string) {
  cookies.set(COOKIE_CARRO, id, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: import.meta.env.PROD,
    maxAge: 60 * 60 * 24 * 14,
  })
}

export function borrarCarro(cookies: AstroCookies) {
  cookies.delete(COOKIE_CARRO, { path: "/" })
}

let regionCache: { region: HttpTypes.StoreRegion; hasta: number } | undefined

// Región de Medusa del país de la tienda (moneda y medios de pago).
export async function region(): Promise<HttpTypes.StoreRegion> {
  if (regionCache && regionCache.hasta > Date.now()) return regionCache.region
  const { regions } = await sdk.store.region.list({ fields: "id,name,currency_code,*countries" })
  const r = regions.find((x) => x.countries?.some((c) => c.iso_2 === PAIS.toLowerCase()))
  if (!r) throw new Error(`No hay una región de Medusa con el país «${PAIS}»`)
  regionCache = { region: r, hasta: Date.now() + 5 * 60_000 }
  return r
}

export const CAMPOS_CARRO =
  "id,region_id,email,currency_code,total,subtotal,shipping_total,tax_total,item_total,completed_at,metadata," +
  "*items,*items.variant,*items.product,*shipping_address,*shipping_methods," +
  "*payment_collection,*payment_collection.payment_sessions"

// Lee el carro de la cookie tal cual (también si ya se completó). La cookie sólo se borra si Medusa dice que el
// carro no existe: un corte del backend no debe vaciar el carro del comprador.
export async function leerCarro(cookies: AstroCookies): Promise<HttpTypes.StoreCart | null> {
  const id = cookies.get(COOKIE_CARRO)?.value
  if (!id) return null
  try {
    const { cart } = await sdk.store.cart.retrieve(id, { fields: CAMPOS_CARRO })
    return cart
  } catch (e) {
    if ((e as { status?: number })?.status === 404) borrarCarro(cookies)
    else throw e
    return null
  }
}

// Carro en curso: uno ya completado (pedido creado) ya no sirve para comprar.
export async function carroActual(cookies: AstroCookies): Promise<HttpTypes.StoreCart | null> {
  const cart = await leerCarro(cookies)
  if (cart?.completed_at) {
    borrarCarro(cookies)
    return null
  }
  return cart
}

export async function carroOCrear(cookies: AstroCookies): Promise<HttpTypes.StoreCart> {
  const actual = await carroActual(cookies)
  if (actual) return actual
  const r = await region()
  const { cart } = await sdk.store.cart.create({ region_id: r.id }, { fields: CAMPOS_CARRO })
  guardarCarro(cookies, cart.id)
  return cart
}

export function cantidadItems(cart: HttpTypes.StoreCart | null): number {
  return (cart?.items ?? []).reduce((n, i) => n + i.quantity, 0)
}
