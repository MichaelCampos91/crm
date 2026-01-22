# CRM - Sistema de Qualificação de Leads

Sistema completo de CRM para qualificação de leads, desenvolvido com Next.js, React, Tailwind CSS e Node.js.

## Estrutura do Projeto

```
crm/
├── frontend/          # Next.js + React + Tailwind
├── backend/          # Node.js + Express + SQLite
└── README.md
```

## Tecnologias

- **Frontend**: Next.js 14, React 18, Tailwind CSS, shadcn/ui
- **Backend**: Node.js, Express, SQLite
- **Autenticação**: JWT com httpOnly cookies
- **API de CEP**: ViaCEP (gratuita)

## Instalação

### Backend

```bash
cd backend
npm install
```

Criar arquivo `.env`:
```
PORT=3001
JWT_SECRET=seu-secret-key-aqui
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
```

Inicializar banco de dados:
```bash
npm run db:migrate
npm run db:seed
```

Iniciar servidor:
```bash
npm run dev
```

### Frontend

```bash
cd frontend
npm install
```

Iniciar servidor de desenvolvimento:
```bash
npm run dev
```

## Credenciais Padrão

Após executar `npm run db:seed` no backend:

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
- `GET /api/leads/check/:phone` - Verifica se lead existe
- `POST /api/leads` - Cria/atualiza lead
- `POST /api/auth/login` - Login admin

### Protegidos (requer autenticação)
- `GET /api/leads` - Lista leads com filtros
- `GET /api/metrics/leads` - Métricas de leads
- `GET /api/metrics/locations` - Leads por localização
- `GET /api/system/status` - Status do sistema
- `GET /api/system/logs` - Logs via SSE
- `GET /api/auth/me` - Dados do usuário autenticado

## Estrutura do Banco de Dados

### Tabela: leads
- id, phone, name, client_type, instagram, cep, city, state, party_theme, party_date, created_at, updated_at

### Tabela: admins
- id, email, password_hash, name, created_at

### Tabela: system_logs
- id, level, message, metadata, created_at

## Desenvolvimento

### Backend
- Porta padrão: 3001
- Banco de dados: SQLite (arquivo `crm.db` na pasta `backend/src/database/`)

### Frontend
- Porta padrão: 3000
- Proxy de API configurado em `next.config.js`

## Produção

1. Configure variáveis de ambiente adequadas
2. Altere `JWT_SECRET` para um valor seguro
3. Configure `FRONTEND_URL` com a URL de produção
4. Execute `npm run build` no frontend
5. Execute `npm start` no backend
