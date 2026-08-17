import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Botao, BotaoLink } from '@/components/ui/Botao';
import { Icone } from '@/components/Icone';
import { AreaTexto } from '@/components/ui/Campo';
import { Estrelas } from '@/components/CardProduto';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { useCarrinho } from '@/features/carrinho/useCarrinho';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { buscarProdutoPorSlug, listarAvaliacoesDoProduto, precoEfetivo } from '@/services/loja';
import { formatarPreco, tempoRelativo } from '@/utils/formato';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';

export default function DetalheProduto() {
  const { slug } = useParams<{ slug: string }>();
  const adicionar = useCarrinho((e) => e.adicionar);
  const { data: config } = useConfiguracoes();

  const [quantidade, setQuantidade] = useState(1);
  const [observacao, setObservacao] = useState('');
  const [imagemAtiva, setImagemAtiva] = useState(0);
  const [adicionado, setAdicionado] = useState(false);

  const { data: produto, isLoading } = useQuery({
    queryKey: ['produto', slug],
    queryFn: () => buscarProdutoPorSlug(slug!),
    enabled: Boolean(slug),
  });

  const { data: avaliacoes } = useQuery({
    queryKey: ['avaliacoes', produto?.id],
    queryFn: () => listarAvaliacoesDoProduto(produto!.id),
    enabled: Boolean(produto?.id),
  });

  useSeo({
    titulo: produto ? `${produto.nome} — Vi amor doces` : 'Produto — Vi amor doces',
    descricao: produto?.descricao_curta ?? produto?.descricao ?? undefined,
    dadosEstruturados: produto
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: produto.nome,
          description: produto.descricao_curta ?? produto.descricao ?? '',
          offers: {
            '@type': 'Offer',
            price: precoEfetivo(produto),
            priceCurrency: 'BRL',
            availability: produto.ativo
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          },
          ...(produto.total_avaliacoes > 0 && {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: produto.nota_media,
              reviewCount: produto.total_avaliacoes,
            },
          }),
        }
      : undefined,
  });

  if (isLoading) return <Carregando />;

  if (!produto) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16">
        <EstadoVazio
          icone="cupcake"
          titulo="Produto não encontrado"
          descricao="Talvez ele tenha saído do cardápio. Veja outras delícias!"
          acao={{ rotulo: 'Ver produtos', para: '/produtos' }}
        />
      </div>
    );
  }

  const imagens = produto.imagens ?? [];
  const preco = precoEfetivo(produto);
  const temPromocao = produto.preco_promocional != null;
  const avaliacoesPublicadas = avaliacoes ?? [];
  const mediaAvaliacoes = avaliacoesPublicadas.length > 0
    ? avaliacoesPublicadas.reduce((total, avaliacao) => total + avaliacao.nota, 0) / avaliacoesPublicadas.length
    : produto.nota_media;

  function aoAdicionar() {
    adicionar(produto!, quantidade, observacao.trim() || null);
    setAdicionado(true);
    setTimeout(() => setAdicionado(false), 2500);
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
      <nav aria-label="Você está em" className="mb-5 text-sm text-marrom-400">
        <Link to="/produtos" className="hover:text-rosa-500">Produtos</Link>
        {produto.categoria && (
          <>
            {' / '}
            <Link to={`/produtos?categoria=${produto.categoria.slug}`} className="hover:text-rosa-500">
              {produto.categoria.nome}
            </Link>
          </>
        )}
        {' / '}
        <span className="text-chocolate-500">{produto.nome}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Galeria */}
        <div>
          <div className="aspect-square overflow-hidden rounded-doce-lg bg-creme-200">
            {imagens.length > 0 ? (
              <img
                src={imagens[imagemAtiva]?.url ?? imagens[0]!.url}
                alt={imagens[imagemAtiva]?.alt ?? produto.nome}
                fetchPriority="high"
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-rosa-200">
                <Icone nome="cupcake" className="size-28" traco={1.1} />
              </div>
            )}
          </div>

          {imagens.length > 1 && (
            <ul className="mt-3 flex gap-2 overflow-x-auto">
              {imagens.map((img, i) => (
                <li key={img.id}>
                  <button
                    type="button"
                    onClick={() => setImagemAtiva(i)}
                    aria-label={`Ver imagem ${i + 1} de ${produto.nome}`}
                    aria-current={i === imagemAtiva}
                    className={`size-16 overflow-hidden rounded-doce border-2 ${
                      i === imagemAtiva ? 'border-rosa-500' : 'border-creme-300'
                    }`}
                  >
                    <img src={img.url} alt="" loading="lazy" className="size-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <section aria-labelledby="avaliacoes" className="mt-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="avaliacoes" className="fonte-script text-3xl text-chocolate-500">
                  Avaliações
                </h2>
                <div className="mt-2 flex items-center gap-2">
                  <Estrelas nota={mediaAvaliacoes} tamanho="size-5" />
                  <span className="text-sm font-semibold text-chocolate-500">
                    {mediaAvaliacoes > 0 ? mediaAvaliacoes.toFixed(1).replace('.', ',') : 'Sem nota'}
                  </span>
                  <span className="text-sm text-marrom-400">
                    ({avaliacoesPublicadas.length} {avaliacoesPublicadas.length === 1 ? 'avaliação' : 'avaliações'})
                  </span>
                </div>
              </div>
            </div>

            {avaliacoesPublicadas.length > 0 ? (
              <ul className="mt-4 space-y-3">
                {avaliacoesPublicadas.map((avaliacao) => (
                  <li key={avaliacao.id} className="rounded-doce-lg bg-white p-4 shadow-doce">
                    <div className="flex items-center justify-between gap-3">
                      <Estrelas nota={avaliacao.nota} />
                      <span className="text-xs text-marrom-400">{tempoRelativo(avaliacao.criado_em)}</span>
                    </div>
                    {avaliacao.comentario && (
                      <p className="mt-2 text-sm text-chocolate-500">{avaliacao.comentario}</p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-doce-lg bg-creme-50 p-4 text-sm text-marrom-400">
                Este produto ainda não recebeu avaliações publicadas.
              </p>
            )}
          </section>
        </div>

        {/* Informações */}
        <div>
          <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">{produto.nome}</h1>

          {produto.total_avaliacoes > 0 && (
            <div className="mt-2 flex items-center gap-2">
              <Estrelas nota={produto.nota_media} tamanho="size-5" />
              <span className="text-sm text-marrom-400">
                {produto.nota_media.toFixed(1).replace('.', ',')} ({produto.total_avaliacoes}{' '}
                {produto.total_avaliacoes === 1 ? 'avaliação' : 'avaliações'})
              </span>
            </div>
          )}

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-rosa-500">{formatarPreco(preco)}</span>
            {temPromocao && (
              <span className="text-lg text-marrom-300 line-through">
                {formatarPreco(produto.preco)}
              </span>
            )}
            <span className="text-sm text-marrom-400">por {produto.unidade}</span>
          </div>

          {produto.descricao && (
            <p className="mt-4 leading-relaxed text-chocolate-500">{produto.descricao}</p>
          )}

          <ul className="mt-5 space-y-1.5 text-sm text-marrom-400">
            <li className="flex items-center gap-2">
              <Icone nome="relogio" className="size-4 shrink-0 text-rosa-400" />
              Preparo em até {produto.tempo_preparo_horas} horas
            </li>
            {produto.peso_gramas && <li>Aproximadamente {produto.peso_gramas}g</li>}
            {produto.tamanho && <li>{produto.tamanho}</li>}
            {produto.exige_pagamento_antecipado && (
              <li className="flex items-center gap-2">
                <Icone nome="cartao" className="size-4 shrink-0 text-rosa-400" />
                Requer pagamento antecipado
              </li>
            )}
          </ul>

          <div className="mt-6 space-y-3">
            <AreaTexto
              rotulo="Observação"
              rows={2}
              maxLength={500}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex.: sem granulado, escrever 'Parabéns Ana'..."
            />

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 rounded-full border-2 border-creme-300">
                <button
                  type="button"
                  onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir quantidade"
                  className="size-11 rounded-full text-lg font-bold text-chocolate-500 hover:bg-creme-200"
                >
                  −
                </button>
                <span className="min-w-10 text-center font-semibold" aria-live="polite">
                  {quantidade}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantidade((q) => Math.min(999, q + 1))}
                  aria-label="Aumentar quantidade"
                  className="size-11 rounded-full text-lg font-bold text-chocolate-500 hover:bg-creme-200"
                >
                  +
                </button>
              </div>

              <Botao larguraTotal tamanho="grande" onClick={aoAdicionar}>
                {adicionado ? '✓ Adicionado!' : 'Adicionar ao carrinho'}
              </Botao>
            </div>

            {config?.whatsapp && (
              <BotaoLink
                para={linkWhatsApp(config.whatsapp, MENSAGENS.produto(produto.nome))}
                externo
                variante="contorno"
                larguraTotal
              >
                Tirar dúvida no WhatsApp
              </BotaoLink>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
