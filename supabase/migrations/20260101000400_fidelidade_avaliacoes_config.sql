-- =============================================================================
-- Vi amor doces — 05. Fidelidade, avaliações, favoritos, configurações e auditoria
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Fidelidade
--
-- O saldo NUNCA é editado à mão: ele é sempre o reflexo do ledger. Todo
-- lançamento passa pela função `lancar_pontos`, que grava o histórico e
-- atualiza o saldo na mesma transação.
-- -----------------------------------------------------------------------------
create table public.loyalty_accounts (
  profile_id    uuid primary key references public.profiles (id) on delete cascade,
  saldo         int not null default 0 check (saldo >= 0),
  total_ganho   int not null default 0 check (total_ganho >= 0),
  total_gasto   int not null default 0 check (total_gasto >= 0),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger loyalty_accounts_atualizado_em
  before update on public.loyalty_accounts
  for each row execute function interno.tocar_atualizado_em();

create table public.loyalty_transactions (
  id            uuid primary key default extensions.gen_random_uuid(),
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  pontos        int  not null check (pontos <> 0),   -- positivo credita, negativo debita
  saldo_depois  int  not null check (saldo_depois >= 0),
  origem        public.origem_pontos not null,
  pedido_id     uuid references public.orders (id) on delete set null,
  descricao     text,
  usuario_id    uuid references public.profiles (id) on delete set null,
  criado_em     timestamptz not null default now()
);

create index loyalty_transactions_cliente on public.loyalty_transactions (profile_id, criado_em desc);
-- Impede creditar duas vezes os pontos do mesmo pedido.
create unique index loyalty_transactions_compra_unica
  on public.loyalty_transactions (pedido_id, origem)
  where pedido_id is not null and origem = 'COMPRA';

create table public.loyalty_rewards (
  id            uuid primary key default extensions.gen_random_uuid(),
  nome          text not null,
  pontos        int  not null check (pontos > 0),
  valor_desconto numeric(10, 2) not null check (valor_desconto > 0),
  ativo         boolean not null default true,
  ordem         int not null default 0,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger loyalty_rewards_atualizado_em
  before update on public.loyalty_rewards
  for each row execute function interno.tocar_atualizado_em();

-- Único caminho para mexer em pontos.
create or replace function interno.lancar_pontos(
  p_profile_id uuid,
  p_pontos     int,
  p_origem     public.origem_pontos,
  p_pedido_id  uuid default null,
  p_descricao  text default null
)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_saldo int;
begin
  insert into public.loyalty_accounts (profile_id)
  values (p_profile_id)
  on conflict (profile_id) do nothing;

  select saldo into v_saldo
  from public.loyalty_accounts
  where profile_id = p_profile_id
  for update;

  v_saldo := v_saldo + p_pontos;

  if v_saldo < 0 then
    raise exception 'Saldo de pontos insuficiente.' using errcode = 'check_violation';
  end if;

  update public.loyalty_accounts
  set saldo       = v_saldo,
      total_ganho = total_ganho + greatest(p_pontos, 0),
      total_gasto = total_gasto + greatest(-p_pontos, 0)
  where profile_id = p_profile_id;

  insert into public.loyalty_transactions
    (profile_id, pontos, saldo_depois, origem, pedido_id, descricao, usuario_id)
  values
    (p_profile_id, p_pontos, v_saldo, p_origem, p_pedido_id, p_descricao, (select auth.uid()));

  return v_saldo;
end;
$$;

-- -----------------------------------------------------------------------------
-- Avaliações — apenas de quem comprou e recebeu.
-- -----------------------------------------------------------------------------
create table public.reviews (
  id          uuid primary key default extensions.gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  pedido_id   uuid not null references public.orders (id) on delete cascade,
  produto_id  uuid references public.products (id) on delete cascade,
  nota        int  not null check (nota between 1 and 5),
  nota_atendimento int check (nota_atendimento between 1 and 5),
  comentario  text check (length(comentario) <= 1500),
  aprovada    boolean not null default true,
  oculta      boolean not null default false,
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Uma avaliação por produto por pedido; e uma do pedido em si (produto_id nulo).
create unique index reviews_produto_unica
  on public.reviews (pedido_id, produto_id) where produto_id is not null;
create unique index reviews_pedido_unica
  on public.reviews (pedido_id) where produto_id is null;
create index reviews_produto on public.reviews (produto_id, criado_em desc)
  where not oculta and aprovada;

create trigger reviews_atualizado_em
  before update on public.reviews
  for each row execute function interno.tocar_atualizado_em();

create table public.review_replies (
  id          uuid primary key default extensions.gen_random_uuid(),
  review_id   uuid not null unique references public.reviews (id) on delete cascade,
  resposta    text not null check (length(btrim(resposta)) > 0),
  autor_id    uuid references public.profiles (id) on delete set null,
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger review_replies_atualizado_em
  before update on public.review_replies
  for each row execute function interno.tocar_atualizado_em();

-- O cliente só pode avaliar o que comprou em um pedido ENTREGUE.
create or replace function interno.validar_elegibilidade_avaliacao()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status     public.status_pedido;
  v_dono       uuid;
  v_tem_produto boolean;
begin
  select o.status, o.profile_id into v_status, v_dono
  from public.orders o
  where o.id = new.pedido_id;

  if v_dono is null then
    raise exception 'Pedido não encontrado.' using errcode = 'foreign_key_violation';
  end if;

  if v_dono <> new.profile_id then
    raise exception 'Você só pode avaliar os seus próprios pedidos.'
      using errcode = 'insufficient_privilege';
  end if;

  if v_status <> 'DELIVERED' then
    raise exception 'Só é possível avaliar pedidos já entregues.'
      using errcode = 'check_violation';
  end if;

  if new.produto_id is not null then
    select exists (
      select 1 from public.order_items oi
      where oi.pedido_id = new.pedido_id and oi.produto_id = new.produto_id
    ) into v_tem_produto;

    if not v_tem_produto then
      raise exception 'Você só pode avaliar produtos que comprou neste pedido.'
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

create trigger reviews_validar_elegibilidade
  before insert on public.reviews
  for each row execute function interno.validar_elegibilidade_avaliacao();

-- Mantém nota média e contagem do produto sempre coerentes.
create or replace function interno.recalcular_nota_produto()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_produto uuid := coalesce(new.produto_id, old.produto_id);
begin
  if v_produto is null then
    return coalesce(new, old);
  end if;

  update public.products p
  set nota_media = coalesce((
        select round(avg(r.nota)::numeric, 2)
        from public.reviews r
        where r.produto_id = v_produto and r.aprovada and not r.oculta
      ), 0),
      total_avaliacoes = (
        select count(*)
        from public.reviews r
        where r.produto_id = v_produto and r.aprovada and not r.oculta
      )
  where p.id = v_produto;

  return coalesce(new, old);
end;
$$;

create trigger reviews_recalcular_nota
  after insert or update or delete on public.reviews
  for each row execute function interno.recalcular_nota_produto();

-- -----------------------------------------------------------------------------
-- Favoritos
-- -----------------------------------------------------------------------------
create table public.favorites (
  id         uuid primary key default extensions.gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  produto_id uuid not null references public.products (id) on delete cascade,
  criado_em  timestamptz not null default now(),

  constraint favorites_unico unique (profile_id, produto_id)
);

create index favorites_cliente on public.favorites (profile_id, criado_em desc);

-- -----------------------------------------------------------------------------
-- Uso de cupons
-- -----------------------------------------------------------------------------
create table public.coupon_usages (
  id         uuid primary key default extensions.gen_random_uuid(),
  cupom_id   uuid not null references public.coupons (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  pedido_id  uuid not null references public.orders (id) on delete cascade,
  desconto   numeric(10, 2) not null check (desconto >= 0),
  criado_em  timestamptz not null default now(),

  constraint coupon_usages_um_por_pedido unique (cupom_id, pedido_id)
);

create index coupon_usages_cliente on public.coupon_usages (cupom_id, profile_id);

-- -----------------------------------------------------------------------------
-- Configurações da loja — linha única.
--
-- Os dados bancários do PIX ficam aqui e são lidos apenas pela equipe; a
-- vitrine pública enxerga somente a view `configuracoes_publicas`.
-- -----------------------------------------------------------------------------
create table public.business_settings (
  id                     boolean primary key default true check (id),
  nome_loja              text not null default 'Vi amor doces',
  logo_url               text,
  instagram              text default 'https://www.instagram.com/viamordoces',
  whatsapp               text,
  email_contato          text,
  endereco               text,
  sobre                  text,

  -- PIX direto para a conta da loja
  pix_chave              text,
  pix_recebedor          text,
  pix_cidade             text,
  pix_banco              text,
  pix_agencia            text,
  pix_conta              text,
  pix_ativo              boolean not null default false,

  cartao_ativo           boolean not null default false,
  pagamento_entrega_ativo boolean not null default true,

  taxa_entrega_padrao    numeric(10, 2) not null default 0 check (taxa_entrega_padrao >= 0),
  pedido_minimo          numeric(10, 2) not null default 0 check (pedido_minimo >= 0),
  frete_gratis_acima     numeric(10, 2) check (frete_gratis_acima > 0),
  regioes_entrega        jsonb not null default '[]',

  antecedencia_minima_horas int not null default 24 check (antecedencia_minima_horas >= 0),
  limite_pedidos_por_dia    int check (limite_pedidos_por_dia > 0),

  pontos_por_real        numeric(6, 2) not null default 1 check (pontos_por_real >= 0),
  pontos_cadastro        int not null default 0 check (pontos_cadastro >= 0),
  pontos_avaliacao       int not null default 0 check (pontos_avaliacao >= 0),
  pontos_aniversario     int not null default 0 check (pontos_aniversario >= 0),
  fidelidade_ativa       boolean not null default true,

  atualizado_em          timestamptz not null default now()
);

create trigger business_settings_atualizado_em
  before update on public.business_settings
  for each row execute function interno.tocar_atualizado_em();

create table public.opening_hours (
  id            uuid primary key default extensions.gen_random_uuid(),
  dia_semana    int not null check (dia_semana between 0 and 6),  -- 0 = domingo
  abre          time not null,
  fecha         time not null,
  capacidade_pedidos int check (capacidade_pedidos > 0),
  ativo         boolean not null default true,

  constraint opening_hours_intervalo check (fecha > abre),
  constraint opening_hours_unico unique (dia_semana, abre)
);

-- -----------------------------------------------------------------------------
-- Notificações internas
-- -----------------------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default extensions.gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  tipo       text not null,
  titulo     text not null,
  mensagem   text not null,
  pedido_id  uuid references public.orders (id) on delete cascade,
  lida       boolean not null default false,
  criado_em  timestamptz not null default now()
);

create index notifications_destinatario on public.notifications (profile_id, criado_em desc);
create index notifications_nao_lidas on public.notifications (profile_id) where not lida;

-- -----------------------------------------------------------------------------
-- Auditoria — quem fez o quê, quando.
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id          uuid primary key default extensions.gen_random_uuid(),
  usuario_id  uuid references public.profiles (id) on delete set null,
  acao        text not null,
  entidade    text not null,
  entidade_id uuid,
  dados_antes jsonb,
  dados_depois jsonb,
  criado_em   timestamptz not null default now()
);

create index audit_logs_entidade on public.audit_logs (entidade, entidade_id, criado_em desc);
create index audit_logs_usuario  on public.audit_logs (usuario_id, criado_em desc);

create or replace function interno.registrar_auditoria()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id   uuid;
  v_dado jsonb;
begin
  v_dado := case tg_op when 'DELETE' then to_jsonb(old) else to_jsonb(new) end;

  -- Nem toda tabela auditada tem `id` uuid (business_settings usa boolean),
  -- então só preenchemos quando realmente for um UUID.
  v_id := case
    when (v_dado ->> 'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then (v_dado ->> 'id')::uuid
  end;

  insert into public.audit_logs (usuario_id, acao, entidade, entidade_id, dados_antes, dados_depois)
  values (
    (select auth.uid()),
    tg_op,
    tg_table_name,
    v_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );

  return coalesce(new, old);
end;
$$;

-- Auditoria nas entidades sensíveis exigidas pelas regras de negócio.
create trigger auditar_produtos
  after insert or update or delete on public.products
  for each row execute function interno.registrar_auditoria();

create trigger auditar_pedidos
  after insert or update or delete on public.orders
  for each row execute function interno.registrar_auditoria();

create trigger auditar_pagamentos
  after insert or update or delete on public.payments
  for each row execute function interno.registrar_auditoria();

create trigger auditar_entregas
  after insert or update or delete on public.deliveries
  for each row execute function interno.registrar_auditoria();

create trigger auditar_papeis
  after insert or update or delete on public.user_roles
  for each row execute function interno.registrar_auditoria();

create trigger auditar_configuracoes
  after update on public.business_settings
  for each row execute function interno.registrar_auditoria();
