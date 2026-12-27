import { NextResponse } from 'next/server'
import { hexzBalance } from '@/lib/hexz'

export const dynamic = 'force-dynamic'

export async function GET() {
  const res = await hexzBalance()
  if (!res.ok) {
    return NextResponse.json(
      { success: false, error: res.error?.message_es || 'Error consultando saldo' },
      { status: res.status }
    )
  }
  return NextResponse.json({ success: true, balance: res.data })
}
