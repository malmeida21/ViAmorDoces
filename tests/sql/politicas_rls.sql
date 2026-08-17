-- =============================================================================
-- Testes de RLS.
--
-- Aqui a gente age como o papel `authenticated` de verdade (não como o dono das
-- tabelas), que é o que a API do Supabase faz. Se uma política estiver frouxa,
-- estes testes mostram — mesmo que a interface esconda o botão.
--
-- Depende do estado deixado por fluxo_completo.sql.
-- =============================================================================
\set ON_ERROR_STOP on

create or replace function pg_temp.afirmar(condicao boolean, descricao text)
returns void language plpgsql as $$
begin
  if condicao then
    raise notice '  ok   %', descricao;
  else
    raise exception 'FALHOU: %', descricao;
  end if;
end $$;

-- Uma segunda cliente e um segundo entregador, para testar o isolamento.
insert into auth.users (id, email, raw_user_meta_data) values
 ('44444444-4444-4444-4444-444444444444','carlos@teste.com',
  '{"nome_completo":"Carlos Cliente","cpf":"111.222.333-96","telefone":"(21) 95555-5555"}'),
 ('55555555-5555-5555-5555-555555555555','pedro@viamordoces.com.br',
  '{"nome_completo":"Pedro Entregador","cpf":"926.144.130-03","telefone":"(21) 94444-4444"}');

insert into public.user_roles (usuario_id, papel)
values ('55555555-5555-5555-5555-555555555555','ENTREGADOR');

insert into public.delivery_drivers (profile_id)
values ('55555555-5555-5555-5555-555555555555');

\echo ''
\echo '### RLS — visitante não autenticado (anon)'

set role anon;
set request.jwt.claim.sub = '';

select pg_temp.afirmar((select count(*) from public.products) > 0,
  'anon lê o catálogo público');

select pg_temp.afirmar((select count(*) from public.orders) = 0,
  'anon NÃO lê pedidos');

select pg_temp.afirmar((select count(*) from public.profiles) = 0,
  'anon NÃO lê perfis (CPF, telefone)');

select pg_temp.afirmar((select count(*) from public.addresses) = 0,
  'anon NÃO lê endereços');

select pg_temp.afirmar((select count(*) from public.business_settings) = 0,
  'anon NÃO lê as configurações (chave PIX, conta bancária)');

select pg_temp.afirmar((select count(*) from public.configuracoes_publicas) = 1,
  'anon lê a view pública da loja');

select pg_temp.afirmar((select count(*) from public.coupons) = 0,
  'anon NÃO consegue varrer a tabela de cupons');

reset role;

\echo ''
\echo '### RLS — cliente autenticado'

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

select pg_temp.afirmar((select count(*) from public.orders) >= 1,
  'cliente lê os próprios pedidos');

select pg_temp.afirmar(
  (select count(*) from public.profiles) = 1,
  'cliente enxerga apenas o próprio perfil');

select pg_temp.afirmar((select count(*) from public.business_settings) = 0,
  'cliente NÃO lê os dados bancários da loja');

select pg_temp.afirmar((select count(*) from public.audit_logs) = 0,
  'cliente NÃO lê a auditoria');

select pg_temp.afirmar((select count(*) from public.inventory) = 0,
  'cliente NÃO lê o estoque');

-- Tentativa de forjar o status do próprio pedido.
do $$
declare v_afetados int;
begin
  update public.orders set status = 'DELIVERED', status_pagamento = 'PAID';
  get diagnostics v_afetados = row_count;
  if v_afetados > 0 then
    raise exception 'FALHOU: cliente alterou o próprio pedido!';
  end if;
  raise notice '  ok   cliente NÃO altera status do próprio pedido';
exception when insufficient_privilege then
  raise notice '  ok   cliente NÃO altera status do próprio pedido';
end $$;

reset role;

\echo ''
\echo '### RLS — isolamento entre clientes'

set role authenticated;
set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';

select pg_temp.afirmar((select count(*) from public.orders) = 0,
  'Carlos NÃO vê os pedidos da Maria');

select pg_temp.afirmar((select count(*) from public.addresses) = 0,
  'Carlos NÃO vê os endereços da Maria');

select pg_temp.afirmar(
  (select count(*) from public.profiles where id <> '44444444-4444-4444-4444-444444444444') = 0,
  'Carlos NÃO vê o CPF de outros clientes');

select pg_temp.afirmar((select count(*) from public.payments) = 0,
  'Carlos NÃO vê pagamentos alheios');

select pg_temp.afirmar((select count(*) from public.loyalty_accounts) = 0,
  'Carlos NÃO vê os pontos da Maria');

reset role;

\echo ''
\echo '### RLS — isolamento entre entregadores'

-- João é o entregador do pedido da Maria.
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';

select pg_temp.afirmar((select count(*) from public.deliveries) >= 1,
  'João vê a entrega atribuída a ele');

reset role;
set role authenticated;
set request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';

select pg_temp.afirmar((select count(*) from public.deliveries) = 0,
  'Pedro NÃO vê a entrega de outro entregador');

select pg_temp.afirmar((select count(*) from public.minhas_entregas) = 0,
  'Pedro NÃO vê nada no painel de entregas');

select pg_temp.afirmar((select count(*) from public.orders) = 0,
  'Pedro NÃO vê pedidos que não são dele');

select pg_temp.afirmar((select count(*) from public.payments) = 0,
  'Pedro NÃO vê pagamentos');

select pg_temp.afirmar((select count(*) from public.audit_logs) = 0,
  'entregador NÃO lê a auditoria');

select pg_temp.afirmar((select count(*) from public.business_settings) = 0,
  'entregador NÃO lê configurações da loja');

-- Tentativa de sequestrar a entrega de outro entregador.
do $$
declare v_afetados int;
begin
  update public.deliveries
  set entregador_id = public.meu_id_entregador();
  get diagnostics v_afetados = row_count;
  if v_afetados > 0 then
    raise exception 'FALHOU: entregador roubou a entrega de outro!';
  end if;
  raise notice '  ok   entregador NÃO consegue se atribuir a entregas alheias';
exception when insufficient_privilege then
  raise notice '  ok   entregador NÃO consegue se atribuir a entregas alheias';
end $$;

reset role;

\echo ''
\echo '### RLS — entregador sem permissão não vê valor'

-- Pedro não tem `pode_ver_valor_pedido`; a view precisa esconder o total dele.
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';

update public.delivery_drivers set pode_ver_valor_pedido = false
where profile_id = '33333333-3333-3333-3333-333333333333';
reset role;

-- (o update acima é bloqueado por RLS; fazemos como admin)
update public.delivery_drivers set pode_ver_valor_pedido = false
where profile_id = '33333333-3333-3333-3333-333333333333';

set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';

select pg_temp.afirmar((select total from public.minhas_entregas limit 1) is null,
  'entregador sem permissão NÃO vê o valor do pedido');

reset role;

\echo ''
\echo '### RLS — equipe'

set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';

select pg_temp.afirmar((select count(*) from public.orders) >= 1,
  'admin vê todos os pedidos');

select pg_temp.afirmar((select count(*) from public.business_settings) = 1,
  'admin lê as configurações');

select pg_temp.afirmar((select count(*) from public.audit_logs) > 0,
  'admin lê a auditoria e ela está sendo gravada');

reset role;

\echo ''
\echo '✅ Políticas de RLS aprovadas.'
