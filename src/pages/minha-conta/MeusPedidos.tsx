import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { useSeo } from '@/hooks/useSeo';
import { listarMeusPedidos } from '@/services/pedidos';
import { formatarData, formatarPreco } from '@/utils/formato';
import { ROTULO_STATUS_PAGAMENTO, ROTULO_STATUS_PEDIDO, type StatusPedido } from '@/types/banco';

const COR_STATUS: Record<StatusPedido, string> = {
  RECEIVED: 'bg-creme-200 text-chocolate-500',
  CONFIRMED: 'bg-rosa-100 text-rosa-600',
  PREPARING: 'bg-rosa-100 text-rosa-600',
  READY: 'bg-rosa-200 text-rosa-700',
  ASSIGNED_FOR_DELIVERY: 'bg-rosa-200 text-rosa-700',
  OUT_FOR_DELIVERY: 'bg-rosa-500 text-white',
  DELIVERED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-700',
};

export default function MeusPedidos() {
  useSeo({ titulo: 'Meus pedidos — Vi amor doces', naoIndexar: true });

  const { data, isLoading } = useQuery({
    queryKey: ['meus-pedidos'],
    queryFn: listarMeusPedidos,
  });

  if (isLoading) return <Carregando mensagem="Buscando seus pedidos..." />;

  if (!data?.length) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16">
        <EstadoVazio
          icone="pacote"
          titulo="Você ainda não fez pedidos"
          descricao="Quando fizer, eles aparecem aqui para você acompanhar tudo de pertinho."
          acao={{ rotulo: 'Ver produtos', para: '/produtos' }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script mb-6 text-4xl text-chocolate-500 sm:text-5xl">Meus pedidos</h1>

      <ul className="space-y-3">
        {data.map((pedido) => (
          <li key={pedido.id}>
            <Link
              to={`/minha-conta/pedidos/${pedido.id}`}
              className="block rounded-doce-lg bg-white p-4 shadow-doce transition hover:shadow-doce-lg"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-chocolate-500">#{pedido.numero}</p>
                  <p className="text-xs text-marrom-400">
                    Feito em {formatarData(pedido.criado_em)} · Para{' '}
                    {formatarData(pedido.data_desejada)}
                  </p>
                </div>

                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${COR_STATUS[pedido.status]}`}>
                  {ROTULO_STATUS_PEDIDO[pedido.status]}
                </span>
              </div>

              <p className="mt-2 text-sm text-marrom-400">
                {(pedido.itens ?? []).length}{' '}
                {(pedido.itens ?? []).length === 1 ? 'item' : 'itens'} ·{' '}
                {ROTULO_STATUS_PAGAMENTO[pedido.status_pagamento]}
              </p>

              <p className="mt-1 font-bold text-rosa-500">{formatarPreco(pedido.total)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
