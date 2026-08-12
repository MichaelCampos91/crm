import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { query } from '@/lib/database'
import { requireAuth, authErrorResponse } from '@/lib/auth'


export const dynamic = 'force-dynamic'
export async function GET(request: NextRequest) {
  try {
    const cookieStore = cookies()
    const cookieToken = cookieStore.get('auth_token')?.value
    await requireAuth(request, cookieToken)

    const startTime = Date.now()

    // Testa conexão com o banco
    await query('SELECT 1')
    const dbResponseTime = Date.now() - startTime

    // Último erro no sistema
    const lastErrorResult = await query(`
      SELECT message, metadata, created_at
      FROM system_logs
      WHERE level = 'error'
      ORDER BY created_at DESC
      LIMIT 1
    `)
    const lastError = lastErrorResult.rows[0] || null

    // Contagem de erros nas últimas 24h
    const errorCountResult = await query(`
      SELECT COUNT(*) as error_count
      FROM system_logs
      WHERE level = 'error' AND created_at >= NOW() - INTERVAL '24 hours'
    `)
    const error_count = parseInt(errorCountResult.rows[0].error_count)

    return NextResponse.json({
      status: 'operational',
      db_response_time: `${dbResponseTime}ms`,
      last_error: lastError,
      errors_last_24h: error_count,
      timestamp: new Date().toISOString()
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    return NextResponse.json({
      status: 'error',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 })
  }
}
