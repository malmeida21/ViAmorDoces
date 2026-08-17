-- =============================================================================
-- Vi amor doces — schema completo (migrations + dados iniciais)
--
-- COMO USAR:
--   1. Abra o painel do Supabase → SQL Editor → New query
--   2. Cole TODO o conteúdo deste arquivo
--   3. Execute (Run)
--
-- É seguro executar mais de uma vez? NÃO. Este arquivo cria as tabelas do zero.
-- Para recomeçar em um projeto de testes, rode antes:
--   drop schema public cascade; create schema public;
--   grant usage on schema public to anon, authenticated, service_role;
--   grant all on schema public to postgres;
--
-- Gerado a partir de supabase/migrations/ + supabase/seed.sql
-- =============================================================================









-- <<<<<<<<<< 20260101000000_extensoes_e_tipos.sql >>>>>>>>>>

-- =============================================================================
-- Vi amor doces — 01. Extensões, tipos de domínio e funções utilitárias
-- =============================================================================

-- No Supabase as extensões vivem no schema `extensions`, já presente no search_path.
create schema if not exists extensions;
create extension if not exists "pgcrypto" with schema extensions;  -- gen_random_uuid()
create extension if not exists "pg_trgm"  with schema extensions;  -- busca por similaridade
create extension if not exists "unaccent" with schema extensions;  -- busca ignorando acentos

-- As funções de busca são inlined pelo planejador, então quem consulta o
-- catálogo precisa enxergar o schema das extensões.
grant usage on schema extensions to anon, authenticated;

-- Schema privado: funções internas que NÃO devem ser expostas pela API REST.
create schema if not exists interno;
revoke all on schema interno from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Enums de domínio
-- -----------------------------------------------------------------------------

-- Papéis de acesso.
create type public.papel_usuario as enum (
  'CLIENTE',
  'FUNCIONARIO',
  'ENTREGADOR',
  'ADMIN'
);

-- Status do PEDIDO — nunca misturar com status de pagamento.
create type public.status_pedido as enum (
  'RECEIVED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'ASSIGNED_FOR_DELIVERY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED'
);

-- Status do PAGAMENTO.
create type public.status_pagamento as enum (
  'NOT_APPLICABLE',
  'PENDING',
  'PAID',
  'AWAITING_MANUAL_CONFIRMATION',
  'FAILED',
  'REFUNDED'
);

-- Formas de pagamento.
create type public.metodo_pagamento as enum (
  'PIX_DIRECT',
  'CARD_ONLINE',
  'ON_DELIVERY'
);

-- Preferência de pagamento quando é na entrega.
create type public.preferencia_na_entrega as enum (
  'DINHEIRO',
  'PIX',
  'CARTAO',
  'NAO_INFORMADO'
);

-- Tipos de entrega.
create type public.tipo_entrega as enum (
  'OWN_DELIVERY',   -- entregador cadastrado
  'OWNER',          -- a própria proprietária entrega
  'THIRD_PARTY',    -- iFood, Uber, 99, motoboy...
  'PICKUP'          -- retirada no local
);

-- Movimentações de estoque.
create type public.tipo_movimento_estoque as enum (
  'ENTRADA',
  'SAIDA',
  'AJUSTE',
  'PERDA'
);

-- Tipos de cupom.
create type public.tipo_cupom as enum (
  'PERCENTUAL',
  'VALOR_FIXO',
  'FRETE_GRATIS',
  'PRIMEIRA_COMPRA',
  'FIDELIDADE'
);

-- Origem de cada lançamento no ledger de pontos.
create type public.origem_pontos as enum (
  'COMPRA',
  'AVALIACAO',
  'CADASTRO',
  'ANIVERSARIO',
  'BONUS',
  'RESGATE',
  'ESTORNO',
  'EXPIRACAO',
  'AJUSTE_MANUAL'
);

-- -----------------------------------------------------------------------------
-- Funções utilitárias
-- -----------------------------------------------------------------------------

-- Mantém `atualizado_em` sempre correto, sem depender do cliente.
create or replace function interno.tocar_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- Remove tudo que não for dígito.
create or replace function public.apenas_digitos(texto text)
returns text
language sql
immutable
parallel safe
as $$
  select regexp_replace(coalesce(texto, ''), '\D', '', 'g');
$$;

-- ---------------------------------------------------------------------------
-- Validação de CPF pelos dígitos verificadores.
-- O frontend também valida, mas a regra de verdade vive aqui: um INSERT feito
-- direto pela API precisa ser rejeitado do mesmo jeito.
-- ---------------------------------------------------------------------------
create or replace function public.cpf_valido(cpf text)
returns boolean
language plpgsql
immutable
parallel safe
as $$
declare
  numeros text;
  soma    int;
  resto   int;
  i       int;
  dig1    int;
  dig2    int;
begin
  numeros := public.apenas_digitos(cpf);

  -- Precisa ter 11 dígitos.
  if length(numeros) <> 11 then
    return false;
  end if;

  -- Rejeita sequências como 111.111.111-11, que passam no cálculo mas são inválidas.
  if numeros ~ '^(\d)\1{10}$' then
    return false;
  end if;

  -- Primeiro dígito verificador.
  soma := 0;
  for i in 1..9 loop
    soma := soma + (substring(numeros from i for 1))::int * (11 - i);
  end loop;
  resto := (soma * 10) % 11;
  dig1  := case when resto >= 10 then 0 else resto end;

  if dig1 <> (substring(numeros from 10 for 1))::int then
    return false;
  end if;

  -- Segundo dígito verificador.
  soma := 0;
  for i in 1..10 loop
    soma := soma + (substring(numeros from i for 1))::int * (12 - i);
  end loop;
  resto := (soma * 10) % 11;
  dig2  := case when resto >= 10 then 0 else resto end;

  return dig2 = (substring(numeros from 11 for 1))::int;
end;
$$;

-- ---------------------------------------------------------------------------
-- Validação de telefone brasileiro: DDD válido (11–99) + 8 dígitos (fixo)
-- ou 9 dígitos começando em 9 (celular).
-- ---------------------------------------------------------------------------
create or replace function public.telefone_valido(telefone text)
returns boolean
language sql
immutable
parallel safe
as $$
  -- POSIX não aceita grupos `(?:...)`, então usamos grupo comum.
  select public.apenas_digitos(telefone) ~ '^[1-9][1-9]([2-8][0-9]{7}|9[0-9]{8})$';
$$;

-- Normaliza texto para busca: minúsculo e sem acento.
create or replace function public.normalizar_busca(texto text)
returns text
language sql
immutable
parallel safe
as $$
  select lower(extensions.unaccent(coalesce(texto, '')));
$$;


-- <<<<<<<<<< 20260101000100_identidade.sql >>>>>>>>>>

-- =============================================================================
-- Vi amor doces — 02. Identidade, papéis e endereços
-- =============================================================================

-- -----------------------------------------------------------------------------
-- profiles — espelho de auth.users com os dados de negócio.
-- CPF e telefone são obrigatórios e validados no próprio banco.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  nome_completo    text        not null check (length(btrim(nome_completo)) between 3 and 120),
  cpf              text        not null,
  telefone         text        not null,
  email            text        not null check (position('@' in email) > 1),
  data_nascimento  date,
  foto_url         text,
  aceite_lgpd_em   timestamptz not null default now(),
  aceite_termos_em timestamptz not null default now(),
  ativo            boolean     not null default true,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now(),

  -- Armazenamos somente dígitos; a máscara é responsabilidade da interface.
  constraint profiles_cpf_apenas_digitos check (cpf ~ '^[0-9]{11}$'),
  constraint profiles_cpf_valido         check (public.cpf_valido(cpf)),
  constraint profiles_telefone_valido    check (public.telefone_valido(telefone)),
  -- Aniversário coerente: nada de data futura nem de 130 anos atrás.
  constraint profiles_nascimento_coerente check (
    data_nascimento is null
    or (data_nascimento > current_date - interval '130 years' and data_nascimento <= current_date)
  )
);

-- Unicidade exigida pela regra de negócio.
create unique index profiles_cpf_unico      on public.profiles (cpf);
create unique index profiles_telefone_unico on public.profiles (telefone);
create unique index profiles_email_unico    on public.profiles (lower(email));
create index profiles_nome_busca on public.profiles using gin (public.normalizar_busca(nome_completo) extensions.gin_trgm_ops);
-- Aniversariantes do dia, para o bônus de fidelidade.
create index profiles_aniversario on public.profiles (
  (extract(month from data_nascimento)),
  (extract(day from data_nascimento))
) where data_nascimento is not null;

create trigger profiles_atualizado_em
  before update on public.profiles
  for each row execute function interno.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- user_roles — um usuário pode acumular papéis (ex.: funcionário que entrega).
-- -----------------------------------------------------------------------------
create table public.user_roles (
  id          uuid primary key default extensions.gen_random_uuid(),
  usuario_id  uuid not null references public.profiles (id) on delete cascade,
  papel       public.papel_usuario not null,
  concedido_por uuid references public.profiles (id) on delete set null,
  criado_em   timestamptz not null default now(),

  constraint user_roles_unico unique (usuario_id, papel)
);

create index user_roles_usuario on public.user_roles (usuario_id);
create index user_roles_papel   on public.user_roles (papel);

-- -----------------------------------------------------------------------------
-- Funções de autorização.
--
-- SECURITY DEFINER + search_path fixo: elas leem `user_roles` ignorando o RLS,
-- o que evita a recursão infinita de uma política que consulta a própria tabela
-- que está protegendo. O search_path travado impede sequestro por schema.
-- -----------------------------------------------------------------------------
create or replace function public.tem_papel(papel_procurado public.papel_usuario)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.usuario_id
    where ur.usuario_id = (select auth.uid())
      and ur.papel = papel_procurado
      and p.ativo
  );
$$;

create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.tem_papel('ADMIN');
$$;

-- Equipe interna: admin ou funcionário.
create or replace function public.eh_equipe()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.tem_papel('ADMIN') or public.tem_papel('FUNCIONARIO');
$$;

create or replace function public.eh_entregador()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.tem_papel('ENTREGADOR');
$$;

-- -----------------------------------------------------------------------------
-- customers — dados comerciais do cliente, separados do perfil.
-- -----------------------------------------------------------------------------
create table public.customers (
  id                 uuid primary key default extensions.gen_random_uuid(),
  profile_id         uuid not null unique references public.profiles (id) on delete cascade,
  aceita_marketing   boolean not null default false,
  observacoes_internas text,
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);

