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

    // Por estado
    const statesResult = await query(`
      SELECT state as name, COUNT(*) as count
      FROM leads
      WHERE state IS NOT NULL AND state != ''
      GROUP BY state
      ORDER BY count DESC
    `)
    const states = statesResult.rows.map((row: any) => ({
      name: row.name,
      count: parseInt(row.count)
    }))

    // Por cidade
    const citiesResult = await query(`
      SELECT city as name, state, COUNT(*) as count
      FROM leads
      WHERE city IS NOT NULL AND city != ''
      GROUP BY city, state
      ORDER BY count DESC
      LIMIT 20
    `)
    const cities = citiesResult.rows.map((row: any) => ({
      name: row.name,
      state: row.state,
      count: parseInt(row.count)
    }))

    // Sem localização
    const unknownResult = await query(`
      SELECT COUNT(*) as unknown
      FROM leads
      WHERE city IS NULL OR city = ''
    `)
    const unknown = parseInt(unknownResult.rows[0].unknown)

    return NextResponse.json({
      states,
      cities,
      unknown
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao buscar métricas de localização', { error: error.message })
    return NextResponse.json(
      { error: 'Erro ao buscar métricas de localização' },
      { status: 500 }
    )
  }
}
