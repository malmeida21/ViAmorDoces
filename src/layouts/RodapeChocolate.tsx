import { Link } from 'react-router-dom';
import { Logo } from '@/components/marca/Logo';
import { Icone } from '@/components/Icone';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { linkWhatsApp } from '@/utils/whatsapp';

/**
 * Rodapé com a borda superior de chocolate escorrido.
 *
 * A onda é um SVG único, com curvas irregulares e pingos de comprimentos
 * diferentes — chocolate escorrendo não é simétrico. Ele fica no fluxo do
 * documento (sem position: absolute), então nunca cobre o conteúdo acima nem
 * gera scroll horizontal em telas estreitas.
 */
export function RodapeChocolate() {
  const { data: config } = useConfiguracoes();
  const ano = new Date().getFullYear();

  const whatsapp = config?.whatsapp ?? '';
  const instagram = config?.instagram ?? 'https://www.instagram.com/viamordoces';

  return (
    <footer className="mt-16">
      {/* --- Escorrido de chocolate ------------------------------------- */}
      <div aria-hidden="true" className="relative -mb-px block leading-[0]">
        {/*
          `preserveAspectRatio="none"` é obrigatório aqui: a faixa tem altura
          fixa em CSS e largura 100%. Com qualquer outro valor o SVG mantém a
          proporção do viewBox e, em telas largas, escala tanto que a região das
          ondas sai da área visível — sobrando só o preenchimento, com a borda
          reta. Com `none`, o viewBox mapeia exatamente na caixa em qualquer
          largura; a curva estica na horizontal, que é o efeito desejado.

          Os lobos têm larguras e alturas diferentes de propósito: chocolate
          derramado não é simétrico.
        */}
        <svg
          viewBox="0 0 1440 96"
          preserveAspectRatio="none"
          className="block h-12 w-full sm:h-16 lg:h-20"
          role="presentation"
        >
          <path
            fill="#5D4037"
            d="M0,58
               C 24,58 40,22 78,22    C 116,22 130,58 156,58
               C 182,58 196,34 228,34 C 260,34 272,58 300,58
               C 330,58 342,10 388,10 C 434,10 446,58 476,58
               C 502,58 514,30 546,30 C 578,30 590,58 618,58
               C 648,58 660,16 704,16 C 748,16 760,58 790,58
               C 816,58 828,36 858,36 C 888,36 900,58 928,58
               C 958,58 970,13 1014,13 C 1058,13 1070,58 1100,58
               C 1126,58 1138,28 1170,28 C 1202,28 1214,58 1242,58
               C 1272,58 1284,18 1328,18 C 1372,18 1384,58 1412,58
               L 1440,58 L 1440,96 L 0,96 Z"
          />
        </svg>
      </div>

      {/* --- Corpo do rodapé --------------------------------------------- */}
      <div className="relative overflow-hidden bg-chocolate-500 text-creme-100">
        {/* Corações decorativos, como no material da marca */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <Coracao className="absolute right-6 top-8 size-10 text-rosa-200/80 sm:size-14" />
          <Coracao className="absolute right-20 top-24 size-7 text-rosa-300/60 sm:size-10" />
          <Coracao className="absolute right-40 top-4 size-5 text-rosa-200/40" />
          <Coracao className="absolute left-1/3 bottom-6 size-6 text-rosa-200/25" />
        </div>

        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:py-12">
          {/* Marca */}
          <div className="lg:col-span-1">
            <Logo variante="claro" tamanho="grande" comLink={false} />
            <p className="fonte-script mt-4 text-xl text-rosa-200">Sabor que adoça momentos</p>
            <div className="mt-4 flex gap-3">
              <IconeRedeSocial
                href={instagram}
                rotulo="Instagram da Vi amor doces"
                titulo="Instagram"
              >
                <path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4 1 .5.4.8.8 1 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.7.1 4.9s0 3.6-.1 4.9c0 1.2-.2 1.8-.4 2.2-.2.6-.5 1-1 1.4-.4.5-.8.8-1.4 1-.4.2-1 .4-2.2.4-1.3.1-1.7.1-4.9.1s-3.6 0-4.9-.1c-1.2 0-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-1-.5-.4-.8-.8-1-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.9c0-1.2.2-1.8.4-2.2.2-.6.5-1 1-1.4.4-.5.8-.8 1.4-1 .4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2Zm0 3.2a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 0 0 0-13.2Zm0 10.9a4.3 4.3 0 1 1 0-8.6 4.3 4.3 0 0 1 0 8.6Zm6.8-11.1a1.5 1.5 0 1 1-3.1 0 1.5 1.5 0 0 1 3.1 0Z" />
              </IconeRedeSocial>

              {whatsapp && (
                <IconeRedeSocial
                  href={linkWhatsApp(whatsapp, 'Olá! Vim pelo site da Vi amor doces.')}
                  rotulo="Conversar no WhatsApp"
                  titulo="WhatsApp"
                >
                  <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm5.8 14.2c-.2.7-1.2 1.3-1.9 1.4-.5.1-1.1.2-3.2-.7-2.7-1.1-4.4-3.8-4.5-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9 1-2.2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.4.5c-.1.2-.3.3-.1.6.1.3.6 1.1 1.4 1.8 1 .9 1.8 1.1 2 1.2.3.1.4.1.6-.1l.8-1c.2-.2.4-.2.6-.1l2 .9c.2.1.4.2.4.3.1.2.1.7-.2 1.4Z" />
                </IconeRedeSocial>
              )}
            </div>
          </div>

          {/* Navegação */}
          <nav aria-labelledby="rodape-loja">
            <h2 id="rodape-loja" className="mb-3 font-semibold text-rosa-200">
              A loja
            </h2>
            <ul className="space-y-2 text-sm">
              <ItemRodape para="/produtos">Todos os produtos</ItemRodape>
              <ItemRodape para="/produtos?categoria=brigadeiros">Brigadeiros</ItemRodape>
              <ItemRodape para="/produtos?categoria=copos-da-felicidade">
                Copos da felicidade
              </ItemRodape>
              <ItemRodape para="/produtos?categoria=bolos">Bolos e tortas</ItemRodape>
              <ItemRodape para="/produtos?categoria=festas">Festas</ItemRodape>
            </ul>
          </nav>

          <nav aria-labelledby="rodape-conta">
            <h2 id="rodape-conta" className="mb-3 font-semibold text-rosa-200">
              Minha conta
            </h2>
            <ul className="space-y-2 text-sm">
              <ItemRodape para="/minha-conta/pedidos">Meus pedidos</ItemRodape>
              <ItemRodape para="/minha-conta/favoritos">Meus favoritos</ItemRodape>
              <ItemRodape para="/minha-conta/pontos">Meus pontos</ItemRodape>
              <ItemRodape para="/carrinho">Carrinho</ItemRodape>
            </ul>
          </nav>

          {/* Contato */}
          <div>
            <h2 className="mb-3 font-semibold text-rosa-200">Entre em contato</h2>
            <ul className="space-y-3 text-sm">
              {whatsapp && (
                <li>
                  <a
                    href={linkWhatsApp(whatsapp, 'Olá! Vim pelo site da Vi amor doces.')}
                    className="inline-flex items-center gap-2 rounded transition hover:text-rosa-200"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Icone nome="whatsapp" className="size-5 shrink-0" />
                    {formatarTelefoneVisual(whatsapp)}
                  </a>
                </li>
              )}
              <li>
                <a
                  href={instagram}
                  className="inline-flex items-center gap-2 rounded transition hover:text-rosa-200"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icone nome="instagram" className="size-5 shrink-0" />
                  @viamordoces
                </a>
              </li>
              {config?.endereco && (
                <li className="flex items-start gap-2 text-creme-100/85">
                  <Icone nome="local" className="size-5 shrink-0" />
                  <span>{config.endereco}</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Rodapé legal */}
        <div className="relative border-t border-creme-100/15">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-5 text-xs text-creme-100/70 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p>© {ano} Vi amor doces. Feito com ❤️ e muito chocolate.</p>
            <div className="flex flex-wrap gap-4">
              <Link to="/politica-de-privacidade" className="rounded transition hover:text-rosa-200">
                Política de privacidade
              </Link>
              <Link to="/termos-de-uso" className="rounded transition hover:text-rosa-200">
                Termos de uso
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

function ItemRodape({ para, children }: { para: string; children: React.ReactNode }) {
  return (
    <li>
      <Link to={para} className="rounded text-creme-100/85 transition hover:text-rosa-200">
        {children}
      </Link>
    </li>
  );
}

function IconeRedeSocial({
  href,
  rotulo,
  titulo,
  children,
}: {
  href: string;
  rotulo: string;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={rotulo}
      title={titulo}
      className="inline-flex size-10 items-center justify-center rounded-full border border-creme-100/30 text-creme-100 transition hover:border-rosa-200 hover:bg-creme-100/10 hover:text-rosa-200"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-5" aria-hidden="true">
        {children}
      </svg>
    </a>
  );
}

function Coracao({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 21s-8-4.9-8-10.4C4 7.3 6.4 5 9.3 5c1.7 0 3 .8 2.7 2.4C12.7 5.8 14 5 15.7 5 18.6 5 21 7.3 21 10.6 21 16.1 12 21 12 21Z" />
    </svg>
  );
}

/** (21) 98866-8888 a partir de 5521988668888 */
function formatarTelefoneVisual(numero: string): string {
  const n = numero.replace(/\D/g, '').replace(/^55/, '');
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return numero;
}
