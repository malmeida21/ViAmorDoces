/**
 * Ícones da marca.
 *
 * Desenho de linha, cor única e fundo vazado — seguindo o material da Vi amor
 * doces. Todos usam `stroke="currentColor"` e `fill="none"`, então herdam a cor
 * de onde forem colocados e funcionam em qualquer fundo.
 *
 * São desenhos, não pictogramas genéricos: o brigadeiro tem granulado, o bolo
 * tem velas, o copo da felicidade tem camadas. É o traço da marca.
 */

export type NomeIcone =
  | 'brigadeiro'
  | 'docinho'
  | 'copo'
  | 'bolo'
  | 'torta'
  | 'kit'
  | 'festa'
  | 'presente'
  | 'coracao'
  | 'chocolate'
  | 'caminhao'
  | 'cupcake'
  | 'batedor'
  | 'whatsapp'
  | 'instagram'
  | 'telefone'
  | 'local'
  | 'carrinho'
  | 'estrela'
  | 'relogio'
  | 'pix'
  | 'cartao'
  | 'maos'
  | 'casa'
  | 'moto'
  | 'mapa'
  | 'pacote'
  | 'engrenagem'
  | 'envelope'
  | 'lupa'
  | 'confete'
  | 'triste';

interface IconeProps {
  nome: NomeIcone;
  /** Classes utilitárias — controle o tamanho com `size-*` e a cor com `text-*`. */
  className?: string;
  /**
   * Texto alternativo. Sem ele o ícone é tratado como decorativo e escondido
   * dos leitores de tela — que é o certo quando há rótulo textual ao lado.
   */
  titulo?: string;
  /** Espessura do traço. */
  traco?: number;
}

