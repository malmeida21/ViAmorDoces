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
