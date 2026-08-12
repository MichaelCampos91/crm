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

    const [totalAccessResult, byAccessResult, totalLeadsResult, byLeadsResult, evolutionResult] =
      await Promise.all([
        query(
          `SELECT COUNT(*) as total FROM quiz_accesses WHERE ${periodWhere}`,
          params
        ),
        query(
          `SELECT origem, COUNT(*) as count
           FROM quiz_accesses
           WHERE ${periodWhere}
           GROUP BY origem`,
          params
        ),
        query(
          `SELECT COUNT(*) as total FROM leads WHERE ${periodWhere}`,
          params
        ),
        // Cadastros concluídos por first-touch (não usa histórico)
        query(
          `SELECT COALESCE(origem_primeira, 'sem_origem') as origem, COUNT(*) as count
           FROM leads
           WHERE ${periodWhere}
           GROUP BY COALESCE(origem_primeira, 'sem_origem')`,
          params
        ),
        query(
          `SELECT DATE(created_at) as date, COUNT(*) as count
           FROM quiz_accesses
           WHERE ${periodWhere}
           GROUP BY DATE(created_at)
           ORDER BY date ASC`,
          params
        ),
      ])

    const merged = new Map<
      string,
      { origem: string; acessos: number; cadastros: number }
    >()

    for (const row of byAccessResult.rows) {
      const origem = row.origem || 'sem_origem'
      merged.set(origem, {
        origem,
        acessos: parseInt(row.count),
        cadastros: 0,
      })
    }

    for (const row of byLeadsResult.rows) {
      const origem = row.origem || 'sem_origem'
      const existing = merged.get(origem) || { origem, acessos: 0, cadastros: 0 }
      existing.cadastros = parseInt(row.count)
      merged.set(origem, existing)
    }

    const by_origem = Array.from(merged.values()).sort(
      (a, b) => b.acessos + b.cadastros - (a.acessos + a.cadastros)
    )

    const evolution = evolutionResult.rows.map((row: any) => ({
      date: row.date.toISOString().split('T')[0],
      count: parseInt(row.count),
    }))

    return NextResponse.json({
      total: parseInt(totalAccessResult.rows[0].total),
      total_cadastros: parseInt(totalLeadsResult.rows[0].total),
      by_origem,
      evolution,
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao buscar métricas de acessos', { error: error.message })
    return NextResponse.json({ error: 'Erro ao buscar métricas de acessos' }, { status: 500 })
  }
}
