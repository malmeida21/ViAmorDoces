import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Review, ReviewReply } from '@/types/banco';

// Tipos estendidos para a UI
export interface AvaliacaoComRespostas extends Review {
  review_replies?: ReviewReply | null;
  profiles?: { nome_completo: string } | null;
  products?: { nome: string } | null;
  orders?: { numero: string } | null;
}

export function useAvaliacoes(
  filtros?: {
    perfil_id?: string;
    pedido_id?: string;
    produto_id?: string;
    apenas_pendentes?: boolean;
  },
  opcoes?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['avaliacoes', filtros],
    enabled: opcoes?.enabled,
    queryFn: async () => {
      let query = supabase
        .from('reviews')
        .select(
          `
          *,
          profiles:profile_id (nome_completo),
          products:produto_id (nome),
          orders:pedido_id (numero),
          review_replies!left (*)
        `
        )
        .order('criado_em', { ascending: false });

      // Filtros
      if (filtros?.perfil_id) {
        query = query.eq('profile_id', filtros.perfil_id);
      }
      if (filtros?.pedido_id) {
        query = query.eq('pedido_id', filtros.pedido_id);
      }
      if (filtros?.produto_id) {
        query = query.eq('produto_id', filtros.produto_id);
      }

      // O cliente pode acompanhar as próprias avaliações enquanto aguardam
      // moderação; a vitrine pública continua restrita às aprovadas.
      if (!filtros?.apenas_pendentes && !filtros?.perfil_id) {
        query = query.eq('oculta', false).eq('aprovada', true);
      }

      const { data, error } = await query;

      if (error) {
        throw new Error(error.message);
      }

      return data as AvaliacaoComRespostas[];
    },
  });
}

export function useCriarAvaliacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dados: {
      perfil_id: string;
      pedido_id: string;
      produto_id?: string;
      nota: number;
      nota_atendimento?: number;
      comentario?: string;
    }) => {
      const { data, error } = await supabase
        .from('reviews')
        .insert([
          {
            profile_id: dados.perfil_id,
            pedido_id: dados.pedido_id,
            produto_id: dados.produto_id || null,
            nota: dados.nota,
            nota_atendimento: dados.nota_atendimento || null,
            comentario: dados.comentario || null,
            aprovada: false,
            oculta: false,
          },
        ])
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error('Você já avaliou este item.');
        }
        throw new Error(error.message || 'Erro ao criar avaliação');
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['avaliacoes'] });
    },
  });
}

export function useAvaliacoesEntrega(pedidoId?: string) {
  return useQuery({
    queryKey: ['avaliacoes-entrega', pedidoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('delivery_reviews')
        .select('id,profile_id,pedido_id,entregador_id,nota,comentario,aprovada,oculta,criado_em')
        .eq('pedido_id', pedidoId!);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    enabled: Boolean(pedidoId),
  });
}

export function useCriarAvaliacaoEntrega() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (dados: { perfil_id: string; pedido_id: string; entregador_id: string; nota: number; comentario?: string }) => {
      const { data, error } = await supabase
        .from('delivery_reviews')
        .insert({
          profile_id: dados.perfil_id,
          pedido_id: dados.pedido_id,
          entregador_id: dados.entregador_id,
          nota: dados.nota,
          comentario: dados.comentario || null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message || 'Erro ao avaliar a entrega.');
      return data;
    },
    onSuccess: (_, dados) => {
      queryClient.invalidateQueries({ queryKey: ['avaliacoes-entrega', dados.pedido_id] });
    },
  });
}

export function useResponderAvaliacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dados: {
      avaliacao_id: string;
      resposta: string;
      autor_id?: string;
    }) => {
      const { data, error } = await supabase
        .from('review_replies')
        .upsert(
          [
            {
              review_id: dados.avaliacao_id,
              resposta: dados.resposta,
              autor_id: dados.autor_id,
            },
          ],
          { onConflict: 'review_id' }
        )
        .select()
        .single();

      if (error) {
        throw new Error(error.message || 'Erro ao responder avaliação');
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['avaliacoes'] });
    },
  });
}

export function useModeradorAvaliacoes(apenas_pendentes = false) {
  return useQuery({
    queryKey: ['avaliacoes-admin', apenas_pendentes],
    queryFn: async () => {
      let query = supabase
        .from('reviews')
        .select(
          `
          *,
          profiles:profile_id (nome_completo),
          products:produto_id (nome),
          orders:pedido_id (numero),
          review_replies!left (*)
        `
        )
        .order('criado_em', { ascending: false });

      if (apenas_pendentes) {
        query = query.eq('oculta', false).eq('aprovada', false);
      }

      const { data, error } = await query;

      if (error) {
        throw new Error(error.message);
      }

      return data as AvaliacaoComRespostas[];
    },
  });
}

export function useAprovarAvaliacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (avaliacao_id: string) => {
      const { data, error } = await supabase
        .from('reviews')
        .update({ aprovada: true, oculta: false })
        .eq('id', avaliacao_id)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['avaliacoes'] });
      queryClient.invalidateQueries({ queryKey: ['avaliacoes-admin'] });
    },
  });
}

export function useRejeitarAvaliacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (avaliacao_id: string) => {
      const { data, error } = await supabase
        .from('reviews')
        .update({ oculta: true })
        .eq('id', avaliacao_id)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['avaliacoes'] });
      queryClient.invalidateQueries({ queryKey: ['avaliacoes-admin'] });
    },
  });
}