create trigger customers_atualizado_em
  before update on public.customers
  for each row execute function interno.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- employees — funcionários, com permissões configuráveis pelo admin.
-- -----------------------------------------------------------------------------
create table public.employees (
  id                       uuid primary key default extensions.gen_random_uuid(),
  profile_id               uuid not null unique references public.profiles (id) on delete cascade,
  cargo                    text,
  pode_gerenciar_produtos  boolean not null default false,
  pode_gerenciar_pedidos   boolean not null default true,
  pode_confirmar_pagamento boolean not null default false,
  pode_ver_relatorios      boolean not null default false,
  ativo                    boolean not null default true,
  criado_em                timestamptz not null default now(),
  atualizado_em            timestamptz not null default now()
);

create trigger employees_atualizado_em
  before update on public.employees
  for each row execute function interno.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- delivery_drivers — entregadores. As duas permissões abaixo controlam o que
-- ele enxerga e pode fazer no app de entrega.
-- -----------------------------------------------------------------------------
create table public.delivery_drivers (
  id                       uuid primary key default extensions.gen_random_uuid(),
  profile_id               uuid not null unique references public.profiles (id) on delete cascade,
  foto_url                 text,
  observacoes              text,
  pode_confirmar_pagamento boolean not null default false,
  pode_ver_valor_pedido    boolean not null default false,
  ativo                    boolean not null default true,
  criado_em                timestamptz not null default now(),
  atualizado_em            timestamptz not null default now()
);

create index delivery_drivers_ativo on public.delivery_drivers (ativo) where ativo;

create trigger delivery_drivers_atualizado_em
  before update on public.delivery_drivers
  for each row execute function interno.tocar_atualizado_em();

-- Descobre o registro de entregador do usuário logado.
create or replace function public.meu_id_entregador()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select d.id
  from public.delivery_drivers d
  where d.profile_id = (select auth.uid())
    and d.ativo
  limit 1;
$$;

-- -----------------------------------------------------------------------------
-- addresses — endereços do cliente.
-- -----------------------------------------------------------------------------
create table public.addresses (
  id            uuid primary key default extensions.gen_random_uuid(),
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  apelido       text,
  cep           text not null check (cep ~ '^[0-9]{8}$'),
  logradouro    text not null check (length(btrim(logradouro)) > 2),
  numero        text not null,
  complemento   text,
  bairro        text not null check (length(btrim(bairro)) > 1),
  cidade        text not null check (length(btrim(cidade)) > 1),
  uf            char(2) not null check (uf ~ '^[A-Z]{2}$'),
  referencia    text,
  latitude      numeric(10, 7),
  longitude     numeric(10, 7),
  principal     boolean not null default false,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index addresses_profile on public.addresses (profile_id);
-- Garante um único endereço principal por cliente.
create unique index addresses_um_principal
  on public.addresses (profile_id) where principal;

create trigger addresses_atualizado_em
  before update on public.addresses
  for each row execute function interno.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- Provisionamento automático do perfil no cadastro.
--
-- Roda como trigger em auth.users lendo o `raw_user_meta_data` enviado no
-- signUp. Os CHECKs da tabela continuam valendo: um cadastro sem CPF válido
-- ou sem telefone falha aqui e o usuário não é criado.
-- -----------------------------------------------------------------------------
create or replace function interno.provisionar_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cpf      text := public.apenas_digitos(new.raw_user_meta_data ->> 'cpf');
  v_telefone text := public.apenas_digitos(new.raw_user_meta_data ->> 'telefone');
  v_nome     text := btrim(coalesce(new.raw_user_meta_data ->> 'nome_completo', ''));
  v_nascimento date;
begin
  if v_nome = '' then
    raise exception 'O nome completo é obrigatório.' using errcode = 'check_violation';
  end if;

  if not public.cpf_valido(v_cpf) then
    raise exception 'CPF inválido ou não informado.' using errcode = 'check_violation';
  end if;

  if not public.telefone_valido(v_telefone) then
    raise exception 'Telefone inválido ou não informado.' using errcode = 'check_violation';
  end if;

  begin
    v_nascimento := nullif(new.raw_user_meta_data ->> 'data_nascimento', '')::date;
  exception when others then
    v_nascimento := null;
  end;

  insert into public.profiles (id, nome_completo, cpf, telefone, email, data_nascimento)
  values (new.id, v_nome, v_cpf, v_telefone, new.email, v_nascimento);

  -- Todo mundo nasce cliente. Papéis internos são concedidos pelo admin depois.
  insert into public.user_roles (usuario_id, papel) values (new.id, 'CLIENTE');
  insert into public.customers (profile_id) values (new.id);

  return new;
end;
$$;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function interno.provisionar_novo_usuario();


-- <<<<<<<<<< 20260101000200_catalogo.sql >>>>>>>>>>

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


-- <<<<<<<<<< 20260101000300_pedidos.sql >>>>>>>>>>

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


-- <<<<<<<<<< 20260101000400_fidelidade_avaliacoes_config.sql >>>>>>>>>>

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


-- <<<<<<<<<< 20260101000500_rls.sql >>>>>>>>>>

-- =============================================================================
-- Vi amor doces — 06. Row Level Security
--
-- Regra da casa: RLS habilitada em TODAS as tabelas. O frontend é conveniência;
-- a autorização de verdade acontece aqui. Nenhuma política concede acesso
-- amplo a `anon` além do catálogo público.
-- =============================================================================

alter table public.profiles                     enable row level security;
alter table public.user_roles                   enable row level security;
alter table public.customers                    enable row level security;
alter table public.employees                    enable row level security;
alter table public.delivery_drivers             enable row level security;
alter table public.addresses                    enable row level security;
alter table public.categories                   enable row level security;
alter table public.products                     enable row level security;
alter table public.product_images               enable row level security;
alter table public.inventory                    enable row level security;
alter table public.inventory_movements          enable row level security;
alter table public.carts                        enable row level security;
alter table public.cart_items                   enable row level security;
alter table public.orders                       enable row level security;
alter table public.order_items                  enable row level security;
alter table public.order_status_history         enable row level security;
alter table public.payments                     enable row level security;
alter table public.payment_transactions         enable row level security;
alter table public.deliveries                   enable row level security;
alter table public.delivery_events              enable row level security;
alter table public.third_party_delivery_services enable row level security;
alter table public.reviews                      enable row level security;
alter table public.review_replies               enable row level security;
alter table public.favorites                    enable row level security;
alter table public.loyalty_accounts             enable row level security;
alter table public.loyalty_transactions         enable row level security;
alter table public.loyalty_rewards              enable row level security;
alter table public.coupons                      enable row level security;
alter table public.coupon_usages                enable row level security;
alter table public.business_settings            enable row level security;
alter table public.opening_hours                enable row level security;
alter table public.notifications                enable row level security;
alter table public.audit_logs                   enable row level security;

-- -----------------------------------------------------------------------------
-- profiles
--
-- O entregador precisa do nome e do telefone do cliente para entregar — mas
-- não do CPF. Por isso ele NÃO recebe SELECT aqui: recebe apenas os campos
-- necessários pela view `minhas_entregas`, mais adiante.
-- -----------------------------------------------------------------------------
create policy "perfil: leio o meu"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "perfil: equipe lê todos"
  on public.profiles for select to authenticated
  using (public.eh_equipe());

create policy "perfil: atualizo o meu"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "perfil: admin atualiza qualquer um"
  on public.profiles for update to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());

-- Ninguém insere perfil pela API: quem cria é a trigger do cadastro.
-- Ninguém apaga perfil pela API: a remoção acontece via auth.users.

-- -----------------------------------------------------------------------------
-- user_roles — só o admin distribui papéis.
-- -----------------------------------------------------------------------------
create policy "papeis: leio os meus"
  on public.user_roles for select to authenticated
  using (usuario_id = (select auth.uid()));

create policy "papeis: equipe lê todos"
  on public.user_roles for select to authenticated
  using (public.eh_equipe());

create policy "papeis: admin gerencia"
  on public.user_roles for all to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());

-- -----------------------------------------------------------------------------
-- customers / employees / delivery_drivers
-- -----------------------------------------------------------------------------
create policy "clientes: leio o meu"
  on public.customers for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "clientes: equipe gerencia"
  on public.customers for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

create policy "funcionarios: leio o meu"
  on public.employees for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "funcionarios: admin gerencia"
  on public.employees for all to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());

create policy "entregadores: leio o meu"
  on public.delivery_drivers for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "entregadores: equipe lê"
  on public.delivery_drivers for select to authenticated
  using (public.eh_equipe());

create policy "entregadores: admin gerencia"
  on public.delivery_drivers for all to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());

-- -----------------------------------------------------------------------------
-- addresses — endereço é dado pessoal: só o dono e a equipe.
-- -----------------------------------------------------------------------------
create policy "enderecos: gerencio os meus"
  on public.addresses for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create policy "enderecos: equipe lê"
  on public.addresses for select to authenticated
  using (public.eh_equipe());

-- -----------------------------------------------------------------------------
-- Catálogo — leitura pública apenas do que está ativo.
-- -----------------------------------------------------------------------------
create policy "categorias: leitura publica"
  on public.categories for select to anon, authenticated
  using (ativa or public.eh_equipe());

create policy "categorias: equipe gerencia"
  on public.categories for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

create policy "produtos: leitura publica"
  on public.products for select to anon, authenticated
  using (ativo or public.eh_equipe());

create policy "produtos: equipe gerencia"
  on public.products for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

create policy "imagens: leitura publica"
  on public.product_images for select to anon, authenticated
  using (
    exists (select 1 from public.products p where p.id = produto_id and (p.ativo or public.eh_equipe()))
  );

create policy "imagens: equipe gerencia"
  on public.product_images for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

-- Estoque é informação interna: o cliente vê disponibilidade pela view pública.
create policy "estoque: equipe lê"
  on public.inventory for select to authenticated
  using (public.eh_equipe());

create policy "estoque: equipe gerencia"
  on public.inventory for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

create policy "movimentos: equipe lê"
  on public.inventory_movements for select to authenticated
  using (public.eh_equipe());

-- -----------------------------------------------------------------------------
-- Carrinho — estritamente pessoal.
-- -----------------------------------------------------------------------------
create policy "carrinho: gerencio o meu"
  on public.carts for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create policy "itens do carrinho: gerencio os meus"
  on public.cart_items for all to authenticated
  using (
    exists (select 1 from public.carts c where c.id = cart_id and c.profile_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.carts c where c.id = cart_id and c.profile_id = (select auth.uid()))
  );

