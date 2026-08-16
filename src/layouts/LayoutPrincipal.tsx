import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Cabecalho } from './Cabecalho';
import { RodapeChocolate } from './RodapeChocolate';
import { BotaoWhatsApp } from '@/components/BotaoWhatsApp';
import { Carregando } from '@/components/ui/Estados';
import { RolarParaTopo } from '@/components/RolarParaTopo';

/** Estrutura da vitrine: cabeçalho, conteúdo e rodapé de chocolate. */
export function LayoutPrincipal() {
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Atalho de teclado para quem navega sem mouse. */}
      <a href="#conteudo" className="link-pular">
        Pular para o conteúdo
      </a>

      <RolarParaTopo />
      <Cabecalho />

      <main id="conteudo" className="flex-1">
        <Suspense fallback={<Carregando />}>
          <Outlet />
        </Suspense>
      </main>

      <RodapeChocolate />
      <BotaoWhatsApp />
    </div>
  );
}
