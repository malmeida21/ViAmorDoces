import { useState } from 'react';
import { supabase, mensagemDeErro } from '@/lib/supabase';

interface UploadImagemProps {
  rotulo: string;
  valor: string;
  onChange: (url: string) => void;
  aceitar?: string;
  previewUrl?: string;
}

export function UploadImagem({
  rotulo,
  valor,
  onChange,
  aceitar = 'image/*',
  previewUrl,
}: UploadImagemProps) {
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string>('');

  async function aoSelecionarArquivo(evento: React.ChangeEvent<HTMLInputElement>) {
    setErro('');
    const arquivo = evento.target.files?.[0];
    if (!arquivo) return;

    if (!arquivo.type.startsWith('image/')) {
      setErro('Selecione uma imagem válida.');
      return;
    }

    if (arquivo.size > 5 * 1024 * 1024) {
      setErro('A imagem não pode ter mais de 5MB.');
      return;
    }

    try {
      setCarregando(true);

      // Gera nome único para a imagem
      const timestamp = Date.now();
      const nomeArquivo = `produtos/${timestamp}-${arquivo.name.replace(/\s+/g, '-')}`;

      // Faz upload para o Supabase Storage
      const { error } = await supabase.storage
        .from('imagens-produtos')
        .upload(nomeArquivo, arquivo, {
          cacheControl: '3600',
          upsert: false,
        });

      if (error) throw error;

      // Obtém a URL pública da imagem
      const { data: publicData } = supabase.storage
        .from('imagens-produtos')
        .getPublicUrl(nomeArquivo);

      onChange(publicData.publicUrl);
      evento.target.value = ''; // Limpa o input
    } catch (erroReal) {
      setErro(mensagemDeErro(erroReal));
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-chocolate-500">{rotulo}</label>

      {/* Preview da imagem */}
      {(previewUrl || valor) && (
        <div className="relative mb-3 aspect-square max-w-xs overflow-hidden rounded-doce-lg bg-creme-100">
          <img
            src={previewUrl || valor}
            alt="Preview"
            className="h-full w-full object-cover"
            onError={() => setErro('Erro ao carregar imagem')}
          />
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute right-2 top-2 rounded-full bg-rosa-500 p-1 text-white transition hover:bg-rosa-600"
            title="Remover imagem"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Input de arquivo */}
      <div className="rounded-doce border-2 border-dashed border-creme-300 bg-creme-50 p-4 text-center transition hover:border-rosa-300 hover:bg-rosa-50">
        <input
          type="file"
          accept={aceitar}
          onChange={aoSelecionarArquivo}
          disabled={carregando}
          className="hidden"
          id={`upload-${rotulo}`}
        />
        <label
          htmlFor={`upload-${rotulo}`}
          className="block cursor-pointer text-sm text-chocolate-500"
        >
          {carregando ? (
            <span className="text-marrom-400">Enviando...</span>
          ) : (
            <>
              <span className="font-medium">Clique ou arraste uma imagem</span>
              <p className="mt-1 text-xs text-marrom-400">PNG, JPG até 5MB</p>
            </>
          )}
        </label>
      </div>

      {/* Erro */}
      {erro && <p className="text-xs text-rosa-500">{erro}</p>}

      {/* URL da imagem */}
      {valor && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-chocolate-500">URL da imagem:</p>
          <div className="break-all rounded-doce bg-creme-100 p-2 text-xs text-marrom-600">
            {valor}
          </div>
        </div>
      )}
    </div>
  );
}
