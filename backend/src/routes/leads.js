import { Router } from 'express'
import { query } from '../database/init.js'
import { authMiddleware } from '../middleware/auth.js'
import { saveLog } from '../middleware/logger.js'

const router = Router()

// Verifica se lead existe pelo telefone (público)
router.get('/check/:phone', async (req, res) => {
  try {
    const phone = req.params.phone.replace(/\D/g, '')

    const result = await query(
      `SELECT id, name, phone, client_type, instagram, cep, city, state
       FROM leads WHERE phone = $1`,
      [phone]
    )

    if (result.rows.length > 0) {
      res.json({ exists: true, lead: result.rows[0] })
    } else {
      res.json({ exists: false })
    }
  } catch (error) {
    await saveLog('error', 'Erro ao verificar lead', { error: error.message })
    res.status(500).json({ error: 'Erro ao verificar lead' })
  }
})

// Cria ou atualiza lead (público)
router.post('/', async (req, res) => {
  try {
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
    } = req.body

    const cleanPhone = phone?.replace(/\D/g, '')

    if (!cleanPhone || !name || !client_type) {
      return res.status(400).json({ error: 'Campos obrigatórios: phone, name, client_type' })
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
      res.json({ success: true, message: 'Lead atualizado', id: existing.id })
    } else {
      // Insere novo
      const result = await query(
        `INSERT INTO leads (phone, name, client_type, instagram, cep, city, state, party_theme, party_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [cleanPhone, name, client_type, instagram, cep, city, state, party_theme, party_date]
      )
      await saveLog('info', 'Novo lead criado', { phone: cleanPhone, name })
      res.json({ success: true, message: 'Lead criado', id: result.rows[0].id })
    }
  } catch (error) {
    await saveLog('error', 'Erro ao salvar lead', { error: error.message })
    res.status(500).json({ error: 'Erro ao salvar lead' })
  }
})

// Lista leads com filtros (protegido)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const {
      page = 1,
      per_page = 20,
      date,
      start_date,
      end_date,
      search,
      sort = 'created_at',
      order = 'desc'
    } = req.query

    const offset = (parseInt(page) - 1) * parseInt(per_page)
    const allowedSorts = ['created_at', 'name', 'city', 'party_date']
    const sortColumn = allowedSorts.includes(sort) ? sort : 'created_at'
    const sortOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC'

    let whereClause = '1=1'
    const params = []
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
    const queryParams = [...params, parseInt(per_page), offset]
    const leadsResult = await query(queryText, queryParams)

    const lastPage = Math.ceil(total / parseInt(per_page))

    res.json({
      data: leadsResult.rows,
      current_page: parseInt(page),
      per_page: parseInt(per_page),
      total,
      last_page: lastPage,
      from: offset + 1,
      to: Math.min(offset + parseInt(per_page), total)
    })
  } catch (error) {
    await saveLog('error', 'Erro ao listar leads', { error: error.message })
    res.status(500).json({ error: 'Erro ao listar leads' })
  }
})

export default router
