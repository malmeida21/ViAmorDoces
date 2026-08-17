import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { apenasDigitos, cpfValido, telefoneValido } from '@/utils/documentos';
import type { PapelUsuario, Perfil } from '@/types/banco';
import { AuthContext, type DadosCadastro, type EstadoAuth } from './contexto';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [papeis, setPapeis] = useState<PapelUsuario[]>([]);
  const [carregando, setCarregando] = useState(true);

  /**
   * Carrega perfil e papéis. Os papéis vêm do banco a cada sessão — nunca do
   * localStorage — para que uma permissão revogada pare de valer na hora.
   */
  const carregarPerfil = useCallback(async (userId: string) => {
    const [{ data: dadosPerfil }, { data: dadosPapeis }] = await Promise.all([
      supabase
        .from('profiles')
        .select(
          'id, nome_completo, cpf, telefone, email, data_nascimento, foto_url, ativo, criado_em',
        )
        .eq('id', userId)
        .maybeSingle(),
      supabase.from('user_roles').select('papel').eq('usuario_id', userId),
    ]);

    setPerfil(dadosPerfil ?? null);
    setPapeis((dadosPapeis ?? []).map((p) => p.papel as PapelUsuario));
  }, []);

  useEffect(() => {
    let ativo = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!ativo) return;
      setSessao(data.session);
      if (data.session?.user) await carregarPerfil(data.session.user.id);
      if (ativo) setCarregando(false);
    });

    const { data: inscricao } = supabase.auth.onAuthStateChange(async (evento, novaSessao) => {
      if (!ativo) return;
      setSessao(novaSessao);

      if (novaSessao?.user && evento !== 'TOKEN_REFRESHED') {
        await carregarPerfil(novaSessao.user.id);
      }
      if (!novaSessao) {
        setPerfil(null);
        setPapeis([]);
      }
    });

    return () => {
      ativo = false;
      inscricao.subscription.unsubscribe();
    };
  }, [carregarPerfil]);

  const cadastrar = useCallback(async (dados: DadosCadastro) => {
    // Validamos aqui para dar retorno imediato; o banco valida de novo e é ele
    // quem garante a regra (constraints + trigger de provisionamento).
    if (!dados.aceitouTermos) {
      throw new Error('É necessário aceitar os termos de uso e a política de privacidade.');
    }
    if (dados.nomeCompleto.trim().split(/\s+/).length < 2) {
      throw new Error('Informe seu nome completo.');
    }
    if (!cpfValido(dados.cpf)) {
      throw new Error('CPF inválido. Confira os números digitados.');
    }
    if (!telefoneValido(dados.telefone)) {
      throw new Error('Telefone inválido. Use DDD + número.');
    }
    if (dados.senha.length < 8) {
      throw new Error('A senha precisa ter ao menos 8 caracteres.');
    }

    const { data, error } = await supabase.auth.signUp({
      email: dados.email.trim().toLowerCase(),
      password: dados.senha,
      options: {
        emailRedirectTo: `${window.location.origin}/entrar?confirmado=1`,
        data: {
          nome_completo: dados.nomeCompleto.trim(),
          cpf: apenasDigitos(dados.cpf),
          telefone: apenasDigitos(dados.telefone),
          data_nascimento: dados.dataNascimento || null,
        },
      },
    });

    if (error) throw error;

    // Sem sessão imediata = o Supabase está exigindo confirmação de e-mail.
    return { precisaConfirmarEmail: !data.session };
  }, []);

  const entrar = useCallback(async (email: string, senha: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: senha,
    });
    if (error) throw error;
  }, []);

  /**
   * Login com Google.
   *
   * O Google não envia CPF nem telefone, então o perfil nasce incompleto e o
   * cliente é levado para `/completar-cadastro` antes de conseguir pedir. Quem
   * impede o pedido incompleto é o banco, não esta tela.
   */
  const entrarComGoogle = useCallback(async (destino = '/minha-conta') => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/apos-login?destino=${encodeURIComponent(destino)}`,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) throw error;
  }, []);

  const completarCadastro = useCallback(
    async (dados: {
      cpf: string;
      telefone: string;
      nomeCompleto?: string;
      dataNascimento?: string;
    }) => {
      if (!cpfValido(dados.cpf)) {
        throw new Error('CPF inválido. Confira os números digitados.');
      }
      if (!telefoneValido(dados.telefone)) {
        throw new Error('Telefone inválido. Use DDD + número.');
      }

      const { error } = await supabase.rpc('completar_cadastro', {
        p_cpf: apenasDigitos(dados.cpf),
        p_telefone: apenasDigitos(dados.telefone),
        p_nome_completo: dados.nomeCompleto?.trim() || null,
        p_data_nascimento: dados.dataNascimento || null,
      });
      if (error) throw error;

      // Recarrega para que `cadastroCompleto` reflita a mudança na hora.
      const { data } = await supabase.auth.getUser();
      if (data.user) await carregarPerfil(data.user.id);
    },
    [carregarPerfil],
  );

  const sair = useCallback(async () => {
    await supabase.auth.signOut();
    setPerfil(null);
    setPapeis([]);
  }, []);

  const recuperarSenha = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    if (error) throw error;
  }, []);

  const alterarSenha = useCallback(async (novaSenha: string) => {
    if (novaSenha.length < 8) {
      throw new Error('A senha precisa ter ao menos 8 caracteres.');
    }
    const { error } = await supabase.auth.updateUser({ password: novaSenha });
    if (error) throw error;
  }, []);

  const recarregarPerfil = useCallback(async () => {
    if (sessao?.user) await carregarPerfil(sessao.user.id);
  }, [sessao, carregarPerfil]);

  const valor = useMemo<EstadoAuth>(
    () => ({
      usuario: sessao?.user ?? null,
      sessao,
      perfil,
      papeis,
      carregando,
      cadastroCompleto: Boolean(perfil?.cpf && perfil?.telefone),
      ehAdmin: papeis.includes('ADMIN'),
      ehEquipe: papeis.includes('ADMIN') || papeis.includes('FUNCIONARIO'),
      ehEntregador: papeis.includes('ENTREGADOR'),
      cadastrar,
      entrar,
      entrarComGoogle,
      completarCadastro,
      sair,
      recuperarSenha,
      alterarSenha,
      recarregarPerfil,
    }),
    [
      sessao,
      perfil,
      papeis,
      carregando,
      cadastrar,
      entrar,
      entrarComGoogle,
      completarCadastro,
      sair,
      recuperarSenha,
      alterarSenha,
      recarregarPerfil,
    ],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}
