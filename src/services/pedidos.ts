/**
 * Pedidos, pagamentos e entregas.
 *
 * Nenhuma destas funções envia preço, total ou status: quem decide é o banco.
 * O frontend manda a intenção e recebe o resultado já calculado.
 */
import { supabase } from '@/lib/supabase';
import type {
  Endereco,
  MetodoPagamento,
  MinhaEntrega,
  Pagamento,
  Pedido,
  PreferenciaNaEntrega,
  StatusPedido,
  TipoEntrega,
} from '@/types/banco';

export interface ItemNovoPedido {
  produto_id: string;
  quantidade: number;
  observacao?: string | null;
}

export interface DadosNovoPedido {
  itens: ItemNovoPedido[];
  tipoEntrega: TipoEntrega;
  metodoPagamento: MetodoPagamento;
  dataDesejada: string;
  janelaHorario: string;
  enderecoId?: string | null;
  cupomCodigo?: string | null;
  pontosResgatar?: number;
  observacoes?: string | null;
  preferenciaEntrega?: PreferenciaNaEntrega | null;
}

export async function criarPedido(dados: DadosNovoPedido): Promise<Pedido> {
  const { data, error } = await supabase.rpc('criar_pedido', {
    p_itens: dados.itens.map((i) => ({
      produto_id: i.produto_id,
      quantidade: i.quantidade,
      observacao: i.observacao ?? null,
    })),
    p_tipo_entrega: dados.tipoEntrega,
    p_metodo_pagamento: dados.metodoPagamento,
    p_data_desejada: dados.dataDesejada,
    p_janela_horario: dados.janelaHorario,
    p_endereco_id: dados.enderecoId ?? null,
    p_cupom_codigo: dados.cupomCodigo ?? null,
    p_pontos_resgatar: dados.pontosResgatar ?? 0,
    p_observacoes: dados.observacoes ?? null,
    p_preferencia_entrega: dados.preferenciaEntrega ?? null,
  });

  if (error) throw error;
  return data as Pedido;
}

export async function listarMeusPedidos(): Promise<Pedido[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(
      `id, numero, profile_id, status, status_pagamento, metodo_pagamento,
       preferencia_entrega, tipo_entrega, endereco_snapshot, data_desejada,
       janela_horario, subtotal, desconto, desconto_pontos, taxa_entrega, total,
       pontos_resgatados, pontos_gerados, observacoes, criado_em,
       itens:order_items ( id, pedido_id, produto_id, nome_produto,
                           preco_unitario, quantidade, subtotal, observacao )`,
    )
    .order('criado_em', { ascending: false });

  if (error) throw error;
  return (data as unknown as Pedido[]) ?? [];
}

