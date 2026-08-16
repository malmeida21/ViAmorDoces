-- =============================================================================
-- Vi amor doces — 04. Carrinho, pedidos, pagamentos e entregas
-- =============================================================================

-- -----------------------------------------------------------------------------
-- carts / cart_items — carrinho persistente do usuário autenticado.
-- -----------------------------------------------------------------------------
create table public.carts (
  id            uuid primary key default extensions.gen_random_uuid(),
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  -- Um carrinho aberto por cliente.
  constraint carts_um_por_cliente unique (profile_id)
);

create trigger carts_atualizado_em
  before update on public.carts
  for each row execute function interno.tocar_atualizado_em();

create table public.cart_items (
  id          uuid primary key default extensions.gen_random_uuid(),
  cart_id     uuid not null references public.carts (id) on delete cascade,
  produto_id  uuid not null references public.products (id) on delete cascade,
  quantidade  int  not null check (quantidade between 1 and 999),
  observacao  text check (length(observacao) <= 500),
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  -- Mesmo produto com observações diferentes é linha diferente.
  constraint cart_items_unico unique (cart_id, produto_id, observacao)
);

create index cart_items_cart on public.cart_items (cart_id);

create trigger cart_items_atualizado_em
  before update on public.cart_items
  for each row execute function interno.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- coupons — declarados antes de `orders` por causa da FK.
-- -----------------------------------------------------------------------------
create table public.coupons (
  id                  uuid primary key default extensions.gen_random_uuid(),
  codigo              text not null unique check (codigo ~ '^[A-Z0-9._-]{3,30}$'),
  descricao           text,
  tipo                public.tipo_cupom not null,
  valor               numeric(10, 2) not null check (valor >= 0),
  valor_minimo_pedido numeric(10, 2) not null default 0 check (valor_minimo_pedido >= 0),
  desconto_maximo     numeric(10, 2) check (desconto_maximo > 0),
  inicia_em           timestamptz,
  expira_em           timestamptz,
  limite_uso_total    int check (limite_uso_total > 0),
  limite_uso_cliente  int not null default 1 check (limite_uso_cliente > 0),
  usos                int not null default 0 check (usos >= 0),
  categorias_ids      uuid[] not null default '{}',
  produtos_ids        uuid[] not null default '{}',
  ativo               boolean not null default true,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),

  constraint coupons_percentual_ate_100 check (
    tipo <> 'PERCENTUAL' or valor <= 100
  ),
  constraint coupons_periodo_coerente check (
    inicia_em is null or expira_em is null or expira_em > inicia_em
  )
);

create index coupons_ativos on public.coupons (codigo) where ativo;

create trigger coupons_atualizado_em
  before update on public.coupons
  for each row execute function interno.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- Numeração sequencial e legível dos pedidos: #000153
-- -----------------------------------------------------------------------------
create sequence public.pedidos_numero_seq start 1;

create or replace function public.gerar_numero_pedido()
returns text
language sql
volatile
as $$
  select lpad(nextval('public.pedidos_numero_seq')::text, 6, '0');
$$;

