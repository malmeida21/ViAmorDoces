import { BotaoLink } from '@/components/ui/Botao';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';

export default function Contato() {
  const { data: config } = useConfiguracoes();

  useSeo({
    titulo: 'Contato — Vi amor doces',
    descricao: 'Fale com a Vi amor doces pelo WhatsApp ou Instagram e faça sua encomenda.',
  });

  return (
    <div className="mx-auto max-w-xl px-5 py-10 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Entre em contato</h1>
      <p className="mt-2 text-marrom-400">
        A gente responde com o maior prazer. Chama pra gente!
      </p>

      <div className="mt-8 space-y-3">
        {config?.whatsapp && (
          <BotaoLink
            para={linkWhatsApp(config.whatsapp, MENSAGENS.geral)}
            externo
            larguraTotal
            tamanho="grande"
          >
            💬 Falar no WhatsApp
          </BotaoLink>
        )}

        <BotaoLink
          para={config?.instagram ?? 'https://www.instagram.com/viamordoces'}
          externo
          variante="contorno"
          larguraTotal
          tamanho="grande"
        >
          📷 @viamordoces
        </BotaoLink>

        {config?.email_contato && (
          <BotaoLink
            para={`mailto:${config.email_contato}`}
            externo
            variante="fantasma"
            larguraTotal
          >
            ✉️ {config.email_contato}
          </BotaoLink>
        )}
      </div>

      {config?.endereco && (
        <section className="mt-8 rounded-doce-lg bg-white p-5 shadow-doce">
          <h2 className="font-semibold text-chocolate-500">Onde estamos</h2>
          <p className="mt-1 text-marrom-400">{config.endereco}</p>
        </section>
      )}
    </div>
  );
}
