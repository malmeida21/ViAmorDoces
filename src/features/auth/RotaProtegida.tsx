import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';
import { Carregando } from '@/components/ui/Estados';
import type { PapelUsuario } from '@/types/banco';

interface RotaProtegidaProps {
  children: React.ReactNode;
  /** Se informado, exige pelo menos um destes papéis. */
  papeis?: PapelUsuario[];
  /** Redireciona para completar o cadastro se faltarem CPF/telefone. */
  exigeCadastroCompleto?: boolean;
}

/**
 * Guarda de rota.
 *
 * Isto é conveniência de navegação, não segurança: mesmo que alguém force a
 * URL ou edite o estado no navegador, as políticas RLS não devolvem dado
 * nenhum. A tela apenas evita mostrar um painel vazio e confuso.
 */
export function RotaProtegida({ children, papeis, exigeCadastroCompleto }: RotaProtegidaProps) {
  const { usuario, papeis: meusPapeis, carregando, cadastroCompleto } = useAuth();
  const local = useLocation();

  if (carregando) {
    return <Carregando mensagem="Carregando..." />;
  }

  if (!usuario) {
    // Guarda o destino para voltar depois do login.
    return <Navigate to="/entrar" state={{ de: local.pathname }} replace />;
  }

  if (papeis && !papeis.some((p) => meusPapeis.includes(p))) {
    return <Navigate to="/" replace />;
  }

  // Login social não traz CPF nem telefone; sem eles o banco recusa o pedido.
  if (exigeCadastroCompleto && !cadastroCompleto) {
    return (
      <Navigate
        to={`/completar-cadastro?destino=${encodeURIComponent(local.pathname)}`}
        replace
      />
    );
  }

  return <>{children}</>;
}
