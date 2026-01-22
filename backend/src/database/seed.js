import bcrypt from 'bcryptjs'
import { query } from './init.js'

async function seed() {
  // Criar admin padrão
  const adminEmail = 'admin@lojacenario.com.br'
  const adminPassword = 'admin123'
  const passwordHash = await bcrypt.hash(adminPassword, 10)

  try {
    await query(
      `INSERT INTO admins (email, password_hash, name)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         name = EXCLUDED.name`,
      [adminEmail, passwordHash, 'Administrador']
    )
    console.log('✅ Admin criado com sucesso!')
    console.log(`   Email: ${adminEmail}`)
    console.log(`   Senha: ${adminPassword}`)
  } catch (error) {
    console.error('Erro ao criar admin:', error.message)
  }

  // Criar alguns leads de exemplo
  const leads = [
    {
      phone: '5518999999999',
      name: 'Maria Silva',
      client_type: 'decoradora_profissional',
      instagram: 'mariasilva_decor',
      cep: '16010000',
      city: 'Araçatuba',
      state: 'SP',
      party_theme: 'Frozen',
      party_date: '2026-02-15'
    },
    {
      phone: '5518988888888',
      name: 'João Santos',
      client_type: 'pegue_monte',
      instagram: 'joaofestas',
      cep: '16020000',
      city: 'Birigui',
      state: 'SP',
      party_theme: 'Safari',
      party_date: '2026-03-10'
    },
    {
      phone: '5518977777777',
      name: 'Ana Costa',
      client_type: 'propria_decoracao',
      instagram: null,
      cep: '16400000',
      city: 'Lins',
      state: 'SP',
      party_theme: 'Minnie',
      party_date: '2026-01-25'
    }
  ]

  for (const lead of leads) {
    try {
      await query(
        `INSERT INTO leads (phone, name, client_type, instagram, cep, city, state, party_theme, party_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (phone) DO NOTHING`,
        [
          lead.phone,
          lead.name,
          lead.client_type,
          lead.instagram,
          lead.cep,
          lead.city,
          lead.state,
          lead.party_theme,
          lead.party_date
        ]
      )
    } catch (error) {
      console.error(`Erro ao inserir lead ${lead.name}:`, error.message)
    }
  }

  console.log('✅ Leads de exemplo criados!')
}

seed().catch(console.error)
