import { Link } from 'react-router-dom';

type Variante = 'padrao' | 'claro';
type Tamanho = 'pequeno' | 'medio' | 'grande';

interface LogoProps {
  variante?: Variante;
  tamanho?: Tamanho;
  /** Quando falso, renderiza só o desenho, sem envolver em link. */
  comLink?: boolean;
  className?: string;
}

const TAMANHOS: Record<Tamanho, { selo: string; nome: string; sub: string }> = {
  pequeno: { selo: 'size-9', nome: 'text-xl', sub: 'text-[0.5rem] tracking-[0.3em]' },
  medio: { selo: 'size-12', nome: 'text-3xl', sub: 'text-[0.6rem] tracking-[0.35em]' },
  grande: { selo: 'size-20', nome: 'text-5xl sm:text-6xl', sub: 'text-xs tracking-[0.4em]' },
};

/**
 * Marca "Vi amor doces".
 *
 * O selo é desenhado em SVG para ficar nítido em qualquer tela e não custar uma
 * requisição de imagem. Quando a logo oficial em arquivo for enviada, basta
 * trocar o conteúdo de `<SeloCupcake />` por um <img> — o resto do layout,
 * incluindo tamanhos e variantes, continua valendo.
 */
export function Logo({
  variante = 'padrao',
  tamanho = 'medio',
  comLink = true,
  className = '',
}: LogoProps) {
  const t = TAMANHOS[tamanho];
  const claro = variante === 'claro';

  const conteudo = (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <SeloCupcake className={t.selo} claro={claro} />
      <span className="flex flex-col leading-none">
        <span
          className={`fonte-script ${t.nome} ${claro ? 'text-creme-100' : 'text-chocolate-500'}`}
        >
          Vi amor
          <span className={claro ? 'text-rosa-200' : 'text-rosa-500'}> doces</span>
        </span>
        <span
          className={`${t.sub} mt-1 font-medium uppercase ${
            claro ? 'text-rosa-200' : 'text-marrom-400'
          }`}
        >
          Doces
        </span>
      </span>
    </span>
  );

  if (!comLink) return conteudo;

  return (
    <Link to="/" aria-label="Vi amor doces — página inicial" className="inline-flex">
      {conteudo}
    </Link>
  );
}

/** Cupcake com coração, o ícone da marca. */
function SeloCupcake({ className = '', claro = false }: { className?: string; claro?: boolean }) {
  const fundo = claro ? '#F8C8D7' : '#FFF8F5';
  const borda = claro ? '#FFF8F5' : '#F8C8D7';

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Cupcake com coração"
      focusable="false"
    >
      {/* Selo redondo */}
      <circle cx="32" cy="32" r="30" fill={fundo} stroke={borda} strokeWidth="2" />
      <circle
        cx="32"
        cy="32"
        r="27"
        fill="none"
        stroke="#E91E63"
        strokeWidth="1"
        strokeDasharray="2 3"
        opacity="0.55"
      />

      {/* Coração no topo */}
      <path
        d="M32 13c-1.6-2.6-5.4-2.5-6.6.4-.8 2 .3 4 2.2 5.6L32 23l4.4-4c1.9-1.6 3-3.6 2.2-5.6-1.2-2.9-5-3-6.6-.4Z"
        fill="#E91E63"
      />

      {/* Cobertura de chocolate */}
      <path
        d="M18 33c0-6.6 6.3-12 14-12s14 5.4 14 12c0 1.6-.4 3-1.1 4.3H19.1A9.2 9.2 0 0 1 18 33Z"
        fill="#5D4037"
      />
      <path
        d="M20 30.5c2.2-1.6 4-.4 6 .4 2.3.9 3.8-.6 6-.6s3.7 1.5 6 .6c2-.8 3.8-2 6-.4-1.6-4.6-6.4-8-12-8s-10.4 3.4-12 8Z"
        fill="#8B4E39"
      />

      {/* Forminha */}
      <path d="M20 38h24l-3.2 12.4a2.4 2.4 0 0 1-2.3 1.8H25.5a2.4 2.4 0 0 1-2.3-1.8L20 38Z" fill="#F8C8D7" />
      <path
        d="M25.4 38 27 52.2M32 38v14.2M38.6 38 37 52.2"
        stroke="#E91E63"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.6"
      />

      {/* Coraçõezinhos ao redor */}
      <path
        d="M12 26c-.6-1-2.1-1-2.6.2-.3.8.1 1.6.9 2.2l1.7 1.4 1.7-1.4c.8-.6 1.2-1.4.9-2.2-.5-1.2-2-1.2-2.6-.2Z"
        fill="#E91E63"
        opacity="0.75"
      />
      <path
        d="M53 26c-.6-1-2.1-1-2.6.2-.3.8.1 1.6.9 2.2l1.7 1.4 1.7-1.4c.8-.6 1.2-1.4.9-2.2-.5-1.2-2-1.2-2.6-.2Z"
        fill="#E91E63"
        opacity="0.75"
      />
    </svg>
  );
}
