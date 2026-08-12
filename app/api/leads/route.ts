import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { query } from '@/lib/database'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { saveLog } from '@/lib/logger'
import { sanitizeOrigem } from '@/lib/origem'


export const dynamic = 'force-dynamic'
// Cria ou atualiza lead (público)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      phone,
      name,
      client_type,
      instagram,
      cep,
      city,
      state,
      party_theme,
      party_date,
      email,
    } = body

    const origem = sanitizeOrigem(body.origem)
    const cleanPhone = phone?.replace(/\D/g, '')
    const cleanEmail =
      typeof email === 'string' && email.trim().includes('@')
        ? email.trim().toLowerCase()
        : null

    if (!cleanPhone || !name || !client_type) {
      return NextResponse.json(
        { error: 'Campos obrigatórios: phone, name, client_type' },
        { status: 400 }
      )
    }

    const existingResult = await query(
      'SELECT id, origem_primeira, origem_atual, origem_touches FROM leads WHERE phone = $1',
      [cleanPhone]
    )
    const existing = existingResult.rows[0]

    if (existing) {
      const touches = parseInt(existing.origem_touches || 1)
      let newTouches = touches
      let origemAtual = existing.origem_atual
      const shouldTouch =
        origem && origem !== existing.origem_atual

      if (shouldTouch) {
        origemAtual = origem
        newTouches = touches + 1
        await query(
          `INSERT INTO lead_origem_history (lead_id, origem) VALUES ($1, $2)`,
          [existing.id, origem]
        )
      }

      await query(
        `UPDATE leads SET
          name = $1,
          client_type = $2,
          instagram = $3,
          cep = $4,
          city = $5,
          state = $6,
          party_theme = $7,
          party_date = $8,
          origem_atual = COALESCE($9, origem_atual),
          origem_touches = $10,
          email = COALESCE($11, email),
          origem_primeira = COALESCE(origem_primeira, $12)
        WHERE phone = $13`,
        [
          name,
          client_type,
          instagram,
          cep,
          city,
          state,
          party_theme,
          party_date,
          shouldTouch ? origemAtual : existing.origem_atual,
          newTouches,
          cleanEmail,
          origem,
          cleanPhone,
        ]
      )
      await saveLog('info', 'Lead atualizado', {
        phone: cleanPhone,
        name,
        recorrente: true,
        origem,
      })
      return NextResponse.json({
        success: true,
        message: 'Lead atualizado',
        id: existing.id,
        recorrente: true,
        origem_touches: newTouches,
      })
    }

    const result = await query(
      `INSERT INTO leads (
        phone, name, client_type, instagram, cep, city, state,
        party_theme, party_date, origem_primeira, origem_atual, origem_touches, email
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING id`,
      [
        cleanPhone,
        name,
        client_type,
        instagram,
        cep,
        city,
        state,
        party_theme,
        party_date,
        origem,
        origem,
        1,
        cleanEmail,
      ]
    )
    const leadId = result.rows[0].id

    if (origem) {
      await query(
        `INSERT INTO lead_origem_history (lead_id, origem) VALUES ($1, $2)`,
        [leadId, origem]
      )
    }

    await saveLog('info', 'Novo lead criado', { phone: cleanPhone, name, origem })
    return NextResponse.json({
      success: true,
      message: 'Lead criado',
      id: leadId,
      recorrente: false,
      origem_touches: 1,
    })
  } catch (error: any) {
    await saveLog('error', 'Erro ao salvar lead', { error: error.message })
    return NextResponse.json({ error: 'Erro ao salvar lead' }, { status: 500 })
  }
}

// Lista leads com filtros (protegido)
export async function GET(request: NextRequest) {
  try {
    const cookieStore = cookies()
    const cookieToken = cookieStore.get('auth_token')?.value
    await requireAuth(request, cookieToken)

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const per_page = parseInt(searchParams.get('per_page') || '20')
    const date = searchParams.get('date')
    const start_date = searchParams.get('start_date')
    const end_date = searchParams.get('end_date')
    const search = searchParams.get('search')
    const sort = searchParams.get('sort') || 'created_at'
    const order = searchParams.get('order') || 'desc'

    const offset = (page - 1) * per_page
    const allowedSorts = ['created_at', 'name', 'city', 'party_date', 'origem_atual']
    const sortColumn = allowedSorts.includes(sort) ? sort : 'created_at'
    const sortOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC'

    let whereClause = '1=1'
    const params: any[] = []
    let paramIndex = 1

    if (date) {
      whereClause += ` AND DATE(created_at) = $${paramIndex}`
      params.push(date)
      paramIndex++
    }

    if (start_date && end_date) {
      whereClause += ` AND DATE(created_at) BETWEEN $${paramIndex} AND $${paramIndex + 1}`
      params.push(start_date, end_date)
      paramIndex += 2
    }

    if (search) {
      const searchTerm = `%${search}%`
      whereClause += ` AND (name ILIKE $${paramIndex} OR phone LIKE $${paramIndex + 1} OR city ILIKE $${paramIndex + 2} OR COALESCE(origem_atual, origem_primeira, '') ILIKE $${paramIndex + 3})`
      params.push(searchTerm, searchTerm, searchTerm, searchTerm)
      paramIndex += 4
    }

    const countResult = await query(
      `SELECT COUNT(*) as total FROM leads WHERE ${whereClause}`,
      params
    )
    const total = parseInt(countResult.rows[0].total)

    const queryText = `
      SELECT l.*,
        COALESCE(
          (SELECT json_agg(json_build_object('origem', h.origem, 'created_at', h.created_at) ORDER BY h.created_at DESC)
           FROM (
             SELECT origem, created_at FROM lead_origem_history
             WHERE lead_id = l.id
             ORDER BY created_at DESC
             LIMIT 5
           ) h),
          '[]'::json
        ) as origem_history
      FROM leads l
      WHERE ${whereClause}
      ORDER BY ${sortColumn} ${sortOrder}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `
    const queryParams = [...params, per_page, offset]
    const leadsResult = await query(queryText, queryParams)

    const lastPage = Math.ceil(total / per_page)

    return NextResponse.json({
      data: leadsResult.rows,
      current_page: page,
      per_page,
      total,
      last_page: lastPage,
      from: offset + 1,
      to: Math.min(offset + per_page, total),
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao listar leads', { error: error.message })
    return NextResponse.json({ error: 'Erro ao listar leads' }, { status: 500 })
  }
}
