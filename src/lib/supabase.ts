import { createClient } from '@supabase/supabase-js';
import { ambiente } from './ambiente';

/**
 * Cliente único do Supabase.
 *
 * Ele carrega apenas a anon key: toda autorização é decidida pelas políticas
 * RLS no banco, com base no JWT da sessão. Uma consulta que "não deveria"
 * retornar dados simplesmente volta vazia.
 */
export const supabase = createClient(ambiente.supabaseUrl, ambiente.supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce', // PKCE evita interceptação do código de autorização
    storageKey: 'viamordoces.auth',
  },
  global: {
    headers: { 'x-aplicacao': 'vi-amor-doces' },
  },
  db: { schema: 'public' },
});

/**
 * Traduz o erro técnico do Postgres/Supabase para algo que o cliente entenda.
 * Mensagens cruas (constraint, coluna, SQLSTATE) nunca chegam à tela.
 */
export function mensagemDeErro(erro: unknown): string {
  if (!erro) return 'Algo deu errado. Tente novamente.';

  const e = erro as { message?: string; code?: string; details?: string };
  const bruto = e.message ?? '';

  // Erros que nós mesmos levantamos nas funções já vêm em português.
  const nossos = [
    'CPF',
    'Telefone',
    'Estoque',
    'cupom',
    'Cupom',
    'pontos',
    'pedido',
    'Pedido',
    'data',
    'endereço',
    'Endereço',
    'permissão',
    'produto',
    'avaliar',
    'pagamento',
  ];
  if (nossos.some((termo) => bruto.includes(termo))) {
    return bruto;
  }

  switch (e.code) {
    case '23505':
      if (bruto.includes('cpf')) return 'Este CPF já está cadastrado.';
      if (bruto.includes('telefone')) return 'Este telefone já está cadastrado.';
      if (bruto.includes('email')) return 'Este e-mail já está cadastrado.';
      return 'Este registro já existe.';
    case '23514':
      return 'Alguns dados não estão no formato esperado. Confira e tente de novo.';
    case '23503':
      return 'Não foi possível concluir: o item referenciado não existe mais.';
    case '42501':
      return 'Você não tem permissão para esta ação.';
    case 'PGRST301':
      return 'Sua sessão expirou. Entre novamente.';
    case 'PGRST205':
      // Tabela inexistente = migrations não aplicadas. Só acontece em setup.
      return import.meta.env.DEV
        ? 'O banco ainda não tem as tabelas. Rode as migrations (veja o README) e recarregue.'
        : 'Estamos em manutenção. Tente novamente em instantes.';
    default:
      break;
  }

  // Mensagens do Supabase Auth.
  const auth: Record<string, string> = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'Email not confirmed': 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.',
    'User already registered': 'Já existe uma conta com este e-mail.',
    'Password should be at least 6 characters': 'A senha precisa ter ao menos 6 caracteres.',
    'Email rate limit exceeded': 'Muitas tentativas. Aguarde alguns minutos.',
    'For security purposes, you can only request this after 60 seconds':
      'Aguarde um minutinho antes de tentar de novo.',
  };
  if (auth[bruto]) return auth[bruto];

  if (bruto.includes('Failed to fetch') || bruto.includes('NetworkError')) {
    return 'Não conseguimos conectar. Verifique sua internet.';
  }

  return 'Algo deu errado. Tente novamente em instantes.';
}
