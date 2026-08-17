interface AbaConfig {
  id: string;
  nome: string;
  badge?: number;
}

interface AbasProps {
  abas: AbaConfig[];
  abaAtual: string;
  onChange: (abaId: string) => void;
}

export function Abas({ abas, abaAtual, onChange }: AbasProps) {
  return (
    <div className="flex gap-2 border-b border-creme-300">
      {abas.map((aba) => (
        <button
          key={aba.id}
          onClick={() => onChange(aba.id)}
          className={`relative px-4 py-3 font-semibold transition ${
            abaAtual === aba.id
              ? 'text-rosa-500'
              : 'text-marrom-400 hover:text-chocolate-500'
          }`}
        >
          {aba.nome}
          {aba.badge !== undefined && (
            <span className="ml-2 inline-flex items-center justify-center rounded-full bg-rosa-500 text-xs font-bold text-white px-2 py-0.5">
              {aba.badge}
            </span>
          )}
          {abaAtual === aba.id && (
            <span className="absolute bottom-0 left-0 right-0 h-1 bg-rosa-500" />
          )}
        </button>
      ))}
    </div>
  );
}
