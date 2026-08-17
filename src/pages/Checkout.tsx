import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Icone, type NomeIcone } from '@/components/Icone';
import { AreaTexto, Campo, Selecao } from '@/components/ui/Campo';
import { EstadoVazio } from '@/components/ui/Estados';
import { useAuth } from '@/features/auth/useAuth';
import { useCarrinho } from '@/features/carrinho/useCarrinho';
import { useBuscaCep } from '@/hooks/useBuscaCep';
import { useConfiguracoes, useRecompensas } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import {
  criarPedido,
  listarMeusEnderecos,
  salvarEndereco,
  validarCupom,
} from '@/services/pedidos';
import { formatarPreco, formatarDataLonga } from '@/utils/formato';
import { cepValido, mascararCep, mascararTelefone } from '@/utils/documentos';
import type { MetodoPagamento, PreferenciaNaEntrega, TipoEntrega } from '@/types/banco';

const JANELAS = ['09:00 - 12:00', '12:00 - 15:00', '15:00 - 18:00', '18:00 - 20:00'];

type Etapa = 1 | 2 | 3 | 4;

export default function Checkout() {
  const navegar = useNavigate();
  const { perfil } = useAuth();
  const { itens, subtotal, limpar } = useCarrinho();
  const { data: config } = useConfiguracoes();
  const { data: recompensas = [] } = useRecompensas();
  const { data: contaPontos } = useQuery({
    queryKey: ['checkout-pontos'],
    queryFn: async () => {
      const { data, error } = await supabase.from('loyalty_accounts').select('saldo').maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [etapa, setEtapa] = useState<Etapa>(1);
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega>('OWN_DELIVERY');
  const [enderecoId, setEnderecoId] = useState<string>('');
  const [dataDesejada, setDataDesejada] = useState('');
  const [janela, setJanela] = useState(JANELAS[0]!);
  const [metodo, setMetodo] = useState<MetodoPagamento>('PIX_DIRECT');
  const [preferencia, setPreferencia] = useState<PreferenciaNaEntrega>('DINHEIRO');
  const [observacoes, setObservacoes] = useState('');
  const [cupom, setCupom] = useState('');
  const [pontosResgatar, setPontosResgatar] = useState(0);
  const [cupomAplicado, setCupomAplicado] = useState<{ codigo: string; desconto: number } | null>(
    null,
  );
  const [mensagemCupom, setMensagemCupom] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [novoEndereco, setNovoEndereco] = useState(false);

  useSeo({ titulo: 'Finalizar pedido — Vi amor doces', naoIndexar: true });

  const { data: enderecos, refetch: recarregarEnderecos } = useQuery({
    queryKey: ['enderecos'],
    queryFn: listarMeusEnderecos,
  });

  // Seleciona automaticamente o endereço principal.
  useEffect(() => {
    if (!enderecoId && enderecos?.length) {
      setEnderecoId((enderecos.find((e) => e.principal) ?? enderecos[0]!).id);
    }
  }, [enderecos, enderecoId]);

  // Primeira data possível, respeitando a antecedência mínima de produção.
  const dataMinima = useMemo(() => {
    const horas = config?.antecedencia_minima_horas ?? 24;
    const d = new Date();
    d.setHours(d.getHours() + horas);
    return d.toISOString().slice(0, 10);
  }, [config]);

  useEffect(() => {
    if (!dataDesejada) setDataDesejada(dataMinima);
  }, [dataMinima, dataDesejada]);

  const valorSubtotal = subtotal();
  const taxa =
    tipoEntrega === 'PICKUP'
      ? 0
      : config?.frete_gratis_acima != null && valorSubtotal >= config.frete_gratis_acima
        ? 0
        : (config?.taxa_entrega_padrao ?? 0);
  const desconto = cupomAplicado?.desconto ?? 0;
  const recompensaSelecionada = recompensas.find((recompensa) => recompensa.pontos === pontosResgatar);
  const descontoPontos = recompensaSelecionada
    ? Math.min(recompensaSelecionada.valor_desconto, Math.max(valorSubtotal - desconto, 0))
    : 0;
  const total = Math.max(valorSubtotal - desconto - descontoPontos + taxa, 0);

  // Produto que exige pagamento antecipado bloqueia "pagar na entrega".
  const exigeAntecipado = itens.some((i) => i.produto.exige_pagamento_antecipado);

  if (itens.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 sm:px-8">
        <EstadoVazio
          icone="carrinho"
          titulo="Seu carrinho está vazio"
          descricao="Escolha seus doces antes de finalizar o pedido."
          acao={{ rotulo: 'Ver produtos', para: '/produtos' }}
        />
      </div>
    );
  }

  async function aplicarCupom() {
    setMensagemCupom('');
    if (!cupom.trim()) return;

    try {
      const resultado = await validarCupom(cupom.trim().toUpperCase(), valorSubtotal);
      setMensagemCupom(resultado.motivo);

      if (resultado.valido) {
        setCupomAplicado({ codigo: cupom.trim().toUpperCase(), desconto: resultado.desconto });
      } else {
        setCupomAplicado(null);
      }
    } catch (e) {
      setMensagemCupom(mensagemDeErro(e));
    }
  }

  async function finalizar() {
    setErro('');
    setEnviando(true);

    try {
      const pedido = await criarPedido({
        itens: itens.map((i) => ({
          produto_id: i.produto_id,
          quantidade: i.quantidade,
          observacao: i.observacao ?? null,
        })),
        tipoEntrega,
        metodoPagamento: metodo,
        dataDesejada,
        janelaHorario: janela,
        enderecoId: tipoEntrega === 'PICKUP' ? null : enderecoId,
        cupomCodigo: cupomAplicado?.codigo ?? null,
        pontosResgatar,
        observacoes: observacoes.trim() || null,
        preferenciaEntrega: metodo === 'ON_DELIVERY' ? preferencia : null,
      });

      limpar();
      navegar(`/pedido/${pedido.id}`);
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script mb-2 text-4xl text-chocolate-500">Finalizar pedido</h1>
      <Passos atual={etapa} />

      {erro && (
        <p
          role="alert"
          className="mb-4 rounded-doce bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {erro}
        </p>
      )}

      <div className="rounded-doce-lg bg-white p-5 shadow-doce sm:p-6">
        {/* ---------------- Etapa 1: dados ---------------- */}
        {etapa === 1 && (
          <section aria-labelledby="etapa-dados">
            <h2 id="etapa-dados" className="mb-4 text-lg font-semibold text-chocolate-500">
              Seus dados
            </h2>

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-marrom-400">Nome</dt>
                <dd className="text-right font-medium">{perfil?.nome_completo}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-marrom-400">Telefone</dt>
                <dd className="text-right font-medium">
                  {mascararTelefone(perfil?.telefone ?? '')}
                </dd>
              </div>
              <div className="flex min-w-0 justify-between gap-4">
                <dt className="shrink-0 text-marrom-400">E-mail</dt>
                <dd className="truncate text-right font-medium">{perfil?.email}</dd>
              </div>
            </dl>

            <p className="mt-3 text-xs text-marrom-400">
              Precisa corrigir algo?{' '}
              <a href="/minha-conta" className="font-medium text-rosa-500 underline">
                Editar meus dados
              </a>
            </p>

            <Botao larguraTotal className="mt-6" onClick={() => setEtapa(2)}>
              Continuar
            </Botao>
          </section>
        )}

        {/* ---------------- Etapa 2: entrega ---------------- */}
        {etapa === 2 && (
          <section aria-labelledby="etapa-entrega">
            <h2 id="etapa-entrega" className="mb-4 text-lg font-semibold text-chocolate-500">
              Como você quer receber?
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <OpcaoCartao
                selecionado={tipoEntrega === 'OWN_DELIVERY'}
                onClick={() => setTipoEntrega('OWN_DELIVERY')}
                icone="caminhao"
                titulo="Entrega"
                descricao={
                  taxa > 0 ? `Taxa de ${formatarPreco(taxa)}` : 'Frete grátis para este pedido'
                }
              />
              <OpcaoCartao
                selecionado={tipoEntrega === 'PICKUP'}
                onClick={() => setTipoEntrega('PICKUP')}
                icone="casa"
                titulo="Retirada no local"
                descricao="Sem taxa de entrega"
              />
            </div>

            {tipoEntrega !== 'PICKUP' && (
              <div className="mt-6">
                <h3 className="mb-3 font-semibold text-chocolate-500">Endereço de entrega</h3>

                {(enderecos?.length ?? 0) > 0 && !novoEndereco && (
                  <ul className="space-y-2">
                    {enderecos!.map((e) => (
                      <li key={e.id}>
                        <label className="flex cursor-pointer items-start gap-3 rounded-doce border-2 border-creme-300 p-3 transition has-[:checked]:border-rosa-500 has-[:checked]:bg-rosa-50">
                          <input
                            type="radio"
                            name="endereco"
                            value={e.id}
                            checked={enderecoId === e.id}
                            onChange={() => setEnderecoId(e.id)}
                            className="mt-1 size-4 accent-rosa-500"
                          />
                          <span className="text-sm">
                            <strong className="block text-chocolate-500">
                              {e.apelido ?? `${e.logradouro}, ${e.numero}`}
                            </strong>
                            <span className="text-marrom-400">
                              {e.logradouro}, {e.numero}
                              {e.complemento ? ` — ${e.complemento}` : ''} · {e.bairro} ·{' '}
                              {e.cidade}/{e.uf} · CEP {mascararCep(e.cep)}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}

                {novoEndereco ? (
                  <FormularioEndereco
                    onCancelar={() => setNovoEndereco(false)}
                    onSalvo={async (id) => {
                      await recarregarEnderecos();
                      setEnderecoId(id);
                      setNovoEndereco(false);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setNovoEndereco(true)}
                    className="mt-3 rounded-full border-2 border-dashed border-creme-300 px-4 py-2 text-sm font-medium text-marrom-400 transition hover:border-rosa-300 hover:text-rosa-500"
                  >
                    + Cadastrar novo endereço
                  </button>
                )}
              </div>
            )}

            <div className="mt-6 flex gap-3">
              <Botao variante="fantasma" onClick={() => setEtapa(1)}>
                Voltar
              </Botao>
              <Botao
                larguraTotal
                onClick={() => setEtapa(3)}
                disabled={tipoEntrega !== 'PICKUP' && !enderecoId}
              >
                Continuar
              </Botao>
            </div>
          </section>
        )}

        {/* ---------------- Etapa 3: data e horário ---------------- */}
        {etapa === 3 && (
          <section aria-labelledby="etapa-data">
            <h2 id="etapa-data" className="mb-1 text-lg font-semibold text-chocolate-500">
              Quando você quer receber?
            </h2>
            <p className="mb-4 text-sm text-marrom-400">
              Precisamos de {config?.antecedencia_minima_horas ?? 24} horas para preparar tudo
              com carinho.
            </p>

            <Campo
              rotulo="Data desejada"
              type="date"
              obrigatorio
              value={dataDesejada}
              min={dataMinima}
              onChange={(e) => setDataDesejada(e.target.value)}
            />

            <fieldset className="mt-4">
              <legend className="mb-2 text-sm font-medium text-chocolate-500">
                Faixa de horário
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {JANELAS.map((j) => (
                  <label
                    key={j}
                    className="cursor-pointer rounded-doce border-2 border-creme-300 px-3 py-2.5 text-center text-sm transition has-[:checked]:border-rosa-500 has-[:checked]:bg-rosa-50 has-[:checked]:font-semibold has-[:checked]:text-rosa-500"
                  >
                    <input
                      type="radio"
                      name="janela"
                      value={j}
                      checked={janela === j}
                      onChange={() => setJanela(j)}
                      className="sr-only"
                    />
                    {j}
                  </label>
                ))}
              </div>
            </fieldset>

            <AreaTexto
              rotulo="Observações do pedido"
              className="mt-4"
              rows={3}
              maxLength={1000}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Alguma preferência, recado ou detalhe da festa?"
            />

            <div className="mt-6 flex gap-3">
              <Botao variante="fantasma" onClick={() => setEtapa(2)}>
                Voltar
              </Botao>
              <Botao larguraTotal onClick={() => setEtapa(4)} disabled={!dataDesejada}>
                Continuar
              </Botao>
            </div>
          </section>
        )}

        {/* ---------------- Etapa 4: pagamento ---------------- */}
        {etapa === 4 && (
          <section aria-labelledby="etapa-pagamento">
            <h2 id="etapa-pagamento" className="mb-4 text-lg font-semibold text-chocolate-500">
              Forma de pagamento
            </h2>

            <div className="space-y-3">
              {config?.pix_ativo !== false && (
                <OpcaoCartao
                  selecionado={metodo === 'PIX_DIRECT'}
                  onClick={() => setMetodo('PIX_DIRECT')}
                  icone="pix"
                  titulo="PIX"
                  descricao="Você recebe o código para pagar logo após confirmar."
                  largo
                />
              )}

              {config?.cartao_ativo && (
                <OpcaoCartao
                  selecionado={metodo === 'CARD_ONLINE'}
                  onClick={() => setMetodo('CARD_ONLINE')}
                  icone="cartao"
                  titulo="Cartão online"
                  descricao="Pagamento seguro pelo Mercado Pago."
                  largo
                />
              )}

              {config?.pagamento_entrega_ativo && !exigeAntecipado && (
                <OpcaoCartao
                  selecionado={metodo === 'ON_DELIVERY'}
                  onClick={() => setMetodo('ON_DELIVERY')}
                  icone="maos"
                  titulo="Pagar na entrega"
                  descricao="Combine com a gente como prefere pagar."
                  largo
                />
              )}
            </div>

            {exigeAntecipado && (
              <p className="mt-3 rounded-doce bg-creme-200 px-3 py-2 text-xs text-chocolate-500">
                Um dos itens do seu pedido exige pagamento antecipado, então a opção de pagar
                na entrega não está disponível.
              </p>
            )}

            {metodo === 'ON_DELIVERY' && (
              <Selecao
                rotulo="Como você prefere pagar?"
                className="mt-4"
                value={preferencia}
                onChange={(e) => setPreferencia(e.target.value as PreferenciaNaEntrega)}
              >
                <option value="DINHEIRO">Dinheiro</option>
                <option value="PIX">PIX na entrega</option>
                <option value="CARTAO">Cartão na entrega</option>
                <option value="NAO_INFORMADO">Decido depois</option>
              </Selecao>
            )}

            {/* Cupom */}
            <div className="mt-6">
              <label
                htmlFor="cupom"
                className="mb-1.5 block text-sm font-medium text-chocolate-500"
              >
                Cupom de desconto
              </label>
              <div className="flex gap-2">
                <input
                  id="cupom"
                  value={cupom}
                  onChange={(e) => setCupom(e.target.value.toUpperCase())}
                  placeholder="SEUCUPOM"
                  className="min-h-11 w-full rounded-doce border-2 border-creme-300 px-4 uppercase focus:border-rosa-500 focus:outline-none"
                />
                <Botao type="button" variante="contorno" onClick={() => void aplicarCupom()}>
                  Aplicar
                </Botao>
              </div>
              {mensagemCupom && (
                <p
                  role="status"
                  className={`mt-1.5 text-xs font-medium ${
                    cupomAplicado ? 'text-green-700' : 'text-red-600'
                  }`}
                >
                  {mensagemCupom}
                </p>
              )}
            </div>

            <div className="mt-6 rounded-doce border border-creme-300 bg-creme-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-chocolate-500">Usar meus pontos</h3>
                  <p className="text-xs text-marrom-400">Saldo disponível: {contaPontos?.saldo ?? 0} pontos</p>
                </div>
                {pontosResgatar > 0 && (
                  <button type="button" className="text-xs font-semibold text-rosa-500" onClick={() => setPontosResgatar(0)}>
                    Remover
                  </button>
                )}
              </div>
              {recompensas.length > 0 ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {recompensas.map((recompensa) => {
                    const disponivel = (contaPontos?.saldo ?? 0) >= recompensa.pontos;
                    const selecionada = pontosResgatar === recompensa.pontos;
                    return (
                      <button
                        key={recompensa.id}
                        type="button"
                        disabled={!disponivel}
                        onClick={() => setPontosResgatar(selecionada ? 0 : recompensa.pontos)}
                        className={`rounded-doce border-2 p-3 text-left text-sm transition ${
                          selecionada
                            ? 'border-rosa-500 bg-rosa-50'
                            : disponivel
                              ? 'border-creme-300 bg-white hover:border-rosa-300'
                              : 'cursor-not-allowed border-creme-200 bg-creme-100 opacity-60'
                        }`}
                      >
                        <span className="block font-semibold text-chocolate-500">{recompensa.nome}</span>
                        <span className="block text-xs text-marrom-400">{recompensa.pontos} pontos · {formatarPreco(recompensa.valor_desconto)} de desconto</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-xs text-marrom-400">Nenhum benefício de pontos está disponível no momento.</p>
              )}
            </div>

            {/* Resumo final */}
            <div className="mt-6 rounded-doce bg-creme-100 p-4">
              <h3 className="mb-3 font-semibold text-chocolate-500">Resumo do pedido</h3>

              <dl className="space-y-1.5 text-sm">
                <Linha rotulo="Subtotal" valor={formatarPreco(valorSubtotal)} />
                {desconto > 0 && (
                  <Linha rotulo="Desconto" valor={`- ${formatarPreco(desconto)}`} destaque />
                )}
                {descontoPontos > 0 && (
                  <Linha rotulo="Desconto em pontos" valor={`- ${formatarPreco(descontoPontos)}`} destaque />
                )}
                <Linha
                  rotulo="Entrega"
                  valor={taxa > 0 ? formatarPreco(taxa) : 'Grátis'}
                />
                <div className="flex justify-between border-t border-creme-300 pt-2 text-base">
                  <dt className="font-semibold text-chocolate-500">Total</dt>
                  <dd className="font-bold text-rosa-500">{formatarPreco(total)}</dd>
                </div>
              </dl>

              <p className="mt-3 text-xs text-marrom-400">
                {dataDesejada && `Para ${formatarDataLonga(dataDesejada)}, entre ${janela}.`}{' '}
                Os valores são conferidos pelo nosso sistema ao concluir o pedido.
              </p>
            </div>

            <div className="mt-6 flex gap-3">
              <Botao variante="fantasma" onClick={() => setEtapa(3)} disabled={enviando}>
                Voltar
              </Botao>
              <Botao larguraTotal tamanho="grande" carregando={enviando} onClick={finalizar}>
                Concluir pedido
              </Botao>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function Passos({ atual }: { atual: Etapa }) {
  const nomes = ['Dados', 'Entrega', 'Data', 'Pagamento'];

  return (
    <ol className="mb-6 flex items-center gap-1 text-xs" aria-label="Etapas do checkout">
      {nomes.map((nome, i) => {
        const numero = (i + 1) as Etapa;
        const concluida = numero < atual;
        const ativa = numero === atual;

        return (
          <li key={nome} className="flex flex-1 items-center gap-1">
            <span
              aria-current={ativa ? 'step' : undefined}
              className={[
                'flex size-7 shrink-0 items-center justify-center rounded-full font-bold',
                ativa
                  ? 'bg-rosa-500 text-white'
                  : concluida
                    ? 'bg-rosa-200 text-rosa-600'
                    : 'bg-creme-200 text-marrom-300',
              ].join(' ')}
            >
              {concluida ? '✓' : numero}
            </span>
            <span
              className={`hidden sm:inline ${ativa ? 'font-semibold text-rosa-500' : 'text-marrom-400'}`}
            >
              {nome}
            </span>
            {i < nomes.length - 1 && <span className="h-px flex-1 bg-creme-300" />}
          </li>
        );
      })}
    </ol>
  );
}

function OpcaoCartao({
  selecionado,
  onClick,
  icone,
  titulo,
  descricao,
  largo,
}: {
  selecionado: boolean;
  onClick: () => void;
  icone: NomeIcone;
  titulo: string;
  descricao: string;
  largo?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selecionado}
      className={[
        'flex items-center gap-3 rounded-doce border-2 p-4 text-left transition',
        largo ? 'w-full' : '',
        selecionado
          ? 'border-rosa-500 bg-rosa-50'
          : 'border-creme-300 hover:border-rosa-300',
      ].join(' ')}
    >
      <Icone nome={icone} className="size-8 shrink-0 text-rosa-500" />
      <span className="min-w-0">
        <span className="block font-semibold text-chocolate-500">{titulo}</span>
        <span className="block text-xs text-marrom-400">{descricao}</span>
      </span>
    </button>
  );
}

function Linha({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string;
  valor: string;
  destaque?: boolean;
}) {
  return (
    <div className="flex justify-between">
      <dt className="text-marrom-400">{rotulo}</dt>
      <dd className={destaque ? 'font-medium text-green-700' : 'text-chocolate-500'}>{valor}</dd>
    </div>
  );
}

/** Cadastro rápido de endereço dentro do próprio checkout. */
function FormularioEndereco({
  onCancelar,
  onSalvo,
}: {
  onCancelar: () => void;
  onSalvo: (id: string) => void | Promise<void>;
}) {
  const { perfil } = useAuth();
  const [form, setForm] = useState({
    cep: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    uf: '',
    referencia: '',
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  // O endereço mostrado (rua, bairro, cidade, UF) é derivado do CEP: ao achar
  // um CEP novo, ele SUBSTITUI o que estava nos campos — mesmo que a pessoa
  // tivesse editado à mão. Só número, complemento e referência são do usuário
  // e nunca são tocados aqui.
  const estadoBuscaCep = useBuscaCep(form.cep, (endereco) => {
    setErro('');
    setForm((atual) => ({
      ...atual,
      logradouro: endereco.logradouro,
      bairro: endereco.bairro,
      cidade: endereco.cidade,
      uf: endereco.uf,
    }));
  });

  async function salvar() {
    if (!perfil) return;
    setErro('');

    if (!cepValido(form.cep)) {
      setErro('Informe um CEP válido.');
      return;
    }

    setSalvando(true);

    try {
      const criado = await salvarEndereco(
        {
          apelido: null,
          cep: form.cep.replace(/\D/g, ''),
          logradouro: form.logradouro,
          numero: form.numero,
          complemento: form.complemento || null,
          bairro: form.bairro,
          cidade: form.cidade,
          uf: form.uf.toUpperCase(),
          referencia: form.referencia || null,
          principal: false,
        },
        perfil.id,
      );
      await onSalvo(criado.id);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="mt-3 space-y-3 rounded-doce border-2 border-creme-300 p-4">
      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}

      <div>
        <Campo
          rotulo="CEP"
          obrigatorio
          inputMode="numeric"
          value={form.cep}
          onChange={(e) => setForm({ ...form, cep: mascararCep(e.target.value) })}
          placeholder="00000-000"
        />
        {estadoBuscaCep === 'buscando' && (
          <p className="mt-1 text-xs text-marrom-400">Buscando endereço pelo CEP...</p>
        )}
        {estadoBuscaCep === 'encontrado' && (
          <p className="mt-1 text-xs text-green-700">Endereço encontrado.</p>
        )}
        {estadoBuscaCep === 'nao_encontrado' && (
          <p className="mt-1 text-xs text-red-600">
            CEP não encontrado. Preencha o endereço manualmente.
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Campo
          rotulo="Rua / Logradouro"
          obrigatorio
          value={form.logradouro}
          onChange={(e) => setForm({ ...form, logradouro: e.target.value })}
        />
        <Campo
          rotulo="Número"
          obrigatorio
          value={form.numero}
          onChange={(e) => setForm({ ...form, numero: e.target.value })}
        />
      </div>

      <Campo
        rotulo="Complemento"
        value={form.complemento}
        onChange={(e) => setForm({ ...form, complemento: e.target.value })}
        placeholder="Apto, bloco..."
      />

      <Campo
        rotulo="Bairro"
        obrigatorio
        value={form.bairro}
        onChange={(e) => setForm({ ...form, bairro: e.target.value })}
      />

      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Campo
          rotulo="Cidade"
          obrigatorio
          value={form.cidade}
          onChange={(e) => setForm({ ...form, cidade: e.target.value })}
        />
        <Campo
          rotulo="UF"
          obrigatorio
          maxLength={2}
          value={form.uf}
          onChange={(e) => setForm({ ...form, uf: e.target.value.toUpperCase() })}
          placeholder="RJ"
        />
      </div>

      <Campo
        rotulo="Ponto de referência"
        value={form.referencia}
        onChange={(e) => setForm({ ...form, referencia: e.target.value })}
        placeholder="Próximo à padaria..."
      />

      <div className="flex gap-2">
        <Botao variante="fantasma" onClick={onCancelar}>
          Cancelar
        </Botao>
        <Botao larguraTotal carregando={salvando} onClick={salvar}>
          Salvar endereço
        </Botao>
      </div>
    </div>
  );
}
