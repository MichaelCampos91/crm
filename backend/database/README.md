# Scripts SQL para PostgreSQL

Este diretório contém os scripts SQL para criar e popular o banco de dados PostgreSQL.

## Arquivos

- **schema.sql**: Script completo para criar todas as tabelas, índices e triggers
- **seed_admin.sql**: Script para inserir o admin padrão (requer hash bcrypt)

## Como usar no pgAdmin

### 1. Criar o banco de dados

No pgAdmin:
1. Clique com botão direito em "Databases"
2. Selecione "Create" > "Database"
3. Nome: `crm_db`
4. Clique em "Save"

### 2. Executar o schema.sql

1. Abra o arquivo `schema.sql` no pgAdmin
2. Selecione o banco `crm_db` no painel esquerdo
3. Clique em "Execute" (F5) ou use o botão de play

Isso criará:
- Todas as tabelas (leads, admins, system_logs)
- Todos os índices
- Trigger para atualizar `updated_at` automaticamente
- Dados de exemplo de leads

### 3. Gerar hash do admin e executar seed_admin.sql

O admin precisa de um hash bcrypt. Para gerar:

**Opção 1: Via Node.js**
```bash
cd backend
node -e "const bcrypt = require('bcryptjs'); bcrypt.hash('admin123', 10).then(h => console.log(h))"
```

**Opção 2: Via script**
```bash
cd backend
node -e "const bcrypt = require('bcryptjs'); (async () => { const hash = await bcrypt.hash('admin123', 10); console.log(hash); })()"
```

Depois:
1. Copie o hash gerado
2. Abra `seed_admin.sql`
3. Substitua `SEU_HASH_BCRYPT_AQUI` pelo hash
4. Execute no pgAdmin

## Credenciais padrão

- **Email**: admin@crm.com
- **Senha**: admin123

## Diferenças do SQLite

- `INTEGER PRIMARY KEY AUTOINCREMENT` → `BIGSERIAL PRIMARY KEY`
- `DATETIME` → `TIMESTAMP`
- `INSERT OR REPLACE` → `INSERT ... ON CONFLICT DO UPDATE`
- `INSERT OR IGNORE` → `INSERT ... ON CONFLICT DO NOTHING`
- Trigger automático para `updated_at` (não existe no SQLite)

## Verificação

Após executar, verifique se tudo foi criado:

```sql
-- Ver tabelas
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public';

-- Ver índices
SELECT indexname, tablename 
FROM pg_indexes 
WHERE schemaname = 'public';

-- Verificar admin
SELECT id, email, name, created_at FROM admins;

-- Verificar leads
SELECT COUNT(*) FROM leads;
```
