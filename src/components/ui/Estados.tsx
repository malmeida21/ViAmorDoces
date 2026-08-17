import { BotaoLink } from './Botao';
import { Icone, type NomeIcone } from '@/components/Icone';

/** Estados de tela: carregando, vazio e erro. */

export function Carregando({ mensagem = 'Carregando...' }: { mensagem?: string }) {
  return (
    <div
      className="flex min-h-[40vh] flex-col items-center justify-center gap-4"
      role="status"
      aria-live="polite"
    >
      <div className="relative size-12">
        <span className="absolute inset-0 animate-ping rounded-full bg-rosa-200 opacity-60" />
        <span className="absolute inset-2 rounded-full bg-rosa-500" />
      </div>
      <p className="text-sm text-marrom-400">{mensagem}</p>
    </div>
  );
}

interface EstadoVazioProps {
  titulo: string;
  descricao?: string;
  icone?: NomeIcone;
  acao?: { rotulo: string; para: string };
}

export function EstadoVazio({ titulo, descricao, icone = 'cupcake', acao }: EstadoVazioProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-doce-lg bg-white/60 px-6 py-14 text-center">
      <Icone nome={icone} className="size-14 text-rosa-300" traco={1.3} />
      <h2 className="text-xl font-semibold text-chocolate-500">{titulo}</h2>
      {descricao && <p className="max-w-sm text-sm text-marrom-400">{descricao}</p>}
      {acao && (
        <BotaoLink para={acao.para} variante="primario" className="mt-2">
          {acao.rotulo}
        </BotaoLink>
      )}
    </div>
  );
}

interface EstadoErroProps {
  mensagem?: string;
  aoTentarNovamente?: () => void;
}

export function EstadoErro({
  mensagem = 'Não conseguimos carregar agora. Tente de novo em instantes.',
  aoTentarNovamente,
}: EstadoErroProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-doce-lg bg-white/60 px-6 py-14 text-center"
    >
      <Icone nome="triste" className="size-14 text-marrom-300" traco={1.3} />
      <h2 className="text-xl font-semibold text-chocolate-500">Ops!</h2>
      <p className="max-w-sm text-sm text-marrom-400">{mensagem}</p>
      {aoTentarNovamente && (
        <button
          type="button"
          onClick={aoTentarNovamente}
          className="mt-2 rounded-full border-2 border-rosa-500 px-5 py-2 text-sm font-semibold text-rosa-500 transition hover:bg-rosa-50"
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}

/** Placeholder de card enquanto os dados chegam. */
export function CardEsqueleto() {
  return (
    <div className="overflow-hidden rounded-doce-lg bg-white shadow-doce">
      <div className="skeleton aspect-[4/3] w-full" />
      <div className="space-y-3 p-4">
        <div className="skeleton h-4 w-3/4 rounded" />
        <div className="skeleton h-3 w-full rounded" />
        <div className="skeleton h-6 w-1/3 rounded" />
      </div>
    </div>
  );
}

export function GradeEsqueleto({ quantidade = 8 }: { quantidade?: number }) {
  return (
    <div
      className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4"
      aria-hidden="true"
    >
      {Array.from({ length: quantidade }, (_, i) => (
        <CardEsqueleto key={i} />
      ))}
    </div>
  );
}