-- -----------------------------------------------------------------------------
-- orders
-- -----------------------------------------------------------------------------
create table public.orders (
  id                  uuid primary key default extensions.gen_random_uuid(),
  numero              text not null unique default public.gerar_numero_pedido(),
  profile_id          uuid not null references public.profiles (id) on delete restrict,

  status              public.status_pedido    not null default 'RECEIVED',
  status_pagamento    public.status_pagamento not null default 'PENDING',
  metodo_pagamento    public.metodo_pagamento not null,
  preferencia_entrega public.preferencia_na_entrega,

  tipo_entrega        public.tipo_entrega not null,
  endereco_id         uuid references public.addresses (id) on delete set null,
  -- Cópia imutável do endereço no momento da compra: se o cliente editar o
  -- cadastro depois, o histórico do pedido continua correto.
  endereco_snapshot   jsonb,

  data_desejada       date not null,
  janela_horario      text not null,

  subtotal            numeric(10, 2) not null check (subtotal >= 0),
  desconto            numeric(10, 2) not null default 0 check (desconto >= 0),
  desconto_pontos     numeric(10, 2) not null default 0 check (desconto_pontos >= 0),
  taxa_entrega        numeric(10, 2) not null default 0 check (taxa_entrega >= 0),
  total               numeric(10, 2) not null check (total >= 0),

  cupom_id            uuid references public.coupons (id) on delete set null,
  pontos_resgatados   int not null default 0 check (pontos_resgatados >= 0),
  pontos_gerados      int not null default 0 check (pontos_gerados >= 0),

  observacoes         text check (length(observacoes) <= 1000),
  motivo_cancelamento text,

  confirmado_em       timestamptz,
  entregue_em         timestamptz,
  cancelado_em        timestamptz,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),

  -- O total precisa fechar com as parcelas. Blindagem contra bug de cálculo.
  constraint orders_total_confere check (
    total = round(subtotal - desconto - desconto_pontos + taxa_entrega, 2)
  ),
  -- Entrega exige endereço; retirada não usa endereço.
  constraint orders_endereco_quando_entrega check (
    (tipo_entrega = 'PICKUP' and endereco_snapshot is null)
    or (tipo_entrega <> 'PICKUP' and endereco_snapshot is not null)
  ),
  -- Retirada não tem taxa de entrega.
  constraint orders_retirada_sem_taxa check (
    tipo_entrega <> 'PICKUP' or taxa_entrega = 0
  ),
  -- Preferência de pagamento só existe quando é na entrega.
  constraint orders_preferencia_coerente check (
    (metodo_pagamento = 'ON_DELIVERY' and preferencia_entrega is not null)
    or (metodo_pagamento <> 'ON_DELIVERY' and preferencia_entrega is null)
  )
);

create index orders_cliente   on public.orders (profile_id, criado_em desc);
create index orders_status    on public.orders (status, data_desejada);
create index orders_agenda    on public.orders (data_desejada, janela_horario)
  where status <> 'CANCELLED';
create index orders_pagamento on public.orders (status_pagamento)
  where status_pagamento in ('PENDING', 'AWAITING_MANUAL_CONFIRMATION');

create trigger orders_atualizado_em
  before update on public.orders
  for each row execute function interno.tocar_atualizado_em();

-- Agora que `orders` existe, fecha a FK pendente do estoque.
alter table public.inventory_movements
  add constraint inventory_movements_pedido_fk
  foreign key (pedido_id) references public.orders (id) on delete set null;

-- -----------------------------------------------------------------------------
-- order_items — congela nome e preço do produto no momento da compra.
-- -----------------------------------------------------------------------------
create table public.order_items (
  id             uuid primary key default extensions.gen_random_uuid(),
  pedido_id      uuid not null references public.orders (id) on delete cascade,
  produto_id     uuid references public.products (id) on delete set null,
  nome_produto   text not null,
  preco_unitario numeric(10, 2) not null check (preco_unitario >= 0),
  quantidade     int not null check (quantidade between 1 and 999),
  subtotal       numeric(10, 2) not null check (subtotal >= 0),
  observacao     text check (length(observacao) <= 500),
  criado_em      timestamptz not null default now(),

  constraint order_items_subtotal_confere check (
    subtotal = round(preco_unitario * quantidade, 2)
  )
);

create index order_items_pedido  on public.order_items (pedido_id);
create index order_items_produto on public.order_items (produto_id);

-- -----------------------------------------------------------------------------
-- order_status_history — trilha de tudo que aconteceu com o pedido.
-- -----------------------------------------------------------------------------
create table public.order_status_history (
  id            uuid primary key default extensions.gen_random_uuid(),
  pedido_id     uuid not null references public.orders (id) on delete cascade,
  status_antigo public.status_pedido,
  status_novo   public.status_pedido not null,
  observacao    text,
  usuario_id    uuid references public.profiles (id) on delete set null,
  criado_em     timestamptz not null default now()
);

create index order_status_history_pedido on public.order_status_history (pedido_id, criado_em desc);

