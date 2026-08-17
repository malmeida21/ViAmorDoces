import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Carregando, EstadoErro, EstadoVazio } from '@/components/ui/Estados';
import { useSeo } from '@/hooks/useSeo';
import { listarMinhasEntregas } from '@/services/pedidos';
import { formatarData, formatarPreco } from '@/utils/formato';
import { ROTULO_STATUS_PEDIDO, type MinhaEntrega } from '@/types/banco';

/**
 * Painel do entregador — pensado para o celular, na rua, com uma mão só.
 *
 * A lista vem da view `minhas_entregas`, que já filtra pelo entregador logado
 * no banco. Mesmo que alguém altere o app, não há como enxergar a entrega de
 * outra pessoa.
 */
export default function PainelEntregador() {
  useSeo({ titulo: 'Minhas entregas — Vi amor doces', naoIndexar: true });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['minhas-entregas'],
    queryFn: listarMinhasEntregas,
    refetchInterval: 1000 * 60, // a lista muda enquanto ele está na rua
  });

  if (isLoading) return <Carregando mensagem="Carregando suas entregas..." />;
  if (isError) {
    return (
      <div className="px-5 py-10">
        <EstadoErro aoTentarNovamente={() => void refetch()} />
      </div>
    );
  }

  const entregas = data ?? [];
  const pendentes = entregas.filter((e) => !e.entregue_em);
  const concluidas = entregas.filter((e) => e.entregue_em);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <header className="mb-5">
        <h1 className="fonte-script text-4xl text-chocolate-500">Minhas entregas</h1>
        <p className="text-sm text-marrom-400">
          {pendentes.length === 0
            ? 'Nenhuma entrega pendente agora.'
            : `${pendentes.length} ${pendentes.length === 1 ? 'entrega pendente' : 'entregas pendentes'}`}
        </p>
      </header>

      {entregas.length === 0 ? (
        <EstadoVazio
          icone="moto"
          titulo="Nenhuma entrega atribuída"
          descricao="Assim que a confeitaria atribuir uma entrega para você, ela aparece aqui."
        />
      ) : (
        <>
          {pendentes.length > 0 && (
            <ul className="space-y-3">
              {pendentes.map((entrega) => (
                <CardEntrega key={entrega.entrega_id} entrega={entrega} />
              ))}
            </ul>
          )}

          {concluidas.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-marrom-400">
                Concluídas
              </h2>
              <ul className="space-y-3 opacity-70">
                {concluidas.map((entrega) => (
                  <CardEntrega key={entrega.entrega_id} entrega={entrega} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function CardEntrega({ entrega }: { entrega: MinhaEntrega }) {
  const endereco = entrega.endereco_snapshot;
  const concluida = Boolean(entrega.entregue_em);

  return (
    <li>
      <Link
        to={`/entregador/${entrega.pedido_id}`}
        className="block rounded-doce-lg bg-white p-4 shadow-doce transition active:scale-[0.99]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-bold text-chocolate-500">#{entrega.numero}</p>
            <p className="truncate text-sm text-marrom-400">{entrega.cliente_nome}</p>
          </div>

          <span
            className={[
              'shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold',
              concluida
                ? 'bg-green-100 text-green-800'
                : entrega.saiu_em
                  ? 'bg-rosa-100 text-rosa-600'
                  : 'bg-creme-200 text-chocolate-500',
            ].join(' ')}
          >
            {ROTULO_STATUS_PEDIDO[entrega.status]}
          </span>
        </div>

        {endereco && (
          <p className="mt-2 text-sm leading-snug text-chocolate-500">
            📍 {endereco.logradouro}, {endereco.numero}
            {endereco.complemento ? ` — ${endereco.complemento}` : ''}
            <span className="block text-marrom-400">
              {endereco.bairro} · {endereco.cidade}/{endereco.uf}
            </span>
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-marrom-400">
          <span>{formatarData(entrega.data_desejada)}</span>
          <span>{entrega.janela_horario}</span>
          {/* O valor só existe aqui se o admin autorizou este entregador. */}
          {entrega.total != null && (
            <span className="font-semibold text-rosa-500">{formatarPreco(entrega.total)}</span>
          )}
        </div>
      </Link>
    </li>
  );
}
