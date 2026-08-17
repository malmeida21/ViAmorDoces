import { useQuery } from '@tanstack/react-query';
import { Campo } from '@/components/ui/Campo';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { supabase } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';
import { useState } from 'react';

interface LogAuditoria { id: string; acao: string; entidade: string; entidade_id: string | null; criado_em: string; usuario?: { nome_completo: string } | null; dados_antes: unknown; dados_depois: unknown; }

export default function AdminAuditoria() {
  const [entidade, setEntidade] = useState('');
  const [acao, setAcao] = useState('');
  useSeo({ titulo: 'Auditoria — Painel Vi amor doces', naoIndexar: true });
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['admin-auditoria', entidade, acao],
    queryFn: async () => {
      let consulta = supabase.from('audit_logs').select('id,acao,entidade,entidade_id,criado_em,usuario:profiles!usuario_id(nome_completo),dados_antes,dados_depois').order('criado_em', { ascending: false }).limit(200);
      if (entidade.trim()) consulta = consulta.ilike('entidade', `%${entidade.trim()}%`);
      if (acao.trim()) consulta = consulta.ilike('acao', `%${acao.trim()}%`);
      const { data, error } = await consulta;
      if (error) throw error;
      return (data ?? []) as unknown as LogAuditoria[];
    },
  });
  if (isLoading) return <Carregando />;
  return <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8"><h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Auditoria</h1><p className="mt-1 text-sm text-marrom-400">Histórico de alterações administrativas.</p><div className="mt-6 grid gap-3 rounded-doce-lg bg-white p-4 shadow-doce sm:grid-cols-2"><Campo rotulo="Entidade" placeholder="products, orders..." value={entidade} onChange={(evento) => setEntidade(evento.target.value)} /><Campo rotulo="Ação" placeholder="INSERT, UPDATE..." value={acao} onChange={(evento) => setAcao(evento.target.value)} /></div>{logs.length === 0 ? <div className="mt-6"><EstadoVazio titulo="Nenhum registro encontrado" /></div> : <div className="mt-6 overflow-x-auto rounded-doce-lg bg-white shadow-doce"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b border-creme-300 text-xs uppercase text-marrom-400"><tr><th className="p-4">Data</th><th className="p-4">Usuário</th><th className="p-4">Ação</th><th className="p-4">Entidade</th><th className="p-4">ID</th></tr></thead><tbody>{logs.map((log) => <tr key={log.id} className="border-b border-creme-200 last:border-0"><td className="p-4 text-marrom-400">{new Date(log.criado_em).toLocaleString('pt-BR')}</td><td className="p-4 text-chocolate-500">{log.usuario?.nome_completo ?? 'Sistema'}</td><td className="p-4 font-semibold text-chocolate-500">{log.acao}</td><td className="p-4 text-chocolate-500">{log.entidade}</td><td className="p-4 font-mono text-xs text-marrom-400">{log.entidade_id ?? '—'}</td></tr>)}</tbody></table></div>}</div>;
}
