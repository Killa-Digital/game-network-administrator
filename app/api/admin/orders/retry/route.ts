import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { hexzRequest } from '@/lib/hexz'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SAFE_HEX_ID_REGEX = /^[a-zA-Z0-9_-]{3,80}$/

export async function POST(req: NextRequest) {
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  try {
    // 1. Verificar sesión del usuario
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null

    if (!token) {
      return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 })
    }

    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Sesión inválida' }, { status: 401 })
    }

    // 2. Verificar que sea administrador (ajusta el nombre del campo si usas otro)
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile?.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 })
    }

    // 3. Validar orderId
    const { orderId } = await req.json()
    if (typeof orderId !== 'string' || !UUID_REGEX.test(orderId)) {
      return NextResponse.json({ success: false, error: 'orderId inválido' }, { status: 400 })
    }

    const { data: order, error } = await supabaseAdmin
      .from('orders')
      .select('id, hexz_order_id, reference_code')
      .eq('id', orderId)
      .single()

    if (error || !order) {
      return NextResponse.json({ success: false, error: 'Orden no encontrada' }, { status: 404 })
    }

    const targetId = String(order.reference_code || order.hexz_order_id || '').trim()
    if (!targetId || !SAFE_HEX_ID_REGEX.test(targetId)) {
      return NextResponse.json(
        { success: false, error: 'Esta orden no tiene un ID de Hexz válido asociado' },
        { status: 400 }
      )
    }

    // 4. Llamada segura a Hexz
    const res = await hexzRequest('POST', `/api/v1/orders/${encodeURIComponent(targetId)}/retry`, {
      body: {},
    })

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
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
