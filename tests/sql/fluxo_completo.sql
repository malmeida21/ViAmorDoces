-- =============================================================================
-- Teste do critério de aceite (§49): do cadastro à avaliação com pontos.
-- Roda contra um Postgres com as migrations + seed aplicados.
-- Uso: psql -d viamor -f tests/sql/fluxo_completo.sql
-- =============================================================================
\set ON_ERROR_STOP on

-- Atalho para afirmar uma condição.
create or replace function pg_temp.afirmar(condicao boolean, descricao text)
returns void language plpgsql as $$
begin
  if condicao then
    raise notice '  ok   %', descricao;
  else
    raise exception 'FALHOU: %', descricao;
  end if;
end $$;

\echo ''
\echo '### 1. Cadastro'

insert into auth.users (id, email, raw_user_meta_data) values
 ('11111111-1111-1111-1111-111111111111','maria@teste.com',
  '{"nome_completo":"Maria Cliente","cpf":"529.982.247-25","telefone":"(21) 98866-8888","data_nascimento":"1990-05-10"}'),
 ('22222222-2222-2222-2222-222222222222','admin@viamordoces.com.br',
  '{"nome_completo":"Vitoria Proprietaria","cpf":"390.533.447-05","telefone":"(21) 97777-7777"}'),
 ('33333333-3333-3333-3333-333333333333','entregador@viamordoces.com.br',
  '{"nome_completo":"Joao Entregador","cpf":"168.995.350-09","telefone":"(21) 96666-6666"}');

select pg_temp.afirmar(
  (select cpf from public.profiles where id = '11111111-1111-1111-1111-111111111111') = '52998224725',
  'CPF é armazenado só com dígitos');

select pg_temp.afirmar(
  (select count(*) from public.user_roles
   where usuario_id = '11111111-1111-1111-1111-111111111111' and papel = 'CLIENTE') = 1,
  'novo usuário recebe o papel CLIENTE');

insert into public.user_roles (usuario_id, papel) values
 ('22222222-2222-2222-2222-222222222222','ADMIN'),
 ('33333333-3333-3333-3333-333333333333','ENTREGADOR');

insert into public.delivery_drivers (profile_id, pode_confirmar_pagamento, pode_ver_valor_pedido)
values ('33333333-3333-3333-3333-333333333333', true, true);

update public.business_settings
set pix_ativo = true, pix_chave = 'viamordoces@teste.com.br', pix_recebedor = 'VI AMOR DOCES';

\echo ''
\echo '### 2. Endereço e criação do pedido'

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

insert into public.addresses (profile_id, cep, logradouro, numero, bairro, cidade, uf, principal)
values ('11111111-1111-1111-1111-111111111111','22000000','Rua das Flores','123',
        'Copacabana','Rio de Janeiro','RJ', true);

-- Primeira data útil que respeita a antecedência mínima.
create temporary table t_data as
select d::date as dia
from generate_series(current_date + 2, current_date + 9, '1 day') d
where extract(dow from d) between 1 and 6
limit 1;

-- Atenção: usar `select * from funcao(...)` e NÃO `select (funcao(...)).*`.
-- A segunda forma reavalia a função uma vez por coluna do retorno.
create temporary table t_pedido as
select * from public.criar_pedido(
  jsonb_build_array(
    jsonb_build_object(
      'produto_id', (select id from public.products where slug='brigadeiro-gourmet-tradicional'),
      'quantidade', 20, 'observacao', 'Sem granulado'),
    jsonb_build_object(
      'produto_id', (select id from public.products where slug='copo-felicidade-morango'),
      'quantidade', 2)
  ),
  'OWN_DELIVERY', 'PIX_DIRECT',
  (select dia from t_data), '14:00 - 18:00',
  (select id from public.addresses limit 1)
);

