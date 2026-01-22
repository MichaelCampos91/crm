import pg from 'pg'
import dotenv from 'dotenv'

const { Pool } = pg
dotenv.config()

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  // SSL é necessário para conexões remotas (Cloud SQL, AWS RDS, etc.)
  // Se DB_SSL não estiver definido, tenta detectar automaticamente (se não for localhost)
  ssl: process.env.DB_SSL === 'true' || 
       (process.env.DB_SSL !== 'false' && process.env.DB_HOST !== 'localhost' && process.env.DB_HOST !== '127.0.0.1')
    ? { rejectUnauthorized: false } 
    : false
})

// Testar conexão ao inicializar
pool.on('connect', () => {
  console.log('✅ Conectado ao PostgreSQL')
})

pool.on('error', (err) => {
  console.error('❌ Erro inesperado no pool do PostgreSQL:', err)
})

export async function query(text, params) {
  const start = Date.now()
  try {
    const res = await pool.query(text, params)
    const duration = Date.now() - start
    if (process.env.NODE_ENV === 'development') {
      console.log('Executada query', { text, duration, rows: res.rowCount })
    }
    return res
  } catch (error) {
    console.error('Erro na query:', { text, error: error.message })
    throw error
  }
}

export function getDatabase() {
  return pool
}

// Função para testar conexão (opcional)
export async function testConnection() {
  try {
    const result = await query('SELECT NOW()')
    console.log('✅ Conexão com PostgreSQL testada com sucesso:', result.rows[0])
    return true
  } catch (error) {
    console.error('❌ Erro ao testar conexão:', error.message)
    return false
  }
}
