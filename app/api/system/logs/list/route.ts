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

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const per_page = parseInt(searchParams.get('per_page') || '50')
    const level = searchParams.get('level')

    const offset = (page - 1) * per_page

    let whereClause = '1=1'
    const params: any[] = []
    let paramIndex = 1

    if (level && ['info', 'warning', 'error'].includes(level)) {
      whereClause += ` AND level = $${paramIndex}`
      params.push(level)
      paramIndex++
    }

    const totalResult = await query(
      `SELECT COUNT(*) as total FROM system_logs WHERE ${whereClause}`,
      params
    )
    const total = parseInt(totalResult.rows[0].total)

    const logsResult = await query(
      `SELECT * FROM system_logs
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, per_page, offset]
    )

    return NextResponse.json({
      data: logsResult.rows,
      current_page: page,
      per_page,
      total,
      last_page: Math.ceil(total / per_page)
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    return NextResponse.json(
      { error: 'Erro ao listar logs' },
      { status: 500 }
    )
  }
}
