import { Link } from 'react-router-dom';
import { BotaoLink } from '@/components/ui/Botao';
import { CardProduto } from '@/components/CardProduto';
import { CarrosselDestaques } from '@/components/CarrosselDestaques';
import { Icone, type NomeIcone } from '@/components/Icone';
import { EstadoErro, GradeEsqueleto } from '@/components/ui/Estados';
import { useCategorias, useConfiguracoes, useProdutos } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';

/** Ícone de traço para cada categoria do seed. */
const ICONES_CATEGORIA: Record<string, NomeIcone> = {
  brigadeiros: 'brigadeiro',
  docinhos: 'docinho',
  'copos-da-felicidade': 'copo',
  bolos: 'bolo',
  tortas: 'torta',
  kits: 'kit',
  festas: 'festa',
  presentes: 'presente',
};

// Posts do Instagram - configure com as URLs reais dos seus posts
const POSTS_INSTAGRAM = [
  {
    url: 'https://www.instagram.com/viamordoces/',
    imagem: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=500&q=80',
    titulo: 'Brigadeiros gourmet',
  },
  {
    url: 'https://www.instagram.com/viamordoces/',
    imagem: 'https://images.unsplash.com/photo-1578985545034-69928b1d9587?auto=format&fit=crop&w=500&q=80',
    titulo: 'Copos da felicidade',
  },
  {
    url: 'https://www.instagram.com/viamordoces/',
    imagem: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=500&q=80',
    titulo: 'Bolos decorados',
  },
  {
    url: 'https://www.instagram.com/viamordoces/',
    imagem: 'https://images.unsplash.com/photo-1578985545034-69928b1d9587?auto=format&fit=crop&w=500&q=80',
    titulo: 'Tortas especiais',
  },
  {
    url: 'https://www.instagram.com/viamordoces/',
    imagem: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=500&q=80',
    titulo: 'Kits de doces',
  },
  {
    url: 'https://www.instagram.com/viamordoces/',
    imagem: 'https://images.unsplash.com/photo-1578985545034-69928b1d9587?auto=format&fit=crop&w=500&q=80',
    titulo: 'Presentes doces',
  },
];

export default function Home() {
  const { data: config } = useConfiguracoes();
  const { data: categorias, isError: erroCategorias } = useCategorias();
  const {
    data: destaques,
    isLoading,
    isError: erroDestaques,
    refetch: recarregarDestaques,
  } = useProdutos({ somenteDestaque: true, porPagina: 8 });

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
          <Icone nome="coracao" className="absolute left-[8%] top-10 size-10 text-white/50" />
          <Icone nome="coracao" className="absolute right-[12%] top-24 size-8 text-rosa-500/25" />
          <Icone nome="coracao" className="absolute bottom-16 left-[20%] size-6 text-rosa-500/20" />
        </div>

        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-2 lg:py-20">
          <div className="text-center lg:text-left">
            <p className="fonte-script text-2xl text-chocolate-500 sm:text-3xl">Bem-vindo(a) à</p>

            <h1 className="fonte-script mt-1 text-5xl leading-tight text-chocolate-500 sm:text-6xl lg:text-7xl">
              Vi amor doces
              <Icone
                nome="coracao"
                className="ml-2 inline-block size-9 align-middle text-rosa-500 sm:size-11"
                traco={2}
              />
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

          {/* Produtos em destaque */}
          <div className="relative mx-auto w-full max-w-md">
            <div className="aspect-square overflow-hidden rounded-doce-lg bg-creme-100 shadow-doce-lg">
              <CarrosselDestaques produtos={destaques?.produtos ?? []} />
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
          <Beneficio
            icone="coracao"
            titulo="Feito com amor"
            texto="Cada doce sai daqui com carinho"
          />
          <Beneficio
            icone="chocolate"
            titulo="Ingredientes selecionados"
            texto="Chocolate nobre e matéria-prima de qualidade"
          />
          <Beneficio
            icone="bolo"
            titulo="Encomendas para festas"
            texto="Aniversários, festas e eventos"
          />
          <Beneficio icone="caminhao" titulo="Entrega" texto="Consulte a sua região" />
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

        {erroCategorias ? (
          <EstadoErro mensagem="Não conseguimos carregar as categorias agora." />
        ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {(categorias ?? []).map((categoria) => (
            <li key={categoria.id}>
              <Link
                to={`/produtos?categoria=${categoria.slug}`}
                className="flex flex-col items-center gap-2 rounded-doce-lg bg-white p-4 text-center shadow-doce transition hover:-translate-y-1 hover:shadow-doce-lg"
              >
                <Icone
                  nome={ICONES_CATEGORIA[categoria.slug] ?? 'cupcake'}
                  className="size-9 text-rosa-500"
                />
                <span className="text-sm font-medium leading-tight text-chocolate-500">
                  {categoria.nome}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        )}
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
        ) : erroDestaques ? (
          <EstadoErro
            mensagem="Não conseguimos carregar os produtos agora."
            aoTentarNovamente={() => void recarregarDestaques()}
          />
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
      <section aria-labelledby="instagram" className="mx-auto max-w-6xl px-5 pb-12 sm:px-8">
        <div className="mb-8 text-center">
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POSTS_INSTAGRAM.map((post, index) => (
            <a
              key={`post-${index}`}
              href={post.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative block aspect-square overflow-hidden rounded-doce-lg bg-creme-100 shadow-doce transition hover:-translate-y-2 hover:shadow-doce-lg"
              aria-label={`Post do Instagram: ${post.titulo}`}
            >
              {/* Imagem */}
              <img
                src={post.imagem}
                alt={post.titulo}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                loading="lazy"
              />

              {/* Overlay escuro no hover */}
              <div className="absolute inset-0 bg-gradient-to-t from-chocolate-900/80 via-chocolate-900/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

              {/* Conteúdo que aparece no hover */}
              <div className="absolute inset-0 flex flex-col items-center justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <Icone nome="instagram" className="mb-2 size-8 text-white" />
                <p className="text-center text-sm font-semibold text-white">{post.titulo}</p>
              </div>

              {/* Ícone de like no canto */}
              <div className="absolute bottom-3 right-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <div className="flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-rosa-500">
                  <span>♥</span>
                  <span>Ver post</span>
                </div>
              </div>
            </a>
          ))}
        </div>

        <div className="mt-8 text-center">
          <p className="mb-4 text-sm text-marrom-400">
            Clique em qualquer foto para ver o post completo no Instagram
          </p>
          <BotaoLink
            para={config?.instagram ?? 'https://www.instagram.com/viamordoces'}
            externo
            tamanho="grande"
          >
            Seguir @viamordoces no Instagram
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
  icone: NomeIcone;
  titulo: string;
  texto: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-doce-lg bg-white px-5 py-6 text-center shadow-doce">
      <Icone nome={icone} className="size-9 text-rosa-500" />
      <h3 className="font-semibold text-chocolate-500">{titulo}</h3>
      <p className="text-sm text-marrom-400">{texto}</p>
    </div>
  );
}
