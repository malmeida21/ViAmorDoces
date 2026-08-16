/**
 * Acesso aos dados do catálogo e da loja.
 *
 * Toda query fica isolada aqui — componentes nunca falam SQL/PostgREST direto.
 * Isso mantém as colunas selecionadas sob controle (nada de `select('*')` em
 * tabela com dado pessoal) e facilita trocar o backend no futuro.
 */
import { supabase } from '@/lib/supabase';
import type {
  Avaliacao,
  Categoria,
  ConfiguracoesPublicas,
  Produto,
  RecompensaFidelidade,
} from '@/types/banco';

const CAMPOS_PRODUTO = `
  id, categoria_id, nome, slug, descricao, descricao_curta,
  preco, preco_promocional, peso_gramas, tamanho, unidade,
  tempo_preparo_horas, controla_estoque, aceita_encomenda,
  aceita_pagamento_entrega, exige_pagamento_antecipado,
  destaque, ativo, ordem, eh_demonstracao, nota_media, total_avaliacoes,
  categoria:categories ( id, nome, slug, descricao, imagem_url, icone, ordem, ativa ),
  imagens:product_images ( id, produto_id, url, alt, ordem, principal )
`;

export async function buscarConfiguracoes(): Promise<ConfiguracoesPublicas | null> {
  const { data, error } = await supabase
    .from('configuracoes_publicas')
    .select('*')
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function listarCategorias(): Promise<Categoria[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, nome, slug, descricao, imagem_url, icone, ordem, ativa')
    .eq('ativa', true)
    .order('ordem')
    .order('nome');

  if (error) throw error;
  return data ?? [];
}

export interface FiltrosProduto {
  categoriaSlug?: string;
  busca?: string;
  ordenacao?: 'relevancia' | 'preco-asc' | 'preco-desc' | 'nota' | 'novidades';
  somenteDestaque?: boolean;
  pagina?: number;
  porPagina?: number;
}

export async function listarProdutos(
  filtros: FiltrosProduto = {},
): Promise<{ produtos: Produto[]; total: number }> {
  const { pagina = 1, porPagina = 12 } = filtros;

  let query = supabase
    .from('products')
    .select(CAMPOS_PRODUTO, { count: 'exact' })
    .eq('ativo', true);

  if (filtros.categoriaSlug) {
    // Resolve o slug para o id: filtrar por relação exigiria um join custoso.
    const { data: categoria } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', filtros.categoriaSlug)
      .maybeSingle();

    if (!categoria) return { produtos: [], total: 0 };
    query = query.eq('categoria_id', categoria.id);
  }

  if (filtros.busca?.trim()) {
    // `escaparBusca` evita que vírgulas e parênteses do usuário quebrem o filtro.
    const termo = escaparBusca(filtros.busca.trim());
    query = query.or(`nome.ilike.%${termo}%,descricao_curta.ilike.%${termo}%`);
  }

  if (filtros.somenteDestaque) {
    query = query.eq('destaque', true);
  }

  switch (filtros.ordenacao) {
    case 'preco-asc':
      query = query.order('preco', { ascending: true });
      break;
    case 'preco-desc':
      query = query.order('preco', { ascending: false });
      break;
    case 'nota':
      query = query.order('nota_media', { ascending: false });
      break;
    case 'novidades':
      query = query.order('criado_em', { ascending: false });
      break;
    default:
      query = query.order('ordem').order('nome');
  }

  const de = (pagina - 1) * porPagina;
  const { data, error, count } = await query.range(de, de + porPagina - 1);

  if (error) throw error;
  return { produtos: (data as unknown as Produto[]) ?? [], total: count ?? 0 };
}

export async function buscarProdutoPorSlug(slug: string): Promise<Produto | null> {
  const { data, error } = await supabase
    .from('products')
    .select(CAMPOS_PRODUTO)
    .eq('slug', slug)
    .eq('ativo', true)
    .maybeSingle();

  if (error) throw error;
  return data as unknown as Produto | null;
}

export async function listarAvaliacoesDoProduto(produtoId: string): Promise<Avaliacao[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('id, profile_id, pedido_id, produto_id, nota, comentario, criado_em')
    .eq('produto_id', produtoId)
    .eq('aprovada', true)
    .eq('oculta', false)
    .order('criado_em', { ascending: false })
    .limit(30);

  if (error) throw error;
  return data ?? [];
}

export async function listarRecompensas(): Promise<RecompensaFidelidade[]> {
  const { data, error } = await supabase
    .from('loyalty_rewards')
    .select('id, nome, pontos, valor_desconto, ativo, ordem')
    .eq('ativo', true)
    .order('pontos');

  if (error) throw error;
  return data ?? [];
}

/** Disponibilidade sem revelar a quantidade em estoque. */
export async function verificarDisponibilidade(produtoIds: string[]): Promise<Set<string>> {
  if (produtoIds.length === 0) return new Set();

  const { data, error } = await supabase
    .from('produtos_disponibilidade')
    .select('produto_id, disponivel')
    .in('produto_id', produtoIds);

  if (error) throw error;
  return new Set((data ?? []).filter((d) => d.disponivel).map((d) => d.produto_id));
}

/** Escapa os caracteres que o PostgREST usa como separadores em `or(...)`. */
function escaparBusca(termo: string): string {
  return termo.replace(/[,()\\]/g, ' ').replace(/%/g, '');
}

/** Preço que vale agora (promocional quando existir). */
export function precoEfetivo(produto: Produto): number {
  return produto.preco_promocional ?? produto.preco;
}

/** Imagem principal do produto, ou a primeira disponível. */
export function imagemPrincipal(produto: Produto): { url: string; alt: string } | null {
  const imagens = produto.imagens ?? [];
  if (imagens.length === 0) return null;

  const principal = imagens.find((i) => i.principal) ?? imagens[0]!;
  return { url: principal.url, alt: principal.alt ?? produto.nome };
}
