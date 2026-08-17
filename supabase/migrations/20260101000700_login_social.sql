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
