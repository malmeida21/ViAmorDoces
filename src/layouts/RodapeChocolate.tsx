import { Link } from 'react-router-dom';
import { Logo } from '@/components/marca/Logo';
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
        <svg
          viewBox="0 0 1440 130"
          preserveAspectRatio="none"
          className="block h-16 w-full sm:h-24"
          role="presentation"
        >
          <path
            fill="#5D4037"
            d="M0,44
               C 60,26 110,72 168,66
               C 226,60 250,20 310,26
               C 356,31 372,66 404,70
               L 404,70
               C 440,74 470,34 516,36
               C 566,38 590,78 640,74
               C 684,70 700,30 748,32
               C 800,34 820,80 872,76
               C 918,72 934,28 984,32
               C 1030,36 1046,76 1092,74
               C 1140,72 1158,32 1208,36
               C 1252,40 1268,74 1312,72
               C 1358,70 1380,34 1440,46
               L 1440,130 L 0,130 Z"
          />
          {/* Pingos que escorrem além da onda */}
          <g fill="#5D4037">
            <path d="M168,64 c 10,0 15,10 15,24 c 0,12 -5,20 -15,20 c -10,0 -15,-8 -15,-20 c 0,-14 5,-24 15,-24 Z" />
            <path d="M404,68 c 12,0 18,14 18,32 c 0,14 -6,22 -18,22 c -12,0 -18,-8 -18,-22 c 0,-18 6,-32 18,-32 Z" />
            <path d="M640,72 c 9,0 14,9 14,20 c 0,10 -5,16 -14,16 c -9,0 -14,-6 -14,-16 c 0,-11 5,-20 14,-20 Z" />
            <path d="M872,74 c 11,0 17,12 17,28 c 0,13 -6,20 -17,20 c -11,0 -17,-7 -17,-20 c 0,-16 6,-28 17,-28 Z" />
            <path d="M1092,72 c 9,0 14,10 14,22 c 0,11 -5,17 -14,17 c -9,0 -14,-6 -14,-17 c 0,-12 5,-22 14,-22 Z" />
            <path d="M1312,70 c 12,0 18,13 18,30 c 0,13 -6,21 -18,21 c -12,0 -18,-8 -18,-21 c 0,-17 6,-30 18,-30 Z" />
          </g>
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
            <Logo variante="claro" tamanho="medio" />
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
                    <span aria-hidden="true">📱</span>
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
                  <span aria-hidden="true">📷</span>
                  @viamordoces
                </a>
              </li>
              {config?.endereco && (
                <li className="flex items-start gap-2 text-creme-100/85">
                  <span aria-hidden="true">📍</span>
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
