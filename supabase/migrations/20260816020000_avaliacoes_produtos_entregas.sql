-- =============================================================================
-- Avaliações individuais de produtos e entregas
-- =============================================================================

create table public.delivery_reviews (
  id            uuid primary key default extensions.gen_random_uuid(),
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  pedido_id     uuid not null unique references public.orders (id) on delete cascade,
  entregador_id uuid not null references public.delivery_drivers (id) on delete cascade,
  nota          int not null check (nota between 1 and 5),
  comentario    text check (length(comentario) <= 1500),
  aprovada      boolean not null default false,
  oculta        boolean not null default false,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.delivery_drivers
  add column nota_media numeric(3, 2) not null default 0 check (nota_media between 0 and 5),
  add column total_avaliacoes int not null default 0 check (total_avaliacoes >= 0);

create index delivery_reviews_entregador on public.delivery_reviews (entregador_id, criado_em desc)
  where aprovada and not oculta;

create or replace function interno.validar_elegibilidade_avaliacao_entrega()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pedido public.orders;
  v_entregador uuid;
begin
  select * into v_pedido from public.orders where id = new.pedido_id;
  if v_pedido.id is null or v_pedido.profile_id <> new.profile_id then
    raise exception 'Você só pode avaliar suas próprias entregas.' using errcode = 'insufficient_privilege';
  end if;
  if v_pedido.status <> 'DELIVERED' then
    raise exception 'Só é possível avaliar entregas já realizadas.' using errcode = 'check_violation';
  end if;

  select entregador_id into v_entregador
  from public.deliveries
  where pedido_id = new.pedido_id;
  if v_entregador is null or v_entregador <> new.entregador_id then
    raise exception 'Entregador não encontrado para este pedido.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger delivery_reviews_validar
  before insert on public.delivery_reviews
  for each row execute function interno.validar_elegibilidade_avaliacao_entrega();

create or replace function interno.recalcular_nota_entregador()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_entregador uuid := coalesce(new.entregador_id, old.entregador_id);
begin
  update public.delivery_drivers d
  set nota_media = coalesce((select round(avg(r.nota)::numeric, 2) from public.delivery_reviews r where r.entregador_id = v_entregador and r.aprovada and not r.oculta), 0),
      total_avaliacoes = (select count(*) from public.delivery_reviews r where r.entregador_id = v_entregador and r.aprovada and not r.oculta)
  where d.id = v_entregador;
  return coalesce(new, old);
end;
$$;

create trigger delivery_reviews_recalcular_nota
  after insert or update or delete on public.delivery_reviews
  for each row execute function interno.recalcular_nota_entregador();

alter table public.delivery_reviews enable row level security;
create policy "avaliacoes_entrega: leitura publica aprovadas"
  on public.delivery_reviews for select to anon, authenticated
  using ((aprovada and not oculta) or profile_id = (select auth.uid()) or public.eh_equipe());
create policy "avaliacoes_entrega: cliente cria a sua"
  on public.delivery_reviews for insert to authenticated
  with check (profile_id = (select auth.uid()));
create policy "avaliacoes_entrega: equipe gerencia"
  on public.delivery_reviews for all to authenticated
  using (public.eh_equipe())
  with check (public.eh_equipe());
