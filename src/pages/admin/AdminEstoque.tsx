import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { Campo, Selecao } from '@/components/ui/Campo';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';

type TipoMovimento = 'ENTRADA' | 'SAIDA' | 'AJUSTE' | 'PERDA';
interface ProdutoEstoque { id: string; nome: string; controla_estoque: boolean; quantidade: number; estoque_minimo: number; }

export default function AdminEstoque() {
  const cliente = useQueryClient();
  const [movimentos, setMovimentos] = useState<Record<string, { tipo: TipoMovimento; quantidade: string; motivo: string }>>({});
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [processando, setProcessando] = useState<string | null>(null);
  useSeo({ titulo: 'Estoque — Painel Vi amor doces', naoIndexar: true });

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ['admin-estoque'],
    queryFn: async () => {
      const [{ data: lista, error: erroProdutos }, { data: saldos, error: erroSaldos }] = await Promise.all([
        supabase.from('products').select('id,nome,controla_estoque').order('nome'),
        supabase.from('inventory').select('produto_id,quantidade,estoque_minimo'),
      ]);
      if (erroProdutos) throw erroProdutos;
      if (erroSaldos) throw erroSaldos;
      const mapa = new Map((saldos ?? []).map((saldo) => [saldo.produto_id, saldo]));
      return (lista ?? []).map((produto) => ({ ...produto, quantidade: Number(mapa.get(produto.id)?.quantidade ?? 0), estoque_minimo: Number(mapa.get(produto.id)?.estoque_minimo ?? 0) })) as ProdutoEstoque[];
    },
  });

  function movimentoPadrao(produtoId: string) { return movimentos[produtoId] ?? { tipo: 'ENTRADA' as TipoMovimento, quantidade: '', motivo: '' }; }
  async function registrar(produto: ProdutoEstoque) {
    const movimento = movimentoPadrao(produto.id);
    setErro(''); setMensagem(''); setProcessando(produto.id);
    try {
      const quantidade = Number(movimento.quantidade);
      if (!quantidade || quantidade <= 0) throw new Error('Informe uma quantidade positiva.');
      const { error } = await supabase.rpc('registrar_movimento_estoque', { p_produto_id: produto.id, p_tipo: movimento.tipo, p_quantidade: quantidade, p_motivo: movimento.motivo.trim() || null, p_pedido_id: null });
      if (error) throw error;
      setMovimentos((atual) => ({ ...atual, [produto.id]: { ...movimento, quantidade: '', motivo: '' } }));
      setMensagem(`Estoque de ${produto.nome} atualizado.`);
      await cliente.invalidateQueries({ queryKey: ['admin-estoque'] });
    } catch (erroReal) { setErro(mensagemDeErro(erroReal)); } finally { setProcessando(null); }
  }

  async function atualizarMinimo(produto: ProdutoEstoque, valor: string) {
    const estoqueMinimo = Number(valor);
    if (estoqueMinimo < 0) return;
    const { error } = await supabase.from('inventory').upsert({ produto_id: produto.id, estoque_minimo: estoqueMinimo }, { onConflict: 'produto_id' });
    if (error) setErro(mensagemDeErro(error)); else await cliente.invalidateQueries({ queryKey: ['admin-estoque'] });
  }

  if (isLoading) return <Carregando />;
  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Estoque</h1>
      <p className="mt-1 text-sm text-marrom-400">Movimente o saldo sem editar o histórico manualmente.</p>
      {erro && <p role="alert" className="mt-4 rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>}
      {mensagem && <p role="status" className="mt-4 rounded-doce bg-green-50 px-4 py-3 text-sm text-green-800">{mensagem}</p>}
      {produtos.length === 0 ? <div className="mt-6"><EstadoVazio titulo="Nenhum produto cadastrado" /></div> : <ul className="mt-6 space-y-3">
        {produtos.map((produto) => {
          const movimento = movimentoPadrao(produto.id); const abaixo = produto.controla_estoque && produto.quantidade <= produto.estoque_minimo;
          return <li key={produto.id} className="rounded-doce-lg bg-white p-4 shadow-doce"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-chocolate-500">{produto.nome}</p><p className={`text-sm ${abaixo ? 'font-semibold text-red-600' : 'text-marrom-400'}`}>{produto.controla_estoque ? `${produto.quantidade} em estoque${abaixo ? ' · abaixo do mínimo' : ''}` : 'Controle desativado'}</p></div><div className="w-40"><Campo rotulo="Estoque mínimo" type="number" min="0" step="0.001" value={String(produto.estoque_minimo)} onChange={(evento) => void atualizarMinimo(produto, evento.target.value)} /></div></div>{produto.controla_estoque && <div className="mt-4 grid gap-3 sm:grid-cols-[12rem_8rem_1fr_auto] sm:items-end"><Selecao rotulo="Movimento" value={movimento.tipo} onChange={(evento) => setMovimentos((atual) => ({ ...atual, [produto.id]: { ...movimento, tipo: evento.target.value as TipoMovimento } }))}><option value="ENTRADA">Entrada</option><option value="SAIDA">Saída</option><option value="AJUSTE">Ajuste positivo</option><option value="PERDA">Perda</option></Selecao><Campo rotulo="Quantidade" type="number" min="0.001" step="0.001" value={movimento.quantidade} onChange={(evento) => setMovimentos((atual) => ({ ...atual, [produto.id]: { ...movimento, quantidade: evento.target.value } }))} /><Campo rotulo="Motivo" value={movimento.motivo} onChange={(evento) => setMovimentos((atual) => ({ ...atual, [produto.id]: { ...movimento, motivo: evento.target.value } }))} /><Botao tamanho="pequeno" carregando={processando === produto.id} onClick={() => void registrar(produto)}>Registrar</Botao></div>}</li>;
        })}
      </ul>}
    </div>
  );
}
