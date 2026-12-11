# FinManager — PWA com login, convites por email e sync

PWA de gestão financeira familiar com:

- Login por **email + senha** ou **magic link** (link mágico no email).
- **Convites por email** para entrar em uma família (recebe link, clica, entra).
- **Múltiplas famílias** por usuário (papéis: owner / admin / member).
- **SQLite local em cada dispositivo** (via `sql.js`) — todo o app continua rápido e funciona offline.
- **Sync com Turso** (libSQL distribuído) para que todos os membros da família vejam os mesmos dados em qualquer dispositivo.
- Conflict resolution: **last-write-wins** por `updated_at`, com soft-delete.
- Funcionalidades clássicas: despesas, renda, categorias, transferências, divisão de despesas (igual ou %), filtros por membro/data/etiqueta.
- **Gamificação familiar:** perfil do membro (`adult` / `teen` / `child` — membros já existentes fazem backfill para `adult`), streak, XP/FinCoins, placar mensal (1 ponto por dia com registro; zera no dia 1 e o top 1 do mês anterior ganha 10 moedas), recompensas cosméticas, metas, missões e desafio coop.

- **Orçamento Pessoal** (menu lateral): cada membro informa quanto ganha por mês e define o percentual para categorias de despesa (ex.: 50% casa, 30% alimentação, 10% diversão em família, 10% investimentos). É **particular** (só o usuário que criou vê; fica vinculado a ele no banco e o servidor nem entrega aos outros) ou **compartilhado com a família** (os outros veem, só o dono edita). Fechou o mês com **todas** as categorias dentro do limite (e com ao menos uma despesa lançada) → **+30 moedas** no dia 1º do mês seguinte.

## Stack

