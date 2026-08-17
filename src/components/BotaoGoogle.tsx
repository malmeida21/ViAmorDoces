import { useState } from 'react';
import { useAuth } from '@/features/auth/useAuth';
import { mensagemDeErro } from '@/lib/supabase';

/**
 * Botão "Continuar com Google".
 *
 * Segue as diretrizes de marca do Google: fundo branco, borda cinza, logo
 * colorido e o texto em tamanho legível.
 */
export function BotaoGoogle({ destino, rotulo = 'Continuar com Google' }: {
  destino?: string;
  rotulo?: string;
}) {
  const { entrarComGoogle } = useAuth();
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  async function aoClicar() {
    setErro('');
    setCarregando(true);
    try {
      // Em caso de sucesso o navegador sai da página, então não desligamos o
      // "carregando" — evita o botão piscar durante o redirecionamento.
      await entrarComGoogle(destino);
    } catch (e) {
      setErro(mensagemDeErro(e));
      setCarregando(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={aoClicar}
        disabled={carregando}
        aria-busy={carregando || undefined}
        className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full border-2 border-creme-300 bg-white px-5 font-semibold text-chocolate-500 transition hover:border-marrom-300 hover:bg-creme-50 disabled:opacity-70"
      >
        <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M45.1 24.5c0-1.6-.1-2.8-.5-4H24v7.3h12.1c-.2 2-1.6 5-4.5 7l-.1.3 6.6 5 .5.1c4.2-3.9 6.5-9.5 6.5-15.7Z"
          />
          <path
            fill="#34A853"
            d="M24 46c5.9 0 10.9-1.9 14.5-5.3l-6.9-5.3c-1.8 1.3-4.3 2.2-7.6 2.2-5.8 0-10.7-3.8-12.5-9l-.3.1-6.8 5.3-.1.3C7.9 41.4 15.4 46 24 46Z"
          />
          <path
            fill="#FBBC05"
            d="M11.5 28.6c-.5-1.4-.8-2.9-.8-4.6 0-1.6.3-3.2.7-4.6v-.3l-6.9-5.4-.2.1A22 22 0 0 0 2 24c0 3.5.9 6.9 2.3 9.9l7.2-5.3Z"
          />
          <path
            fill="#EA4335"
            d="M24 9.9c4.1 0 6.9 1.8 8.5 3.3l6.2-6C34.9 3.8 29.9 2 24 2 15.4 2 7.9 6.6 4.3 14.1l7.2 5.3c1.8-5.2 6.7-9.5 12.5-9.5Z"
          />
        </svg>
        {carregando ? 'Abrindo o Google...' : rotulo}
      </button>

      {erro && (
        <p role="alert" className="mt-2 text-center text-xs font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
}

/** Separador "ou" entre o login social e o formulário. */
export function SeparadorOu() {
  return (
    <div className="flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-creme-300" />
      <span className="text-xs font-medium uppercase tracking-wide text-marrom-300">ou</span>
      <span className="h-px flex-1 bg-creme-300" />
    </div>
  );
}
