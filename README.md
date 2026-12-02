# CRM SaaS — gestão de clientes multi-tenant

[![CI](https://github.com/SEU-USUARIO/crm-saas/actions/workflows/ci.yml/badge.svg)](https://github.com/SEU-USUARIO/crm-saas/actions/workflows/ci.yml)

Aplicação SaaS onde **várias empresas (tenants)** usam o mesmo sistema para gerenciar seus clientes, com **dados totalmente isolados** entre elas, **permissões por perfil**, **limites por plano** e **assinatura paga via Stripe** (modo teste).

> Projeto de portfólio. O foco é mostrar as decisões que um SaaS real exige: isolamento de dados, autorização, cobrança e infraestrutura reproduzível.

<!-- Adicione prints em docs/ e referencie aqui:
![Clientes](docs/clientes.png) -->

## O que o projeto demonstra

| Tema | Como foi resolvido |
| --- | --- |
| **Multi-tenancy** | Banco compartilhado, coluna `tenantId` em toda tabela de negócio. O `tenantId` vem **do JWT/banco, nunca do corpo da requisição**, e entra em todo `where` |
| **Autenticação** | Cadastro cria empresa + usuário OWNER; login com bcrypt e JWT; rate limit nas rotas de auth |
| **Autorização (RBAC)** | Papéis `OWNER`, `ADMIN`, `MEMBER` aplicados com `RolesGuard` + decorator `@Roles()` |
| **Planos e limites** | `FREE` (10 clientes, 3 usuários) e `PRO`; ao estourar o limite a API responde `402 Payment Required` |
| **Cobrança** | Stripe Checkout (assinatura), Customer Portal e **webhook com assinatura validada** que atualiza o plano |
| **Modelagem** | PostgreSQL via Prisma, migrations versionadas, índices compostos `(tenantId, …)` |
| **Qualidade** | Validação de DTOs, Swagger, testes unitários, CI no GitHub Actions |
| **Infra** | Docker Compose (db + API + web), Dockerfiles multi-stage, healthcheck |

## Arquitetura

```
┌──────────────┐   JWT    ┌────────────────────────────┐        ┌────────────┐
│  Next.js 14  │ ───────▶ │  NestJS API                │ ─────▶ │ PostgreSQL │
│  (App Router)│          │  Guards: JWT → Roles       │ Prisma │            │
└──────────────┘          │  Módulos: auth, team,      │        └────────────┘
                          │  customers, billing        │
                          └─────────────┬──────────────┘
                                        │ webhook (assinado)
                                   ┌────▼────┐
                                   │ Stripe  │
                                   └─────────┘
```

### Como o isolamento entre empresas funciona

1. O login gera um JWT com o id do usuário.
2. A cada requisição, o `JwtStrategy` relê o usuário no banco e anexa `tenantId` e `role` em `req.user`.
3. Os controllers passam `user.tenantId` para os services; **o body nunca define tenant** (o `ValidationPipe` com `whitelist` descarta campos extras).
4. Todo acesso por id usa `where: { id, tenantId }`. Se o registro for de outra empresa, a resposta é **404**, igual a "não existe" (não vaza que o id existe).

Ler o usuário do banco a cada requisição custa uma query, mas faz com que remover alguém da equipe ou mudar seu papel tenha efeito imediato, sem esperar o token expirar.

### Permissões

| Ação | OWNER | ADMIN | MEMBER |
| --- | :-: | :-: | :-: |
| Ver / criar / editar clientes | ✅ | ✅ | ✅ |
| Remover clientes | ✅ | ✅ | ❌ |
| Ver equipe | ✅ | ✅ | ✅ |
| Adicionar membros | ✅ | ✅ (só MEMBER) | ❌ |
| Criar admins / alterar papéis | ✅ | ❌ | ❌ |
| Remover membros | ✅ | ✅ (só MEMBER) | ❌ |
| Upgrade / gerenciar assinatura | ✅ | ❌ | ❌ |

## Rodando com Docker (recomendado)

Pré-requisitos: Docker e Docker Compose.

```bash
git clone https://github.com/SEU-USUARIO/crm-saas.git
cd crm-saas
docker compose up --build
```

Em outro terminal, popule dados de demonstração (2 empresas distintas):

```bash
docker compose exec backend npx prisma db seed
```

- Web: http://localhost:3000
- API: http://localhost:4000 · Swagger: http://localhost:4000/docs
- Login de exemplo: `MarkShizuka@gmail.com` / `senha12345` (empresa Acme, plano PRO, 14 clientes) e `gustavo@gmail.com` / `senha12345` (empresa Globex, plano FREE, 9 clientes). Entre com cada uma e veja que os clientes são diferentes.
- Dica de demo: na Globex (plano gratuito, limite de 10 clientes), cadastre 2 clientes e veja a tela de upgrade aparecer no 11º.
- O seed pode ser rodado de novo a qualquer momento: ele recria as duas empresas de demonstração do zero.

Por padrão `BILLING_MOCK=true`: o botão "Fazer upgrade" simula o pagamento, para quem clonar o repositório conseguir testar sem conta no Stripe.

## Rodando sem Docker para a API/Web

```bash
# 1) banco
docker compose up -d db

# 2) API
cd backend
cp .env.example .env
npm install
npx prisma migrate deploy
npx prisma db seed        # opcional
npm run start:dev         # http://localhost:4000

# 3) Web (outro terminal)
cd frontend
cp .env.example .env.local
npm install
npm run dev               # http://localhost:3000
```

## Stripe de verdade (modo teste)

1. No [dashboard do Stripe](https://dashboard.stripe.com/test/products) (modo teste), crie um produto com preço recorrente e copie o `price_...`.
2. Preencha no `.env` da raiz (ou em `backend/.env`):
   ```
   BILLING_MOCK=false
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_PRICE_ID=price_...
   ```
3. Encaminhe os webhooks para a API local com o [Stripe CLI](https://stripe.com/docs/stripe-cli):
   ```bash
   stripe listen --forward-to localhost:4000/billing/webhook
   ```
   Copie o `whsec_...` exibido para `STRIPE_WEBHOOK_SECRET` e reinicie a API.
4. Em **Plano**, clique em *Fazer upgrade* e pague com o cartão `4242 4242 4242 4242`.

Eventos tratados: `checkout.session.completed` (ativa PRO), `customer.subscription.updated` e `customer.subscription.deleted` (mantêm o plano em sincronia, inclusive em cancelamento). Os handlers só gravam o **estado final**, então reentregas do mesmo evento são seguras (idempotentes).

> ⚠️ `BILLING_MOCK=true` é só para demo. Nunca habilite em produção.

## Endpoints principais

| Método | Rota | Acesso |
| --- | --- | --- |
| POST | `/auth/register` · `/auth/login` | público |
| GET | `/auth/me` | autenticado |
| GET / POST | `/customers` | autenticado |
| GET / PATCH | `/customers/:id` | autenticado |
| DELETE | `/customers/:id` | OWNER, ADMIN |
| GET | `/team` | autenticado |
| POST | `/team` | OWNER, ADMIN |
| PATCH | `/team/:id/role` | OWNER |
| DELETE | `/team/:id` | OWNER, ADMIN |
| POST | `/billing/checkout` · `/billing/portal` · `/billing/cancel` | OWNER |
| POST | `/billing/webhook` | Stripe (assinatura) |
| GET | `/health` | público |

`GET /customers` aceita `page`, `limit`, `search` e `status`.

## Testes

```bash
cd backend
npm test
```

Cobrem as regras de plano (limites), o `RolesGuard` e a geração de slugs. O CI roda testes e build do backend e o build (com checagem de tipos) do frontend.

## Decisões e trade-offs

- **Banco compartilhado com `tenantId`** em vez de um schema/banco por tenant: mais simples de operar e migrar, e escala bem para muitos tenants pequenos. Em troca, o isolamento depende de a aplicação sempre filtrar por tenant (por isso a regra está centralizada nos services).
- **Token JWT de 1 dia em `localStorage`**: simples para o escopo, mas exposto a XSS. Em produção eu usaria cookie `httpOnly` + `SameSite` e refresh token.
- **Limite de plano com `count` + `create`**: não é atômico; sob concorrência alta o limite pode ser excedido em 1–2 registros. Para limite estrito, usaria transação `Serializable` ou um contador com lock.
- **Convite de membros sem e-mail**: quem convida define a senha inicial. Em produção seria um link de convite com token de uso único.
- **O Stripe é a fonte da verdade do plano**: a aplicação nunca confia no redirecionamento do navegador (`?status=success`), só no webhook assinado.

## Próximos passos

- Row Level Security no PostgreSQL como segunda camada de isolamento
- Convites por e-mail, recuperação de senha e verificação de e-mail
- Testes e2e (Supertest) cobrindo o isolamento entre tenants
- Auditoria (quem alterou o quê) e exportação de dados em CSV
- Observabilidade: logs estruturados e métricas

## Stack

Next.js 14 · React 18 · TypeScript · NestJS 10 · Prisma · PostgreSQL 16 · Stripe · Docker · GitHub Actions
