import { useState } from 'react';
import { useCriarAvaliacao } from '@/hooks/useAvaliacoes';
import { Botao } from './ui/Botao';
import { AreaTexto } from './ui/Campo';
import { mensagemDeErro } from '@/lib/supabase';

interface FormularioAvaliacaoProps {
  perfil_id: string;
  pedido_id: string;
  produto_id?: string;
  nome_produto?: string;
  onSucesso?: () => void;
  tipo?: 'produto' | 'pedido'; // Para exibir título diferente
}

export function FormularioAvaliacao({
  perfil_id,
  pedido_id,
  produto_id,
  nome_produto,
  onSucesso,
  tipo = 'produto',
}: FormularioAvaliacaoProps) {
  const [nota, setNota] = useState<number>(5);
  const [notaAtendimento, setNotaAtendimento] = useState<number>(5);
  const [comentario, setComentario] = useState('');
  
  const criarAvaliacao = useCriarAvaliacao();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (nota < 1 || nota > 5) {
      alert('Nota inválida');
      return;
    }

    try {
      await criarAvaliacao.mutateAsync({
        perfil_id,
        pedido_id,
        produto_id,
        nota,
        nota_atendimento: tipo === 'pedido' ? notaAtendimento : undefined,
        comentario: comentario.trim() || undefined,
      });

      // Limpar formulário
      setNota(5);
      setNotaAtendimento(5);
      setComentario('');

      if (onSucesso) onSucesso();
      alert('Avaliação enviada com sucesso! ❤️');
    } catch (erro) {
      alert(mensagemDeErro(erro));
    }
  };

  return (
    <div className="rounded-doce-lg border border-rosa-200 bg-rosa-50 p-6">
      <h3 className="mb-2 text-lg font-bold text-chocolate-500">
        {tipo === 'produto' ? `Avaliar ${nome_produto || 'produto'}` : 'Avaliar Pedido'}
      </h3>
      <p className="mb-4 text-sm text-marrom-400">
        Sua opinião é importante para nos ajudar a melhorar! ❤️
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Nota do Produto/Pedido */}
        <div>
          <label className="block text-sm font-semibold text-chocolate-500">
            {tipo === 'produto' ? 'Como foi o produto?' : 'Como foi o pedido?'}
          </label>
          <div className="mt-2 flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setNota(n)}
                className={`text-3xl transition ${
                  n <= nota ? 'scale-110' : 'scale-90 opacity-30'
                }`}
              >
                ⭐
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-marrom-400">{nota} de 5 estrelas</p>
        </div>

        {/* Nota de Atendimento (apenas para avaliação de pedido) */}
        {tipo === 'pedido' && (
          <div>
            <label className="block text-sm font-semibold text-chocolate-500">
              Como foi o atendimento?
            </label>
            <div className="mt-2 flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNotaAtendimento(n)}
                  className={`text-3xl transition ${
                    n <= notaAtendimento ? 'scale-110' : 'scale-90 opacity-30'
                  }`}
                >
                  ⭐
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-marrom-400">{notaAtendimento} de 5 estrelas</p>
          </div>
        )}

        {/* Comentário */}
        <div>
          <AreaTexto
            rotulo="Deixe um comentário (opcional)"
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            placeholder="Compartilhe sua experiência conosco..."
            maxLength={1500}
          />
          <p className="mt-1 text-xs text-marrom-400">
            {comentario.length}/1500 caracteres
          </p>
        </div>

        {/* Botão Enviar */}
        <Botao
          type="submit"
          disabled={criarAvaliacao.isPending}
          className="w-full"
        >
          {criarAvaliacao.isPending ? 'Enviando...' : 'Enviar Avaliação ❤️'}
        </Botao>
      </form>
    </div>
  );
}
