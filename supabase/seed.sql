-- =============================================================================
-- Vi amor doces — dados iniciais
--
-- Os produtos abaixo são DADOS DE EXEMPLO (eh_demonstracao = true), criados só
-- para a loja não nascer vazia. Substitua pelos produtos reais e apague estes:
--   delete from public.products where eh_demonstracao;
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Configuração da loja
-- -----------------------------------------------------------------------------
insert into public.business_settings (
  id, nome_loja, instagram, whatsapp, sobre,
  taxa_entrega_padrao, pedido_minimo, frete_gratis_acima,
  antecedencia_minima_horas, pontos_por_real, pontos_cadastro,
  pontos_avaliacao, pontos_aniversario, fidelidade_ativa,
  pagamento_entrega_ativo, pix_ativo, pix_cidade
)
values (
  true, 'Vi amor doces', 'https://www.instagram.com/viamordoces', '5521988668888',
  'Doces artesanais feitos com amor para adoçar seus melhores momentos.',
  10.00, 30.00, 150.00,
  24, 1, 50,
  20, 100, true,
  true, false, 'RIO DE JANEIRO'
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Horário de funcionamento — segunda a sábado.
-- -----------------------------------------------------------------------------
insert into public.opening_hours (dia_semana, abre, fecha, capacidade_pedidos) values
  (1, '09:00', '18:00', 20),
  (2, '09:00', '18:00', 20),
  (3, '09:00', '18:00', 20),
  (4, '09:00', '18:00', 20),
  (5, '09:00', '19:00', 25),
  (6, '09:00', '16:00', 15)
on conflict (dia_semana, abre) do nothing;

-- -----------------------------------------------------------------------------
-- Categorias
-- -----------------------------------------------------------------------------
insert into public.categories (nome, slug, descricao, ordem, icone) values
  ('Brigadeiros',         'brigadeiros',          'Brigadeiros gourmet feitos com chocolate nobre.',        1, 'brigadeiro'),
  ('Docinhos',            'docinhos',             'Docinhos artesanais para festas e eventos.',            2, 'docinho'),
  ('Copos da Felicidade', 'copos-da-felicidade',  'Camadas de puro amor e sabor.',                         3, 'copo'),
  ('Bolos',               'bolos',                'Bolos decorados para todas as ocasiões.',               4, 'bolo'),
  ('Tortas',              'tortas',               'Tortas cremosas feitas na hora.',                       5, 'torta'),
  ('Kits',                'kits',                 'Kits e combos para adoçar em grande estilo.',           6, 'kit'),
  ('Festas',              'festas',               'Encomendas completas para festas e eventos.',           7, 'festa'),
  ('Presentes',           'presentes',            'Presentes doces para quem você ama.',                   8, 'presente')
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Recompensas de fidelidade (configuráveis pelo admin)
-- -----------------------------------------------------------------------------
insert into public.loyalty_rewards (nome, pontos, valor_desconto, ordem) values
  ('R$ 5 de desconto',  100, 5.00,  1),
  ('R$ 15 de desconto', 250, 15.00, 2),
  ('R$ 35 de desconto', 500, 35.00, 3)
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Serviços de entrega terceirizados
-- -----------------------------------------------------------------------------
insert into public.third_party_delivery_services (nome) values
  ('iFood'), ('Uber'), ('99'), ('Motoboy'), ('Outro')
on conflict (nome) do nothing;

-- -----------------------------------------------------------------------------
-- Produtos de DEMONSTRAÇÃO
-- -----------------------------------------------------------------------------
insert into public.products (
  categoria_id, nome, slug, descricao_curta, descricao, preco, preco_promocional,
  unidade, tempo_preparo_horas, destaque, ordem, eh_demonstracao, aceita_pagamento_entrega
)
select c.id, v.nome, v.slug, v.descricao_curta, v.descricao, v.preco, v.preco_promo,
       v.unidade, v.preparo, v.destaque, v.ordem, true, true
from (values
  ('brigadeiros', 'Brigadeiro Gourmet Tradicional', 'brigadeiro-gourmet-tradicional',
   'Chocolate nobre e granulado belga.',
   'Nosso clássico: brigadeiro cremoso feito com chocolate nobre e finalizado com granulado belga. Vendido por unidade, ideal para festas e presentes.',
   4.50, null, 'unidade', 24, true, 1),

  ('brigadeiros', 'Brigadeiro de Ninho com Nutella', 'brigadeiro-ninho-nutella',
   'Leite Ninho cremoso com recheio de Nutella.',
   'Massa de leite Ninho envolvendo um recheio generoso de Nutella. Um dos preferidos da casa.',
   6.00, 5.50, 'unidade', 24, true, 2),

  ('copos-da-felicidade', 'Copo da Felicidade — Morango', 'copo-felicidade-morango',
   'Camadas de creme, morango e brigadeiro.',
   'Camadas de puro amor: creme branco, morangos frescos, brigadeiro cremoso e granulado. Servido em copo de 350 ml.',
   22.00, null, 'copo', 24, true, 3),

  ('copos-da-felicidade', 'Copo da Felicidade — Ninho com Nutella', 'copo-felicidade-ninho-nutella',
   'Ninho, Nutella e muito carinho.',
   'Creme de leite Ninho, Nutella e biscoito, montado em camadas. Copo de 350 ml.',
   24.00, null, 'copo', 24, false, 4),

  ('bolos', 'Bolo Decorado Chocolate com Morango', 'bolo-decorado-chocolate-morango',
   'Bolo de festa com ganache e morangos.',
   'Bolo de chocolate com recheio cremoso e cobertura de ganache, decorado com morangos frescos. Encomenda com 48 horas de antecedência.',
   180.00, null, 'unidade', 48, true, 5),

  ('tortas', 'Torta de Limão', 'torta-de-limao',
   'Creme de limão e merengue maçaricado.',
   'Base crocante, creme de limão siciliano e merengue maçaricado na hora. Serve de 8 a 10 pessoas.',
   95.00, 85.00, 'unidade', 48, false, 6),

  ('docinhos', 'Bem-casado', 'bem-casado',
   'Massa delicada com doce de leite.',
   'Bem-casado tradicional com doce de leite argentino, embalado individualmente. Perfeito para lembrancinhas.',
   5.50, null, 'unidade', 48, false, 7),

  ('kits', 'Kit Festa — 100 docinhos', 'kit-festa-100-docinhos',
   'Cem docinhos sortidos para a sua festa.',
   'Kit com 100 docinhos sortidos entre brigadeiro, beijinho, casadinho e ninho. Sabores combinados na encomenda.',
   380.00, 350.00, 'kit', 72, true, 8),

  ('presentes', 'Caixa Presente 12 Brigadeiros', 'caixa-presente-12-brigadeiros',
   'Caixa kraft com laço e cartão.',
   'Caixa com 12 brigadeiros gourmet sortidos, laço de cetim e cartão personalizado com a sua mensagem.',
   72.00, null, 'caixa', 48, true, 9),

  ('festas', 'Mesa de Doces — Encomenda Personalizada', 'mesa-de-doces-personalizada',
   'Montamos a mesa completa da sua festa.',
   'Encomenda personalizada de mesa de doces. O valor final é combinado conforme o número de convidados e os sabores escolhidos. Fale com a gente pelo WhatsApp.',
   500.00, null, 'encomenda', 120, false, 10)
) as v(categoria_slug, nome, slug, descricao_curta, descricao, preco, preco_promo, unidade, preparo, destaque, ordem)
join public.categories c on c.slug = v.categoria_slug
on conflict (slug) do nothing;

-- Cupom de boas-vindas (exemplo).
insert into public.coupons (codigo, descricao, tipo, valor, valor_minimo_pedido, limite_uso_cliente)
values ('BEMVINDO10', 'R$ 10 de desconto na primeira compra', 'PRIMEIRA_COMPRA', 10.00, 50.00, 1)
on conflict (codigo) do nothing;
