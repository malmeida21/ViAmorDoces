/**
 * Leitura das variáveis de ambiente.
 *
 * Só existem chaves PÚBLICAS aqui. Qualquer segredo (service role, token do
 * Mercado Pago) vive exclusivamente nas Edge Functions — se aparecer neste
 * arquivo, vaza no bundle do navegador.
 */
import { z } from 'zod';

const esquema = z.object({
  VITE_SUPABASE_URL: z.string().url('VITE_SUPABASE_URL precisa ser uma URL válida.'),
  VITE_SUPABASE_ANON_KEY: z.string().min(20, 'VITE_SUPABASE_ANON_KEY ausente.'),
  VITE_SITE_URL: z.string().url().optional(),
  VITE_WHATSAPP: z.string().optional(),
  VITE_INSTAGRAM: z.string().optional(),
});

const resultado = esquema.safeParse(import.meta.env);

if (!resultado.success) {
  const problemas = resultado.error.issues.map((i) => `  • ${i.message}`).join('\n');
  throw new Error(
    `Configuração inválida. Copie o .env.example para .env.local e preencha:\n${problemas}`,
  );
}

const env = resultado.data;

export const ambiente = {
  supabaseUrl: env.VITE_SUPABASE_URL,
  supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY,
  siteUrl: env.VITE_SITE_URL ?? window.location.origin,
  whatsapp: env.VITE_WHATSAPP ?? '',
  instagram: env.VITE_INSTAGRAM ?? 'https://www.instagram.com/viamordoces',
} as const;

/** Detecta se a chave publicável foi trocada por engano pela service role. */
if (ambiente.supabaseAnonKey.includes('service_role')) {
  throw new Error(
    'VITE_SUPABASE_ANON_KEY parece conter uma service role key. Nunca use a service role no frontend.',
  );
}
