import crypto from "node:crypto"
import type { AstroCookies } from "astro"
import { IAERP_STOREFRONT_SECRET, MEDUSA_BACKEND_URL, MEDUSA_PUBLISHABLE_KEY, PAIS } from "astro:env/server"

const COOKIE_PEDIDO = "pedido_reciente"

export interface EstadoIaErp {
  enabled: boolean
  mode: "live" | "test" | null
}

export interface SolicitudDteStorefront {
  tipo_dte: 39 | 33
  rut?: string
  razon_social?: string
  giro?: string
  direccion?: string
  comuna?: string
  email?: string
}

export interface DtePedidoEstado {
  enabled: boolean
  dte:
    | {
        tipo_dte: number
        folio: number
        modo: "live" | "test"
        estado_sii: string
        fecha_emision: string
        monto_total: number
      }
    | {
        estado: "error" | "pendiente_datos"
        codigo: string
      }
    | null
  nc: {
    tipo_dte: number
    folio: number
    modo: "live" | "test"
    estado_sii: string
    fecha_emision: string
  } | null
}

const headersBase = () => ({
  "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
  Accept: "application/json",
})

const backendBase = () => MEDUSA_BACKEND_URL.replace(/\/+$/, "")

function firmarPruebaPedido(orderId: string, email: string): string | null {
  const secret = (IAERP_STOREFRONT_SECRET ?? "").trim()
  if (secret.length < 16) return null
  const ts = Math.floor(Date.now() / 1000)
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${ts}.${orderId}.${email.trim().toLowerCase()}`)
    .digest("hex")
  return `${ts}.${sig}`
}

let estadoCache: { valor: EstadoIaErp; hasta: number } | undefined

/** Comprueba si el backend tiene IA ERP Facturación habilitado (solo para tiendas en Chile `PAIS=cl`). */
export async function estadoIaErp(): Promise<EstadoIaErp> {
  if (PAIS.toLowerCase() !== "cl") return { enabled: false, mode: null }
  if (estadoCache && estadoCache.hasta > Date.now()) return estadoCache.valor
  try {
    const res = await fetch(`${backendBase()}/store/iaerp/estado`, {
      headers: headersBase(),
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return { enabled: false, mode: null }
    const data = (await res.json()) as EstadoIaErp
    const valor: EstadoIaErp = { enabled: Boolean(data.enabled), mode: data.mode ?? null }
    estadoCache = { valor, hasta: Date.now() + 60_000 }
    return valor
  } catch {
    return { enabled: false, mode: null }
  }
}

export async function guardarSolicitudDte(
  cartId: string,
  solicitud: SolicitudDteStorefront
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch(`${backendBase()}/store/iaerp/carritos/${encodeURIComponent(cartId)}/solicitud`, {
      method: "POST",
      headers: { ...headersBase(), "Content-Type": "application/json" },
      body: JSON.stringify(solicitud),
      signal: AbortSignal.timeout(8000),
    })
    if (res.ok) return { ok: true }
    const err = (await res.json().catch(() => ({}))) as { message?: string }
    return { ok: false, message: err.message || "Revisa los datos tributarios ingresados." }
  } catch {
    return { ok: false, message: "No pudimos guardar los datos de facturación. Inténtalo de nuevo." }
  }
}

const ventanasRut = new Map<string, { count: number; resetAt: number }>()

export function verificarLimiteConsultaRut(cartId: string, maxPerMinute = 15): boolean {
  const now = Date.now()
  if (ventanasRut.size > 2000) {
    for (const [k, v] of ventanasRut) {
      if (v.resetAt <= now) ventanasRut.delete(k)
    }
  }
  const actual = ventanasRut.get(cartId)
  if (!actual || actual.resetAt <= now) {
    ventanasRut.set(cartId, { count: 1, resetAt: now + 60_000 })
    return true
  }
  if (actual.count >= maxPerMinute) return false
  actual.count += 1
  return true
}

export async function consultarContribuyenteBackend(rut: string): Promise<Response> {
  return fetch(`${backendBase()}/store/iaerp/contribuyente/${encodeURIComponent(rut)}`, {
    headers: headersBase(),
    signal: AbortSignal.timeout(15_000),
  })
}

export async function estadoDtePedido(orderId: string, email: string | null): Promise<DtePedidoEstado | null> {
  if (PAIS.toLowerCase() !== "cl" || !email) return null
  const proof = firmarPruebaPedido(orderId, email)
  if (!proof) return null
  try {
    const res = await fetch(`${backendBase()}/store/iaerp/pedidos/${encodeURIComponent(orderId)}`, {
      headers: {
        ...headersBase(),
        "x-iaerp-order-proof": proof,
      },
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return null
    return (await res.json()) as DtePedidoEstado
  } catch {
    return null
  }
}

export async function descargarPdfPedido(orderId: string, email: string): Promise<Response | null> {
  const proof = firmarPruebaPedido(orderId, email)
  if (!proof) return null
  return fetch(`${backendBase()}/store/iaerp/pedidos/${encodeURIComponent(orderId)}/pdf`, {
    headers: {
      "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
      "x-iaerp-order-proof": proof,
      Accept: "application/pdf",
    },
    signal: AbortSignal.timeout(25_000),
  })
}

/**
 * Guarda en cookie httpOnly el pedido recién completado por este navegador para autorizar la
 * consulta y descarga del PDF tributario sin exponer documentos por ID suelto.
 */
export function guardarPedidoReciente(cookies: AstroCookies, orderId: string, email: string) {
  if (!orderId || !email) return
  cookies.set(COOKIE_PEDIDO, JSON.stringify({ id: orderId, email }), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: import.meta.env.PROD,
    maxAge: 60 * 60 * 24,
  })
}

export function leerCorreoPedidoAutorizado(cookies: AstroCookies, orderId: string): string | null {
  const raw = cookies.get(COOKIE_PEDIDO)?.value
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { id?: string; email?: string }
    if (parsed.id === orderId && typeof parsed.email === "string" && parsed.email.includes("@")) {
      return parsed.email
    }
  } catch {
    return null
  }
  return null
}
