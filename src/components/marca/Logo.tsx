import { Link } from 'react-router-dom';

type Variante = 'padrao' | 'claro';
type Tamanho = 'pequeno' | 'medio' | 'grande';

interface LogoProps {
  variante?: Variante;
  tamanho?: Tamanho;
  /** Quando falso, renderiza só a imagem, sem envolver em link. */
  comLink?: boolean;
  className?: string;
}

const TAMANHOS: Record<Tamanho, string> = {
  pequeno: 'w-[100px] h-[100px] sm:w-[110px] sm:h-[110px] md:w-[120px] md:h-[120px]',
  medio: 'w-[120px] h-[120px] sm:w-[130px] sm:h-[130px] md:w-[140px] md:h-[140px]',
  grande: 'w-[200px] h-[200px] sm:w-[200px] sm:h-[200px] md:w-[200px] md:h-[200px]',
};

export function Logo({
  variante = 'padrao',
  tamanho = 'medio',
  comLink = true,
  className = '',
}: LogoProps) {
  const brilho = variante === 'claro' ? 'brightness-110' : '';
  const imagem = (
    <img
      src="/logo.png"
      alt="Vi amor doces"
      className={`block object-contain ${TAMANHOS[tamanho]} ${brilho} ${className}`}
      draggable={false}
      style={{
        width: tamanho === 'grande' ? '200px' : 'clamp(120px, 9vw, 140px)',
        height: tamanho === 'grande' ? '200px' : 'clamp(120px, 9vw, 140px)',
        objectFit: 'contain',
        filter: 'drop-shadow(0 10px 12px rgba(88, 44, 24, 0.12))',
      }}
    />
  );

  const conteudo = (
    <span className="relative inline-flex items-center justify-center rounded-full">
      <span className="absolute inset-2 -z-10 rounded-full bg-creme-100/80 blur-sm" />
      {imagem}
    </span>
  );

  if (!comLink) return conteudo;

  return (
    <Link
      to="/"
      aria-label="Vi amor doces — página inicial"
      className="relative inline-flex items-center justify-center transition-transform hover:scale-[1.02]"
      style={{ zIndex: 60, transform: 'translateY(8px)' }}
    >
      {conteudo}
    </Link>
  );
}
