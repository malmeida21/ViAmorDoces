-- =============================================================================
-- Vi amor doces - 2026.08.16: primeira compra nao bloqueada por pedido abandonado
-- =============================================================================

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

  -- RECEIVED e o estado inicial: pedidos abandonados ainda nao sao compras.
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
    when 'FRETE_GRATIS' then 0
    else least(c.valor, p_subtotal)
  end;

  if c.desconto_maximo is not null then
    v_desconto := least(v_desconto, c.desconto_maximo);
  end if;

  return query select true, 'Cupom aplicado!', c.tipo, v_desconto;
end;
$$;
