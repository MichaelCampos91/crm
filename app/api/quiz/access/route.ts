import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/database'
import { origemOrDefault } from '@/lib/origem'
import { saveLog } from '@/lib/logger'


export const dynamic = 'force-dynamic'
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const session_key = String(body.session_key || '').trim().slice(0, 64)
    const origem = origemOrDefault(body.origem)

    if (!session_key || session_key.length < 8) {
      return NextResponse.json({ error: 'session_key inválido' }, { status: 400 })
    }

    const result = await query(
      `INSERT INTO quiz_accesses (session_key, origem)
       VALUES ($1, $2)
       ON CONFLICT (session_key) DO NOTHING
       RETURNING id`,
      [session_key, origem]
    )

    const recorded = (result.rowCount || 0) > 0
    return NextResponse.json({ success: true, recorded, origem })
  } catch (error: any) {
    await saveLog('error', 'Erro ao registrar acesso do quiz', { error: error.message })
    return NextResponse.json({ error: 'Erro ao registrar acesso' }, { status: 500 })
  }
}
