import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { hexzRequest } from '@/lib/hexz'
import { getHexzCatalogItems } from '@/lib/hexz-catalog'

export async function POST(request: Request) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  try {
    const { slug, playerId, zoneId, targetPayload, productId } = await request.json()

    const payload: Record<string, string> = {}
    if (targetPayload && typeof targetPayload === 'object') {
      for (const [k, v] of Object.entries(targetPayload)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          payload[k] = String(v).trim()
        }
      }
    } else if (playerId) {
      payload.player_id = String(playerId).trim()
      if (zoneId && String(zoneId).trim() !== '') {
        payload.zone_id = String(zoneId).trim()
      }
    }

    if (Object.keys(payload).length === 0) {
      return NextResponse.json(
        { success: false, error: 'Ingresa los datos de tu cuenta' },
        { status: 400 }
      )
    }

    // Buscar un product_id de Hexz del juego para validar contra la región correcta
    let resolvedProductId: string | null = productId || null

    if (!resolvedProductId && slug) {
      const { data: prod } = await supabase
        .from('product_config')
        .select('hexz_product_id, product_code')
        .eq('game_slug', slug)
        .eq('is_active', true)
        .eq('is_combo', false)
        .is('manual_type', null)
        .not('hexz_product_id', 'is', null)
        .limit(1)
        .maybeSingle()

      resolvedProductId = prod?.hexz_product_id ?? null

      if (prod?.hexz_product_id) {
        resolvedProductId = prod.hexz_product_id
      } else if (prod?.product_code?.includes('___')) {
        resolvedProductId = prod.product_code.split('___')[1]
      }

      if (!resolvedProductId) {
        const { data: game } = await supabase
          .from('games_config')
          .select('hexz_family_id, hexz_region')
          .eq('slug', slug)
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

      // not_supported o could_not_check: según Hexz NO significa que no exista -> permitir continuar
      return NextResponse.json({
        success: true,
        status: 'unverified',
        nickname: payload.player_id || Object.values(payload)[0],
        player: null,
        warning: 'Cuenta aceptada (este juego no soporta consulta de nombre previa).',
      })
    }

    // status === 'invalid'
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
