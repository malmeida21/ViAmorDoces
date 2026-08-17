-- =============================================================================
-- Vi amor doces - valida a janela de entrega contra o horario configurado
-- =============================================================================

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

  if p_data < (current_date + make_interval(hours => coalesce(cfg.antecedencia_minima_horas, 0)))::date then
    return false;
  end if;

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

  if not exists (
    select 1 from public.opening_hours
    where dia_semana = extract(dow from p_data)::int
      and ativo
      and v_inicio >= abre
      and v_fim <= fecha
  ) then
    return false;
  end if;

  select count(*) into v_pedidos
  from public.orders
  where data_desejada = p_data and status <> 'CANCELLED';

  select min(capacidade_pedidos) into v_capacidade
  from public.opening_hours
  where dia_semana = extract(dow from p_data)::int and ativo and capacidade_pedidos is not null;

  v_capacidade := coalesce(v_capacidade, cfg.limite_pedidos_por_dia);
  return v_capacidade is null or v_pedidos < v_capacidade;
end;
$$;