- **Frontend:** PWA estática (HTML + CSS + JS), `sql.js` (WebAssembly) para SQLite local, IndexedDB para persistir o `.db` por família, Service Worker para offline.
- **Backend:** Vercel Serverless Functions em `/api/**.mjs` (Node 18+, ESM).
- **Banco em nuvem:** [Turso](https://turso.tech) (libSQL/SQLite distribuído).
- **Email:** Gmail SMTP (`SMTP_*`) ou [Resend](https://resend.com). Sem nenhum dos dois, emails caem como dry-run no log do servidor.
- **Auth:** sessão via cookie HttpOnly (`fm_session`), bcrypt para senhas, tokens aleatórios para magic-links e convites.

## Pré-requisitos

- Node.js 18+
- Conta no Vercel (deploy)
- Conta no Turso (banco)
- Conta no Resend (emails) — opcional em dev

## Setup do banco (Turso)

1. Crie uma conta em https://turso.tech e instale a CLI:
   ```
   curl -sSfL https://get.tur.so/install.sh | bash
   turso auth signup
   ```
2. Crie o banco:
   ```
   turso db create finmanager
   turso db show finmanager --url
   turso db tokens create finmanager
   ```
3. Copie a URL e o token e cole em `.env.local` (ver `.env.example`).
4. Aplique o schema (uma vez):
   ```
   npm install
   npm run migrate
   ```

## Configurar email (Gmail SMTP ou Resend)

### Opção A — Gmail SMTP

1. Na conta Google: **Segurança → Verificação em 2 etapas** (obrigatória).
2. **Segurança → Senhas de app** → gerar uma senha para Email/Outro.
3. Em `.env.local`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=seuemail@gmail.com
   SMTP_PASS=xxxx xxxx xxxx xxxx
   EMAIL_FROM=FIN <seuemail@gmail.com>
   ```
   Use a **senha de app** (16 caracteres), não a senha normal do Gmail.

### Opção B — Resend

1. Conta grátis em https://resend.com.
2. Gere uma **API Key** e (opcional) verifique seu domínio.
3. Em `.env.local`:
   ```
   RESEND_API_KEY=re_xxx
   RESEND_FROM=FIN <noreply@seudominio.com>
   ```

## Variáveis de ambiente

Veja `.env.example`:

| Var                 | O que é                                                                 |
|---------------------|-------------------------------------------------------------------------|
| `TURSO_DATABASE_URL`| URL do banco Turso (`libsql://...`).                                    |
| `TURSO_AUTH_TOKEN`  | Token de auth do Turso.                                                 |
| `SMTP_HOST/PORT/USER/PASS` | Gmail SMTP (`smtp.gmail.com` / `587`). Preferido se configurado. |
| `EMAIL_FROM`        | Remetente (ex.: `FIN <seuemail@gmail.com>`).                            |
| `RESEND_API_KEY`    | (Alternativa) API key do Resend.                                       |
| `RESEND_FROM`       | (Alternativa) Remetente Resend.                                        |
| `APP_URL`           | URL pública (`http://localhost:3000` em dev; `https://...` em prod).    |
| `SESSION_COOKIE`    | (opcional) nome do cookie de sessão. Padrão `fm_session`.               |

## Rodar localmente

Use a CLI do Vercel para subir frontend + funções juntos.

```bash
npm install
npm i -g vercel
cp .env.example .env.local      # edite com seus valores
npm run migrate                 # aplica o schema no Turso

vercel link                     # vincula a um projeto Vercel (ou cria)
vercel dev                      # sobe em http://localhost:3000
```

> **Sem chave do Resend?** Os emails de magic-link e convite são impressos no console — copie e cole o link no navegador.

Acesse http://localhost:3000:

1. Crie uma conta (aba **Criar conta**) — vira owner da família.
2. Vá em **Menu → Famílias** → digite o email de outro membro → **CONVIDAR**.
3. O outro membro recebe (ou no console) um link `/invite/<token>`. Clicando, ele cria conta (com senha **ou** magic link) e já entra na família.
4. Ambos veem os mesmos dados em tempo quase real (sync a cada 30s ou após cada alteração).

## Deploy no Vercel

### Pelo painel (recomendado)

1. Faça push do código para um repo Git (GitHub/GitLab).
2. No Vercel, **Add New → Project → Import**.
3. Em **Environment Variables**, configure as mesmas do `.env.example`. Use `APP_URL=https://<seu-dominio>.vercel.app` (sem barra final).
4. Deploy. O Vercel já reconhece `/api/**.mjs` e os serve como funções.
5. Aplique o schema (uma vez): `npm run migrate` localmente apontando para a `TURSO_DATABASE_URL` de produção.

### Pela CLI

```
vercel --prod
```

## PWA / Service Worker

- O Service Worker (`service-worker.js`) cacheia o shell e o `sql.js` para uso offline.
- **Não cacheia** `/api/*` — chamadas de auth/sync são sempre online.
- Atualizou código? Bump em `CACHE` (ex.: `finmanager-v4`) para forçar atualização nos clientes.

## Sync — como funciona

- Cada linha das tabelas de dados tem `family_id`, `updated_at` (ms) e `deleted_at` (soft-delete).
- O cliente guarda em IndexedDB o `lastPulledAt` por família.
- **Pull (`GET /api/sync`):** retorna todas as linhas com `updated_at > lastPulledAt`.
- **Push (`POST /api/sync`):** envia tudo com `updated_at > lastPulledAt`. O servidor aplica LWW: ignora linhas com `updated_at` menor que a versão atual no servidor.
- Após o push, o cliente atualiza `lastPulledAt = server.now`.
- **Conflitos:** quem salvou por último vence. Como `updated_at` é em ms e os relógios podem estar levemente fora de sincronia, use sempre relógio atualizado nos dispositivos.

## Estrutura de pastas

```
FinManager/
├── api/                       # Vercel serverless functions
│   ├── _lib/                  # libs internas (db turso, auth, http, email, schema)
│   ├── auth/                  # signup, login, logout, me, magic-link, magic-verify
│   ├── families/              # criar/listar + manage (membros, convites)
│   ├── invites/               # preview/aceitar convite
│   └── sync/                  # pull e push de dados
├── icons/icon.svg             # ícone do PWA
├── scripts/migrate.mjs        # aplica schema no Turso
├── app.js                     # frontend principal
├── auth.js                    # cliente das APIs (FinAuth)
├── db.js                      # SQLite local + sync
├── index.html                 # tela única (SPA)
├── manifest.json              # PWA manifest
├── service-worker.js          # cache offline
├── styles.css                 # tema escuro
├── vercel.json                # rewrites, headers, cleanUrls
├── package.json               # deps node (libsql, bcryptjs, resend)
├── .env.example               # variaveis de ambiente
└── README.md
```

## Schema do banco

### Tabelas globais

- **users** — `id, email (unique), password_hash, display_name, created_at`
- **sessions** — `token, user_id, created_at, expires_at, user_agent`
- **magic_links** — `token, email, purpose, invite_id, created_at, expires_at, used_at`
- **families** — `id, name, owner_id, created_at, updated_at, deleted_at`
- **family_members** — `family_id, user_id, role, member_id, joined_at` (PK composto)
- **invites** — `id, family_id, email, invited_by, role, token, created_at, expires_at, accepted_at, revoked_at`

### Tabelas de dados (sincronizadas)

Todas com `family_id`, `updated_at`, `deleted_at`:

- **members**, **categories**, **transactions**, **transaction_splits**,
  **tags**, **transaction_tags**, **transfers**

### Orçamento pessoal (privacidade por usuário)

- **personal_budgets** — `id, family_id, owner_user_id, member_id, monthly_income, visibility ('private'|'family'), start_month, ...`
- **personal_budget_items** — `id, family_id, budget_id, owner_user_id, category_id, percent, visibility, ...`
- Exceção à regra "toda a família vê tudo": `GET /api/sync` só devolve linhas com `owner_user_id` = usuário logado ou `visibility = 'family'`; `POST /api/sync` só aceita escrita do dono (o `owner_user_id` e o `member_id` são forçados pelo servidor).
- Ao voltar de "família" para "particular", os outros aparelhos recebem um *tombstone* sem conteúdo e apagam a cópia local.
- O prêmio é apurado no app (login, sync e troca de família): cada mês fechado é apurado **uma vez** (`xp_events` com id `pb_<orcamento>_<AAAA-MM>`, `source='personal_budget'`), então editar o orçamento depois não reabre o mês e dois aparelhos não pagam em dobro. Só valem meses a partir do mês de criação do orçamento (até 12 meses para trás).
- **Após atualizar o código, rode `npm run migrate`** para criar as duas tabelas no Turso (sem isso o `/api/sync` falha).

## Backup / portabilidade

- **Servidor:** os dados ficam no Turso. Use `turso db shell finmanager` para backup/inspeção.
- **Cliente:** o menu lateral tem **Exportar família (.db)** que baixa o snapshot do SQLite local — útil como backup adicional ou para inspeção offline.

## Permissões / papéis

- **owner**: dono da família. Não pode sair (precisa apagar a família).
- **admin**: pode convidar e revogar convites, renomear família, remover outros membros.
- **member**: acesso normal aos dados, pode criar/editar/apagar seus próprios e os comuns.

> Todo membro vê e edita os dados da família (exceto o **Orçamento Pessoal**, que é particular por padrão). Auditoria por usuário não é implementada (apenas o `created_at`/`updated_at` da linha — sem autoria por usuário).

## Comandos úteis

```bash
npm run migrate     # aplica/atualiza schema no Turso
vercel dev          # sobe local com /api funcionando
vercel --prod       # deploy producao
```

## Troubleshooting

- **Email do magic-link/convite não chega:** com Gmail, confira senha de app e `SMTP_*`. Com Resend, confira `RESEND_API_KEY`/`RESEND_FROM`. Em dev sem SMTP/Resend, o link aparece no log do `vercel dev`.
- **"sem_acesso_a_familia":** sua sessão é de outro usuário. Saia e faça login com o email correto, ou peça um convite.
- **Sync não acontece:** confirme que `vercel dev`/produção tem as env vars do Turso e que `npm run migrate` foi executado contra o **mesmo banco**.
- **Conflito após uso offline:** quem salvou por último vence; reabra o app online por alguns segundos para puxar tudo.
