import { NextRequest, NextResponse } from 'next/server'
import { getHexzCatalogItems, groupCatalogByGameRegion } from '@/lib/hexz-catalog'

export async function GET(req: NextRequest) {
  try {
    const forceRefresh = req.nextUrl.searchParams.get('refresh') === '1'
    const items = await getHexzCatalogItems({ forceRefresh })
    const catalog = groupCatalogByGameRegion(items)

    return NextResponse.json({
      success: true,
      data: { catalog },
    })
  } catch (error: any) {
    console.error('Error en /api/admin/catalog:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Error interno al consultar Hexz' },
      { status: 500 }
    )
  }
}
