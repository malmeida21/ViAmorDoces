import { useState } from 'react';
import { useCriarAvaliacaoEntrega } from '@/hooks/useAvaliacoes';
import { Botao } from './ui/Botao';
import { AreaTexto } from './ui/Campo';
import { mensagemDeErro } from '@/lib/supabase';

interface Props {
  perfilId: string;
  pedidoId: string;
  entregadorId: string;
  nomeEntregador?: string;
  onSucesso?: () => void;
}

export function FormularioAvaliacaoEntrega({ perfilId, pedidoId, entregadorId, nomeEntregador, onSucesso }: Props) {
  const [nota, setNota] = useState(5);
  const [comentario, setComentario] = useState('');
  const mutation = useCriarAvaliacaoEntrega();

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    try {
      await mutation.mutateAsync({ perfil_id: perfilId, pedido_id: pedidoId, entregador_id: entregadorId, nota, comentario: comentario.trim() || undefined });
      setComentario('');
      onSucesso?.();
    } catch (erro) {
      alert(mensagemDeErro(erro));
    }
  }

  return (
    <form onSubmit={enviar} className="rounded-doce-lg border border-rosa-200 bg-rosa-50 p-5">
      <h4 className="font-bold text-chocolate-500">Avaliar entrega{nomeEntregador ? ` · ${nomeEntregador}` : ''}</h4>
      <div className="mt-3 flex gap-2" aria-label="Nota da entrega">
        {[1, 2, 3, 4, 5].map((valor) => (
          <button key={valor} type="button" onClick={() => setNota(valor)} aria-label={`${valor} estrelas`} className={`text-3xl transition ${valor <= nota ? 'scale-110' : 'scale-90 opacity-30'}`}>⭐</button>
        ))}
      </div>
      <p className="mt-1 text-xs text-marrom-400">{nota} de 5 estrelas</p>
      <AreaTexto rotulo="Comentário sobre a entrega (opcional)" rows={2} value={comentario} onChange={(evento) => setComentario(evento.target.value)} maxLength={1500} />
      <Botao type="submit" className="mt-3" carregando={mutation.isPending}>Enviar avaliação da entrega</Botao>
    </form>
  );
}
