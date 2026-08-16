import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '@/lib/supabase';
import { precoEfetivo } from '@/services/loja';
import type { ItemCarrinho, Produto } from '@/types/banco';

/**
 * Carrinho.
 *
 * Visitante: fica no localStorage, para não perder o que montou.
 * Autenticado: sincroniza com `carts`/`cart_items`, então o cliente reencontra
 * o carrinho em outro aparelho. Ao entrar, o carrinho local é mesclado ao do
 * banco em vez de sobrescrevê-lo.
 *
 * Os preços guardados aqui servem só para exibir o total estimado. O valor que
 * vale é o que `criar_pedido` recalcula no servidor.
 */
interface EstadoCarrinho {
  itens: ItemCarrinho[];
  sincronizando: boolean;

  adicionar: (produto: Produto, quantidade?: number, observacao?: string | null) => void;
  remover: (produtoId: string, observacao?: string | null) => void;
  alterarQuantidade: (produtoId: string, quantidade: number, observacao?: string | null) => void;
  alterarObservacao: (produtoId: string, anterior: string | null, nova: string | null) => void;
  limpar: () => void;

  subtotal: () => number;
  totalItens: () => number;

  sincronizarComBanco: (usuarioId: string) => Promise<void>;
  persistirNoBanco: () => Promise<void>;
}

/** Duas linhas são o mesmo item quando produto E observação batem. */
function mesmaLinha(item: ItemCarrinho, produtoId: string, observacao?: string | null): boolean {
  return item.produto_id === produtoId && (item.observacao ?? '') === (observacao ?? '');
}

export const useCarrinho = create<EstadoCarrinho>()(
  persist(
    (set, get) => ({
      itens: [],
      sincronizando: false,

      adicionar: (produto, quantidade = 1, observacao = null) => {
        set((estado) => {
          const existente = estado.itens.find((i) => mesmaLinha(i, produto.id, observacao));

          if (existente) {
            return {
              itens: estado.itens.map((i) =>
                mesmaLinha(i, produto.id, observacao)
                  ? { ...i, quantidade: Math.min(i.quantidade + quantidade, 999) }
                  : i,
              ),
            };
          }

          return {
            itens: [
              ...estado.itens,
              { produto_id: produto.id, quantidade, observacao, produto },
            ],
          };
        });

        void get().persistirNoBanco();
      },

      remover: (produtoId, observacao = null) => {
        set((estado) => ({
          itens: estado.itens.filter((i) => !mesmaLinha(i, produtoId, observacao)),
        }));
        void get().persistirNoBanco();
      },

      alterarQuantidade: (produtoId, quantidade, observacao = null) => {
        if (quantidade < 1) {
          get().remover(produtoId, observacao);
          return;
        }

        set((estado) => ({
          itens: estado.itens.map((i) =>
            mesmaLinha(i, produtoId, observacao)
              ? { ...i, quantidade: Math.min(quantidade, 999) }
              : i,
          ),
        }));
        void get().persistirNoBanco();
      },

      alterarObservacao: (produtoId, anterior, nova) => {
        set((estado) => ({
          itens: estado.itens.map((i) =>
            mesmaLinha(i, produtoId, anterior) ? { ...i, observacao: nova } : i,
          ),
        }));
        void get().persistirNoBanco();
      },

      limpar: () => {
        set({ itens: [] });
        void get().persistirNoBanco();
      },

      subtotal: () =>
        get().itens.reduce((soma, i) => soma + precoEfetivo(i.produto) * i.quantidade, 0),

      totalItens: () => get().itens.reduce((soma, i) => soma + i.quantidade, 0),

      /**
       * Persiste no banco quando há sessão, sem travar a interface. Uma falha
       * aqui não interrompe a compra: o carrinho local continua valendo.
       */
      persistirNoBanco: async () => {
        const { data } = await supabase.auth.getSession();
        const usuarioId = data.session?.user.id;
        if (!usuarioId) return;

        try {
          const { data: carrinho } = await supabase
            .from('carts')
            .upsert({ profile_id: usuarioId }, { onConflict: 'profile_id' })
            .select('id')
            .single();

          if (carrinho) await gravarItens(carrinho.id, get().itens);
        } catch {
          // Silencioso de propósito: o carrinho local é a fonte imediata.
        }
      },

      /**
       * Mescla o carrinho local com o do banco no momento do login.
       * Em caso de conflito, prevalece a maior quantidade — assumimos que o
       * cliente quis somar, não perder o que já tinha escolhido.
       */
      sincronizarComBanco: async (usuarioId: string) => {
        set({ sincronizando: true });

        try {
          const { data: carrinho } = await supabase
            .from('carts')
            .upsert({ profile_id: usuarioId }, { onConflict: 'profile_id' })
            .select('id')
            .single();

          if (!carrinho) return;

          const { data: itensBanco } = await supabase
            .from('cart_items')
            .select(
              'produto_id, quantidade, observacao, produto:products(id, nome, slug, preco, preco_promocional, unidade, ativo, descricao_curta, nota_media, total_avaliacoes, imagens:product_images(id, produto_id, url, alt, ordem, principal))',
            )
            .eq('cart_id', carrinho.id);

          const locais = get().itens;
          const mesclados: ItemCarrinho[] = [];

          for (const linha of (itensBanco ?? []) as unknown as ItemCarrinho[]) {
            if (!linha.produto) continue;
            const local = locais.find((i) =>
              mesmaLinha(i, linha.produto_id, linha.observacao),
            );
            mesclados.push({
              ...linha,
              quantidade: Math.max(linha.quantidade, local?.quantidade ?? 0),
            });
          }

          for (const local of locais) {
            const jaTem = mesclados.some((i) =>
              mesmaLinha(i, local.produto_id, local.observacao),
            );
            if (!jaTem) mesclados.push(local);
          }

          set({ itens: mesclados });
          await gravarItens(carrinho.id, mesclados);
        } finally {
          set({ sincronizando: false });
        }
      },
    }),
    {
      name: 'viamordoces.carrinho',
      // Só o essencial é persistido; o flag de sincronização é efêmero.
      partialize: (estado) => ({ itens: estado.itens }),
      version: 1,
    },
  ),
);

/** Reescreve os itens do carrinho no banco. */
async function gravarItens(cartId: string, itens: ItemCarrinho[]) {
  await supabase.from('cart_items').delete().eq('cart_id', cartId);

  if (itens.length === 0) return;

  await supabase.from('cart_items').insert(
    itens.map((i) => ({
      cart_id: cartId,
      produto_id: i.produto_id,
      quantidade: i.quantidade,
      observacao: i.observacao ?? null,
    })),
  );
}

