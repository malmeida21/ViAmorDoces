import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icone } from '@/components/Icone';
import { imagemPrincipal } from '@/services/loja';
import type { Produto } from '@/types/banco';

interface CarrosselDestaquesProps {
  produtos: Produto[];
}

export function CarrosselDestaques({ produtos }: CarrosselDestaquesProps) {
  const [indiceAtivo, setIndiceAtivo] = useState(0);

  useEffect(() => {
    setIndiceAtivo(0);
  }, [produtos]);

  useEffect(() => {
    if (produtos.length < 2) return undefined;

    const temporizador = window.setInterval(() => {
      setIndiceAtivo((atual) => (atual + 1) % produtos.length);
    }, 5000);

    return () => window.clearInterval(temporizador);
  }, [produtos.length]);

  if (produtos.length === 0) {
    return (
      <div className="flex aspect-square size-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-rosa-100 to-creme-200">
        <Icone nome="cupcake" className="size-32 text-rosa-500" traco={1.2} />
        <p className="fonte-script text-3xl text-chocolate-500">Nossas delicias</p>
      </div>
    );
  }

  const produto = produtos[indiceAtivo] ?? produtos[0]!;
  const imagem = imagemPrincipal(produto);
  const indiceAnterior = (indiceAtivo - 1 + produtos.length) % produtos.length;
  const indiceProximo = (indiceAtivo + 1) % produtos.length;

  function alterarSlide(indice: number) {
    setIndiceAtivo(indice);
  }

  return (
    <div className="relative size-full overflow-hidden bg-creme-100">
      <Link
        to={`/produtos/${produto.slug}`}
        className="group relative block size-full"
        aria-label={`Ver produto ${produto.nome}`}
      >
        {imagem ? (
          <img
            src={imagem.url}
            alt={imagem.alt}
            className="size-full object-cover transition duration-700 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-gradient-to-br from-rosa-100 to-creme-200">
            <Icone nome="cupcake" className="size-32 text-rosa-500" traco={1.2} />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-chocolate-500/90 via-chocolate-500/45 to-transparent px-6 pb-6 pt-20">
          <p className="text-xs font-semibold uppercase tracking-wide text-creme-100/80">Em destaque</p>
          <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">{produto.nome}</h2>
        </div>
      </Link>

      {produtos.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => alterarSlide(indiceAnterior)}
            className="absolute left-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-chocolate-500 shadow-doce transition hover:bg-white"
            aria-label="Produto anterior"
          >
            <span aria-hidden="true" className="text-2xl leading-none">&lt;</span>
          </button>
          <button
            type="button"
            onClick={() => alterarSlide(indiceProximo)}
            className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-chocolate-500 shadow-doce transition hover:bg-white"
            aria-label="Proximo produto"
          >
            <span aria-hidden="true" className="text-2xl leading-none">&gt;</span>
          </button>
          <div className="absolute bottom-3 right-4 flex gap-1.5" aria-label="Produtos em destaque">
            {produtos.map((item, indice) => (
              <button
                key={item.id}
                type="button"
                onClick={() => alterarSlide(indice)}
                className={`size-2.5 rounded-full border border-white transition ${
                  indice === indiceAtivo ? 'bg-white' : 'bg-white/40'
                }`}
                aria-label={`Ver ${item.nome}`}
                aria-current={indice === indiceAtivo ? 'true' : undefined}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
