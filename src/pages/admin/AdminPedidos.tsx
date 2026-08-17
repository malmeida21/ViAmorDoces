import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { supabase } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro } from '@/lib/supabase';
import { alterarStatusPedido, atribuirEntregador, confirmarPagamento } from '@/services/pedidos';
import { formatarData, formatarPreco } from '@/utils/formato';
import {
  ROTULO_STATUS_PAGAMENTO,
  ROTULO_STATUS_PEDIDO,
  type Pedido,
  type StatusPedido,
} from '@/types/banco';

/** Próximo passo natural de cada status, para o botão de avançar. */
const PROXIMO: Partial<Record<StatusPedido, StatusPedido>> = {
  RECEIVED: 'CONFIRMED',
  CONFIRMED: 'PREPARING',
  PREPARING: 'READY',
  ASSIGNED_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
};

export default function AdminPedidos() {
  const cliente = useQueryClient();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<StatusPedido | 'TODOS'>('TODOS');

  useSeo({ titulo: 'Pedidos — Painel Vi amor doces', naoIndexar: true });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-pedidos', filtro],
    queryFn: async () => {
      let q = supabase
        .from('orders')
        .select(
          'id, numero, profile_id, status, status_pagamento, metodo_pagamento, preferencia_entrega, tipo_entrega, endereco_snapshot, data_desejada, janela_horario, subtotal, desconto, desconto_pontos, taxa_entrega, total, pontos_resgatados, pontos_gerados, observacoes, criado_em, itens:order_items(id, pedido_id, produto_id, nome_produto, preco_unitario, quantidade, subtotal, observacao)',
        )
        .order('data_desejada', { ascending: true })
        .limit(100);

      if (filtro !== 'TODOS') q = q.eq('status', filtro);

      const { data, error } = await q;
      if (error) throw error;
      return (data as unknown as Pedido[]) ?? [];
    },
  });

  const { data: entregadores } = useQuery({
    queryKey: ['entregadores'],
    queryFn: async () => {
      const { data } = await supabase
        .from('delivery_drivers')
        .select('id, profile:profiles(nome_completo)')
        .eq('ativo', true);
      // O PostgREST devolve relações aninhadas como array, mesmo quando é 1:1.
      return (data ?? []).map((d) => ({
        id: d.id as string,
        nome: (Array.isArray(d.profile) ? d.profile[0] : d.profile)?.nome_completo ?? 'Entregador',
      }));
    },
  });

  async function executar(id: string, acao: () => Promise<void>) {
    setErro('');
    setOcupado(id);
    try {
      await acao();
      await cliente.invalidateQueries({ queryKey: ['admin-pedidos'] });
      await cliente.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setOcupado(null);
    }
  }

  if (isLoading) return <Carregando />;

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Pedidos</h1>

      {erro && (
        <p role="alert" className="mt-4 rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>
      )}

      <div className="mt-4">
        <label htmlFor="filtro-status" className="sr-only">Filtrar por status</label>
        <select
          id="filtro-status"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value as StatusPedido | 'TODOS')}
          className="min-h-11 rounded-full border-2 border-creme-300 bg-white px-4 text-sm focus:border-rosa-500 focus:outline-none"
        >
          <option value="TODOS">Todos os status</option>
          {(Object.keys(ROTULO_STATUS_PEDIDO) as StatusPedido[]).map((s) => (
            <option key={s} value={s}>{ROTULO_STATUS_PEDIDO[s]}</option>
          ))}
        </select>
      </div>

      {!data?.length ? (
        <div className="mt-6">
          <EstadoVazio icone="pacote" titulo="Nenhum pedido por aqui" />
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {data.map((pedido) => {
            const proximo = pedido.status === 'OUT_FOR_DELIVERY'
              ? 'DELIVERED'
              : PROXIMO[pedido.status];
            const processando = ocupado === pedido.id;

            return (
              <li key={pedido.id} className="rounded-doce-lg bg-white p-4 shadow-doce">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-chocolate-500">#{pedido.numero}</p>
                    <p className="text-xs text-marrom-400">
                      Para {formatarData(pedido.data_desejada)} · {pedido.janela_horario}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-rosa-500">{formatarPreco(pedido.total)}</p>
                    <p className="text-xs text-marrom-400">
                      {ROTULO_STATUS_PAGAMENTO[pedido.status_pagamento]}
                    </p>
                  </div>
                </div>

                <p className="mt-2 text-sm text-chocolate-500">
                  {ROTULO_STATUS_PEDIDO[pedido.status]} ·{' '}
                  {(pedido.itens ?? []).map((i) => `${i.quantidade}× ${i.nome_produto}`).join(', ')}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {pedido.status_pagamento !== 'PAID' && (
                    <Botao
                      tamanho="pequeno"
                      variante="secundario"
                      carregando={processando}
                      onClick={() => executar(pedido.id, () => confirmarPagamento(pedido.id))}
                    >
                      Confirmar pagamento
                    </Botao>
                  )}

                  {proximo && (
                    <Botao
                      tamanho="pequeno"
                      carregando={processando}
                      onClick={() => executar(pedido.id, () => alterarStatusPedido(pedido.id, proximo))}
                    >
                      → {ROTULO_STATUS_PEDIDO[proximo]}
                    </Botao>
                  )}

                  {pedido.status === 'READY' && (entregadores?.length ?? 0) > 0 && (
                    <select
                      aria-label={`Atribuir entregador ao pedido ${pedido.numero}`}
                      defaultValue=""
                      onChange={(e) =>
                        e.target.value &&
                        executar(pedido.id, () => atribuirEntregador(pedido.id, e.target.value))
                      }
                      className="min-h-9 rounded-full border-2 border-creme-300 px-3 text-sm"
                    >
                      <option value="">Atribuir entregador...</option>
                      {entregadores!.map((d) => (
                        <option key={d.id} value={d.id}>{d.nome}</option>
                      ))}
                    </select>
                  )}

                  {!['DELIVERED', 'CANCELLED'].includes(pedido.status) && (
                    <Botao
                      tamanho="pequeno"
                      variante="fantasma"
                      carregando={processando}
                      onClick={() =>
                        executar(pedido.id, () =>
                          alterarStatusPedido(pedido.id, 'CANCELLED', 'Cancelado pela loja'),
                        )
                      }
                    >
                      Cancelar
                    </Botao>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