-- -----------------------------------------------------------------------------
-- payments — um registro por pedido, com o estado financeiro.
-- -----------------------------------------------------------------------------
create table public.payments (
  id                  uuid primary key default extensions.gen_random_uuid(),
  pedido_id           uuid not null unique references public.orders (id) on delete cascade,
  metodo              public.metodo_pagamento not null,
  status              public.status_pagamento not null default 'PENDING',
  valor               numeric(10, 2) not null check (valor >= 0),

  -- PIX direto: guardamos o payload gerado para o cliente copiar.
  pix_payload         text,
  pix_chave           text,
  pix_recebedor       text,

  -- Cartão: somente referências do intermediador. Nunca dados do cartão.
  provedor            text,
  transacao_externa_id text,

  cliente_declarou_pagamento_em timestamptz,
  confirmado_em       timestamptz,
  confirmado_por      uuid references public.profiles (id) on delete set null,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now()
);

create index payments_status on public.payments (status);
create unique index payments_transacao_externa
  on public.payments (provedor, transacao_externa_id)
  where transacao_externa_id is not null;

create trigger payments_atualizado_em
  before update on public.payments
  for each row execute function interno.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- payment_transactions — log bruto de cada evento do intermediador.
-- Serve para conciliação e para tornar o webhook idempotente.
-- -----------------------------------------------------------------------------
create table public.payment_transactions (
  id            uuid primary key default extensions.gen_random_uuid(),
  payment_id    uuid not null references public.payments (id) on delete cascade,
  provedor      text not null,
  evento        text not null,
  evento_externo_id text,
  status        text,
  valor         numeric(10, 2),
  payload       jsonb not null default '{}',
  criado_em     timestamptz not null default now()
);

create index payment_transactions_payment on public.payment_transactions (payment_id, criado_em desc);
-- Chave de idempotência: o mesmo evento nunca é processado duas vezes.
create unique index payment_transactions_evento_unico
  on public.payment_transactions (provedor, evento_externo_id)
  where evento_externo_id is not null;

-- -----------------------------------------------------------------------------
-- Entregas
-- -----------------------------------------------------------------------------
create table public.third_party_delivery_services (
  id        uuid primary key default extensions.gen_random_uuid(),
  nome      text not null unique,
  ativo     boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.deliveries (
  id                uuid primary key default extensions.gen_random_uuid(),
  pedido_id         uuid not null unique references public.orders (id) on delete cascade,
  tipo              public.tipo_entrega not null,
  entregador_id     uuid references public.delivery_drivers (id) on delete set null,
  servico_terceiro_id uuid references public.third_party_delivery_services (id) on delete set null,
  codigo_rastreio   text,
  observacao        text,

  atribuida_em      timestamptz,
  saiu_em           timestamptz,
  entregue_em       timestamptz,

  -- Comprovante de entrega
  recebido_por      text,
  observacao_entrega text,
  foto_comprovante_url text,
  confirmado_por    uuid references public.profiles (id) on delete set null,

  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),

  -- A entrega nasce sem responsável e só ganha um quando é atribuída. Por isso
  -- a exigência vale a partir de `atribuida_em`, não desde a criação.
  constraint deliveries_responsavel_coerente check (
    atribuida_em is null
    or (tipo = 'OWN_DELIVERY' and entregador_id is not null)
    or (tipo = 'THIRD_PARTY' and servico_terceiro_id is not null)
    or tipo in ('OWNER', 'PICKUP')
  ),
  -- Não se finaliza uma entrega que nunca foi atribuída a ninguém.
  constraint deliveries_entrega_atribuida check (
    entregue_em is null or atribuida_em is not null or tipo in ('OWNER', 'PICKUP')
  )
);

create index deliveries_entregador on public.deliveries (entregador_id, criado_em desc)
  where entregador_id is not null;
create index deliveries_pendentes on public.deliveries (tipo) where entregue_em is null;

create trigger deliveries_atualizado_em
  before update on public.deliveries
  for each row execute function interno.tocar_atualizado_em();

create table public.delivery_events (
  id          uuid primary key default extensions.gen_random_uuid(),
  delivery_id uuid not null references public.deliveries (id) on delete cascade,
  evento      text not null,
  observacao  text,
  usuario_id  uuid references public.profiles (id) on delete set null,
  criado_em   timestamptz not null default now()
);

create index delivery_events_delivery on public.delivery_events (delivery_id, criado_em desc);

-- O entregador logado é o responsável por esta entrega?
create or replace function public.eh_meu_pedido_de_entrega(p_pedido_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.deliveries d
    where d.pedido_id = p_pedido_id
      and d.entregador_id = public.meu_id_entregador()
  );
$$;
