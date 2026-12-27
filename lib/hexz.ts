import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

const BASE_URL = 'https://distribution.hexzrecargas.com'

export interface HexzApiError {
  code: string
  message: string
  message_es?: string
  request_id?: string
  fields?: Array<Record<string, any>>
  alternatives?: Array<Record<string, any>>
}

export interface HexzResponse<T = any> {
  ok: boolean
  status: number
  data?: T
  error?: HexzApiError
  etag?: string | null
  retryAfter?: number
  requestId?: string
}

function getHexzCredentials() {
  if (process.env.HEXZ_KEY_ID && process.env.HEXZ_SECRET) {
    return {
      keyId: process.env.HEXZ_KEY_ID.trim(),
      secret: process.env.HEXZ_SECRET.trim(),
    }
  }

  const fullKey = process.env.HEXZ_API_KEY?.trim()
  if (!fullKey || fullKey.length <= 44) {
    throw new Error(
      'Configura HEXZ_API_KEY o (HEXZ_KEY_ID + HEXZ_SECRET) en tus variables de entorno.'
    )
  }

  // El secreto son exactamente los últimos 43 caracteres después de hxd_<env>_<id>_
  const secret = fullKey.slice(-43)
  const keyId = fullKey.slice(0, -44)
  return { keyId, secret }
}

function signRequest(method: string, path: string, rawBody: string) {
  const { keyId, secret } = getHexzCredentials()
  const ts = String(Math.floor(Date.now() / 1000))
  const nonce = randomUUID().replace(/-/g, '')
  const bodyHash = createHash('sha256').update(rawBody).digest('hex')
  const base = [ts, nonce, method.toUpperCase(), path, bodyHash].join('\n')
  const sig = createHmac('sha256', secret).update(base).digest('hex')

  return {
    'X-Hexz-Key': keyId,
    'X-Hexz-Timestamp': ts,
    'X-Hexz-Nonce': nonce,
    'X-Hexz-Signature': sig,
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function hexzRequest<T = any>(
  method: 'GET' | 'POST',
  path: string,
  options?: {
    body?: Record<string, any>
    idempotencyKey?: string
    ifNoneMatch?: string
    maxRetries?: number
  }
): Promise<HexzResponse<T>> {
  const rawBody = options?.body ? JSON.stringify(options.body) : ''
  const maxRetries = options?.maxRetries ?? (method === 'GET' || options?.idempotencyKey ? 3 : 1)

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const authHeaders = signRequest(method, path, rawBody)
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept-Encoding': 'gzip',
        ...authHeaders,
      }

      if (options?.idempotencyKey) {
        headers['Idempotency-Key'] = options.idempotencyKey
      }
      if (options?.ifNoneMatch) {
        headers['If-None-Match'] = options.ifNoneMatch
      }

      const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: rawBody || undefined,
        cache: 'no-store',
      })

      const etag = res.headers.get('etag')
      const retryAfterHeader = res.headers.get('retry-after')
      const retryAfter = retryAfterHeader ? Number(retryAfterHeader) : undefined

      if (res.status === 304) {
        return { ok: true, status: 304, etag }
      }

      const text = await res.text()
      let json: any = null
      try {
        json = text ? JSON.parse(text) : null
      } catch {
        json = null
      }

      if (res.ok) {
        return {
          ok: true,
          status: res.status,
          data: json as T,
          etag,
          requestId: json?.request_id,
        }
      }

      const retryableStatus = [429, 500, 502, 503, 504].includes(res.status)
      if (retryableStatus && attempt < maxRetries) {
        const waitMs =
          res.status === 429 && retryAfter
            ? Math.min(retryAfter * 1000, 10000)
            : 600 * Math.pow(2, attempt - 1)
        await sleep(waitMs)
        continue
      }

      return {
        ok: false,
        status: res.status,
        error: json?.error ?? {
          code: `http_${res.status}`,
          message: text || `HTTP ${res.status}`,
          message_es: `Error del proveedor (HTTP ${res.status})`,
        },
        retryAfter,
        requestId: json?.error?.request_id,
      }
    } catch (err: any) {
      console.error('[HEXZ ERROR]', {
        method,
        path,
        attempt,
        message: err?.message,
        cause: err?.cause,
      })

      if (attempt < maxRetries) {
        await sleep(600 * Math.pow(2, attempt - 1))
        continue
      }
      return {
        ok: false,
        status: 503,
        error: {
          code: 'network_error',
          message: err?.message || 'Error de conexión con Hexz',
          message_es: err?.message || 'No se pudo conectar con el servidor proveedor.',
        },
      }
    }
  }

  return {
    ok: false,
    status: 500,
    error: { code: 'unknown', message: 'Reintentos agotados' },
  }
}

export async function hexzHealth() {
  const res = await fetch(`${BASE_URL}/api/v1/health`, { cache: 'no-store' })
  return res.json()
}

export const hexzPing = () => hexzRequest('GET', '/api/v1/ping')
export const hexzBalance = () => hexzRequest('GET', '/api/v1/balance')

export function verifyHexzWebhookSignature(
  secret: string,
  timestamp: string | null,
  rawBody: string,
  signature: string | null
): boolean {
  if (!secret || !timestamp || !signature) return false
  const tsNum = Number(timestamp)
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > 300) {
    return false
  }
  const expected =
    'sha256=' + createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(String(signature))
  return a.length === b.length && timingSafeEqual(a, b)
}
