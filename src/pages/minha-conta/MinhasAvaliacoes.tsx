import { useEffect } from 'react';
import { useAuth } from '@/features/auth/useAuth';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAvaliacoes } from '@/hooks/useAvaliacoes';
import { FormularioAvaliacao } from '@/components/FormularioAvaliacao';
import { FormularioAvaliacaoEntrega } from '@/components/FormularioAvaliacaoEntrega';
import { GradeAvaliacoes } from '@/components/GradeAvaliacoes';
import { usePedidosPorCliente } from '@/hooks/usePedidos';
import { Abas } from '@/components/ui/Abas';
import { Carregando, EstadoVazio } from '@/components/ui/Estados';
import { ROTULO_STATUS_PEDIDO, type Pedido } from '@/types/banco';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@tanstack/react-query';

export function MinhasAvaliacoes() {
  const { usuario, carregando: autenticando } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const abaAtual = searchParams.get('aba') || 'minhas';
  const pedidoEmFoco = searchParams.get('pedido');

  // O redirecionamento é um efeito, não um return antecipado: os hooks
  // abaixo precisam ser chamados sempre na mesma ordem, mesmo no primeiro
  // render (quando a sessão ainda está carregando e `usuario` é nulo).
  useEffect(() => {
    if (!autenticando && !usuario) navigate('/entrar');
  }, [autenticando, usuario, navigate]);

  const { data: avaliacoes = [], isPending: avaliacoesPending } = useAvaliacoes(
    { perfil_id: usuario?.id },
    { enabled: Boolean(usuario) },
  );

  const { data: pedidos = [], isPending: pedidosPending } = usePedidosPorCliente(usuario?.id);

  // Pedidos que podem ser avaliados (DELIVERED)
  const pedidosParaAvaliar = pedidos.filter((p) => p.status === 'DELIVERED');

  // Agrupar avaliações por pedido
  interface PedidoComAvaliacoes extends Pedido {
    avaliacoes: typeof avaliacoes;
  }

  const pedidosComAvaliacoes: PedidoComAvaliacoes[] = pedidosParaAvaliar.map((pedido) => ({
    ...pedido,
    avaliacoes: avaliacoes.filter((a) => a.pedido_id === pedido.id),
  }));
  const idsPedidos = pedidosParaAvaliar.map((pedido) => pedido.id);
  const { data: avaliacoesEntrega = [], isPending: entregasPending } = useQuery({
    queryKey: ['minhas-avaliacoes-entrega', idsPedidos],
    queryFn: async () => {
      const { data, error } = await supabase.from('delivery_reviews').select('id,pedido_id,entregador_id,nota,comentario').in('pedido_id', idsPedidos);
      if (error) throw error;
      return data ?? [];
    },
    enabled: idsPedidos.length > 0,
  });
  const pedidosPendentes = pedidosComAvaliacoes.filter((pedido) => {
    const temPedido = pedido.avaliacoes.some((avaliacao) => avaliacao.produto_id === null);
    const produtosPendentes = (pedido.itens ?? []).some((item) => item.produto_id && !pedido.avaliacoes.some((avaliacao) => avaliacao.produto_id === item.produto_id));
    const temEntrega = Boolean(pedido.entrega?.entregador_id);
    const entregaAvaliada = avaliacoesEntrega.some((avaliacao) => avaliacao.pedido_id === pedido.id);
    return !temPedido || produtosPendentes || (temEntrega && !entregaAvaliada);
  });

  // Depois de todos os hooks: aqui é seguro sair mais cedo. Enquanto a sessão
  // carrega ou o redirecionamento do efeito acima ainda não aconteceu, evita
  // renderizar a página com `usuario` nulo.
  if (!usuario) {
    return <Carregando mensagem="Carregando..." />;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-chocolate-500">Minhas Avaliações</h1>

      <Abas
        abas={[
          { id: 'minhas', nome: 'Minhas Avaliações', badge: avaliacoes.length },
          { id: 'pendentes', nome: 'Pendentes', badge: pedidosPendentes.length },
        ]}
        abaAtual={abaAtual}
        onChange={(aba) => setSearchParams({ aba })}
      />

      {/* ABA: MINHAS AVALIAÇÕES */}
      {abaAtual === 'minhas' && (
        <div>
          {avaliacoesPending ? (
            <Carregando mensagem="Carregando avaliações..." />
          ) : avaliacoes.length === 0 ? (
            <EstadoVazio
              titulo="Nenhuma avaliação"
              descricao="Você ainda não avaliou nenhum produto. Avalie seus pedidos após recebê-los!"
              icone="cupcake"
            />
          ) : (
            <GradeAvaliacoes
              filtros={{ perfil_id: usuario.id }}
              mostraResposta={true}
              titulo={`${avaliacoes.length} avaliação${avaliacoes.length !== 1 ? 's' : ''}`}
            />
          )}
        </div>
      )}

      {/* ABA: PENDENTES */}
      {abaAtual === 'pendentes' && (
        <div className="space-y-6">
          {pedidosPending || entregasPending ? (
            <Carregando mensagem="Carregando pedidos..." />
          ) : pedidosPendentes.length === 0 ? (
            <EstadoVazio
              titulo="Nenhum pedido para avaliar"
              descricao="Quando você receber seus pedidos, poderá avaliá-los aqui!"
              icone="cupcake"
            />
          ) : (
            pedidosPendentes.map((pedido) => (
              <div key={pedido.id} id={pedido.id} className={`rounded-doce-lg border border-creme-200 bg-creme-50 p-6 ${pedido.id === pedidoEmFoco ? 'ring-2 ring-rosa-500' : ''}`}>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-chocolate-500">Pedido #{pedido.numero}</h3>
                    <p className="text-sm text-marrom-400">
                      {new Date(pedido.criado_em).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-rosa-500">
                      R$ {pedido.total.toFixed(2).replace('.', ',')}
                    </p>
                    <p className="text-xs text-marrom-400">{ROTULO_STATUS_PEDIDO[pedido.status as keyof typeof ROTULO_STATUS_PEDIDO]}</p>
                  </div>
                </div>

                {/* Mostrar avaliações já feitas */}
                {!pedido.avaliacoes.some((avaliacao) => avaliacao.produto_id === null) && (
                  <FormularioAvaliacao
                    perfil_id={usuario.id}
                    pedido_id={pedido.id}
                    tipo="pedido"
                    onSucesso={() => window.location.reload()}
                  />
                )}

                {(pedido.itens ?? []).filter((item) => item.produto_id && !pedido.avaliacoes.some((avaliacao) => avaliacao.produto_id === item.produto_id)).map((item) => (
                  <FormularioAvaliacao
                    perfil_id={usuario.id}
                    pedido_id={pedido.id}
                    produto_id={item.produto_id!}
                    nome_produto={item.nome_produto}
                    tipo="produto"
                    key={item.id}
                    onSucesso={() => window.location.reload()}
                  />
                ))}

                {pedido.entrega?.entregador_id && !avaliacoesEntrega.some((avaliacao) => avaliacao.pedido_id === pedido.id) && (
                  <FormularioAvaliacaoEntrega
                    perfilId={usuario.id}
                    pedidoId={pedido.id}
                    entregadorId={pedido.entrega.entregador_id}
                    nomeEntregador={pedido.entrega.entregador?.profile?.nome_completo}
                    onSucesso={() => window.location.reload()}
                  />
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default MinhasAvaliacoes;
