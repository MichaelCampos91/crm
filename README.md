# CRM - Sistema de Qualificação de Leads

Sistema completo de CRM para qualificação de leads, desenvolvido com Next.js 14 (App Router), React, Tailwind CSS e PostgreSQL.

## Estrutura do Projeto

```
crm/
├── app/
│   ├── api/          # Route Handlers (API)
│   ├── admin/        # Páginas administrativas
│   ├── login/        # Página de login
│   ├── quiz/         # Quiz público
│   └── layout.tsx     # Layout raiz
├── components/        # Componentes React
├── lib/              # Utilitários (database, auth, logger, api)
├── database/         # Schemas e seeds SQL
├── public/           # Arquivos estáticos
└── package.json      # Dependências unificadas
```

## Tecnologias

- **Framework**: Next.js 14 (App Router)
- **Frontend**: React 18, Tailwind CSS, shadcn/ui
- **Backend**: Next.js Route Handlers (API Routes)
- **Banco de Dados**: PostgreSQL
- **Autenticação**: JWT com httpOnly cookies
- **API de CEP**: ViaCEP (gratuita)

## Instalação

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar variáveis de ambiente

Criar arquivo `.env.local` na raiz do projeto:

```env
# Banco de Dados (CRM)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=crm_db
DB_USER=seu_usuario
DB_PASSWORD=sua_senha
DB_SSL=false

# Pedidos DB — SOMENTE LEITURA (cruzamento de conversão)
# Recomendado: usuário PostgreSQL com GRANT SELECT apenas em clients e orders
PEDIDOS_DB_HOST=localhost
PEDIDOS_DB_PORT=5432
PEDIDOS_DB_NAME=pedidos_db
PEDIDOS_DB_USER=crm_readonly
PEDIDOS_DB_PASSWORD=senha_readonly
PEDIDOS_DB_SSL=false

# Autenticação
JWT_SECRET=seu-secret-key-aqui-mude-em-producao

# Ambiente
NODE_ENV=development
```

### 3. Inicializar banco de dados

Execute o schema SQL no seu PostgreSQL:

```bash
# Via psql
psql -U seu_usuario -d crm_db -f database/schema.sql

# Ou via pgAdmin
# Abra o arquivo database/schema.sql e execute no pgAdmin
```

Em bancos já existentes, rode as migrations aditivas:

```bash
psql -U seu_usuario -d crm_db -f database/migrations/20260812_origem_acessos.sql
```

Execute o seed para criar o admin padrão:

```bash
psql -U seu_usuario -d crm_db -f database/seed_admin.sql
```

#### Usuário read-only no Pedidos (recomendado)

```sql
-- Conectado em pedidos_db
CREATE USER crm_readonly WITH PASSWORD 'senha_forte';
GRANT CONNECT ON DATABASE pedidos_db TO crm_readonly;
GRANT USAGE ON SCHEMA public TO crm_readonly;
GRANT SELECT ON TABLE clients, orders TO crm_readonly;
```

### 4. Iniciar servidor de desenvolvimento

```bash
npm run dev
```

O servidor estará disponível em `http://localhost:3000`

## Credenciais Padrão

Após executar o seed:

- **Email**: admin@crm.com
- **Senha**: admin123

## Funcionalidades

### Página Pública: /quiz

- Quiz step-by-step para qualificação de leads
- 7 etapas de coleta de informações
- Integração com WhatsApp
- Persistência em localStorage
- Detecção de leads recorrentes

### Página Admin: /admin/leads

- Listagem de todos os leads
- Filtros por data, busca e ordenação
- Paginação
- Links diretos para WhatsApp

### Página Admin: /admin/dashboard

- Métricas de leads (hoje, total, por data)
- Gráficos de distribuição por localização
- Status do sistema em tempo real
- Logs em tempo real via SSE

## Endpoints da API

### Públicos
- `GET /api/leads/check/[phone]` - Verifica se lead existe
- `POST /api/leads` - Cria/atualiza lead
- `POST /api/auth/login` - Login admin

### Protegidos (requer autenticação)
- `GET /api/leads` - Lista leads com filtros
- `GET /api/metrics/leads` - Métricas de leads
- `GET /api/metrics/locations` - Leads por localização
- `GET /api/system/status` - Status do sistema
- `GET /api/system/logs` - Logs via SSE
- `GET /api/system/logs/list` - Lista de logs paginada
- `GET /api/auth/me` - Dados do usuário autenticado

## Estrutura do Banco de Dados

### Tabela: leads
- id, phone, name, client_type, instagram, cep, city, state, party_theme, party_date, created_at, updated_at

### Tabela: admins
- id, email, password_hash, name, created_at

### Tabela: system_logs
- id, level, message, metadata, created_at

## Desenvolvimento

### Scripts disponíveis

- `npm run dev` - Inicia servidor de desenvolvimento
- `npm run build` - Build para produção
- `npm run start` - Inicia servidor de produção
- `npm run lint` - Executa linter

### Porta padrão
- **Desenvolvimento**: 3000 (Next.js)

## Produção

1. Configure variáveis de ambiente adequadas no `.env.local`
2. Altere `JWT_SECRET` para um valor seguro
3. Configure `DB_SSL=true` se usar banco remoto
4. Execute `npm run build`
5. Execute `npm start`

## Arquitetura

O projeto utiliza uma arquitetura monolítica Next.js, onde:

- **Frontend e Backend** estão no mesmo projeto Next.js
- **APIs** são implementadas como Route Handlers em `app/api/`
- **Banco de dados** é acessado via `lib/database.ts`
- **Autenticação** é gerenciada via JWT em cookies httpOnly
- **Logs** são salvos no banco e transmitidos via SSE para o dashboard
 