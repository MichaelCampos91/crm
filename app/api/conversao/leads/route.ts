import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { saveLog } from '@/lib/logger'
import { computeLeadConversions } from '@/lib/conversion'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const cookieStore = cookies()
    const cookieToken = cookieStore.get('auth_token')?.value
    await requireAuth(request, cookieToken)

    const { searchParams } = new URL(request.url)
    const start_date = searchParams.get('start_date')
    const end_date = searchParams.get('end_date')
    const only_converted = searchParams.get('converted') === '1'
    const page = parseInt(searchParams.get('page') || '1')
    const per_page = parseInt(searchParams.get('per_page') || '50')

    const data = await computeLeadConversions(start_date, end_date)
    if (!data.available) {
      return NextResponse.json({
        available: false,
        error: data.error,
        data: [],
        total: 0,
        current_page: page,
        per_page,
        last_page: 0,
      })
    }

    let rows = data.leads
    if (only_converted) rows = rows.filter((r) => r.converted)

    const total = rows.length
    const last_page = Math.max(1, Math.ceil(total / per_page))
    const offset = (page - 1) * per_page
    const pageRows = rows.slice(offset, offset + per_page).map((r) => ({
      id: r.lead.id,
      name: r.lead.name,
      phone: r.lead.phone,
      email: r.lead.email,
      client_type: r.lead.client_type,
      party_theme: r.lead.party_theme,
      origem: r.lead.origem_primeira || 'sem_origem',
      created_at: r.lead.created_at,
      matched: r.matched,
      converted: r.converted,
      paid_orders_count: r.paid_orders_count,
      revenue: r.revenue,
      client_ids: r.client_ids,
    }))

    return NextResponse.json({
      available: true,
      data: pageRows,
      total,
      current_page: page,
      per_page,
      last_page,
      summary: data.summary,
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao listar leads de conversão', { error: error.message })
    return NextResponse.json({ error: 'Erro ao listar leads de conversão' }, { status: 500 })
  }
}
