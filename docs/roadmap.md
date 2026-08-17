# Roadmap — Vi amor doces ❤️

> Atualização de implementação: as áreas administrativas de avaliações, cupons,
> estoque, agenda e auditoria foram adicionadas, além do centro de notificações
> internas e do formulário de contato. O que depende de configuração remota
> (Storage, Supabase CLI, Mercado Pago e canais externos) continua indicado como
> pendente até ser validado no ambiente de produção.

Plano de execução passo a passo do e-commerce + mini-ERP da confeitaria.
Cada fase tem **entregáveis**, **critérios de conclusão** e **checkpoints de segurança/performance**.

> Princípios inegociáveis em todas as fases:
> 1. **Segurança primeiro** — nada de confiar no frontend. RLS no banco sempre.
> 2. **Performance** — bundle enxuto, code splitting por rota, imagens otimizadas, LCP < 2,5s no 4G.
> 3. **Zero secrets no repositório** — apenas `VITE_*` públicas no frontend.
> 4. **Português brasileiro** em toda a interface.

---

## Identidade visual oficial

| Token | Hex | Uso |
|---|---|---|
| Rosa intenso | `#E91E63` | CTA primário, destaques, preço |
| Rosa claro | `#F8C8D7` | Fundos suaves, cards, badges |
| Creme | `#FFF8F5` | Fundo base do site |
| Marrom | `#8B4E39` | Texto secundário, bordas, ícones |
| Chocolate | `#5D4037` | Rodapé escorrido, títulos, header sólido |

Tipografia: **Satisfy** (script, títulos/logo) + **Poppins** (texto, UI).
Rodapé: onda de chocolate escorrido (SVG) sobre `#5D4037`, com corações rosa e logo em branco.

---

## Fase 0 — Fundação do projeto
**Entregáveis**
- Vite + React 19 + TypeScript (strict) + Tailwind v4
- ESLint + Prettier + Vitest + Testing Library
- Estrutura modular: `components / features / pages / layouts / hooks / services / repositories / lib / types / utils`
- `.env.example`, `.gitignore`, `README.md`
- Design tokens (cores acima, sombras, raios, tipografia)

**Concluído quando:** `npm run dev`, `npm run build`, `npm run lint`, `npm run test` rodam limpos.

**Segurança/Performance:** `strict: true`, alias `@/`, tree-shaking validado, sem dependências pesadas de UI.

---

## Fase 1 — Banco de dados e RLS
**Entregáveis**
- Migrations SQL completas (UUID v4, timestamps, PK/FK/unique/check, índices)
- Tabelas: `profiles, roles, user_roles, customers, employees, delivery_drivers, addresses, categories, products, product_images, inventory, inventory_movements, carts, cart_items, orders, order_items, order_status_history, payments, payment_transactions, deliveries, delivery_events, third_party_delivery_services, reviews, review_replies, favorites, loyalty_accounts, loyalty_transactions, loyalty_rewards, coupons, coupon_usages, business_settings, opening_hours, notifications, audit_logs`
- Enums de domínio (status de pedido ≠ status de pagamento)
- Funções SQL: `validar_cpf()`, `is_admin()`, `is_staff()`, `is_driver_of_order()`, `gerar_numero_pedido()`
- Políticas RLS em **todas** as tabelas com dado privado
- Triggers de auditoria e de ledger de pontos
- Seed: 8 categorias + produtos de demonstração marcados como exemplo

**Concluído quando:** `supabase db reset` aplica tudo e os testes de política passam.

**Checkpoint de segurança:** cliente só vê os próprios pedidos; entregador só vê as entregas atribuídas; nenhuma tabela sem RLS habilitada.

---

## Fase 2 — Autenticação e perfis
**Entregáveis**
- Cadastro com **CPF + telefone obrigatórios**, validados no frontend *e* no banco (constraint + função)
- Máscaras `000.000.000-00` e `(00) 00000-0000`; armazenamento só de dígitos
- Login, logout, recuperação/alteração de senha, verificação de e-mail
- Sessão persistente, guards de rota por papel (cliente / funcionário / admin / entregador)
- Consentimento LGPD no cadastro + páginas de Política de Privacidade e Termos

**Concluído quando:** o fluxo de conta inteiro funciona e CPF duplicado/inválido é rejeitado pelo banco.

---

## Fase 3 — Catálogo
**Entregáveis**
- Home (hero, categorias, destaques, benefícios, Instagram, rodapé chocolate)
- Listagem com busca, filtros, ordenação, paginação
- Página de produto com galeria, avaliações, botão WhatsApp
- Favoritos

**Performance:** imagens em WebP/AVIF via Supabase Storage transform, `loading="lazy"`, skeletons, prefetch de rota no hover.

---

## Fase 4 — Carrinho e checkout
**Entregáveis**
- Carrinho persistente (convidado em `localStorage`, autenticado no banco, com merge no login)
- Observações por item, subtotal, desconto, taxa de entrega, total
- Checkout em 4 etapas: dados → entrega/retirada → data e horário → pagamento
- Validação de horário de funcionamento, antecedência mínima e capacidade diária
- Aplicação de cupom e resgate de pontos

**Regra crítica:** todo o cálculo do pedido é **refeito no servidor** (Edge Function) antes de gravar. Preço nunca vem do cliente.

---

