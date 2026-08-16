import { Link } from 'react-router-dom';
import { BotaoLink } from '@/components/ui/Botao';
import { CardProduto } from '@/components/CardProduto';
import { GradeEsqueleto } from '@/components/ui/Estados';
import { useCategorias, useConfiguracoes, useProdutos } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';

const ICONES_CATEGORIA: Record<string, string> = {
  brigadeiros: '🍫',
  docinhos: '🍬',
  'copos-da-felicidade': '🥤',
  bolos: '🎂',
  tortas: '🥧',
  kits: '🎁',
  festas: '🎉',
  presentes: '💝',
};

export default function Home() {
  const { data: config } = useConfiguracoes();
  const { data: categorias } = useCategorias();
  const { data: destaques, isLoading } = useProdutos({ somenteDestaque: true, porPagina: 8 });

  useSeo({
    titulo: 'Vi amor doces — Doces artesanais para adoçar seus momentos',
    descricao:
      'Brigadeiros gourmet, copos da felicidade, bolos, tortas, kits e doces personalizados para aniversários, festas e presentes. Faça sua encomenda com carinho.',
  });

  const whatsapp = config?.whatsapp ?? '';

  return (
    <>
      {/* ---------------------------------------------------------------- */}
      {/* Hero                                                              */}
      {/* ---------------------------------------------------------------- */}
      <section className="relative overflow-hidden bg-rosa-200">
        {/* Corações de fundo */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span className="absolute left-[8%] top-10 text-4xl opacity-30">🤍</span>
          <span className="absolute right-[12%] top-24 text-3xl opacity-25">💗</span>
          <span className="absolute bottom-16 left-[20%] text-2xl opacity-20">💗</span>
        </div>

        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-2 lg:py-20">
          <div className="text-center lg:text-left">
            <p className="fonte-script text-2xl text-chocolate-500 sm:text-3xl">Bem-vindo(a) à</p>

            <h1 className="fonte-script mt-1 text-5xl leading-tight text-chocolate-500 sm:text-6xl lg:text-7xl">
              Vi amor doces
              <span className="ml-2 inline-block text-rosa-500" aria-hidden="true">
                ❤️
              </span>
            </h1>

            <p className="fonte-script mt-2 text-2xl text-marrom-500 sm:text-3xl">
              Sabor que adoça momentos!
            </p>

            <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-chocolate-500 lg:mx-0">
              Doces feitos com amor para adoçar seus melhores momentos. Bolos, brigadeiros,
              copos da felicidade, doces para festas e muito mais!
            </p>

            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <BotaoLink para="/produtos" tamanho="grande">
                Ver produtos
              </BotaoLink>

              {whatsapp && (
                <BotaoLink
                  para={linkWhatsApp(whatsapp, MENSAGENS.encomenda)}
                  externo
                  variante="secundario"
                  tamanho="grande"
                >
                  Fazer pedido
                </BotaoLink>
              )}
            </div>
          </div>

          {/* Vitrine ilustrativa */}
          <div className="relative mx-auto w-full max-w-md">
            <div className="aspect-square overflow-hidden rounded-doce-lg bg-creme-100 shadow-doce-lg">
              <div
                className="flex size-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-rosa-100 to-creme-200"
                aria-hidden="true"
              >
                <span className="text-8xl">🧁</span>
                <p className="fonte-script text-3xl text-chocolate-500">Feito com muito amor</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Benefícios                                                        */}
      {/* ---------------------------------------------------------------- */}
      <section aria-labelledby="beneficios" className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <h2 id="beneficios" className="sr-only">
          Por que escolher a Vi amor doces
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Beneficio icone="❤️" titulo="Feito com amor" texto="Cada doce sai daqui com carinho" />
          <Beneficio
            icone="🍫"
            titulo="Ingredientes selecionados"
            texto="Chocolate nobre e matéria-prima de qualidade"
          />
          <Beneficio
            icone="🎂"
            titulo="Encomendas para festas"
            texto="Aniversários, festas e eventos"
          />
          <Beneficio icone="🚚" titulo="Entrega" texto="Consulte a sua região" />
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Categorias                                                        */}
      {/* ---------------------------------------------------------------- */}
      <section aria-labelledby="categorias" className="mx-auto max-w-6xl px-5 py-6 sm:px-8">
        <div className="mb-6 text-center">
          <h2 id="categorias" className="fonte-script text-4xl text-chocolate-500">
            Nossas delícias
          </h2>
          <p className="mt-1 text-sm text-marrom-400">Escolha por categoria</p>
        </div>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {(categorias ?? []).map((categoria) => (
            <li key={categoria.id}>
              <Link
                to={`/produtos?categoria=${categoria.slug}`}
                className="flex flex-col items-center gap-2 rounded-doce-lg bg-white p-4 text-center shadow-doce transition hover:-translate-y-1 hover:shadow-doce-lg"
              >
                <span className="text-3xl" aria-hidden="true">
                  {ICONES_CATEGORIA[categoria.slug] ?? '🍰'}
                </span>
                <span className="text-sm font-medium leading-tight text-chocolate-500">
                  {categoria.nome}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Destaques                                                         */}
      {/* ---------------------------------------------------------------- */}
      <section aria-labelledby="destaques" className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 id="destaques" className="fonte-script text-4xl text-chocolate-500">
              Nossos produtos
            </h2>
            <p className="mt-1 text-sm text-marrom-400">Os queridinhos da casa</p>
          </div>

          <Link
            to="/produtos"
            className="shrink-0 rounded-full text-sm font-semibold text-rosa-500 hover:text-rosa-600"
          >
            Ver todos →
          </Link>
        </div>

        {isLoading ? (
          <GradeEsqueleto quantidade={8} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {(destaques?.produtos ?? []).map((produto, i) => (
              <CardProduto key={produto.id} produto={produto} prioridade={i < 4} />
            ))}
          </div>
        )}
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Chamada para encomendas                                           */}
      {/* ---------------------------------------------------------------- */}
      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="rounded-doce-lg bg-rosa-200 px-6 py-10 text-center sm:px-12">
          <h2 className="fonte-script text-4xl text-chocolate-500">
            Deixe sua festa mais doce!
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-chocolate-500">
            Trabalhamos com encomendas para aniversários, festas, eventos e muito mais.
            Conte pra gente a sua ideia — a gente adoça o resto.
          </p>

          {whatsapp && (
            <BotaoLink
              para={linkWhatsApp(whatsapp, MENSAGENS.festa)}
              externo
              tamanho="grande"
              className="mt-6"
            >
              Fale conosco pelo WhatsApp
            </BotaoLink>
          )}
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Instagram                                                         */}
      {/* ---------------------------------------------------------------- */}
      <section aria-labelledby="instagram" className="mx-auto max-w-6xl px-5 pb-6 sm:px-8">
        <div className="text-center">
          <h2 id="instagram" className="fonte-script text-4xl text-chocolate-500">
            Nossa galeria
          </h2>
          <p className="mt-2 text-marrom-400">
            Acompanhe o dia a dia da confeitaria e as novidades no Instagram.
          </p>

          <BotaoLink
            para={config?.instagram ?? 'https://www.instagram.com/viamordoces'}
            externo
            variante="contorno"
            className="mt-5"
          >
            @viamordoces
          </BotaoLink>
        </div>
      </section>
    </>
  );
}

function Beneficio({
  icone,
  titulo,
  texto,
}: {
  icone: string;
  titulo: string;
  texto: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-doce-lg bg-white px-5 py-6 text-center shadow-doce">
      <span className="text-3xl" aria-hidden="true">
        {icone}
      </span>
      <h3 className="font-semibold text-chocolate-500">{titulo}</h3>
      <p className="text-sm text-marrom-400">{texto}</p>
    </div>
  );
}
