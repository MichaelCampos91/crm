-- ============================================
-- CRM Database Schema - PostgreSQL
-- ============================================
-- Execute este script no pgAdmin ou via psql
-- ============================================

-- ============================================
-- INSTRUÇÕES ANTES DE EXECUTAR:
-- ============================================
-- 1. Crie o banco de dados manualmente no pgAdmin:
--    - Clique com botão direito em "Databases"
--    - Selecione "Create" > "Database"
--    - Nome: crm_db
--    - Clique em "Save"
--
-- 2. OU execute via psql (conectado ao postgres):
-- CREATE DATABASE crm_db;
--
-- 3. Depois, selecione o banco crm_db no pgAdmin antes de executar este script
-- ============================================

-- ============================================
-- Tabela: leads
-- ============================================
CREATE TABLE IF NOT EXISTS leads (
    id BIGSERIAL PRIMARY KEY,
    phone VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    client_type VARCHAR(50) NOT NULL,
    instagram VARCHAR(100),
    cep VARCHAR(10),
    city VARCHAR(100),
    state VARCHAR(2),
    party_theme VARCHAR(255),
    party_date DATE,
    origem_primeira VARCHAR(120),
    origem_atual VARCHAR(120),
    origem_touches INTEGER NOT NULL DEFAULT 1,
    email VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Histórico de origem (auditoria; não alimenta relatórios agregados)
CREATE TABLE IF NOT EXISTS lead_origem_history (
    id BIGSERIAL PRIMARY KEY,
    lead_id BIGINT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    origem VARCHAR(120),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Acessos do quiz (1 linha por session_key)
CREATE TABLE IF NOT EXISTS quiz_accesses (
    id BIGSERIAL PRIMARY KEY,
    session_key VARCHAR(64) NOT NULL UNIQUE,
    origem VARCHAR(120) NOT NULL DEFAULT 'sem_origem',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- Tabela: admins
-- ============================================
CREATE TABLE IF NOT EXISTS admins (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- Tabela: system_logs
-- ============================================
CREATE TABLE IF NOT EXISTS system_logs (
    id BIGSERIAL PRIMARY KEY,
    level VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    metadata TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- Índices para performance
-- ============================================
CREATE INDEX IF NOT EXISTS idx_leads_phone ON leads(phone);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at);
CREATE INDEX IF NOT EXISTS idx_leads_city ON leads(city);
CREATE INDEX IF NOT EXISTS idx_leads_state ON leads(state);
CREATE INDEX IF NOT EXISTS idx_leads_origem_primeira ON leads(origem_primeira);
CREATE INDEX IF NOT EXISTS idx_leads_origem_atual ON leads(origem_atual);
CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);
CREATE INDEX IF NOT EXISTS idx_lead_origem_history_lead_id ON lead_origem_history(lead_id);
CREATE INDEX IF NOT EXISTS idx_quiz_accesses_origem ON quiz_accesses(origem);
CREATE INDEX IF NOT EXISTS idx_quiz_accesses_created_at ON quiz_accesses(created_at);
CREATE INDEX IF NOT EXISTS idx_system_logs_created_at ON system_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_system_logs_level ON system_logs(level);

-- ============================================
-- Trigger para atualizar updated_at automaticamente
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Aplicar trigger na tabela leads
DROP TRIGGER IF EXISTS update_leads_updated_at ON leads;
CREATE TRIGGER update_leads_updated_at
    BEFORE UPDATE ON leads
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Dados iniciais (Seed)
-- ============================================

-- Admin padrão (senha: admin123)
-- NOTA: A senha precisa ser gerada com bcrypt antes de inserir
-- Execute o seed via Node.js ou gere o hash manualmente
-- Exemplo de hash para 'admin123': $2a$10$rOzJqKqKqKqKqKqKqKqKqO (apenas exemplo, gere o seu)

-- Inserir admin (substitua o password_hash pelo hash real gerado)
-- INSERT INTO admins (email, password_hash, name)
-- VALUES ('admin@crm.com', '$2a$10$SEU_HASH_AQUI', 'Administrador')
-- ON CONFLICT (email) DO UPDATE SET
--     password_hash = EXCLUDED.password_hash,
--     name = EXCLUDED.name;

-- Leads de exemplo (opcional)
INSERT INTO leads (phone, name, client_type, instagram, cep, city, state, party_theme, party_date)
VALUES 
    ('5518999999999', 'Maria Silva', 'decoradora_profissional', 'mariasilva_decor', '16010000', 'Araçatuba', 'SP', 'Frozen', '2026-02-15'),
    ('5518988888888', 'João Santos', 'pegue_monte', 'joaofestas', '16020000', 'Birigui', 'SP', 'Safari', '2026-03-10'),
    ('5518977777777', 'Ana Costa', 'propria_decoracao', NULL, '16400000', 'Lins', 'SP', 'Minnie', '2026-01-25')
ON CONFLICT (phone) DO NOTHING;

-- ============================================
-- Verificação
-- ============================================
-- Verificar tabelas criadas
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- Verificar índices criados
SELECT indexname, tablename 
FROM pg_indexes 
WHERE schemaname = 'public'
ORDER BY tablename, indexname;
