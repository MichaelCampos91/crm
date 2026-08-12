import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { query } from '@/lib/database'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { saveLog } from '@/lib/logger'
import { getCityCoords } from '@/lib/city-coords'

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

    const statesResult = await query(
      `SELECT state as name, COUNT(*) as count
       FROM leads
       WHERE state IS NOT NULL AND state != '' AND ${periodWhere}
       GROUP BY state
       ORDER BY count DESC`,
      params
    )
    const states = statesResult.rows.map((row: any) => ({
      name: row.name,
      count: parseInt(row.count),
    }))

    const citiesResult = await query(
      `SELECT city as name, state, COUNT(*) as count
       FROM leads
       WHERE city IS NOT NULL AND city != '' AND ${periodWhere}
       GROUP BY city, state
       ORDER BY count DESC
       LIMIT 100`,
      params
    )
    const cities = citiesResult.rows.map((row: any) => {
      const coords = getCityCoords(row.name, row.state || '')
      return {
        name: row.name,
        state: row.state,
        count: parseInt(row.count),
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
      }
    })

    const unknownResult = await query(
      `SELECT COUNT(*) as unknown
       FROM leads
       WHERE (city IS NULL OR city = '') AND ${periodWhere}`,
      params
    )
    const unknown = parseInt(unknownResult.rows[0].unknown)

    return NextResponse.json({ states, cities, unknown })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao buscar métricas de localização', { error: error.message })
    return NextResponse.json({ error: 'Erro ao buscar métricas de localização' }, { status: 500 })
  }
}
