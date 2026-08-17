import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Carregando } from '@/components/ui/Estados';
import { Icone, type NomeIcone } from '@/components/Icone';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth/useAuth';
import { useSeo } from '@/hooks/useSeo';
import { formatarPreco } from '@/utils/formato';

/**
 * Dashboard.
 *
 * As consultas passam pelas mesmas políticas RLS de sempre: quem não é equipe
 * simplesmente não recebe linha nenhuma, então não há painel "vazando" número.
 */
export default function PainelAdmin() {
  const { ehAdmin } = useAuth();
  useSeo({ titulo: 'Painel — Vi amor doces', naoIndexar: true });

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const hoje = new Date().toISOString().slice(0, 10);
      const inicioMes = `${hoje.slice(0, 7)}-01`;

      const [doDia, doMes, pendentes, producao, clientes] = await Promise.all([
        supabase.from('orders').select('total').gte('criado_em', hoje).neq('status', 'CANCELLED'),
        supabase.from('orders').select('total').gte('criado_em', inicioMes).neq('status', 'CANCELLED'),
        supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'RECEIVED'),
        supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ['CONFIRMED', 'PREPARING']),
        supabase.from('customers').select('id', { count: 'exact', head: true }),
      ]);

      const somar = (linhas: { total: number }[] | null) =>
        (linhas ?? []).reduce((s, l) => s + Number(l.total), 0);

      const vendasMes = somar(doMes.data);
      const qtdMes = (doMes.data ?? []).length;

      return {
        vendasDia: somar(doDia.data),
        pedidosDia: (doDia.data ?? []).length,
        vendasMes,
        pedidosMes: qtdMes,
        ticketMedio: qtdMes > 0 ? vendasMes / qtdMes : 0,
        pendentes: pendentes.count ?? 0,
        producao: producao.count ?? 0,
        clientes: clientes.count ?? 0,
      };
    },
  });

  if (isLoading) return <Carregando mensagem="Carregando o painel..." />;

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Painel</h1>
      <p className="mt-1 text-marrom-400">Como está a confeitaria hoje</p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Vendas de hoje" valor={formatarPreco(data?.vendasDia ?? 0)} destaque />
        <Indicador rotulo="Pedidos de hoje" valor={String(data?.pedidosDia ?? 0)} />
        <Indicador rotulo="Vendas do mês" valor={formatarPreco(data?.vendasMes ?? 0)} />
        <Indicador rotulo="Ticket médio" valor={formatarPreco(data?.ticketMedio ?? 0)} />
        <Indicador rotulo="Aguardando confirmação" valor={String(data?.pendentes ?? 0)} alerta={(data?.pendentes ?? 0) > 0} />
        <Indicador rotulo="Em produção" valor={String(data?.producao ?? 0)} />
        <Indicador rotulo="Pedidos no mês" valor={String(data?.pedidosMes ?? 0)} />
        <Indicador rotulo="Clientes" valor={String(data?.clientes ?? 0)} />
      </div>

      <nav className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Áreas do painel">
        <Atalho para="/admin/pedidos" icone="pacote" titulo="Pedidos" texto="Acompanhar e atualizar" />
        <Atalho para="/admin/produtos" icone="cupcake" titulo="Produtos" texto="Catálogo" />
        <Atalho para="/admin/agenda" icone="relogio" titulo="Agenda" texto="Produção e entregas" />
        <Atalho para="/admin/avaliacoes" icone="estrela" titulo="Avaliações" texto="Moderar e responder" />
        {ehAdmin && (
          <>
            <Atalho para="/admin/gerenciamento" icone="engrenagem" titulo="Gerenciamento" texto="Produtos, categorias e pessoas" />
            <Atalho para="/admin/configuracoes" icone="engrenagem" titulo="Configurações" texto="Loja, PIX e entrega" />
            <Atalho para="/admin/cupons" icone="presente" titulo="Cupons" texto="Descontos e campanhas" />
            <Atalho para="/admin/estoque" icone="pacote" titulo="Estoque" texto="Saldos e movimentos" />
            <Atalho para="/admin/auditoria" icone="lupa" titulo="Auditoria" texto="Histórico administrativo" />
          </>
        )}
      </nav>
    </div>
  );
}

function Indicador({
  rotulo,
  valor,
  destaque,
  alerta,
}: {
  rotulo: string;
  valor: string;
  destaque?: boolean;
  alerta?: boolean;
}) {
  return (
    <div
      className={`rounded-doce-lg p-4 shadow-doce ${
        alerta ? 'bg-rosa-200' : destaque ? 'bg-chocolate-500 text-creme-100' : 'bg-white'
      }`}
    >
      <p className={`text-xs ${destaque ? 'text-creme-100/80' : 'text-marrom-400'}`}>{rotulo}</p>
      <p className={`mt-1 text-xl font-bold ${destaque ? 'text-creme-100' : 'text-chocolate-500'}`}>
        {valor}
      </p>
    </div>
  );
}

function Atalho({ para, icone, titulo, texto }: { para: string; icone: NomeIcone; titulo: string; texto: string }) {
  return (
    <Link
      to={para}
      className="flex items-center gap-3 rounded-doce-lg bg-white p-4 shadow-doce transition hover:shadow-doce-lg"
    >
      <Icone nome={icone} className="size-7 shrink-0 text-rosa-500" />
      <span>
        <span className="block font-semibold text-chocolate-500">{titulo}</span>
        <span className="block text-xs text-marrom-400">{texto}</span>
      </span>
    </Link>
  );
}
