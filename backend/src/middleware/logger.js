import { query } from '../database/init.js'

// Armazena os clientes SSE conectados
const sseClients = new Set()

export function addSSEClient(res) {
  sseClients.add(res)
  res.on('close', () => sseClients.delete(res))
}

export function broadcastLog(log) {
  const data = JSON.stringify(log)
  sseClients.forEach(client => {
    client.write(`data: ${data}\n\n`)
  })
}

export async function saveLog(level, message, metadata = null) {
  try {
    await query(
      `INSERT INTO system_logs (level, message, metadata)
       VALUES ($1, $2, $3)`,
      [level, message, metadata ? JSON.stringify(metadata) : null]
    )

    const log = {
      level,
      message,
      metadata,
      created_at: new Date().toISOString()
    }

    // Broadcast para clientes SSE
    broadcastLog(log)

    return log
  } catch (error) {
    console.error('Erro ao salvar log:', error)
  }
}

export function logger(req, res, next) {
  const start = Date.now()

  res.on('finish', async () => {
    const duration = Date.now() - start
    const logLevel = res.statusCode >= 400 ? 'error' : 'info'
    
    // Não logar health checks e logs SSE para evitar spam
    if (req.path !== '/api/health' && req.path !== '/api/system/logs') {
      await saveLog(logLevel, `${req.method} ${req.path}`, {
        statusCode: res.statusCode,
        duration: `${duration}ms`,
        ip: req.ip
      })
    }
  })

  next()
}
