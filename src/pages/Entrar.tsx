import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Botao } from '@/components/ui/Botao';
import { Campo } from '@/components/ui/Campo';
import { Logo } from '@/components/marca/Logo';
import { BotaoGoogle, SeparadorOu } from '@/components/BotaoGoogle';
import { useAuth } from '@/features/auth/useAuth';
import { useCarrinho } from '@/features/carrinho/useCarrinho';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro } from '@/lib/supabase';

export default function Entrar() {
  const { entrar } = useAuth();
  const navegar = useNavigate();
  const local = useLocation() as { state?: { de?: string } };
  const sincronizar = useCarrinho((e) => e.sincronizarComBanco);

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useSeo({ titulo: 'Entrar — Vi amor doces', naoIndexar: true });

  async function aoEnviar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    setEnviando(true);

    try {
      await entrar(email, senha);

      // Junta o carrinho montado antes do login com o que já estava salvo.
      const { data } = await import('@/lib/supabase').then((m) => m.supabase.auth.getUser());
      if (data.user) await sincronizar(data.user.id);

      navegar(local.state?.de ?? '/minha-conta', { replace: true });
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-12 sm:px-8">
      <div className="mb-8 text-center">
        <Logo tamanho="medio" comLink={false} className="justify-center" />
        <h1 className="fonte-script mt-4 text-4xl text-chocolate-500">Que bom te ver!</h1>
        <p className="mt-1 text-sm text-marrom-400">Entre para acompanhar seus pedidos.</p>
      </div>

      <div className="mb-5 space-y-4">
        <BotaoGoogle destino={local.state?.de ?? '/minha-conta'} rotulo="Entrar com Google" />
        <SeparadorOu />
      </div>

      <form onSubmit={aoEnviar} noValidate className="space-y-4">
        {erro && (
          <p role="alert" className="rounded-doce bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {erro}
          </p>
        )}

        <Campo
          rotulo="E-mail"
          type="email"
          obrigatorio
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          placeholder="voce@email.com"
        />

        <Campo
          rotulo="Senha"
          type="password"
          obrigatorio
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          autoComplete="current-password"
        />

        <div className="text-right">
          <Link to="/recuperar-senha" className="text-sm font-medium text-rosa-500 hover:underline">
            Esqueci minha senha
          </Link>
        </div>

        <Botao type="submit" larguraTotal tamanho="grande" carregando={enviando}>
          Entrar
        </Botao>

        <p className="text-center text-sm text-marrom-400">
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className="font-semibold text-rosa-500 hover:underline">
            Criar conta
          </Link>
        </p>
      </form>
    </div>
  );
}
