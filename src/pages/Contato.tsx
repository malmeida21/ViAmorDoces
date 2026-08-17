import { useState } from 'react';
import { Botao, BotaoLink } from '@/components/ui/Botao';
import { AreaTexto, Campo } from '@/components/ui/Campo';
import { Icone } from '@/components/Icone';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';

export default function Contato() {
  const { data: config } = useConfiguracoes();
  const [nome, setNome] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [enviado, setEnviado] = useState(false);

  useSeo({
    titulo: 'Contato — Vi amor doces',
    descricao: 'Fale com a Vi amor doces pelo WhatsApp ou Instagram e faça sua encomenda.',
  });

  function enviarContato(evento: React.FormEvent) {
    evento.preventDefault();
    const texto = `Olá! Meu nome é ${nome.trim()}. ${mensagem.trim()}`;
    const destino = config?.whatsapp
      ? linkWhatsApp(config.whatsapp, texto)
      : config?.email_contato
        ? `mailto:${config.email_contato}?subject=Contato pelo site&body=${encodeURIComponent(texto)}`
        : null;
    if (!destino) return;
    window.open(destino, '_blank', 'noopener,noreferrer');
    setEnviado(true);
    setMensagem('');
  }

  return (
    <div className="mx-auto max-w-xl px-5 py-10 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Entre em contato</h1>
      <p className="mt-2 text-marrom-400">
        A gente responde com o maior prazer. Chama a gente!
      </p>

      <form onSubmit={enviarContato} className="mt-8 space-y-4 rounded-doce-lg bg-white p-5 shadow-doce">
        <h2 className="font-semibold text-chocolate-500">Envie uma mensagem</h2>
        <Campo rotulo="Seu nome" value={nome} onChange={(evento) => setNome(evento.target.value)} obrigatorio />
        <AreaTexto rotulo="Mensagem" rows={4} value={mensagem} onChange={(evento) => setMensagem(evento.target.value)} obrigatorio />
        <Botao type="submit" larguraTotal tamanho="grande" disabled={!config?.whatsapp && !config?.email_contato}>
          <Icone nome="envelope" className="size-5" /> Enviar mensagem
        </Botao>
        {enviado && <p role="status" className="text-sm text-green-700">Mensagem preparada. Finalize o envio na janela que foi aberta.</p>}
      </form>

      <div className="mt-8 space-y-3">
        {config?.whatsapp && (
          <BotaoLink
            para={linkWhatsApp(config.whatsapp, MENSAGENS.geral)}
            externo
            larguraTotal
            tamanho="grande"
          >
            <Icone nome="whatsapp" className="size-5" /> Falar no WhatsApp
          </BotaoLink>
        )}

        <BotaoLink
          para={config?.instagram ?? 'https://www.instagram.com/viamordoces'}
          externo
          variante="contorno"
          larguraTotal
          tamanho="grande"
        >
          <Icone nome="instagram" className="size-5" /> @viamordoces
        </BotaoLink>

        {config?.email_contato && (
          <BotaoLink
            para={`mailto:${config.email_contato}`}
            externo
            variante="fantasma"
            larguraTotal
          >
            <Icone nome="envelope" className="size-5" /> {config.email_contato}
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
