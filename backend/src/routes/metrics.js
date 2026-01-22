import { Router } from 'express'
import { query } from '../database/init.js'
import { authMiddleware } from '../middleware/auth.js'
import { saveLog } from '../middleware/logger.js'

const router = Router()

// Métricas gerais de leads (protegido)
router.get('/leads', authMiddleware, async (req, res) => {
  try {
    const { date } = req.query

    // Total de leads
    const totalResult = await query('SELECT COUNT(*) as total FROM leads')
    const total = parseInt(totalResult.rows[0].total)

    // Leads de hoje
    const today = new Date().toISOString().split('T')[0]
    const todayResult = await query(
      `SELECT COUNT(*) as today_count FROM leads WHERE DATE(created_at) = $1`,
      [today]
    )
    const today_count = parseInt(todayResult.rows[0].today_count)

    // Leads em data específica (se fornecida)
    let specific_date_count = null
    if (date) {
      const result = await query(
        `SELECT COUNT(*) as count FROM leads WHERE DATE(created_at) = $1`,
        [date]
      )
      specific_date_count = parseInt(result.rows[0].count)
    }

    // Leads por tipo
    const byTypeResult = await query(`
      SELECT client_type, COUNT(*) as count
      FROM leads
      GROUP BY client_type
      ORDER BY count DESC
    `)
    const by_type = byTypeResult.rows.map(row => ({
      client_type: row.client_type,
      count: parseInt(row.count)
    }))

    // Leads últimos 7 dias
    const last7DaysResult = await query(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM leads
      WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `)
    const last_7_days = last7DaysResult.rows.map(row => ({
      date: row.date.toISOString().split('T')[0],
      count: parseInt(row.count)
    }))

    res.json({
      total,
      today: today_count,
      specific_date: specific_date_count,
      by_type,
      last_7_days
    })
  } catch (error) {
    await saveLog('error', 'Erro ao buscar métricas de leads', { error: error.message })
    res.status(500).json({ error: 'Erro ao buscar métricas' })
  }
})

// Leads por localização (protegido)
router.get('/locations', authMiddleware, async (req, res) => {
  try {
    // Por estado
    const statesResult = await query(`
      SELECT state as name, COUNT(*) as count
      FROM leads
      WHERE state IS NOT NULL AND state != ''
      GROUP BY state
      ORDER BY count DESC
    `)
    const states = statesResult.rows.map(row => ({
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
    const cities = citiesResult.rows.map(row => ({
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

    res.json({
      states,
      cities,
      unknown
    })
  } catch (error) {
    await saveLog('error', 'Erro ao buscar métricas de localização', { error: error.message })
    res.status(500).json({ error: 'Erro ao buscar métricas de localização' })
  }
})

export default router
