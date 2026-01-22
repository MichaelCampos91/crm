import { query } from './database'

// Armazena os clientes SSE conectados
const sseClients = new Set<{ write: (data: string) => void; end?: () => void }>()

export function addSSEClient(res: { write: (data: string) => void; end?: () => void }) {
  sseClients.add(res)
}

export function removeSSEClient(res: { write: (data: string) => void; end?: () => void }) {
  sseClients.delete(res)
}

export function broadcastLog(log: any) {
  const data = JSON.stringify(log)
  sseClients.forEach(client => {
    try {
      client.write(`data: ${data}\n\n`)
    } catch (error) {
      // Cliente desconectado, remove da lista
      removeSSEClient(client)
    }
  })
}

export async function saveLog(level: string, message: string, metadata: any = null) {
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
  } catch (error: any) {
    console.error('Erro ao salvar log:', error)
    throw error
  }
}
