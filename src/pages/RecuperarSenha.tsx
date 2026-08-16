import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Botao } from '@/components/ui/Botao';
import { Campo } from '@/components/ui/Campo';
import { useAuth } from '@/features/auth/useAuth';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro } from '@/lib/supabase';

export default function RecuperarSenha() {
  const { recuperarSenha } = useAuth();
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useSeo({ titulo: 'Recuperar senha — Vi amor doces', naoIndexar: true });

  async function aoEnviar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    setEnviando(true);

    try {
      await recuperarSenha(email);
      // Confirmamos sempre, mesmo se o e-mail não existir: revelar isso
      // permitiria descobrir quem tem conta na loja.
      setEnviado(true);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  if (enviado) {
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center sm:px-8">
        <span className="text-6xl" aria-hidden="true">📬</span>
        <h1 className="fonte-script mt-4 text-4xl text-chocolate-500">Verifique seu e-mail</h1>
        <p className="mt-3 text-marrom-400">
          Se existir uma conta com <strong>{email}</strong>, enviamos um link para você criar
          uma nova senha.
        </p>
        <Link to="/entrar" className="mt-6 inline-block font-semibold text-rosa-500 hover:underline">
          Voltar para o login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-5 py-12 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500">Recuperar senha</h1>
      <p className="mt-1 text-sm text-marrom-400">
        Informe seu e-mail e enviamos um link para você criar uma nova senha.
      </p>

      <form onSubmit={aoEnviar} className="mt-6 space-y-4">
        {erro && (
          <p role="alert" className="rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>
        )}

        <Campo
          rotulo="E-mail"
          type="email"
          obrigatorio
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />

        <Botao type="submit" larguraTotal carregando={enviando}>Enviar link</Botao>

        <p className="text-center text-sm">
          <Link to="/entrar" className="font-medium text-rosa-500 hover:underline">
            Voltar para o login
          </Link>
        </p>
      </form>
    </div>
  );
}
