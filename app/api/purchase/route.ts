import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'
import Decimal from 'decimal.js'
import { Resend } from 'resend'
import { hexzRequest } from '@/lib/hexz'

export async function POST(req: NextRequest) {
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const resend = new Resend(process.env.RESEND_API_KEY!)

  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              )
            } catch {}
          },
        },
      }
    )

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'No autorizado. Inicia sesión.' }, { status: 401 })
    }

    const body = await req.json()
    const { playerId, zoneId, targetPayload, nickname, productCode, twoStepConfirmed } = body

    if ((!playerId && !targetPayload) || !productCode) {
      return NextResponse.json({ error: 'Faltan datos de la orden' }, { status: 400 })
    }

    // Construir target_payload limpio sin campos vacíos
    const cleanTargetPayload: Record<string, string> = {}
    if (targetPayload && typeof targetPayload === 'object') {
      for (const [k, v] of Object.entries(targetPayload)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          cleanTargetPayload[k] = String(v).trim()
        }
      }
    } else {
      cleanTargetPayload.player_id = String(playerId).trim()
      if (zoneId && String(zoneId).trim() !== '') {
        cleanTargetPayload.zone_id = String(zoneId).trim()
      }
    }

    const primaryPlayerId =
      cleanTargetPayload.player_id || String(playerId || Object.values(cleanTargetPayload)[0] || '')

    // Leer configuración oficial del producto desde Supabase (fuente de verdad del precio)
    const { data: config, error: configError } = await supabaseAdmin
      .from('product_config')
      .select('*')
      .eq('product_code', productCode)
      .eq('is_active', true)
      .single()

    if (configError || !config) {
      return NextResponse.json({ error: 'Producto no disponible o inactivo' }, { status: 400 })
    }

    const priceDec = new Decimal(config.price_pen)
    const numPrice = priceDec.toNumber()

    // Verificar saldo del usuario
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('balance, status')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Error leyendo billetera' }, { status: 500 })
    }

    if (profile.status === 'suspended') {
      return NextResponse.json({ error: 'Tu cuenta se encuentra suspendida.' }, { status: 403 })
    }

    const balanceDec = new Decimal(profile.balance || 0)
    if (balanceDec.lt(priceDec)) {
      return NextResponse.json(
        { error: 'INSUFFICIENT_FUNDS', message: 'Saldo insuficiente' },
        { status: 402 }
      )
    }

    // Descontar saldo
    const newBalance = balanceDec.minus(priceDec).toDecimalPlaces(2).toNumber()
    const { error: balanceUpdateError } = await supabaseAdmin
      .from('profiles')
      .update({ balance: newBalance })
      .eq('id', user.id)

    if (balanceUpdateError) throw balanceUpdateError

    const isManual = productCode.startsWith('MANUAL_') || Boolean(config.manual_type)

    // Crear orden en Supabase (su UUID será la Idempotency-Key en Hexz)
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .insert([
        {
          player_id: primaryPlayerId,
          nickname: nickname || primaryPlayerId,
          product_code: productCode,
          price: numPrice,
          status: isManual ? 'pending_manual' : 'processing',
          user_id: user.id,
          user_email: user.email,
          target_payload: cleanTargetPayload,
        },
      ])
      .select()
      .single()

    if (orderError || !order) {
      // Revertir saldo si falló crear la orden
      await supabaseAdmin
        .from('profiles')
        .update({ balance: balanceDec.toDecimalPlaces(2).toNumber() })
        .eq('id', user.id)
      throw orderError
    }

    // Asignar idempotency_key = order.id
    await supabaseAdmin.from('orders').update({ idempotency_key: order.id }).eq('id', order.id)

    // --- FLUJO MANUAL ---
    if (isManual) {
      let tipoManual = 'Producto Manual'
      if (productCode.includes('FRAGMENT')) tipoManual = 'Fragmentos'
      else if (productCode.includes('BOX')) tipoManual = 'Cajas Tokens'
      else if (productCode.includes('PASSE')) tipoManual = 'Pase Booyah'

      try {
        const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || 'mckenzey17@gmail.com'

        await resend.emails.send({
          from: 'ordenes@mail.imshop.games',
          to: adminEmail,
          subject: `IMSHOP | Nueva Orden Manual - ${tipoManual}`,
          html: `
            <div style="font-family: Arial, sans-serif; padding: 40px 20px; background-color: #070609; color: #ffffff; max-width: 600px; margin: 0 auto; border: 1px solid #1f1a29;">
              <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 900; letter-spacing: 2px;">IM<span style="color: #ff2a1f;">SHOP</span></h1>
              </div>
              <h2 style="color: #ffb703; font-weight: 900; text-transform: uppercase; margin-bottom: 10px; font-size: 20px;">Orden de Entrega: ${tipoManual}</h2>
              <p style="color: #a1a1aa; font-size: 14px; line-height: 1.5;">El usuario ha pagado con su saldo virtual. Ingresa a Free Fire y envía este regalo al jugador:</p>
              <div style="background-color: #110f16; padding: 20px; border-left: 4px solid #ffb703; margin: 25px 0;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr><td style="padding-bottom: 15px; color: #a1a1aa; font-size: 11px; text-transform: uppercase; font-weight: bold; width: 40%;">ID Orden</td><td style="padding-bottom: 15px; font-weight: bold; font-family: monospace; font-size: 14px;">${order.id}</td></tr>
                  <tr><td style="padding-bottom: 15px; color: #a1a1aa; font-size: 11px; text-transform: uppercase; font-weight: bold;">Cliente</td><td style="padding-bottom: 15px; font-weight: bold; font-size: 14px;">${user.email}</td></tr>
                  <tr><td style="padding-bottom: 15px; color: #a1a1aa; font-size: 11px; text-transform: uppercase; font-weight: bold;">ID Destino</td><td style="padding-bottom: 15px; font-weight: 900; font-size: 20px; color: #ffb703; font-family: monospace;">${primaryPlayerId}</td></tr>
                  <tr><td style="padding-bottom: 15px; color: #a1a1aa; font-size: 11px; text-transform: uppercase; font-weight: bold;">Nickname</td><td style="padding-bottom: 15px; font-weight: bold; font-size: 14px;">${nickname}</td></tr>
                  <tr><td style="padding-bottom: 15px; color: #a1a1aa; font-size: 11px; text-transform: uppercase; font-weight: bold;">Cód. Producto</td><td style="padding-bottom: 15px; font-weight: bold; font-size: 11px; color: #a1a1aa;">${productCode}</td></tr>
                  <tr><td style="color: #a1a1aa; font-size: 11px; text-transform: uppercase; font-weight: bold;">Ganancia</td><td style="font-weight: 900; font-size: 18px; color: #00e5ff; font-family: monospace;">S/ ${numPrice.toFixed(2)}</td></tr>
                </table>
              </div>
              <a href="https://www.imshop.games/admin" style="display: inline-block; padding: 14px 28px; background-color: #ffb703; color: #000000; text-decoration: none; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; font-size: 12px;">Ir al Panel Admin</a>
            </div>
          `,
        })
      } catch (emailError) {
        console.error('[MANUAL] Error enviando correo vía Resend:', emailError)
      }

      return NextResponse.json({
        success: true,
        message: '¡Compra exitosa! La entrega está en proceso.',
      })
    }

    // --- FLUJO AUTOMÁTICO HEXZ DISTRIBUTION (1 sola transacción incluso para combos) ---
    const isCombo = Boolean(config.is_combo)
    const rawItems: string[] = isCombo ? config.combo_items || [] : [productCode]

    if (rawItems.length === 0 || rawItems.length > 20) {
      await supabaseAdmin
        .from('profiles')
        .update({ balance: balanceDec.toDecimalPlaces(2).toNumber() })
        .eq('id', user.id)
      await supabaseAdmin
        .from('orders')
        .update({
          status: 'failed',
          provider_status: 'Combo sin ítems válidos',
          user_refunded: true,
        })
        .eq('id', order.id)
      return NextResponse.json({ error: 'Configuración de paquete inválida' }, { status: 400 })
    }

    // Cargar costos cacheados para protección max_unit_price
    const { data: itemConfigs } = await supabaseAdmin
      .from('product_config')
      .select('product_code, hexz_product_id, cost_usd, confirmations')
      .in('product_code', rawItems)

    const itemConfigMap = new Map((itemConfigs || []).map((c) => [c.product_code, c]))

    const hexzItems = rawItems.map((code) => {
      const c = itemConfigMap.get(code)
      const catalogItemId = c?.hexz_product_id || code.split('___')[1]
      const line: Record<string, any> = {
        catalog_item_id: catalogItemId,
        quantity: 1,
        target_payload: cleanTargetPayload,
      }

      // Protección contra subidas de precio de Hexz (409 price_changed)
      if (c?.cost_usd !== null && c?.cost_usd !== undefined) {
        line.max_unit_price = new Decimal(c.cost_usd).toFixed(4)
      }

      // Casilla opcional de 2FA para Robux por usuario
      if (c?.confirmations && typeof twoStepConfirmed === 'boolean') {
        line.two_step_confirmed = twoStepConfirmed
      }

      return line
    })

    // Validar que ningún ítem tenga catalog_item_id vacío o literal "undefined"
    const hasInvalidItem = hexzItems.some(
      (item) => !item.catalog_item_id || String(item.catalog_item_id).trim() === 'undefined'
    )

    if (hasInvalidItem) {
      console.error('[HEXZ ORDER INVALID ITEM]', JSON.stringify(hexzItems, null, 2))

      await supabaseAdmin
        .from('profiles')
        .update({ balance: balanceDec.toDecimalPlaces(2).toNumber() })
        .eq('id', user.id)

      await supabaseAdmin
        .from('orders')
        .update({
          status: 'failed',
          provider_status: 'Combo con product_id inválido',
          user_refunded: true,
        })
        .eq('id', order.id)

      return NextResponse.json(
        { error: 'Este combo tiene un paquete desactualizado. Vuelve a guardarlo en Admin.' },
        { status: 400 }
      )
    }

    const hexzRes = await hexzRequest('POST', '/api/v1/orders', {
      idempotencyKey: order.id,
      body: {
        items: hexzItems,
        note: `imshop:${order.id}`,
      },
    })

    if (!hexzRes.ok || !hexzRes.data?.order) {
      console.log('[HEXZ ORDER PAYLOAD]', JSON.stringify(hexzItems, null, 2))
      console.log('[HEXZ ORDER ERROR]', JSON.stringify(hexzRes.error, null, 2))

      // No se creó el pedido en Hexz -> reembolsar saldo inmediatamente
      await supabaseAdmin
        .from('profiles')
        .update({ balance: balanceDec.toDecimalPlaces(2).toNumber() })
        .eq('id', user.id)

      const errCode = hexzRes.error?.code || 'provider_error'
      const errMsg = hexzRes.error?.message_es || hexzRes.error?.message || 'Error del proveedor'

      await supabaseAdmin
        .from('orders')
        .update({
          status: 'failed',
          provider_status: `Reembolsado (${errCode}): ${errMsg} [req:${hexzRes.requestId || 'n/a'}]`,
          status_reason: { code: errCode, message_es: errMsg },
          user_refunded: true,
        })
        .eq('id', order.id)

      let userFriendlyError = `No se pudo procesar la recarga: ${errMsg}`
      if (errCode === 'price_changed') {
        userFriendlyError =
          'El precio del paquete acaba de actualizarse. Recarga la página e intenta nuevamente.'
      } else if (errCode === 'out_of_stock' || errCode === 'insufficient_stock') {
        userFriendlyError = 'Este paquete se agotó momentáneamente. Tu saldo fue devuelto.'
      } else if (errCode === 'insufficient_balance') {
        userFriendlyError = 'Servicio temporalmente en mantenimiento. Tu saldo fue devuelto.'
      }

      return NextResponse.json({ error: userFriendlyError, code: errCode }, { status: 400 })
    }

    const hexzOrder = hexzRes.data.order
    const initialStatus = hexzOrder.status || 'confirmed'
    const firstLine = Array.isArray(hexzOrder.items) ? hexzOrder.items[0] : null

    await supabaseAdmin
      .from('orders')
      .update({
        hexz_order_id: hexzOrder.id,
        reference_code: hexzOrder.reference_code,
        status: initialStatus,
        waiting_for_stock: Boolean(hexzOrder.waiting_for_stock),
        stock_region: firstLine?.stock_region || null,
        delivered_quantity: firstLine?.delivered_quantity ?? 0,
        remaining_quantity: firstLine?.remaining_quantity ?? rawItems.length,
        status_reason: hexzOrder.status_reason || null,
        provider_status: `Hexz ${hexzOrder.reference_code} (${initialStatus})`,
      })
      .eq('id', order.id)

    const responseMessage =
      initialStatus === 'completed'
        ? '¡Recarga exitosa! Entregada a tu cuenta.'
        : hexzOrder.waiting_for_stock
          ? '¡Pedido confirmado! Está en cola esperando stock de tu región y llegará automáticamente.'
          : '¡Pedido confirmado! Tu recarga está en proceso y llegará en unos instantes.'

    return NextResponse.json({
      success: true,
      orderId: order.id,
      referenceCode: hexzOrder.reference_code,
      status: initialStatus,
      message: responseMessage,
    })
  } catch (error) {
    console.error('Error procesando compra:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
