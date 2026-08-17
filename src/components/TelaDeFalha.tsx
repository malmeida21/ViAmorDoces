import { Component, type ErrorInfo, type ReactNode } from 'react';

/**
 * Tela de falha.
 *
 * Estilo inline de propósito: ela precisa funcionar mesmo que o CSS não tenha
 * carregado ou que a configuração esteja quebrada.
 */
export function TelaDeFalha({
  titulo,
  descricao,
  itens,
  detalhe,
}: {
  titulo: string;
  descricao: string;
  itens?: string[];
  detalhe?: string;
}) {
  return (
    <div
      role="alert"
      style={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        background: '#FFF8F5',
        fontFamily: "'Poppins', system-ui, -apple-system, sans-serif",
        color: '#5D4037',
      }}
    >
      <div style={{ maxWidth: '34rem', width: '100%' }}>
        <div style={{ fontSize: '3.5rem', textAlign: 'center' }} aria-hidden="true">
          🧁
        </div>

        <h1
          style={{
            margin: '0.75rem 0 0',
            fontSize: '1.6rem',
            textAlign: 'center',
            color: '#5D4037',
          }}
        >
          {titulo}
        </h1>

        <p style={{ marginTop: '0.75rem', textAlign: 'center', lineHeight: 1.6 }}>{descricao}</p>

        {itens && itens.length > 0 && (
          <ul
            style={{
              marginTop: '1.25rem',
              padding: '1rem 1rem 1rem 2rem',
              background: '#fff',
              border: '2px solid #F8C8D7',
              borderRadius: '1rem',
              lineHeight: 1.7,
            }}
          >
            {itens.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}

        {detalhe && (
          <pre
            style={{
              marginTop: '1rem',
              padding: '0.85rem',
              background: '#fff',
              border: '1px solid #F0DDD2',
              borderRadius: '0.75rem',
              fontSize: '0.75rem',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              color: '#8B4E39',
            }}
          >
            {detalhe}
          </pre>
        )}

        <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              minHeight: '2.75rem',
              padding: '0 1.75rem',
              border: 'none',
              borderRadius: '999px',
              background: '#E91E63',
              color: '#fff',
              fontWeight: 600,
              fontSize: '1rem',
              cursor: 'pointer',
            }}
          >
            Recarregar
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Captura qualquer erro de renderização. Sem isso, uma exceção em qualquer
 * componente desmonta a árvore inteira e o usuário vê apenas uma página branca.
 */
export class LimiteDeErro extends Component<
  { children: ReactNode },
  { erro: Error | null }
> {
  state: { erro: Error | null } = { erro: null };

  static getDerivedStateFromError(erro: Error) {
    return { erro };
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    // Em produção, este é o ponto para enviar a um serviço de monitoramento.
    console.error('Erro não tratado na interface:', erro, info.componentStack);
  }

  render() {
    if (this.state.erro) {
      return (
        <TelaDeFalha
          titulo="Ops! Algo deu errado"
          descricao="Tivemos um problema para carregar esta página. Tente recarregar — se continuar, fale com a gente pelo WhatsApp."
          detalhe={import.meta.env.DEV ? this.state.erro.message : undefined}
        />
      );
    }

    return this.props.children;
  }
}
