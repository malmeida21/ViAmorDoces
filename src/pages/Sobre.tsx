import { BotaoLink } from '@/components/ui/Botao';
import { useConfiguracoes } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { linkWhatsApp, MENSAGENS } from '@/utils/whatsapp';

export default function Sobre() {
  const { data: config } = useConfiguracoes();

  useSeo({
    titulo: 'Sobre nós — Vi amor doces',
    descricao:
      'Conheça a Vi amor doces: confeitaria artesanal de doces feitos com amor para aniversários, festas, presentes e momentos especiais.',
  });

  return (
    <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Nossa história</h1>

      <div className="mt-6 space-y-4 leading-relaxed text-chocolate-500">
        <p className="fonte-script text-2xl text-rosa-500">Sabor que adoça momentos!</p>

        <p>
          {config?.sobre ??
            'A Vi amor doces nasceu do gosto de transformar ingredientes simples em lembranças boas. Cada brigadeiro, cada copo da felicidade e cada bolo sai daqui feito com calma e carinho, do jeitinho que a gente faria para a própria família.'}
        </p>

        <p>
          Trabalhamos com doces para aniversários e festas, brigadeiros e doces gourmet, copos
          da felicidade, bolos e tortas, kits, presentes e encomendas personalizadas.
        </p>

        <p>
          Se você tem uma ideia na cabeça — um sabor, uma cor, um tema —, conta pra gente. A
          gente adora ajudar a deixar a sua festa ainda mais doce. ❤️
        </p>
      </div>

      {config?.whatsapp && (
        <BotaoLink
          para={linkWhatsApp(config.whatsapp, MENSAGENS.encomenda)}
          externo
          tamanho="grande"
          className="mt-8"
        >
          Fazer uma encomenda
        </BotaoLink>
      )}
    </div>
  );
}