export function Icone({ nome, className = 'size-6', titulo, traco = 1.6 }: IconeProps) {
  const decorativo = !titulo;

  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={traco}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={decorativo ? 'presentation' : 'img'}
      aria-hidden={decorativo || undefined}
      aria-label={titulo}
      focusable="false"
    >
      {titulo && <title>{titulo}</title>}
      {DESENHOS[nome]}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Desenhos                                                                   */
/* -------------------------------------------------------------------------- */

const DESENHOS: Record<NomeIcone, React.ReactNode> = {
  // Brigadeiro na forminha, com granulado.
  brigadeiro: (
    <>
      <path d="M8.5 18.5h15l-1.4 7.2a2 2 0 0 1-2 1.6h-8.2a2 2 0 0 1-2-1.6L8.5 18.5Z" />
      <path d="M11.6 18.5 12.8 27M16 18.5V27M20.4 18.5 19.2 27" />
      <path d="M9.6 18.5a6.4 6.4 0 0 1 12.8 0" />
      <path d="M13 12.6h.01M16.2 10.6h.01M19.2 12.9h.01M14.8 15.2h.01M18.4 15.6h.01" />
    </>
  ),

  // Bala de festa com as pontas torcidas.
  docinho: (
    <>
      <circle cx="16" cy="16" r="5.2" />
      <path d="M11.2 13.6 6 10.4v11.2l5.2-3.2" />
      <path d="M20.8 13.6 26 10.4v11.2l-5.2-3.2" />
      <path d="M14.3 14.6c.9 1 1.9 1.6 3.4 1.9" />
    </>
  ),

  // Copo da felicidade: camadas e canudo.
  copo: (
    <>
      <path d="M10 8h12l-1.5 18.2a1.8 1.8 0 0 1-1.8 1.6h-5.4a1.8 1.8 0 0 1-1.8-1.6L10 8Z" />
      <path d="M10.7 14.2h10.6M11.2 20h9.6" />
      <path d="M18.5 8 21 4.4" />
      <circle cx="21.4" cy="3.8" r="1.4" />
    </>
  ),

  // Bolo de aniversário com velas.
  bolo: (
    <>
      <path d="M6 26.5h20M7.4 26.5v-8.2c0-1 .8-1.8 1.8-1.8h13.6c1 0 1.8.8 1.8 1.8v8.2" />
      <path d="M7.4 21.4c1.6 0 1.6 1.6 3.2 1.6s1.6-1.6 3.2-1.6 1.6 1.6 3.2 1.6 1.6-1.6 3.2-1.6 1.6 1.6 3.2 1.6" />
      <path d="M12 16.5v-3M16 16.5v-3.6M20 16.5v-3" />
      <path d="M12 12.2c0-.9-1-1-1-1.9a1 1 0 0 1 2 0c0 .9-1 1-1 1.9Z" />
      <path d="M16 11.6c0-.9-1-1-1-1.9a1 1 0 0 1 2 0c0 .9-1 1-1 1.9Z" />
      <path d="M20 12.2c0-.9-1-1-1-1.9a1 1 0 0 1 2 0c0 .9-1 1-1 1.9Z" />
    </>
  ),

  // Torta com fatia marcada.
  torta: (
    <>
      <path d="M4.5 19.5h23a2 2 0 0 1-2 2.2c0 2.6-2 4.6-4.6 4.6h-9.8c-2.6 0-4.6-2-4.6-4.6a2 2 0 0 1-2-2.2Z" />
      <path d="M7.5 19.5c0-4.7 3.8-8.5 8.5-8.5s8.5 3.8 8.5 8.5" />
      <path d="M16 11v8.5M10.6 13.4l3 4.4M21.4 13.4l-3 4.4" />
    </>
  ),

  // Caixa aberta com docinhos — o combo, diferente do presente com laço.
  kit: (
    <>
      <path d="M5.5 14.5h21v11a2 2 0 0 1-2 2h-17a2 2 0 0 1-2-2v-11Z" />
      <path d="m5.5 14.5 3-5h15l3 5" />
      <path d="M11 9.5v5M21 9.5v5" />
      <circle cx="11" cy="20.5" r="2.4" />
      <circle cx="16" cy="20.5" r="2.4" />
      <circle cx="21" cy="20.5" r="2.4" />
    </>
  ),

  // Chapéu de festa com confete.
  festa: (
    <>
      <path d="M4.5 27.5 12 9.5l10.5 10.5-18 7.5Z" />
      <path d="M9.6 15.4 16.6 22.4" />
      <path d="M18 10.5c1.6-1.6 1.4-3.4 0-4.6M23.5 15c1.6-1.6 3.4-1.4 4.6 0" />
      <path d="M20.4 4.6h.01M27 9.4h.01M24.6 20.6h.01M27.5 24.4h.01" />
    </>
  ),

  // Caixa de presente com laço.
  presente: (
    <>
      <path d="M5.5 14.5h21v11.5a2 2 0 0 1-2 2h-17a2 2 0 0 1-2-2V14.5Z" />
      <path d="M4 9.5h24v5H4z" />
      <path d="M16 9.5v18.5" />
      <path d="M16 9.5c-1.5-2.2-3.2-3.7-5-3.7a2.5 2.5 0 0 0 0 5H16Z" />
      <path d="M16 9.5c1.5-2.2 3.2-3.7 5-3.7a2.5 2.5 0 0 1 0 5H16Z" />
    </>
  ),

  coracao: (
    <path d="M16 27.5S4.5 20.6 4.5 13.2C4.5 9 7.7 6 11.5 6c2.3 0 3.9 1.1 4.5 2.8C16.6 7.1 18.2 6 20.5 6 24.3 6 27.5 9 27.5 13.2c0 7.4-11.5 14.3-11.5 14.3Z" />
  ),

  // Barra de chocolate com quadrados.
  chocolate: (
    <>
      <path d="M7 7.5h14.5l3.5 3.5v13.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2Z" />
      <path d="M21.5 7.5V11H25" />
      <path d="M5 15h20M5 21h20M11.6 7.5v19M18.2 11v15.5" />
    </>
  ),

  // Caminhãozinho de entrega com coração na lateral.
  caminhao: (
    <>
      <path d="M3 9.5h13.5v12H3a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1Z" />
      <path d="M16.5 13.5h5.6l3.9 4v4h-9.5v-8Z" />
      <circle cx="9" cy="24" r="2.6" />
      <circle cx="22" cy="24" r="2.6" />
      <path d="M11.6 24h7.8M2 21.5h4.4M24.6 21.5H30" />
      <path d="M9.6 17.6s-2.6-1.6-2.6-3.3a1.6 1.6 0 0 1 2.6-1.2 1.6 1.6 0 0 1 2.6 1.2c0 1.7-2.6 3.3-2.6 3.3Z" />
    </>
  ),

  cupcake: (
    <>
      <path d="M8.5 17h15l-1.6 8.4a2 2 0 0 1-2 1.6h-7.8a2 2 0 0 1-2-1.6L8.5 17Z" />
      <path d="M12 17l1.2 10M16 17v10M20 17l-1.2 10" />
      <path d="M8.6 17c-1.4 0-2.4-1.1-2.4-2.5s1.1-2.5 2.5-2.5c0-2.4 1.9-4.3 4.3-4.3.8-1.4 2.3-2.2 3.9-2.2 2.5 0 4.5 2 4.5 4.5v.2c1.4.2 2.5 1.3 2.5 2.7 0 1.6-1.2 2.6-2.6 2.6" />
    </>
  ),

  // Batedor de confeitaria (fouet).
  batedor: (
    <>
      <path d="M18.4 6.5 26 14.2" />
      <path d="M16.6 8.3c-4 4-5.6 8.8-4.2 10.2 1.4 1.4 6.2-.2 10.2-4.2" />
      <path d="M14.4 10.6c1.4 1.4 3.4 3.4 5.2 5.2M13 13.4c1.2 1.2 2.8 2.8 4.4 4.4" />
      <path d="m11.6 19.6-6.4 6.4" />
      <path d="M4.4 25.2a1.6 1.6 0 0 0 2.3 2.3" />
    </>
  ),

  whatsapp: (
    <>
      <path d="M4.5 27.5 6.3 21A11.4 11.4 0 1 1 11 26.2l-6.5 1.3Z" />
      <path d="M12 12.4c.3-.7.6-.7 1-.7h.8c.3 0 .6 0 .8.6l1 2.4c.1.3.1.5 0 .7l-.5.7c-.2.2-.4.4-.2.8.3.6.9 1.6 1.9 2.5 1.2 1.1 2.2 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.5-.3.8-.2l2.5 1.2c.3.2.5.3.5.5.1.3.1 1-.2 1.7" />
    </>
  ),

  instagram: (
    <>
      <rect x="5" y="5" width="22" height="22" rx="6.5" />
      <circle cx="16" cy="16" r="5.6" />
      <path d="M22.6 9.4h.01" />
    </>
  ),

  telefone: (
    <path d="M11 5.5h-.6c-.9 0-1.7.4-2.3 1a5.6 5.6 0 0 0-1.6 4.2c0 2.9 1.7 6.6 4.6 9.5s6.6 4.6 9.5 4.6c1.6 0 3.1-.6 4.2-1.6.6-.6 1-1.4 1-2.3v-.6l-5-2.2-2.2 2.6c-1.4-.5-2.9-1.5-4-2.7-1.2-1.1-2.2-2.6-2.7-4l2.6-2.2L11 5.5Z" />
  ),

  local: (
    <>
      <path d="M16 28s9-8 9-14a9 9 0 1 0-18 0c0 6 9 14 9 14Z" />
      <circle cx="16" cy="13.6" r="3.6" />
    </>
  ),

  carrinho: (
    <>
      <path d="M3 5.5h3.4l3.2 14.6a2.4 2.4 0 0 0 2.3 1.9h9.6a2.4 2.4 0 0 0 2.3-1.9L27 10H7.6" />
      <circle cx="12.6" cy="26" r="1.9" />
      <circle cx="21.6" cy="26" r="1.9" />
    </>
  ),

  estrela: (
    <path d="m16 4.5 3.6 7.6 8.2.9-6.1 5.6 1.7 8.1L16 22.6l-7.4 4.1 1.7-8.1-6.1-5.6 8.2-.9L16 4.5Z" />
  ),

  relogio: (
    <>
      <circle cx="16" cy="16" r="11.5" />
      <path d="M16 9v7.4l4.6 3" />
    </>
  ),

  // PIX: losango com as pontas recortadas.
  pix: (
    <>
      <path d="M11.4 6.6 6.6 11.4a2.6 2.6 0 0 0 0 3.7l4.8 4.8" />
      <path d="M20.6 25.4l4.8-4.8a2.6 2.6 0 0 0 0-3.7l-4.8-4.8" />
      <path d="M11.4 6.6a2.6 2.6 0 0 1 3.7 0l9.3 9.3-9.3 9.3a2.6 2.6 0 0 1-3.7 0" />
      <path d="M16 12.4 12.4 16l3.6 3.6L19.6 16 16 12.4Z" />
    </>
  ),

  cartao: (
    <>
      <rect x="3" y="7.5" width="26" height="17" rx="3" />
      <path d="M3 13.5h26M7.5 19.5h5M17 19.5h3" />
    </>
  ),

  // Duas mãos: pagamento na entrega.
  maos: (
    <>
      <path d="M3 14.5h4l4.6 3.4h4.2a1.8 1.8 0 0 1 0 3.6h-3.4" />
      <path d="M7 17.9l4.6 4.2c.6.5 1.3.8 2.1.8h4.6c.9 0 1.7-.4 2.3-1l4.4-4.4a1.9 1.9 0 0 0-2.7-2.7l-3.5 3.3" />
      <path d="M11 10.4c0-1.5 1.2-2.7 2.7-2.7.6 0 1.2.2 1.6.6l.7.6.7-.6c.5-.4 1-.6 1.6-.6 1.5 0 2.7 1.2 2.7 2.7 0 2.6-5 5.4-5 5.4s-5-2.8-5-5.4Z" />
    </>
  ),

  casa: (
    <>
      <path d="M4.5 14 16 4.5 27.5 14" />
      <path d="M7 12.4v13.1a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V12.4" />
      <path d="M13 27.5v-7.6h6v7.6" />
    </>
  ),

  moto: (
    <>
      <circle cx="7" cy="22" r="4.5" />
      <circle cx="25" cy="22" r="4.5" />
      <path d="M11.5 22h7l4-9.5h-3" />
      <path d="M18.5 12.5H12l-2.5 4.5M22.5 12.5 25 22" />
      <path d="M20 7.5h3.5l1.4 3.4" />
    </>
  ),

  mapa: (
    <>
      <path d="M11.6 5.5 4 8.6v18l7.6-3.1 8.8 3.1 7.6-3.1v-18l-7.6 3.1-8.8-3.1Z" />
      <path d="M11.6 5.5v18M20.4 8.6v18" />
    </>
  ),

  pacote: (
    <>
      <path d="M16 4.5 27 10v12L16 27.5 5 22V10l11-5.5Z" />
      <path d="M5 10l11 5.5L27 10M16 15.5v12" />
      <path d="m10.5 7.2 11 5.6" />
    </>
  ),

  engrenagem: (
    <>
      <circle cx="16" cy="16" r="4.2" />
      <path d="M25.4 19.2a2 2 0 0 0 .4 2.2l.1.1a2.4 2.4 0 1 1-3.4 3.4l-.1-.1a2 2 0 0 0-2.2-.4 2 2 0 0 0-1.2 1.8v.3a2.4 2.4 0 1 1-4.8 0v-.2a2 2 0 0 0-1.3-1.8 2 2 0 0 0-2.2.4l-.1.1a2.4 2.4 0 1 1-3.4-3.4l.1-.1a2 2 0 0 0 .4-2.2 2 2 0 0 0-1.8-1.2h-.3a2.4 2.4 0 1 1 0-4.8h.2a2 2 0 0 0 1.8-1.3 2 2 0 0 0-.4-2.2l-.1-.1a2.4 2.4 0 1 1 3.4-3.4l.1.1a2 2 0 0 0 2.2.4h.2a2 2 0 0 0 1.2-1.8v-.3a2.4 2.4 0 1 1 4.8 0v.2a2 2 0 0 0 1.2 1.8 2 2 0 0 0 2.2-.4l.1-.1a2.4 2.4 0 1 1 3.4 3.4l-.1.1a2 2 0 0 0-.4 2.2v.2a2 2 0 0 0 1.8 1.2h.3a2.4 2.4 0 1 1 0 4.8h-.2a2 2 0 0 0-1.8 1.2Z" />
    </>
  ),

  envelope: (
    <>
      <rect x="3.5" y="7" width="25" height="18" rx="2.5" />
      <path d="m4.5 9 11.5 8.5L27.5 9" />
    </>
  ),

  lupa: (
    <>
      <circle cx="14" cy="14" r="8.5" />
      <path d="m20.4 20.4 6.6 6.6" />
    </>
  ),

  confete: (
    <>
      <path d="M16 3.5v5M16 23.5v5M3.5 16h5M23.5 16h5" />
      <path d="m7.2 7.2 3.5 3.5M21.3 21.3l3.5 3.5M24.8 7.2l-3.5 3.5M10.7 21.3l-3.5 3.5" />
      <path d="M16 11.2c.9 2.6 2.2 3.9 4.8 4.8-2.6.9-3.9 2.2-4.8 4.8-.9-2.6-2.2-3.9-4.8-4.8 2.6-.9 3.9-2.2 4.8-4.8Z" />
    </>
  ),

  triste: (
    <>
      <circle cx="16" cy="16" r="11.5" />
      <path d="M11.5 20.5c1.2-1.6 2.7-2.4 4.5-2.4s3.3.8 4.5 2.4" />
      <path d="M12 12.5h.01M20 12.5h.01" />
    </>
  ),
};