export async function buscarPedido(id: string): Promise<Pedido | null> {
  const { data, error } = await supabase
    .from('orders')
    .select(
      `id, numero, profile_id, status, status_pagamento, metodo_pagamento,
       preferencia_entrega, tipo_entrega, endereco_snapshot, data_desejada,
       janela_horario, subtotal, desconto, desconto_pontos, taxa_entrega, total,
       pontos_resgatados, pontos_gerados, observacoes, criado_em,
       itens:order_items ( id, pedido_id, produto_id, nome_produto,
                           preco_unitario, quantidade, subtotal, observacao )`,
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data as unknown as Pedido | null;
}

export async function buscarPagamento(pedidoId: string): Promise<Pagamento | null> {
  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, pedido_id, metodo, status, valor, pix_payload, pix_chave, pix_recebedor, cliente_declarou_pagamento_em',
    )
    .eq('pedido_id', pedidoId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/** "Já fiz o pagamento" — apenas sinaliza; a confirmação continua sendo manual. */
export async function declararPagamento(pedidoId: string): Promise<void> {
  const { error } = await supabase.rpc('declarar_pagamento', { p_pedido_id: pedidoId });
  if (error) throw error;
}

export async function cancelarMeuPedido(pedidoId: string, motivo?: string): Promise<void> {
  const { error } = await supabase.rpc('cancelar_meu_pedido', {
    p_pedido_id: pedidoId,
    p_motivo: motivo ?? null,
  });
  if (error) throw error;
}

export async function validarCupom(
  codigo: string,
  subtotal: number,
): Promise<{ valido: boolean; motivo: string; desconto: number; tipo: string | null }> {
  const { data, error } = await supabase.rpc('validar_cupom', {
    p_codigo: codigo,
    p_subtotal: subtotal,
  });

  if (error) throw error;

  const linha = Array.isArray(data) ? data[0] : data;
  return {
    valido: linha?.valido ?? false,
    motivo: linha?.motivo ?? 'Cupom inválido.',
    desconto: Number(linha?.desconto ?? 0),
    tipo: linha?.tipo ?? null,
  };
}

export async function dataDisponivel(data: string, janela: string): Promise<boolean> {
  const { data: resultado, error } = await supabase.rpc('data_disponivel', {
    p_data: data,
    p_janela: janela,
  });

  if (error) throw error;
  return Boolean(resultado);
}

// ---------------------------------------------------------------------------
// Endereços
// ---------------------------------------------------------------------------

export async function listarMeusEnderecos(): Promise<Endereco[]> {
  const { data, error } = await supabase
    .from('addresses')
    .select(
      'id, profile_id, apelido, cep, logradouro, numero, complemento, bairro, cidade, uf, referencia, principal',
    )
    .order('principal', { ascending: false })
    .order('criado_em', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function salvarEndereco(
  endereco: Omit<Endereco, 'id' | 'profile_id'> & { id?: string },
  profileId: string,
): Promise<Endereco> {
  const registro = { ...endereco, profile_id: profileId };

  const { data, error } = await supabase
    .from('addresses')
    .upsert(registro)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function removerEndereco(id: string): Promise<void> {
  const { error } = await supabase.from('addresses').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Entregador
// ---------------------------------------------------------------------------

export async function listarMinhasEntregas(): Promise<MinhaEntrega[]> {
  // A view já filtra pelo entregador logado e esconde o valor quando ele não
  // tem permissão para vê-lo.
  const { data, error } = await supabase
    .from('minhas_entregas')
    .select('*')
    .order('data_desejada', { ascending: true });

  if (error) throw error;
  return (data as MinhaEntrega[]) ?? [];
}

export async function registrarSaidaEntrega(pedidoId: string): Promise<void> {
  const { error } = await supabase.rpc('registrar_saida_entrega', { p_pedido_id: pedidoId });
  if (error) throw error;
}

export async function finalizarEntrega(
  pedidoId: string,
  recebidoPor: string,
  observacao?: string,
  fotoUrl?: string,
): Promise<void> {
  const { error } = await supabase.rpc('finalizar_entrega', {
    p_pedido_id: pedidoId,
    p_recebido_por: recebidoPor,
    p_observacao: observacao ?? null,
    p_foto_url: fotoUrl ?? null,
  });
  if (error) throw error;
}

export async function confirmarPagamento(pedidoId: string): Promise<void> {
  const { error } = await supabase.rpc('confirmar_pagamento', { p_pedido_id: pedidoId });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Administração
// ---------------------------------------------------------------------------

export async function alterarStatusPedido(
  pedidoId: string,
  novoStatus: StatusPedido,
  observacao?: string,
): Promise<void> {
  const { error } = await supabase.rpc('alterar_status_pedido', {
    p_pedido_id: pedidoId,
    p_novo_status: novoStatus,
    p_observacao: observacao ?? null,
  });
  if (error) throw error;
}

export async function atribuirEntregador(
  pedidoId: string,
  entregadorId: string,
): Promise<void> {
  const { error } = await supabase.rpc('atribuir_entregador', {
    p_pedido_id: pedidoId,
    p_entregador_id: entregadorId,
  });
  if (error) throw error;
}
