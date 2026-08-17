import { useQuery } from '@tanstack/react-query';
import { CardProduto } from '@/components/CardProduto';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { supabase } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';
import type { Produto } from '@/types/banco';

export default function MeusFavoritos() {
  useSeo({ titulo: 'Meus favoritos — Vi amor doces', naoIndexar: true });

  const { data, isLoading } = useQuery({
    queryKey: ['favoritos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('favorites')
        .select(
          'produto:products(id, nome, slug, descricao_curta, preco, preco_promocional, unidade, ativo, eh_demonstracao, nota_media, total_avaliacoes, imagens:product_images(id, produto_id, url, alt, ordem, principal))',
        )
        .order('criado_em', { ascending: false });

      if (error) throw error;
      return (data ?? [])
        .map((f) => f.produto as unknown as Produto)
        .filter((p): p is Produto => Boolean(p));
    },
  });

  if (isLoading) return <Carregando />;

  if (!data?.length) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16">
        <EstadoVazio
          icone="coracao"
          titulo="Nenhum favorito ainda"
          descricao="Toque no coração dos doces que você amar e eles ficam guardadinhos aqui."
          acao={{ rotulo: 'Ver produtos', para: '/produtos' }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script mb-6 text-4xl text-chocolate-500 sm:text-5xl">Meus favoritos</h1>
      <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
        {data.map((produto) => (
          <CardProduto key={produto.id} produto={produto} />
        ))}
      </div>
    </div>
  );
}
