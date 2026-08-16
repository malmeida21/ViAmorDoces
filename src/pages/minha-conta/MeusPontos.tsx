import { useQuery } from '@tanstack/react-query';
import { Carregando } from '@/components/ui/Estados';
import { supabase } from '@/lib/supabase';
import { useRecompensas } from '@/hooks/useConfiguracoes';
import { useSeo } from '@/hooks/useSeo';
import { formatarData } from '@/utils/formato';

const ROTULO_ORIGEM: Record<string, string> = {
  COMPRA: 'Compra',
  AVALIACAO: 'Avaliação',
  CADASTRO: 'Boas-vindas',
  ANIVERSARIO: 'Aniversário',
  BONUS: 'Bônus',
  RESGATE: 'Resgate',
  ESTORNO: 'Estorno',
  EXPIRACAO: 'Expiração',
  AJUSTE_MANUAL: 'Ajuste',
};

export default function MeusPontos() {
  useSeo({ titulo: 'Meus pontos — Vi amor doces', naoIndexar: true });

  const { data: recompensas } = useRecompensas();

  const { data, isLoading } = useQuery({
    queryKey: ['pontos-extrato'],
    queryFn: async () => {
      const [conta, extrato] = await Promise.all([
        supabase.from('loyalty_accounts').select('saldo, total_ganho, total_gasto').maybeSingle(),
        supabase
          .from('loyalty_transactions')
          .select('id, pontos, saldo_depois, origem, descricao, criado_em')
          .order('criado_em', { ascending: false })
          .limit(50),
      ]);

      return { conta: conta.data, extrato: extrato.data ?? [] };
    },
  });

  if (isLoading) return <Carregando />;

  const saldo = data?.conta?.saldo ?? 0;

  return (
    <div className="mx-auto max-w-2xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Meus pontos</h1>

      <div className="mt-5 rounded-doce-lg bg-rosa-200 p-6 text-center">
        <p className="text-sm text-chocolate-500">Saldo disponível</p>
        <p className="text-5xl font-bold text-chocolate-500">{saldo}</p>
        <p className="mt-1 text-sm text-chocolate-500">
          {saldo === 1 ? 'ponto' : 'pontos'}
        </p>
      </div>

      {(recompensas?.length ?? 0) > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 font-semibold text-chocolate-500">Benefícios disponíveis</h2>
          <ul className="space-y-2">
            {recompensas!.map((r) => {
              const alcancado = saldo >= r.pontos;
              return (
                <li
                  key={r.id}
                  className={`flex items-center justify-between gap-3 rounded-doce-lg p-4 shadow-doce ${
                    alcancado ? 'bg-white' : 'bg-white/60'
                  }`}
                >
                  <span>
                    <span className="block font-semibold text-chocolate-500">{r.nome}</span>
                    <span className="block text-xs text-marrom-400">{r.pontos} pontos</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      alcancado ? 'bg-rosa-500 text-white' : 'bg-creme-200 text-marrom-400'
                    }`}
                  >
                    {alcancado ? 'Disponível' : `Faltam ${r.pontos - saldo}`}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-marrom-400">
            Os benefícios são aplicados na hora de finalizar o pedido.
          </p>
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-3 font-semibold text-chocolate-500">Extrato</h2>

        {data?.extrato.length === 0 ? (
          <p className="rounded-doce-lg bg-white p-5 text-center text-sm text-marrom-400 shadow-doce">
            Nenhuma movimentação ainda.
          </p>
        ) : (
          <ul className="space-y-2">
            {data!.extrato.map((mov) => (
              <li
                key={mov.id}
                className="flex items-center justify-between gap-3 rounded-doce bg-white p-3 text-sm shadow-doce"
              >
                <span>
                  <span className="block font-medium text-chocolate-500">
                    {ROTULO_ORIGEM[mov.origem] ?? mov.origem}
                  </span>
                  <span className="block text-xs text-marrom-400">
                    {mov.descricao ?? ''} · {formatarData(mov.criado_em)}
                  </span>
                </span>
                <span
                  className={`shrink-0 font-bold ${mov.pontos > 0 ? 'text-green-700' : 'text-rosa-500'}`}
                >
                  {mov.pontos > 0 ? '+' : ''}
                  {mov.pontos}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
