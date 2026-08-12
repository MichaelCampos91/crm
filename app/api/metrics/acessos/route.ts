import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { query } from '@/lib/database'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { saveLog } from '@/lib/logger'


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

    const [
      totalAccessResult,
      byAccessResult,
      totalLeadsResult,
      byLeadsResult,
      byLeadsTypeResult,
      evolutionResult,
    ] = await Promise.all([
      query(
        `SELECT COUNT(*) as total FROM quiz_accesses WHERE ${periodWhere}`,
        params
      ),
      query(
        `SELECT origem, COUNT(*) as count
         FROM quiz_accesses
         WHERE ${periodWhere}
         GROUP BY origem
         ORDER BY count DESC`,
        params
      ),
      query(
        `SELECT COUNT(*) as total FROM leads WHERE ${periodWhere}`,
        params
      ),
      query(
        `SELECT COALESCE(origem_primeira, 'sem_origem') as origem, COUNT(*) as count
         FROM leads
         WHERE ${periodWhere}
         GROUP BY COALESCE(origem_primeira, 'sem_origem')
         ORDER BY count DESC`,
        params
      ),
      query(
        `SELECT COALESCE(origem_primeira, 'sem_origem') as origem, client_type, COUNT(*) as count
         FROM leads
         WHERE ${periodWhere}
         GROUP BY COALESCE(origem_primeira, 'sem_origem'), client_type`,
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

    const typesByOrigem = new Map<string, TypeCount[]>()
    for (const row of byLeadsTypeResult.rows) {
      const origem = row.origem || 'sem_origem'
      const list = typesByOrigem.get(origem) || []
      list.push({ client_type: row.client_type, count: parseInt(row.count) })
      typesByOrigem.set(origem, list)
    }
    for (const [origem, list] of Array.from(typesByOrigem.entries())) {
      list.sort((a, b) => b.count - a.count)
      typesByOrigem.set(origem, list)
    }

    const by_origem_acessos = byAccessResult.rows.map((row: any) => ({
      origem: row.origem || 'sem_origem',
      acessos: parseInt(row.count),
    }))

    const by_origem_cadastros = byLeadsResult.rows.map((row: any) => {
      const origem = row.origem || 'sem_origem'
      return {
        origem,
        cadastros: parseInt(row.count),
        by_type: typesByOrigem.get(origem) || [],
      }
    })

    // Compat: lista mesclada (usado se algum cliente antigo ainda espera by_origem)
    const merged = new Map<
      string,
      { origem: string; acessos: number; cadastros: number; by_type: TypeCount[] }
    >()
    for (const row of by_origem_acessos) {
      merged.set(row.origem, {
        origem: row.origem,
        acessos: row.acessos,
        cadastros: 0,
        by_type: [],
      })
    }
    for (const row of by_origem_cadastros) {
      const existing = merged.get(row.origem) || {
        origem: row.origem,
        acessos: 0,
        cadastros: 0,
        by_type: [],
      }
      existing.cadastros = row.cadastros
      existing.by_type = row.by_type
      merged.set(row.origem, existing)
    }

    const evolution = evolutionResult.rows.map((row: any) => ({
      date: row.date.toISOString().split('T')[0],
      count: parseInt(row.count),
    }))

    return NextResponse.json({
      total: parseInt(totalAccessResult.rows[0].total),
      total_cadastros: parseInt(totalLeadsResult.rows[0].total),
      by_origem_acessos,
      by_origem_cadastros,
      by_origem: Array.from(merged.values()).sort(
        (a, b) => b.acessos + b.cadastros - (a.acessos + a.cadastros)
      ),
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
