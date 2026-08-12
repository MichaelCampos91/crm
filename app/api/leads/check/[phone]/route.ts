import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/database'
import { saveLog } from '@/lib/logger'


export const dynamic = 'force-dynamic'
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ phone: string }> }
) {
  try {
    const { phone: phoneParam } = await params
    const phone = phoneParam.replace(/\D/g, '')

    const result = await query(
      `SELECT id, name, phone, client_type, instagram, cep, city, state
       FROM leads WHERE phone = $1`,
      [phone]
    )

    if (result.rows.length > 0) {
      return NextResponse.json({ exists: true, lead: result.rows[0] })
    } else {
      return NextResponse.json({ exists: false })
    }
  } catch (error: any) {
    await saveLog('error', 'Erro ao verificar lead', { error: error.message })
    return NextResponse.json(
      { error: 'Erro ao verificar lead' },
      { status: 500 }
    )
  }
}