-- 20 x 4,50 = 90,00 | 2 x 22,00 = 44,00 | subtotal 134,00 + taxa 10,00 = 144,00
select pg_temp.afirmar((select subtotal from t_pedido) = 134.00, 'subtotal calculado no servidor');
select pg_temp.afirmar((select taxa_entrega from t_pedido) = 10.00, 'taxa de entrega aplicada');
select pg_temp.afirmar((select total from t_pedido) = 144.00, 'total confere');
select pg_temp.afirmar((select status from t_pedido) = 'RECEIVED', 'pedido nasce como RECEIVED');
select pg_temp.afirmar((select status_pagamento from t_pedido) = 'PENDING', 'pagamento nasce PENDING');
select pg_temp.afirmar((select pontos_gerados from t_pedido) = 144, 'pontos previstos = 1 por real');

select pg_temp.afirmar(
  (select endereco_snapshot ->> 'logradouro' from t_pedido) = 'Rua das Flores',
  'endereço é congelado no pedido');

select pg_temp.afirmar(
  (select count(*) from public.cart_items) = 0, 'carrinho é esvaziado após o pedido');

\echo ''
\echo '### 3. PIX'

select pg_temp.afirmar(
  (select pix_payload from public.payments where pedido_id = (select id from t_pedido)) like '000201%',
  'payload PIX começa com o cabeçalho EMV');

select pg_temp.afirmar(
  (select pix_payload from public.payments where pedido_id = (select id from t_pedido)) like '%5303986%',
  'payload PIX declara a moeda BRL (986)');

-- "Já fiz o pagamento" NUNCA confirma sozinho.
select public.declarar_pagamento((select id from t_pedido));

select pg_temp.afirmar(
  (select status_pagamento from public.orders where id = (select id from t_pedido))
    = 'AWAITING_MANUAL_CONFIRMATION',
  'declarar pagamento deixa AGUARDANDO CONFIRMAÇÃO, não PAGO');

\echo ''
\echo '### 4. Cliente não pode confirmar o próprio pagamento'

do $$
begin
  perform public.confirmar_pagamento((select id from t_pedido));
  raise exception 'FALHOU: cliente conseguiu confirmar o próprio pagamento!';
exception when insufficient_privilege then
  raise notice '  ok   cliente não confirma pagamento';
end $$;

\echo ''
\echo '### 5. Administradora confirma e o pedido anda'

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';

select public.confirmar_pagamento((select id from t_pedido));
select pg_temp.afirmar(
  (select status_pagamento from public.orders where id = (select id from t_pedido)) = 'PAID',
  'admin confirma o pagamento');

-- Transição inválida precisa ser barrada.
do $$
begin
  perform public.alterar_status_pedido((select id from t_pedido), 'DELIVERED');
  raise exception 'FALHOU: pulou direto para DELIVERED!';
exception when check_violation then
  raise notice '  ok   transição inválida bloqueada';
end $$;

select public.alterar_status_pedido((select id from t_pedido), 'CONFIRMED');
select public.alterar_status_pedido((select id from t_pedido), 'PREPARING');
select public.alterar_status_pedido((select id from t_pedido), 'READY');
select public.atribuir_entregador((select id from t_pedido),
  (select id from public.delivery_drivers limit 1));

select pg_temp.afirmar(
  (select status from public.orders where id = (select id from t_pedido)) = 'ASSIGNED_FOR_DELIVERY',
  'atribuir entregador avança o pedido');

\echo ''
\echo '### 6. Entregador'

set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';

select pg_temp.afirmar((select count(*) from public.minhas_entregas) = 1,
  'entregador vê a entrega atribuída a ele');

select pg_temp.afirmar(
  (select cliente_telefone from public.minhas_entregas) = '21988668888',
  'entregador vê o telefone do cliente');

select pg_temp.afirmar(
  (select total from public.minhas_entregas) = 144.00,
  'entregador autorizado vê o valor');

select public.registrar_saida_entrega((select id from t_pedido));
select public.finalizar_entrega((select id from t_pedido), 'Maria Cliente', 'Entregue na portaria');

select pg_temp.afirmar(
  (select status from public.orders where id = (select id from t_pedido)) = 'DELIVERED',
  'pedido finalizado como ENTREGUE');

\echo ''
\echo '### 7. Fidelidade'

