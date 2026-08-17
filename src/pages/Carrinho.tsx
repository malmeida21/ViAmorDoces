import { Link, useNavigate } from 'react-router-dom';
import { BotaoLink } from '@/components/ui/Botao';
import { Icone } from '@/components/Icone';
import { EstadoVazio } from '@/components/ui/Estados';
import { useCarrinho } from '@/features/carrinho/useCarrinho';
import { useAuth } from '@/features/auth/useAuth';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { imagemPrincipal, precoEfetivo } from '@/services/loja';
import { formatarPreco } from '@/utils/formato';

export default function Carrinho() {
  const { itens, alterarQuantidade, remover, alterarObservacao, subtotal } = useCarrinho();
  const { usuario } = useAuth();
  const { data: config } = useConfiguracoes();
  const navegar = useNavigate();

  useSeo({ titulo: 'Meu carrinho — Vi amor doces', naoIndexar: true });

  const valorSubtotal = subtotal();
  const pedidoMinimo = config?.pedido_minimo ?? 0;
  const faltaParaMinimo = Math.max(pedidoMinimo - valorSubtotal, 0);
  const freteGratisAcima = config?.frete_gratis_acima ?? null;
  const faltaFreteGratis =
    freteGratisAcima != null ? Math.max(freteGratisAcima - valorSubtotal, 0) : 0;

  if (itens.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 sm:px-8">
        <EstadoVazio
          icone="carrinho"
          titulo="Seu carrinho está vazio"
          descricao="Que tal dar uma olhadinha nos nossos doces? Tem coisa boa esperando por você."
          acao={{ rotulo: 'Ver produtos', para: '/produtos' }}
        />
      </div>
    );
  }

  function irParaCheckout() {
    if (!usuario) {
      navegar('/entrar', { state: { de: '/checkout' } });
      return;
    }
    navegar('/checkout');
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script mb-6 text-4xl text-chocolate-500 sm:text-5xl">Meu carrinho</h1>

      {/*
        `minmax(0,1fr)` em vez de `1fr`: uma trilha `1fr` nunca encolhe abaixo do
        min-content do conteúdo, e o `truncate` do nome do produto (white-space:
        nowrap) tem min-content do tamanho do texto inteiro. Sem isso, a coluna
        estoura a largura da tela no celular. O `min-w-0` nos filhos completa a
        correção, permitindo que o texto realmente seja cortado com reticências.
      */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Itens */}
        <ul className="min-w-0 space-y-3">
          {itens.map((item) => {
            const imagem = imagemPrincipal(item.produto);
            const preco = precoEfetivo(item.produto);
            const chave = `${item.produto_id}-${item.observacao ?? ''}`;

            return (
              <li
                key={chave}
                className="flex gap-4 rounded-doce-lg bg-white p-4 shadow-doce"
              >
                <Link
                  to={`/produtos/${item.produto.slug}`}
                  className="size-16 shrink-0 overflow-hidden rounded-doce bg-creme-200 xs:size-20 sm:size-24"
                >
                  {imagem ? (
                    <img
                      src={imagem.url}
                      alt={imagem.alt}
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="flex size-full items-center justify-center text-rosa-200">
                      <Icone nome="cupcake" className="size-8" traco={1.3} />
                    </span>
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-chocolate-500">
                        <Link to={`/produtos/${item.produto.slug}`} className="hover:text-rosa-500">
                          {item.produto.nome}
                        </Link>
                      </h2>
                      <p className="text-sm text-marrom-400">
                        {formatarPreco(preco)} / {item.produto.unidade}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => remover(item.produto_id, item.observacao)}
                      className="shrink-0 rounded-full p-2 text-marrom-300 transition hover:bg-creme-200 hover:text-red-600"
                      aria-label={`Remover ${item.produto.nome} do carrinho`}
                    >
                      <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
                        <path
                          d="M4 7h16M9 7V5h6v2m-8 0 1 12h8l1-12"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>

                  <label className="text-xs text-marrom-400">
                    <span className="sr-only">Observação para {item.produto.nome}</span>
                    <input
                      type="text"
                      defaultValue={item.observacao ?? ''}
                      onBlur={(e) =>
                        alterarObservacao(
                          item.produto_id,
                          item.observacao ?? null,
                          e.target.value.trim() || null,
                        )
                      }
                      placeholder="Alguma observação? (ex.: sem granulado)"
                      maxLength={500}
                      className="w-full rounded-doce border border-creme-300 bg-creme-50 px-3 py-1.5 text-sm text-chocolate-500 placeholder:text-marrom-300 focus:border-rosa-500 focus:outline-none"
                    />
                  </label>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                    <div className="flex items-center gap-1 rounded-full border-2 border-creme-300">
                      <BotaoQuantidade
                        rotulo={`Diminuir quantidade de ${item.produto.nome}`}
                        onClick={() =>
                          alterarQuantidade(
                            item.produto_id,
                            item.quantidade - 1,
                            item.observacao,
                          )
                        }
                      >
                        −
                      </BotaoQuantidade>

                      <span
                        className="min-w-8 text-center font-semibold text-chocolate-500"
                        aria-live="polite"
                      >
                        {item.quantidade}
                      </span>

                      <BotaoQuantidade
                        rotulo={`Aumentar quantidade de ${item.produto.nome}`}
                        onClick={() =>
                          alterarQuantidade(
                            item.produto_id,
                            item.quantidade + 1,
                            item.observacao,
                          )
                        }
                      >
                        +
                      </BotaoQuantidade>
                    </div>

                    <span className="shrink-0 font-bold text-rosa-500">
                      {formatarPreco(preco * item.quantidade)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Resumo */}
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-doce-lg bg-white p-5 shadow-doce">
            <h2 className="mb-4 font-semibold text-chocolate-500">Resumo</h2>

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-marrom-400">Subtotal</dt>
                <dd className="font-medium text-chocolate-500">
                  {formatarPreco(valorSubtotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-marrom-400">Entrega</dt>
                <dd className="text-marrom-400">calculada no checkout</dd>
              </div>
            </dl>

            <hr className="my-4 border-creme-200" />

            <div className="flex items-baseline justify-between">
              <span className="font-semibold text-chocolate-500">Total estimado</span>
              <span className="text-2xl font-bold text-rosa-500">
                {formatarPreco(valorSubtotal)}
              </span>
            </div>

            {faltaParaMinimo > 0 && (
              <p
                role="status"
                className="mt-4 rounded-doce bg-rosa-100 px-3 py-2 text-xs text-chocolate-500"
              >
                Faltam <strong>{formatarPreco(faltaParaMinimo)}</strong> para atingir o pedido
                mínimo de {formatarPreco(pedidoMinimo)}.
              </p>
            )}

            {faltaParaMinimo === 0 && faltaFreteGratis > 0 && (
              <p
                role="status"
                className="mt-4 rounded-doce bg-creme-200 px-3 py-2 text-xs text-chocolate-500"
              >
                <Icone nome="caminhao" className="mr-1 inline-block size-4 align-text-bottom" />
                Faltam <strong>{formatarPreco(faltaFreteGratis)}</strong> para ganhar frete
                grátis!
              </p>
            )}

            <button
              type="button"
              onClick={irParaCheckout}
              disabled={faltaParaMinimo > 0}
              className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-rosa-500 px-6 font-semibold text-white shadow-rosa transition hover:bg-rosa-600 disabled:cursor-not-allowed disabled:bg-rosa-300"
            >
              Finalizar pedido
            </button>

            <BotaoLink para="/produtos" variante="fantasma" larguraTotal className="mt-2">
              Continuar comprando
            </BotaoLink>
          </div>
        </aside>
      </div>
    </div>
  );
}

function BotaoQuantidade({
  rotulo,
  onClick,
  children,
}: {
  rotulo: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={rotulo}
      className="inline-flex size-9 items-center justify-center rounded-full text-lg font-bold text-chocolate-500 transition hover:bg-creme-200"
    >
      {children}
    </button>
  );
}
