import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { useSeo } from '@/hooks/useSeo';
import { listarMeusEnderecos, removerEndereco } from '@/services/pedidos';
import { mascararCep } from '@/utils/documentos';

export default function MeusEnderecos() {
  const cliente = useQueryClient();
  useSeo({ titulo: 'Meus endereços — Vi amor doces', naoIndexar: true });

  const { data, isLoading } = useQuery({
    queryKey: ['enderecos'],
    queryFn: listarMeusEnderecos,
  });

  async function remover(id: string) {
    if (!confirm('Remover este endereço?')) return;
    await removerEndereco(id);
    await cliente.invalidateQueries({ queryKey: ['enderecos'] });
  }

  if (isLoading) return <Carregando />;

  return (
    <div className="mx-auto max-w-2xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script mb-6 text-4xl text-chocolate-500 sm:text-5xl">Meus endereços</h1>

      {!data?.length ? (
        <EstadoVazio
          icone="local"
          titulo="Nenhum endereço cadastrado"
          descricao="Você pode cadastrar um endereço na hora de finalizar o pedido."
          acao={{ rotulo: 'Ver produtos', para: '/produtos' }}
        />
      ) : (
        <ul className="space-y-3">
          {data.map((e) => (
            <li key={e.id} className="rounded-doce-lg bg-white p-4 shadow-doce">
              <div className="flex items-start justify-between gap-3">
                <div>
                  {e.principal && (
                    <span className="mb-1 inline-block rounded-full bg-rosa-100 px-2 py-0.5 text-xs font-semibold text-rosa-600">
                      Principal
                    </span>
                  )}
                  <p className="font-medium text-chocolate-500">
                    {e.logradouro}, {e.numero}
                    {e.complemento ? ` — ${e.complemento}` : ''}
                  </p>
                  <p className="text-sm text-marrom-400">
                    {e.bairro} · {e.cidade}/{e.uf} · CEP {mascararCep(e.cep)}
                  </p>
                  {e.referencia && (
                    <p className="mt-1 text-xs text-marrom-400">Referência: {e.referencia}</p>
                  )}
                </div>

                <Botao variante="fantasma" tamanho="pequeno" onClick={() => remover(e.id)}>
                  Remover
                </Botao>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
