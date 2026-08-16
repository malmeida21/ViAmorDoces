import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/AuthContext';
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

createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={clienteQuery}>
      <AuthProvider>
        <RouterProvider router={rotas} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
