import { hexzRequest } from './hexz'

export const ALLOWED_SECTIONS = new Set(['recharge', 'pass', 'evo'])

export interface HexzTargetField {
  key: string
  label: string
  type: 'text' | 'select'
  format?: string
  min_length?: number
  max_length?: number
  options?: Array<{ value: string; label: string } | string>
}

export interface HexzConfirmation {
  key: string
  required: boolean
  title: Record<string, string>
  steps: Record<string, string[]>
  label: Record<string, string>
}

export interface HexzCatalogItem {
  product_id: string
  sku: string
  name: string
  family_id: string
  family_name: string
  region: string
  type: string
  section: string
  price: string
  currency: string
  requires_target: boolean
  target_fields: string[]
  target_schema: HexzTargetField[]
  max_quantity: number
  min_quantity: number
  accepts_gift_message: boolean
  in_stock: boolean
  available_stock: number | null
  stock_by_region: Record<
    string,
    { product_id: string; available_stock: number; in_stock: boolean } | null
  > | null
  status: string
  updated_at?: string
  price_updated_at?: string
  logo_url?: string | null
  confirmations?: HexzConfirmation[]
}

export interface GroupedHexzGame {
  key: string // `${family_id}::${region}`
  packageName: string // etiqueta legible para el Admin
  family_id: string
  family_name: string
  region: string
  logo_url: string | null
  target_schema: HexzTargetField[]
  products: HexzCatalogItem[]
}

const CACHE_TTL_MS = 15 * 60 * 1000

const memoryCache = new Map<
  string,
  { items: HexzCatalogItem[]; etag?: string | null; fetchedAt: number }
>()

export async function getHexzCatalogItems(filters?: {
  family?: string
  region?: string
  forceRefresh?: boolean
}): Promise<HexzCatalogItem[]> {
  const cacheKey = `${filters?.family || 'ALL'}::${filters?.region || 'ALL'}`
  const cached = memoryCache.get(cacheKey)

  if (!filters?.forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.items
  }

  const allItems: HexzCatalogItem[] = []
  let cursor: string | null = null
  let firstEtag: string | null | undefined = cached?.etag

  do {
    const params = new URLSearchParams()
    params.set('limit', '1000')
    if (filters?.family) params.set('family', filters.family)
    if (filters?.region) params.set('region', filters.region)
    if (cursor) params.set('cursor', cursor)

    const path = `/api/v1/catalog?${params.toString()}`
    const res: any = await hexzRequest<{
      items: HexzCatalogItem[]
      pagination?: { limit: number; total: number; next_cursor: string | null }
    }>('GET', path, {
      ifNoneMatch: !cursor && !filters?.forceRefresh ? (cached?.etag ?? undefined) : undefined,
    })

    if (res.status === 304 && cached) {
      cached.fetchedAt = Date.now()
      return cached.items
    }

    if (!res.ok || !res.data) {
      if (cached) return cached.items
      throw new Error(
        res.error?.message_es || res.error?.message || 'Error al obtener catálogo de Hexz'
      )
    }

    if (!cursor) firstEtag = res.etag
    const filtered = (res.data.items || []).filter((item: any) =>
      ALLOWED_SECTIONS.has(item.section)
    )
    allItems.push(...filtered)
    cursor = res.data.pagination?.next_cursor ?? null
  } while (cursor)

  memoryCache.set(cacheKey, {
    items: allItems,
    etag: firstEtag,
    fetchedAt: Date.now(),
  })

  return allItems
}

export function groupCatalogByGameRegion(items: HexzCatalogItem[]): GroupedHexzGame[] {
  const map = new Map<string, GroupedHexzGame>()

  for (const item of items) {
    const key = `${item.family_id}::${item.region}`
    if (!map.has(key)) {
      map.set(key, {
        key,
        packageName: `${item.family_name} (${item.region})`,
        family_id: item.family_id,
        family_name: item.family_name,
        region: item.region,
        logo_url: item.logo_url ?? null,
        target_schema: item.target_schema || [],
        products: [],
      })
    }
    const group = map.get(key)!
    group.products.push(item)
    if (group.target_schema.length === 0 && item.target_schema?.length) {
      group.target_schema = item.target_schema
    }
  }

  return Array.from(map.values())
}

export function getCodeTypeFromHexz(item: { name: string; section?: string }) {
  const n = item.name.toLowerCase()
  if (n.includes('semanal') || n.includes('weekly')) return 'weekly'
  if (n.includes('mensual') || n.includes('monthly')) return 'monthly'
  if (n.includes('booyah') || n.includes('pase') || n.includes('level') || item.section === 'pass')
    return 'pass'
  if (n.includes('fragment') || n.includes('fragmento')) return 'fragment'
  if (n.includes('caja') || n.includes('token') || item.section === 'evo') return 'box'
  return 'diamonds'
}

export function buildProductCode(item: {
  product_id: string
  sku: string
  name: string
  section?: string
}) {
  return `${getCodeTypeFromHexz(item)}___${item.product_id}___${item.sku}`
}
