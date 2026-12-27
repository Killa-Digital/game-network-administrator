import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { hexzRequest } from '@/lib/hexz'

export async function POST(req: NextRequest) {
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  try {
    const { orderId } = await req.json()
    if (!orderId) {
      return NextResponse.json({ success: false, error: 'orderId requerido' }, { status: 400 })
    }

    const { data: order, error } = await supabaseAdmin
      .from('orders')
      .select('id, hexz_order_id, reference_code')
      .eq('id', orderId)
      .single()

    if (error || !order) {
      return NextResponse.json({ success: false, error: 'Orden no encontrada' }, { status: 404 })
    }

    const targetId = order.reference_code || order.hexz_order_id
    if (!targetId) {
      return NextResponse.json(
        { success: false, error: 'Esta orden no tiene ID de Hexz asociado' },
        { status: 400 }
      )
    }

    const res = await hexzRequest('POST', `/api/v1/orders/${targetId}/retry`, { body: {} })

    if (!res.ok) {
      return NextResponse.json(
        {
          success: false,
          code: res.error?.code,
          error: res.error?.message_es || res.error?.message || 'No se pudo reintentar',
          retryAfter: res.retryAfter,
        },
        { status: res.status }
      )
    }

    await supabaseAdmin
      .from('orders')
      .update({
        status: 'processing',
        waiting_for_stock: Boolean(res.data?.waiting_for_stock),
        action_required: res.data?.order?.action_required ?? null,
        provider_status: 'Reintento enviado a Hexz',
      })
      .eq('id', orderId)

    return NextResponse.json({ success: true, data: res.data })
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Error interno' },
      { status: 500 }
    )
  }
}
