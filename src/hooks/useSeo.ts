import { useEffect } from 'react';

interface OpcoesSeo {
  titulo: string;
  descricao?: string;
  imagem?: string;
  /** Impede indexação (painéis internos, checkout). */
  naoIndexar?: boolean;
  /** JSON-LD já montado, quando a página tem dado estruturado próprio. */
  dadosEstruturados?: Record<string, unknown>;
}

/**
 * SEO por rota, sem dependência extra.
 *
 * Como o site é uma SPA, o crawler que executa JS lê estas tags; a versão
 * estática do index.html cobre o resto. Ao sair da página, o que foi criado
 * aqui é removido para não vazar para a rota seguinte.
 */
export function useSeo({
  titulo,
  descricao,
  imagem,
  naoIndexar,
  dadosEstruturados,
}: OpcoesSeo) {
  useEffect(() => {
    const anterior = document.title;
    document.title = titulo;

    const criados: HTMLElement[] = [];

    const definirMeta = (chave: string, valor: string, porPropriedade = false) => {
      const seletor = porPropriedade
        ? `meta[property="${chave}"]`
        : `meta[name="${chave}"]`;

      let tag = document.head.querySelector<HTMLMetaElement>(seletor);

      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(porPropriedade ? 'property' : 'name', chave);
        document.head.appendChild(tag);
        criados.push(tag);
      }

      tag.setAttribute('content', valor);
    };

    if (descricao) {
      definirMeta('description', descricao);
      definirMeta('og:description', descricao, true);
    }

    definirMeta('og:title', titulo, true);
    definirMeta('og:url', window.location.href, true);
    if (imagem) definirMeta('og:image', imagem, true);
    if (naoIndexar) definirMeta('robots', 'noindex, nofollow');

    let script: HTMLScriptElement | null = null;
    if (dadosEstruturados) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(dadosEstruturados);
      document.head.appendChild(script);
    }

    return () => {
      document.title = anterior;
      criados.forEach((tag) => tag.remove());
      script?.remove();

      // `robots` é sempre removido: ele não pode sobrar em uma página pública.
      if (naoIndexar) {
        document.head.querySelector('meta[name="robots"]')?.remove();
      }
    };
  }, [titulo, descricao, imagem, naoIndexar, dadosEstruturados]);
}
