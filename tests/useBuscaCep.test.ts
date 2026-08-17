import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useBuscaCep } from '@/hooks/useBuscaCep';
import * as servicoCep from '@/services/cep';

/**
 * Reproduz o bug relatado: com os campos já preenchidos por um CEP anterior,
 * digitar um CEP novo precisa SUBSTITUIR os valores, não preservá-los.
 */
describe('useBuscaCep', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('chama o callback com o endereço encontrado ao completar 8 dígitos', async () => {
    vi.spyOn(servicoCep, 'buscarEnderecoPorCep').mockResolvedValue({
      logradouro: 'Rua das Flores',
      bairro: 'Centro',
      cidade: 'Campinas',
      uf: 'SP',
    });

    const aoEncontrar = vi.fn();
    const { rerender } = renderHook(({ cep }) => useBuscaCep(cep, aoEncontrar), {
      initialProps: { cep: '13057-103' },
    });

    await vi.advanceTimersByTimeAsync(600);
    rerender({ cep: '13057-103' });

    await waitFor(() => expect(aoEncontrar).toHaveBeenCalledTimes(1));
    expect(aoEncontrar).toHaveBeenCalledWith({
      logradouro: 'Rua das Flores',
      bairro: 'Centro',
      cidade: 'Campinas',
      uf: 'SP',
    });
  });

  it('busca de novo e devolve o endereço novo quando o CEP muda', async () => {
    const busca = vi
      .spyOn(servicoCep, 'buscarEnderecoPorCep')
      .mockResolvedValueOnce({
        logradouro: 'Rua das Flores',
        bairro: 'Centro',
        cidade: 'Campinas',
        uf: 'SP',
      })
      .mockResolvedValueOnce({
        logradouro: 'Avenida Paulista',
        bairro: 'Bela Vista',
        cidade: 'São Paulo',
        uf: 'SP',
      });

    const aoEncontrar = vi.fn();
    const { rerender } = renderHook(({ cep }) => useBuscaCep(cep, aoEncontrar), {
      initialProps: { cep: '13057-103' },
    });

    await vi.advanceTimersByTimeAsync(600);
    await waitFor(() => expect(aoEncontrar).toHaveBeenCalledTimes(1));

    // Simula o formulário JÁ preenchido com o primeiro endereço (como na tela
    // real) e o usuário digitando um segundo CEP por cima.
    rerender({ cep: '01310-9' });
    rerender({ cep: '01310-93' });
    rerender({ cep: '01310-930' });

    await vi.advanceTimersByTimeAsync(600);

    await waitFor(() => expect(aoEncontrar).toHaveBeenCalledTimes(2));
    expect(busca).toHaveBeenCalledTimes(2);

    // A chamada mais recente precisa trazer o endereço NOVO, não o antigo.
    expect(aoEncontrar).toHaveBeenLastCalledWith({
      logradouro: 'Avenida Paulista',
      bairro: 'Bela Vista',
      cidade: 'São Paulo',
      uf: 'SP',
    });
  });

  it('não busca de novo para o mesmo CEP já resolvido', async () => {
    const busca = vi.spyOn(servicoCep, 'buscarEnderecoPorCep').mockResolvedValue({
      logradouro: 'Rua das Flores',
      bairro: 'Centro',
      cidade: 'Campinas',
      uf: 'SP',
    });

    const aoEncontrar = vi.fn();
    const { rerender } = renderHook(({ cep }) => useBuscaCep(cep, aoEncontrar), {
      initialProps: { cep: '13057-103' },
    });

    await vi.advanceTimersByTimeAsync(600);
    await waitFor(() => expect(aoEncontrar).toHaveBeenCalledTimes(1));

    // Edita outro campo do formulário sem tocar no CEP: não deve gerar nova busca.
    rerender({ cep: '13057-103' });
    await vi.advanceTimersByTimeAsync(600);

    expect(busca).toHaveBeenCalledTimes(1);
    expect(aoEncontrar).toHaveBeenCalledTimes(1);
  });
});
