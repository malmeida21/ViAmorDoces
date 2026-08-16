import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Volta ao topo a cada navegação.
 *
 * O comportamento padrão do SPA é manter a posição do scroll, o que deixa o
 * usuário no meio da página nova. Trocas apenas de query string (filtros do
 * catálogo, por exemplo) não disparam a rolagem.
 */
export function RolarParaTopo() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}