-- -----------------------------------------------------------------------------
-- Pedidos
--
-- Cliente: só os seus. Entregador: só os que foram atribuídos a ele.
-- Ninguém cria pedido por INSERT direto — o caminho é a função `criar_pedido`,
-- que recalcula os valores no servidor.
-- -----------------------------------------------------------------------------
create policy "pedidos: leio os meus"
  on public.orders for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "pedidos: equipe lê todos"
  on public.orders for select to authenticated
  using (public.eh_equipe());

create policy "pedidos: entregador lê os atribuidos"
  on public.orders for select to authenticated
  using (public.eh_meu_pedido_de_entrega(id));

create policy "pedidos: equipe atualiza"
  on public.orders for update to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

create policy "itens: leio os dos meus pedidos"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = pedido_id
        and (
          o.profile_id = (select auth.uid())
          or public.eh_equipe()
          or public.eh_meu_pedido_de_entrega(o.id)
        )
    )
  );

create policy "itens: equipe gerencia"
  on public.order_items for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

create policy "historico: leio o dos meus pedidos"
  on public.order_status_history for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = pedido_id
        and (o.profile_id = (select auth.uid()) or public.eh_equipe())
    )
  );

-- -----------------------------------------------------------------------------
-- Pagamentos
--
-- Nenhum papel pode alterar `status` por UPDATE direto: quem muda é a função
-- `confirmar_pagamento` (com regra de permissão) ou a Edge Function do webhook,
-- que usa a service role e ignora RLS.
-- -----------------------------------------------------------------------------
create policy "pagamentos: leio o dos meus pedidos"
  on public.payments for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = pedido_id and o.profile_id = (select auth.uid())
    )
  );

create policy "pagamentos: equipe lê"
  on public.payments for select to authenticated
  using (public.eh_equipe());

-- O entregador só vê o valor se o admin tiver concedido essa permissão.
create policy "pagamentos: entregador autorizado lê"
  on public.payments for select to authenticated
  using (
    public.eh_meu_pedido_de_entrega(pedido_id)
    and exists (
      select 1 from public.delivery_drivers d
      where d.id = public.meu_id_entregador() and d.pode_ver_valor_pedido
    )
  );

-- Transações do intermediador: só a equipe enxerga o payload bruto.
create policy "transacoes: equipe lê"
  on public.payment_transactions for select to authenticated
  using (public.eh_equipe());

-- -----------------------------------------------------------------------------
-- Entregas — o entregador enxerga APENAS as dele. Testado por política, não por UI.
-- -----------------------------------------------------------------------------
create policy "entregas: cliente lê a do seu pedido"
  on public.deliveries for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = pedido_id and o.profile_id = (select auth.uid())
    )
  );

create policy "entregas: equipe gerencia"
  on public.deliveries for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

create policy "entregas: entregador lê as suas"
  on public.deliveries for select to authenticated
  using (entregador_id = public.meu_id_entregador());

-- O entregador atualiza a própria entrega, mas não pode reatribuí-la a outro.
create policy "entregas: entregador atualiza as suas"
  on public.deliveries for update to authenticated
  using (entregador_id = public.meu_id_entregador())
  with check (entregador_id = public.meu_id_entregador());

create policy "eventos de entrega: leitura autorizada"
  on public.delivery_events for select to authenticated
  using (
    exists (
      select 1 from public.deliveries d
      join public.orders o on o.id = d.pedido_id
      where d.id = delivery_id
        and (
          o.profile_id = (select auth.uid())
          or public.eh_equipe()
          or d.entregador_id = public.meu_id_entregador()
        )
    )
  );

create policy "eventos de entrega: registro os meus"
  on public.delivery_events for insert to authenticated
  with check (
    public.eh_equipe()
    or exists (
      select 1 from public.deliveries d
      where d.id = delivery_id and d.entregador_id = public.meu_id_entregador()
    )
  );

create policy "servicos terceiros: leitura interna"
  on public.third_party_delivery_services for select to authenticated
  using (public.eh_equipe() or public.eh_entregador());

create policy "servicos terceiros: admin gerencia"
  on public.third_party_delivery_services for all to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());

-- -----------------------------------------------------------------------------
-- Avaliações — leitura pública das aprovadas; escrita validada por trigger.
-- -----------------------------------------------------------------------------
create policy "avaliacoes: leitura publica"
  on public.reviews for select to anon, authenticated
  using ((aprovada and not oculta) or profile_id = (select auth.uid()) or public.eh_equipe());

create policy "avaliacoes: crio as minhas"
  on public.reviews for insert to authenticated
  with check (profile_id = (select auth.uid()));

create policy "avaliacoes: edito as minhas"
  on public.reviews for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create policy "avaliacoes: equipe modera"
  on public.reviews for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

create policy "respostas: leitura publica"
  on public.review_replies for select to anon, authenticated
  using (true);

create policy "respostas: equipe responde"
  on public.review_replies for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

-- -----------------------------------------------------------------------------
-- Favoritos
-- -----------------------------------------------------------------------------
create policy "favoritos: gerencio os meus"
  on public.favorites for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Fidelidade — saldo e extrato são só leitura para o cliente. Lançar pontos
-- passa obrigatoriamente por `interno.lancar_pontos`.
-- -----------------------------------------------------------------------------
create policy "pontos: leio o meu saldo"
  on public.loyalty_accounts for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "pontos: equipe lê saldos"
  on public.loyalty_accounts for select to authenticated
  using (public.eh_equipe());

create policy "extrato: leio o meu"
  on public.loyalty_transactions for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "extrato: equipe lê"
  on public.loyalty_transactions for select to authenticated
  using (public.eh_equipe());

create policy "recompensas: leitura publica"
  on public.loyalty_rewards for select to anon, authenticated
  using (ativo or public.eh_equipe());

create policy "recompensas: admin gerencia"
  on public.loyalty_rewards for all to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());

-- -----------------------------------------------------------------------------
-- Cupons — o cliente NÃO lista cupons; ele valida um código pela função
-- `validar_cupom`. Isso evita varrer a tabela atrás de códigos ativos.
-- -----------------------------------------------------------------------------
create policy "cupons: equipe gerencia"
  on public.coupons for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());

create policy "uso de cupom: leio o meu"
  on public.coupon_usages for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "uso de cupom: equipe lê"
  on public.coupon_usages for select to authenticated
  using (public.eh_equipe());

-- -----------------------------------------------------------------------------
-- Configurações — a tabela inteira contém dados bancários, então só a equipe
-- a lê. O público consome a view `configuracoes_publicas`.
-- -----------------------------------------------------------------------------
create policy "configuracoes: equipe lê"
  on public.business_settings for select to authenticated
  using (public.eh_equipe());

create policy "configuracoes: admin edita"
  on public.business_settings for update to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());

create policy "horarios: leitura publica"
  on public.opening_hours for select to anon, authenticated
  using (true);

create policy "horarios: admin gerencia"
  on public.opening_hours for all to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());

-- -----------------------------------------------------------------------------
-- Notificações
-- -----------------------------------------------------------------------------
create policy "notificacoes: leio as minhas"
  on public.notifications for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "notificacoes: marco como lida"
  on public.notifications for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create policy "notificacoes: equipe envia"
  on public.notifications for insert to authenticated
  with check (public.eh_equipe());

-- -----------------------------------------------------------------------------
-- Auditoria — leitura somente para admin, e ninguém escreve pela API.
-- Os registros entram apenas pelas triggers SECURITY DEFINER.
-- -----------------------------------------------------------------------------
create policy "auditoria: admin lê"
  on public.audit_logs for select to authenticated
  using (public.eh_admin());

-- =============================================================================
-- Views públicas / de apoio
--
-- security_invoker = on faz a view respeitar o RLS de quem consulta, em vez de
-- rodar com os privilégios do dono. Sem isso, uma view viraria um bypass.
-- =============================================================================

-- Vitrine: dados da loja que podem ser públicos. Sem chave PIX, sem conta.
create view public.configuracoes_publicas
with (security_invoker = off) as
  select
    nome_loja,
    logo_url,
    instagram,
    whatsapp,
    email_contato,
    endereco,
    sobre,
    taxa_entrega_padrao,
    pedido_minimo,
    frete_gratis_acima,
    antecedencia_minima_horas,
    pontos_por_real,
    fidelidade_ativa,
    pix_ativo,
    cartao_ativo,
    pagamento_entrega_ativo
  from public.business_settings
  where id;

grant select on public.configuracoes_publicas to anon, authenticated;

-- Disponibilidade do produto sem expor a quantidade exata em estoque.
create view public.produtos_disponibilidade
with (security_invoker = off) as
  select
    p.id as produto_id,
    case
      when not p.controla_estoque then true
      else coalesce(i.quantidade, 0) > 0
    end as disponivel
  from public.products p
  left join public.inventory i on i.produto_id = p.id
  where p.ativo;

grant select on public.produtos_disponibilidade to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Painel do entregador: exatamente os campos que ele precisa, e nada além.
-- Sem CPF, sem e-mail do cliente, sem dados de outros pedidos.
-- -----------------------------------------------------------------------------
create view public.minhas_entregas
with (security_invoker = off) as
  select
    d.id                as entrega_id,
    d.pedido_id,
    o.numero,
    o.status,
    o.status_pagamento,
    o.metodo_pagamento,
    o.preferencia_entrega,
    o.data_desejada,
    o.janela_horario,
    o.observacoes,
    d.atribuida_em,
    d.saiu_em,
    d.entregue_em,
    d.recebido_por,
    d.foto_comprovante_url,
    p.nome_completo     as cliente_nome,
    p.telefone          as cliente_telefone,
    o.endereco_snapshot,
    -- O valor só aparece se o admin autorizou este entregador.
    case when dd.pode_ver_valor_pedido then o.total end as total,
    dd.pode_confirmar_pagamento
  from public.deliveries d
  join public.orders   o  on o.id = d.pedido_id
  join public.profiles p  on p.id = o.profile_id
  join public.delivery_drivers dd on dd.id = d.entregador_id
  where d.entregador_id = public.meu_id_entregador();

grant select on public.minhas_entregas to authenticated;