## Fase 5 — Pagamentos
**Entregáveis**
- **PIX direto**: config admin (chave, recebedor, banco, agência, conta), payload EMV "copia e cola" + QR Code por pedido; `PIX_DIRECT / PENDING`; botão "Já fiz o pagamento" → `AWAITING_MANUAL_CONFIRMATION` (nunca `PAID` sozinho)
- **Cartão**: Mercado Pago via Edge Function + webhook assinado; nenhum dado de cartão no sistema
- **Na entrega**: `ON_DELIVERY / PENDING`, preferência (dinheiro/PIX/cartão), confirmação por admin ou entregador autorizado
- Arquitetura pronta para API PIX bancária futura

**Checkpoint de segurança:** webhook valida assinatura, é idempotente, e só a Edge Function (service role) altera `payment_status`.

---

## Fase 6 — Pedidos, produção e entregas
**Entregáveis**
- Máquina de estados do pedido (`RECEIVED → … → DELIVERED / CANCELLED`) com transições validadas no banco
- Histórico de status, notificações internas
- Módulo de entrega: própria, proprietário, terceiro (iFood/Uber/99/motoboy), retirada
- CRUD de entregadores com permissões (`pode confirmar pagamento`, `pode ver valor`)
- Comprovante de entrega: quem recebeu, observação, foto opcional, data/hora, autor

---

## Fase 7 — Painel do entregador (mobile-first)
**Entregáveis**
- Lista apenas das entregas atribuídas, com telefone, endereço e link para o mapa
- Ações: iniciar, "saiu para entrega", "entrega realizada", comprovante
- Confirmação de pagamento apenas se autorizado

**Checkpoint de segurança:** testar via API que um entregador não lê a entrega de outro (bloqueio por RLS, não por UI).

---

## Fase 8 — Administração
**Entregáveis**
- Dashboard (vendas do dia/mês, pedidos, ticket médio, mais vendidos, pontos, nota média)
- CRUDs: produtos, categorias, estoque, cupons, banners, usuários, funcionários, entregadores
- Agenda (dia/semana/mês) com pedidos, produção, entregas e retiradas
- Configurações: empresa, pagamentos, entrega, fidelidade, regras de pedido, horários
- Moderação de avaliações + respostas
- Visualização dos logs de auditoria

---

## Fase 9 — Fidelidade e avaliações
**Entregáveis**
- Carteira de pontos com **ledger imutável** (saldo nunca alterado sem lançamento)
- Regras configuráveis: compra, avaliação, cadastro, aniversário, bônus
- Resgates configuráveis (ex.: 100 pts → R$ 5)
- Avaliações apenas de quem comprou e recebeu; sem duplicidade; moderação

---

## Fase 10 — PWA, SEO e acessibilidade
**Entregáveis**
- Manifest, ícones, splash, service worker com cache de assets e offline básico
- Title/meta/OG por rota, URLs amigáveis, `sitemap.xml`, `robots.txt`, JSON-LD (`Bakery`, `Product`, `AggregateRating`)
- Acessibilidade: labels, contraste AA, navegação por teclado, foco visível, `alt` em imagens

**Metas de performance:** Lighthouse ≥ 95 em Performance/Acessibilidade/SEO no mobile.

---

## Fase 11 — Testes
**Entregáveis**
- Unitários: CPF, telefone, cálculo de carrinho/pedido, payload PIX, regras de agenda
- Integração: cadastro, checkout, transições de status, fidelidade, avaliação
- Políticas: acesso de cliente, entregador, funcionário e admin
- `npm run test` verde no CI

---

## Fase 12 — Revisão de segurança e deploy
**Entregáveis**
- Auditoria: RLS por tabela, exposição de CPF/telefone/endereço, secrets, upload e permissões de Storage, rate limiting, validação de entrada, sanitização
- Headers de segurança no Cloudflare (`CSP`, `HSTS`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`)
- SPA fallback (`_redirects`) para `/login`, `/produtos`, `/carrinho`, `/checkout`, `/minha-conta`, `/admin`, `/entregador`
- Deploy GitHub → Cloudflare Pages; domínio `www.viamordoces.com.br` preparado (não obrigatório)

**Concluído quando:** o fluxo do critério de aceite (§49 das regras) roda ponta a ponta em produção.

## Status da implementação

### Entregue nesta rodada

- Administração de avaliações: aprovação, ocultação e resposta da loja.
- Administração de cupons: criação, edição, ativação, validade, limites e tipos.
- Administração de estoque: saldo, estoque mínimo e movimentos atômicos.
- Agenda administrativa: visualização por dia, semana e mês, pedidos por data e horários ativos.
- Validação server-side da janela de checkout contra `opening_hours`.
- Centro de notificações internas no cabeçalho para usuários autenticados.
- Consulta de auditoria administrativa com filtros por ação e entidade.
- Formulário de contato com WhatsApp e fallback para e-mail.

### Ainda pendente para conclusão geral

- Provisionar e validar o bucket `imagens-produtos` e suas políticas no Supabase remoto.
- Implementar e validar Edge Functions/webhook assinado do Mercado Pago.
- Substituir janelas fixas do frontend por janelas carregadas de `opening_hours`.
- Relatórios avançados, gráficos, exportação e taxa de conversão.
- Integrações reais de e-mail/WhatsApp para notificações.
- Testes unitários, integração, Storage, concorrência e execução em CI.
- Auditoria de segurança final e medição Lighthouse em produção.

---

## Ordem de execução

```
Fase 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12
             └── testes de política acompanham cada fase ──┘
```
