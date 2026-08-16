-- =============================================================================
-- Vi amor doces — 03. Catálogo: categorias, produtos, imagens e estoque
-- =============================================================================

create table public.categories (
  id            uuid primary key default extensions.gen_random_uuid(),
  nome          text not null check (length(btrim(nome)) between 2 and 60),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  descricao     text,
  imagem_url    text,
  icone         text,
  ordem         int  not null default 0,
  ativa         boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index categories_listagem on public.categories (ordem, nome) where ativa;

create trigger categories_atualizado_em
  before update on public.categories
  for each row execute function interno.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- products
-- -----------------------------------------------------------------------------
create table public.products (
  id                    uuid primary key default extensions.gen_random_uuid(),
  categoria_id          uuid references public.categories (id) on delete set null,
  nome                  text not null check (length(btrim(nome)) between 2 and 120),
  slug                  text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  descricao             text,
  descricao_curta       text check (length(descricao_curta) <= 180),

  -- Valores monetários em numeric — nunca float, para não perder centavos.
  preco                 numeric(10, 2) not null check (preco >= 0),
  preco_promocional     numeric(10, 2) check (preco_promocional >= 0),

  peso_gramas           int check (peso_gramas > 0),
  tamanho               text,
  unidade               text not null default 'unidade',
  tempo_preparo_horas   int not null default 24 check (tempo_preparo_horas >= 0),

  controla_estoque      boolean not null default false,
  aceita_encomenda      boolean not null default true,
  aceita_pagamento_entrega boolean not null default true,
  exige_pagamento_antecipado boolean not null default false,

  destaque              boolean not null default false,
  ativo                 boolean not null default true,
  ordem                 int not null default 0,
  eh_demonstracao       boolean not null default false,  -- marca os dados de exemplo do seed

  nota_media            numeric(3, 2) not null default 0 check (nota_media between 0 and 5),
  total_avaliacoes      int not null default 0 check (total_avaliacoes >= 0),

  criado_em             timestamptz not null default now(),
  atualizado_em         timestamptz not null default now(),

  -- Promoção precisa ser realmente promoção.
  constraint products_promocao_menor check (
    preco_promocional is null or preco_promocional < preco
  ),
  -- Um produto que exige pagamento antecipado não pode aceitar pagar na entrega.
  constraint products_pagamento_coerente check (
    not (exige_pagamento_antecipado and aceita_pagamento_entrega)
  )
);

create index products_categoria  on public.products (categoria_id) where ativo;
create index products_vitrine    on public.products (ordem, criado_em desc) where ativo;
create index products_destaque   on public.products (ordem) where ativo and destaque;
create index products_busca      on public.products using gin (public.normalizar_busca(nome) extensions.gin_trgm_ops);

create trigger products_atualizado_em
  before update on public.products
  for each row execute function interno.tocar_atualizado_em();

-- Preço efetivo, usado por toda a aplicação. Evita repetir o COALESCE.
create or replace function public.preco_efetivo(p public.products)
returns numeric
language sql
stable
as $$
  select coalesce(p.preco_promocional, p.preco);
$$;

-- -----------------------------------------------------------------------------
-- product_images
-- -----------------------------------------------------------------------------
create table public.product_images (
  id          uuid primary key default extensions.gen_random_uuid(),
  produto_id  uuid not null references public.products (id) on delete cascade,
  url         text not null,
  alt         text,                          -- acessibilidade: texto alternativo
  ordem       int  not null default 0,
  principal   boolean not null default false,
  criado_em   timestamptz not null default now()
);

create index product_images_produto on public.product_images (produto_id, ordem);
create unique index product_images_uma_principal
  on public.product_images (produto_id) where principal;

-- -----------------------------------------------------------------------------
-- inventory — só faz sentido para produtos com `controla_estoque`.
-- -----------------------------------------------------------------------------
create table public.inventory (
  produto_id     uuid primary key references public.products (id) on delete cascade,
  quantidade     numeric(12, 3) not null default 0,
  estoque_minimo numeric(12, 3) not null default 0 check (estoque_minimo >= 0),
  atualizado_em  timestamptz not null default now(),

  constraint inventory_nao_negativo check (quantidade >= 0)
);

create index inventory_abaixo_minimo on public.inventory (produto_id)
  where quantidade <= estoque_minimo;

create trigger inventory_atualizado_em
  before update on public.inventory
  for each row execute function interno.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- inventory_movements — histórico. O saldo em `inventory` é sempre consequência
-- de um movimento; nunca se edita a quantidade direto.
-- -----------------------------------------------------------------------------
create table public.inventory_movements (
  id           uuid primary key default extensions.gen_random_uuid(),
  produto_id   uuid not null references public.products (id) on delete cascade,
  tipo         public.tipo_movimento_estoque not null,
  quantidade   numeric(12, 3) not null check (quantidade > 0),
  saldo_depois numeric(12, 3) not null,
  motivo       text,
  pedido_id    uuid,                          -- FK adicionada após criar `orders`
  usuario_id   uuid references public.profiles (id) on delete set null,
  criado_em    timestamptz not null default now()
);

create index inventory_movements_produto on public.inventory_movements (produto_id, criado_em desc);

-- Aplica um movimento e recalcula o saldo de forma atômica.
create or replace function public.registrar_movimento_estoque(
  p_produto_id uuid,
  p_tipo       public.tipo_movimento_estoque,
  p_quantidade numeric,
  p_motivo     text default null,
  p_pedido_id  uuid default null
)
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_delta numeric;
  v_saldo numeric;
begin
  if not (public.eh_equipe()) then
    raise exception 'Sem permissão para movimentar estoque.' using errcode = 'insufficient_privilege';
  end if;

  if p_quantidade <= 0 then
    raise exception 'A quantidade do movimento deve ser positiva.' using errcode = 'check_violation';
  end if;

  v_delta := case p_tipo
    when 'ENTRADA' then p_quantidade
    when 'AJUSTE'  then p_quantidade
    else -p_quantidade                      -- SAIDA e PERDA reduzem o saldo
  end;

  insert into public.inventory (produto_id, quantidade)
  values (p_produto_id, 0)
  on conflict (produto_id) do nothing;

  -- FOR UPDATE serializa pedidos simultâneos do mesmo produto.
  select quantidade into v_saldo
  from public.inventory
  where produto_id = p_produto_id
  for update;

  v_saldo := v_saldo + v_delta;

  if v_saldo < 0 then
    raise exception 'Estoque insuficiente para o produto %.', p_produto_id
      using errcode = 'check_violation';
  end if;

  update public.inventory
  set quantidade = v_saldo
  where produto_id = p_produto_id;

  insert into public.inventory_movements
    (produto_id, tipo, quantidade, saldo_depois, motivo, pedido_id, usuario_id)
  values
    (p_produto_id, p_tipo, p_quantidade, v_saldo, p_motivo, p_pedido_id, (select auth.uid()));

  return v_saldo;
end;
$$;
