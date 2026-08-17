import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CardProduto } from '@/components/CardProduto';
import { EstadoErro, EstadoVazio, GradeEsqueleto } from '@/components/ui/Estados';
import { useCategorias, useProdutos } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import type { FiltrosProduto } from '@/services/loja';

const ORDENACOES: { valor: NonNullable<FiltrosProduto['ordenacao']>; rotulo: string }[] = [
  { valor: 'relevancia', rotulo: 'Mais relevantes' },
  { valor: 'preco-asc', rotulo: 'Menor preço' },
  { valor: 'preco-desc', rotulo: 'Maior preço' },
  { valor: 'nota', rotulo: 'Melhor avaliados' },
  { valor: 'novidades', rotulo: 'Novidades' },
];

const POR_PAGINA = 12;

export default function Produtos() {
  const [params, setParams] = useSearchParams();
  const [buscaLocal, setBuscaLocal] = useState(params.get('busca') ?? '');

  const categoriaSlug = params.get('categoria') ?? undefined;
  const busca = params.get('busca') ?? undefined;
  const ordenacao = (params.get('ordem') ??
    'relevancia') as NonNullable<FiltrosProduto['ordenacao']>;
  const pagina = Math.max(1, Number(params.get('pagina') ?? 1));

  const { data: categorias } = useCategorias();
  const { data, isLoading, isError, refetch } = useProdutos({
    categoriaSlug,
    busca,
    ordenacao,
    pagina,
    porPagina: POR_PAGINA,
  });

  const categoriaAtual = categorias?.find((c) => c.slug === categoriaSlug);
  const titulo = categoriaAtual ? categoriaAtual.nome : 'Todos os produtos';

  useSeo({
    titulo: `${titulo} — Vi amor doces`,
    descricao:
      categoriaAtual?.descricao ??
      'Conheça nossos doces artesanais: brigadeiros gourmet, copos da felicidade, bolos, tortas, kits e presentes.',
  });

  /** Altera um filtro preservando os demais e voltando para a página 1. */
  function atualizarFiltro(chave: string, valor: string | null) {
    const novos = new URLSearchParams(params);

    if (valor) novos.set(chave, valor);
    else novos.delete(chave);

    if (chave !== 'pagina') novos.delete('pagina');
    setParams(novos);
  }

  const totalPaginas = Math.ceil((data?.total ?? 0) / POR_PAGINA);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
      <header className="mb-6">
        <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">{titulo}</h1>
        {categoriaAtual?.descricao && (
          <p className="mt-1 text-marrom-400">{categoriaAtual.descricao}</p>
        )}
      </header>

      {/* Busca */}
      <form
        role="search"
        className="mb-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          atualizarFiltro('busca', buscaLocal.trim() || null);
        }}
      >
        <label htmlFor="campo-busca" className="sr-only">
          Buscar doces
        </label>
        <input
          id="campo-busca"
          type="search"
          value={buscaLocal}
          onChange={(e) => setBuscaLocal(e.target.value)}
          placeholder="Buscar por brigadeiro, bolo, copo..."
          className="min-h-11 w-full rounded-full border-2 border-creme-300 bg-white px-5 text-chocolate-500 placeholder:text-marrom-300 focus:border-rosa-500 focus:outline-none"
        />
        <button
          type="submit"
          className="min-h-11 shrink-0 rounded-full bg-rosa-500 px-6 font-semibold text-white transition hover:bg-rosa-600"
        >
          Buscar
        </button>
      </form>

      {/* Filtros */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <ul className="flex flex-wrap gap-2">
          <li>
            <BotaoFiltro
              ativo={!categoriaSlug}
              onClick={() => atualizarFiltro('categoria', null)}
            >
              Todos
            </BotaoFiltro>
          </li>
          {(categorias ?? []).map((c) => (
            <li key={c.id}>
              <BotaoFiltro
                ativo={categoriaSlug === c.slug}
                onClick={() => atualizarFiltro('categoria', c.slug)}
              >
                {c.nome}
              </BotaoFiltro>
            </li>
          ))}
        </ul>

        <div className="ml-auto">
          <label htmlFor="ordenacao" className="sr-only">
            Ordenar por
          </label>
          <select
            id="ordenacao"
            value={ordenacao}
            onChange={(e) => atualizarFiltro('ordem', e.target.value)}
            className="min-h-11 rounded-full border-2 border-creme-300 bg-white px-4 text-sm text-chocolate-500 focus:border-rosa-500 focus:outline-none"
          >
            {ORDENACOES.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Resultados */}
      {isLoading ? (
        <GradeEsqueleto quantidade={POR_PAGINA} />
      ) : isError ? (
        <EstadoErro aoTentarNovamente={() => void refetch()} />
      ) : (data?.produtos.length ?? 0) === 0 ? (
        <EstadoVazio
          icone="lupa"
          titulo="Nenhum doce encontrado"
          descricao="Tente buscar por outro termo ou explore as categorias."
          acao={{ rotulo: 'Ver todos os produtos', para: '/produtos' }}
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-marrom-400" aria-live="polite">
            {data!.total} {data!.total === 1 ? 'produto encontrado' : 'produtos encontrados'}
          </p>

          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {data!.produtos.map((produto, i) => (
              <CardProduto key={produto.id} produto={produto} prioridade={i < 4} />
            ))}
          </div>

          {totalPaginas > 1 && (
            <nav aria-label="Paginação" className="mt-10 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={pagina <= 1}
                onClick={() => atualizarFiltro('pagina', String(pagina - 1))}
                className="min-h-11 rounded-full border-2 border-creme-300 px-5 font-medium text-chocolate-500 transition hover:border-rosa-500 disabled:opacity-40"
              >
                Anterior
              </button>

              <span className="px-3 text-sm text-marrom-400">
                Página {pagina} de {totalPaginas}
              </span>

              <button
                type="button"
                disabled={pagina >= totalPaginas}
                onClick={() => atualizarFiltro('pagina', String(pagina + 1))}
                className="min-h-11 rounded-full border-2 border-creme-300 px-5 font-medium text-chocolate-500 transition hover:border-rosa-500 disabled:opacity-40"
              >
                Próxima
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

function BotaoFiltro({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={[
        'min-h-10 rounded-full px-4 text-sm font-medium transition',
        ativo
          ? 'bg-rosa-500 text-white'
          : 'border-2 border-creme-300 bg-white text-chocolate-500 hover:border-rosa-300',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
