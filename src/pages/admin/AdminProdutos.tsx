import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Icone } from '@/components/Icone';
import { Carregando } from '@/components/ui/Estados';
import { supabase } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';
import { listarProdutos } from '@/services/loja';
import { formatarPreco } from '@/utils/formato';

export default function AdminProdutos() {
  const cliente = useQueryClient();
  useSeo({ titulo: 'Produtos — Painel Vi amor doces', naoIndexar: true });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-produtos'],
    queryFn: () => listarProdutos({ porPagina: 100 }),
  });

  async function alternarAtivo(id: string, ativo: boolean) {
    const { error } = await supabase.from('products').update({ ativo: !ativo }).eq('id', id);
    if (error) throw error;
    await cliente.invalidateQueries({ queryKey: ['admin-produtos'] });
    await cliente.invalidateQueries({ queryKey: ['produtos'] });
  }

  async function alternarDestaque(id: string, destaque: boolean) {
    const { error } = await supabase.from('products').update({ destaque: !destaque }).eq('id', id);
    if (error) throw error;
    await cliente.invalidateQueries({ queryKey: ['admin-produtos'] });
    await cliente.invalidateQueries({ queryKey: ['produtos'] });
  }

  if (isLoading) return <Carregando />;

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Produtos</h1>
      <p className="mt-1 text-sm text-marrom-400">
        {data?.total ?? 0} produtos no catálogo
      </p>

      <ul className="mt-6 space-y-2">
        {(data?.produtos ?? []).map((p) => (
          <li
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-doce-lg bg-white p-4 shadow-doce"
          >
            <div className="min-w-0">
              <p className="font-semibold text-chocolate-500">
                {p.nome}
              </p>
              <p className="text-sm text-marrom-400">
                {formatarPreco(p.preco_promocional ?? p.preco)} · {p.categoria?.nome ?? 'Sem categoria'}
              </p>
            </div>

            <div className="flex gap-2">
              <Botao
                tamanho="pequeno"
                variante={p.destaque ? 'primario' : 'contorno'}
                onClick={() => alternarDestaque(p.id, p.destaque)}
              >
                <>
                  <Icone nome="estrela" className="size-4" />
                  {p.destaque ? 'Destaque' : 'Destacar'}
                </>
              </Botao>
              <Botao
                tamanho="pequeno"
                variante={p.ativo ? 'secundario' : 'fantasma'}
                onClick={() => alternarAtivo(p.id, p.ativo)}
              >
                {p.ativo ? 'Ativo' : 'Inativo'}
              </Botao>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
