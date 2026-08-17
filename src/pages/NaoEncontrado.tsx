import { BotaoLink } from '@/components/ui/Botao';
import { Icone } from '@/components/Icone';
import { useSeo } from '@/hooks/useSeo';

export default function NaoEncontrado() {
  useSeo({ titulo: 'Página não encontrada — Vi amor doces', naoIndexar: true });

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-5 py-20 text-center sm:px-8">
      <Icone nome="cupcake" className="size-20 text-rosa-300" traco={1.2} />
      <h1 className="fonte-script mt-4 text-4xl text-chocolate-500">Ops! Página não encontrada</h1>
      <p className="mt-3 text-marrom-400">
        Essa página saiu do cardápio. Que tal dar uma olhadinha nos nossos doces?
      </p>
      <BotaoLink para="/" tamanho="grande" className="mt-6">
        Voltar para o início
      </BotaoLink>
    </div>
  );
}
