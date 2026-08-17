-- =============================================================================
-- Login social: perfil nasce incompleto e o pedido só passa depois de completo.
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

\echo ''
\echo '### Login com Google'

-- É assim que o Supabase grava um usuário vindo do Google: sem CPF, sem
-- telefone, com `full_name` e `avatar_url`, e provider != email.
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
values (
  '77777777-7777-7777-7777-777777777777',
  'google@teste.com',
  '{"full_name":"Ana Google","avatar_url":"https://exemplo/foto.jpg","email_verified":true}',
  '{"provider":"google","providers":["google"]}'
);

select pg_temp.afirmar(
  (select count(*) from public.profiles where id = '77777777-7777-7777-7777-777777777777') = 1,
  'login social cria o perfil (antes isso falhava por falta de CPF)');

select pg_temp.afirmar(
  (select nome_completo from public.profiles where id = '77777777-7777-7777-7777-777777777777')
    = 'Ana Google',
  'nome vem do full_name do Google');

select pg_temp.afirmar(
  (select foto_url from public.profiles where id = '77777777-7777-7777-7777-777777777777') is not null,
  'foto do Google é aproveitada');

select pg_temp.afirmar(
  (select cadastro_completo from public.profiles where id = '77777777-7777-7777-7777-777777777777')
    = false,
  'perfil nasce marcado como incompleto');

select pg_temp.afirmar(
  (select count(*) from public.user_roles
   where usuario_id = '77777777-7777-7777-7777-777777777777' and papel = 'CLIENTE') = 1,
  'recebe o papel CLIENTE igual a qualquer cliente');

\echo ''
\echo '### Sem CPF não há pedido'

set request.jwt.claim.sub = '77777777-7777-7777-7777-777777777777';

do $$
begin
  perform public.criar_pedido(
    jsonb_build_array(jsonb_build_object(
      'produto_id', (select id from public.products where slug='brigadeiro-gourmet-tradicional'),
      'quantidade', 5)),
    'PICKUP', 'ON_DELIVERY',
    (select d::date from generate_series(current_date+2, current_date+9, '1 day') d
     where extract(dow from d) between 1 and 6 limit 1),
    '14:00 - 18:00', null, null, 0, null, 'DINHEIRO');
  raise exception 'FALHOU: criou pedido sem CPF!';
exception when check_violation then
  raise notice '  ok   pedido bloqueado: %', sqlerrm;
end $$;

\echo ''
\echo '### Completando o cadastro'

do $$
begin
  perform public.completar_cadastro('111.111.111-11', '(21) 98866-7777');
  raise exception 'FALHOU: aceitou CPF inválido!';
exception when check_violation then
  raise notice '  ok   completar_cadastro recusa CPF inválido';
end $$;

do $$
begin
  -- CPF da Maria, cadastrada no fluxo anterior.
  perform public.completar_cadastro('529.982.247-25', '(21) 98866-7777');
  raise exception 'FALHOU: aceitou CPF de outra conta!';
exception when unique_violation then
  raise notice '  ok   completar_cadastro recusa CPF já usado';
end $$;

select public.completar_cadastro('045.947.870-29', '(21) 93333-3333', 'Ana Google Silva');

select pg_temp.afirmar(
  (select cadastro_completo from public.profiles where id = '77777777-7777-7777-7777-777777777777'),
  'cadastro fica completo');

select pg_temp.afirmar(
  (select cpf from public.profiles where id = '77777777-7777-7777-7777-777777777777') = '04594787029',
  'CPF armazenado só com dígitos');

\echo ''
\echo '### CPF é imutável depois de informado'

do $$
begin
  perform public.completar_cadastro('926.144.130-03', '(21) 93333-3333');
  if (select cpf from public.profiles where id = '77777777-7777-7777-7777-777777777777')
     <> '04594787029' then
    raise exception 'FALHOU: o CPF foi trocado!';
  end if;
  raise notice '  ok   CPF não muda depois de definido';
end $$;

do $$
begin
  update public.profiles set cpf = '92614413003'
  where id = '77777777-7777-7777-7777-777777777777';
  raise exception 'FALHOU: UPDATE direto trocou o CPF!';
exception when insufficient_privilege then
  raise notice '  ok   UPDATE direto no CPF é bloqueado';
end $$;

\echo ''
\echo '### Agora o pedido passa'

create temporary table t_pedido_social as
select * from public.criar_pedido(
  jsonb_build_array(jsonb_build_object(
    'produto_id', (select id from public.products where slug='brigadeiro-gourmet-tradicional'),
    'quantidade', 8)),
  'PICKUP', 'ON_DELIVERY',
  (select d::date from generate_series(current_date+2, current_date+9, '1 day') d
   where extract(dow from d) between 1 and 6 limit 1),
  '14:00 - 18:00', null, null, 0, null, 'DINHEIRO');

select pg_temp.afirmar((select total from t_pedido_social) = 36.00,
  'pedido criado após completar o cadastro (8 × 4,50)');

\echo ''
\echo '✅ Login social aprovado.'