select pg_temp.afirmar(
  (select saldo from public.loyalty_accounts where profile_id = '11111111-1111-1111-1111-111111111111') = 144,
  'pontos creditados na entrega');

select pg_temp.afirmar(
  (select count(*) from public.loyalty_transactions where origem = 'COMPRA') = 1,
  'ledger registra o crédito da compra');

\echo ''
\echo '### 8. Avaliação'

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

insert into public.reviews (profile_id, pedido_id, produto_id, nota, comentario)
values ('11111111-1111-1111-1111-111111111111', (select id from t_pedido),
        (select id from public.products where slug='brigadeiro-gourmet-tradicional'),
        5, 'Maravilhoso, chegou perfeito!');

select pg_temp.afirmar(
  (select nota_media from public.products where slug='brigadeiro-gourmet-tradicional') = 5.00,
  'nota média do produto é recalculada');

select pg_temp.afirmar(
  (select saldo from public.loyalty_accounts where profile_id = '11111111-1111-1111-1111-111111111111') = 164,
  'avaliação credita os 20 pontos configurados');

-- Avaliação duplicada do mesmo produto no mesmo pedido.
do $$
begin
  insert into public.reviews (profile_id, pedido_id, produto_id, nota)
  values ('11111111-1111-1111-1111-111111111111', (select id from t_pedido),
          (select id from public.products where slug='brigadeiro-gourmet-tradicional'), 4);
  raise exception 'FALHOU: avaliação duplicada aceita!';
exception when unique_violation then
  raise notice '  ok   avaliação duplicada bloqueada';
end $$;

-- Produto que o cliente não comprou.
do $$
begin
  insert into public.reviews (profile_id, pedido_id, produto_id, nota)
  values ('11111111-1111-1111-1111-111111111111', (select id from t_pedido),
          (select id from public.products where slug='torta-de-limao'), 5);
  raise exception 'FALHOU: avaliou produto não comprado!';
exception when check_violation then
  raise notice '  ok   só avalia o que comprou';
end $$;

\echo ''
\echo '### 9. Resgate de pontos na próxima compra'

create temporary table t_pedido2 as
select * from public.criar_pedido(
  jsonb_build_array(jsonb_build_object(
    'produto_id', (select id from public.products where slug='copo-felicidade-morango'),
    'quantidade', 3)),
  'PICKUP', 'ON_DELIVERY',
  (select dia from t_data), '14:00 - 18:00',
  null, null, 100, null, 'DINHEIRO'
);

-- 3 x 22,00 = 66,00; 100 pontos = R$ 5 de desconto; retirada não tem taxa.
select pg_temp.afirmar((select desconto_pontos from t_pedido2) = 5.00, 'pontos viram desconto');
select pg_temp.afirmar((select total from t_pedido2) = 61.00, 'total com desconto de pontos');
select pg_temp.afirmar((select taxa_entrega from t_pedido2) = 0, 'retirada não cobra entrega');
select pg_temp.afirmar(
  (select saldo from public.loyalty_accounts where profile_id = '11111111-1111-1111-1111-111111111111') = 64,
  'saldo debitado no resgate');

\echo ''
\echo '### 10. Pagamento na entrega respeita produto que exige antecipado'

update public.products
set exige_pagamento_antecipado = true, aceita_pagamento_entrega = false
where slug = 'bolo-decorado-chocolate-morango';

do $$
begin
  perform public.criar_pedido(
    jsonb_build_array(jsonb_build_object(
      'produto_id', (select id from public.products where slug='bolo-decorado-chocolate-morango'),
      'quantidade', 1)),
    'PICKUP', 'ON_DELIVERY', (select dia from t_data), '14:00 - 18:00',
    null, null, 0, null, 'DINHEIRO');
  raise exception 'FALHOU: aceitou pagar na entrega produto que exige antecipado!';
exception when check_violation then
  raise notice '  ok   produto com pagamento antecipado recusa pagar-na-entrega';
end $$;

\echo ''
\echo '✅ Fluxo completo aprovado.'
