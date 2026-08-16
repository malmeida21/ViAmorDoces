import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth/useAuth';
import { useSeo } from '@/hooks/useSeo';
import { ocultarCpf, mascararTelefone } from '@/utils/documentos';
import { formatarData } from '@/utils/formato';

const ATALHOS = [
  { para: '/minha-conta/pedidos', icone: '📦', titulo: 'Meus pedidos', texto: 'Acompanhe suas encomendas' },
  { para: '/minha-conta/favoritos', icone: '💗', titulo: 'Meus favoritos', texto: 'Os doces que você amou' },
  { para: '/minha-conta/pontos', icone: '⭐', titulo: 'Meus pontos', texto: 'Saldo e benefícios' },
  { para: '/minha-conta/enderecos', icone: '📍', titulo: 'Meus endereços', texto: 'Onde entregamos' },
];

export default function MinhaConta() {
  const { perfil } = useAuth();
  useSeo({ titulo: 'Minha conta — Vi amor doces', naoIndexar: true });

  const { data: pontos } = useQuery({
    queryKey: ['meus-pontos'],
    queryFn: async () => {
      const { data } = await supabase
        .from('loyalty_accounts')
        .select('saldo, total_ganho, total_gasto')
        .maybeSingle();
      return data;
    },
  });

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Minha conta</h1>
      <p className="mt-1 text-marrom-400">Olá, {perfil?.nome_completo}! ❤️</p>

      {pontos && (
        <div className="mt-6 rounded-doce-lg bg-rosa-200 p-5">
          <p className="text-sm text-chocolate-500">Seu saldo de pontos</p>
          <p className="text-4xl font-bold text-chocolate-500">{pontos.saldo}</p>
          <Link
            to="/minha-conta/pontos"
            className="mt-2 inline-block text-sm font-semibold text-rosa-600 hover:underline"
          >
            Ver benefícios disponíveis →
          </Link>
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {ATALHOS.map((a) => (
          <Link
            key={a.para}
            to={a.para}
            className="flex items-center gap-3 rounded-doce-lg bg-white p-4 shadow-doce transition hover:shadow-doce-lg"
          >
            <span className="text-2xl" aria-hidden="true">{a.icone}</span>
            <span>
              <span className="block font-semibold text-chocolate-500">{a.titulo}</span>
              <span className="block text-xs text-marrom-400">{a.texto}</span>
            </span>
          </Link>
        ))}
      </div>

      <section className="mt-6 rounded-doce-lg bg-white p-5 shadow-doce">
        <h2 className="mb-4 font-semibold text-chocolate-500">Meus dados</h2>

        <dl className="space-y-2.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-marrom-400">Nome</dt>
            <dd className="text-right font-medium">{perfil?.nome_completo}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-marrom-400">CPF</dt>
            {/* Nunca exibimos o CPF completo, nem para o próprio dono. */}
            <dd className="text-right font-medium">{ocultarCpf(perfil?.cpf ?? '')}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-marrom-400">Telefone</dt>
            <dd className="text-right font-medium">{mascararTelefone(perfil?.telefone ?? '')}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-marrom-400">E-mail</dt>
            <dd className="truncate text-right font-medium">{perfil?.email}</dd>
          </div>
          {perfil?.data_nascimento && (
            <div className="flex justify-between gap-4">
              <dt className="text-marrom-400">Aniversário</dt>
              <dd className="text-right font-medium">{formatarData(perfil.data_nascimento)} 🎂</dd>
            </div>
          )}
        </dl>
      </section>
    </div>
  );
}
