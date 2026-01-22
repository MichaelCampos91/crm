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
    const date = searchParams.get('date')

    // Total de leads
    const totalResult = await query('SELECT COUNT(*) as total FROM leads')
    const total = parseInt(totalResult.rows[0].total)

    // Leads de hoje
    const today = new Date().toISOString().split('T')[0]
    const todayResult = await query(
      `SELECT COUNT(*) as today_count FROM leads WHERE DATE(created_at) = $1`,
      [today]
    )
    const today_count = parseInt(todayResult.rows[0].today_count)

    // Leads em data específica (se fornecida)
    let specific_date_count = null
    if (date) {
      const result = await query(
        `SELECT COUNT(*) as count FROM leads WHERE DATE(created_at) = $1`,
        [date]
      )
      specific_date_count = parseInt(result.rows[0].count)
    }

    // Leads por tipo
    const byTypeResult = await query(`
      SELECT client_type, COUNT(*) as count
      FROM leads
      GROUP BY client_type
      ORDER BY count DESC
    `)
    const by_type = byTypeResult.rows.map((row: any) => ({
      client_type: row.client_type,
      count: parseInt(row.count)
    }))

    // Leads últimos 7 dias
    const last7DaysResult = await query(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM leads
      WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `)
    const last_7_days = last7DaysResult.rows.map((row: any) => ({
      date: row.date.toISOString().split('T')[0],
      count: parseInt(row.count)
    }))

    return NextResponse.json({
      total,
      today: today_count,
      specific_date: specific_date_count,
      by_type,
      last_7_days
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao buscar métricas de leads', { error: error.message })
    return NextResponse.json(
      { error: 'Erro ao buscar métricas' },
      { status: 500 }
    )
  }
}
