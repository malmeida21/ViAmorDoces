import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Campo, Selecao } from '@/components/ui/Campo';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';
import { useAuth } from '@/features/auth/useAuth';
import { formatarData } from '@/utils/formato';
import { ROTULO_STATUS_PEDIDO, type StatusPedido } from '@/types/banco';

interface PedidoAgenda { id: string; numero: string; status: StatusPedido; data_desejada: string; janela_horario: string; tipo_entrega: string; total: number; }
interface Horario { id: string; dia_semana: number; abre: string; fecha: string; capacidade_pedidos: number | null; ativo: boolean; }
const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

function inicioPeriodo(data: string, visao: string) {
  const inicio = new Date(`${data}T12:00:00`);
  if (visao === 'dia') return inicio;
  if (visao === 'semana') { inicio.setDate(inicio.getDate() - inicio.getDay()); return inicio; }
  inicio.setDate(1); return inicio;
}
function fimPeriodo(inicio: Date, visao: string) {
  const fim = new Date(inicio);
  if (visao === 'dia') fim.setDate(fim.getDate() + 1);
  else if (visao === 'semana') fim.setDate(fim.getDate() + 7);
  else { fim.setMonth(fim.getMonth() + 1); }
  return fim;
}
function isoData(data: Date) { return data.toISOString().slice(0, 10); }

export default function AdminAgenda() {
  const { ehAdmin } = useAuth();
  const cliente = useQueryClient();
  const [dataSelecionada, setDataSelecionada] = useState(() => new Date().toISOString().slice(0, 10));
  const [visao, setVisao] = useState<'dia' | 'semana' | 'mes'>('semana');
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  useSeo({ titulo: 'Agenda — Painel Vi amor doces', naoIndexar: true });
  const inicio = inicioPeriodo(dataSelecionada, visao);
  const fim = fimPeriodo(inicio, visao);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-agenda', isoData(inicio), visao],
    queryFn: async () => {
      const [{ data: pedidos, error: erroPedidos }, { data: horarios, error: erroHorarios }] = await Promise.all([
        supabase.from('orders').select('id,numero,status,data_desejada,janela_horario,tipo_entrega,total').gte('data_desejada', isoData(inicio)).lt('data_desejada', isoData(fim)).neq('status', 'CANCELLED').order('data_desejada').order('janela_horario'),
        supabase.from('opening_hours').select('*').order('dia_semana').order('abre'),
      ]);
      if (erroPedidos) throw erroPedidos;
      if (erroHorarios) throw erroHorarios;
      return { pedidos: (pedidos ?? []) as PedidoAgenda[], horarios: (horarios ?? []) as Horario[] };
    },
  });

  async function alternarHorario(horario: Horario) {
    setErro(''); setMensagem('');
    const { error } = await supabase.from('opening_hours').update({ ativo: !horario.ativo }).eq('id', horario.id);
    if (error) setErro(mensagemDeErro(error)); else { setMensagem('Horário atualizado.'); await cliente.invalidateQueries({ queryKey: ['admin-agenda'] }); }
  }
  async function salvarCapacidade(horario: Horario, valor: string) {
    const capacidade = Number(valor);
    if (!capacidade || capacidade < 1) return;
    const { error } = await supabase.from('opening_hours').update({ capacidade_pedidos: capacidade }).eq('id', horario.id);
    if (error) setErro(mensagemDeErro(error)); else await cliente.invalidateQueries({ queryKey: ['admin-agenda'] });
  }

  if (isLoading) return <Carregando />;
  const agrupados = new Map<string, PedidoAgenda[]>();
  for (const pedido of data?.pedidos ?? []) agrupados.set(pedido.data_desejada, [...(agrupados.get(pedido.data_desejada) ?? []), pedido]);
  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Agenda</h1>
      <p className="mt-1 text-sm text-marrom-400">Produção, entregas e retiradas por data.</p>
      {erro && <p role="alert" className="mt-4 rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>}
      {mensagem && <p role="status" className="mt-4 rounded-doce bg-green-50 px-4 py-3 text-sm text-green-800">{mensagem}</p>}
      <div className="mt-6 flex flex-wrap items-end gap-3 rounded-doce-lg bg-white p-4 shadow-doce"><Campo rotulo="Data de referência" type="date" value={dataSelecionada} onChange={(evento) => setDataSelecionada(evento.target.value)} /><Selecao rotulo="Visualização" value={visao} onChange={(evento) => setVisao(evento.target.value as typeof visao)}><option value="dia">Dia</option><option value="semana">Semana</option><option value="mes">Mês</option></Selecao></div>
      <div className="mt-6 space-y-4">
        {Array.from(agrupados.entries()).length === 0 ? <EstadoVazio titulo="Nenhum pedido agendado" descricao="Não há pedidos ativos neste período." /> : Array.from(agrupados.entries()).map(([dataPedido, pedidos]) => <section key={dataPedido} className="rounded-doce-lg bg-white p-4 shadow-doce"><h2 className="font-semibold text-chocolate-500">{formatarData(dataPedido)} <span className="text-sm font-normal text-marrom-400">· {pedidos.length} pedido(s)</span></h2><ul className="mt-3 grid gap-2 md:grid-cols-2">{pedidos.map((pedido) => <li key={pedido.id} className="rounded-doce border border-creme-300 bg-creme-50 p-3"><p className="font-semibold text-chocolate-500">#{pedido.numero} · {pedido.janela_horario}</p><p className="text-sm text-marrom-400">{ROTULO_STATUS_PEDIDO[pedido.status]} · {pedido.tipo_entrega === 'PICKUP' ? 'Retirada' : 'Entrega'}</p></li>)}</ul></section>)}
      </div>
      <section className="mt-8 rounded-doce-lg bg-white p-4 shadow-doce"><h2 className="font-semibold text-chocolate-500">Horários e capacidade</h2><ul className="mt-3 grid gap-2 md:grid-cols-2">{(data?.horarios ?? []).map((horario) => <li key={horario.id} className="flex flex-wrap items-center justify-between gap-3 rounded-doce border border-creme-300 p-3"><div><p className="font-medium text-chocolate-500">{DIAS[horario.dia_semana]} · {horario.abre.slice(0, 5)} às {horario.fecha.slice(0, 5)}</p><p className="text-xs text-marrom-400">{horario.ativo ? 'Ativo' : 'Desativado'} · Capacidade: {horario.capacidade_pedidos ?? 'Sem limite'}</p></div>{ehAdmin && <div className="flex items-end gap-2"><Campo rotulo="Capacidade" type="number" min="1" value={String(horario.capacidade_pedidos ?? '')} onChange={(evento) => void salvarCapacidade(horario, evento.target.value)} /><Botao tamanho="pequeno" variante="fantasma" onClick={() => void alternarHorario(horario)}>{horario.ativo ? 'Desativar' : 'Ativar'}</Botao></div>}</li>)}</ul></section>
    </div>
  );
}
