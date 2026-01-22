import { Router } from 'express'
import { query } from '../database/init.js'
import { authMiddleware } from '../middleware/auth.js'
import { addSSEClient } from '../middleware/logger.js'

const router = Router()

// Status do sistema (protegido)
router.get('/status', authMiddleware, async (req, res) => {
  try {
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

    res.json({
      status: 'operational',
      db_response_time: `${dbResponseTime}ms`,
      last_error: lastError,
      errors_last_24h: error_count,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    res.json({
      status: 'error',
      message: error.message,
      timestamp: new Date().toISOString()
    })
  }
})

// Logs em tempo real via SSE (protegido)
router.get('/logs', authMiddleware, async (req, res) => {
  // Configura SSE
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')

  // Envia logs recentes primeiro
  try {
    const recentLogsResult = await query(`
      SELECT level, message, metadata, created_at
      FROM system_logs
      ORDER BY created_at DESC
      LIMIT 50
    `)

    // Envia logs recentes em ordem cronológica
    const recentLogs = recentLogsResult.rows.reverse()
    recentLogs.forEach(log => {
      res.write(`data: ${JSON.stringify(log)}\n\n`)
    })
  } catch (error) {
    console.error('Erro ao buscar logs recentes:', error)
  }

  // Adiciona cliente à lista de SSE
  addSSEClient(res)

  // Mantém conexão viva
  const keepAlive = setInterval(() => {
    res.write(': keepalive\n\n')
  }, 30000)

  req.on('close', () => {
    clearInterval(keepAlive)
  })
})

// Lista logs com paginação (protegido)
router.get('/logs/list', authMiddleware, async (req, res) => {
  try {
    const {
      page = 1,
      per_page = 50,
      level
    } = req.query

    const offset = (parseInt(page) - 1) * parseInt(per_page)

    let whereClause = '1=1'
    const params = []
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
      [...params, parseInt(per_page), offset]
    )

    res.json({
      data: logsResult.rows,
      current_page: parseInt(page),
      per_page: parseInt(per_page),
      total,
      last_page: Math.ceil(total / parseInt(per_page))
    })
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar logs' })
  }
})

export default router
