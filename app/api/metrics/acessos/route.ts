import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { query } from '@/lib/database'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { saveLog } from '@/lib/logger'

export async function GET(request: NextRequest) {
  try {
    const cookieStore = cookies()
    const cookieToken = cookieStore.get('auth_token')?.value
    await requireAuth(request, cookieToken)

    const { searchParams } = new URL(request.url)
    const start_date = searchParams.get('start_date')
    const end_date = searchParams.get('end_date')

    let periodWhere = '1=1'
    const params: any[] = []
    if (start_date && end_date) {
      periodWhere = 'DATE(created_at) BETWEEN $1 AND $2'
      params.push(start_date, end_date)
    }

    const totalResult = await query(
      `SELECT COUNT(*) as total FROM quiz_accesses WHERE ${periodWhere}`,
      params
    )
    const total = parseInt(totalResult.rows[0].total)

    const byOrigemResult = await query(
      `SELECT origem, COUNT(*) as count
       FROM quiz_accesses
       WHERE ${periodWhere}
       GROUP BY origem
       ORDER BY count DESC
       LIMIT 50`,
      params
    )
    const by_origem = byOrigemResult.rows.map((row: any) => ({
      origem: row.origem,
      count: parseInt(row.count),
    }))

    const evolutionResult = await query(
      `SELECT DATE(created_at) as date, COUNT(*) as count
       FROM quiz_accesses
       WHERE ${periodWhere}
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
      params
    )
    const evolution = evolutionResult.rows.map((row: any) => ({
      date: row.date.toISOString().split('T')[0],
      count: parseInt(row.count),
    }))

    return NextResponse.json({ total, by_origem, evolution })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao buscar métricas de acessos', { error: error.message })
    return NextResponse.json({ error: 'Erro ao buscar métricas de acessos' }, { status: 500 })
  }
}
