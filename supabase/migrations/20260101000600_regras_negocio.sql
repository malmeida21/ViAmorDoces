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
    where o.profile_id = v_uid and o.status <> 'CANCELLED'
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

  -- A janela precisa existir na grade do dia.
  return p_janela is null or exists (
    select 1 from public.opening_hours
    where dia_semana = extract(dow from p_data)::int and ativo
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
