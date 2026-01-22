-- ============================================
-- Seed Admin - PostgreSQL
-- ============================================
-- Este arquivo contém o INSERT do admin padrão
-- IMPORTANTE: Substitua o password_hash pelo hash real gerado via bcrypt
-- ============================================

-- Para gerar o hash da senha, execute no Node.js:
-- const bcrypt = require('bcryptjs');
-- const hash = await bcrypt.hash('admin123', 10);
-- console.log(hash);

-- Admin padrão
-- Email: admin@crm.com
-- Senha: admin123
-- 
-- Substitua 'SEU_HASH_BCRYPT_AQUI' pelo hash gerado acima
INSERT INTO admins (email, password_hash, name)
VALUES ('admin@crm.com', 'SEU_HASH_BCRYPT_AQUI', 'Administrador')
ON CONFLICT (email) DO UPDATE SET
    password_hash = EXCLUDED.password_hash,
    name = EXCLUDED.name;
