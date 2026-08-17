/**
 * Leitura das variáveis de ambiente.
 *
 * Só existem chaves PÚBLICAS aqui. Qualquer segredo (service role, token do
 * Mercado Pago) vive exclusivamente nas Edge Functions — se aparecer neste
 * arquivo, vaza no bundle do navegador.
 *
 * Importante: este módulo NÃO lança exceção. Se lançasse durante o import, o
 * React nem chegaria a montar e o resultado seria uma tela branca sem
 * explicação. Em vez disso, exportamos `erroConfiguracao` e deixamos o
 * `main.tsx` mostrar uma tela dizendo exatamente o que falta.
 */
import { z } from 'zod';

const esquema = z.object({
  VITE_SUPABASE_URL: z
    .string({ required_error: 'VITE_SUPABASE_URL não foi definida.' })
    .url('VITE_SUPABASE_URL precisa ser uma URL válida (ex.: https://xxxx.supabase.co).'),
  VITE_SUPABASE_ANON_KEY: z
    .string({ required_error: 'VITE_SUPABASE_ANON_KEY não foi definida.' })
    .min(20, 'VITE_SUPABASE_ANON_KEY parece incompleta.'),
  VITE_SITE_URL: z.string().url().optional(),
  VITE_WHATSAPP: z.string().optional(),
  VITE_INSTAGRAM: z.string().optional(),
});

const resultado = esquema.safeParse(import.meta.env);

/** Lista de problemas encontrados, ou `null` quando está tudo certo. */
export const erroConfiguracao: string[] | null = resultado.success
  ? null
  : resultado.error.issues.map((i) => i.message);

const dados = resultado.success ? resultado.data : null;

export const ambiente = {
  // Placeholders sintáticamente válidos evitam que o `createClient` estoure
  // antes de a tela de erro aparecer. Sem configuração, nada é chamado mesmo.
  supabaseUrl: dados?.VITE_SUPABASE_URL ?? 'https://configuracao-ausente.supabase.co',
  supabaseAnonKey: dados?.VITE_SUPABASE_ANON_KEY ?? 'configuracao-ausente',
  siteUrl: dados?.VITE_SITE_URL ?? window.location.origin,
  whatsapp: dados?.VITE_WHATSAPP ?? '',
  instagram: dados?.VITE_INSTAGRAM ?? 'https://www.instagram.com/viamordoces',
} as const;

/**
 * Trava de segurança: a service role key ignora RLS por completo. Se ela for
 * colada no lugar da chave pública, derrubamos a aplicação de propósito — é
 * muito pior deixar rodando.
 */
export const usandoChaveIndevida =
  ambiente.supabaseAnonKey.includes('service_role') ||
  ambiente.supabaseAnonKey.startsWith('sb_secret_');
