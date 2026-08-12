-- ============================================
-- Migration: origem, acessos do quiz, email
-- Aditiva e segura — sem DROP/TRUNCATE
-- ============================================

-- Colunas de origem e email em leads
ALTER TABLE leads ADD COLUMN IF NOT EXISTS origem_primeira VARCHAR(120);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS origem_atual VARCHAR(120);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS origem_touches INTEGER NOT NULL DEFAULT 1;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS email VARCHAR(255);

-- Histórico de origem (não alimenta relatórios agregados)
CREATE TABLE IF NOT EXISTS lead_origem_history (
    id BIGSERIAL PRIMARY KEY,
    lead_id BIGINT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    origem VARCHAR(120),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lead_origem_history_lead_id ON lead_origem_history(lead_id);
CREATE INDEX IF NOT EXISTS idx_lead_origem_history_created_at ON lead_origem_history(created_at);

-- Acessos do quiz (1 linha por session_key)
CREATE TABLE IF NOT EXISTS quiz_accesses (
    id BIGSERIAL PRIMARY KEY,
    session_key VARCHAR(64) NOT NULL UNIQUE,
    origem VARCHAR(120) NOT NULL DEFAULT 'sem_origem',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_quiz_accesses_origem ON quiz_accesses(origem);
CREATE INDEX IF NOT EXISTS idx_quiz_accesses_created_at ON quiz_accesses(created_at);

CREATE INDEX IF NOT EXISTS idx_leads_origem_primeira ON leads(origem_primeira);
CREATE INDEX IF NOT EXISTS idx_leads_origem_atual ON leads(origem_atual);
CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);
