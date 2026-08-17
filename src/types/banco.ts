/**
 * Tipos do domínio, espelhando o schema do banco.
 *
 * Para regerar automaticamente a partir do projeto real:
 *   npx supabase gen types typescript --project-id SEU_ID > src/types/supabase.ts
 */

export type PapelUsuario = 'CLIENTE' | 'FUNCIONARIO' | 'ENTREGADOR' | 'ADMIN';

export type StatusPedido =
  | 'RECEIVED'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'ASSIGNED_FOR_DELIVERY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type StatusPagamento =
  | 'NOT_APPLICABLE'
  | 'PENDING'
  | 'PAID'
  | 'AWAITING_MANUAL_CONFIRMATION'
  | 'FAILED'
  | 'REFUNDED';

export type MetodoPagamento = 'PIX_DIRECT' | 'CARD_ONLINE' | 'ON_DELIVERY';
export type PreferenciaNaEntrega = 'DINHEIRO' | 'PIX' | 'CARTAO' | 'NAO_INFORMADO';
export type TipoEntrega = 'OWN_DELIVERY' | 'OWNER' | 'THIRD_PARTY' | 'PICKUP';
export type TipoCupom =
  | 'PERCENTUAL'
  | 'VALOR_FIXO'
  | 'FRETE_GRATIS'
  | 'PRIMEIRA_COMPRA'
  | 'FIDELIDADE';

/** Rótulos em português para exibição. */
export const ROTULO_STATUS_PEDIDO: Record<StatusPedido, string> = {
  RECEIVED: 'Recebido',
  CONFIRMED: 'Confirmado',
  PREPARING: 'Em preparação',
  READY: 'Pronto',
  ASSIGNED_FOR_DELIVERY: 'Aguardando entregador',
  OUT_FOR_DELIVERY: 'Saiu para entrega',
  DELIVERED: 'Entregue',
  CANCELLED: 'Cancelado',
};

export const ROTULO_STATUS_PAGAMENTO: Record<StatusPagamento, string> = {
  NOT_APPLICABLE: 'Não se aplica',
  PENDING: 'Aguardando pagamento',
  PAID: 'Pago',
  AWAITING_MANUAL_CONFIRMATION: 'Aguardando confirmação',
  FAILED: 'Falhou',
  REFUNDED: 'Estornado',
};

export const ROTULO_METODO_PAGAMENTO: Record<MetodoPagamento, string> = {
  PIX_DIRECT: 'PIX',
  CARD_ONLINE: 'Cartão online',
  ON_DELIVERY: 'Pagamento na entrega',
};

export const ROTULO_TIPO_ENTREGA: Record<TipoEntrega, string> = {
  OWN_DELIVERY: 'Entrega',
  OWNER: 'Entrega pela confeitaria',
  THIRD_PARTY: 'Entrega por parceiro',
  PICKUP: 'Retirada no local',
};

