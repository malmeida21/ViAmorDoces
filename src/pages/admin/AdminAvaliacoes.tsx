import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '@/components/ui/Botao';
import { AreaTexto } from '@/components/ui/Campo';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { useSeo } from '@/hooks/useSeo';

interface AvaliacaoAdmin {
  id: string;
  nota: number;
  nota_atendimento: number | null;
  comentario: string | null;
  aprovada: boolean;
  oculta: boolean;
  criado_em: string;
  profiles?: { nome_completo: string } | null;
  products?: { nome: string } | null;
  orders?: { numero: string } | null;
  review_replies?: { id: string; resposta: string } | { id: string; resposta: string }[] | null;
}

function respostaDaAvaliacao(avaliacao: AvaliacaoAdmin): string | null {
  const relacao = avaliacao.review_replies;
  if (Array.isArray(relacao)) return relacao[0]?.resposta ?? null;
  return relacao?.resposta ?? null;
}

export default function AdminAvaliacoes() {
  const cliente = useQueryClient();
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [processando, setProcessando] = useState<string | null>(null);

  useSeo({ titulo: 'Avaliações — Painel Vi amor doces', naoIndexar: true });

  const { data: avaliacoes = [], isLoading } = useQuery({
    queryKey: ['avaliacoes-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reviews')
        .select('id,nota,nota_atendimento,comentario,aprovada,oculta,criado_em,profiles:profile_id(nome_completo),products:produto_id(nome),orders:pedido_id(numero),review_replies(id,resposta)')
        .order('criado_em', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as AvaliacaoAdmin[];
    },
  });

  async function executar(id: string, acao: () => Promise<void>, sucesso: string) {
    setErro('');
    setMensagem('');
    setProcessando(id);
    try {
      await acao();
      setMensagem(sucesso);
      await cliente.invalidateQueries({ queryKey: ['avaliacoes-admin'] });
      await cliente.invalidateQueries({ queryKey: ['avaliacoes'] });
    } catch (erroReal) {
      setErro(mensagemDeErro(erroReal));
    } finally {
      setProcessando(null);
    }
  }

  function moderar(avaliacao: AvaliacaoAdmin, aprovada: boolean) {
    return executar(
      avaliacao.id,
      async () => {
        const { error } = await supabase
          .from('reviews')
          .update({ aprovada, oculta: !aprovada })
          .eq('id', avaliacao.id);
        if (error) throw error;
      },
      aprovada ? 'Avaliação aprovada.' : 'Avaliação ocultada.',
    );
  }

  function responder(avaliacao: AvaliacaoAdmin) {
    const resposta = respostas[avaliacao.id]?.trim();
    if (!resposta) {
      setErro('Informe uma resposta antes de publicar.');
      return;
    }

    return executar(
      avaliacao.id,
      async () => {
        const { error } = await supabase.from('review_replies').upsert(
          { review_id: avaliacao.id, resposta },
          { onConflict: 'review_id' },
        );
        if (error) throw error;
        setRespostas((atual) => ({ ...atual, [avaliacao.id]: '' }));
      },
      'Resposta publicada.',
    );
  }

  if (isLoading) return <Carregando />;

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
      <h1 className="fonte-script text-4xl text-chocolate-500 sm:text-5xl">Avaliações</h1>
      <p className="mt-1 text-sm text-marrom-400">Modere comentários e responda seus clientes.</p>

      {erro && <p role="alert" className="mt-4 rounded-doce bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</p>}
      {mensagem && <p role="status" className="mt-4 rounded-doce bg-green-50 px-4 py-3 text-sm text-green-800">{mensagem}</p>}

      {avaliacoes.length === 0 ? (
        <div className="mt-6"><EstadoVazio titulo="Nenhuma avaliação" descricao="Ainda não há avaliações para moderar." /></div>
      ) : (
        <ul className="mt-6 space-y-4">
          {avaliacoes.map((avaliacao) => {
            const respostaExistente = respostaDaAvaliacao(avaliacao);
            const aguardando = !avaliacao.aprovada && !avaliacao.oculta;
            return (
              <li key={avaliacao.id} className="rounded-doce-lg bg-white p-5 shadow-doce">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-chocolate-500">{avaliacao.profiles?.nome_completo ?? 'Cliente'}</p>
                    <p className="text-sm text-marrom-400">
                      {avaliacao.products?.nome ?? 'Avaliação do pedido'} · Pedido {avaliacao.orders?.numero ?? '—'}
                    </p>
                  </div>
                  <span className="font-bold text-rosa-500">{'★'.repeat(avaliacao.nota)}{'☆'.repeat(5 - avaliacao.nota)}</span>
                </div>
                {avaliacao.comentario && <p className="mt-3 text-sm text-chocolate-500">{avaliacao.comentario}</p>}
                <p className="mt-2 text-xs text-marrom-400">{new Date(avaliacao.criado_em).toLocaleDateString('pt-BR')}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {aguardando && (
                    <>
                      <Botao tamanho="pequeno" onClick={() => void moderar(avaliacao, true)} carregando={processando === avaliacao.id}>Aprovar</Botao>
                      <Botao tamanho="pequeno" variante="perigo" onClick={() => void moderar(avaliacao, false)} carregando={processando === avaliacao.id}>Ocultar</Botao>
                    </>
                  )}
                  {avaliacao.aprovada && !avaliacao.oculta && <span className="text-sm font-medium text-green-700">Publicada</span>}
                  {avaliacao.oculta && <span className="text-sm font-medium text-marrom-400">Oculta</span>}
                </div>

                {avaliacao.aprovada && !avaliacao.oculta && (
                  <div className="mt-4 border-t border-creme-200 pt-4">
                    {respostaExistente ? (
                      <p className="text-sm text-marrom-400">Resposta atual: {respostaExistente}</p>
                    ) : (
                      <>
                        <AreaTexto
                          rotulo="Resposta da loja"
                          rows={2}
                          value={respostas[avaliacao.id] ?? ''}
                          onChange={(evento) => setRespostas((atual) => ({ ...atual, [avaliacao.id]: evento.target.value }))}
                          placeholder="Agradeça o cliente ou esclareça a dúvida."
                        />
                        <Botao tamanho="pequeno" className="mt-2" onClick={() => void responder(avaliacao)} carregando={processando === avaliacao.id}>Publicar resposta</Botao>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
