import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'

export async function POST(req: NextRequest) {
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  try {
    const body = await req.json()
    const { requestId, userId, amount, action } = body
    const numericAmount = Number(amount)

    if (!requestId || !userId || Number.isNaN(numericAmount) || numericAmount <= 0) {
      return NextResponse.json({ error: 'Faltan datos' }, { status: 400 })
    }

    if (action === 'reject') {
      await supabaseAdmin.from('wallet_requests').update({ status: 'rejected' }).eq('id', requestId)
      return NextResponse.json({ success: true, message: 'Rechazado' })
    }

    const { data: request, error: reqError } = await supabaseAdmin
      .from('wallet_requests')
      .select('status')
      .eq('id', requestId)
      .single()

    if (reqError || !request || request.status !== 'pending') {
      return NextResponse.json({ error: 'La solicitud ya fue procesada' }, { status: 400 })
    }

    await supabaseAdmin.from('wallet_requests').update({ status: 'approved' }).eq('id', requestId)

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('balance, email, full_name')
      .eq('id', userId)
      .single()

    const currentBalance = Number(profile?.balance || 0)
    const newBalance = Number((currentBalance + numericAmount).toFixed(2))

    const { error: updateError } = await supabaseAdmin
      .from('profiles')
      .update({ balance: newBalance })
      .eq('id', userId)

    if (updateError) throw updateError

    // Notificación por correo al cliente (no bloquea ni revierte si falla)
    try {
      const resendApiKey = process.env.RESEND_API_KEY
      let customerEmail = profile?.email

      if (!customerEmail) {
        const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(userId)
        customerEmail = authUser?.user?.email
      }

      if (resendApiKey && customerEmail) {
        const resend = new Resend(resendApiKey)
        const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://imshop.games').replace(
          /\/$/,
          ''
        )
        const logoUrl = `${siteUrl}/logo.png`
        const customerName = profile?.full_name || 'Gamer'

        await resend.emails.send({
          from: 'IM Shop <ordenes@mail.imshop.games>',
          to: customerEmail,
          subject: `¡Recarga aprobada! +S/ ${numericAmount.toFixed(2)} en tu billetera`,
          html: `
            <!DOCTYPE html>
            <html lang="es">
              <head>
                <meta charset="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              </head>
              <body style="margin:0;padding:0;background-color:#070609;font-family:Arial,Helvetica,sans-serif;color:#ffffff;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#070609;padding:32px 16px;">
                  <tr>
                    <td align="center">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#110f16;border:2px solid #2a2438;">
                        <tr>
                          <td style="padding:28px 28px 16px;text-align:center;border-bottom:2px solid #ff2a1f;">
                            <img src="${logoUrl}" alt="IM Shop" width="130" style="display:inline-block;max-width:130px;height:auto;border:0;" />
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:28px;">
                            <p style="margin:0 0 8px;font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#00e5ff;">
                              Recarga confirmada
                            </p>
                            <h1 style="margin:0 0 14px;font-size:24px;line-height:1.2;color:#ffffff;text-transform:uppercase;">
                              ¡Tu saldo ya está listo, ${customerName}!
                            </h1>
                            <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#d4d4d8;">
                              Aprobamos tu comprobante de pago y el monto ya fue acreditado en tu billetera virtual de IM Shop.
                            </p>

                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#070609;border:1px solid #2a2438;margin-bottom:24px;">
                              <tr>
                                <td style="padding:14px 16px;border-bottom:1px solid #1f1a29;font-size:13px;color:#a1a1aa;">
                                  Monto acreditado
                                </td>
                                <td style="padding:14px 16px;border-bottom:1px solid #1f1a29;text-align:right;font-size:16px;font-weight:bold;color:#16c75a;font-family:monospace;">
                                  +S/ ${numericAmount.toFixed(2)}
                                </td>
                              </tr>
                              <tr>
                                <td style="padding:14px 16px;font-size:13px;color:#a1a1aa;">
                                  Nuevo saldo disponible
                                </td>
                                <td style="padding:14px 16px;text-align:right;font-size:18px;font-weight:bold;color:#ffb703;font-family:monospace;">
                                  S/ ${newBalance.toFixed(2)}
                                </td>
                              </tr>
                            </table>

                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                              <tr>
                                <td align="center">
                                  <a href="${siteUrl}/#catalogo" style="display:inline-block;background-color:#ffb703;color:#000000;text-decoration:none;font-size:13px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;padding:14px 28px;border:2px solid #000000;">
                                    Ir a recargar ahora
                                  </a>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:18px 28px;background-color:#0c0a10;border-top:1px solid #1f1a29;text-align:center;font-size:11px;color:#71717a;">
                            Este es un mensaje automático de IM Shop. Si no reconoces esta operación, contáctanos por soporte.
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </body>
            </html>
          `,
        })
      }
    } catch (emailError) {
      console.error('Error enviando correo de aprobación de saldo:', emailError)
    }

    return NextResponse.json({ success: true, newBalance })
  } catch (error) {
    console.error('Error procesando recarga:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
