import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Pedido } from '@/types/banco';

export function usePedidosPorCliente(perfil_id?: string) {
  return useQuery({
    queryKey: ['pedidos', perfil_id],
    queryFn: async () => {
      let query = supabase
        .from('orders')
        .select(
          `id, numero, profile_id, status, status_pagamento, metodo_pagamento,
           preferencia_entrega, tipo_entrega, endereco_snapshot, data_desejada,
           janela_horario, subtotal, desconto, desconto_pontos, taxa_entrega, total,
           pontos_resgatados, pontos_gerados, observacoes, criado_em,
           itens:order_items ( id, pedido_id, produto_id, nome_produto,
                               preco_unitario, quantidade, subtotal, observacao ),
           entrega:deliveries ( id, entregador_id,
             entregador:delivery_drivers ( id, profile:profiles ( nome_completo ) ) )`
        )
        .order('criado_em', { ascending: false });

      if (perfil_id) {
        query = query.eq('profile_id', perfil_id);
      }

      const { data, error } = await query;

      if (error) throw new Error(error.message);
      return (data as unknown as Pedido[]) ?? [];
    },
    enabled: !!perfil_id,
  });
}

export function usePedido(pedido_id: string) {
  return useQuery({
    queryKey: ['pedido', pedido_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(
          `id, numero, profile_id, status, status_pagamento, metodo_pagamento,
           preferencia_entrega, tipo_entrega, endereco_snapshot, data_desejada,
           janela_horario, subtotal, desconto, desconto_pontos, taxa_entrega, total,
           pontos_resgatados, pontos_gerados, observacoes, criado_em,
           itens:order_items ( id, pedido_id, produto_id, nome_produto,
                               preco_unitario, quantidade, subtotal, observacao ),
           entrega:deliveries ( id, entregador_id,
             entregador:delivery_drivers ( id, profile:profiles ( nome_completo ) ) )`
        )
        .eq('id', pedido_id)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data as unknown as Pedido | null;
    },
    enabled: !!pedido_id,
  });
}
