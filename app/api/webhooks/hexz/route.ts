import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Decimal from 'decimal.js'
import { Resend } from 'resend'
import { verifyHexzWebhookSignature } from '@/lib/hexz'

export const dynamic = 'force-dynamic'

async function refundUserOnce(
  supabaseAdmin: any,
  orderId: string,
  userId: string,
  amountPen: number
) {
  // Lock optimista: solo reembolsa si user_refunded estaba en false
  const { data: locked } = await supabaseAdmin
    .from('orders')
    .update({ user_refunded: true })
    .eq('id', orderId)
    .eq('user_refunded', false)
    .select('id')

  if (!locked || locked.length === 0) return false

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('balance')
    .eq('id', userId)
    .single()

  if (!profile) return false

  const nextBalance = new Decimal(profile.balance || 0)
    .plus(new Decimal(amountPen || 0))
    .toDecimalPlaces(2)
    .toNumber()

  await supabaseAdmin.from('profiles').update({ balance: nextBalance }).eq('id', userId)
  return true
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text()
  const signature = req.headers.get('x-hexz-signature')
  const prevSignature = req.headers.get('x-hexz-signature-previous')
  const timestamp = req.headers.get('x-hexz-timestamp')
  const eventId = req.headers.get('x-hexz-event-id')
  const eventType = req.headers.get('x-hexz-event')

  const secret = process.env.HEXZ_WEBHOOK_SECRET || ''
  const isValid =
    verifyHexzWebhookSignature(secret, timestamp, rawBody, signature) ||
    (prevSignature ? verifyHexzWebhookSignature(secret, timestamp, rawBody, prevSignature) : false)

  if (!isValid) {
    return NextResponse.json({ error: 'Firma inválida' }, { status: 401 })
  }

  let payload: any
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 })
  }

  const resolvedEventId = eventId || payload.event_id
  const resolvedEventType = eventType || payload.event

  if (resolvedEventType === 'webhook.test') {
    return NextResponse.json({ ok: true, received: 'webhook.test' })
  }

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const resend = new Resend(process.env.RESEND_API_KEY!)

  // 1. Deduplicar por X-Hexz-Event-Id
  if (resolvedEventId) {
    const { error: dedupError } = await supabaseAdmin.from('hexz_webhook_events').insert({
      event_id: resolvedEventId,
      event_type: resolvedEventType || 'unknown',
    })
    if (dedupError?.code === '23505') {
      return NextResponse.json({ ok: true, duplicate: true })
    }
  }

  // 2. Eventos de catálogo (stock y cambios de precio)
  if (resolvedEventType === 'catalog.stock_out' || resolvedEventType === 'catalog.stock_back') {
    const prod = payload.product
    if (prod?.product_id) {
      await supabaseAdmin
        .from('product_config')
        .update({
          in_stock: Boolean(prod.in_stock),
          available_stock: prod.available_stock ?? null,
          stock_by_region: prod.stock_by_region ?? null,
        })
        .eq('hexz_product_id', prod.product_id)
    }
    return NextResponse.json({ ok: true })
  }

  if (resolvedEventType === 'catalog.price_changed' && Array.isArray(payload.changes)) {
    for (const change of payload.changes) {
      if (!change.product_id) continue
      await supabaseAdmin
        .from('product_config')
        .update({
          cost_usd: new Decimal(change.new_price).toNumber(),
          in_stock: change.in_stock ?? true,
          price_updated_at: new Date().toISOString(),
        })
        .eq('hexz_product_id', change.product_id)
    }
    return NextResponse.json({ ok: true })
  }

  // 3. Eventos de pedidos
  const hexzOrder = payload.order
  if (!hexzOrder) {
    return NextResponse.json({ ok: true })
  }

  let { data: localOrder } = await supabaseAdmin
    .from('orders')
    .select('*')
    .or(
      [
        hexzOrder.id ? `hexz_order_id.eq.${hexzOrder.id}` : null,
        hexzOrder.idempotency_key ? `idempotency_key.eq.${hexzOrder.idempotency_key}` : null,
        hexzOrder.reference_code ? `reference_code.eq.${hexzOrder.reference_code}` : null,
      ]
        .filter(Boolean)
        .join(',')
    )
    .maybeSingle()

  if (!localOrder) {
    return NextResponse.json({ ok: true, ignored: 'order_not_found' })
  }

  // Respetar orden por sequence
  const incomingSeq = Number(payload.sequence || 0)
  if (incomingSeq > 0 && incomingSeq <= (localOrder.webhook_sequence || 0)) {
    return NextResponse.json({ ok: true, ignored: 'stale_sequence' })
  }

  const lines = Array.isArray(hexzOrder.lines) ? hexzOrder.lines : []
  const deliveredQty = lines.reduce((acc: number, l: any) => acc + (l.delivered_quantity || 0), 0)
  const remainingQty = lines.reduce((acc: number, l: any) => acc + (l.remaining_quantity || 0), 0)

  const updateFields: Record<string, any> = {
    hexz_order_id: hexzOrder.id || localOrder.hexz_order_id,
    reference_code: hexzOrder.reference_code || localOrder.reference_code,
    webhook_sequence: Math.max(incomingSeq, localOrder.webhook_sequence || 0),
  }

  if (lines.length > 0) {
    updateFields.delivered_quantity = deliveredQty
    updateFields.remaining_quantity = remainingQty
  }

  switch (resolvedEventType) {
    case 'order.completed':
      updateFields.status = 'completed'
      updateFields.waiting_for_stock = false
      updateFields.is_delayed = false
      updateFields.action_required = null
      updateFields.status_reason = null
      updateFields.provider_status = `Hexz OK (${hexzOrder.reference_code})`
      break

    case 'order.partially_completed':
      updateFields.status = 'partially_completed'
      updateFields.waiting_for_stock = false
      updateFields.provider_status = `Hexz Parcial (${deliveredQty} entregados / ${remainingQty} faltantes)`
      break

    case 'order.failed':
    case 'order.cancelled': {
      const newStatus = resolvedEventType === 'order.cancelled' ? 'cancelled' : 'failed'
      const failure = lines.find((l: any) => l.failure)?.failure
      const reasonText = failure?.message_es || failure?.code || newStatus
      updateFields.status = newStatus
      updateFields.waiting_for_stock = false
      updateFields.action_required = null
      updateFields.status_reason = failure || { code: newStatus, message_es: reasonText }
      updateFields.provider_status = `Reembolsado (${reasonText})`

      if (localOrder.user_id) {
        await refundUserOnce(supabaseAdmin, localOrder.id, localOrder.user_id, localOrder.price)
      }
      break
    }

    case 'order.waiting_for_stock':
      updateFields.status = 'processing'
      updateFields.waiting_for_stock = true
      updateFields.status_reason = {
        code: 'waiting_for_stock',
        message_es: payload.line?.message_es || 'En cola esperando stock de la región',
      }
      updateFields.provider_status = `Esperando stock (${payload.line?.delivered_quantity || 0}/${payload.line?.requested_quantity || 1})`
      break

    case 'order.action_required':
      updateFields.status = 'processing'
      updateFields.waiting_for_stock = false
      updateFields.action_required = payload.action || null
      updateFields.status_reason = {
        code: 'action_required',
        message_es: payload.action?.message_es || 'El jugador tiene el buzón lleno.',
      }
      updateFields.provider_status = `Acción requerida: ${payload.action?.reason || 'mailbox_full'}`
      break

    case 'order.delayed':
      updateFields.is_delayed = true
      updateFields.delayed_since = hexzOrder.delayed_since || new Date().toISOString()
      updateFields.provider_status = `Demora en proveedor (${hexzOrder.reference_code})`
      break
  }

  await supabaseAdmin.from('orders').update(updateFields).eq('id', localOrder.id)

  // 4. Notificaciones por Resend (sin bloquear más de 10s)
  try {
    if (
      resolvedEventType === 'order.action_required' &&
      payload.action?.reason === 'mailbox_full'
    ) {
      const recipients = ['mckenzey17@gmail.com']
      if (localOrder.user_email) recipients.push(localOrder.user_email)

      await resend.emails.send({
        from: 'ordenes@mail.imshop.games',
        to: recipients,
        subject: `IMSHOP | ⚠️ Vacía tu buzón de Free Fire - Pedido ${hexzOrder.reference_code}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 40px 20px; background-color: #070609; color: #ffffff; max-width: 600px; margin: 0 auto; border: 1px solid #1f1a29;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 900; letter-spacing: 2px;">IM<span style="color: #ff2a1f;">SHOP</span></h1>
            </div>
            <h2 style="color: #ffb703; font-weight: 900; text-transform: uppercase; font-size: 20px;">Buzón del juego lleno</h2>
            <p style="color: #a1a1aa; font-size: 14px; line-height: 1.6;">
              Tu entrega para la cuenta <strong style="color:#fff;">${localOrder.nickname} (${localOrder.player_id})</strong> está pausada porque tu buzón de Free Fire está lleno.
              No has perdido nada: entra al juego, reclama tus regalos, borra correos y tu pedido se reintentará automáticamente.
            </p>
            <div style="background-color: #110f16; padding: 20px; border-left: 4px solid #ffb703; margin: 20px 0;">
              <p style="margin: 0 0 8px 0; color: #a1a1aa; font-size: 11px; text-transform: uppercase;">Referencia</p>
              <p style="margin: 0 0 12px 0; font-family: monospace; font-weight: bold;">${hexzOrder.reference_code}</p>
              <p style="margin: 0 0 8px 0; color: #a1a1aa; font-size: 11px; text-transform: uppercase;">Progreso</p>
              <p style="margin: 0; font-family: monospace; color: #00e5ff; font-weight: bold;">${payload.action.delivered_quantity ?? 0} de ${payload.action.requested_quantity ?? 1} entregados</p>
            </div>
          </div>
        `,
      })
    } else if (
      resolvedEventType === 'order.partially_completed' ||
      resolvedEventType === 'order.failed'
    ) {
      const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL

      if (adminEmail) {
        await resend.emails.send({
          from: 'ordenes@mail.imshop.games',
          to: adminEmail,
          subject: `IMSHOP | Alerta Pedido ${resolvedEventType === 'order.failed' ? 'Fallido (Reembolsado)' : 'Parcial'} - ${hexzOrder.reference_code}`,
          html: `
          <div style="font-family: Arial, sans-serif; padding: 40px 20px; background-color: #070609; color: #ffffff; max-width: 600px; margin: 0 auto; border: 1px solid #1f1a29;">
            <h1 style="color: #ffffff; margin: 0 0 20px 0; font-size: 24px; font-weight: 900;">IM<span style="color: #ff2a1f;">SHOP</span></h1>
            <p style="color: #ffb703; font-weight: bold;">Evento: ${resolvedEventType}</p>
            <p style="color: #a1a1aa; font-size: 13px;">Orden: ${localOrder.id} | Hexz: ${hexzOrder.reference_code}</p>
            <p style="color: #a1a1aa; font-size: 13px;">Jugador: ${localOrder.nickname} (${localOrder.player_id}) | Cliente: ${localOrder.user_email}</p>
            <p style="color: #00e5ff; font-size: 13px;">Detalle: ${updateFields.provider_status}</p>
          </div>
        `,
        })
      }
    }
  } catch (mailErr) {
    console.error('[WEBHOOK] Error enviando correo Resend:', mailErr)
  }

  return NextResponse.json({ ok: true })
}
