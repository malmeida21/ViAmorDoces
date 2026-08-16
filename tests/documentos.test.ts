import { describe, expect, it } from 'vitest';
import {
  apenasDigitos,
  cepValido,
  cpfValido,
  mascararCep,
  mascararCpf,
  mascararTelefone,
  ocultarCpf,
  telefoneValido,
} from '@/utils/documentos';

describe('CPF', () => {
  it('aceita CPF válido com e sem máscara', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('52998224725')).toBe(true);
    expect(cpfValido('390.533.447-05')).toBe(true);
  });

  it('rejeita dígito verificador errado', () => {
    expect(cpfValido('529.982.247-26')).toBe(false);
    expect(cpfValido('529.982.247-35')).toBe(false);
  });

  it('rejeita sequências repetidas', () => {
    for (const d of '0123456789') {
      expect(cpfValido(d.repeat(11))).toBe(false);
    }
  });

  it('rejeita tamanho inválido e lixo', () => {
    expect(cpfValido('')).toBe(false);
    expect(cpfValido('123')).toBe(false);
    expect(cpfValido('529982247250')).toBe(false);
    expect(cpfValido('abc.def.ghi-jk')).toBe(false);
  });

  it('aplica a máscara progressivamente', () => {
    expect(mascararCpf('529')).toBe('529');
    expect(mascararCpf('529982')).toBe('529.982');
    expect(mascararCpf('529982247')).toBe('529.982.247');
    expect(mascararCpf('52998224725')).toBe('529.982.247-25');
  });

  it('ignora caracteres extras e limita a 11 dígitos', () => {
    expect(mascararCpf('529.982.247-2599999')).toBe('529.982.247-25');
  });

  it('oculta o CPF para exibição', () => {
    expect(ocultarCpf('52998224725')).toBe('529.***.**7-25');
    expect(ocultarCpf('123')).toBe('');
  });
});

describe('Telefone', () => {
  it('aceita celular e fixo brasileiros', () => {
    expect(telefoneValido('(21) 98866-8888')).toBe(true);
    expect(telefoneValido('21988668888')).toBe(true);
    expect(telefoneValido('(19) 3555-8888')).toBe(true);
  });

  it('rejeita DDD inválido', () => {
    expect(telefoneValido('(01) 98866-8888')).toBe(false);
    expect(telefoneValido('(10) 98866-8888')).toBe(false);
  });

  it('rejeita número sem DDD ou incompleto', () => {
    expect(telefoneValido('988668888')).toBe(false);
    expect(telefoneValido('2198866')).toBe(false);
    expect(telefoneValido('')).toBe(false);
  });

  it('rejeita celular que não começa com 9', () => {
    expect(telefoneValido('21188668888')).toBe(false);
  });

  it('aplica a máscara conforme o tamanho', () => {
    expect(mascararTelefone('21')).toBe('(21');
    expect(mascararTelefone('2198')).toBe('(21) 98');
    expect(mascararTelefone('2135558888')).toBe('(21) 3555-8888');
    expect(mascararTelefone('21988668888')).toBe('(21) 98866-8888');
  });
});

describe('CEP', () => {
  it('valida e formata', () => {
    expect(cepValido('22000-000')).toBe(true);
    expect(cepValido('2200000')).toBe(false);
    expect(mascararCep('22000000')).toBe('22000-000');
  });
});

describe('apenasDigitos', () => {
  it('remove tudo que não é número', () => {
    expect(apenasDigitos('(21) 98866-8888')).toBe('21988668888');
    expect(apenasDigitos('abc')).toBe('');
  });
});
