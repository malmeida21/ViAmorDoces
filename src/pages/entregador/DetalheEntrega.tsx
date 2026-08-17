import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Icone } from '@/components/Icone';
import { AreaTexto, Campo } from '@/components/ui/Campo';
import { Carregando, EstadoErro } from '@/components/ui/Estados';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro } from '@/lib/supabase';
import {
  confirmarPagamento,
  finalizarEntrega,
  listarMinhasEntregas,
  registrarSaidaEntrega,
} from '@/services/pedidos';
import { formatarDataLonga, formatarPreco } from '@/utils/formato';
import {
  ROTULO_METODO_PAGAMENTO,
  ROTULO_STATUS_PAGAMENTO,
  ROTULO_STATUS_PEDIDO,
} from '@/types/banco';

export default function DetalheEntrega() {
  const { pedidoId } = useParams<{ pedidoId: string }>();
  const cliente = useQueryClient();

  const [recebidoPor, setRecebidoPor] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState('');
  const [processando, setProcessando] = useState(false);

  useSeo({ titulo: 'Entrega — Vi amor doces', naoIndexar: true });

  const { data, isLoading } = useQuery({
    queryKey: ['minhas-entregas'],
    queryFn: listarMinhasEntregas,
  });

  const entrega = data?.find((e) => e.pedido_id === pedidoId);

  if (isLoading) return <Carregando />;
  if (!entrega) {
    return (
      <div className="px-5 py-10">
        <EstadoErro mensagem="Esta entrega não está atribuída a você." />
      </div>
    );
  }

  const endereco = entrega.endereco_snapshot;
  const enderecoTexto = endereco
    ? `${endereco.logradouro}, ${endereco.numero}, ${endereco.bairro}, ${endereco.cidade} - ${endereco.uf}, ${endereco.cep}`
    : '';

  async function executar(acao: () => Promise<void>) {
    setErro('');
    setProcessando(true);
    try {
      await acao();
      await cliente.invalidateQueries({ queryKey: ['minhas-entregas'] });
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setProcessando(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6 sm:px-6">
      <Link to="/entregador" className="text-sm font-medium text-rosa-500 hover:underline">
        ← Voltar para as entregas
      </Link>

      <header className="mt-4">
        <h1 className="text-2xl font-bold text-chocolate-500">Pedido #{entrega.numero}</h1>
        <p className="text-sm text-marrom-400">{ROTULO_STATUS_PEDIDO[entrega.status]}</p>
      </header>

      {erro && (
        <p role="alert" className="mt-4 rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">
          {erro}
        </p>
      )}

      {/* Cliente */}
      <section className="mt-5 rounded-doce-lg bg-white p-4 shadow-doce">
        <h2 className="mb-2 font-semibold text-chocolate-500">Cliente</h2>
        <p className="text-chocolate-500">{entrega.cliente_nome}</p>

        <a
          href={`tel:${entrega.cliente_telefone}`}
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-chocolate-500 px-4 font-semibold text-creme-100"
        >
          <Icone nome="telefone" className="size-5" /> Ligar para o cliente
        </a>
      </section>

      {/* Endereço */}
      {endereco && (
        <section className="mt-4 rounded-doce-lg bg-white p-4 shadow-doce">
          <h2 className="mb-2 font-semibold text-chocolate-500">Endereço</h2>
          <p className="leading-relaxed text-chocolate-500">
            {endereco.logradouro}, {endereco.numero}
            {endereco.complemento && <> — {endereco.complemento}</>}
            <br />
            {endereco.bairro} · {endereco.cidade}/{endereco.uf}
            <br />
            CEP {endereco.cep}
          </p>

          {endereco.referencia && (
            <p className="mt-2 text-sm text-marrom-400">Referência: {endereco.referencia}</p>
          )}

          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoTexto)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-rosa-500 px-4 font-semibold text-white"
          >
            <Icone nome="mapa" className="size-5" /> Abrir no mapa
          </a>
        </section>
      )}

      {/* Pagamento */}
      <section className="mt-4 rounded-doce-lg bg-white p-4 shadow-doce">
        <h2 className="mb-2 font-semibold text-chocolate-500">Pagamento</h2>

        <dl className="space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-marrom-400">Forma</dt>
            <dd>{ROTULO_METODO_PAGAMENTO[entrega.metodo_pagamento]}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-marrom-400">Situação</dt>
            <dd>{ROTULO_STATUS_PAGAMENTO[entrega.status_pagamento]}</dd>
          </div>
          {entrega.total != null && (
            <div className="flex justify-between text-base">
              <dt className="font-semibold text-chocolate-500">Valor a receber</dt>
              <dd className="font-bold text-rosa-500">{formatarPreco(entrega.total)}</dd>
            </div>
          )}
        </dl>

        {/* Só aparece se o admin concedeu a permissão. */}
        {entrega.pode_confirmar_pagamento && entrega.status_pagamento !== 'PAID' && (
          <Botao
            variante="secundario"
            larguraTotal
            className="mt-3"
            carregando={processando}
            onClick={() => executar(() => confirmarPagamento(entrega.pedido_id))}
          >
            Confirmar recebimento do pagamento
          </Botao>
        )}
      </section>

      {/* Detalhes do pedido */}
      <section className="mt-4 rounded-doce-lg bg-white p-4 shadow-doce">
        <h2 className="mb-2 font-semibold text-chocolate-500">Entrega</h2>
        <p className="text-sm text-marrom-400">
          {formatarDataLonga(entrega.data_desejada)} · {entrega.janela_horario}
        </p>
        {entrega.observacoes && (
          <p className="mt-2 rounded-doce bg-creme-100 px-3 py-2 text-sm text-chocolate-500">
            {entrega.observacoes}
          </p>
        )}
      </section>

      {/* Ações */}
      {!entrega.entregue_em && entrega.status !== 'DELIVERED' && (
        <section className="mt-4 rounded-doce-lg bg-white p-4 shadow-doce">
          <h2 className="mb-3 font-semibold text-chocolate-500">Ações</h2>

          {entrega.status !== 'OUT_FOR_DELIVERY' ? (
            <Botao
              larguraTotal
              tamanho="grande"
              carregando={processando}
              onClick={() => executar(() => registrarSaidaEntrega(entrega.pedido_id))}
            >
              <Icone nome="moto" className="size-5" /> Saí para entrega
            </Botao>
          ) : (
            <div className="space-y-3">
              <Campo
                rotulo="Quem recebeu?"
                obrigatorio
                value={recebidoPor}
                onChange={(e) => setRecebidoPor(e.target.value)}
                placeholder="Nome de quem recebeu"
              />

              <AreaTexto
                rotulo="Observação"
                rows={2}
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex.: entregue na portaria"
              />

              <Botao
                larguraTotal
                tamanho="grande"
                carregando={processando}
                disabled={!recebidoPor.trim()}
                onClick={() =>
                  executar(() =>
                    finalizarEntrega(
                      entrega.pedido_id,
                      recebidoPor.trim(),
                      observacao.trim() || undefined,
                    ),
                  )
                }
              >
                ✓ Entrega realizada
              </Botao>
            </div>
          )}
        </section>
      )}

      {entrega.entregue_em && (
        <div
          role="status"
          className="mt-4 rounded-doce-lg bg-green-50 p-4 text-center text-sm text-green-800"
        >
          <strong className="block">Entrega concluída ✓</strong>
          Recebido por {entrega.recebido_por}
        </div>
      )}
    </div>
  );
}
