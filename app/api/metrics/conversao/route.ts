import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { saveLog } from '@/lib/logger'
import { computeLeadConversions, buildConversionBreakdowns } from '@/lib/conversion'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const cookieStore = cookies()
    const cookieToken = cookieStore.get('auth_token')?.value
    await requireAuth(request, cookieToken)

    const { searchParams } = new URL(request.url)
    const start_date = searchParams.get('start_date')
    const end_date = searchParams.get('end_date')

    const data = await computeLeadConversions(start_date, end_date)
    const breakdowns = buildConversionBreakdowns(data.leads)

    return NextResponse.json({
      available: data.available,
      error: data.error || null,
      summary: data.summary,
      ...breakdowns,
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao buscar métricas de conversão', { error: error.message })
    return NextResponse.json({ error: 'Erro ao buscar métricas de conversão' }, { status: 500 })
  }
}
