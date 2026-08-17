import { useEffect, useRef, useState } from 'react';
import { buscarEnderecoPorCep, type EnderecoPorCep } from '@/services/cep';

type EstadoBusca = 'ocioso' | 'buscando' | 'encontrado' | 'nao_encontrado' | 'erro';

/**
 * Dispara a busca de CEP com debounce assim que o usuário termina de digitar
 * os 8 dígitos. Devolve o estado da busca para a tela mostrar feedback, sem
 * travar o preenchimento manual quando o serviço falha.
 */
export function useBuscaCep(cep: string, aoEncontrar: (endereco: EnderecoPorCep) => void) {
  const [estado, setEstado] = useState<EstadoBusca>('ocioso');
  const ultimoBuscado = useRef<string>('');
  const aoEncontrarRef = useRef(aoEncontrar);
  aoEncontrarRef.current = aoEncontrar;

  useEffect(() => {
    const digitos = cep.replace(/\D/g, '');

    if (digitos.length !== 8) {
      setEstado('ocioso');
      return;
    }

    // Evita rebuscar o mesmo CEP se o usuário só editar outro campo do form.
    if (digitos === ultimoBuscado.current) return;

    let cancelado = false;
    const cronometro = setTimeout(async () => {
      setEstado('buscando');
      const resultado = await buscarEnderecoPorCep(digitos);
      if (cancelado) return;

      ultimoBuscado.current = digitos;

      if (!resultado) {
        setEstado('nao_encontrado');
        return;
      }

      setEstado('encontrado');
      aoEncontrarRef.current(resultado);
    }, 500); // debounce: só busca quando a pessoa para de digitar

    return () => {
      cancelado = true;
      clearTimeout(cronometro);
    };
  }, [cep]);

  return estado;
}
