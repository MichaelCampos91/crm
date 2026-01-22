import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import dotenv from 'dotenv'
import { testConnection } from './database/init.js'
import { logger } from './middleware/logger.js'
import leadsRoutes from './routes/leads.js'
import authRoutes from './routes/auth.js'
import metricsRoutes from './routes/metrics.js'
import systemRoutes from './routes/system.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}))
app.use(express.json())
app.use(cookieParser())
app.use(logger)

// Testa conexão com o banco de dados
testConnection()

// Rotas
app.use('/api/leads', leadsRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/metrics', metricsRoutes)
app.use('/api/system', systemRoutes)

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack)
  res.status(500).json({ error: 'Erro interno do servidor' })
})

app.listen(PORT, () => {
  console.log(`🚀 Backend CRM rodando na porta ${PORT}`)
})