-- =============================================================================
-- Permissões de tabela
--
-- RLS filtra LINHAS, mas o Postgres exige antes o privilégio na TABELA. Sem
-- estes grants, toda consulta volta "permissão negada" mesmo com política
-- correta. O Supabase costuma configurar isso por default privileges; deixamos
-- explícito para que o schema funcione em qualquer projeto.
--
-- Conceder DML amplo aqui é seguro porque nenhuma linha passa sem uma política
-- permissiva — e `anon` recebe apenas leitura.
-- =============================================================================

grant usage on schema public to anon, authenticated;

grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- Vale também para o que for criado depois desta migration.
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated;


-- <<<<<<<<<< 20260101000600_regras_negocio.sql >>>>>>>>>>

-- =============================================================================
-- Vi amor doces — 07. Regras de negócio no servidor
--
-- Tudo que envolve dinheiro, estoque, status ou pontos passa por aqui. O
-- frontend nunca informa preço nem total: ele diz o que quer comprar e o
-- servidor calcula. Assim, adulterar o payload no navegador não muda o valor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- PIX — payload EMV "copia e cola" (BR Code)
-- -----------------------------------------------------------------------------

-- CRC16/CCITT-FALSE, exigido pelo padrão do Banco Central.
create or replace function interno.crc16_ccitt(dados text)
returns text
language plpgsql
immutable
as $$
declare
  crc  int := 65535;   -- 0xFFFF
  i    int;
  j    int;
  byte int;
