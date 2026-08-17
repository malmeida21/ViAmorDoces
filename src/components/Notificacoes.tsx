import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

interface Notificacao { id: string; titulo: string; mensagem: string; lida: boolean; criado_em: string; }

export function Notificacoes() {
  const cliente = useQueryClient();
  const [aberta, setAberta] = useState(false);
  const { data: notificacoes = [] } = useQuery({
    queryKey: ['notificacoes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('notifications').select('id,titulo,mensagem,lida,criado_em').order('criado_em', { ascending: false }).limit(12);
      if (error) throw error;
      return (data ?? []) as Notificacao[];
    },
    staleTime: 1000 * 30,
  });
  const naoLidas = notificacoes.filter((notificacao) => !notificacao.lida).length;

  async function marcarComoLida(id: string) {
    await supabase.from('notifications').update({ lida: true }).eq('id', id);
    await cliente.invalidateQueries({ queryKey: ['notificacoes'] });
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => setAberta((atual) => !atual)} className="relative inline-flex size-11 items-center justify-center rounded-full text-chocolate-500 transition hover:bg-creme-200" aria-label={naoLidas ? `Notificações: ${naoLidas} não lidas` : 'Notificações'} aria-expanded={aberta}>
        <svg viewBox="0 0 24 24" fill="none" className="size-6" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        {naoLidas > 0 && <span className="absolute right-0 top-0 min-w-5 rounded-full bg-rosa-500 px-1 text-center text-xs font-bold text-white">{naoLidas > 9 ? '9+' : naoLidas}</span>}
      </button>
      {aberta && <div className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-doce-lg border border-creme-300 bg-white p-3 shadow-doce-lg"><div className="flex items-center justify-between"><h2 className="font-semibold text-chocolate-500">Notificações</h2>{naoLidas > 0 && <span className="text-xs text-marrom-400">{naoLidas} não lida(s)</span>}</div>{notificacoes.length === 0 ? <p className="py-5 text-sm text-marrom-400">Nenhuma notificação.</p> : <ul className="mt-2 max-h-80 space-y-1 overflow-auto">{notificacoes.map((notificacao) => <li key={notificacao.id}><button type="button" onClick={() => void marcarComoLida(notificacao.id)} className={`w-full rounded-doce p-2 text-left transition hover:bg-creme-100 ${notificacao.lida ? 'opacity-70' : 'bg-creme-50'}`}><p className="text-sm font-semibold text-chocolate-500">{notificacao.titulo}</p><p className="text-xs text-marrom-400">{notificacao.mensagem}</p></button></li>)}</ul>}</div>}
    </div>
  );
}
