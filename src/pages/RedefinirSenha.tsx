import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Botao } from '@/components/ui/Botao';
import { Campo } from '@/components/ui/Campo';
import { useAuth } from '@/features/auth/useAuth';
import { useSeo } from '@/hooks/useSeo';
import { mensagemDeErro } from '@/lib/supabase';

export default function RedefinirSenha() {
  const { alterarSenha } = useAuth();
  const navegar = useNavigate();

  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useSeo({ titulo: 'Nova senha — Vi amor doces', naoIndexar: true });

  async function aoEnviar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');

    if (senha !== confirmar) {
      setErro('As senhas não conferem.');
      return;
    }

    setEnviando(true);
    try {
      await alterarSenha(senha);
      navegar('/minha-conta', { replace: true });
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-12 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500">Criar nova senha</h1>

      <form onSubmit={aoEnviar} className="mt-6 space-y-4">
        {erro && (
          <p role="alert" className="rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>
        )}

        <Campo
          rotulo="Nova senha"
          type="password"
          obrigatorio
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          ajuda="Mínimo de 8 caracteres."
          autoComplete="new-password"
        />

        <Campo
          rotulo="Confirmar nova senha"
          type="password"
          obrigatorio
          value={confirmar}
          onChange={(e) => setConfirmar(e.target.value)}
          autoComplete="new-password"
        />

        <Botao type="submit" larguraTotal carregando={enviando}>Salvar nova senha</Botao>
      </form>
    </div>
  );
}
