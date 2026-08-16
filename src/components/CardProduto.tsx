import { Link } from 'react-router-dom';
import { imagemPrincipal, precoEfetivo } from '@/services/loja';
import { useCarrinho } from '@/features/carrinho/useCarrinho';
import { formatarPreco } from '@/utils/formato';
import type { Produto } from '@/types/banco';

interface CardProdutoProps {
  produto: Produto;
  /** A primeira fileira carrega adiantado; o resto fica lazy (melhora o LCP). */
  prioridade?: boolean;
}

export function CardProduto({ produto, prioridade = false }: CardProdutoProps) {
  const adicionar = useCarrinho((e) => e.adicionar);
  const imagem = imagemPrincipal(produto);
  const preco = precoEfetivo(produto);
  const temPromocao = produto.preco_promocional != null;

  const desconto = temPromocao
    ? Math.round((1 - produto.preco_promocional! / produto.preco) * 100)
    : 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-doce-lg bg-white shadow-doce transition-shadow hover:shadow-doce-lg">
      <Link
        to={`/produtos/${produto.slug}`}
        className="relative block aspect-[4/3] overflow-hidden bg-creme-200"
      >
        {imagem ? (
          <img
            src={imagem.url}
            alt={imagem.alt}
            loading={prioridade ? 'eager' : 'lazy'}
            fetchPriority={prioridade ? 'high' : 'auto'}
            decoding="async"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-5xl" aria-hidden="true">
            🍰
          </div>
        )}

        {temPromocao && desconto > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-rosa-500 px-2.5 py-1 text-xs font-bold text-white">
            -{desconto}%
          </span>
        )}

        {produto.eh_demonstracao && (
          <span className="absolute right-3 top-3 rounded-full bg-chocolate-500/85 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-wide text-creme-100">
            Exemplo
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-semibold leading-snug text-chocolate-500">
          <Link to={`/produtos/${produto.slug}`} className="rounded hover:text-rosa-500">
            {produto.nome}
          </Link>
        </h3>

        {produto.descricao_curta && (
          <p className="line-clamp-2 text-sm text-marrom-400">{produto.descricao_curta}</p>
        )}

        {produto.total_avaliacoes > 0 && (
          <div className="flex items-center gap-1.5">
            <Estrelas nota={produto.nota_media} />
            <span className="text-xs text-marrom-400">
              {produto.nota_media.toFixed(1).replace('.', ',')} ({produto.total_avaliacoes})
            </span>
          </div>
        )}

        <div className="mt-auto pt-2">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-rosa-500">{formatarPreco(preco)}</span>
            {temPromocao && (
              <span className="text-sm text-marrom-300 line-through">
                {formatarPreco(produto.preco)}
              </span>
            )}
          </div>
          <span className="text-xs text-marrom-400">por {produto.unidade}</span>

          <button
            type="button"
            onClick={() => adicionar(produto)}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-rosa-500 px-4 font-semibold text-white shadow-rosa transition hover:bg-rosa-600 active:bg-rosa-700"
            aria-label={`Adicionar ${produto.nome} ao carrinho`}
          >
            <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            Adicionar
          </button>
        </div>
      </div>
    </article>
  );
}

/** Estrelas de avaliação. O texto acessível vai no aria-label do conjunto. */
export function Estrelas({ nota, tamanho = 'size-4' }: { nota: number; tamanho?: string }) {
  return (
    <span
      className="inline-flex gap-0.5"
      role="img"
      aria-label={`Nota ${nota.toFixed(1).replace('.', ',')} de 5`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className={`${tamanho} ${i <= Math.round(nota) ? 'text-rosa-500' : 'text-creme-300'}`}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="m12 2 2.9 6.3 6.6.7-4.9 4.5 1.3 6.5L12 16.8 6.1 20l1.3-6.5L2.5 9l6.6-.7L12 2Z" />
        </svg>
      ))}
    </span>
  );
}
