import { Pool, QueryResult, QueryResultRow } from 'pg'

let pool: Pool | null = null

function isConfigured(): boolean {
  return !!(
    process.env.PEDIDOS_DB_HOST &&
    process.env.PEDIDOS_DB_NAME &&
    process.env.PEDIDOS_DB_USER &&
    process.env.PEDIDOS_DB_PASSWORD
  )
}

function getPool(): Pool {
  if (!isConfigured()) {
    throw new Error('Pedidos DB não configurado (PEDIDOS_DB_* ausente)')
  }

  if (!pool) {
    const host = process.env.PEDIDOS_DB_HOST!
    pool = new Pool({
      host,
      port: parseInt(process.env.PEDIDOS_DB_PORT || '5432'),
      database: process.env.PEDIDOS_DB_NAME,
      user: process.env.PEDIDOS_DB_USER,
      password: process.env.PEDIDOS_DB_PASSWORD,
      ssl:
        process.env.PEDIDOS_DB_SSL === 'true' ||
        (process.env.PEDIDOS_DB_SSL !== 'false' &&
          host !== 'localhost' &&
          host !== '127.0.0.1')
          ? { rejectUnauthorized: false }
          : false,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 15000,
      max: 3,
      options: '-c statement_timeout=15000',
    })

    pool.on('error', (err) => {
      console.error('❌ Erro no pool Pedidos (read-only):', err.message)
    })
  }

  return pool
}

export function isPedidosDbConfigured(): boolean {
  return isConfigured()
}

/** Apenas SELECT — uso exclusivo para cruzamento read-only. */
export async function pedidosQuery<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const trimmed = text.trim().toLowerCase()
  if (!trimmed.startsWith('select') && !trimmed.startsWith('with')) {
    throw new Error('Apenas consultas SELECT são permitidas no Pedidos DB')
  }
  return getPool().query<T>(text, params)
}

export async function testPedidosConnection(): Promise<boolean> {
  if (!isConfigured()) return false
  try {
    await pedidosQuery('SELECT 1 as ok')
    return true
  } catch (error: any) {
    console.error('❌ Falha ao conectar Pedidos DB:', error.message)
    return false
  }
}
