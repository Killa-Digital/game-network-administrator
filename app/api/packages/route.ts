import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Decimal from 'decimal.js'
import { buildProductCode, getHexzCatalogItems } from '@/lib/hexz-catalog'

export async function GET(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get('slug')

    if (!slug) {
      return NextResponse.json({ success: false, error: 'Slug requerido' }, { status: 400 })
    }

    const { data: gameConfig, error: gameError } = await supabase
      .from('games_config')
      .select('*')
      .eq('slug', slug)
      .eq('is_active', true)
      .single()

    if (gameError || !gameConfig) {
      return NextResponse.json({ success: false, error: 'Juego no encontrado' })
    }

    const { data: productConfigs } = await supabase
      .from('product_config')
      .select('*')
      .eq('game_slug', slug)
      .eq('is_active', true)

    const configByProductId = new Map<string, any>()
    const configByCode = new Map<string, any>()
    const combos: any[] = []
    const manualItems: any[] = []

    if (productConfigs) {
      productConfigs.forEach((p) => {
        if (p.is_combo) {
          combos.push(p)
        } else if (p.manual_type) {
          manualItems.push(p)
        } else {
          configByCode.set(p.product_code, p)
          if (p.hexz_product_id) configByProductId.set(p.hexz_product_id, p)
        }
      })
    }

    let hexzItems: any[] = []
    let targetSchema = gameConfig.target_schema || []

    if (gameConfig.hexz_family_id) {
      hexzItems = await getHexzCatalogItems({
        family: gameConfig.hexz_family_id,
        region: gameConfig.hexz_region || undefined,
      })
      if ((!targetSchema || targetSchema.length === 0) && hexzItems[0]?.target_schema) {
        targetSchema = hexzItems[0].target_schema
      }
    }

    const formattedPackages = hexzItems
      .map((product) => {
        const productCode = buildProductCode(product)
        const conf = configByProductId.get(product.product_id) || configByCode.get(productCode)
        if (!conf) return null

        // En EVO (Pase Booyah, Cajas/Tokens EVO) Hexz permite pedir aunque in_stock sea false (entra en cola)
        const canQueueOutOfStock = product.section === 'evo'
        if (!product.in_stock && !canQueueOutOfStock) return null

        const finalPrice = new Decimal(conf.price_pen)
        return {
          code: conf.product_code || productCode,
          hexzProductId: product.product_id,
          name: conf.custom_name || product.name,
          section: product.section,
          price: finalPrice.toNumber(),
          originalPrice: finalPrice.mul(1.15).toDecimalPlaces(2).toNumber(),
          isCombo: false,
          inStock: product.in_stock,
          availableStock: product.available_stock,
          stockByRegion: product.stock_by_region,
          confirmations: product.confirmations || null,
          targetSchema: product.target_schema || targetSchema,
        }
      })
      .filter(Boolean)

    const formattedCombos = combos.map((combo) => {
      const priceDec = new Decimal(combo.price_pen)
      return {
        code: combo.product_code,
        name: combo.custom_name,
        section: 'recharge',
        price: priceDec.toNumber(),
        originalPrice: priceDec.mul(1.15).toDecimalPlaces(2).toNumber(),
        isCombo: true,
        inStock: true,
      }
    })

    const formattedManuals = manualItems.map((manual) => {
      const priceDec = new Decimal(manual.price_pen)
      return {
        code: manual.product_code,
        name: manual.manual_name || 'PRODUCTO MANUAL',
        section: 'manual',
        price: priceDec.toNumber(),
        originalPrice: priceDec.mul(1.15).toDecimalPlaces(2).toNumber(),
        isCombo: false,
        inStock: true,
      }
    })

    const finalCatalog = [...formattedPackages, ...formattedCombos, ...formattedManuals]
    finalCatalog.sort((a: any, b: any) => a.price - b.price)

    return NextResponse.json({
      success: true,
      game: {
        slug: gameConfig.slug,
        name: gameConfig.name,
        hexz_family_id: gameConfig.hexz_family_id,
        hexz_region: gameConfig.hexz_region,
        target_schema: targetSchema,
      },
      packages: finalCatalog,
    })
  } catch (error) {
    console.error('Error en api/packages:', error)
    return NextResponse.json({ success: false, error: 'Error interno' }, { status: 500 })
  }
}