/** Ordem visual da linha do tempo do pedido. */
export const ETAPAS_PEDIDO: StatusPedido[] = [
  'RECEIVED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

// ---------------------------------------------------------------------------
// Entidades
// ---------------------------------------------------------------------------

export interface Perfil {
  id: string;
  nome_completo: string;
  cpf: string;
  telefone: string;
  email: string;
  data_nascimento: string | null;
  foto_url: string | null;
  ativo: boolean;
  criado_em: string;
}

export interface Categoria {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  imagem_url: string | null;
  icone: string | null;
  ordem: number;
  ativa: boolean;
}

export interface ImagemProduto {
  id: string;
  produto_id: string;
  url: string;
  alt: string | null;
  ordem: number;
  principal: boolean;
}

export interface Produto {
  id: string;
  categoria_id: string | null;
  nome: string;
  slug: string;
  descricao: string | null;
  descricao_curta: string | null;
  preco: number;
  preco_promocional: number | null;
  peso_gramas: number | null;
  tamanho: string | null;
  unidade: string;
  tempo_preparo_horas: number;
  controla_estoque: boolean;
  aceita_encomenda: boolean;
  aceita_pagamento_entrega: boolean;
  exige_pagamento_antecipado: boolean;
  destaque: boolean;
  ativo: boolean;
  ordem: number;
  eh_demonstracao: boolean;
  nota_media: number;
  total_avaliacoes: number;
  categoria?: Categoria | null;
  imagens?: ImagemProduto[];
}

export interface Endereco {
  id: string;
  profile_id: string;
  apelido: string | null;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  referencia: string | null;
  principal: boolean;
}

export interface ItemPedido {
  id: string;
  pedido_id: string;
  produto_id: string | null;
  nome_produto: string;
  preco_unitario: number;
  quantidade: number;
  subtotal: number;
  observacao: string | null;
}

export interface Pedido {
  id: string;
  numero: string;
  profile_id: string;
  status: StatusPedido;
  status_pagamento: StatusPagamento;
  metodo_pagamento: MetodoPagamento;
  preferencia_entrega: PreferenciaNaEntrega | null;
  tipo_entrega: TipoEntrega;
  endereco_snapshot: EnderecoSnapshot | null;
  data_desejada: string;
  janela_horario: string;
  subtotal: number;
  desconto: number;
  desconto_pontos: number;
  taxa_entrega: number;
  total: number;
  pontos_resgatados: number;
  pontos_gerados: number;
  observacoes: string | null;
  criado_em: string;
  itens?: ItemPedido[];
  entrega?: {
    id: string;
    entregador_id: string | null;
    entregador?: { id: string; profile?: { nome_completo: string } | null } | null;
  } | null;
}

export interface EnderecoSnapshot {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  referencia: string | null;
}

export interface Pagamento {
  id: string;
  pedido_id: string;
  metodo: MetodoPagamento;
  status: StatusPagamento;
  valor: number;
  pix_payload: string | null;
  pix_chave: string | null;
  pix_recebedor: string | null;
  cliente_declarou_pagamento_em: string | null;
}

export interface Avaliacao {
  id: string;
  profile_id: string;
  pedido_id: string;
  produto_id: string | null;
  nota: number;
  comentario: string | null;
  criado_em: string;
  autor?: { nome_completo: string } | null;
}

export interface Review {
  id: string;
  profile_id: string;
  pedido_id: string;
  produto_id: string | null;
  nota: number;
  nota_atendimento?: number | null;
  comentario: string | null;
  aprovada: boolean;
  oculta: boolean;
  criado_em: string;
  atualizado_em: string;
}

export interface ReviewReply {
  id: string;
  review_id: string;
  resposta: string;
  autor_id?: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface ContaFidelidade {
  profile_id: string;
  saldo: number;
  total_ganho: number;
  total_gasto: number;
}

export interface RecompensaFidelidade {
  id: string;
  nome: string;
  pontos: number;
  valor_desconto: number;
  ativo: boolean;
  ordem: number;
}

export interface ConfiguracoesPublicas {
  nome_loja: string;
  logo_url: string | null;
  instagram: string | null;
  whatsapp: string | null;
  email_contato: string | null;
  endereco: string | null;
  sobre: string | null;
  taxa_entrega_padrao: number;
  pedido_minimo: number;
  frete_gratis_acima: number | null;
  antecedencia_minima_horas: number;
  pontos_por_real: number;
  fidelidade_ativa: boolean;
  pix_ativo: boolean;
  cartao_ativo: boolean;
  pagamento_entrega_ativo: boolean;
}

export interface MinhaEntrega {
  entrega_id: string;
  pedido_id: string;
  numero: string;
  status: StatusPedido;
  status_pagamento: StatusPagamento;
  metodo_pagamento: MetodoPagamento;
  preferencia_entrega: PreferenciaNaEntrega | null;
  data_desejada: string;
  janela_horario: string;
  observacoes: string | null;
  atribuida_em: string | null;
  saiu_em: string | null;
  entregue_em: string | null;
  recebido_por: string | null;
  foto_comprovante_url: string | null;
  cliente_nome: string;
  cliente_telefone: string;
  endereco_snapshot: EnderecoSnapshot | null;
  total: number | null;
  pode_confirmar_pagamento: boolean;
}

/** Item do carrinho, do jeito que a interface manipula. */
export interface ItemCarrinho {
  produto_id: string;
  quantidade: number;
  observacao?: string | null;
  produto: Produto;
}
