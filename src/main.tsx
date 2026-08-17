import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/AuthContext';
import { LimiteDeErro, TelaDeFalha } from '@/components/TelaDeFalha';
import { erroConfiguracao, usandoChaveIndevida } from '@/lib/ambiente';
import { rotas } from '@/rotas';
import '@/styles/index.css';

const clienteQuery = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: (falhas, erro) => {
        // Não insiste quando o problema é permissão ou dado inexistente.
        const codigo = (erro as { code?: string })?.code;
        if (codigo === '42501' || codigo === 'PGRST301') return false;
        return falhas < 2;
      },
      refetchOnWindowFocus: false,
    },
  },
});

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Elemento #root não encontrado.');

const root = createRoot(raiz);

if (usandoChaveIndevida) {
  // Uma service role key no navegador ignora TODO o RLS. Melhor não subir.
  root.render(
    <TelaDeFalha
      titulo="Chave incorreta detectada"
      descricao="A VITE_SUPABASE_ANON_KEY parece ser uma chave secreta (service role). Ela ignora todas as regras de segurança do banco e nunca deve ir para o navegador."
      itens={['Use a chave pública: Project Settings → API Keys → publishable / anon key.']}
    />,
  );
} else if (erroConfiguracao) {
  // Sem configuração não há o que carregar — mas o usuário precisa saber por quê.
  root.render(
    <TelaDeFalha
      titulo="Configuração pendente"
      descricao="A aplicação ainda não sabe conversar com o Supabase. Crie o arquivo .env.local na raiz do projeto (copiando o .env.example) e reinicie o servidor com npm run dev."
      itens={erroConfiguracao}
      detalhe={'cp .env.example .env.local'}
    />,
  );
} else {
  root.render(
    <StrictMode>
      <LimiteDeErro>
        <QueryClientProvider client={clienteQuery}>
          <AuthProvider>
            <RouterProvider router={rotas} />
          </AuthProvider>
        </QueryClientProvider>
      </LimiteDeErro>
    </StrictMode>,
  );
}
