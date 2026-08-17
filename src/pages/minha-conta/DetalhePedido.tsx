import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao, BotaoLink } from '@/components/ui/Botao';
import { Carregando, EstadoErro } from '@/components/ui/Estados';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro } from '@/lib/supabase';
import { buscarPedido, cancelarMeuPedido } from '@/services/pedidos';
import { formatarDataLonga, formatarPreco } from '@/utils/formato';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';
import {
  ETAPAS_PEDIDO,
  ROTULO_STATUS_PAGAMENTO,
  ROTULO_STATUS_PEDIDO,
  ROTULO_TIPO_ENTREGA,
} from '@/types/banco';

export default function DetalhePedido() {
  const { id } = useParams<{ id: string }>();
  const cliente = useQueryClient();
  const { data: config } = useConfiguracoes();
  const [erro, setErro] = useState('');
  const [cancelando, setCancelando] = useState(false);

  useSeo({ titulo: 'Detalhes do pedido — Vi amor doces', naoIndexar: true });

  const { data: pedido, isLoading } = useQuery({
    queryKey: ['pedido', id],
    queryFn: () => buscarPedido(id!),
    enabled: Boolean(id),
  });

  if (isLoading) return <Carregando />;
  if (!pedido) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16">
        <EstadoErro mensagem="Pedido não encontrado." />
      </div>
    );
  }

  const podeCancelar =
    ['RECEIVED', 'CONFIRMED'].includes(pedido.status) && pedido.status_pagamento !== 'PAID';

  const etapaAtual = ETAPAS_PEDIDO.indexOf(pedido.status);

  async function cancelar() {
    if (!confirm('Tem certeza que deseja cancelar este pedido?')) return;

    setErro('');
    setCancelando(true);
    try {
      await cancelarMeuPedido(pedido!.id);
      await cliente.invalidateQueries({ queryKey: ['pedido', id] });
      await cliente.invalidateQueries({ queryKey: ['meus-pedidos'] });
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setCancelando(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-8 sm:px-8">
      <Link to="/minha-conta/pedidos" className="text-sm font-medium text-rosa-500 hover:underline">
        ← Meus pedidos
      </Link>

      <h1 className="mt-3 text-2xl font-bold text-chocolate-500">Pedido #{pedido.numero}</h1>
      <p className="text-sm text-marrom-400">
        {ROTULO_STATUS_PEDIDO[pedido.status]} · {ROTULO_STATUS_PAGAMENTO[pedido.status_pagamento]}
      </p>

      {erro && (
        <p role="alert" className="mt-4 rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>
      )}

      {/* Linha do tempo */}
      {pedido.status !== 'CANCELLED' && (
        <ol className="mt-6 space-y-2" aria-label="Andamento do pedido">
          {ETAPAS_PEDIDO.map((etapa, i) => {
            const concluida = i <= etapaAtual;
            return (
              <li key={etapa} className="flex items-center gap-3">
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    concluida ? 'bg-rosa-500 text-white' : 'bg-creme-200 text-marrom-300'
                  }`}
                  aria-hidden="true"
                >
                  {concluida ? '✓' : i + 1}
                </span>
                <span className={concluida ? 'font-medium text-chocolate-500' : 'text-marrom-300'}>
                  {ROTULO_STATUS_PEDIDO[etapa]}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {/* Itens */}
      <section className="mt-6 rounded-doce-lg bg-white p-5 shadow-doce">
        <h2 className="mb-3 font-semibold text-chocolate-500">Itens</h2>
        <ul className="space-y-2 text-sm">
          {(pedido.itens ?? []).map((item) => (
            <li key={item.id} className="flex justify-between gap-3">
              <span>
                {item.quantidade}× {item.nome_produto}
                {item.observacao && (
                  <span className="block text-xs text-marrom-400">{item.observacao}</span>
                )}
              </span>
              <span className="shrink-0 text-marrom-400">{formatarPreco(item.subtotal)}</span>
            </li>
          ))}
        </ul>

        <hr className="my-4 border-creme-200" />

        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-marrom-400">Subtotal</dt>
            <dd>{formatarPreco(pedido.subtotal)}</dd>
          </div>
          {pedido.desconto > 0 && (
            <div className="flex justify-between">
              <dt className="text-marrom-400">Desconto</dt>
              <dd className="text-green-700">- {formatarPreco(pedido.desconto)}</dd>
            </div>
          )}
          {pedido.desconto_pontos > 0 && (
            <div className="flex justify-between">
              <dt className="text-marrom-400">Pontos</dt>
              <dd className="text-green-700">- {formatarPreco(pedido.desconto_pontos)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-marrom-400">Entrega</dt>
            <dd>{pedido.taxa_entrega > 0 ? formatarPreco(pedido.taxa_entrega) : 'Grátis'}</dd>
          </div>
          <div className="flex justify-between border-t border-creme-200 pt-2 text-base">
            <dt className="font-semibold text-chocolate-500">Total</dt>
            <dd className="font-bold text-rosa-500">{formatarPreco(pedido.total)}</dd>
          </div>
        </dl>
      </section>

      {/* Entrega */}
      <section className="mt-4 rounded-doce-lg bg-white p-5 shadow-doce">
        <h2 className="mb-3 font-semibold text-chocolate-500">Entrega</h2>
        <p className="text-sm text-marrom-400">
          {ROTULO_TIPO_ENTREGA[pedido.tipo_entrega]} ·{' '}
          {formatarDataLonga(pedido.data_desejada)} · {pedido.janela_horario}
        </p>

        {pedido.endereco_snapshot && (
          <p className="mt-2 text-sm leading-relaxed text-chocolate-500">
            {pedido.endereco_snapshot.logradouro}, {pedido.endereco_snapshot.numero}
            {pedido.endereco_snapshot.complemento && <> — {pedido.endereco_snapshot.complemento}</>}
            <br />
            {pedido.endereco_snapshot.bairro} · {pedido.endereco_snapshot.cidade}/
            {pedido.endereco_snapshot.uf}
          </p>
        )}
      </section>

      <div className="mt-6 space-y-3">
        {pedido.status_pagamento !== 'PAID' && pedido.metodo_pagamento === 'PIX_DIRECT' && (
          <BotaoLink para={`/pedido/${pedido.id}`} larguraTotal>
            Ver código PIX
          </BotaoLink>
        )}

        {pedido.status === 'DELIVERED' ? (
          <BotaoLink
            para={`/minha-conta/avaliacoes?aba=pendentes&pedido=${pedido.id}#${pedido.id}`}
            larguraTotal
          >
            Avaliar pedido
          </BotaoLink>
        ) : config?.whatsapp ? (
          <BotaoLink
            para={linkWhatsApp(config.whatsapp, MENSAGENS.pedido(pedido.numero))}
            externo
            variante="contorno"
            larguraTotal
          >
            Falar sobre este pedido
          </BotaoLink>
        ) : null}

        {podeCancelar && (
          <Botao variante="perigo" larguraTotal carregando={cancelando} onClick={cancelar}>
            Cancelar pedido
          </Botao>
        )}
      </div>
    </div>
  );
}
