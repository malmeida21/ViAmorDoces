import { useQuery } from '@tanstack/react-query';
import {
  buscarConfiguracoes,
  listarCategorias,
  listarProdutos,
  listarRecompensas,
  type FiltrosProduto,
} from '@/services/loja';

/**
 * Configurações públicas da loja.
 * Mudam raramente, então ficam bastante tempo em cache.
 */
export function useConfiguracoes() {
  return useQuery({
    queryKey: ['configuracoes'],
    queryFn: buscarConfiguracoes,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60,
  });
}

export function useCategorias() {
  return useQuery({
    queryKey: ['categorias'],
    queryFn: listarCategorias,
    staleTime: 1000 * 60 * 15,
  });
}

export function useProdutos(filtros: FiltrosProduto = {}) {
  return useQuery({
    queryKey: ['produtos', filtros],
    queryFn: () => listarProdutos(filtros),
    staleTime: 1000 * 60 * 5,
    placeholderData: (anterior) => anterior, // evita "piscar" ao trocar de página
  });
}

export function useRecompensas() {
  return useQuery({
    queryKey: ['recompensas'],
    queryFn: listarRecompensas,
    staleTime: 1000 * 60 * 30,
  });
}
