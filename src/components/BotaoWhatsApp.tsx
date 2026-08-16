import { useLocation } from 'react-router-dom';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';

/**
 * Botão flutuante de WhatsApp.
 *
 * A mensagem muda conforme a página, para o cliente não precisar explicar de
 * onde veio. Fica escondido no checkout, onde tirar a pessoa do fluxo custa
 * uma venda.
 */
export function BotaoWhatsApp() {
  const { data: config } = useConfiguracoes();
  const { pathname } = useLocation();

  if (!config?.whatsapp) return null;
  if (pathname.startsWith('/checkout')) return null;
  if (pathname.startsWith('/admin') || pathname.startsWith('/entregador')) return null;

  const mensagem = pathname.startsWith('/carrinho')
    ? MENSAGENS.carrinho
    : pathname.startsWith('/produtos')
      ? MENSAGENS.geral
      : MENSAGENS.encomenda;

  return (
    <a
      href={linkWhatsApp(config.whatsapp, mensagem)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a Vi amor doces no WhatsApp"
      className="fixed bottom-5 right-5 z-30 inline-flex size-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-doce-lg transition hover:scale-105 hover:bg-[#20BA5A] active:scale-95"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-7" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm5.8 14.2c-.2.7-1.2 1.3-1.9 1.4-.5.1-1.1.2-3.2-.7-2.7-1.1-4.4-3.8-4.5-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9 1-2.2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.4.5c-.1.2-.3.3-.1.6.1.3.6 1.1 1.4 1.8 1 .9 1.8 1.1 2 1.2.3.1.4.1.6-.1l.8-1c.2-.2.4-.2.6-.1l2 .9c.2.1.4.2.4.3.1.2.1.7-.2 1.4Z" />
      </svg>
    </a>
  );
}
