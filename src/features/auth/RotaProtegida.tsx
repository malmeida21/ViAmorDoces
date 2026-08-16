import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';
import { Carregando } from '@/components/ui/Estados';
import type { PapelUsuario } from '@/types/banco';

interface RotaProtegidaProps {
  children: React.ReactNode;
  /** Se informado, exige pelo menos um destes papéis. */
  papeis?: PapelUsuario[];
}

/**
 * Guarda de rota.
 *
 * Isto é conveniência de navegação, não segurança: mesmo que alguém force a
 * URL ou edite o estado no navegador, as políticas RLS não devolvem dado
 * nenhum. A tela apenas evita mostrar um painel vazio e confuso.
 */
export function RotaProtegida({ children, papeis }: RotaProtegidaProps) {
  const { usuario, papeis: meusPapeis, carregando } = useAuth();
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

  return <>{children}</>;
}