begin
  for i in 1..length(dados) loop
    byte := ascii(substring(dados from i for 1));
    crc  := crc # (byte << 8);
    crc  := crc & 65535;

    for j in 1..8 loop
      if (crc & 32768) <> 0 then          -- bit mais significativo ligado
        crc := ((crc << 1) # 4129) & 65535;  -- 0x1021
      else
        crc := (crc << 1) & 65535;
      end if;
    end loop;
  end loop;

  return upper(lpad(to_hex(crc), 4, '0'));
end;
$$;

-- Monta um campo EMV: id + tamanho (2 dígitos) + valor.
create or replace function interno.emv(id text, valor text)
returns text
language sql
immutable
as $$
  select case
    when valor is null or valor = '' then ''
    else id || lpad(length(valor)::text, 2, '0') || valor
  end;
$$;

-- Normaliza texto para o padrão do BR Code: sem acento, maiúsculo, ASCII.
create or replace function interno.texto_pix(texto text, limite int)
returns text
language sql
immutable
as $$
  select substring(
    upper(regexp_replace(extensions.unaccent(coalesce(texto, '')), '[^a-zA-Z0-9 ]', '', 'g'))
    from 1 for limite
  );
$$;

-- Gera o "copia e cola" do PIX para um pedido específico.
create or replace function interno.gerar_payload_pix(
  p_chave     text,
  p_recebedor text,
  p_cidade    text,
  p_valor     numeric,
  p_referencia text
)
returns text
language plpgsql
immutable
as $$
declare
  v_mai      text;
  v_payload  text;
  v_ref      text;
begin
  v_ref := interno.texto_pix(p_referencia, 25);
  if v_ref = '' then
    v_ref := '***';
  end if;

  -- Merchant Account Information: domínio do PIX + chave.
  v_mai := interno.emv('00', 'br.gov.bcb.pix') || interno.emv('01', p_chave);

  v_payload :=
      interno.emv('00', '01')                                     -- payload format
   || interno.emv('26', v_mai)                                    -- conta PIX
   || interno.emv('52', '0000')                                   -- categoria do comerciante
   || interno.emv('53', '986')                                    -- moeda: BRL
   || interno.emv('54', to_char(p_valor, 'FM999999990.00'))       -- valor
   || interno.emv('58', 'BR')                                     -- país
   || interno.emv('59', interno.texto_pix(p_recebedor, 25))       -- recebedor
   || interno.emv('60', interno.texto_pix(p_cidade, 15))          -- cidade
   || interno.emv('62', interno.emv('05', v_ref))                 -- referência do pedido
   || '6304';                                                     -- CRC (id + tamanho)

  return v_payload || interno.crc16_ccitt(v_payload);
end;
$$;

-- -----------------------------------------------------------------------------
-- Cupons — validação no servidor, devolvendo só o resultado.
-- -----------------------------------------------------------------------------
create or replace function public.validar_cupom(p_codigo text, p_subtotal numeric)
returns table (valido boolean, motivo text, tipo public.tipo_cupom, desconto numeric)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  c        public.coupons;
  v_usos   int;
  v_desconto numeric := 0;
  v_uid    uuid := (select auth.uid());
begin
  if v_uid is null then
    return query select false, 'Entre na sua conta para usar um cupom.', null::public.tipo_cupom, 0::numeric;
    return;
  end if;

  select * into c from public.coupons where codigo = upper(btrim(p_codigo));

  -- Mensagem genérica de propósito: não revela se o código existe.
  if c.id is null or not c.ativo then
    return query select false, 'Cupom inválido.', null::public.tipo_cupom, 0::numeric;
    return;
  end if;

  if c.inicia_em is not null and now() < c.inicia_em then
    return query select false, 'Este cupom ainda não está valendo.', c.tipo, 0::numeric;
    return;
  end if;

  if c.expira_em is not null and now() > c.expira_em then
    return query select false, 'Este cupom já expirou.', c.tipo, 0::numeric;
    return;
  end if;

  if c.limite_uso_total is not null and c.usos >= c.limite_uso_total then
    return query select false, 'Este cupom esgotou.', c.tipo, 0::numeric;
    return;
  end if;

  if p_subtotal < c.valor_minimo_pedido then
    return query select false,
      format('Este cupom vale a partir de R$ %s.', to_char(c.valor_minimo_pedido, 'FM999990.00')),
      c.tipo, 0::numeric;
    return;
  end if;

  select count(*) into v_usos
  from public.coupon_usages
  where cupom_id = c.id and profile_id = v_uid;

  if v_usos >= c.limite_uso_cliente then
    return query select false, 'Você já utilizou este cupom.', c.tipo, 0::numeric;
    return;
  end if;

  if c.tipo = 'PRIMEIRA_COMPRA' and exists (
    select 1 from public.orders o
    where o.profile_id = v_uid
      and o.status not in ('RECEIVED', 'CANCELLED')
  ) then
    return query select false, 'Este cupom é exclusivo para a primeira compra.', c.tipo, 0::numeric;
    return;
  end if;

  v_desconto := case c.tipo
    when 'PERCENTUAL'   then round(p_subtotal * c.valor / 100, 2)
    when 'FRETE_GRATIS' then 0                   -- aplicado sobre a taxa, não sobre o subtotal
    else least(c.valor, p_subtotal)
  end;

  if c.desconto_maximo is not null then
    v_desconto := least(v_desconto, c.desconto_maximo);
  end if;

  return query select true, 'Cupom aplicado!', c.tipo, v_desconto;
end;
$$;

-- -----------------------------------------------------------------------------
-- Agenda — a data desejada é aceitável?
-- -----------------------------------------------------------------------------
create or replace function public.data_disponivel(p_data date, p_janela text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  cfg          public.business_settings;
  v_pedidos    int;
  v_capacidade int;
  v_janela     text := replace(coalesce(p_janela, ''), ' ', '');
  v_inicio     time;
  v_fim        time;
begin
  select * into cfg from public.business_settings where id;

  -- Antecedência mínima de produção.
  if p_data < (current_date + make_interval(hours => coalesce(cfg.antecedencia_minima_horas, 0)))::date then
    return false;
  end if;

  -- A loja funciona nesse dia da semana?
  if not exists (
    select 1 from public.opening_hours
    where dia_semana = extract(dow from p_data)::int and ativo
  ) then
    return false;
  end if;

  if p_janela is null or v_janela !~ '^[0-9]{2}:[0-9]{2}-[0-9]{2}:[0-9]{2}$' then
    return false;
  end if;

  v_inicio := split_part(v_janela, '-', 1)::time;
  v_fim := split_part(v_janela, '-', 2)::time;

  if v_inicio >= v_fim then
    return false;
  end if;

  -- Capacidade de produção do dia.
  select count(*) into v_pedidos
  from public.orders
  where data_desejada = p_data and status <> 'CANCELLED';

  select min(capacidade_pedidos) into v_capacidade
  from public.opening_hours
  where dia_semana = extract(dow from p_data)::int and ativo and capacidade_pedidos is not null;

  v_capacidade := coalesce(v_capacidade, cfg.limite_pedidos_por_dia);

  if v_capacidade is not null and v_pedidos >= v_capacidade then
    return false;
  end if;

  -- A janela enviada precisa caber em um horário configurado.
  return exists (
    select 1 from public.opening_hours
    where dia_semana = extract(dow from p_data)::int
      and ativo
      and v_inicio >= abre
      and v_fim <= fecha
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- criar_pedido — a função mais crítica do sistema.
--
-- Recebe apenas intenções (produto, quantidade, endereço, data, forma de
-- pagamento) e devolve o pedido criado. Preço, desconto, taxa e total são
-- calculados aqui a partir do banco.
-- -----------------------------------------------------------------------------
create or replace function public.criar_pedido(
  p_itens             jsonb,        -- [{ "produto_id": uuid, "quantidade": int, "observacao": text }]
  p_tipo_entrega      public.tipo_entrega,
  p_metodo_pagamento  public.metodo_pagamento,
  p_data_desejada     date,
  p_janela_horario    text,
  p_endereco_id       uuid    default null,
  p_cupom_codigo      text    default null,
  p_pontos_resgatar   int     default 0,
  p_observacoes       text    default null,
  p_preferencia_entrega public.preferencia_na_entrega default null
)
returns public.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid        uuid := (select auth.uid());
  cfg          public.business_settings;
  item         jsonb;
  prod         public.products;
  v_qtd        int;
  v_obs        text;
  v_preco      numeric;
  v_subtotal   numeric := 0;
  v_desconto   numeric := 0;
  v_desconto_pontos numeric := 0;
  v_taxa       numeric := 0;
  v_total      numeric;
  v_pedido     public.orders;
  v_endereco   public.addresses;
  v_snapshot   jsonb := null;
  v_cupom      public.coupons;
  v_cupom_res  record;
  v_saldo      int;
  v_pontos_valor numeric;
  v_pontos_gerados int := 0;
  v_disponivel numeric;
begin
  if v_uid is null then
    raise exception 'É necessário estar logado para fazer um pedido.'
      using errcode = 'insufficient_privilege';
  end if;

  if p_itens is null or jsonb_array_length(p_itens) = 0 then
    raise exception 'Adicione ao menos um produto ao pedido.' using errcode = 'check_violation';
  end if;

  select * into cfg from public.business_settings where id;

  -- ---- Data e horário ------------------------------------------------------
  if not public.data_disponivel(p_data_desejada, p_janela_horario) then
    raise exception 'A data escolhida não está disponível para entrega.'
      using errcode = 'check_violation';
  end if;

  -- ---- Endereço ------------------------------------------------------------
  if p_tipo_entrega <> 'PICKUP' then
    if p_endereco_id is null then
      raise exception 'Escolha um endereço para a entrega.' using errcode = 'check_violation';
    end if;

    select * into v_endereco
    from public.addresses
    where id = p_endereco_id and profile_id = v_uid;   -- o endereço tem que ser do cliente

    if v_endereco.id is null then
      raise exception 'Endereço não encontrado.' using errcode = 'check_violation';
    end if;

    v_snapshot := jsonb_build_object(
      'cep', v_endereco.cep,
      'logradouro', v_endereco.logradouro,
      'numero', v_endereco.numero,
      'complemento', v_endereco.complemento,
      'bairro', v_endereco.bairro,
      'cidade', v_endereco.cidade,
      'uf', v_endereco.uf,
      'referencia', v_endereco.referencia
    );

    v_taxa := coalesce(cfg.taxa_entrega_padrao, 0);
  end if;

  -- ---- Cria o pedido com valores zerados; os itens ajustam em seguida ------
  insert into public.orders (
    profile_id, metodo_pagamento, preferencia_entrega, tipo_entrega,
    endereco_id, endereco_snapshot, data_desejada, janela_horario,
    subtotal, desconto, desconto_pontos, taxa_entrega, total, observacoes,
    status_pagamento
  )
  values (
    v_uid, p_metodo_pagamento,
    case when p_metodo_pagamento = 'ON_DELIVERY'
         then coalesce(p_preferencia_entrega, 'NAO_INFORMADO') end,
    p_tipo_entrega,
    case when p_tipo_entrega = 'PICKUP' then null else p_endereco_id end,
    v_snapshot, p_data_desejada, p_janela_horario,
    0, 0, 0, 0, 0, p_observacoes,
    'PENDING'
  )
  returning * into v_pedido;

  -- ---- Itens: preço vem do banco, nunca do cliente ------------------------
  for item in select * from jsonb_array_elements(p_itens)
  loop
    v_qtd := coalesce((item ->> 'quantidade')::int, 0);
    v_obs := nullif(btrim(coalesce(item ->> 'observacao', '')), '');

    if v_qtd < 1 then
      raise exception 'Quantidade inválida.' using errcode = 'check_violation';
    end if;

    select * into prod
    from public.products
    where id = (item ->> 'produto_id')::uuid and ativo;

    if prod.id is null then
      raise exception 'Produto indisponível no momento.' using errcode = 'check_violation';
    end if;

    -- Produto que exige pagamento antecipado não vai de "pagar na entrega".
    if p_metodo_pagamento = 'ON_DELIVERY' and prod.exige_pagamento_antecipado then
      raise exception 'O produto "%" exige pagamento antecipado.', prod.nome
        using errcode = 'check_violation';
    end if;

    -- Estoque, quando o produto o controla.
    if prod.controla_estoque then
      select quantidade into v_disponivel from public.inventory where produto_id = prod.id;
      if coalesce(v_disponivel, 0) < v_qtd then
        raise exception 'Estoque insuficiente para "%".', prod.nome
          using errcode = 'check_violation';
      end if;
    end if;

    v_preco := coalesce(prod.preco_promocional, prod.preco);
    v_subtotal := v_subtotal + round(v_preco * v_qtd, 2);

    insert into public.order_items
      (pedido_id, produto_id, nome_produto, preco_unitario, quantidade, subtotal, observacao)
    values
      (v_pedido.id, prod.id, prod.nome, v_preco, v_qtd, round(v_preco * v_qtd, 2), v_obs);
  end loop;

  -- ---- Pedido mínimo -------------------------------------------------------
  if v_subtotal < coalesce(cfg.pedido_minimo, 0) then
    raise exception 'O pedido mínimo é de R$ %.',
      to_char(cfg.pedido_minimo, 'FM999990.00') using errcode = 'check_violation';
  end if;

  -- ---- Cupom ---------------------------------------------------------------
  if p_cupom_codigo is not null and btrim(p_cupom_codigo) <> '' then
    select * into v_cupom_res from public.validar_cupom(p_cupom_codigo, v_subtotal);

    if not v_cupom_res.valido then
      raise exception '%', v_cupom_res.motivo using errcode = 'check_violation';
    end if;

    select * into v_cupom from public.coupons where codigo = upper(btrim(p_cupom_codigo));

    if v_cupom.tipo = 'FRETE_GRATIS' then
      v_taxa := 0;
    else
      v_desconto := v_cupom_res.desconto;
    end if;

    update public.orders set cupom_id = v_cupom.id where id = v_pedido.id;

    insert into public.coupon_usages (cupom_id, profile_id, pedido_id, desconto)
    values (v_cupom.id, v_uid, v_pedido.id, v_desconto);

    update public.coupons set usos = usos + 1 where id = v_cupom.id;
  end if;

  -- ---- Frete grátis por valor ---------------------------------------------
  if cfg.frete_gratis_acima is not null and v_subtotal >= cfg.frete_gratis_acima then
    v_taxa := 0;
  end if;

  -- ---- Resgate de pontos ---------------------------------------------------
  if p_pontos_resgatar > 0 then
    if not coalesce(cfg.fidelidade_ativa, false) then
      raise exception 'O programa de fidelidade está indisponível.' using errcode = 'check_violation';
    end if;

    select saldo into v_saldo from public.loyalty_accounts where profile_id = v_uid;

    if coalesce(v_saldo, 0) < p_pontos_resgatar then
      raise exception 'Você não tem pontos suficientes.' using errcode = 'check_violation';
    end if;

    -- Converte pelos degraus configurados, pegando a melhor recompensa cabível.
    select valor_desconto into v_pontos_valor
    from public.loyalty_rewards
    where ativo and pontos <= p_pontos_resgatar
    order by pontos desc
    limit 1;

    if v_pontos_valor is null then
      raise exception 'Nenhum benefício disponível para essa quantidade de pontos.'
        using errcode = 'check_violation';
    end if;

    -- O desconto nunca ultrapassa o que sobrou a pagar.
    v_desconto_pontos := least(v_pontos_valor, greatest(v_subtotal - v_desconto, 0));

    perform interno.lancar_pontos(
      v_uid, -p_pontos_resgatar, 'RESGATE', v_pedido.id,
      format('Resgate no pedido #%s', v_pedido.numero)
    );
  end if;

  -- ---- Total ---------------------------------------------------------------
  v_total := round(v_subtotal - v_desconto - v_desconto_pontos + v_taxa, 2);

  -- Pontos que o pedido vai gerar (creditados só na entrega).
  if coalesce(cfg.fidelidade_ativa, false) then
    v_pontos_gerados := floor(v_total * coalesce(cfg.pontos_por_real, 0))::int;
  end if;

  update public.orders
  set subtotal        = v_subtotal,
      desconto        = v_desconto,
      desconto_pontos = v_desconto_pontos,
      taxa_entrega    = v_taxa,
      total           = v_total,
      pontos_resgatados = p_pontos_resgatar,
      pontos_gerados  = v_pontos_gerados
  where id = v_pedido.id
  returning * into v_pedido;

  -- ---- Pagamento -----------------------------------------------------------
  insert into public.payments (pedido_id, metodo, valor, status, pix_chave, pix_recebedor, pix_payload)
  values (
    v_pedido.id,
    p_metodo_pagamento,
    v_total,
    'PENDING',
    case when p_metodo_pagamento = 'PIX_DIRECT' then cfg.pix_chave end,
    case when p_metodo_pagamento = 'PIX_DIRECT' then cfg.pix_recebedor end,
    case when p_metodo_pagamento = 'PIX_DIRECT' and cfg.pix_chave is not null
         then interno.gerar_payload_pix(
                cfg.pix_chave, cfg.pix_recebedor, coalesce(cfg.pix_cidade, 'SAO PAULO'),
                v_total, 'PEDIDO' || v_pedido.numero
              )
    end
  );

  -- ---- Entrega -------------------------------------------------------------
  insert into public.deliveries (pedido_id, tipo)
  values (v_pedido.id, p_tipo_entrega);

  -- ---- Histórico, carrinho e notificação -----------------------------------
  insert into public.order_status_history (pedido_id, status_novo, observacao, usuario_id)
  values (v_pedido.id, 'RECEIVED', 'Pedido recebido', v_uid);

  delete from public.cart_items
  where cart_id in (select id from public.carts where profile_id = v_uid);

  insert into public.notifications (profile_id, tipo, titulo, mensagem, pedido_id)
  values (
    v_uid, 'PEDIDO_RECEBIDO', 'Pedido recebido! ❤️',
    format('Recebemos o seu pedido #%s. Já já a gente confirma tudo!', v_pedido.numero),
    v_pedido.id
  );

  return v_pedido;
end;
$$;

-- -----------------------------------------------------------------------------
-- Máquina de estados do pedido.
-- -----------------------------------------------------------------------------
create or replace function interno.transicao_valida(
  p_de   public.status_pedido,
  p_para public.status_pedido
)
returns boolean
language sql
immutable
as $$
  select case p_de
    when 'RECEIVED'              then p_para in ('CONFIRMED', 'CANCELLED')
    when 'CONFIRMED'             then p_para in ('PREPARING', 'CANCELLED')
    when 'PREPARING'             then p_para in ('READY', 'CANCELLED')
    when 'READY'                 then p_para in ('ASSIGNED_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')
    when 'ASSIGNED_FOR_DELIVERY' then p_para in ('OUT_FOR_DELIVERY', 'READY', 'CANCELLED')
    when 'OUT_FOR_DELIVERY'      then p_para in ('DELIVERED', 'CANCELLED')
    else false                                  -- DELIVERED e CANCELLED são finais
  end;
$$;

create or replace function public.alterar_status_pedido(
  p_pedido_id  uuid,
  p_novo_status public.status_pedido,
  p_observacao text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pedido public.orders;
  v_uid    uuid := (select auth.uid());
  v_pode_entregador boolean;
  v_status_antigo public.status_pedido;
begin
  select * into v_pedido from public.orders where id = p_pedido_id;

  if v_pedido.id is null then
    raise exception 'Pedido não encontrado.' using errcode = 'no_data_found';
  end if;

  -- Quem pode mexer: equipe sempre; entregador só nos dois status da rua.
  v_pode_entregador :=
    public.eh_meu_pedido_de_entrega(p_pedido_id)
    and p_novo_status in ('OUT_FOR_DELIVERY', 'DELIVERED');

  if not (public.eh_equipe() or v_pode_entregador) then
    raise exception 'Sem permissão para alterar este pedido.'
      using errcode = 'insufficient_privilege';
  end if;

  if not interno.transicao_valida(v_pedido.status, p_novo_status) then
    raise exception 'Não é possível mudar o pedido de % para %.',
      v_pedido.status, p_novo_status using errcode = 'check_violation';
  end if;

  -- Guarda o status anterior: o UPDATE abaixo sobrescreve `v_pedido`.
  v_status_antigo := v_pedido.status;

  -- Ao confirmar, baixa o estoque dos produtos que o controlam.
  if p_novo_status = 'CONFIRMED' then
    perform public.registrar_movimento_estoque(
      oi.produto_id, 'SAIDA', oi.quantidade,
      format('Pedido #%s confirmado', v_pedido.numero), v_pedido.id
    )
    from public.order_items oi
    join public.products p on p.id = oi.produto_id
    where oi.pedido_id = v_pedido.id and p.controla_estoque;
  end if;

  update public.orders
  set status        = p_novo_status,
      confirmado_em = case when p_novo_status = 'CONFIRMED' then now() else confirmado_em end,
      entregue_em   = case when p_novo_status = 'DELIVERED' then now() else entregue_em end,
      cancelado_em  = case when p_novo_status = 'CANCELLED' then now() else cancelado_em end,
      motivo_cancelamento = case when p_novo_status = 'CANCELLED'
                                 then coalesce(p_observacao, motivo_cancelamento)
                                 else motivo_cancelamento end
  where id = p_pedido_id
  returning * into v_pedido;

  insert into public.order_status_history
    (pedido_id, status_antigo, status_novo, observacao, usuario_id)
  values
    (p_pedido_id, v_status_antigo, p_novo_status, p_observacao, v_uid);

  -- Entrega concluída: credita os pontos da compra (uma única vez, garantido
  -- pelo índice único do ledger).
  if p_novo_status = 'DELIVERED' and v_pedido.pontos_gerados > 0 then
    begin
      perform interno.lancar_pontos(
        v_pedido.profile_id, v_pedido.pontos_gerados, 'COMPRA', v_pedido.id,
        format('Pontos do pedido #%s', v_pedido.numero)
      );
    exception when unique_violation then
      null;  -- já creditado
    end;
  end if;

  -- Devolve os pontos resgatados se o pedido for cancelado.
  if p_novo_status = 'CANCELLED' and v_pedido.pontos_resgatados > 0 then
    perform interno.lancar_pontos(
      v_pedido.profile_id, v_pedido.pontos_resgatados, 'ESTORNO', v_pedido.id,
      format('Estorno do pedido #%s', v_pedido.numero)
    );
  end if;

  insert into public.notifications (profile_id, tipo, titulo, mensagem, pedido_id)
  values (
    v_pedido.profile_id,
    'STATUS_PEDIDO',
    'Atualização do seu pedido',
    format('O pedido #%s agora está: %s.', v_pedido.numero,
      case p_novo_status
        when 'CONFIRMED'             then 'confirmado'
        when 'PREPARING'             then 'em preparação'
        when 'READY'                 then 'pronto'
        when 'ASSIGNED_FOR_DELIVERY' then 'aguardando o entregador'
        when 'OUT_FOR_DELIVERY'      then 'saiu para entrega'
        when 'DELIVERED'             then 'entregue'
        when 'CANCELLED'             then 'cancelado'
        else 'atualizado'
      end),
    v_pedido.id
  );

  return v_pedido;
end;
$$;

-- -----------------------------------------------------------------------------
-- Cancelamento pelo próprio cliente — só enquanto o pedido não entrou em produção.
-- -----------------------------------------------------------------------------
create or replace function public.cancelar_meu_pedido(p_pedido_id uuid, p_motivo text default null)
returns public.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pedido public.orders;
  v_status_antigo public.status_pedido;
begin
  select * into v_pedido
  from public.orders
  where id = p_pedido_id and profile_id = (select auth.uid());

  if v_pedido.id is null then
    raise exception 'Pedido não encontrado.' using errcode = 'no_data_found';
  end if;

  if v_pedido.status not in ('RECEIVED', 'CONFIRMED') then
    raise exception 'Este pedido já está em produção. Fale com a gente pelo WhatsApp.'
      using errcode = 'check_violation';
  end if;

  if v_pedido.status_pagamento = 'PAID' then
    raise exception 'Pedido já pago. Fale com a gente para combinar o estorno.'
      using errcode = 'check_violation';
  end if;

  v_status_antigo := v_pedido.status;

  update public.orders
  set status = 'CANCELLED', cancelado_em = now(), motivo_cancelamento = p_motivo
  where id = p_pedido_id
  returning * into v_pedido;

  insert into public.order_status_history
    (pedido_id, status_antigo, status_novo, observacao, usuario_id)
  values
    (p_pedido_id, v_status_antigo, 'CANCELLED', coalesce(p_motivo, 'Cancelado pelo cliente'),
     (select auth.uid()));

  if v_pedido.pontos_resgatados > 0 then
    perform interno.lancar_pontos(
      v_pedido.profile_id, v_pedido.pontos_resgatados, 'ESTORNO', v_pedido.id,
      format('Estorno do pedido #%s', v_pedido.numero)
    );
  end if;

  return v_pedido;
end;
$$;

-- -----------------------------------------------------------------------------
-- Pagamento
-- -----------------------------------------------------------------------------

-- "Já fiz o pagamento" — apenas sinaliza. NÃO confirma nada.
create or replace function public.declarar_pagamento(p_pedido_id uuid)
returns public.payments
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pagamento public.payments;
begin
  if not exists (
    select 1 from public.orders
    where id = p_pedido_id and profile_id = (select auth.uid())
  ) then
    raise exception 'Pedido não encontrado.' using errcode = 'no_data_found';
  end if;

  update public.payments
  set status = 'AWAITING_MANUAL_CONFIRMATION',
      cliente_declarou_pagamento_em = now()
  where pedido_id = p_pedido_id
    and status in ('PENDING', 'AWAITING_MANUAL_CONFIRMATION')
  returning * into v_pagamento;

  if v_pagamento.id is null then
    raise exception 'Este pagamento não está mais aguardando confirmação.'
      using errcode = 'check_violation';
  end if;

  update public.orders set status_pagamento = 'AWAITING_MANUAL_CONFIRMATION'
  where id = p_pedido_id;

  return v_pagamento;
end;
$$;

-- Confirmação manual: admin, funcionário autorizado ou entregador autorizado.
create or replace function public.confirmar_pagamento(p_pedido_id uuid)
returns public.payments
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pagamento public.payments;
  v_uid       uuid := (select auth.uid());
  v_pode      boolean := false;
begin
  if public.eh_admin() then
    v_pode := true;
  elsif public.tem_papel('FUNCIONARIO') then
    select coalesce(e.pode_confirmar_pagamento, false) into v_pode
    from public.employees e where e.profile_id = v_uid and e.ativo;
  elsif public.eh_meu_pedido_de_entrega(p_pedido_id) then
    select coalesce(d.pode_confirmar_pagamento, false) into v_pode
    from public.delivery_drivers d where d.id = public.meu_id_entregador();
  end if;

  if not coalesce(v_pode, false) then
    raise exception 'Sem permissão para confirmar pagamentos.'
      using errcode = 'insufficient_privilege';
  end if;

  update public.payments
  set status = 'PAID', confirmado_em = now(), confirmado_por = v_uid
  where pedido_id = p_pedido_id and status <> 'PAID'
  returning * into v_pagamento;

  if v_pagamento.id is null then
    raise exception 'Pagamento não encontrado ou já confirmado.' using errcode = 'no_data_found';
  end if;

  update public.orders set status_pagamento = 'PAID' where id = p_pedido_id;

  insert into public.notifications (profile_id, tipo, titulo, mensagem, pedido_id)
  select o.profile_id, 'PAGAMENTO_CONFIRMADO', 'Pagamento confirmado! ❤️',
         format('Recebemos o pagamento do pedido #%s.', o.numero), o.id
  from public.orders o where o.id = p_pedido_id;

  return v_pagamento;
end;
$$;

-- -----------------------------------------------------------------------------
-- Entregas
-- -----------------------------------------------------------------------------
create or replace function public.atribuir_entregador(
  p_pedido_id     uuid,
  p_entregador_id uuid
)
returns public.deliveries
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_entrega public.deliveries;
begin
  if not public.eh_equipe() then
    raise exception 'Sem permissão para atribuir entregas.' using errcode = 'insufficient_privilege';
  end if;

  update public.deliveries
  set tipo = 'OWN_DELIVERY', entregador_id = p_entregador_id, atribuida_em = now()
  where pedido_id = p_pedido_id
  returning * into v_entrega;

  if v_entrega.id is null then
    raise exception 'Entrega não encontrada.' using errcode = 'no_data_found';
  end if;

  insert into public.delivery_events (delivery_id, evento, usuario_id)
  values (v_entrega.id, 'ATRIBUIDA', (select auth.uid()));

  -- Se o pedido já estava pronto, avança para "aguardando o entregador".
  if exists (select 1 from public.orders where id = p_pedido_id and status = 'READY') then
    perform public.alterar_status_pedido(p_pedido_id, 'ASSIGNED_FOR_DELIVERY', 'Entregador atribuído');
  end if;

  return v_entrega;
end;
$$;

create or replace function public.registrar_saida_entrega(p_pedido_id uuid)
returns public.deliveries
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_entrega public.deliveries;
begin
  if not (public.eh_equipe() or public.eh_meu_pedido_de_entrega(p_pedido_id)) then
    raise exception 'Sem permissão para esta entrega.' using errcode = 'insufficient_privilege';
  end if;

  update public.deliveries set saiu_em = now()
  where pedido_id = p_pedido_id
  returning * into v_entrega;

  insert into public.delivery_events (delivery_id, evento, usuario_id)
  values (v_entrega.id, 'SAIU_PARA_ENTREGA', (select auth.uid()));

  perform public.alterar_status_pedido(p_pedido_id, 'OUT_FOR_DELIVERY', 'Saiu para entrega');

  return v_entrega;
end;
$$;

create or replace function public.finalizar_entrega(
  p_pedido_id    uuid,
  p_recebido_por text,
  p_observacao   text default null,
  p_foto_url     text default null
)
returns public.deliveries
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_entrega public.deliveries;
begin
  if not (public.eh_equipe() or public.eh_meu_pedido_de_entrega(p_pedido_id)) then
    raise exception 'Sem permissão para esta entrega.' using errcode = 'insufficient_privilege';
  end if;

  if p_recebido_por is null or btrim(p_recebido_por) = '' then
    raise exception 'Informe quem recebeu o pedido.' using errcode = 'check_violation';
  end if;

  update public.deliveries
  set entregue_em          = now(),
      recebido_por         = btrim(p_recebido_por),
      observacao_entrega   = p_observacao,
      foto_comprovante_url = p_foto_url,
      confirmado_por       = (select auth.uid())
  where pedido_id = p_pedido_id
  returning * into v_entrega;

  insert into public.delivery_events (delivery_id, evento, observacao, usuario_id)
  values (v_entrega.id, 'ENTREGUE', p_observacao, (select auth.uid()));

  perform public.alterar_status_pedido(p_pedido_id, 'DELIVERED', 'Entrega realizada');

  return v_entrega;
end;
$$;

-- Entrega por terceiro (iFood, Uber, 99, motoboy).
create or replace function public.registrar_entrega_terceiro(
  p_pedido_id uuid,
  p_servico_id uuid,
  p_codigo_rastreio text default null,
  p_observacao text default null
)
returns public.deliveries
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_entrega public.deliveries;
begin
  if not public.eh_equipe() then
    raise exception 'Sem permissão.' using errcode = 'insufficient_privilege';
  end if;

  update public.deliveries
  set tipo = 'THIRD_PARTY',
      servico_terceiro_id = p_servico_id,
      entregador_id = null,
      codigo_rastreio = p_codigo_rastreio,
      observacao = p_observacao,
      atribuida_em = now()
  where pedido_id = p_pedido_id
  returning * into v_entrega;

  insert into public.delivery_events (delivery_id, evento, observacao, usuario_id)
  values (v_entrega.id, 'ENVIADA_TERCEIRO', p_observacao, (select auth.uid()));

  return v_entrega;
end;
$$;

-- -----------------------------------------------------------------------------
-- Pontos por avaliação — creditados quando o cliente avalia.
-- -----------------------------------------------------------------------------
create or replace function interno.creditar_pontos_avaliacao()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pontos int;
begin
  select pontos_avaliacao into v_pontos
  from public.business_settings where id and fidelidade_ativa;

  if coalesce(v_pontos, 0) > 0 then
    perform interno.lancar_pontos(
      new.profile_id, v_pontos, 'AVALIACAO', new.pedido_id, 'Obrigada por avaliar!'
    );
  end if;

  return new;
end;
$$;

create trigger reviews_creditar_pontos
  after insert on public.reviews
  for each row execute function interno.creditar_pontos_avaliacao();

-- -----------------------------------------------------------------------------
-- Permissões de execução — o cliente só alcança as funções que lhe dizem respeito.
-- -----------------------------------------------------------------------------
revoke all on function public.criar_pedido from public, anon;
revoke all on function public.alterar_status_pedido from public, anon;
revoke all on function public.confirmar_pagamento from public, anon;
revoke all on function public.declarar_pagamento from public, anon;
revoke all on function public.cancelar_meu_pedido from public, anon;
revoke all on function public.atribuir_entregador from public, anon;
revoke all on function public.registrar_saida_entrega from public, anon;
revoke all on function public.finalizar_entrega from public, anon;
revoke all on function public.registrar_entrega_terceiro from public, anon;
revoke all on function public.registrar_movimento_estoque from public, anon;
revoke all on function public.validar_cupom from public, anon;

grant execute on function public.criar_pedido            to authenticated;
grant execute on function public.alterar_status_pedido   to authenticated;
grant execute on function public.confirmar_pagamento     to authenticated;
grant execute on function public.declarar_pagamento      to authenticated;
grant execute on function public.cancelar_meu_pedido     to authenticated;
grant execute on function public.atribuir_entregador     to authenticated;
grant execute on function public.registrar_saida_entrega to authenticated;
grant execute on function public.finalizar_entrega       to authenticated;
grant execute on function public.registrar_entrega_terceiro to authenticated;
grant execute on function public.registrar_movimento_estoque to authenticated;
grant execute on function public.validar_cupom           to authenticated;
grant execute on function public.data_disponivel         to anon, authenticated;


-- <<<<<<<<<< 20260101000700_login_social.sql >>>>>>>>>>

-- =============================================================================
-- Vi amor doces — 08. Login social (Google)
--
-- O Google devolve nome, e-mail e foto — nunca CPF nem telefone. Como estes
-- dois são obrigatórios pela regra de negócio, a saída é deixar o perfil nascer
-- INCOMPLETO no login social e cobrar os dados antes do primeiro pedido.
--
-- A exigência continua valendo de verdade: nenhum pedido é criado sem CPF e
-- telefone, e quem garante isso é o banco (trigger em `orders`), não a tela.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. CPF e telefone passam a aceitar nulo — mas continuam validados quando
--    preenchidos, e continuam únicos (o índice unique ignora nulos).
-- -----------------------------------------------------------------------------
-- Este arquivo pode ser executado mais de uma vez com segurança: é assim que
-- ele é aplicado por quem já tinha o schema anterior no ar.
alter table public.profiles alter column cpf      drop not null;
alter table public.profiles alter column telefone drop not null;

alter table public.profiles drop constraint if exists profiles_cpf_apenas_digitos;
alter table public.profiles drop constraint if exists profiles_cpf_valido;
alter table public.profiles drop constraint if exists profiles_telefone_valido;

alter table public.profiles
  add constraint profiles_cpf_apenas_digitos
  check (cpf is null or cpf ~ '^[0-9]{11}$');

alter table public.profiles
  add constraint profiles_cpf_valido
  check (cpf is null or public.cpf_valido(cpf));

alter table public.profiles
  add constraint profiles_telefone_valido
  check (telefone is null or public.telefone_valido(telefone));

-- Bandeira de conveniência, calculada pelo próprio banco.
alter table public.profiles
  add column if not exists cadastro_completo boolean
  generated always as (cpf is not null and telefone is not null) stored;

create index if not exists profiles_incompletos
  on public.profiles (id) where not cadastro_completo;

-- -----------------------------------------------------------------------------
-- 2. O CPF é imutável depois de informado.
--
-- Sem isso, alguém poderia trocar o CPF depois de comprar — quebrando a
-- rastreabilidade fiscal e permitindo reaproveitar cupons de primeira compra.
-- Só o admin corrige, e a correção fica registrada na auditoria.
-- -----------------------------------------------------------------------------
create or replace function interno.travar_cpf()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.cpf is not null and new.cpf is distinct from old.cpf and not public.eh_admin() then
    raise exception 'O CPF não pode ser alterado. Fale com a gente se precisar corrigir.'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_travar_cpf on public.profiles;
create trigger profiles_travar_cpf
  before update on public.profiles
  for each row execute function interno.travar_cpf();

-- -----------------------------------------------------------------------------
-- 3. Provisionamento do usuário, agora ciente do login social.
--
-- Cadastro por e-mail/senha: CPF e telefone vêm no metadata e são exigidos,
-- exatamente como antes. Login social: o perfil nasce sem eles.
-- -----------------------------------------------------------------------------
create or replace function interno.provisionar_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cpf      text := nullif(public.apenas_digitos(new.raw_user_meta_data ->> 'cpf'), '');
  v_telefone text := nullif(public.apenas_digitos(new.raw_user_meta_data ->> 'telefone'), '');
  v_nome     text := btrim(coalesce(
                       new.raw_user_meta_data ->> 'nome_completo',
                       new.raw_user_meta_data ->> 'full_name',   -- Google
                       new.raw_user_meta_data ->> 'name',
                       ''));
  v_foto     text := coalesce(
                       new.raw_user_meta_data ->> 'foto_url',
                       new.raw_user_meta_data ->> 'avatar_url'); -- Google
  v_social   boolean := (new.raw_app_meta_data ->> 'provider') is distinct from 'email';
  v_nascimento date;
begin
  -- No login social o nome pode vir vazio; usamos a parte local do e-mail
  -- como marcador temporário, corrigido na tela de completar cadastro.
  if v_nome = '' then
    if v_social then
      v_nome := split_part(coalesce(new.email, 'cliente'), '@', 1);
    else
      raise exception 'O nome completo é obrigatório.' using errcode = 'check_violation';
    end if;
  end if;

  -- Cadastro tradicional: CPF e telefone continuam obrigatórios.
  if not v_social then
    if v_cpf is null or not public.cpf_valido(v_cpf) then
      raise exception 'CPF inválido ou não informado.' using errcode = 'check_violation';
    end if;

    if v_telefone is null or not public.telefone_valido(v_telefone) then
      raise exception 'Telefone inválido ou não informado.' using errcode = 'check_violation';
    end if;
  else
    -- No social, dado malformado é descartado em vez de barrar o login.
    if v_cpf is not null and not public.cpf_valido(v_cpf) then
      v_cpf := null;
    end if;
    if v_telefone is not null and not public.telefone_valido(v_telefone) then
      v_telefone := null;
    end if;
  end if;

  begin
    v_nascimento := nullif(new.raw_user_meta_data ->> 'data_nascimento', '')::date;
  exception when others then
    v_nascimento := null;
  end;

  insert into public.profiles
    (id, nome_completo, cpf, telefone, email, data_nascimento, foto_url)
  values
    (new.id, v_nome, v_cpf, v_telefone, new.email, v_nascimento, v_foto);

  insert into public.user_roles (usuario_id, papel) values (new.id, 'CLIENTE');
  insert into public.customers (profile_id) values (new.id);

  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Nenhum pedido sem cadastro completo.
--
-- Trigger em vez de checagem dentro de `criar_pedido`: protege qualquer caminho
-- de inserção, hoje e no futuro.
-- -----------------------------------------------------------------------------
create or replace function interno.exigir_cadastro_completo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_completo boolean;
begin
  select cadastro_completo into v_completo
  from public.profiles
  where id = new.profile_id;

  if not coalesce(v_completo, false) then
    raise exception 'Complete seu cadastro com CPF e telefone antes de finalizar o pedido.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists orders_exigir_cadastro_completo on public.orders;
create trigger orders_exigir_cadastro_completo
  before insert on public.orders
  for each row execute function interno.exigir_cadastro_completo();

-- -----------------------------------------------------------------------------
-- 5. Completar cadastro.
--
-- Poderia ser um UPDATE direto (a política já permite o dono editar o próprio
-- perfil), mas a função valida e devolve mensagens em português, além de
-- impedir que o cliente mexa em campos que não são dele.
-- -----------------------------------------------------------------------------
create or replace function public.completar_cadastro(
  p_cpf            text,
  p_telefone       text,
  p_nome_completo  text default null,
  p_data_nascimento date default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_cpf    text := public.apenas_digitos(p_cpf);
  v_tel    text := public.apenas_digitos(p_telefone);
  v_perfil public.profiles;
begin
  if v_uid is null then
    raise exception 'É necessário estar logado.' using errcode = 'insufficient_privilege';
  end if;

  if not public.cpf_valido(v_cpf) then
    raise exception 'CPF inválido. Confira os números digitados.' using errcode = 'check_violation';
  end if;

  if not public.telefone_valido(v_tel) then
    raise exception 'Telefone inválido. Informe DDD + número.' using errcode = 'check_violation';
  end if;

  if p_nome_completo is not null
     and array_length(regexp_split_to_array(btrim(p_nome_completo), '\s+'), 1) < 2 then
    raise exception 'Informe seu nome completo.' using errcode = 'check_violation';
  end if;

  -- Mensagem amigável em vez do erro cru de índice único.
  if exists (select 1 from public.profiles where cpf = v_cpf and id <> v_uid) then
    raise exception 'Este CPF já está cadastrado em outra conta.' using errcode = 'unique_violation';
  end if;

  if exists (select 1 from public.profiles where telefone = v_tel and id <> v_uid) then
    raise exception 'Este telefone já está cadastrado em outra conta.' using errcode = 'unique_violation';
  end if;

  update public.profiles
  set cpf             = coalesce(cpf, v_cpf),        -- CPF já definido não muda
      telefone        = v_tel,
      nome_completo   = coalesce(btrim(p_nome_completo), nome_completo),
      data_nascimento = coalesce(p_data_nascimento, data_nascimento)
  where id = v_uid
  returning * into v_perfil;

  return v_perfil;
end;
$$;

revoke all on function public.completar_cadastro from public, anon;
grant execute on function public.completar_cadastro to authenticated;


-- <<<<<<<<<< seed.sql (dados iniciais) >>>>>>>>>>

-- =============================================================================
-- Vi amor doces — dados iniciais
--
-- Os produtos abaixo são DADOS DE EXEMPLO (eh_demonstracao = true), criados só
-- para a loja não nascer vazia. Substitua pelos produtos reais e apague estes:
--   delete from public.products where eh_demonstracao;
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Configuração da loja
-- -----------------------------------------------------------------------------
insert into public.business_settings (
  id, nome_loja, instagram, whatsapp, sobre,
  taxa_entrega_padrao, pedido_minimo, frete_gratis_acima,
  antecedencia_minima_horas, pontos_por_real, pontos_cadastro,
  pontos_avaliacao, pontos_aniversario, fidelidade_ativa,
  pagamento_entrega_ativo, pix_ativo, pix_cidade
)
values (
  true, 'Vi amor doces', 'https://www.instagram.com/viamordoces', '5521988668888',
  'Doces artesanais feitos com amor para adoçar seus melhores momentos.',
  10.00, 30.00, 150.00,
  24, 1, 50,
  20, 100, true,
  true, false, 'RIO DE JANEIRO'
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Horário de funcionamento — segunda a sábado.
-- -----------------------------------------------------------------------------
insert into public.opening_hours (dia_semana, abre, fecha, capacidade_pedidos) values
  (1, '09:00', '18:00', 20),
  (2, '09:00', '18:00', 20),
  (3, '09:00', '18:00', 20),
  (4, '09:00', '18:00', 20),
  (5, '09:00', '19:00', 25),
  (6, '09:00', '16:00', 15)
on conflict (dia_semana, abre) do nothing;

-- -----------------------------------------------------------------------------
-- Categorias
-- -----------------------------------------------------------------------------
insert into public.categories (nome, slug, descricao, ordem, icone) values
  ('Brigadeiros',         'brigadeiros',          'Brigadeiros gourmet feitos com chocolate nobre.',        1, 'brigadeiro'),
  ('Docinhos',            'docinhos',             'Docinhos artesanais para festas e eventos.',            2, 'docinho'),
  ('Copos da Felicidade', 'copos-da-felicidade',  'Camadas de puro amor e sabor.',                         3, 'copo'),
  ('Bolos',               'bolos',                'Bolos decorados para todas as ocasiões.',               4, 'bolo'),
  ('Tortas',              'tortas',               'Tortas cremosas feitas na hora.',                       5, 'torta'),
  ('Kits',                'kits',                 'Kits e combos para adoçar em grande estilo.',           6, 'kit'),
  ('Festas',              'festas',               'Encomendas completas para festas e eventos.',           7, 'festa'),
  ('Presentes',           'presentes',            'Presentes doces para quem você ama.',                   8, 'presente')
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Recompensas de fidelidade (configuráveis pelo admin)
-- -----------------------------------------------------------------------------
insert into public.loyalty_rewards (nome, pontos, valor_desconto, ordem) values
  ('R$ 5 de desconto',  100, 5.00,  1),
  ('R$ 15 de desconto', 250, 15.00, 2),
  ('R$ 35 de desconto', 500, 35.00, 3)
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Serviços de entrega terceirizados
-- -----------------------------------------------------------------------------
insert into public.third_party_delivery_services (nome) values
  ('iFood'), ('Uber'), ('99'), ('Motoboy'), ('Outro')
on conflict (nome) do nothing;

-- -----------------------------------------------------------------------------
-- Produtos de DEMONSTRAÇÃO
-- -----------------------------------------------------------------------------
insert into public.products (
  categoria_id, nome, slug, descricao_curta, descricao, preco, preco_promocional,
  unidade, tempo_preparo_horas, destaque, ordem, eh_demonstracao, aceita_pagamento_entrega
)
select c.id, v.nome, v.slug, v.descricao_curta, v.descricao, v.preco, v.preco_promo,
       v.unidade, v.preparo, v.destaque, v.ordem, true, true
from (values
  ('brigadeiros', 'Brigadeiro Gourmet Tradicional', 'brigadeiro-gourmet-tradicional',
   'Chocolate nobre e granulado belga.',
   'Nosso clássico: brigadeiro cremoso feito com chocolate nobre e finalizado com granulado belga. Vendido por unidade, ideal para festas e presentes.',
   4.50, null, 'unidade', 24, true, 1),

  ('brigadeiros', 'Brigadeiro de Ninho com Nutella', 'brigadeiro-ninho-nutella',
   'Leite Ninho cremoso com recheio de Nutella.',
   'Massa de leite Ninho envolvendo um recheio generoso de Nutella. Um dos preferidos da casa.',
   6.00, 5.50, 'unidade', 24, true, 2),

  ('copos-da-felicidade', 'Copo da Felicidade — Morango', 'copo-felicidade-morango',
   'Camadas de creme, morango e brigadeiro.',
   'Camadas de puro amor: creme branco, morangos frescos, brigadeiro cremoso e granulado. Servido em copo de 350 ml.',
   22.00, null, 'copo', 24, true, 3),

  ('copos-da-felicidade', 'Copo da Felicidade — Ninho com Nutella', 'copo-felicidade-ninho-nutella',
   'Ninho, Nutella e muito carinho.',
   'Creme de leite Ninho, Nutella e biscoito, montado em camadas. Copo de 350 ml.',
   24.00, null, 'copo', 24, false, 4),

  ('bolos', 'Bolo Decorado Chocolate com Morango', 'bolo-decorado-chocolate-morango',
   'Bolo de festa com ganache e morangos.',
   'Bolo de chocolate com recheio cremoso e cobertura de ganache, decorado com morangos frescos. Encomenda com 48 horas de antecedência.',
   180.00, null, 'unidade', 48, true, 5),

  ('tortas', 'Torta de Limão', 'torta-de-limao',
   'Creme de limão e merengue maçaricado.',
   'Base crocante, creme de limão siciliano e merengue maçaricado na hora. Serve de 8 a 10 pessoas.',
   95.00, 85.00, 'unidade', 48, false, 6),

  ('docinhos', 'Bem-casado', 'bem-casado',
   'Massa delicada com doce de leite.',
   'Bem-casado tradicional com doce de leite argentino, embalado individualmente. Perfeito para lembrancinhas.',
   5.50, null, 'unidade', 48, false, 7),

  ('kits', 'Kit Festa — 100 docinhos', 'kit-festa-100-docinhos',
   'Cem docinhos sortidos para a sua festa.',
   'Kit com 100 docinhos sortidos entre brigadeiro, beijinho, casadinho e ninho. Sabores combinados na encomenda.',
   380.00, 350.00, 'kit', 72, true, 8),

  ('presentes', 'Caixa Presente 12 Brigadeiros', 'caixa-presente-12-brigadeiros',
   'Caixa kraft com laço e cartão.',
   'Caixa com 12 brigadeiros gourmet sortidos, laço de cetim e cartão personalizado com a sua mensagem.',
   72.00, null, 'caixa', 48, true, 9),

  ('festas', 'Mesa de Doces — Encomenda Personalizada', 'mesa-de-doces-personalizada',
   'Montamos a mesa completa da sua festa.',
   'Encomenda personalizada de mesa de doces. O valor final é combinado conforme o número de convidados e os sabores escolhidos. Fale com a gente pelo WhatsApp.',
   500.00, null, 'encomenda', 120, false, 10)
) as v(categoria_slug, nome, slug, descricao_curta, descricao, preco, preco_promo, unidade, preparo, destaque, ordem)
join public.categories c on c.slug = v.categoria_slug
on conflict (slug) do nothing;

-- Cupom de boas-vindas (exemplo).
insert into public.coupons (codigo, descricao, tipo, valor, valor_minimo_pedido, limite_uso_cliente)
values ('BEMVINDO10', 'R$ 10 de desconto na primeira compra', 'PRIMEIRA_COMPRA', 10.00, 50.00, 1)
on conflict (codigo) do nothing;
