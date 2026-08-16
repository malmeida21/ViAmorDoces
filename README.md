# Vi amor doces ❤️

E-commerce e mini-ERP da confeitaria **Vi amor doces** — catálogo, carrinho, checkout,
pagamentos (PIX direto, cartão, na entrega), pedidos, entregas, fidelidade, avaliações,
painel administrativo e app do entregador.

> _Sabor que adoça momentos._

---

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React 19 + TypeScript (strict) + Vite 8 |
| Estilo | Tailwind CSS v4 (design tokens da marca) |
| Estado | Zustand (carrinho) + TanStack Query (dados do servidor) |
| Backend | Supabase — PostgreSQL, Auth, Storage, RLS |
| Hospedagem | Cloudflare Pages (gratuito, sem VPS) |
| PWA | vite-plugin-pwa (manifest, ícones, offline básico) |

---

## Requisitos

- Node.js 20 ou superior
- Conta gratuita no [Supabase](https://supabase.com)
- (Opcional, para rodar os testes de banco) PostgreSQL 15+ instalado localmente

---

## Instalação

```bash
npm install
cp .env.example .env.local   # preencha com as chaves do seu projeto
npm run dev
```

A aplicação sobe em <http://localhost:5173>.

---

## Variáveis de ambiente

Apenas chaves **públicas** entram no frontend. Elas ficam visíveis no navegador — e tudo
bem, porque quem controla o acesso são as políticas RLS do banco.

```bash
VITE_SUPABASE_URL="https://SEU-PROJETO.supabase.co"
VITE_SUPABASE_ANON_KEY="sua-anon-key-publica"
VITE_SITE_URL="https://www.viamordoces.com.br"
VITE_WHATSAPP="5521988668888"
VITE_INSTAGRAM="https://www.instagram.com/viamordoces"
```

> ⚠️ **Nunca** coloque `SUPABASE_SERVICE_ROLE_KEY` ou o token do Mercado Pago em variáveis
> `VITE_*`. Elas vão parar no bundle. Segredos vivem só nas Edge Functions:
> `supabase secrets set MERCADOPAGO_ACCESS_TOKEN=...`
>
> A aplicação recusa a inicialização se detectar uma service role key na `VITE_SUPABASE_ANON_KEY`.

---

## Criando o projeto Supabase

1. Crie um projeto em <https://supabase.com/dashboard>.
2. Copie **Project URL** e **anon public key** para o `.env.local`.
3. Instale a CLI e conecte o projeto:

```bash
npm install -g supabase
supabase login
supabase link --project-ref SEU_PROJECT_REF
```

### Migrations e seed

```bash
supabase db push     # aplica as migrations em supabase/migrations/
psql "$DATABASE_URL" -f supabase/seed.sql   # dados iniciais
```

As migrations criam, em ordem:

| Arquivo | Conteúdo |
|---|---|
| `…000000_extensoes_e_tipos.sql` | extensões, enums, validação de CPF/telefone |
| `…000100_identidade.sql` | perfis, papéis, funcionários, entregadores, endereços |
| `…000200_catalogo.sql` | categorias, produtos, imagens, estoque |
| `…000300_pedidos.sql` | carrinho, cupons, pedidos, pagamentos, entregas |
| `…000400_fidelidade_avaliacoes_config.sql` | pontos, avaliações, configurações, auditoria |
| `…000500_rls.sql` | **políticas RLS de todas as tabelas** + views públicas |
| `…000600_regras_negocio.sql` | `criar_pedido`, PIX, status, entregas, permissões |

O seed cria 8 categorias, 10 produtos **de demonstração** (marcados com
`eh_demonstracao = true`), horários de funcionamento, recompensas de fidelidade e um cupom
de exemplo. Para limpar os produtos fictícios depois:

```sql
delete from public.products where eh_demonstracao;
```

### Autenticação

No painel do Supabase → **Authentication → Providers → Email**:

- ative **Confirm email**;
- em **URL Configuration**, defina o Site URL e adicione as URLs de redirect:
  `https://seu-site/entrar`, `https://seu-site/redefinir-senha`.

O cadastro exige **CPF e telefone válidos**. A trigger `interno.provisionar_novo_usuario`
cria o perfil a partir dos metadados do `signUp` e recusa dados inválidos — não existe
caminho para criar conta sem CPF, nem com CPF repetido.

### Storage

Crie os buckets:

| Bucket | Acesso | Uso |
|---|---|---|
| `produtos` | público (leitura) | fotos do catálogo |
| `comprovantes` | privado | fotos de comprovante de entrega |

Políticas sugeridas: escrita apenas para a equipe em `produtos`; em `comprovantes`, escrita
para o entregador da respectiva entrega e leitura para a equipe.

### Primeiro administrador

Crie sua conta normalmente pelo site e depois promova-a pelo SQL Editor:

```sql
insert into public.user_roles (usuario_id, papel)
select id, 'ADMIN' from public.profiles where email = 'seu@email.com';
```

---

## PIX direto

O PIX cai **direto na conta da confeitaria** — sem intermediário e sem taxa. Configure em
_Painel → Configurações → PIX_ (chave, recebedor, cidade, banco, agência, conta).

Ao criar um pedido PIX, o banco gera o payload EMV (BR Code) do "copia e cola", já com o
valor e a referência do pedido. O cliente pode avisar que pagou, mas isso **nunca** marca o
pagamento como pago: o status vai para `AWAITING_MANUAL_CONFIRMATION` e só a administradora
(ou um funcionário/entregador autorizado) confirma.

Quando houver integração com a API PIX do banco, basta uma Edge Function chamar
`confirmar_pagamento` — o resto do fluxo já está pronto.

---

## Mercado Pago (cartão)

1. `supabase secrets set MERCADOPAGO_ACCESS_TOKEN=... MERCADOPAGO_WEBHOOK_SECRET=...`
2. Crie as Edge Functions de preferência de pagamento e de webhook em `supabase/functions/`.
3. Cadastre a URL do webhook no painel do Mercado Pago:
   `https://SEU-PROJETO.supabase.co/functions/v1/webhook-mercadopago`

O webhook deve validar a assinatura, gravar em `payment_transactions` (o índice único
`(provedor, evento_externo_id)` garante idempotência) e chamar `confirmar_pagamento`.
Dados de cartão nunca passam pela aplicação.

---

## Comandos

```bash
npm run dev        # desenvolvimento
npm run build      # typecheck + build de produção
npm run preview    # serve o build localmente
npm run lint       # ESLint
npm run test       # testes unitários (Vitest)
./tests/sql/rodar.sh   # testes de banco: migrations + fluxo completo + RLS
```

### Testes de banco

`tests/sql/rodar.sh` sobe um PostgreSQL temporário, aplica as migrations e o seed, e roda:

- **`fluxo_completo.sql`** — o critério de aceite ponta a ponta: cadastro com CPF válido,
  criação de pedido com cálculo no servidor, PIX, confirmação de pagamento, transições de
  status, entrega, pontos, avaliação e resgate.
- **`politicas_rls.sql`** — o isolamento visto pela API: cliente não lê pedido alheio,
  entregador não lê entrega de outro entregador, visitante não lê CPF nem chave PIX.

Nenhum banco existente é tocado; o cluster temporário é removido ao final.

---

## Arquitetura

```
src/
├── components/     componentes reutilizáveis (ui/, marca/)
├── features/       domínios com estado próprio (auth/, carrinho/)
├── hooks/          hooks compartilhados
├── layouts/        cabeçalho, rodapé de chocolate, casca das páginas
├── lib/            cliente Supabase, ambiente
├── pages/          telas, por rota
├── services/       acesso a dados (nenhuma query fora daqui)
├── types/          tipos do domínio
└── utils/          CPF, telefone, formatação, WhatsApp
```

### Onde mora a segurança

O frontend é conveniência; a autorização acontece no banco.

- **RLS em todas as tabelas.** Cliente vê os próprios pedidos; entregador vê apenas as
  entregas atribuídas a ele; a equipe vê o operacional; a auditoria é só do admin.
- **O preço nunca vem do navegador.** `criar_pedido` recalcula subtotal, desconto, taxa e
  total a partir do banco. Adulterar o payload não muda o valor.
- **Status é máquina de estados.** `alterar_status_pedido` recusa transições inválidas
  (não dá para pular de `RECEIVED` direto para `DELIVERED`).
- **Pontos têm ledger.** O saldo é consequência dos lançamentos; nunca é editado à mão.
- **CPF nunca aparece inteiro**, nem para o próprio dono (`529.***.**7-25`), e o entregador
  não o recebe em consulta alguma.
- **Dados bancários não são públicos.** A vitrine lê a view `configuracoes_publicas`, que
  não expõe chave PIX, agência nem conta.
- **Auditoria automática** em produtos, pedidos, pagamentos, entregas, papéis e configurações.

---

## Deploy no Cloudflare Pages

1. Suba o repositório no GitHub.
2. No Cloudflare Pages: **Create a project → Connect to Git**.
3. Configure:

| Campo | Valor |
|---|---|
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | `20` (variável `NODE_VERSION`) |

4. Adicione as variáveis `VITE_*` em **Settings → Environment variables**.

Os arquivos `public/_redirects` e `public/_headers` já cuidam do SPA fallback (para que
`/produtos`, `/checkout`, `/admin`, `/entregador` etc. funcionem no refresh) e dos headers
de segurança (CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy).

### Domínio

Em **Custom domains**, aponte `www.viamordoces.com.br`. O site funciona normalmente no
domínio `*.pages.dev` enquanto o domínio próprio não estiver configurado.

---

## Roadmap

O plano de evolução, fase a fase, está em [`docs/roadmap.md`](docs/roadmap.md).
As regras de negócio completas estão em [`docs/regrasGerais.md`](docs/regrasGerais.md).
