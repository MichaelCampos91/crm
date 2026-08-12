import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { query } from '@/lib/database'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { saveLog } from '@/lib/logger'
import { normalizeThemes } from '@/lib/normalize-theme'


export const dynamic = 'force-dynamic'
export async function GET(request: NextRequest) {
  try {
    const cookieStore = cookies()
    const cookieToken = cookieStore.get('auth_token')?.value
    await requireAuth(request, cookieToken)

    const { searchParams } = new URL(request.url)
    const date = searchParams.get('date') // Mantido para compatibilidade
    const start_date = searchParams.get('start_date')
    const end_date = searchParams.get('end_date')
    const group_by = searchParams.get('group_by') || 'day' // day, week, month

    // Construir cláusula WHERE para período
    let periodWhere = '1=1'
    const periodParams: any[] = []
    let paramIndex = 1

    if (start_date && end_date) {
      periodWhere = `DATE(created_at) BETWEEN $${paramIndex} AND $${paramIndex + 1}`
      periodParams.push(start_date, end_date)
      paramIndex += 2
    } else if (date) {
      // Compatibilidade com formato antigo
      periodWhere = `DATE(created_at) = $${paramIndex}`
      periodParams.push(date)
      paramIndex++
    }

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

    // Leads no período selecionado
    let period_count = 0
    if (start_date && end_date) {
      const periodResult = await query(
        `SELECT COUNT(*) as count FROM leads WHERE ${periodWhere}`,
        periodParams
      )
      period_count = parseInt(periodResult.rows[0].count)
    } else if (date) {
      const periodResult = await query(
        `SELECT COUNT(*) as count FROM leads WHERE ${periodWhere}`,
        periodParams
      )
      period_count = parseInt(periodResult.rows[0].count)
    }

    // Leads por tipo (no período se houver)
    let byTypeQuery = `
      SELECT client_type, COUNT(*) as count
      FROM leads
      ${periodParams.length > 0 ? `WHERE ${periodWhere}` : ''}
      GROUP BY client_type
      ORDER BY count DESC
    `
    const byTypeResult = await query(byTypeQuery, periodParams.length > 0 ? periodParams : [])
    const by_type = byTypeResult.rows.map((row: any) => ({
      client_type: row.client_type,
      count: parseInt(row.count)
    }))

    // Evolução temporal (agrupada)
    let evolutionData: Array<{ date: string; count: number }> = []
    if (start_date && end_date) {
      let groupByClause = ''
      switch (group_by) {
        case 'week':
          groupByClause = `DATE_TRUNC('week', created_at)`
          break
        case 'month':
          groupByClause = `DATE_TRUNC('month', created_at)`
          break
        default:
          groupByClause = `DATE(created_at)`
      }

      const evolutionQuery = `
        SELECT ${groupByClause} as date, COUNT(*) as count
        FROM leads
        WHERE ${periodWhere}
        GROUP BY ${groupByClause}
        ORDER BY date ASC
      `
      const evolutionResult = await query(evolutionQuery, periodParams)
      evolutionData = evolutionResult.rows.map((row: any) => ({
        date: row.date.toISOString().split('T')[0],
        count: parseInt(row.count)
      }))
    } else {
      // Leads últimos 7 dias (compatibilidade)
      const last7DaysResult = await query(`
        SELECT DATE(created_at) as date, COUNT(*) as count
        FROM leads
        WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
        GROUP BY DATE(created_at)
        ORDER BY date DESC
      `)
      evolutionData = last7DaysResult.rows.map((row: any) => ({
        date: row.date.toISOString().split('T')[0],
        count: parseInt(row.count)
      }))
    }

    // Métricas adicionais
    // Leads com Instagram
    const withInstagramQuery = periodParams.length > 0
      ? `SELECT COUNT(*) as count FROM leads WHERE instagram IS NOT NULL AND instagram != '' AND ${periodWhere}`
      : `SELECT COUNT(*) as count FROM leads WHERE instagram IS NOT NULL AND instagram != ''`
    const withInstagramResult = await query(
      withInstagramQuery,
      periodParams.length > 0 ? periodParams : []
    )
    const with_instagram = parseInt(withInstagramResult.rows[0].count)

    // Leads com data de festa
    const withPartyDateQuery = periodParams.length > 0
      ? `SELECT COUNT(*) as count FROM leads WHERE party_date IS NOT NULL AND ${periodWhere}`
      : `SELECT COUNT(*) as count FROM leads WHERE party_date IS NOT NULL`
    const withPartyDateResult = await query(
      withPartyDateQuery,
      periodParams.length > 0 ? periodParams : []
    )
    const with_party_date = parseInt(withPartyDateResult.rows[0].count)

    // Distribuição por dia da semana
    const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
    const dayNamesShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
    
    // Criar array completo com todos os dias (segunda a domingo) inicializado com 0
    // PostgreSQL DOW: 0=domingo, 1=segunda, ..., 6=sábado
    // Converter para: 0=segunda, 1=terça, ..., 6=domingo
    const by_day_of_week: Array<{
      day_of_week: number
      day_name: string
      day_name_short: string
      count: number
    }> = []
    for (let pgDow = 0; pgDow <= 6; pgDow++) {
      const convertedDow = (pgDow + 6) % 7 // Converter para segunda=0, domingo=6
      by_day_of_week.push({
        day_of_week: convertedDow,
        day_name: dayNames[pgDow],
        day_name_short: dayNamesShort[pgDow],
        count: 0 // Inicializar com 0
      })
    }
    
    // Buscar dados do banco e atualizar contagens
    const dayOfWeekQuery = periodParams.length > 0
      ? `SELECT EXTRACT(DOW FROM created_at) as day_of_week, COUNT(*) as count FROM leads WHERE ${periodWhere} GROUP BY EXTRACT(DOW FROM created_at) ORDER BY day_of_week`
      : `SELECT EXTRACT(DOW FROM created_at) as day_of_week, COUNT(*) as count FROM leads GROUP BY EXTRACT(DOW FROM created_at) ORDER BY day_of_week`
    const dayOfWeekResult = await query(
      dayOfWeekQuery,
      periodParams.length > 0 ? periodParams : []
    )
    
    // Atualizar contagens nos dias que têm dados
    dayOfWeekResult.rows.forEach((row: any) => {
      const pgDow = parseInt(row.day_of_week)
      const convertedDow = (pgDow + 6) % 7
      const dayIndex = by_day_of_week.findIndex(d => d.day_of_week === convertedDow)
      if (dayIndex !== -1) {
        by_day_of_week[dayIndex].count = parseInt(row.count)
      }
    })
    
    // Ordenar por segunda a domingo (0 a 6)
    by_day_of_week.sort((a, b) => a.day_of_week - b.day_of_week)

    // Leads por tema de festa
    const byThemeQuery = periodParams.length > 0
      ? `SELECT party_theme, COUNT(*) as count FROM leads WHERE party_theme IS NOT NULL AND party_theme != '' AND ${periodWhere} GROUP BY party_theme ORDER BY count DESC LIMIT 50`
      : `SELECT party_theme, COUNT(*) as count FROM leads WHERE party_theme IS NOT NULL AND party_theme != '' GROUP BY party_theme ORDER BY count DESC LIMIT 50`
    const byThemeResult = await query(
      byThemeQuery,
      periodParams.length > 0 ? periodParams : []
    )

    const by_theme = normalizeThemes(byThemeResult.rows.map((row: any) => ({
      party_theme: row.party_theme,
      count: parseInt(row.count)
    })))

    // Leads por origem (first-touch apenas — não usa histórico)
    const byOrigemQuery = periodParams.length > 0
      ? `SELECT COALESCE(origem_primeira, 'sem_origem') as origem, COUNT(*) as count
         FROM leads WHERE ${periodWhere}
         GROUP BY COALESCE(origem_primeira, 'sem_origem')
         ORDER BY count DESC LIMIT 30`
      : `SELECT COALESCE(origem_primeira, 'sem_origem') as origem, COUNT(*) as count
         FROM leads
         GROUP BY COALESCE(origem_primeira, 'sem_origem')
         ORDER BY count DESC LIMIT 30`
    const byOrigemResult = await query(
      byOrigemQuery,
      periodParams.length > 0 ? periodParams : []
    )
    const by_origem = byOrigemResult.rows.map((row: any) => ({
      origem: row.origem,
      count: parseInt(row.count),
    }))

    // Taxa de preenchimento
    const totalInPeriod = periodParams.length > 0 ? period_count : total
    const withCepQuery = periodParams.length > 0
      ? `SELECT COUNT(*) as count FROM leads WHERE cep IS NOT NULL AND cep != '' AND ${periodWhere}`
      : `SELECT COUNT(*) as count FROM leads WHERE cep IS NOT NULL AND cep != ''`
    const withCepResult = await query(
      withCepQuery,
      periodParams.length > 0 ? periodParams : []
    )
    const with_cep = parseInt(withCepResult.rows[0].count)
    const cep_fill_rate = totalInPeriod > 0 ? (with_cep / totalInPeriod) * 100 : 0

    const withCityQuery = periodParams.length > 0
      ? `SELECT COUNT(*) as count FROM leads WHERE city IS NOT NULL AND city != '' AND ${periodWhere}`
      : `SELECT COUNT(*) as count FROM leads WHERE city IS NOT NULL AND city != ''`
    const withCityResult = await query(
      withCityQuery,
      periodParams.length > 0 ? periodParams : []
    )
    const with_city = parseInt(withCityResult.rows[0].count)
    const city_fill_rate = totalInPeriod > 0 ? (with_city / totalInPeriod) * 100 : 0

    return NextResponse.json({
      total,
      today: today_count,
      specific_date: date ? period_count : null,
      period_count: period_count || null,
      by_type,
      evolution: evolutionData,
      last_7_days: evolutionData, // Mantido para compatibilidade
      by_day_of_week,
      with_instagram,
      with_party_date,
      by_theme,
      by_origem,
      fill_rates: {
        cep: cep_fill_rate,
        city: city_fill_rate,
        with_cep: with_cep,
        with_city: with_city
      }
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
