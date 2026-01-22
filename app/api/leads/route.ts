import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { query } from '@/lib/database'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { saveLog } from '@/lib/logger'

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
      party_date
    } = body

    const cleanPhone = phone?.replace(/\D/g, '')

    if (!cleanPhone || !name || !client_type) {
      return NextResponse.json(
        { error: 'Campos obrigatórios: phone, name, client_type' },
        { status: 400 }
      )
    }

    // Verifica se já existe
    const existingResult = await query('SELECT id FROM leads WHERE phone = $1', [cleanPhone])
    const existing = existingResult.rows[0]

    if (existing) {
      // Atualiza
      await query(
        `UPDATE leads SET
          name = $1,
          client_type = $2,
          instagram = $3,
          cep = $4,
          city = $5,
          state = $6,
          party_theme = $7,
          party_date = $8
        WHERE phone = $9`,
        [name, client_type, instagram, cep, city, state, party_theme, party_date, cleanPhone]
      )
      await saveLog('info', 'Lead atualizado', { phone: cleanPhone, name })
      return NextResponse.json({ success: true, message: 'Lead atualizado', id: existing.id })
    } else {
      // Insere novo
      const result = await query(
        `INSERT INTO leads (phone, name, client_type, instagram, cep, city, state, party_theme, party_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [cleanPhone, name, client_type, instagram, cep, city, state, party_theme, party_date]
      )
      await saveLog('info', 'Novo lead criado', { phone: cleanPhone, name })
      return NextResponse.json({ success: true, message: 'Lead criado', id: result.rows[0].id })
    }
  } catch (error: any) {
    await saveLog('error', 'Erro ao salvar lead', { error: error.message })
    return NextResponse.json(
      { error: 'Erro ao salvar lead' },
      { status: 500 }
    )
  }
}

// Lista leads com filtros (protegido)
export async function GET(request: NextRequest) {
  try {
    // Verificar autenticação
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
    const allowedSorts = ['created_at', 'name', 'city', 'party_date']
    const sortColumn = allowedSorts.includes(sort) ? sort : 'created_at'
    const sortOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC'

    let whereClause = '1=1'
    const params: any[] = []
    let paramIndex = 1

    // Filtro por data específica
    if (date) {
      whereClause += ` AND DATE(created_at) = $${paramIndex}`
      params.push(date)
      paramIndex++
    }

    // Filtro por intervalo de datas
    if (start_date && end_date) {
      whereClause += ` AND DATE(created_at) BETWEEN $${paramIndex} AND $${paramIndex + 1}`
      params.push(start_date, end_date)
      paramIndex += 2
    }

    // Busca por texto
    if (search) {
      const searchTerm = `%${search}%`
      whereClause += ` AND (name LIKE $${paramIndex} OR phone LIKE $${paramIndex + 1} OR city LIKE $${paramIndex + 2})`
      params.push(searchTerm, searchTerm, searchTerm)
      paramIndex += 3
    }

    // Total de registros
    const countResult = await query(`SELECT COUNT(*) as total FROM leads WHERE ${whereClause}`, params)
    const total = parseInt(countResult.rows[0].total)

    // Busca paginada
    const queryText = `
      SELECT * FROM leads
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
      to: Math.min(offset + per_page, total)
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    await saveLog('error', 'Erro ao listar leads', { error: error.message })
    return NextResponse.json(
      { error: 'Erro ao listar leads' },
      { status: 500 }
    )
  }
}
