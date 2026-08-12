import { Pool } from 'pg'

let pool: Pool | null = null

function getPool(): Pool {
  if (pool) return pool

  if (!process.env.DB_HOST || !process.env.DB_NAME || !process.env.DB_USER || !process.env.DB_PASSWORD) {
    throw new Error(
      'Variáveis de ambiente do banco não definidas (DB_HOST, DB_NAME, DB_USER, DB_PASSWORD)'
    )
  }

  const host = process.env.DB_HOST
  pool = new Pool({
    host,
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl:
      process.env.DB_SSL === 'true' ||
      (process.env.DB_SSL !== 'false' && host !== 'localhost' && host !== '127.0.0.1')
        ? { rejectUnauthorized: false }
        : false,
    connectionTimeoutMillis: 30000,
    idleTimeoutMillis: 30000,
    max: 10,
  })

  pool.on('connect', () => {
    console.log('✅ Conectado ao PostgreSQL')
  })

  pool.on('error', (err) => {
    console.error('❌ Erro inesperado no pool do PostgreSQL:', err)
  })

  return pool
}

export async function query(text: string, params?: any[]) {
  const start = Date.now()
  try {
    const res = await getPool().query(text, params)
    const duration = Date.now() - start
    if (process.env.NODE_ENV === 'development') {
      console.log('Executada query', { text, duration, rows: res.rowCount })
    }
    return res
  } catch (error: any) {
    console.error('Erro na query:', { text, error: error.message })
    throw error
  }
}

export function getDatabase() {
  return getPool()
}

export async function testConnection(): Promise<boolean> {
  try {
    const result = await query('SELECT NOW()')
    console.log('✅ Conexão com PostgreSQL testada com sucesso:', result.rows[0])
    return true
  } catch (error: any) {
    console.error('❌ Erro ao testar conexão:', error.message)
    return false
  }
}
