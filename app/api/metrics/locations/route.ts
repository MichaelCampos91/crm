import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { query } from '@/lib/database'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { saveLog } from '@/lib/logger'
import { getCityCoords } from '@/lib/city-coords'


export const dynamic = 'force-dynamic'
type TypeCount = { client_type: string; count: number }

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

    const [statesResult, stateTypesResult, citiesResult, cityTypesResult, unknownResult] =
      await Promise.all([
        query(
          `SELECT state as name, COUNT(*) as count
           FROM leads
           WHERE state IS NOT NULL AND state != '' AND ${periodWhere}
           GROUP BY state
           ORDER BY count DESC`,
          params
        ),
        query(
          `SELECT state, client_type, COUNT(*) as count
           FROM leads
           WHERE state IS NOT NULL AND state != '' AND ${periodWhere}
           GROUP BY state, client_type`,
          params
        ),
        query(
          `SELECT city as name, state, COUNT(*) as count
           FROM leads
           WHERE city IS NOT NULL AND city != '' AND ${periodWhere}
           GROUP BY city, state
           ORDER BY count DESC`,
          params
        ),
        query(
          `SELECT city, state, client_type, COUNT(*) as count
           FROM leads
           WHERE city IS NOT NULL AND city != '' AND ${periodWhere}
           GROUP BY city, state, client_type`,
          params
        ),
        query(
          `SELECT COUNT(*) as unknown
           FROM leads
           WHERE (city IS NULL OR city = '') AND ${periodWhere}`,
          params
        ),
      ])

    const typesByState = new Map<string, TypeCount[]>()
    for (const row of stateTypesResult.rows) {
      const key = String(row.state).toUpperCase()
      const list = typesByState.get(key) || []
      list.push({ client_type: row.client_type, count: parseInt(row.count) })
      typesByState.set(key, list)
    }

    const typesByCity = new Map<string, TypeCount[]>()
    for (const row of cityTypesResult.rows) {
      const cityKey = `${row.city}|${String(row.state).toUpperCase()}`
      const list = typesByCity.get(cityKey) || []
      list.push({ client_type: row.client_type, count: parseInt(row.count) })
      typesByCity.set(cityKey, list)
    }

    const states = statesResult.rows.map((row: any) => {
      const uf = String(row.name).toUpperCase()
      return {
        name: uf,
        count: parseInt(row.count),
        by_type: (typesByState.get(uf) || []).sort((a, b) => b.count - a.count),
      }
    })

    const cities = citiesResult.rows.map((row: any) => {
      const uf = String(row.state || '').toUpperCase()
      const coords = getCityCoords(row.name, uf)
      const cityKey = `${row.name}|${uf}`
      return {
        name: row.name,
        state: uf,
        count: parseInt(row.count),
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        by_type: (typesByCity.get(cityKey) || []).sort((a, b) => b.count - a.count),
      }
    })

    return NextResponse.json({
      states,
      cities,
      unknown: parseInt(unknownResult.rows[0].unknown),
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao buscar métricas de localização', { error: error.message })
    return NextResponse.json({ error: 'Erro ao buscar métricas de localização' }, { status: 500 })
  }
}
