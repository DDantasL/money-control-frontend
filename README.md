# Money Control — Frontend

Interface web para controle financeiro familiar compartilhado. Consome a API REST do backend para registrar despesas, acompanhar contribuições, gerenciar cartões e membros, definir limites de gasto e visualizar o dashboard mensal com saldos e sugestões de transferência.

## Sumário

- [Funcionalidades](#funcionalidades)
- [Stack](#stack)
- [Pré-requisitos](#pré-requisitos)
- [Configuração local](#configuração-local)
- [Scripts](#scripts)
- [Integração com a API](#integração-com-a-api)
- [Autenticação](#autenticação)
- [Navegação e telas](#navegação-e-telas)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Build e deploy](#build-e-deploy)
- [Produção](#produção)

## Funcionalidades

- **Login e setup inicial** — criação da primeira conta familiar ou login nas sessões seguintes
- **Dashboard mensal** — KPIs, gráficos por categoria e cartão, progresso dos limites, saldos entre membros e sugestões de transferência
- **Membros** — cadastro e edição das pessoas que participam das despesas
- **Cartões** — gestão de cartões vinculados a cada membro (ou ao caixa coletivo)
- **Transações** — registro de despesas com parcelamento, divisão entre membros (splits), pagamentos recorrentes e edição/exclusão com escopo
- **Contribuições** — orçamento mensal e contribuições recorrentes ao caixa familiar
- **Limites de gasto** — definição de tetos por categoria com acompanhamento no dashboard
- **Seletor de mês** — todas as telas operam sobre o mês selecionado (`YYYY-MM`)

## Stack

| Tecnologia | Uso |
|---|---|
| React 18 | Interface e componentes |
| TypeScript | Tipagem estática |
| Vite 6 | Bundler e servidor de desenvolvimento |
| Tailwind CSS | Estilização |
| Recharts | Gráficos do dashboard |
| Lucide React | Ícones |

## Pré-requisitos

- Node.js 18+ (recomendado: LTS)
- npm
- Backend do Money Control rodando (local ou publicado)

## Configuração local

Clone o repositório e entre na pasta do frontend:

```bash
cd frontend
```

Instale as dependências:

```bash
npm install
```

Suba o backend na porta `8000` (veja o README do backend).

Inicie o frontend:

```bash
npm run dev
```

Abra `http://localhost:5173`.

Na primeira execução, se o backend ainda não tiver contas cadastradas, a tela de login exibirá o fluxo de **setup** para criar a conta familiar.

## Scripts

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento com hot reload |
| `npm run build` | Verificação TypeScript + build de produção em `dist/` |
| `npm run preview` | Serve o build localmente para validar antes do deploy |

## Integração com a API

O frontend comunica-se com o backend usando **caminhos relativos**:

- Base: `/api/v1`
- Exemplo: `GET /api/v1/auth/status`

Todas as chamadas HTTP ficam centralizadas em `src/lib/api.ts`.

### Desenvolvimento

Em `vite.config.ts`, o Vite faz proxy de `/api` para `http://localhost:8000`:

```ts
server: {
  port: 5173,
  proxy: {
    "/api": {
      target: "http://localhost:8000",
      changeOrigin: true,
    },
  },
},
```

Assim, o navegador chama `http://localhost:5173/api/v1/...` e o Vite encaminha para o backend local, sem necessidade de configurar CORS em desenvolvimento.

### Produção

O build gera arquivos estáticos em `dist/`. Como o frontend usa URLs relativas, o host de produção precisa **encaminhar** as requisições da API para o backend:

| Source | Destination |
|---|---|
| `/api/v1/:path*` | `https://SEU_BACKEND_URL/api/v1/:path*` |

Sem esse rewrite/proxy, o navegador tentará buscar `/api/v1/...` no próprio host do frontend e as chamadas falharão.

> **Nota:** a URL do backend não fica no código-fonte. Configure o encaminhamento no painel do seu provedor de hospedagem (nginx, Caddy, Cloudflare, etc.).

### CORS

Se o navegador acessar o backend **diretamente** em outro domínio, configure `CORS_ORIGINS` no backend com a URL do frontend.

Com rewrite/proxy no host do frontend (recomendado), o navegador fala apenas com o domínio do frontend e problemas de CORS tendem a ser evitados.

## Autenticação

O fluxo segue o JWT do backend:

1. Ao carregar, verifica se existe token em `sessionStorage` (`money_control_token`)
2. Se existir, valida com `GET /api/v1/auth/me`
3. Se não houver token, consulta `GET /api/v1/auth/status`:
   - `setup_required: true` → exibe formulário de criação da primeira conta
   - `setup_required: false` → exibe formulário de login
4. Após login ou setup, o token é armazenado em `sessionStorage` e enviado como `Authorization: Bearer <token>` em todas as requisições

O token é descartado ao fechar a aba do navegador (`sessionStorage`).

## Navegação e telas

A aplicação usa navegação por abas (sem roteador de URL). O mês ativo é compartilhado via `MonthContext` e pode ser alterado no cabeçalho.

| Aba | Página | Descrição |
|---|---|---|
| Dashboard | `DashboardPage` | Visão geral do mês com gráficos e acertos |
| Membros | `MembersPage` | CRUD de membros da família |
| Cartões | `CardsPage` | CRUD de cartões de pagamento |
| Transações | `TransactionsPage` | Despesas, parcelas, splits e recorrentes |
| Contribuições | `BudgetsPage` | Orçamento mensal e contribuições recorrentes |
| Limites | `LimitsPage` | Tetos de gasto por categoria |

### Conceitos refletidos na interface

- **Família / Caixa** — o membro e cartão da família são tratados de forma especial; despesas no cartão coletivo não exigem splits manuais
- **Splits** — em cartões pessoais, a soma das partes deve igualar o valor total da transação
- **Parcelamento** — edição e exclusão permitem escopo: parcela única, futuras ou todas
- **Recorrentes** — pagamentos e contribuições fixas mensais com geração automática ao consultar o mês

## Estrutura do projeto

```
frontend/
├── src/
│   ├── components/
│   │   ├── dashboard/         # Gráficos, KPIs e listas do dashboard
│   │   ├── layout/            # Shell, cabeçalho e navegação
│   │   └── ui/                # Componentes reutilizáveis (botão, modal, etc.)
│   ├── constants/             # Categorias e cores dos gráficos
│   ├── context/               # Estado global (auth, mês, usuários, cartões)
│   ├── lib/
│   │   ├── api.ts             # Cliente HTTP da API
│   │   ├── family.ts          # Helpers do caixa familiar
│   │   ├── splits.ts          # Cálculo de divisão de despesas
│   │   └── utils.ts           # Formatação e utilitários
│   ├── pages/                 # Telas da aplicação
│   ├── types/                 # Tipos TypeScript (API e dashboard)
│   ├── App.tsx                # Composição e gate de autenticação
│   ├── main.tsx               # Ponto de entrada
│   └── index.css              # Estilos globais (Tailwind)
├── index.html
├── package.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── tsconfig.json
└── README.md
```

## Build e deploy

Gere o build de produção:

```bash
npm run build
```

O resultado fica em `dist/`. Publique esse diretório em qualquer host de arquivos estáticos.

Valide localmente antes de publicar:

```bash
npm run preview
```

> O `preview` serve apenas os arquivos estáticos. Para testar chamadas à API localmente, use `npm run dev` (que inclui o proxy) ou configure um proxy reverso apontando `/api` para o backend.

## Produção

Checklist mínimo:

1. Suba o **backend** primeiro e anote a URL pública
2. Configure o **rewrite/proxy** de `/api/v1/*` para o backend no host do frontend
3. Publique o conteúdo de `dist/`
4. No backend, ajuste `CORS_ORIGINS` com a URL do frontend (recomendado mesmo com proxy)
5. Acesse o frontend e faça login com a conta familiar

### O que não vai para o Git

O `.gitignore` exclui:

- `node_modules/` — dependências (reinstale com `npm install`)
- `dist/` — build gerado (recrie com `npm run build`)
- `*.tsbuildinfo` — cache do TypeScript
- `.env`, `.env.local`, `.env.*.local` — variáveis de ambiente locais

---

Parte do ecossistema **Money Control**. Este repositório contém apenas o frontend; o backend expõe a API em `/api/v1`.
