import { useAvaliacoes, type AvaliacaoComRespostas } from '@/hooks/useAvaliacoes';
import { useResponderAvaliacao } from '@/hooks/useAvaliacoes';
import { useAuth } from '@/features/auth/useAuth';
import { useState } from 'react';
import { Botao } from './ui/Botao';

interface CardAvaliacaoProps {
  avaliacao: AvaliacaoComRespostas;
  mostraResposta?: boolean;
  permitirResponder?: boolean;
}

export function CardAvaliacao({
  avaliacao,
  mostraResposta = true,
  permitirResponder = false,
}: CardAvaliacaoProps) {
  const [mostraFormResposta, setMostraFormResposta] = useState(false);
  const [resposta, setResposta] = useState('');
  const { usuario, ehAdmin } = useAuth();
  const responderMutation = useResponderAvaliacao();

  const handleResponder = async () => {
    if (!resposta.trim()) return;

    try {
      await responderMutation.mutateAsync({
        avaliacao_id: avaliacao.id,
        resposta: resposta.trim(),
        autor_id: usuario?.id,
      });
      setResposta('');
      setMostraFormResposta(false);
      alert('Resposta enviada!');
    } catch (erro) {
      alert(`Erro ao responder: ${erro}`);
    }
  };

  return (
    <div className="rounded-doce-lg border border-creme-200 bg-white p-4 doce-shadow">
      {/* Cabeçalho: Nome + Nota */}
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex-1">
          <p className="font-semibold text-chocolate-500">
            {avaliacao.profiles?.nome_completo || 'Anônimo'}
          </p>
          {avaliacao.products?.nome && (
            <p className="text-xs text-marrom-400">{avaliacao.products.nome}</p>
          )}
        </div>
        <div className="text-sm text-rosa-500">{'⭐'.repeat(avaliacao.nota)}</div>
      </div>

      {/* Nota de Atendimento (se houver) */}
      {avaliacao.nota_atendimento && (
        <div className="mb-2 text-xs text-marrom-400">
          Atendimento: {'⭐'.repeat(avaliacao.nota_atendimento)}
        </div>
      )}

      {/* Comentário */}
      {avaliacao.comentario && (
        <p className="mb-3 text-sm text-chocolate-600">{avaliacao.comentario}</p>
      )}

      {/* Data */}
      <p className="mb-2 text-xs text-marrom-300">
        {new Date(avaliacao.criado_em).toLocaleDateString('pt-BR')}
      </p>

      {/* Resposta da Loja */}
      {mostraResposta && avaliacao.review_replies && (
        <div className="rounded-doce-lg border-l-4 border-rosa-500 bg-rosa-50 p-3">
          <p className="font-semibold text-rosa-600">📝 Resposta da Vi amor doces</p>
          <p className="mt-1 text-sm text-chocolate-600">{avaliacao.review_replies.resposta}</p>
          <p className="mt-1 text-xs text-marrom-300">
            {new Date(avaliacao.review_replies.criado_em).toLocaleDateString('pt-BR')}
          </p>
        </div>
      )}

      {/* Formulário para Responder (apenas admin) */}
      {permitirResponder && ehAdmin && !avaliacao.review_replies && (
        <div className="mt-3 border-t border-creme-200 pt-3">
          {!mostraFormResposta ? (
            <button
              onClick={() => setMostraFormResposta(true)}
              className="text-sm text-rosa-500 hover:text-rosa-600 transition font-medium"
            >
              Responder
            </button>
          ) : (
            <div className="space-y-2">
              <textarea
                value={resposta}
                onChange={(e) => setResposta(e.target.value)}
                placeholder="Escreva sua resposta..."
                className="w-full rounded-doce-lg border border-creme-300 p-2 text-sm focus:border-rosa-500 focus:outline-none"
                rows={3}
                maxLength={500}
              />
              <p className="text-xs text-marrom-400">{resposta.length}/500</p>
              <div className="flex gap-2">
                <Botao
                  onClick={handleResponder}
                  disabled={responderMutation.isPending || !resposta.trim()}
                  className="text-sm"
                >
                  {responderMutation.isPending ? 'Enviando...' : 'Enviar'}
                </Botao>
                <button
                  onClick={() => setMostraFormResposta(false)}
                  className="rounded-doce-lg border border-marrom-300 px-3 py-1 text-sm text-marrom-500 hover:bg-marrom-100 transition"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface GradeAvaliacoesProps {
  filtros?: {
    perfil_id?: string;
    produto_id?: string;
    pedido_id?: string;
  };
  mostraResposta?: boolean;
  permitirResponder?: boolean;
  titulo?: string;
  vazio?: string;
}

export function GradeAvaliacoes({
  filtros,
  mostraResposta = true,
  permitirResponder = false,
  titulo = 'Avaliações',
  vazio = 'Nenhuma avaliação ainda',
}: GradeAvaliacoesProps) {
  const { data: avaliacoes = [], isPending } = useAvaliacoes(filtros);

  if (isPending) {
    return (
      <div className="flex justify-center py-8">
        <p className="text-marrom-400">Carregando avaliações...</p>
      </div>
    );
  }

  if (avaliacoes.length === 0) {
    return (
      <div className="rounded-doce-lg border border-creme-300 bg-creme-50 p-8 text-center">
        <p className="text-marrom-400">{vazio}</p>
      </div>
    );
  }

  return (
    <div>
      {titulo && <h3 className="mb-4 text-lg font-bold text-chocolate-500">{titulo}</h3>}
      <div className="space-y-3">
        {avaliacoes.map((avaliacao) => (
          <CardAvaliacao
            key={avaliacao.id}
            avaliacao={avaliacao}
            mostraResposta={mostraResposta}
            permitirResponder={permitirResponder}
          />
        ))}
      </div>
    </div>
  );
}
