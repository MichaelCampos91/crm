import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query } from '../database/init.js'
import { generateToken, authMiddleware } from '../middleware/auth.js'
import { saveLog } from '../middleware/logger.js'

const router = Router()

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ error: 'Email e senha são obrigatórios' })
    }

    const result = await query('SELECT * FROM admins WHERE email = $1', [email])
    const admin = result.rows[0]

    if (!admin) {
      await saveLog('warning', 'Tentativa de login com email inválido', { email })
      return res.status(401).json({ error: 'Credenciais inválidas' })
    }

    const isValidPassword = await bcrypt.compare(password, admin.password_hash)

    if (!isValidPassword) {
      await saveLog('warning', 'Tentativa de login com senha inválida', { email })
      return res.status(401).json({ error: 'Credenciais inválidas' })
    }

    const token = generateToken({ id: admin.id, email: admin.email })

    // Define cookie httpOnly
    res.cookie('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 dias
    })

    await saveLog('info', 'Login realizado com sucesso', { email })

    res.json({
      success: true,
      user: {
        id: admin.id,
        email: admin.email,
        name: admin.name
      },
      token
    })
  } catch (error) {
    await saveLog('error', 'Erro no login', { error: error.message })
    res.status(500).json({ error: 'Erro ao realizar login' })
  }
})

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('auth_token')
  res.json({ success: true })
})

// Verifica autenticação
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const result = await query('SELECT id, email, name FROM admins WHERE id = $1', [req.user.id])
    const admin = result.rows[0]

    if (!admin) {
      return res.status(404).json({ error: 'Usuário não encontrado' })
    }

    res.json({ user: admin })
  } catch (error) {
    res.status(500).json({ error: 'Erro ao verificar autenticação' })
  }
})

export default router
