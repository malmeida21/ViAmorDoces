import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao, BotaoLink } from '@/components/ui/Botao';
import { Icone } from '@/components/Icone';
import { Carregando, EstadoErro } from '@/components/ui/Estados';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro } from '@/lib/supabase';
import { buscarPagamento, buscarPedido, declararPagamento } from '@/services/pedidos';
import { formatarDataLonga, formatarPreco } from '@/utils/formato';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';
import { ROTULO_STATUS_PAGAMENTO } from '@/types/banco';

export default function PedidoConfirmado() {
  const { id } = useParams<{ id: string }>();
  const cliente = useQueryClient();
  const { data: config } = useConfiguracoes();

  const [copiado, setCopiado] = useState(false);
  const [declarando, setDeclarando] = useState(false);
  const [erro, setErro] = useState('');

  useSeo({ titulo: 'Pedido recebido — Vi amor doces', naoIndexar: true });

  const { data: pedido, isLoading } = useQuery({
    queryKey: ['pedido', id],
    queryFn: () => buscarPedido(id!),
    enabled: Boolean(id),
  });

  const { data: pagamento } = useQuery({
    queryKey: ['pagamento', id],
    queryFn: () => buscarPagamento(id!),
    enabled: Boolean(id),
  });

  if (isLoading) return <Carregando mensagem="Buscando seu pedido..." />;
  if (!pedido) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16">
        <EstadoErro mensagem="Não encontramos este pedido." />
      </div>
    );
  }

  async function copiarPix() {
    if (!pagamento?.pix_payload) return;

    try {
      await navigator.clipboard.writeText(pagamento.pix_payload);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      setErro('Não conseguimos copiar. Selecione o código manualmente.');
    }
  }

  async function jaPaguei() {
    setErro('');
    setDeclarando(true);

    try {
      await declararPagamento(pedido!.id);
      await cliente.invalidateQueries({ queryKey: ['pagamento', id] });
      await cliente.invalidateQueries({ queryKey: ['pedido', id] });
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setDeclarando(false);
    }
  }

  const aguardandoConfirmacao = pagamento?.status === 'AWAITING_MANUAL_CONFIRMATION';

  return (
    <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
      <div className="text-center">
        <Icone nome="confete" className="mx-auto size-16 text-rosa-500" traco={1.3} />
        <h1 className="fonte-script mt-3 text-4xl text-chocolate-500 sm:text-5xl">
          Seu pedido foi recebido!
        </h1>
        <p className="mt-2 text-marrom-400">
          Pedido <strong className="text-chocolate-500">#{pedido.numero}</strong> · Já já
          confirmamos tudo com você. ❤️
        </p>
      </div>

      {erro && (
        <p role="alert" className="mt-5 rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">
          {erro}
        </p>
      )}

      {/* -------- PIX -------- */}
      {pedido.metodo_pagamento === 'PIX_DIRECT' && pagamento?.pix_payload && (
        <section className="mt-8 rounded-doce-lg bg-white p-5 shadow-doce sm:p-6">
          <h2 className="text-lg font-semibold text-chocolate-500">Pague com PIX</h2>
          <p className="mt-1 text-sm text-marrom-400">
            Copie o código abaixo e cole no aplicativo do seu banco.
          </p>

          <div className="mt-4 rounded-doce bg-creme-100 p-3">
            <code className="block break-all font-mono text-xs leading-relaxed text-chocolate-500">
              {pagamento.pix_payload}
            </code>
          </div>

          <Botao larguraTotal className="mt-3" onClick={copiarPix}>
            {copiado ? '✓ Código copiado!' : 'Copiar código PIX'}
          </Botao>

          {pagamento.pix_recebedor && (
            <dl className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-marrom-400">Recebedor</dt>
                <dd className="font-medium text-chocolate-500">{pagamento.pix_recebedor}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-marrom-400">Valor</dt>
                <dd className="font-bold text-rosa-500">{formatarPreco(pagamento.valor)}</dd>
              </div>
            </dl>
          )}

          <hr className="my-5 border-creme-200" />

          {aguardandoConfirmacao ? (
            <div
              role="status"
              className="rounded-doce bg-creme-200 px-4 py-3 text-center text-sm text-chocolate-500"
            >
              <strong className="block">Aguardando confirmação</strong>
              Recebemos seu aviso! Assim que confirmarmos o pagamento, seu pedido entra em
              produção.
            </div>
          ) : (
            <>
              <Botao
                variante="contorno"
                larguraTotal
                carregando={declarando}
                onClick={jaPaguei}
              >
                Já fiz o pagamento
              </Botao>
              <p className="mt-2 text-center text-xs text-marrom-400">
                O pedido só entra em produção após a confirmação do pagamento.
              </p>
            </>
          )}
        </section>
      )}

      {/* -------- Pagamento na entrega -------- */}
      {pedido.metodo_pagamento === 'ON_DELIVERY' && (
        <section className="mt-8 rounded-doce-lg bg-white p-5 shadow-doce">
          <h2 className="text-lg font-semibold text-chocolate-500">Pagamento na entrega</h2>
          <p className="mt-1 text-sm text-marrom-400">
            Você paga {formatarPreco(pedido.total)} no momento da entrega. Combinamos tudo
            direitinho por aqui.
          </p>
        </section>
      )}

      {/* -------- Resumo -------- */}
      <section className="mt-6 rounded-doce-lg bg-white p-5 shadow-doce">
        <h2 className="mb-4 text-lg font-semibold text-chocolate-500">Resumo</h2>

        <ul className="space-y-2 text-sm">
          {(pedido.itens ?? []).map((item) => (
            <li key={item.id} className="flex justify-between gap-3">
              <span className="text-chocolate-500">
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
              <dt className="text-marrom-400">Desconto em pontos</dt>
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

        <dl className="mt-4 space-y-1 border-t border-creme-200 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-marrom-400">Data</dt>
            <dd>{formatarDataLonga(pedido.data_desejada)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-marrom-400">Horário</dt>
            <dd>{pedido.janela_horario}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-marrom-400">Pagamento</dt>
            <dd>{ROTULO_STATUS_PAGAMENTO[pedido.status_pagamento]}</dd>
          </div>
        </dl>

        {pedido.pontos_gerados > 0 && (
          <p className="mt-4 rounded-doce bg-rosa-100 px-4 py-3 text-sm text-chocolate-500">
            <Icone nome="estrela" className="mr-1 inline-block size-4 align-text-bottom" />
            Você vai ganhar <strong>{pedido.pontos_gerados} pontos</strong> quando este pedido
            for entregue!
          </p>
        )}
      </section>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <BotaoLink para="/minha-conta/pedidos" variante="contorno" larguraTotal>
          Acompanhar pedidos
        </BotaoLink>

        {config?.whatsapp && (
          <BotaoLink
            para={linkWhatsApp(config.whatsapp, MENSAGENS.pedido(pedido.numero))}
            externo
            larguraTotal
          >
            Falar no WhatsApp
          </BotaoLink>
        )}
      </div>

      <p className="mt-6 text-center text-sm">
        <Link to="/produtos" className="font-medium text-rosa-500 hover:underline">
          Continuar comprando
        </Link>
      </p>
    </div>
  );
}
