import { forwardRef } from 'react';
import { Link } from 'react-router-dom';

type Variante = 'primario' | 'secundario' | 'contorno' | 'fantasma' | 'perigo';
type Tamanho = 'pequeno' | 'medio' | 'grande';

const VARIANTES: Record<Variante, string> = {
  primario:
    'bg-rosa-500 text-white shadow-rosa hover:bg-rosa-600 active:bg-rosa-700 disabled:bg-rosa-300',
  secundario:
    'bg-chocolate-500 text-creme-100 hover:bg-chocolate-600 active:bg-chocolate-700 disabled:bg-chocolate-400',
  contorno:
    'border-2 border-rosa-500 text-rosa-500 hover:bg-rosa-50 active:bg-rosa-100 disabled:border-rosa-200 disabled:text-rosa-300',
  fantasma: 'text-chocolate-500 hover:bg-creme-200 active:bg-creme-300',
  perigo: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 disabled:bg-red-300',
};

const TAMANHOS: Record<Tamanho, string> = {
  // min-h-11 garante o alvo de toque de 44px recomendado no celular.
  pequeno: 'min-h-9 px-3 text-sm gap-1.5',
  medio: 'min-h-11 px-5 text-base gap-2',
  grande: 'min-h-13 px-7 text-lg gap-2.5',
};

interface BaseProps {
  variante?: Variante;
  tamanho?: Tamanho;
  carregando?: boolean;
  larguraTotal?: boolean;
  className?: string;
  children: React.ReactNode;
}

type BotaoProps = BaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseProps>;

function classes({
  variante = 'primario',
  tamanho = 'medio',
  larguraTotal,
  className = '',
}: Pick<BaseProps, 'variante' | 'tamanho' | 'larguraTotal' | 'className'>) {
  return [
    'inline-flex items-center justify-center rounded-full font-semibold',
    'transition-colors duration-200',
    'disabled:cursor-not-allowed disabled:opacity-70',
    VARIANTES[variante],
    TAMANHOS[tamanho],
    larguraTotal ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export const Botao = forwardRef<HTMLButtonElement, BotaoProps>(function Botao(
  { variante, tamanho, carregando, larguraTotal, className, children, disabled, ...resto },
  ref,
) {
  return (
    <button
      ref={ref}
      className={classes({ variante, tamanho, larguraTotal, className })}
      disabled={disabled || carregando}
      // Leitores de tela anunciam que a ação está em andamento.
      aria-busy={carregando || undefined}
      {...resto}
    >
      {carregando && <Girador />}
      {children}
    </button>
  );
});

interface BotaoLinkProps extends BaseProps {
  para: string;
  externo?: boolean;
}

/** Mesmo visual do botão, mas navegando. */
export function BotaoLink({
  para,
  externo,
  variante,
  tamanho,
  larguraTotal,
  className,
  children,
}: BotaoLinkProps) {
  const cls = classes({ variante, tamanho, larguraTotal, className });

  if (externo) {
    return (
      <a href={para} target="_blank" rel="noopener noreferrer" className={cls}>
        {children}
      </a>
    );
  }

  return (
    <Link to={para} className={cls}>
      {children}
    </Link>
  );
}

function Girador() {
  return (
    <svg className="size-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
        fill="none"
      />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4Z"
      />
    </svg>
  );
}
