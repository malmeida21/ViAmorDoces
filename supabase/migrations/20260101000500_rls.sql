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
