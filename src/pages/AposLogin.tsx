import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Carregando } from '@/components/ui/Estados';
import { TelaDeFalha } from '@/components/TelaDeFalha';
import { useAuth } from '@/features/auth/useAuth';
import { useCarrinho } from '@/features/carrinho/useCarrinho';
import { useSeo } from '@/hooks/useSeo';

/** Tempo máximo de espera pela sessão antes de desistir. */
const LIMITE_MS = 8000;

/**
 * Ponto de retorno do login social.
 *
 * O Google devolve o usuário aqui com um `code` na URL, que o cliente do
 * Supabase troca por uma sessão de forma assíncrona. Por isso não basta olhar
 * `usuario` no primeiro render: se decidíssemos ali, mandaríamos a pessoa de
 * volta para o login no meio da troca. Esperamos a sessão aparecer, com um
 * limite de tempo para não deixar ninguém preso numa tela de carregamento.
 */
export default function AposLogin() {
  const { usuario, carregando, cadastroCompleto } = useAuth();
  const sincronizar = useCarrinho((e) => e.sincronizarComBanco);
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const [expirou, setExpirou] = useState(false);

  const destino = params.get('destino') ?? '/minha-conta';
  const erroOAuth = params.get('error_description') ?? params.get('error');

  useSeo({ titulo: 'Entrando... — Vi amor doces', naoIndexar: true });

  // Relógio de segurança: só dispara se a sessão nunca chegar.
  useEffect(() => {
    if (usuario || erroOAuth) return;
    const id = setTimeout(() => setExpirou(true), LIMITE_MS);
    return () => clearTimeout(id);
  }, [usuario, erroOAuth]);

  useEffect(() => {
    if (erroOAuth || carregando || !usuario) return;

    // Junta o carrinho montado antes do login com o que já estava salvo.
    void sincronizar(usuario.id);

    navegar(
      cadastroCompleto
        ? destino
        : `/completar-cadastro?destino=${encodeURIComponent(destino)}`,
      { replace: true },
    );
  }, [usuario, carregando, cadastroCompleto, destino, erroOAuth, navegar, sincronizar]);

  if (erroOAuth) {
    return (
      <TelaDeFalha
        titulo="Não conseguimos concluir o login"
        descricao="O Google não autorizou o acesso. Você pode tentar de novo ou entrar com e-mail e senha."
        detalhe={erroOAuth}
      />
    );
  }

  if (expirou && !usuario) {
    return (
      <TelaDeFalha
        titulo="A conexão demorou demais"
        descricao="Não conseguimos concluir seu login agora. Tente novamente — se persistir, entre com e-mail e senha."
      />
    );
  }

  return <Carregando mensagem="Entrando na sua conta..." />;
}
