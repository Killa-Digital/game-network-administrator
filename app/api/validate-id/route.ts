import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { hexzRequest } from '@/lib/hexz'
import { getHexzCatalogItems } from '@/lib/hexz-catalog'

const SAFE_KEY_REGEX = /^[a-z0-9_]{2,32}$/i
const SAFE_VALUE_REGEX = /^[a-zA-Z0-9._\-\s]{1,64}$/
const SAFE_SLUG_REGEX = /^[a-z0-9-]{2,80}$/i
const MAX_PAYLOAD_FIELDS = 5

export async function POST(request: Request) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  try {
    const body = await request.json()
    const { slug, playerId, zoneId, targetPayload, productId } = body ?? {}

    // 1. Validar y sanitizar payload antes de reenviarlo a Hexz
    const payload: Record<string, string> = {}
    if (targetPayload && typeof targetPayload === 'object' && !Array.isArray(targetPayload)) {
      const entries = Object.entries(targetPayload)
      if (entries.length > MAX_PAYLOAD_FIELDS) {
        return NextResponse.json(
          { success: false, error: 'Demasiados campos en la solicitud' },
          { status: 400 }
        )
      }

      for (const [k, v] of entries) {
        if (!SAFE_KEY_REGEX.test(k)) {
          return NextResponse.json(
            { success: false, error: 'Campo inválido en la validación' },
            { status: 400 }
          )
        }
        if (v !== undefined && v !== null) {
          const clean = String(v).trim()
          if (clean !== '') {
            if (!SAFE_VALUE_REGEX.test(clean)) {
              return NextResponse.json(
                { success: false, error: 'Formato de datos inválido' },
                { status: 400 }
              )
            }
            payload[k] = clean
          }
        }
      }
    } else if (playerId) {
      const cleanPlayerId = String(playerId).trim()
      if (!SAFE_VALUE_REGEX.test(cleanPlayerId)) {
        return NextResponse.json(
          { success: false, error: 'Formato de ID inválido' },
          { status: 400 }
        )
      }
      payload.player_id = cleanPlayerId

      if (zoneId !== undefined && zoneId !== null && String(zoneId).trim() !== '') {
        const cleanZoneId = String(zoneId).trim()
        if (!SAFE_VALUE_REGEX.test(cleanZoneId)) {
          return NextResponse.json(
            { success: false, error: 'Formato de zona/servidor inválido' },
            { status: 400 }
          )
        }
        payload.zone_id = cleanZoneId
      }
    }

    if (Object.keys(payload).length === 0) {
      return NextResponse.json(
        { success: false, error: 'Ingresa los datos de tu cuenta' },
        { status: 400 }
      )
    }

    // 2. Resolver product_id solo desde productos reales activos en Supabase
    let resolvedProductId: string | null = null

    if (typeof productId === 'string' && productId.trim() !== '') {
      const cleanProductId = productId.trim()
      const { data: verifiedProd } = await supabase
        .from('product_config')
        .select('hexz_product_id')
        .eq('hexz_product_id', cleanProductId)
        .eq('is_active', true)
        .maybeSingle()

      if (!verifiedProd?.hexz_product_id) {
        return NextResponse.json(
          { success: false, error: 'Producto no válido o inactivo' },
          { status: 400 }
        )
      }
      resolvedProductId = verifiedProd.hexz_product_id
    }

    if (!resolvedProductId && typeof slug === 'string' && SAFE_SLUG_REGEX.test(slug.trim())) {
      const cleanSlug = slug.trim()
      const { data: prod } = await supabase
        .from('product_config')
        .select('hexz_product_id, product_code')
        .eq('game_slug', cleanSlug)
        .eq('is_active', true)
        .eq('is_combo', false)
        .is('manual_type', null)
        .not('hexz_product_id', 'is', null)
        .limit(1)
        .maybeSingle()

      if (prod?.hexz_product_id) {
        resolvedProductId = prod.hexz_product_id
      } else if (prod?.product_code?.includes('___')) {
        resolvedProductId = prod.product_code.split('___')[1]
      }

      if (!resolvedProductId) {
        const { data: game } = await supabase
          .from('games_config')
          .select('hexz_family_id, hexz_region')
          .eq('slug', cleanSlug)
          .single()

        if (game?.hexz_family_id) {
          const items = await getHexzCatalogItems({
            family: game.hexz_family_id,
            region: game.hexz_region || undefined,
          })
          resolvedProductId = items[0]?.product_id ?? null
        }
      }
    }

    if (!resolvedProductId) {
      return NextResponse.json(
        { success: false, error: 'Este juego aún no tiene productos vinculados en Hexz' },
        { status: 400 }
      )
    }

    // 3. Llamada segura a Hexz
    const res = await hexzRequest('POST', '/api/v1/player/validate', {
      body: {
        product_id: resolvedProductId,
        target_payload: payload,
      },
    })

    if (!res.ok || !res.data) {
      return NextResponse.json(
        { success: false, error: res.error?.message_es || 'Error al validar la cuenta' },
        { status: res.status || 500 }
      )
    }

    const data = res.data

    if (data.status === 'valid') {
      const displayName =
        data.player?.name || data.player?.username || payload.player_id || 'Jugador Verificado'
      return NextResponse.json({
        success: true,
        status: 'valid',
        nickname: displayName,
        player: data.player || null,
        regionInfo: data.region_product_id
          ? {
              region_product_id: data.region_product_id,
              region_product_region: data.region_product_region,
              region_in_stock: data.region_in_stock,
              region_available_stock: data.region_available_stock,
            }
          : null,
      })
    }

    if (data.status === 'unverified') {
      if (data.reason === 'checking') {
        return NextResponse.json({
          success: false,
          status: 'checking',
          retryAfter: data.retry_after ?? res.retryAfter ?? 3,
          error: 'Verificando cuenta, espera un momento...',
        })
      }

      if (data.reason === 'busy_try_again') {
        return NextResponse.json(
          {
            success: false,
            status: 'busy',
            retryAfter: data.retry_after ?? 5,
            error: 'El servidor de verificación está ocupado. Intenta en unos segundos.',
          },
          { status: 429 }
        )
      }

      return NextResponse.json({
        success: true,
        status: 'unverified',
        nickname: payload.player_id || Object.values(payload)[0],
        player: null,
        warning: 'Cuenta aceptada (este juego no soporta consulta de nombre previa).',
      })
    }

    let errorMsg = 'ID no encontrado o inválido'
    if (data.reason === 'invalid_format') {
      errorMsg = 'El formato del ID o usuario no es válido para este juego.'
    } else if (data.reason === 'player_not_found') {
      errorMsg = 'No se encontró ninguna cuenta con ese ID.'
    } else if (data.reason === 'wrong_region') {
      const expected = Array.isArray(data.expected_regions)
        ? ` Regiones válidas: ${data.expected_regions.join(', ')}.`
        : ''
      errorMsg = `Tu cuenta pertenece a otra región (${data.player?.region || 'desconocida'}).${expected}`
    }

    return NextResponse.json(
      { success: false, status: 'invalid', error: errorMsg },
      { status: 400 }
    )
  } catch (error) {
    console.error('Error validando ID con Hexz:', error)
    return NextResponse.json(
      { success: false, error: 'Error de conexión con el servidor proveedor' },
      { status: 500 }
    )
  }
}
